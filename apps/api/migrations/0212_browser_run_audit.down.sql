-- Rollback: 0212_browser_run_audit.down.sql
DROP POLICY IF EXISTS org_isolation_browser_run_evidence ON browser_run_evidence;
DROP POLICY IF EXISTS org_isolation_browser_run_jobs ON browser_run_jobs;
DROP POLICY IF EXISTS org_isolation_qa_audit_findings ON qa_audit_findings;
DROP POLICY IF EXISTS org_isolation_qa_audit_runs ON qa_audit_runs;

ALTER TABLE IF EXISTS browser_run_evidence DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS browser_run_jobs DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS qa_audit_findings DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS qa_audit_runs DISABLE ROW LEVEL SECURITY;

DROP TABLE IF EXISTS browser_run_evidence;
DROP TABLE IF EXISTS browser_run_jobs;
DROP TABLE IF EXISTS qa_audit_findings;
DROP TABLE IF EXISTS qa_audit_runs;