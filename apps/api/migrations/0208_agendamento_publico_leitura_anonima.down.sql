-- Reverte 0208.
-- Ao reverter, o agendamento público volta a responder "Perfil não encontrado"
-- e o check-in por token volta a responder "Token inválido" — que era o
-- comportamento antes desta migration.
DROP POLICY IF EXISTS anon_checkin_token_appointments ON appointments;
DROP POLICY IF EXISTS anon_booking_slug_profiles ON profiles;
