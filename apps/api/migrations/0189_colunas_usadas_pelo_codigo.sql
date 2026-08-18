-- 0189 — Cria colunas que o código escreve mas o banco não tem
--
-- Encontradas pelo `scripts/check-drizzle-schema.mjs`. Critério aplicado: onde
-- o código realmente usa o campo, a coluna é criada; onde ninguém usa, o schema
-- TS é que foi alinhado ao banco (sem migration).
--
-- * organizations.type — a migration 0074 (hierarquia enterprise) declarava a
--   coluna mas nunca foi aplicada; `enterprise-bi` e o schema Drizzle a esperam.
-- * exercise_prescriptions.target_weekly_frequency / has_home_exercises —
--   `routes/clinical/resources.ts` grava os dois ao criar e ao atualizar
--   prescrição; sem as colunas, o insert falha.
-- * protocol_exercises.updated_at — declarada no schema Drizzle; como toda
--   query Drizzle pede todas as colunas declaradas, a ausência quebrava a
--   tabela inteira.

ALTER TABLE organizations
  ADD COLUMN IF NOT EXISTS type varchar(50) DEFAULT 'clinic';

ALTER TABLE exercise_prescriptions
  ADD COLUMN IF NOT EXISTS target_weekly_frequency integer DEFAULT 3,
  ADD COLUMN IF NOT EXISTS has_home_exercises boolean DEFAULT true;

ALTER TABLE protocol_exercises
  ADD COLUMN IF NOT EXISTS updated_at timestamp DEFAULT now();

COMMENT ON COLUMN organizations.type IS 'clinic | enterprise — matriz de rede ou clínica independente.';
