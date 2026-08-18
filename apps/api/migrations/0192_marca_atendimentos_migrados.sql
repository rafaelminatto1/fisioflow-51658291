-- 0192 — Distingue "importado do sistema antigo" de "pagamento pendente"
--
-- Os 14.603 atendimentos existentes vieram de um sistema que não registrava
-- pagamento. Todos estão com payment_status='pending', o que é tecnicamente
-- verdade e operacionalmente perigoso: a recepção abre um atendimento de 2023,
-- lê "não pago" e cobra de novo.
--
-- Não há backfill possível — valor e forma de pagamento nunca existiram. O que
-- dá para fazer é ser honesto sobre isso: `payment_legacy` marca o atendimento
-- como "sem registro de pagamento por ser anterior à migração", e a interface
-- passa a dizer isso em vez de "pendente".
--
-- O corte é exato: a gravação de pagamento passou a funcionar em 2026-08-17
-- (migration 0184). Tudo anterior a isso nunca teve como registrar.

ALTER TABLE appointments
  ADD COLUMN IF NOT EXISTS payment_legacy boolean NOT NULL DEFAULT false;

UPDATE appointments
   SET payment_legacy = true
 WHERE payment_legacy = false
   AND payment_method IS NULL
   AND (payment_status IS NULL OR payment_status = 'pending')
   AND created_at < TIMESTAMPTZ '2026-08-17 00:00:00-03';

CREATE INDEX IF NOT EXISTS idx_appointments_payment_legacy
  ON appointments (organization_id) WHERE payment_legacy = true;

COMMENT ON COLUMN appointments.payment_legacy IS
  'Atendimento migrado de sistema que nao registrava pagamento. Nao e cobranca pendente: e ausencia de registro.';
