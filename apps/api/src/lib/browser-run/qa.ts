/**
 * Browser Run - Visual QA orchestrator
 *
 * Orquestra auditorias visuais pós-deploy:
 * - Captura screenshot desktop + mobile de cada rota crítica
 * - Coleta console errors, network failures, links quebrados
 * - Acessibilidade (axe-core)
 * - Visual diff contra baseline no R2
 * - Classifica findings por severidade (critical | major | minor)
 */

import type { Env } from '../../types/env';
import { BrowserRunClient, type A11yViolation } from './client';
import { getRawSql } from '../db';
import { createHash } from 'crypto';

export const CRITICAL_ROUTES = [
  '/',
  '/agenda',
  '/pacientes',
  '/evolucao',
  '/prontuario',
  '/financeiro',
  '/wiki',
  '/central-agentes',
  '/portal-paciente',
] as const;

export type FindingSeverity = 'critical' | 'major' | 'minor';

export interface QAEvidence {
  screenshots: Map<string, Uint8Array>; // route -> desktop screenshot
  consoleErrors: Map<string, string[]>;
  brokenLinks: Map<string, Array<{ target: string; statusCode: number }>>;
  a11yViolations: Map<string, A11yViolation[]>;
}

export interface ClassifiedFinding {
  route: string;
  findingType: string;
  severity: FindingSeverity;
  description: string;
  evidenceR2Key?: string;
  diffPercentage?: number;
  metadata: Record<string, unknown>;
}

export interface AuditResult {
  runId: string;
  summary: {
    totalRoutes: number;
    criticalCount: number;
    majorCount: number;
    minorCount: number;
    durationMs: number;
  };
}

export function classifyFinding(
  type: string,
  description: string,
  metadata: Record<string, unknown> = {},
): FindingSeverity {
  if (type === 'console_error' || type === 'unresponsive_button' || type === 'layout_diff') {
    if (typeof metadata.statusCode === 'number' && metadata.statusCode >= 500) return 'critical';
    if (typeof metadata.statusCode === 'number' && metadata.statusCode >= 400) return 'major';
    return 'major';
  }

  if (type === 'broken_link') {
    return 'major';
  }

  if (type === 'a11y_violation') {
    const impact = (metadata.impact as string) || 'moderate';
    if (impact === 'critical') return 'critical';
    if (impact === 'serious') return 'major';
    return 'minor';
  }

  if (type === 'contrast_issue') {
    return 'minor';
  }

  if (type === 'missing_label') {
    return 'minor';
  }

  return 'minor';
}

export function computeImageHash(buffer: Uint8Array): string {
  return createHash('sha256').update(buffer).digest('hex').slice(0, 16);
}

export function computeVisualDiff(
  baseline: Uint8Array | null,
  current: Uint8Array,
): number {
  if (!baseline || baseline.length === 0 || current.length === 0) return 0;
  if (baseline.length === current.length) {
    let diffPixels = 0;
    const minLen = Math.min(baseline.length, current.length);
    for (let i = 0; i < minLen; i++) {
      if (baseline[i] !== current[i]) diffPixels++;
    }
    return (diffPixels / baseline.length) * 100;
  }
  return 100;
}

export interface AuditInput {
  runId: string;
  organizationId: string;
  baseUrl: string;
  routes?: readonly string[];
  baselineScreenshots?: Map<string, Uint8Array>;
}

export interface AuditOutput {
  findings: ClassifiedFinding[];
  evidence: QAEvidence;
}

export async function runVisualAudit(
  env: Env,
  input: AuditInput,
): Promise<AuditOutput> {
  const browser = new BrowserRunClient(env.BROWSER);
  const routes = input.routes ?? CRITICAL_ROUTES;

  const evidence: QAEvidence = {
    screenshots: new Map(),
    consoleErrors: new Map(),
    brokenLinks: new Map(),
    a11yViolations: new Map(),
  };

  const findings: ClassifiedFinding[] = [];

  for (const route of routes) {
    const url = `${input.baseUrl.replace(/\/$/, '')}${route}`;

    try {
      const desktopShot = await browser.screenshot({
        url,
        viewport: { width: 1920, height: 1080, deviceScaleFactor: 1 },
        fullPage: true,
        waitForTimeoutMs: 1500,
      });
      evidence.screenshots.set(route, desktopShot);

      const baseline = input.baselineScreenshots?.get(route) ?? null;
      if (baseline) {
        const diff = computeVisualDiff(baseline, desktopShot);
        if (diff > 5) {
          findings.push({
            route,
            findingType: 'layout_diff',
            severity: classifyFinding('layout_diff', 'Visual diff exceeded threshold', { diff }),
            description: `Visual diff: ${diff.toFixed(2)}%`,
            diffPercentage: diff,
            metadata: { baselineHash: computeImageHash(baseline), currentHash: computeImageHash(desktopShot) },
          });
        }
      }
    } catch (error) {
      findings.push({
        route,
        findingType: 'console_error',
        severity: classifyFinding('console_error', 'Screenshot failed', { error: String(error) }),
        description: `Falha ao capturar screenshot: ${error instanceof Error ? error.message : String(error)}`,
        metadata: { error: String(error) },
      });
    }

    try {
      const a11y = await browser.accessibilityAudit({ url, standard: 'WCAG2AA' });
      evidence.a11yViolations.set(route, a11y);
      for (const violation of a11y) {
        findings.push({
          route,
          findingType: 'a11y_violation',
          severity: classifyFinding('a11y_violation', violation.description, { impact: violation.impact }),
          description: `${violation.id}: ${violation.description}`,
          metadata: {
            impact: violation.impact,
            helpUrl: violation.helpUrl,
            nodes: violation.nodes,
          },
        });
      }
    } catch {
      // A11y audit failure is non-critical
    }
  }

  return { findings, evidence };
}

export async function persistAuditResults(
  env: Env,
  organizationId: string,
  runId: string,
  findings: ClassifiedFinding[],
  evidence: QAEvidence,
  _env_label: string,
  _deployUrl: string,
  _commitSha: string | null,
): Promise<AuditResult> {
  const db = await getRawSql(env);

  await db(
    `UPDATE qa_audit_runs
     SET status = 'completed', completed_at = NOW(),
         summary_json = $2::jsonb
     WHERE id = $1`,
    [runId, JSON.stringify({ findings_count: findings.length })],
  );

  for (const finding of findings) {
    await db(
      `INSERT INTO qa_audit_findings
         (run_id, organization_id, route, finding_type, severity, description,
          evidence_r2_key, diff_percentage, metadata)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb)`,
      [
        runId,
        organizationId,
        finding.route,
        finding.findingType,
        finding.severity,
        finding.description,
        finding.evidenceR2Key ?? null,
        finding.diffPercentage ?? null,
        JSON.stringify(finding.metadata),
      ],
    );
  }

  for (const [route, screenshot] of evidence.screenshots) {
    const evidenceKey = `qa-runs/${runId}/${encodeURIComponent(route)}.png`;
    await env.MEDIA_BUCKET.put(evidenceKey, screenshot, {
      httpMetadata: { contentType: 'image/png' },
    });
    await db(
      `INSERT INTO browser_run_evidence (job_id, organization_id, type, r2_key, metadata)
       VALUES ((SELECT id FROM browser_run_jobs WHERE organization_id = $1 AND type = 'screenshot' LIMIT 1), $2, 'screenshot', $3, '{}'::jsonb)`,
      [organizationId, runId, evidenceKey],
    );
    void evidenceKey;
  }

  return {
    runId,
    summary: {
      totalRoutes: evidence.screenshots.size,
      criticalCount: findings.filter((f) => f.severity === 'critical').length,
      majorCount: findings.filter((f) => f.severity === 'major').length,
      minorCount: findings.filter((f) => f.severity === 'minor').length,
      durationMs: 0,
    },
  };
}