BEGIN;

CREATE TABLE patient_calendar_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  mode TEXT NOT NULL CHECK (mode IN ('manual', 'google', 'ical_subscription', 'local_device')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('pending', 'active', 'revoked', 'error')),
  provider_account_email TEXT,
  encrypted_refresh_token TEXT,
  token_key_version INTEGER,
  calendar_id TEXT,
  scope TEXT,
  consented_at TIMESTAMPTZ,
  consent_source TEXT,
  revoked_at TIMESTAMPTZ,
  last_synced_at TIMESTAMPTZ,
  last_error_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, patient_id)
);

COMMENT ON COLUMN patient_calendar_preferences.encrypted_refresh_token IS
  'Ciphertext envelope only; OAuth refresh tokens must never be stored as plaintext.';
COMMENT ON COLUMN patient_calendar_preferences.consented_at IS
  'Timestamp of the patient consent that enabled automatic calendar synchronization.';
COMMENT ON COLUMN patient_calendar_preferences.consent_source IS
  'Auditable source of the patient calendar synchronization consent.';

CREATE TABLE patient_calendar_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  appointment_id UUID REFERENCES appointments(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL CHECK (purpose IN ('appointment_action', 'calendar_subscription', 'oauth_state')),
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ,
  used_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON COLUMN patient_calendar_links.token_hash IS
  'SHA-256 hash of an opaque capability token; the plaintext token is never persisted.';

CREATE TABLE patient_calendar_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  appointment_id UUID NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
  provider TEXT NOT NULL CHECK (provider IN ('google', 'ical', 'local_device')),
  external_event_id TEXT,
  event_uid TEXT NOT NULL,
  source_version TEXT NOT NULL,
  sync_status TEXT NOT NULL DEFAULT 'pending' CHECK (sync_status IN ('pending', 'synced', 'cancelled', 'error')),
  last_error_code TEXT,
  synced_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, appointment_id, provider)
);

CREATE INDEX idx_patient_calendar_preferences_patient
  ON patient_calendar_preferences (organization_id, patient_id);
CREATE INDEX idx_patient_calendar_links_lookup
  ON patient_calendar_links (token_hash) WHERE revoked_at IS NULL;
CREATE INDEX idx_patient_calendar_events_appointment
  ON patient_calendar_events (organization_id, appointment_id);

ALTER TABLE patient_calendar_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE patient_calendar_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE patient_calendar_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY org_isolation_patient_calendar_preferences
  ON patient_calendar_preferences FOR ALL TO authenticated
  USING (organization_id::text = current_setting('app.org_id', true))
  WITH CHECK (organization_id::text = current_setting('app.org_id', true));
CREATE POLICY org_isolation_patient_calendar_links
  ON patient_calendar_links FOR ALL TO authenticated
  USING (organization_id::text = current_setting('app.org_id', true))
  WITH CHECK (organization_id::text = current_setting('app.org_id', true));
CREATE POLICY org_isolation_patient_calendar_events
  ON patient_calendar_events FOR ALL TO authenticated
  USING (organization_id::text = current_setting('app.org_id', true))
  WITH CHECK (organization_id::text = current_setting('app.org_id', true));

COMMIT;
