-- Migration 0182: Performance composite indices to eliminate sequential scans in hot paths
-- Targets: patients directory, appointments subqueries & scheduling, contacts CRM, and WhatsApp inbox

-- Patients: directory listing by org, active status and created date
CREATE INDEX IF NOT EXISTS idx_patients_org_active_created ON patients (organization_id, is_active, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_patients_org_created ON patients (organization_id, created_at DESC);

-- Appointments: correlated subqueries by patient date/time and day agenda queries
CREATE INDEX IF NOT EXISTS idx_appointments_org_patient_date_time ON appointments (organization_id, patient_id, date DESC, start_time DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_appointments_org_date_time ON appointments (organization_id, date DESC, start_time DESC) WHERE deleted_at IS NULL;

-- Contacts: CRM list and search by org, created and name
CREATE INDEX IF NOT EXISTS idx_contacts_org_created ON contacts (organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_contacts_org_nome ON contacts (organization_id, nome);

-- WhatsApp Messages: unread badge & conversation timeline lookup
CREATE INDEX IF NOT EXISTS idx_wa_msgs_conv_dir_created ON wa_messages (conversation_id, direction, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_wa_msgs_org_created ON wa_messages (organization_id, created_at DESC);
