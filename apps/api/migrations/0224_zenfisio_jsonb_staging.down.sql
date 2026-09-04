-- Migration 0224 DOWN: ZenFisio JSONB staging
BEGIN;

DROP POLICY IF EXISTS org_isolation_zenfisio_calendar_events ON zenfisio_calendar_events;
DROP POLICY IF EXISTS org_isolation_zenfisio_sync_runs ON zenfisio_sync_runs;
DROP INDEX IF EXISTS idx_zenfisio_calendar_contact;
DROP INDEX IF EXISTS idx_zenfisio_calendar_event_date_status;
DROP INDEX IF EXISTS idx_zenfisio_calendar_sync_run;
DROP INDEX IF EXISTS idx_zenfisio_sync_runs_org_started;
DROP INDEX IF EXISTS uq_zenfisio_calendar_source_fingerprint;
DROP INDEX IF EXISTS uq_zenfisio_calendar_source_event_id;
DROP TABLE IF EXISTS zenfisio_calendar_events;
DROP TABLE IF EXISTS zenfisio_sync_runs;

COMMIT;
