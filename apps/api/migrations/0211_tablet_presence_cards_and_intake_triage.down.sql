-- 0181_tablet_presence_cards_and_intake_triage.down.sql

BEGIN;

DROP TABLE IF EXISTS patient_attendance_items CASCADE;
DROP TABLE IF EXISTS patient_attendance_cards CASCADE;
DROP TABLE IF EXISTS patient_intake_tokens CASCADE;

ALTER TABLE patients DROP COLUMN IF EXISTS sport_activity;
ALTER TABLE patients DROP COLUMN IF EXISTS neighborhood;
ALTER TABLE patients DROP COLUMN IF EXISTS patient_type;
ALTER TABLE patients DROP COLUMN IF EXISTS acquisition_channel;
ALTER TABLE patients DROP COLUMN IF EXISTS previous_surgeries;
ALTER TABLE patients DROP COLUMN IF EXISTS main_complaint;

COMMIT;
