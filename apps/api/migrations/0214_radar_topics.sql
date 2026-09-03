-- Migration: 0214_radar_topics.sql
-- Schema para o Radar Científico (Scientific Radar) — tópicos monitorados
-- pelo agente de varredura de literatura científica.

CREATE TABLE radar_topics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  keywords TEXT[] NOT NULL,
  frequency TEXT NOT NULL DEFAULT 'daily' CHECK (
    frequency IN ('daily', 'weekly', 'monthly')
  ),
  notify_email TEXT,
  last_run_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_radar_topics_org_frequency
  ON radar_topics (organization_id, frequency, created_at DESC);

ALTER TABLE radar_topics ENABLE ROW LEVEL SECURITY;

CREATE POLICY org_isolation_radar_topics ON radar_topics
  FOR ALL
  USING (organization_id::text = current_setting('app.org_id', true))
  WITH CHECK (organization_id::text = current_setting('app.org_id', true));