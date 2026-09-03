-- Migration 0209 Down: Remove índices de otimização
DROP INDEX IF EXISTS idx_exercises_active_pub_name;
DROP INDEX IF EXISTS idx_appointments_org_therapist;
DROP INDEX IF EXISTS idx_patients_dob_month_day;
