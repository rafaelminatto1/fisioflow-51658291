DROP INDEX IF EXISTS idx_exercise_media_attachments_org;
ALTER TABLE exercise_media_attachments DROP COLUMN IF EXISTS organization_id;
ALTER TABLE group_classes DROP COLUMN IF EXISTS status;
ALTER TABLE group_checkins DROP COLUMN IF EXISTS created_at;
ALTER TABLE group_enrollments
  DROP COLUMN IF EXISTS updated_at, DROP COLUMN IF EXISTS created_at,
  DROP COLUMN IF EXISTS valid_until, DROP COLUMN IF EXISTS joined_at;
ALTER TABLE pre_registrations
  DROP COLUMN IF EXISTS patient_id, DROP COLUMN IF EXISTS converted_at;
ALTER TABLE patient_exercise_logs
  DROP COLUMN IF EXISTS duration_seconds, DROP COLUMN IF EXISTS reps_completed,
  DROP COLUMN IF EXISTS sets_completed, DROP COLUMN IF EXISTS completed_at,
  DROP COLUMN IF EXISTS prescription_id;
ALTER TABLE patient_portal_users
  DROP COLUMN IF EXISTS deleted_at, DROP COLUMN IF EXISTS is_active,
  DROP COLUMN IF EXISTS locale, DROP COLUMN IF EXISTS push_token,
  DROP COLUMN IF EXISTS biometric_enabled, DROP COLUMN IF EXISTS last_login_at,
  DROP COLUMN IF EXISTS magic_link_expires_at, DROP COLUMN IF EXISTS magic_link_token,
  DROP COLUMN IF EXISTS otp_secret, DROP COLUMN IF EXISTS email;
