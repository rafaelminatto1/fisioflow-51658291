-- Rollback conservador: mantém dados/tabela para não apagar histórico clínico.
DROP POLICY IF EXISTS policy_patient_protocols_isolation ON patient_protocols;
DROP INDEX IF EXISTS uq_patient_protocols_active;
DROP INDEX IF EXISTS idx_patient_protocols_org_protocol;
DROP INDEX IF EXISTS idx_patient_protocols_org_patient;
