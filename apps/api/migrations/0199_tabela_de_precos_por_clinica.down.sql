-- Desfaz 0199. Destrutivo: apaga os preços configurados por cada clínica.
-- Sem a tabela, o app volta a usar os defaults de `src/config/pricing.ts`.

DROP POLICY IF EXISTS org_isolation_clinic_pricing ON clinic_pricing;
DROP TABLE IF EXISTS clinic_pricing;
