-- 0186 — Hierarquia de organizações (rede de clínicas)
--
-- `routes/enterprise-bi.ts` consulta `organizations.parent_id` para consolidar
-- filiais ("SELECT ... WHERE parent_id = $1 OR id = $1"). A coluna nunca
-- existiu, então as duas rotas do arquivo estouravam. A coluna é aditiva e
-- nullable: com uma organização só, a rota devolve "sem filiais configuradas",
-- que é o comportamento correto hoje.

ALTER TABLE organizations
  ADD COLUMN IF NOT EXISTS parent_id uuid;

ALTER TABLE organizations
  DROP CONSTRAINT IF EXISTS organizations_parent_id_fkey;
ALTER TABLE organizations
  ADD CONSTRAINT organizations_parent_id_fkey
  FOREIGN KEY (parent_id) REFERENCES organizations (id) ON DELETE SET NULL;

-- Uma organização não pode ser a própria matriz.
ALTER TABLE organizations
  DROP CONSTRAINT IF EXISTS organizations_parent_id_nao_ciclico;
ALTER TABLE organizations
  ADD CONSTRAINT organizations_parent_id_nao_ciclico
  CHECK (parent_id IS NULL OR parent_id <> id);

CREATE INDEX IF NOT EXISTS idx_organizations_parent_id
  ON organizations (parent_id) WHERE parent_id IS NOT NULL;

COMMENT ON COLUMN organizations.parent_id IS 'Matriz da rede; NULL para organização independente.';
