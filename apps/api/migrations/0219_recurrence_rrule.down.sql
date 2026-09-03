-- Rollback: 0219_recurrence_rrule.down.sql
-- Reverte a adição de rrule/series_end_at/is_active em recurring_series.
--
-- ATENCAO: este rollback é destrutivo apenas para colunas adicionadas pela
-- migration 0219. Colunas anteriores da tabela (recurrence_type, etc.)
-- permanecem intactas. Antes de aplicar em produção:
--   1. Confirmar que nenhuma série ativa usa rrule (SELECT COUNT ... WHERE rrule IS NOT NULL)
--   2. Snapshot da tabela se houver dados em rrule

DROP INDEX IF EXISTS idx_recurring_series_org_active_end;

ALTER TABLE recurring_series
  DROP COLUMN IF EXISTS is_active,
  DROP COLUMN IF EXISTS series_end_at,
  DROP COLUMN IF EXISTS rrule;