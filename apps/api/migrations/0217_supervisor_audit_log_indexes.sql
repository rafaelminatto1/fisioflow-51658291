-- Migration: 0217_supervisor_audit_log_indexes.sql
-- Indices adicionais para a tabela supervisor_audit_log (R5 Fase 2).
-- Mantidos em migration separada para refletir a separacao entre
-- criacao/ajuste da tabela (0216) e ajustes de performance/consulta (0217).

CREATE INDEX IF NOT EXISTS idx_supervisor_audit_supervisor
  ON supervisor_audit_log (supervisor_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_supervisor_audit_action
  ON supervisor_audit_log (action, created_at DESC);