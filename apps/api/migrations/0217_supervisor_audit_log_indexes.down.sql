-- Rollback: 0217_supervisor_audit_log_indexes.down.sql
DROP INDEX IF EXISTS idx_supervisor_audit_action;
DROP INDEX IF EXISTS idx_supervisor_audit_supervisor;