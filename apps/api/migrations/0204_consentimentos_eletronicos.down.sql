-- Reverte 0204.
-- DESTRUTIVO: apaga o histórico de consentimentos, que é justamente a prova
-- legal do aceite. Exportar `consent_records` antes de rodar isto em produção.
DROP POLICY IF EXISTS org_isolation_consent_records ON consent_records;
DROP INDEX IF EXISTS idx_consent_records_pre_registration;
DROP INDEX IF EXISTS idx_consent_records_patient;
DROP TABLE IF EXISTS consent_records;
