import type { AuthUser } from '../auth';

export type ApprovalStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'executing'
  | 'executed'
  | 'expired'
  | 'execution_failed';

export type ApprovalRecord = {
  id: string;
  organizationId: string;
  requestedBy: string;
  requestedRole: string;
  toolName: string;
  arguments: Record<string, unknown>;
  argumentsHash: string;
  idempotencyKey: string;
  status: ApprovalStatus;
  expiresAt: string;
  approvedBy?: string | null;
  rejectionReason?: string | null;
  executionStartedAt?: string | null;
  executedAt?: string | null;
  executionError?: string | null;
  createdAt?: string;
};

type ApprovalRow = {
  id: string;
  organization_id: string;
  requested_by: string;
  requested_role: string;
  tool_name: string;
  arguments: Record<string, unknown>;
  arguments_hash: string;
  idempotency_key: string;
  status: ApprovalStatus;
  expires_at: string;
  approved_by?: string | null;
  rejection_reason?: string | null;
  execution_started_at?: string | null;
  executed_at?: string | null;
  execution_error?: string | null;
  created_at?: string;
};

export type ApprovalStore = {
  query: <Row = ApprovalRow>(text: string, params?: unknown[]) => Promise<{ rows: Row[] }>;
};

export class ApprovalIdempotencyConflictError extends Error {
  constructor() {
    super('A chave de idempotência já está associada a uma ação diferente.');
  }
}

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, item]) => [key, canonicalize(item)])
    );
  }
  return value;
}

function toApprovalRecord(row: ApprovalRow): ApprovalRecord {
  return {
    id: row.id,
    organizationId: row.organization_id,
    requestedBy: row.requested_by,
    requestedRole: row.requested_role,
    toolName: row.tool_name,
    arguments: row.arguments,
    argumentsHash: row.arguments_hash,
    idempotencyKey: row.idempotency_key,
    status: row.status,
    expiresAt: row.expires_at,
    approvedBy: row.approved_by,
    rejectionReason: row.rejection_reason,
    executionStartedAt: row.execution_started_at,
    executedAt: row.executed_at,
    executionError: row.execution_error,
    createdAt: row.created_at,
  };
}

export async function hashApprovalPayload(
  toolName: string,
  arguments_: Record<string, unknown>
): Promise<string> {
  const payload = JSON.stringify({ toolName, arguments: canonicalize(arguments_) });
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(payload));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function verifyApprovalPayload(
  approval: Pick<ApprovalRecord, 'toolName' | 'arguments' | 'argumentsHash'>
): Promise<boolean> {
  return (
    (await hashApprovalPayload(approval.toolName, approval.arguments)) === approval.argumentsHash
  );
}

export async function createApprovalRequest(
  store: ApprovalStore,
  input: {
    actor: Pick<AuthUser, 'uid' | 'organizationId' | 'role'>;
    toolName: string;
    arguments: Record<string, unknown>;
    idempotencyKey: string;
    expiresAt: Date;
  }
): Promise<ApprovalRecord> {
  const argumentsHash = await hashApprovalPayload(input.toolName, input.arguments);
  const inserted = await store.query<ApprovalRow>(
    `INSERT INTO approval_requests (
       organization_id, requested_by, requested_role, tool_name, arguments_hash, arguments, idempotency_key, expires_at
     ) VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8)
     ON CONFLICT (organization_id, idempotency_key) DO NOTHING
     RETURNING *`,
    [
      input.actor.organizationId,
      input.actor.uid,
      input.actor.role ?? 'viewer',
      input.toolName,
      argumentsHash,
      JSON.stringify(input.arguments),
      input.idempotencyKey,
      input.expiresAt.toISOString(),
    ]
  );

  if (inserted.rows[0]) return toApprovalRecord(inserted.rows[0]);

  const existing = await store.query<ApprovalRow>(
    `SELECT * FROM approval_requests WHERE organization_id = $1 AND idempotency_key = $2`,
    [input.actor.organizationId, input.idempotencyKey]
  );
  const approval = existing.rows[0];
  if (
    !approval ||
    approval.tool_name !== input.toolName ||
    approval.arguments_hash !== argumentsHash
  ) {
    throw new ApprovalIdempotencyConflictError();
  }
  return toApprovalRecord(approval);
}

export async function listApprovalRequests(
  store: ApprovalStore,
  organizationId: string
): Promise<ApprovalRecord[]> {
  const result = await store.query<ApprovalRow>(
    `SELECT *
       FROM approval_requests
      WHERE organization_id = $1
        AND status IN ('pending', 'approved')
        AND expires_at > now()
      ORDER BY created_at ASC`,
    [organizationId]
  );
  return result.rows.map(toApprovalRecord);
}

export async function approveApprovalRequest(
  store: ApprovalStore,
  approvalId: string,
  organizationId: string,
  approvedBy: string
): Promise<ApprovalRecord | null> {
  const result = await store.query<ApprovalRow>(
    `UPDATE approval_requests
        SET status = 'approved', approved_by = $3, updated_at = now()
      WHERE id = $1
        AND organization_id = $2
        AND requested_by <> $3
        AND status = 'pending'
        AND expires_at > now()
      RETURNING *`,
    [approvalId, organizationId, approvedBy]
  );
  return result.rows[0] ? toApprovalRecord(result.rows[0]) : null;
}

export async function rejectApprovalRequest(
  store: ApprovalStore,
  approvalId: string,
  organizationId: string,
  reason: string | null
): Promise<ApprovalRecord | null> {
  const result = await store.query<ApprovalRow>(
    `UPDATE approval_requests
        SET status = 'rejected', rejection_reason = $3, updated_at = now()
      WHERE id = $1
        AND organization_id = $2
        AND status = 'pending'
        AND expires_at > now()
      RETURNING *`,
    [approvalId, organizationId, reason]
  );
  return result.rows[0] ? toApprovalRecord(result.rows[0]) : null;
}

export async function claimApprovalExecution(
  store: ApprovalStore,
  approvalId: string,
  organizationId: string
): Promise<ApprovalRecord | null> {
  const result = await store.query<ApprovalRow>(
    `UPDATE approval_requests
        SET status = 'executing', execution_started_at = now(), updated_at = now()
      WHERE id = $1
        AND organization_id = $2
        AND status = 'approved'
        AND expires_at > now()
      RETURNING *`,
    [approvalId, organizationId]
  );
  return result.rows[0] ? toApprovalRecord(result.rows[0]) : null;
}

export async function completeApprovalExecution(
  store: ApprovalStore,
  approvalId: string,
  organizationId: string
): Promise<ApprovalRecord | null> {
  const result = await store.query<ApprovalRow>(
    `UPDATE approval_requests
        SET status = 'executed', executed_at = now(), updated_at = now()
      WHERE id = $1 AND organization_id = $2 AND status = 'executing'
      RETURNING *`,
    [approvalId, organizationId]
  );
  return result.rows[0] ? toApprovalRecord(result.rows[0]) : null;
}

export async function failApprovalExecution(
  store: ApprovalStore,
  approvalId: string,
  organizationId: string,
  error: string
): Promise<void> {
  await store.query(
    `UPDATE approval_requests
        SET status = 'execution_failed', execution_error = $3, updated_at = now()
      WHERE id = $1 AND organization_id = $2 AND status = 'executing'`,
    [approvalId, organizationId, error.slice(0, 2_000)]
  );
}
