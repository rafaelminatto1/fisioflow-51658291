-- Rollback Migration 0183: Journal Club, Team EBP Study & Clinical Consensus Guidelines

DROP POLICY IF EXISTS clinical_consensus_guidelines_org_isolation ON clinical_consensus_guidelines;
DROP TABLE IF EXISTS clinical_consensus_guidelines CASCADE;

DROP POLICY IF EXISTS journal_club_votes_org_isolation ON journal_club_votes;
DROP TABLE IF EXISTS journal_club_votes CASCADE;

DROP POLICY IF EXISTS journal_club_comments_org_isolation ON journal_club_comments;
DROP TABLE IF EXISTS journal_club_comments CASCADE;

DROP POLICY IF EXISTS journal_club_sessions_org_isolation ON journal_club_sessions;
DROP TABLE IF EXISTS journal_club_sessions CASCADE;
