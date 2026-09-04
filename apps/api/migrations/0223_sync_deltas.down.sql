-- Migration 0223 DOWN: Sync Deltas (R8.4 — Offline-First Mobile)
--
-- Reversão destrutiva — apaga o histórico de cursores de sync. Os
-- clientes vão re-sincronizar do zero (full diff) na próxima abertura.
BEGIN;

DROP POLICY IF EXISTS org_isolation_sync_deltas ON sync_deltas;
DROP INDEX IF EXISTS idx_sync_deltas_org_user;
DROP TABLE IF EXISTS sync_deltas;

COMMIT;
