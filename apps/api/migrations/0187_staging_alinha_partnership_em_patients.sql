-- 0187 — Alinha staging com produção: colunas de parceria em patients
--
-- A varredura de schema encontrou drift: `patients.partnership_id` e
-- `patients.partnership_role` existem em produção mas não em staging, então
-- `routes/partnerships.ts` e `routes/patients.ts` funcionam em produção e
-- estouram em staging — exatamente o inverso do que se espera de um ambiente
-- de teste, e a razão de o drift ter passado despercebido.
--
-- Idempotente: em produção não faz nada.

ALTER TABLE patients
  ADD COLUMN IF NOT EXISTS partnership_id uuid,
  ADD COLUMN IF NOT EXISTS partnership_role varchar(50);

CREATE INDEX IF NOT EXISTS idx_patients_partnership_id
  ON patients (partnership_id) WHERE partnership_id IS NOT NULL;
