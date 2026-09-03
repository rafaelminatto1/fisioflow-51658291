-- Migration: 0212_browser_run_audit.sql
-- Schema para QA Visual pós-deploy e Browser Run

CREATE TABLE qa_audit_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  trigger_source TEXT NOT NULL, -- 'deploy' | 'manual' | 'cron'
  commit_sha TEXT,
  deploy_url TEXT,
  environment TEXT NOT NULL DEFAULT 'staging',
  status TEXT NOT NULL DEFAULT 'running' CHECK (
    status IN ('running', 'completed', 'failed', 'cancelled')
  ),
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  summary_json JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_qa_audit_runs_org_status
  ON qa_audit_runs (organization_id, status, created_at DESC);

CREATE TABLE qa_audit_findings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id UUID NOT NULL REFERENCES qa_audit_runs(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  route TEXT NOT NULL,
  finding_type TEXT NOT NULL, -- 'console_error' | 'broken_link' | 'a11y_violation' | 'layout_diff' | 'unresponsive_button' | 'missing_label' | 'contrast_issue'
  severity TEXT NOT NULL CHECK (severity IN ('critical', 'major', 'minor')),
  description TEXT NOT NULL,
  evidence_r2_key TEXT,
  diff_percentage NUMERIC(5, 2),
  metadata JSONB DEFAULT '{}'::jsonb,
  detected_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_qa_audit_findings_run
  ON qa_audit_findings (run_id, severity);

CREATE INDEX idx_qa_audit_findings_org_recent
  ON qa_audit_findings (organization_id, detected_at DESC);

CREATE TABLE browser_run_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  type TEXT NOT NULL, -- 'pdf' | 'screenshot' | 'a11y_audit' | 'full_crawl' | 'external_portal'
  status TEXT NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'running', 'completed', 'failed', 'cancelled')
  ),
  url TEXT NOT NULL,
  config JSONB DEFAULT '{}'::jsonb,
  result_r2_key TEXT,
  error TEXT,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_browser_run_jobs_org_status
  ON browser_run_jobs (organization_id, status, created_at DESC);

CREATE TABLE browser_run_evidence (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL REFERENCES browser_run_jobs(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  type TEXT NOT NULL, -- 'screenshot' | 'html' | 'console_log' | 'accessibility_tree' | 'network_har'
  r2_key TEXT NOT NULL,
  metadata JSONB DEFAULT '{}'::jsonb,
  captured_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_browser_run_evidence_job
  ON browser_run_evidence (job_id, type);

ALTER TABLE qa_audit_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE qa_audit_findings ENABLE ROW LEVEL SECURITY;
ALTER TABLE browser_run_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE browser_run_evidence ENABLE ROW LEVEL SECURITY;

CREATE POLICY org_isolation_qa_audit_runs ON qa_audit_runs
  FOR ALL
  USING (organization_id::text = current_setting('app.org_id', true))
  WITH CHECK (organization_id::text = current_setting('app.org_id', true));

CREATE POLICY org_isolation_qa_audit_findings ON qa_audit_findings
  FOR ALL
  USING (organization_id::text = current_setting('app.org_id', true))
  WITH CHECK (organization_id::text = current_setting('app.org_id', true));

CREATE POLICY org_isolation_browser_run_jobs ON browser_run_jobs
  FOR ALL
  USING (organization_id::text = current_setting('app.org_id', true))
  WITH CHECK (organization_id::text = current_setting('app.org_id', true));

CREATE POLICY org_isolation_browser_run_evidence ON browser_run_evidence
  FOR ALL
  USING (organization_id::text = current_setting('app.org_id', true))
  WITH CHECK (organization_id::text = current_setting('app.org_id', true));