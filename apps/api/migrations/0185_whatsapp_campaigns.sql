-- WhatsApp Campaigns - Tabela principal de campanhas
CREATE TABLE whatsapp_campaigns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    
    -- Identificação
    name VARCHAR(255) NOT NULL,
    description TEXT,
    
    -- Template
    template_key VARCHAR(100) NOT NULL,
    template_name VARCHAR(255) NOT NULL,
    template_variables JSONB NOT NULL DEFAULT '{}',
    
    -- Origem dos destinatários
    source_type VARCHAR(20) NOT NULL CHECK (source_type IN ('csv', 'filtered', 'manual')),
    source_config JSONB NOT NULL DEFAULT '{}',
    
    -- Status e Progresso
    status VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN (
        'draft', 'queued', 'processing', 'completed', 'failed', 'paused', 'cancelled'
    )),
    total_recipients INTEGER NOT NULL DEFAULT 0,
    sent_count INTEGER NOT NULL DEFAULT 0,
    failed_count INTEGER NOT NULL DEFAULT 0,
    pending_count INTEGER NOT NULL DEFAULT 0,
    
    -- Rate limiting config
    rate_limit_per_second INTEGER NOT NULL DEFAULT 80,
    batch_size INTEGER NOT NULL DEFAULT 50,
    
    -- Agendamento (para v2)
    scheduled_at TIMESTAMPTZ,
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    paused_at TIMESTAMPTZ,
    
    -- Auditoria
    created_by UUID NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    
    CONSTRAINT whatsapp_campaigns_org_fk FOREIGN KEY (organization_id) REFERENCES organizations(id)
);

CREATE INDEX idx_whatsapp_campaigns_org_status ON whatsapp_campaigns(organization_id, status);
CREATE INDEX idx_whatsapp_campaigns_created_by ON whatsapp_campaigns(created_by);
CREATE INDEX idx_whatsapp_campaigns_scheduled ON whatsapp_campaigns(scheduled_at) WHERE scheduled_at IS NOT NULL;

-- Trigger para updated_at
CREATE TRIGGER set_whatsapp_campaigns_updated_at
    BEFORE UPDATE ON whatsapp_campaigns
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- RLS Policy
ALTER TABLE whatsapp_campaigns ENABLE ROW LEVEL SECURITY;

CREATE POLICY whatsapp_campaigns_org_isolation ON whatsapp_campaigns
    USING (organization_id = current_setting('app.org_id')::uuid);