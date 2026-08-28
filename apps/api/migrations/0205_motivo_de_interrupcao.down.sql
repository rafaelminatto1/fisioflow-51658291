-- Reverte 0205.
-- DESTRUTIVO: perde a classificação de motivo de saída já coletada, que não é
-- recuperável de outra fonte — ninguém vai perguntar de novo ao paciente.
DROP INDEX IF EXISTS idx_discharge_events_interruption;
ALTER TABLE discharge_events
  DROP CONSTRAINT IF EXISTS discharge_events_interruption_coerente_chk;
ALTER TABLE discharge_events
  DROP CONSTRAINT IF EXISTS discharge_events_interruption_reason_chk;
ALTER TABLE discharge_events DROP COLUMN IF EXISTS interruption_reason;
