-- Migration 0209: Índices de otimização de consultas críticas
-- 1. Acelera listagem e busca paginada de exercícios públicos/ativos
CREATE INDEX IF NOT EXISTS idx_exercises_active_pub_name 
  ON exercises (is_active, is_public, name);

-- 2. Acelera verificação de fisioterapeutas com agendamentos vinculados
CREATE INDEX IF NOT EXISTS idx_appointments_org_therapist 
  ON appointments (organization_id, therapist_id) 
  WHERE (deleted_at IS NULL);

-- 3. Acelera a consulta de aniversariantes do dia
CREATE INDEX IF NOT EXISTS idx_patients_dob_month_day 
  ON patients (organization_id, EXTRACT(month FROM date_of_birth), EXTRACT(day FROM date_of_birth)) 
  WHERE (deleted_at IS NULL AND date_of_birth IS NOT NULL);
