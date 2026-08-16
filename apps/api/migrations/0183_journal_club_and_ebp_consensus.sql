-- Migration 0183: Journal Club, Team EBP Study & Clinical Consensus Guidelines
-- Multi-tenant com RLS obrigatório via current_setting('app.org_id', true)

CREATE TABLE IF NOT EXISTS journal_club_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  article_id UUID,
  doi VARCHAR(255),
  pmid VARCHAR(50),
  article_title TEXT NOT NULL,
  article_authors TEXT[] DEFAULT ARRAY[]::TEXT[],
  article_journal VARCHAR(255),
  article_year INTEGER,
  pdf_url TEXT,
  host_id TEXT NOT NULL,
  scheduled_date TIMESTAMPTZ,
  status VARCHAR(50) NOT NULL DEFAULT 'open' CHECK (status IN ('draft', 'open', 'in_discussion', 'concluded', 'archived')),
  meeting_link TEXT,
  consensus_summary TEXT,
  actionable_takeaways JSONB DEFAULT '[]'::jsonb,
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_journal_club_sessions_org_status
  ON journal_club_sessions (organization_id, status)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_journal_club_sessions_scheduled
  ON journal_club_sessions (organization_id, scheduled_date DESC)
  WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS journal_club_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  session_id UUID NOT NULL REFERENCES journal_club_sessions(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  user_name VARCHAR(255),
  user_role VARCHAR(100),
  content TEXT NOT NULL,
  quote_text TEXT,
  clinical_case_context TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_journal_club_comments_session
  ON journal_club_comments (session_id, created_at ASC)
  WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS journal_club_votes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  session_id UUID NOT NULL REFERENCES journal_club_sessions(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  vote VARCHAR(50) NOT NULL CHECK (vote IN ('adopt', 'adopt_with_reservations', 'do_not_adopt', 'need_more_evidence')),
  justification TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (session_id, user_id)
);

CREATE TABLE IF NOT EXISTS clinical_consensus_guidelines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  condition VARCHAR(255) NOT NULL,
  evidence_level VARCHAR(50) NOT NULL DEFAULT 'Level 1' CHECK (evidence_level IN ('Level 1', 'Level 2', 'Level 3', 'Level 4', 'Level 5', 'Expert Opinion')),
  recommendation_grade VARCHAR(50) NOT NULL DEFAULT 'Grade A' CHECK (recommendation_grade IN ('Grade A', 'Grade B', 'Grade C', 'Grade D', 'Best Practice')),
  practical_takeaways JSONB NOT NULL DEFAULT '[]'::jsonb,
  contraindications JSONB NOT NULL DEFAULT '[]'::jsonb,
  dosage_parameters JSONB NOT NULL DEFAULT '{}'::jsonb,
  source_articles JSONB NOT NULL DEFAULT '[]'::jsonb,
  linked_exercise_ids UUID[] DEFAULT ARRAY[]::UUID[],
  linked_test_names TEXT[] DEFAULT ARRAY[]::TEXT[],
  approved_by TEXT,
  approved_at TIMESTAMPTZ,
  status VARCHAR(50) NOT NULL DEFAULT 'active' CHECK (status IN ('draft', 'active', 'under_review', 'archived')),
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_clinical_consensus_org_condition
  ON clinical_consensus_guidelines (organization_id, condition)
  WHERE deleted_at IS NULL;

-- Enable & Force RLS
ALTER TABLE journal_club_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE journal_club_sessions FORCE ROW LEVEL SECURITY;
CREATE POLICY journal_club_sessions_org_isolation ON journal_club_sessions
  USING (organization_id::text = current_setting('app.org_id', true))
  WITH CHECK (organization_id::text = current_setting('app.org_id', true));

ALTER TABLE journal_club_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE journal_club_comments FORCE ROW LEVEL SECURITY;
CREATE POLICY journal_club_comments_org_isolation ON journal_club_comments
  USING (organization_id::text = current_setting('app.org_id', true))
  WITH CHECK (organization_id::text = current_setting('app.org_id', true));

ALTER TABLE journal_club_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE journal_club_votes FORCE ROW LEVEL SECURITY;
CREATE POLICY journal_club_votes_org_isolation ON journal_club_votes
  USING (organization_id::text = current_setting('app.org_id', true))
  WITH CHECK (organization_id::text = current_setting('app.org_id', true));

ALTER TABLE clinical_consensus_guidelines ENABLE ROW LEVEL SECURITY;
ALTER TABLE clinical_consensus_guidelines FORCE ROW LEVEL SECURITY;
CREATE POLICY clinical_consensus_guidelines_org_isolation ON clinical_consensus_guidelines
  USING (organization_id::text = current_setting('app.org_id', true))
  WITH CHECK (organization_id::text = current_setting('app.org_id', true));
