-- 0184 — Forma de pagamento e parcelamento no agendamento
-- O modal da agenda já coletava forma de pagamento (pix/dinheiro/débito/crédito)
-- e parcelas do crédito, mas os campos eram descartados na API por não existirem
-- colunas correspondentes. Esta migração fecha a lacuna.

ALTER TABLE appointments
  ADD COLUMN IF NOT EXISTS payment_method varchar(30),
  ADD COLUMN IF NOT EXISTS installments integer DEFAULT 1;

-- Crédito é parcelado em no máximo 6x (regra da clínica); demais formas são 1x.
ALTER TABLE appointments
  DROP CONSTRAINT IF EXISTS appointments_installments_range;
ALTER TABLE appointments
  ADD CONSTRAINT appointments_installments_range
  CHECK (installments IS NULL OR (installments >= 1 AND installments <= 6));

COMMENT ON COLUMN appointments.payment_method IS 'pix | dinheiro | debito | credito | package';
COMMENT ON COLUMN appointments.installments IS 'Parcelas do crédito (1..6). Sempre 1 nas demais formas.';
