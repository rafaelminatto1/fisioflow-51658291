-- =============================================================================
-- 0208 — Agendamento público e check-in: leitura anônima com escopo estrito
-- =============================================================================
-- Mesmo defeito diagnosticado na 0206/0207, agora em `publicBooking.ts`.
--
-- O Worker conecta como `app_rls`, que não é dono e não tem BYPASSRLS. Nas
-- rotas anônimas o `app.org_id` fica vazio, então as policies de isolamento
-- avaliam falso e:
--   GET  /booking/:slug               -> "Perfil não encontrado" (SELECT em profiles)
--   GET  /booking/:slug/availability  -> idem
--   POST /booking                     -> idem
--   POST /checkin                     -> "Token inválido" (SELECT em appointments)
--
-- `public_booking_requests`, `fisio_links` e `fisio_link_analytics` estão todas
-- com 0 linhas, consistente com o fluxo nunca ter funcionado.
--
-- Mesma forma da 0207, pelas mesmas razões: `TO app_rls` (uma futura GRANT para
-- os papéis da Data API não abre o acesso junto) e escopo ao identificador que
-- o chamador JÁ possui, para que um SELECT sem filtro não vire listagem.
--
-- Sobre expor `profiles`: um perfil com `slug` preenchido e ativo optou por ter
-- página pública de agendamento — nome, especialidade, bio e serviços são o
-- conteúdo dessa página. A policy exige slug E ativo E o slug exato pedido, de
-- modo que perfis sem página continuam invisíveis.
-- =============================================================================

-- ---- profiles: página pública de agendamento -------------------------------
DROP POLICY IF EXISTS anon_booking_slug_profiles ON profiles;

CREATE POLICY anon_booking_slug_profiles ON profiles
  FOR SELECT
  TO app_rls
  USING (
    slug IS NOT NULL
    AND coalesce(is_active, true) = true
    AND coalesce(current_setting('app.org_id', true), '') = ''
    AND slug = coalesce(current_setting('app.booking_slug', true), '')
  );

COMMENT ON POLICY anon_booking_slug_profiles ON profiles IS
  'Página pública de agendamento. Só leitura, só perfis ativos COM slug, só sem '
  'contexto de organização, e só o slug declarado em app.booking_slug — que a '
  'rota grava na mesma transação do SELECT.';

-- ---- appointments: check-in do paciente por token ---------------------------
-- O token de check-in é gerado por agendamento, tem expiração própria e é a
-- credencial do paciente — mesmo papel do token de pré-cadastro.
DROP POLICY IF EXISTS anon_checkin_token_appointments ON appointments;

CREATE POLICY anon_checkin_token_appointments ON appointments
  FOR SELECT
  TO app_rls
  USING (
    checkin_token IS NOT NULL
    AND deleted_at IS NULL
    AND coalesce(current_setting('app.org_id', true), '') = ''
    AND checkin_token = coalesce(current_setting('app.checkin_token', true), '')
  );

COMMENT ON POLICY anon_checkin_token_appointments ON appointments IS
  'Check-in público por token. Só leitura, só o agendamento cujo checkin_token '
  'está em app.checkin_token, e só sem contexto de organização. A expiração do '
  'token é verificada na aplicação, não aqui.';
