-- Reverte 0174.
-- Reverter devolve estas tabelas ao estado default-deny e religa RLS sem
-- policy nos 5 catalogos globais — ou seja, apos o cutover elas somem da tela.
DROP POLICY IF EXISTS org_isolation_evolution_versions ON public.evolution_versions;
DROP POLICY IF EXISTS org_isolation_prestadores        ON public.prestadores;
ALTER TABLE public.clinical_benchmarks   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gamification_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quest_definitions     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_items            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weekly_challenges     ENABLE ROW LEVEL SECURITY;
