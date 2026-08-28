-- Paper system: artigos científicos e anotações em PDF.
-- Migração aditiva; cria tabelas `papers` e `paper_notes` com RLS org-scoped.

CREATE TABLE IF NOT EXISTS papers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  pmid TEXT,
  doi TEXT,
  title TEXT NOT NULL,
  abstract TEXT,
  authors JSONB NOT NULL DEFAULT '[]'::jsonb,
  journal TEXT,
  pub_date TEXT,
  study_type TEXT CHECK (study_type IN ('randomized_controlled','observational','case_series','review','meta_analysis','other')),
  url TEXT,
  pdf_r2_key TEXT,
  pdf_object_key TEXT,
  embedding_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (embedding_status IN ('pending','processing','indexed','failed')),
  embedding_error TEXT,
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT papers_identifier_required CHECK (pmid IS NOT NULL OR doi IS NOT NULL OR url IS NOT NULL)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_papers_pmid ON papers (pmid) WHERE pmid IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_papers_doi ON papers (doi) WHERE doi IS NOT NULL;

-- Anotações/inline comments associadas a um artigo (PDF page ref + highlight color)
CREATE TABLE IF NOT EXISTS paper_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  paper_id UUID NOT NULL REFERENCES papers(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  content TEXT NOT NULL,
  page_ref TEXT,
  highlight_color TEXT NOT NULL DEFAULT 'yellow'
    CHECK (highlight_color IN ('yellow','blue','green','red','purple')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Habilitar RLS e políticas de isolamento por organização
DO $rls$
DECLARE table_name TEXT;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['papers', 'paper_notes'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', table_name || '_org_isolation', table_name);
    EXECUTE format(
      'CREATE POLICY %I ON %I USING (organization_id::text = current_setting(''app.org_id'', true)) WITH CHECK (organization_id::text = current_setting(''app.org_id'', true))',
      table_name || '_org_isolation', table_name
    );
  END LOOP;
END $rls$;