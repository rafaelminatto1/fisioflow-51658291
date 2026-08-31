-- Reverte 0206.
-- Ao reverter, o pré-cadastro por link volta a responder "Link expirado ou
-- inválido" para todo mundo — que era o comportamento antes desta migration.
DROP POLICY IF EXISTS anon_token_lookup_pre_registration_tokens ON pre_registration_tokens;
