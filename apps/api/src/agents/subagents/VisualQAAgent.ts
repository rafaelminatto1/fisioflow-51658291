/**
 * VisualQAAgent — subagente de orquestração de auditoria visual pós-deploy.
 *
 * Camada de persistência para `qa_audit_runs` e `qa_audit_findings`. Encapsula
 * a sequência startAudit → collectFindings* → completeAudit usada tanto pela
 * rota HTTP `/api/qa/run` quanto por outros subagentes (ExternalPortalAgent)
 * que reportam findings visuais.
 *
 * Cada método recebe um escopo organizacional (organizationId) obrigatório —
 * a tabela `qa_audit_runs` tem RLS via `withOrganizationPolicy`, então toda
 * escrita DEVE trazer o organizationId do chamador. O env é o `Env` do Worker
 * (bindings DB/KV/etc).
 */

import { getRawSql } from "../../lib/db";
import type { Env } from "../../types/env";

export type AuditRunStatus = "running" | "passed" | "failed" | "cancelled";

export interface StartAuditInput {
  commitSha?: string | null;
  deployUrl: string;
  environment?: "staging" | "production";
  triggerSource?: "manual" | "deploy" | "cron";
}

export interface StartAuditResult {
  runId: string;
}

export interface CollectFindingsInput {
  runId: string;
  route: string;
  type: string;
  severity: "critical" | "major" | "minor";
  description: string;
  evidenceR2Key?: string | null;
  diffPercentage?: number | null;
  metadata?: Record<string, unknown>;
}

export interface CollectFindingsResult {
  findingId: string;
}

export interface CompleteAuditInput {
  runId: string;
  status: AuditRunStatus;
  summary?: Record<string, unknown>;
}

export class VisualQAAgent {
  constructor(
    private readonly env: Env,
    private readonly organizationId: string,
  ) {}

  /**
   * Cria uma nova run de auditoria e retorna seu ID.
   * Trigger padrão "deploy" porque o subagente tipicamente é invocado pelo
   * pipeline de deploy (não pelo usuário); rotas HTTP podem sobrescrever.
   */
  async startAudit(input: StartAuditInput): Promise<StartAuditResult> {
    const sql = await getRawSql(this.env);
    const environment = input.environment ?? "staging";
    const triggerSource = input.triggerSource ?? "deploy";

    const result = await sql<{ id: string }>(
      `INSERT INTO qa_audit_runs
         (organization_id, trigger_source, commit_sha, deploy_url, environment, status)
       VALUES ($1, $2, $3, $4, $5, 'running')
       RETURNING id`,
      [this.organizationId, triggerSource, input.commitSha ?? null, input.deployUrl, environment],
    );

    const runId = result.rows[0]?.id;
    if (!runId) {
      throw new Error("VisualQAAgent.startAudit: falha ao obter runId");
    }
    return { runId };
  }

  /**
   * Persiste um finding de QA. Organização é derivada do construtor para
   * garantir RLS consistente — callers não podem escapar do escopo.
   */
  async collectFindings(input: CollectFindingsInput): Promise<CollectFindingsResult> {
    const sql = await getRawSql(this.env);

    const result = await sql<{ id: string }>(
      `INSERT INTO qa_audit_findings
         (run_id, organization_id, route, finding_type, severity,
          description, evidence_r2_key, diff_percentage, metadata)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb)
       RETURNING id`,
      [
        input.runId,
        this.organizationId,
        input.route,
        input.type,
        input.severity,
        input.description,
        input.evidenceR2Key ?? null,
        input.diffPercentage ?? null,
        JSON.stringify(input.metadata ?? {}),
      ],
    );

    const findingId = result.rows[0]?.id;
    if (!findingId) {
      throw new Error("VisualQAAgent.collectFindings: falha ao obter findingId");
    }
    return { findingId };
  }

  /**
   * Fecha a run com o status final + summary opcional. Marca completed_at
   * para que listagens ordenadas por created_at DESC continuem consistentes
   * com o dashboard de histórico.
   */
  async completeAudit(input: CompleteAuditInput): Promise<void> {
    const sql = await getRawSql(this.env);

    await sql(
      `UPDATE qa_audit_runs
       SET status = $1,
           completed_at = NOW(),
           summary_json = COALESCE($2::jsonb, summary_json)
       WHERE id = $3 AND organization_id = $4`,
      [input.status, input.summary ? JSON.stringify(input.summary) : null, input.runId, this.organizationId],
    );
  }
}