CREATE INDEX IF NOT EXISTS idx_wa_sla_conv_id ON wa_sla_tracking (conversation_id);
DROP INDEX IF EXISTS uq_wa_sla_tracking_conversation;
