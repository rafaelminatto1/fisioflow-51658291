-- OAuth state de uso único para integrações Google.
CREATE TABLE IF NOT EXISTS google_oauth_states (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL,
  user_id TEXT NOT NULL,
  state_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS google_oauth_states_expiry_idx
  ON google_oauth_states (expires_at);

ALTER TABLE google_oauth_states ENABLE ROW LEVEL SECURITY;
ALTER TABLE google_oauth_states FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS google_oauth_states_org_isolation ON google_oauth_states;
CREATE POLICY google_oauth_states_org_isolation ON google_oauth_states
  FOR ALL
  USING (organization_id::text = current_setting('app.org_id', true))
  WITH CHECK (organization_id::text = current_setting('app.org_id', true));
