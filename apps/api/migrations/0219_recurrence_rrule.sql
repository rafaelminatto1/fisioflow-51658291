-- Migration: 0219_recurrence_rrule.sql
-- Adiciona suporte a RRULE (RFC 5545) na tabela recurring_series (R7).
--
-- A tabela recurring_series já existe desde o MVP, mas só guarda regras
-- simples (interval, days_of_week[], data/hora). Para pacotes clínicos
-- reais (ex: "toda terça e quinta por 12 semanas, exceto feriados nacionais")
-- o RRULE é o padrão de fato. Mantemos os campos antigos por retrocompat
-- — `rrule` é a fonte da verdade quando preenchido.
--
-- Decisões:
--  - `rrule` é TEXT livre (string RFC 5545). Validação fica no agent
--    (`RecurrenceAgent.validateRRULE`). Banco aceita qualquer string para
--    não acoplar parsing a nível SQL.
--  - `series_end_at` (TIMESTAMPTZ) é a data-limite dura; UNTA (RFC 5545)
--    pode ser derivado do RRULE (COUNT ou UNTIL) mas ter a coluna
--    separada facilita queries de "séries ativas".
--  - `is_active` permite soft-disable sem perder histórico.
--  - Índice em (organization_id, is_active, series_end_at) para o painel
--    "séries que precisam atenção".

ALTER TABLE recurring_series
  ADD COLUMN IF NOT EXISTS rrule TEXT,
  ADD COLUMN IF NOT EXISTS series_end_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true;

CREATE INDEX IF NOT EXISTS idx_recurring_series_org_active_end
  ON recurring_series (organization_id, is_active, series_end_at);

COMMENT ON COLUMN recurring_series.rrule IS
  'RRULE RFC 5545 (ex: FREQ=WEEKLY;BYDAY=TU,TH;UNTIL=20261231T235959Z). Quando preenchido sobrescreve recurrence_type/interval/days_of_week.';
COMMENT ON COLUMN recurring_series.series_end_at IS
  'Data-limite dura da série. Derivada do UNTIL do RRULE mas materializada para queries.';
COMMENT ON COLUMN recurring_series.is_active IS
  'Soft-delete: false mantém histórico mas a série não gera mais ocorrências.';