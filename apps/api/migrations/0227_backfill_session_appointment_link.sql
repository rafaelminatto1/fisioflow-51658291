-- 0227: vincula sessões órfãs (appointment_id NULL) ao agendamento correspondente.
--
-- Motivo: a aba Evolução hidrata o editor buscando a sessão por `appointment_id`
-- (GET /api/sessions?appointmentId=...), enquanto o Histórico lista por paciente.
-- Sessões criadas pela importação clínica ficaram sem `appointment_id`, então o
-- texto aparecia no Histórico e o editor abria vazio.
--
-- Estratégia (conservadora, só vínculos 1:1):
--   passo 1 — mesma data E mesmo horário de início;
--   passo 2 — agendamento único do paciente naquele dia.
-- Em ambos os passos o agendamento não pode já ter sessão vinculada.
--
-- O que foi alterado fica registrado em `sessions_appointment_backfill_0227`
-- para permitir reversão exata (ver .down.sql).

CREATE TABLE IF NOT EXISTS sessions_appointment_backfill_0227 (
  session_id uuid PRIMARY KEY,
  appointment_id uuid NOT NULL,
  match_kind text NOT NULL,
  linked_at timestamptz NOT NULL DEFAULT now()
);

-- Passo 1: data + horário exatos
WITH cand AS (
  SELECT s.id AS sid, a.id AS aid,
         count(*) OVER (PARTITION BY s.id) AS n_appt,
         count(*) OVER (PARTITION BY a.id) AS n_sess
  FROM sessions s
  JOIN appointments a
    ON a.patient_id = s.patient_id
   AND a.organization_id = s.organization_id
   AND a.date = s.date::date
   AND a.start_time = s.date::time
  WHERE s.appointment_id IS NULL
    AND NOT EXISTS (SELECT 1 FROM sessions s2 WHERE s2.appointment_id = a.id)
),
picked AS (
  SELECT sid, aid FROM cand WHERE n_appt = 1 AND n_sess = 1
),
upd AS (
  UPDATE sessions s
     SET appointment_id = p.aid,
         updated_at = now()
    FROM picked p
   WHERE s.id = p.sid
  RETURNING s.id, s.appointment_id
)
INSERT INTO sessions_appointment_backfill_0227 (session_id, appointment_id, match_kind)
SELECT id, appointment_id, 'exact_datetime' FROM upd
ON CONFLICT (session_id) DO NOTHING;

-- Passo 2: agendamento único do paciente no dia (horário divergente)
WITH cand AS (
  SELECT s.id AS sid, a.id AS aid,
         count(*) OVER (PARTITION BY s.id) AS n_appt,
         count(*) OVER (PARTITION BY a.id) AS n_sess
  FROM sessions s
  JOIN appointments a
    ON a.patient_id = s.patient_id
   AND a.organization_id = s.organization_id
   AND a.date = s.date::date
  WHERE s.appointment_id IS NULL
    AND NOT EXISTS (SELECT 1 FROM sessions s2 WHERE s2.appointment_id = a.id)
),
picked AS (
  SELECT sid, aid FROM cand WHERE n_appt = 1 AND n_sess = 1
),
upd AS (
  UPDATE sessions s
     SET appointment_id = p.aid,
         updated_at = now()
    FROM picked p
   WHERE s.id = p.sid
  RETURNING s.id, s.appointment_id
)
INSERT INTO sessions_appointment_backfill_0227 (session_id, appointment_id, match_kind)
SELECT id, appointment_id, 'same_day_unique' FROM upd
ON CONFLICT (session_id) DO NOTHING;
