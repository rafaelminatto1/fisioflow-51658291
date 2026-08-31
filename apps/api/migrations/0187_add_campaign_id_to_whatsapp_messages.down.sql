-- Rollback: Remove campaign_id from whatsapp_messages
DROP INDEX IF EXISTS idx_whatsapp_messages_campaign;
ALTER TABLE whatsapp_messages DROP COLUMN IF EXISTS campaign_id;