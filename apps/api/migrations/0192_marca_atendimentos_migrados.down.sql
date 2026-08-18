DROP INDEX IF EXISTS idx_appointments_payment_legacy;
ALTER TABLE appointments DROP COLUMN IF EXISTS payment_legacy;
