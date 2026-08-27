-- 0200_protocolo_por_patologia.sql
-- Um paciente acumula várias patologias ao longo do tempo e trata uma de cada
-- vez. Duas peças faltavam para isso ser representável:
--
--   1. O protocolo atribuído não dizia QUAL patologia ele trata. Um paciente com
--      histórico de lombalgia que chega com uma tendinopatia nova ganhava um
--      protocolo solto, sem vínculo com o diagnóstico que o motivou.
--   2. `is_primary` existia em patient_pathologies mas nada garantia que houvesse
--      no máximo uma — e a listagem nem a consultava, escolhia a "condição
--      principal" por ordem alfabética do nome.
--
-- Esta migração resolve (1) com uma coluna opcional e (2) com normalização +
-- índice único parcial + trigger de troca automática.

-- ---------------------------------------------------------------------------
-- 1. Protocolo aponta a patologia que trata
-- ---------------------------------------------------------------------------

ALTER TABLE patient_protocols
  ADD COLUMN IF NOT EXISTS pathology_id uuid;

DO $$ BEGIN
  ALTER TABLE patient_protocols
    ADD CONSTRAINT fk_patient_protocols_pathology
    FOREIGN KEY (pathology_id) REFERENCES patient_pathologies(id) ON DELETE SET NULL;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_patient_protocols_pathology
  ON patient_protocols(pathology_id)
  WHERE pathology_id IS NOT NULL AND deleted_at IS NULL;

-- A FK garante que a patologia existe, não que ela seja DO MESMO paciente.
-- Sem esta checagem dava para atribuir a um paciente um protocolo apontando
-- para o diagnóstico de outro — e o vínculo silenciosamente atravessaria
-- prontuários.
CREATE OR REPLACE FUNCTION patient_protocols_valida_patologia()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  dono uuid;
BEGIN
  IF NEW.pathology_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT patient_id INTO dono
  FROM patient_pathologies
  WHERE id = NEW.pathology_id;

  IF dono IS DISTINCT FROM NEW.patient_id THEN
    RAISE EXCEPTION
      'patologia % nao pertence ao paciente %', NEW.pathology_id, NEW.patient_id
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_patient_protocols_valida_patologia ON patient_protocols;
CREATE TRIGGER trg_patient_protocols_valida_patologia
  BEFORE INSERT OR UPDATE OF pathology_id, patient_id ON patient_protocols
  FOR EACH ROW
  EXECUTE FUNCTION patient_protocols_valida_patologia();

-- ---------------------------------------------------------------------------
-- 2. No máximo uma patologia primária por paciente
-- ---------------------------------------------------------------------------

-- Normaliza a base antes de criar o índice: onde houver mais de uma marcada,
-- fica a mais recente por diagnóstico (empate: a criada por último).
WITH ranqueadas AS (
  SELECT
    id,
    ROW_NUMBER() OVER (
      PARTITION BY patient_id
      ORDER BY diagnosed_at DESC NULLS LAST, created_at DESC, id DESC
    ) AS posicao
  FROM patient_pathologies
  WHERE is_primary IS TRUE AND deleted_at IS NULL
)
UPDATE patient_pathologies pp
SET is_primary = FALSE,
    updated_at = now()
FROM ranqueadas r
WHERE pp.id = r.id AND r.posicao > 1;

CREATE UNIQUE INDEX IF NOT EXISTS uq_patient_pathologies_primary
  ON patient_pathologies(patient_id)
  WHERE is_primary IS TRUE AND deleted_at IS NULL;

-- Sem este trigger, marcar uma nova primária esbarraria no índice acima e o
-- fisio veria um erro de constraint. A troca tem que ser automática: quem entra
-- como primária desmarca a anterior na mesma transação.
CREATE OR REPLACE FUNCTION patient_pathologies_primaria_unica()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.is_primary IS NOT TRUE OR NEW.deleted_at IS NOT NULL THEN
    RETURN NEW;
  END IF;

  UPDATE patient_pathologies
  SET is_primary = FALSE,
      updated_at = now()
  WHERE patient_id = NEW.patient_id
    AND id <> NEW.id
    AND is_primary IS TRUE
    AND deleted_at IS NULL;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_patient_pathologies_primaria_unica ON patient_pathologies;
CREATE TRIGGER trg_patient_pathologies_primaria_unica
  BEFORE INSERT OR UPDATE OF is_primary, deleted_at ON patient_pathologies
  FOR EACH ROW
  EXECUTE FUNCTION patient_pathologies_primaria_unica();
