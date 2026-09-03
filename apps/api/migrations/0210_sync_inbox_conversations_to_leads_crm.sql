-- 0180_sync_inbox_conversations_to_leads_crm.sql
--
-- Conecta o Inbox multicanal (WhatsApp, Instagram, Webchat) ao CRM Pipeline de Leads.
-- 1. Adiciona conversation_id, valor_estimado e metadata na tabela `leads`.
-- 2. Cria índices de busca rápida para o CRM.
-- 3. Executa backfill de todas as conversas existentes em `wa_conversations` e
--    `whatsapp_contacts` para `contacts` e `leads`.

BEGIN;

-- 1. Adiciona colunas na tabela leads
ALTER TABLE leads ADD COLUMN IF NOT EXISTS conversation_id UUID REFERENCES wa_conversations(id) ON DELETE SET NULL;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS valor_estimado NUMERIC(12, 2) DEFAULT 0;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;

-- 2. Cria índices de performance
CREATE INDEX IF NOT EXISTS idx_leads_conversation_id ON leads(conversation_id);
CREATE INDEX IF NOT EXISTS idx_leads_org_estagio ON leads(organization_id, estagio);
CREATE INDEX IF NOT EXISTS idx_leads_contact_id ON leads(contact_id);

-- 3. Backfill: Popula contacts para conversas que ainda não têm contato unificado
DO $$
DECLARE
  v_rec RECORD;
  v_contact_id UUID;
  v_lead_id UUID;
  v_phone TEXT;
  v_nome TEXT;
  v_origem TEXT;
  v_stage TEXT;
  v_lifecycle contact_lifecycle_stage;
  n_synced INT := 0;
BEGIN
  FOR v_rec IN 
    SELECT 
      c.id AS conversation_id,
      c.organization_id,
      c.channel,
      c.status,
      c.created_at AS conv_created_at,
      COALESCE(c.last_message_at, c.updated_at, c.created_at) AS conv_updated_at,
      wc.id AS wa_contact_id,
      wc.wa_id,
      wc.display_name,
      wc.username,
      wc.avatar_url,
      wc.patient_id
    FROM wa_conversations c
    JOIN whatsapp_contacts wc ON wc.id = c.contact_id
    ORDER BY c.created_at ASC
  LOOP
    -- Determina se wa_id é um telefone numérico válido
    IF v_rec.wa_id ~ '^[0-9]+$' AND length(v_rec.wa_id) BETWEEN 10 AND 14 THEN
      v_phone := v_rec.wa_id;
    ELSE
      v_phone := NULL;
    END IF;

    -- Nome formatado
    v_nome := COALESCE(
      NULLIF(trim(v_rec.display_name), ''),
      NULLIF(trim(v_rec.username), ''),
      v_phone,
      'Lead ' || COALESCE(v_rec.channel, 'WhatsApp')
    );

    v_origem := COALESCE(v_rec.channel, 'whatsapp');

    -- Estágio inicial baseado no estado da conversa e vínculo com paciente
    IF v_rec.patient_id IS NOT NULL THEN
      v_stage := 'efetivado';
      v_lifecycle := 'customer'::contact_lifecycle_stage;
    ELSIF v_rec.status = 'assigned' THEN
      v_stage := 'em_contato';
      v_lifecycle := 'mql'::contact_lifecycle_stage;
    ELSIF v_rec.status IN ('open', 'pending') THEN
      v_stage := 'aguardando';
      v_lifecycle := 'lead'::contact_lifecycle_stage;
    ELSIF v_rec.status IN ('resolved', 'closed') THEN
      v_stage := 'efetivado';
      v_lifecycle := 'customer'::contact_lifecycle_stage;
    ELSE
      v_stage := 'aguardando';
      v_lifecycle := 'lead'::contact_lifecycle_stage;
    END IF;

    -- 3a. Busca ou cria contact na tabela unificada contacts
    v_contact_id := NULL;

    IF v_rec.patient_id IS NOT NULL THEN
      SELECT id INTO v_contact_id FROM contacts 
      WHERE organization_id = v_rec.organization_id 
        AND primary_patient_id = v_rec.patient_id 
        AND deleted_at IS NULL 
      LIMIT 1;
    END IF;

    IF v_contact_id IS NULL AND v_phone IS NOT NULL THEN
      SELECT id INTO v_contact_id FROM contacts 
      WHERE organization_id = v_rec.organization_id 
        AND telefone = v_phone 
        AND deleted_at IS NULL 
      LIMIT 1;
    END IF;

    IF v_contact_id IS NULL THEN
      SELECT id INTO v_contact_id FROM contacts 
      WHERE organization_id = v_rec.organization_id 
        AND nome = v_nome 
        AND deleted_at IS NULL 
      LIMIT 1;
    END IF;

    IF v_contact_id IS NULL THEN
      INSERT INTO contacts (
        organization_id, nome, telefone, lifecycle_stage,
        origem_first_touch, origem_last_touch, primary_patient_id,
        created_at, updated_at
      ) VALUES (
        v_rec.organization_id, v_nome, v_phone, v_lifecycle,
        v_origem, v_origem, v_rec.patient_id,
        v_rec.conv_created_at, v_rec.conv_updated_at
      )
      RETURNING id INTO v_contact_id;
    ELSE
      UPDATE contacts SET
        telefone = COALESCE(telefone, v_phone),
        primary_patient_id = COALESCE(primary_patient_id, v_rec.patient_id),
        updated_at = NOW()
      WHERE id = v_contact_id;
    END IF;

    -- 3b. Busca ou insere o lead no CRM
    SELECT id INTO v_lead_id FROM leads 
    WHERE organization_id = v_rec.organization_id 
      AND (conversation_id = v_rec.conversation_id OR (contact_id = v_contact_id AND conversation_id IS NULL))
    LIMIT 1;

    IF v_lead_id IS NOT NULL THEN
      UPDATE leads SET
        conversation_id = COALESCE(conversation_id, v_rec.conversation_id),
        data_ultimo_contato = COALESCE(data_ultimo_contato, v_rec.conv_updated_at),
        updated_at = NOW()
      WHERE id = v_lead_id;
    ELSE
      INSERT INTO leads (
        organization_id, nome, telefone, origem, estagio,
        data_primeiro_contato, data_ultimo_contato,
        contact_id, conversation_id, created_at, updated_at
      ) VALUES (
        v_rec.organization_id,
        v_nome,
        v_phone,
        v_origem,
        v_stage,
        v_rec.conv_created_at,
        v_rec.conv_updated_at,
        v_contact_id,
        v_rec.conversation_id,
        v_rec.conv_created_at,
        v_rec.conv_updated_at
      )
      RETURNING id INTO v_lead_id;
      
      n_synced := n_synced + 1;
    END IF;

    -- Vincula primary_lead_id no contact se ainda não tiver
    UPDATE contacts 
       SET primary_lead_id = v_lead_id 
     WHERE id = v_contact_id AND primary_lead_id IS NULL;

  END LOOP;

  RAISE NOTICE 'Backfill CRM concluído: % novos leads criados a partir das conversas do Inbox.', n_synced;
END $$;

COMMIT;
