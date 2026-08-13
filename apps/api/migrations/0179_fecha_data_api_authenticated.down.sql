-- Reverte 0179.
--
-- ATENCAO: isto REABRE a Neon Data API para qualquer JWT do sistema. Enquanto
-- houver tabela sem RLS em `public`, ela volta a ser legivel e gravavel por
-- qualquer usuario logado, direto da internet, sem passar pelo Worker.
--
-- So rode isto se a Data API for passar a ser usada de verdade — e, nesse caso,
-- o certo NAO e restaurar o acesso em bloco como abaixo, e sim conceder tabela
-- a tabela, com policies escritas sobre `request.jwt.claim.sub` (o usuario).
-- `app.org_id` nao serve para isso: numa instalacao de clinica unica ele tem o
-- mesmo valor para todo mundo.

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated;
