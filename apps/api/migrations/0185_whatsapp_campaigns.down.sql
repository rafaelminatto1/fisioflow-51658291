-- Rollback: WhatsApp Campaigns
DROP TRIGGER IF EXISTS set_whatsapp_campaigns_updated_at ON whatsapp_campaigns;
DROP TABLE IF EXISTS whatsapp_campaigns;