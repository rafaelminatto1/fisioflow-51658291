-- Reverte 0227: desfaz apenas os vínculos criados pela migration.
UPDATE sessions s
   SET appointment_id = NULL,
       updated_at = now()
  FROM sessions_appointment_backfill_0227 b
 WHERE s.id = b.session_id
   AND s.appointment_id = b.appointment_id;

DROP TABLE IF EXISTS sessions_appointment_backfill_0227;
