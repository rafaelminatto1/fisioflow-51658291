-- 0180_sync_inbox_conversations_to_leads_crm.down.sql

BEGIN;

DROP INDEX IF EXISTS idx_leads_conversation_id;
DROP INDEX IF EXISTS idx_leads_org_estagio;
DROP INDEX IF EXISTS idx_leads_contact_id;

ALTER TABLE leads DROP COLUMN IF EXISTS conversation_id;
ALTER TABLE leads DROP COLUMN IF EXISTS valor_estimado;
ALTER TABLE leads DROP COLUMN IF EXISTS metadata;

COMMIT;
