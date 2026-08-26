-- Rollback 0193 — remove o estagiário do atendimento
--
-- Destrutivo: perde a designação de estagiário de todos os atendimentos e sessões.

DROP INDEX IF EXISTS idx_sessions_intern_id;
ALTER TABLE sessions DROP COLUMN IF EXISTS intern_id;

DROP INDEX IF EXISTS idx_appointments_org_intern_date;
ALTER TABLE appointments DROP COLUMN IF EXISTS intern_id;
