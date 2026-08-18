ALTER TABLE protocol_exercises DROP COLUMN IF EXISTS updated_at;
ALTER TABLE exercise_prescriptions
  DROP COLUMN IF EXISTS has_home_exercises,
  DROP COLUMN IF EXISTS target_weekly_frequency;
ALTER TABLE organizations DROP COLUMN IF EXISTS type;
