-- Reverte 0200_protocolo_por_patologia.sql
--
-- Destrutivo: derruba `pathology_id`, e com ela o registro de qual patologia
-- cada protocolo tratava. A normalização de `is_primary` NÃO é revertida — as
-- primárias extras desmarcadas pela migração não são remarcadas, porque não há
-- como distinguir "foi desmarcada pela migração" de "o fisio desmarcou depois".

DROP TRIGGER IF EXISTS trg_patient_pathologies_primaria_unica ON patient_pathologies;
DROP FUNCTION IF EXISTS patient_pathologies_primaria_unica();

DROP INDEX IF EXISTS uq_patient_pathologies_primary;

DROP TRIGGER IF EXISTS trg_patient_protocols_valida_patologia ON patient_protocols;
DROP FUNCTION IF EXISTS patient_protocols_valida_patologia();

DROP INDEX IF EXISTS idx_patient_protocols_pathology;

ALTER TABLE patient_protocols DROP CONSTRAINT IF EXISTS fk_patient_protocols_pathology;
ALTER TABLE patient_protocols DROP COLUMN IF EXISTS pathology_id;
