-- Add campaign_id to whatsapp_messages for audit trail
ALTER TABLE whatsapp_messages 
ADD COLUMN campaign_id UUID REFERENCES whatsapp_campaigns(id) ON DELETE SET NULL;

CREATE INDEX idx_whatsapp_messages_campaign ON whatsapp_messages(campaign_id) WHERE campaign_id IS NOT NULL;