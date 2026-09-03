import type { Env } from '../../types/env';
import {
  type DateRange,
  type PatientExportRow,
  type RecordAuditActionArgs,
  type SupervisorAction,
  type SupervisorKpis,
  generatePatientListCsv,
  getSupervisorKpis,
  getSupervisorMfaSecret,
  hashTotpCode,
  markSupervisorMfaVerified,
  recordSupervisorAuditAction,
  upsertSupervisorMfaSecret,
} from '../../lib/supervisor/repo';

/**
 * SupervisorAgent — orquestra as acoes do Portal Supervisor (R5 Fase 2).
 *
 * Mantem estado leve em memoria (orgId ativo) e delega persistencia ao
 * repo de `apps/api/src/lib/supervisor/repo.ts`. Quatro metodos publicos:
 *
 *   1. getKpis({dateRange})            -> KPIs agregados + alertas
 *   2. exportPatientList({format,...}) -> CSV de pacientes para download
 *   3. recordAuditAction({...})        -> grava em supervisor_audit_log
 *   4. verifyMfa({supervisorId, code}) -> valida TOTP com bypass dev
 */

export type SupervisorAgentState = {
  orgId: string | null;
};

export type GetKpisArgs = { dateRange: DateRange };
export type ExportPatientListArgs = { format: 'csv'; dateRange: DateRange };
export type RecordAuditActionAgentArgs = {
  organizationId: string;
  supervisorId: string;
  action: SupervisorAction;
  targetResourceType?: string | null;
  targetResourceId?: string | null;
  ip?: string | null;
  userAgent?: string | null;
  payload?: Record<string, unknown> | null;
};
export type VerifyMfaArgs = { supervisorId: string; code: string };
export type VerifyMfaResult = { ok: boolean; reason?: string };

export class SupervisorAgent {
  private state: SupervisorAgentState = { orgId: null };

  constructor(private readonly env: Env) {}

  getState(): SupervisorAgentState {
    return { ...this.state };
  }

  async setOrgId(args: { orgId: string }): Promise<{ ok: true; orgId: string }> {
    if (!args?.orgId || typeof args.orgId !== 'string') {
      throw new Error('orgId é obrigatório');
    }
    this.state = { ...this.state, orgId: args.orgId };
    return { ok: true, orgId: args.orgId };
  }

  async getKpis(args: GetKpisArgs): Promise<SupervisorKpis> {
    if (!args?.dateRange?.from || !args?.dateRange?.to) {
      throw new Error('dateRange.from e dateRange.to são obrigatórios');
    }
    return getSupervisorKpis(this.env, { dateRange: args.dateRange });
  }

  async exportPatientList(
    args: ExportPatientListArgs,
  ): Promise<{ csv: string; totalRows: number }> {
    if (!args?.dateRange?.from || !args?.dateRange?.to) {
      throw new Error('dateRange.from e dateRange.to são obrigatórios');
    }
    if (args.format !== 'csv') {
      throw new Error('format deve ser csv');
    }
    const result = await generatePatientListCsv(this.env, { format: 'csv', dateRange: args.dateRange });
    return result;
  }

  async recordAuditAction(args: RecordAuditActionAgentArgs): Promise<void> {
    if (!args?.organizationId || !args?.supervisorId || !args?.action) {
      throw new Error('organizationId, supervisorId e action são obrigatórios');
    }
    const repoArgs: RecordAuditActionArgs = {
      organizationId: args.organizationId,
      supervisorId: args.supervisorId,
      action: args.action,
      targetResourceType: args.targetResourceType ?? null,
      targetResourceId: args.targetResourceId ?? null,
      ip: args.ip ?? null,
      userAgent: args.userAgent ?? null,
      payload: args.payload ?? null,
    };
    await recordSupervisorAuditAction(this.env, repoArgs);
  }

  async verifyMfa(args: VerifyMfaArgs): Promise<VerifyMfaResult> {
    if (!args?.supervisorId || typeof args.code !== 'string') {
      return { ok: false, reason: 'invalid_args' };
    }

    const bypass = this.env.MFA_DEV_BYPASS === '1';
    if (bypass && args.code === '000000') {
      return { ok: true };
    }

    const secret = await getSupervisorMfaSecret(this.env, {
      organizationId: this.state.orgId ?? '',
      supervisorId: args.supervisorId,
    });
    if (!secret) {
      return { ok: false, reason: 'mfa_not_enabled' };
    }

    // Comparacao simples: o codigo fornecido precisa casar com o hash
    // gerado a partir dele. Em producao real isso seria bcrypt.compare.
    const candidateHash = hashTotpCode(args.code);
    if (candidateHash !== secret.secret_hash) {
      return { ok: false, reason: 'code_mismatch' };
    }

    if (this.state.orgId) {
      await markSupervisorMfaVerified(this.env, {
        organizationId: this.state.orgId,
        supervisorId: args.supervisorId,
      }).catch(() => undefined);
    }

    return { ok: true };
  }

  async setupMfa(args: { organizationId: string; supervisorId: string }): Promise<{
    secret: string;
    secretHash: string;
    otpauthUrl: string;
  }> {
    // TOTP simulado: o "secret" é um identificador de 6 digitos + suffix.
    // Em producao real usaríamos `speakeasy.generateSecret()`.
    const secret = `MFA-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const secretHash = hashTotpCode(secret);
    await upsertSupervisorMfaSecret(this.env, {
      organizationId: args.organizationId,
      supervisorId: args.supervisorId,
      secretHash,
    });
    const otpauthUrl = `otpauth://totp/FisioFlow:${encodeURIComponent(args.supervisorId)}?secret=${secret}&issuer=FisioFlow`;
    return { secret, secretHash, otpauthUrl };
  }
}