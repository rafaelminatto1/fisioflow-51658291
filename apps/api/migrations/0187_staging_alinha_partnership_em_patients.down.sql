-- Nao remove as colunas: em producao elas sao anteriores a esta migration e
-- podem conter dados. Reverter aqui destruiria informacao de parceria.
DROP INDEX IF EXISTS idx_patients_partnership_id;
