CREATE TABLE approval_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  requested_by TEXT NOT NULL,
  requested_role TEXT NOT NULL,
  tool_name TEXT NOT NULL,
  arguments_hash TEXT NOT NULL,
  arguments JSONB NOT NULL,
  idempotency_key TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  approved_by TEXT,
  rejection_reason TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  execution_started_at TIMESTAMPTZ,
  executed_at TIMESTAMPTZ,
  execution_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT approval_requests_status_valid CHECK (
    status IN ('pending', 'approved', 'rejected', 'executing', 'executed', 'expired', 'execution_failed')
  ),
  CONSTRAINT approval_requests_execution_timestamps_valid CHECK (
    (status NOT IN ('executing', 'executed', 'execution_failed')) OR execution_started_at IS NOT NULL
  ),
  CONSTRAINT approval_requests_idempotency_unique UNIQUE (organization_id, idempotency_key)
);

CREATE INDEX idx_approval_requests_org_pending
  ON approval_requests (organization_id, created_at DESC)
  WHERE status = 'pending';

CREATE INDEX idx_approval_requests_org_expiry
  ON approval_requests (organization_id, expires_at)
  WHERE status IN ('pending', 'approved');

ALTER TABLE approval_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY org_isolation_approval_requests ON approval_requests
  FOR ALL
  USING (organization_id::text = current_setting('app.org_id', true))
  WITH CHECK (organization_id::text = current_setting('app.org_id', true));
