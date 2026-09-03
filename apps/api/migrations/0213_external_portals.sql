CREATE TABLE external_portals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  url TEXT NOT NULL,
  login_selectors JSONB NOT NULL,
  form_selectors JSONB NOT NULL,
  sensitive_fields TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_external_portals_org
  ON external_portals (organization_id, created_at DESC);

ALTER TABLE external_portals ENABLE ROW LEVEL SECURITY;

CREATE POLICY org_isolation_external_portals ON external_portals
  FOR ALL
  USING (organization_id = (NULLIF(current_setting('app.org_id', true), '')::uuid))
  WITH CHECK (organization_id = (NULLIF(current_setting('app.org_id', true), '')::uuid));

CREATE TABLE external_portal_handoffs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  portal_id UUID NOT NULL REFERENCES external_portals(id) ON DELETE CASCADE,
  run_id TEXT,
  live_view_url TEXT,
  status TEXT NOT NULL DEFAULT 'awaiting_handoff',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  CONSTRAINT external_portal_handoffs_status_valid CHECK (
    status IN ('awaiting_handoff', 'in_progress', 'completed', 'expired')
  )
);

CREATE INDEX idx_external_portal_handoffs_org
  ON external_portal_handoffs (organization_id, created_at DESC);

CREATE INDEX idx_external_portal_handoffs_portal
  ON external_portal_handoffs (portal_id);

ALTER TABLE external_portal_handoffs ENABLE ROW LEVEL SECURITY;

CREATE POLICY org_isolation_external_portal_handoffs ON external_portal_handoffs
  FOR ALL
  USING (organization_id = (NULLIF(current_setting('app.org_id', true), '')::uuid))
  WITH CHECK (organization_id = (NULLIF(current_setting('app.org_id', true), '')::uuid));