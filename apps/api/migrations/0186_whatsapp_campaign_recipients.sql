-- WhatsApp Campaign Recipients - Destinatários individuais de cada campanha
CREATE TABLE whatsapp_campaign_recipients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id UUID NOT NULL REFERENCES whatsapp_campaigns(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    
    -- Identificação do destinatário
    patient_id UUID REFERENCES patients(id) ON DELETE SET NULL,
    phone_e164 VARCHAR(20) NOT NULL,
    
    -- Variáveis resolvidas para este destinatário
    variables JSONB NOT NULL DEFAULT '{}',
    
    -- Status de envio
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN (
        'pending', 'queued', 'sent', 'delivered', 'read', 'failed', 'skipped_opt_out'
    )),
    meta_message_id VARCHAR(100),
    meta_status_code INTEGER,
    error_message TEXT,
    
    -- Timestamps
    queued_at TIMESTAMPTZ DEFAULT NOW(),
    sent_at TIMESTAMPTZ,
    delivered_at TIMESTAMPTZ,
    read_at TIMESTAMPTZ,
    failed_at TIMESTAMPTZ,
    
    -- Batch tracking
    batch_index INTEGER NOT NULL DEFAULT 0,
    retry_count INTEGER NOT NULL DEFAULT 0,
    
    CONSTRAINT whatsapp_campaign_recipients_unique 
        UNIQUE (campaign_id, phone_e164, batch_index)
);

CREATE INDEX idx_wcr_campaign_status ON whatsapp_campaign_recipients(campaign_id, status);
CREATE INDEX idx_wcr_patient ON whatsapp_campaign_recipients(patient_id) WHERE patient_id IS NOT NULL;
CREATE INDEX idx_wcr_phone ON whatsapp_campaign_recipients(phone_e164);
CREATE INDEX idx_wcr_batch ON whatsapp_campaign_recipients(campaign_id, batch_index);

-- RLS Policy
ALTER TABLE whatsapp_campaign_recipients ENABLE ROW LEVEL SECURITY;

CREATE POLICY wcr_org_isolation ON whatsapp_campaign_recipients
    USING (organization_id = current_setting('app.org_id')::uuid);