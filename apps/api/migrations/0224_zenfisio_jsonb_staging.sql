-- Migration 0224: ZenFisio JSONB staging and audit
-- Raw payloads are retained for replay; operational tables remain relational.
BEGIN;

CREATE TABLE IF NOT EXISTS zenfisio_sync_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at TIMESTAMPTZ,
  mode TEXT NOT NULL CHECK (mode IN ('dry_run', 'apply')),
  source_start DATE NOT NULL,
  source_end DATE NOT NULL,
  raw_events INTEGER NOT NULL DEFAULT 0 CHECK (raw_events >= 0),
  staged_events INTEGER NOT NULL DEFAULT 0 CHECK (staged_events >= 0),
  imported_events INTEGER NOT NULL DEFAULT 0 CHECK (imported_events >= 0),
  failures INTEGER NOT NULL DEFAULT 0 CHECK (failures >= 0),
  summary JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(summary) = 'object')
);

CREATE TABLE IF NOT EXISTS zenfisio_calendar_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  sync_run_id UUID NOT NULL REFERENCES zenfisio_sync_runs(id),
  source_event_id TEXT,
  source_fingerprint TEXT NOT NULL,
  source_contact_id TEXT,
  event_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME,
  source_status TEXT,
  normalized_status TEXT NOT NULL,
  source_payload JSONB NOT NULL CHECK (jsonb_typeof(source_payload) = 'object'),
  appointment_id UUID REFERENCES appointments(id),
  imported_at TIMESTAMPTZ,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT zenfisio_calendar_event_identity CHECK (
    source_event_id IS NOT NULL OR source_fingerprint <> ''
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_zenfisio_calendar_source_event_id
  ON zenfisio_calendar_events (organization_id, source_event_id)
  WHERE source_event_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_zenfisio_calendar_source_fingerprint
  ON zenfisio_calendar_events (organization_id, source_fingerprint);

CREATE INDEX IF NOT EXISTS idx_zenfisio_sync_runs_org_started
  ON zenfisio_sync_runs (organization_id, started_at DESC);

CREATE INDEX IF NOT EXISTS idx_zenfisio_calendar_sync_run
  ON zenfisio_calendar_events (sync_run_id);

CREATE INDEX IF NOT EXISTS idx_zenfisio_calendar_event_date_status
  ON zenfisio_calendar_events (organization_id, event_date, normalized_status);

CREATE INDEX IF NOT EXISTS idx_zenfisio_calendar_contact
  ON zenfisio_calendar_events (organization_id, source_contact_id);

ALTER TABLE zenfisio_sync_runs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS org_isolation_zenfisio_sync_runs ON zenfisio_sync_runs;
CREATE POLICY org_isolation_zenfisio_sync_runs ON zenfisio_sync_runs
  FOR ALL TO authenticated
  USING (organization_id::text = current_setting('app.org_id', true))
  WITH CHECK (organization_id::text = current_setting('app.org_id', true));

ALTER TABLE zenfisio_calendar_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS org_isolation_zenfisio_calendar_events ON zenfisio_calendar_events;
CREATE POLICY org_isolation_zenfisio_calendar_events ON zenfisio_calendar_events
  FOR ALL TO authenticated
  USING (organization_id::text = current_setting('app.org_id', true))
  WITH CHECK (organization_id::text = current_setting('app.org_id', true));

COMMENT ON TABLE zenfisio_sync_runs IS
  'Auditoria das execuções do staging JSONB do ZenFisio; não substitui o sync operacional.';
COMMENT ON TABLE zenfisio_calendar_events IS
  'Payload bruto de eventos do ZenFisio para replay, auditoria e idempotência.';

COMMIT;
