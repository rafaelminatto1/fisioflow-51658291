ALTER TABLE appointments
  DROP CONSTRAINT IF EXISTS appointments_installments_range;

ALTER TABLE appointments
  DROP COLUMN IF EXISTS installments,
  DROP COLUMN IF EXISTS payment_method;
