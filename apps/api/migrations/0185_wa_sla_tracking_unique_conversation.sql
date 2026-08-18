-- 0185 — Um registro de SLA por conversa
--
-- O sla-service faz upsert com ON CONFLICT (conversation_id), que exige uma
-- constraint UNIQUE — só existia um índice comum (idx_wa_sla_conv_id), então
-- o upsert falharia com "no unique or exclusion constraint matching".
--
-- Ambas as branches estão com 0 linhas e 0 duplicados, então o índice único
-- entra sem risco de conflito.

CREATE UNIQUE INDEX IF NOT EXISTS uq_wa_sla_tracking_conversation
  ON wa_sla_tracking (conversation_id);

DROP INDEX IF EXISTS idx_wa_sla_conv_id;
