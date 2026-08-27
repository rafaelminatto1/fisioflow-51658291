-- 0193 — Estagiário que executa o atendimento, ao lado do fisio responsável
--
-- Um atendimento tinha um único dono: `therapist_id`. Na clínica o fluxo real é
-- outro — o fisioterapeuta monta a conduta e assina, o estagiário executa o
-- atendimento e ajusta a conduta na evolução conforme a resposta do paciente.
--
-- Reaproveitar `therapist_id` para o estagiário apagaria quem é o responsável
-- legal pelo atendimento. Por isso a coluna é separada e opcional: `therapist_id`
-- continua sendo quem assina, `intern_id` é quem atende.

ALTER TABLE appointments
  ADD COLUMN IF NOT EXISTS intern_id uuid;

CREATE INDEX IF NOT EXISTS idx_appointments_org_intern_date
  ON appointments (organization_id, intern_id, date) WHERE intern_id IS NOT NULL;

COMMENT ON COLUMN appointments.intern_id IS
  'Estagiario que executa o atendimento. therapist_id continua sendo o fisioterapeuta responsavel.';

ALTER TABLE sessions
  ADD COLUMN IF NOT EXISTS intern_id uuid;

CREATE INDEX IF NOT EXISTS idx_sessions_intern_id
  ON sessions (intern_id) WHERE intern_id IS NOT NULL;

COMMENT ON COLUMN sessions.intern_id IS
  'Estagiario que executou a sessao. Autoria da ultima edicao continua em last_edited_by.';
