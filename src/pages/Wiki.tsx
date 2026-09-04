/**
 * Wiki Page - Knowledge Base colaborativa estilo Notion
 * Refatorada para ser modular e simplificada com navegação aprimorada.
 */

import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  Brain,
  FileText,
  History,
  Library,
  Lightbulb,
  Loader2,
  Plus,
  Search,
  Star,
} from 'lucide-react';

import { PageContainer, PageLayout } from '@/components/layout/PageLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

import { WikiTopNav } from '@/components/wiki/WikiTopNav';
import { EvidenceSubNav, type EvidenceView } from '@/features/wiki/components/EvidenceSubNav';
import {
  AiAnswerCard,
  AskAIPrompt,
  looksLikeQuestion,
  useFisioBrainAsk,
  type FisioBrainSource,
} from '@/features/wiki/components/WikiAskAI';
import { WikiEditor, WikiPageViewer } from '@/components/wiki/WikiEditor';
import { useAuth } from '@/contexts/AuthContext';
import { wikiService } from '@/lib/services/wikiService';
import { instantiateTemplate } from '@/features/wiki/templates/templateTransform';
import {
  getTemplateById,
  listTemplateCatalog,
  type WikiTemplateBlueprint,
} from '@/features/wiki/templates/templateCatalog';
import { toast } from 'sonner';

import type { WikiPage } from '@/types/wiki';
import type { KnowledgeArticle, KnowledgeCurationStatus } from '@/types/knowledge-base';

// Hooks Modulares
import { useWikiPages } from '@/hooks/wiki/useWikiPages';
import { isTagQuery, useWikiSearch } from '@/hooks/wiki/useWikiSearch';
import { useWikiTriage } from '@/hooks/wiki/useWikiTriage';
import { useKnowledgeBase } from '@/hooks/wiki/useKnowledgeBase';

// Componentes Modulares
import { WikiTriageBoard } from '@/features/wiki/components/WikiTriageBoard';
import { KnowledgeHubView } from '@/features/wiki/components/KnowledgeHubView';
import { WikiPageCard } from '@/features/wiki/components/WikiPageCard';
import { KnowledgeArticleDialog } from '@/features/wiki/components/KnowledgeArticleDialog';
import { PhysioDictionaryView } from '@/features/wiki/components/PhysioDictionaryView';
import { AIHubView } from '@/features/wiki/components/AIHubView';
import { ScientificPapersView } from '@/components/wiki/ScientificPapersView';
import { JournalClubView } from '@/features/wiki/components/JournalClubView';
import { WikiCurationQueue } from '@/features/wiki/components/WikiCurationQueue';
import { useWikiCurationCapabilities } from '@/hooks/wiki/useWikiCuration';
import { bilingualFilter, expandSearchQuery } from '@/lib/utils/bilingualSearch';
import { getEvidenceTree, isEvidencePage } from '@/features/wiki/utils/evidenceTrails';

const TRIAGE_WIP_LIMITS = {
  backlog: 30,
  'in-progress': 10,
  done: 999,
};

const WIKI_VIEWS = [
  'dashboard',
  'acervo',
  'knowledge-hub',
  'dictionary',
  'ai-hub',
  'papers',
  'journal-club',
  'curation',
] as const;
type WikiView = (typeof WIKI_VIEWS)[number] | 'page';

function normalizeWikiView(value: string | null): Exclude<WikiView, 'page'> {
  return WIKI_VIEWS.includes(value as (typeof WIKI_VIEWS)[number])
    ? (value as Exclude<WikiView, 'page'>)
    : 'dashboard';
}

export default function WikiPage() {
  const { slug } = useParams<{ slug?: string }>();
  const { user, profile, organizationId } = useAuth();
  const currentOrganizationId = organizationId ?? profile?.organization_id;
  const currentUserId = user?.uid ?? profile?.user_id ?? profile?.id;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const { canManageLibrary: canManageWikiLibrary } = useWikiCurationCapabilities();

  // Estados Locais
  const [activeView, setActiveView] = useState<WikiView>(() =>
    normalizeWikiView(searchParams.get('view'))
  );
  const [searchQuery, setSearchQuery] = useState(searchParams.get('search') || '');
  const [dashboardPageLimit, setDashboardPageLimit] = useState(8);
  const [isEditing, setIsEditing] = useState(false);
  const [selectedPage, setSelectedPage] = useState<WikiPage | null>(null);
  const [draftPage, setDraftPage] = useState<Partial<WikiPage> | null>(null);
  const [isTemplateDialogOpen, setIsTemplateDialogOpen] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('blank');
  const [templateValues, setTemplateValues] = useState<Record<string, string>>({});

  // Estados de Curadoria (KB)
  const [activeArticle, setActiveArticle] = useState<KnowledgeArticle | null>(null);
  const [annotationScope, setAnnotationScope] = useState<'organization' | 'user'>('organization');
  const [annotationHighlights, setAnnotationHighlights] = useState('');
  const [annotationObservations, setAnnotationObservations] = useState('');
  const [annotationStatus, setAnnotationStatus] = useState<KnowledgeCurationStatus>('pending');
  const [annotationNotes, setAnnotationNotes] = useState('');
  const [auditArticle, setAuditArticle] = useState<KnowledgeArticle | null>(null);
  const [isArticleDialogOpen, setIsArticleDialogOpen] = useState(false);
  const [editingArticle, setEditingArticle] = useState<KnowledgeArticle | null>(null);

  // Hooks Customizados
  const { pages, favorites, recentPages, isLoading, savePage, deletePage } = useWikiPages(
    currentOrganizationId,
    currentUserId
  );

  const {
    triageBuckets,
    triageEvents,
    handleTriageDragEnd,
    handleQuickStatusChange,
    hasActiveTriageFilters,
  } = useWikiTriage(pages, currentOrganizationId, currentUserId);

  const {
    knowledgeStats,
    knowledgeGroupsFiltered,
    filteredKnowledge,
    auditItems,
    auditProfiles,
    semanticScoreMap,
    kbFilters,
    setKbFilters,
    syncing,
    indexing,
    handleSyncArticles,
    handleIndexArticles,
    handleCreateArticle,
    handleUpdateArticle,
    handleDeleteArticle,
    handleSaveAnnotation,
    curationMap,
    annotationMap,
  } = useKnowledgeBase(currentOrganizationId, currentUserId);

  const templates = useMemo(() => listTemplateCatalog(), []);
  const activeTemplate = useMemo(
    () => (selectedTemplateId === 'blank' ? null : getTemplateById(selectedTemplateId)),
    [selectedTemplateId]
  );

  // Os mesmos termos enviados ao servidor localizam o trecho no card.
  const termosDaBusca = useMemo(
    () => (searchQuery.trim() && !isTagQuery(searchQuery) ? expandSearchQuery(searchQuery) : []),
    [searchQuery]
  );

  const { resultados: resultadosServidor, buscando } = useWikiSearch(
    currentOrganizationId,
    searchQuery
  );

  // Filtragem de páginas
  const filteredPages = useMemo(() => {
    // Tag e busca exata: resolvida no cliente, instantânea.
    if (isTagQuery(searchQuery)) {
      const tagName = searchQuery.trim().slice(1).toLowerCase();
      return pages.filter((page) =>
        (page.tags || []).some((t) => t && t.toLowerCase().includes(tagName))
      );
    }

    if (!searchQuery) return pages;

    // O servidor cobre o corpo do texto, que a listagem não traz. Enquanto a
    // resposta não chega, o filtro local sobre título e tags segura a tela.
    if (resultadosServidor) return resultadosServidor;

    return bilingualFilter(pages, searchQuery, ['title', 'tags']);
  }, [pages, searchQuery, resultadosServidor]);

  const evidenceTree = useMemo(() => getEvidenceTree(pages), [pages]);

  const displayedPages = useMemo(() => {
    if (searchQuery) return filteredPages;
    return filteredPages.filter((page) => !isEvidencePage(page));
  }, [filteredPages, searchQuery]);

  // O Acervo lista tudo; recentes/mais consultadas viram atalhos no Início.
  const catalogPages = displayedPages;
  const visibleCatalogPages = catalogPages.slice(0, dashboardPageLimit);

  const handleTagSelect = (tag: string) => {
    const query = `#${tag}`;
    setActiveView('acervo');
    setSearchQuery(query);
    setSelectedPage(null);
    const nextSearchParams = new URLSearchParams({
      view: 'acervo',
      search: query,
    });
    navigate(`/wiki?${nextSearchParams.toString()}`);
  };

  const {
    ask,
    reset: resetAi,
    loading: aiLoading,
    answer: aiAnswer,
    askedQuestion,
    error: aiError,
  } = useFisioBrainAsk();

  /** Fonte citada pela IA que exista na wiki abre a página; o resto informa. */
  const handleOpenAiSource = (source: FisioBrainSource) => {
    const normalized = source.title.trim().toLowerCase();
    const page = pages.find(
      (item) =>
        item.id === source.id ||
        item.slug === source.id ||
        item.title.trim().toLowerCase() === normalized
    );
    if (page) {
      handlePageSelect(page);
      return;
    }
    toast.info('Essa fonte veio da base de artigos — abra em Evidência.');
  };

  /** Perguntas de partida: ensinam a capacidade e já resolvem dúvida real. */
  const aiSuggestions = useMemo(() => {
    const fromTrails = evidenceTree.trails
      .slice(0, 2)
      .map(
        ({ trail }) =>
          `Quais critérios de progressão a trilha ${trail.title.replace(/^Trilha:\s*/i, '')} usa?`
      );
    return [
      ...fromTrails,
      'Quando liberar corrida após reconstrução de LCA?',
      'Qual a dosagem de exercício para tendinopatia patelar?',
    ].slice(0, 3);
  }, [evidenceTree.trails]);

  /** Insights da própria base — o que está frágil e precisa de atenção. */
  const libraryInsights = useMemo(() => {
    const general = pages.filter((page) => !isEvidencePage(page));
    return [
      {
        id: 'rascunhos',
        label: 'Rascunhos não publicados',
        value: general.filter((page) => !page.is_published).length,
        hint: 'Só você enxerga essas páginas',
      },
      {
        id: 'sem-tag',
        label: 'Páginas sem tag',
        value: general.filter((page) => (page.tags?.length ?? 0) === 0).length,
        hint: 'Difíceis de achar na busca',
      },
      {
        id: 'triagem',
        label: 'Em triagem editorial',
        value: (triageBuckets.backlog?.length ?? 0) + (triageBuckets['in-progress']?.length ?? 0),
        hint: 'Aguardando revisão da equipe',
      },
    ].filter((insight) => insight.value > 0);
  }, [pages, triageBuckets]);

  /** Tags mais usadas — alimentam os filtros rápidos do Acervo. */
  const allTags = useMemo(() => {
    const counts: Record<string, number> = {};
    pages.forEach((page) => {
      if (isEvidencePage(page)) return;
      page.tags?.forEach((tag) => {
        if (tag) counts[tag] = (counts[tag] || 0) + 1;
      });
    });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12);
  }, [pages]);

  const articleTitleMap = useMemo(() => {
    const map = new Map<string, string>();
    filteredKnowledge.forEach((item) => map.set(item.id, item.title));
    return map;
  }, [filteredKnowledge]);

  const wikiStats = useMemo(
    () => ({
      pages: pages.length,
      published: pages.filter((page) => page.is_published).length,
      verified: knowledgeStats.verified,
      triage: (triageBuckets.backlog?.length ?? 0) + (triageBuckets['in-progress']?.length ?? 0),
    }),
    [knowledgeStats.verified, pages, triageBuckets]
  );

  // Efeitos
  useEffect(() => {
    if (slug) return;
    const view = searchParams.get('view');
    const search = searchParams.get('search');
    const normalizedView = normalizeWikiView(view);

    const searchableView = normalizedView === 'dashboard' || normalizedView === 'acervo';

    setActiveView(normalizedView);
    setSearchQuery(searchableView ? search || '' : '');

    if (view && view !== normalizedView) {
      const next = new URLSearchParams(searchParams);
      next.delete('view');
      if (normalizedView !== 'dashboard') next.set('view', normalizedView);
      if (!searchableView) next.delete('search');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, slug]);

  useEffect(() => setDashboardPageLimit(8), [searchQuery]);

  useEffect(() => {
    if (!slug) {
      setSelectedPage(null);
      return;
    }
    const page = pages.find((p) => p.slug === slug || p.id === slug) ?? null;
    if (page) {
      setSelectedPage(page);
      setActiveView('page');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (!isLoading && currentOrganizationId) {
      wikiService.getPageBySlug(currentOrganizationId, slug).then((fetched) => {
        if (fetched) {
          setSelectedPage(fetched);
          setActiveView('page');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      });
    }
  }, [pages, slug, isLoading, currentOrganizationId]);

  useEffect(() => {
    if (!activeArticle) return;
    const currentAnnotation =
      annotationScope === 'user'
        ? annotationMap.user.get(activeArticle.id)
        : annotationMap.org.get(activeArticle.id);
    setAnnotationHighlights(
      (Array.isArray(currentAnnotation?.highlights)
        ? currentAnnotation.highlights
        : activeArticle.highlights || []
      ).join('\n')
    );
    setAnnotationObservations(
      (Array.isArray(currentAnnotation?.observations)
        ? currentAnnotation.observations
        : activeArticle.observations || []
      ).join('\n')
    );
  }, [annotationScope, activeArticle, annotationMap]);

  // Handlers
  const handlePageSelect = (page: WikiPage) => {
    setSelectedPage(page);
    setActiveView('page');
    navigate(`/wiki/${page.slug}`);
  };

  const handleCreatePage = () => {
    setSelectedPage(null);
    setDraftPage(null);
    setSelectedTemplateId('blank');
    setTemplateValues({});
    setIsTemplateDialogOpen(true);
  };

  const startBlankPage = () => {
    setDraftPage(null);
    setSelectedPage(null);
    setIsTemplateDialogOpen(false);
    setIsEditing(true);
  };

  const startTemplatePage = (template: WikiTemplateBlueprint) => {
    try {
      const instantiated = instantiateTemplate({
        templateId: template.id,
        values: templateValues,
      });

      if (instantiated.missingRequired.length > 0) {
        toast.error(`Campos obrigatórios ausentes: ${instantiated.missingRequired.join(', ')}`);
        return;
      }

      const lines = (instantiated.content || '').split('\n');
      const derivedTitle = lines[0]?.replace(/^#\s*/, '').trim() || template.name;
      const isTriageTemplate = [
        'incident-postmortem-v1',
        'meeting-notes-v1',
        'product-prd-v1',
      ].includes(template.id);

      setDraftPage({
        title: derivedTitle,
        content: instantiated.content,
        category: isTriageTemplate ? 'triage' : template.domain,
        tags: template.tags,
        is_published: true,
        template_id: template.id,
      });
      setSelectedPage(null);
      setIsTemplateDialogOpen(false);
      setIsEditing(true);
    } catch (error) {
      console.error('Erro ao instanciar template:', error);
      toast.error('Não foi possível aplicar o template.');
    }
  };

  const onSavePage = async (data: any) => {
    try {
      const savedId = await savePage(data, selectedPage?.id, selectedPage?.version);
      setIsEditing(false);
      setDraftPage(null);
      // Busca a página salva para navegar
      const refreshed = await queryClient.fetchQuery({
        queryKey: ['wiki-pages', currentOrganizationId],
        queryFn: () => wikiService.listPages(currentOrganizationId!),
      });
      const page = refreshed.find((p) => p.id === savedId);
      if (page) {
        setSelectedPage(page);
        setActiveView('page');
        navigate(`/wiki/${page.slug}`);
      }
    } catch {
      // Toast já exibido no hook
    }
  };

  const onSaveAnnotation = async () => {
    if (!activeArticle) return;
    try {
      await handleSaveAnnotation({
        articleId: activeArticle.id,
        scope: annotationScope,
        highlights: (typeof annotationHighlights === 'string' ? annotationHighlights : '')
          .split('\n')
          .filter(Boolean),
        observations: (typeof annotationObservations === 'string' ? annotationObservations : '')
          .split('\n')
          .filter(Boolean),
        status: annotationStatus,
        notes: annotationNotes,
      });
      setActiveArticle(null);
    } catch {
      // Erro já tratado no hook
    }
  };

  const handleCreateArticleClick = () => {
    setEditingArticle(null);
    setIsArticleDialogOpen(true);
  };

  const handleEditArticleClick = (article: KnowledgeArticle) => {
    setEditingArticle(article);
    setIsArticleDialogOpen(true);
  };

  const handleDeleteArticleClick = async (article: KnowledgeArticle) => {
    if (window.confirm(`Tem certeza que deseja excluir o artigo "${article.title}"?`)) {
      await handleDeleteArticle(article.id);
    }
  };

  const handleDeletePage = async (page: WikiPage) => {
    if (!window.confirm(`Tem certeza que deseja excluir a página "${page.title}"?`)) return;
    await deletePage(page.id);
  };

  const handleSaveArticle = async (data: Partial<KnowledgeArticle>) => {
    try {
      if (editingArticle) {
        await handleUpdateArticle(editingArticle.id, data);
      } else {
        await handleCreateArticle(data);
      }
      setIsArticleDialogOpen(false);
    } catch (error) {
      console.error('Failed to save article:', error);
    }
  };

  const handleDashboardSelect = () => {
    setActiveView('dashboard');
    setSelectedPage(null);
    const next = new URLSearchParams();
    if (searchQuery) next.set('search', searchQuery);
    navigate(`/wiki${next.size ? `?${next}` : ''}`);
  };

  /** Navegação unificada: Início limpa a URL, demais views usam ?view=. */
  const handleNavSelect = (view: Exclude<WikiView, 'page'>) => {
    if (view === 'dashboard') {
      handleDashboardSelect();
      return;
    }
    setActiveView(view);
    setSelectedPage(null);
    if (view === 'acervo' && searchQuery) {
      navigate(`/wiki?view=acervo&search=${encodeURIComponent(searchQuery)}`);
      return;
    }
    navigate(`/wiki?view=${view}`);
  };

  const handleDashboardSearchChange = (value: string) => {
    setSearchQuery(value);
    const next = new URLSearchParams();
    if (activeView === 'acervo') next.set('view', 'acervo');
    if (value) next.set('search', value);
    setSearchParams(next, { replace: true });
  };

  // Renderização Condicional: Editor
  if (isEditing) {
    return (
      <PageLayout>
        <div className="h-[calc(100vh-80px)] flex flex-col">
          <WikiEditor
            page={selectedPage}
            draft={draftPage}
            onCancel={() => {
              setIsEditing(false);
              setDraftPage(null);
            }}
            onSave={onSavePage}
          />
        </div>
      </PageLayout>
    );
  }

  // Renderização Principal
  const isEvidenceView =
    activeView === 'knowledge-hub' || activeView === 'papers' || activeView === 'journal-club';

  const searchField = (
    <div className="space-y-2.5">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          aria-label="Buscar na Biblioteca Clínica"
          placeholder="Busque um protocolo ou faça uma pergunta clínica..."
          value={searchQuery}
          onChange={(event) => handleDashboardSearchChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && looksLikeQuestion(searchQuery)) {
              event.preventDefault();
              ask(searchQuery);
            }
          }}
          className="h-11 rounded-xl border-border bg-background pl-10 pr-24 text-sm font-medium"
        />
        {buscando && (
          <span className="pointer-events-none absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Buscando
          </span>
        )}
      </div>

      {looksLikeQuestion(searchQuery) && askedQuestion !== searchQuery.trim() ? (
        <AskAIPrompt
          question={searchQuery.trim()}
          loading={aiLoading}
          onAsk={() => ask(searchQuery)}
        />
      ) : null}

      {askedQuestion ? (
        <AiAnswerCard
          question={askedQuestion}
          answer={aiAnswer}
          error={aiError}
          loading={aiLoading}
          onDismiss={resetAi}
          onOpenSource={handleOpenAiSource}
        />
      ) : null}
    </div>
  );

  const catalogGrid = (
    <>
      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-56 animate-pulse rounded-2xl border border-border/60 bg-muted"
            />
          ))}
        </div>
      ) : catalogPages.length > 0 ? (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {visibleCatalogPages.map((page) => (
              <WikiPageCard
                key={page.id}
                page={page}
                termosDaBusca={termosDaBusca}
                onClick={() => handlePageSelect(page)}
                onDelete={() => handleDeletePage(page)}
              />
            ))}
          </div>
          {visibleCatalogPages.length < catalogPages.length ? (
            <Button
              type="button"
              variant="outline"
              className="w-full rounded-xl"
              onClick={() => setDashboardPageLimit((limit) => limit + 8)}
            >
              Carregar mais páginas
            </Button>
          ) : null}
        </>
      ) : (
        <div className="space-y-3 rounded-2xl border border-dashed border-border p-12 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-muted">
            <Search className="h-5 w-5 text-muted-foreground" />
          </div>
          <p className="font-semibold text-foreground">Nenhuma página encontrada</p>
          <p className="text-sm text-muted-foreground">
            Ajuste os termos da busca ou crie uma nova página.
          </p>
          {searchQuery ? (
            <Button variant="outline" onClick={() => handleDashboardSearchChange('')}>
              Limpar busca
            </Button>
          ) : null}
        </div>
      )}
    </>
  );

  return (
    <PageLayout>
      <PageContainer maxWidth="full" className="px-3 pb-8 pt-0 sm:px-4 md:px-6">
        {activeView !== 'page' ? (
          <header className="flex flex-col gap-3 border-b border-border pb-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                Biblioteca Clínica
              </h1>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                <span>Diretrizes, trilhas e artigos para decidir a conduta em segundos.</span>
                <span className="flex items-center gap-1.5">
                  <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-semibold text-foreground/80">
                    {isLoading ? '—' : `${wikiStats.pages} páginas`}
                  </span>
                  {wikiStats.verified > 0 ? (
                    <span className="rounded-md bg-emerald-50 dark:bg-emerald-950/30 px-2 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                      {wikiStats.verified} verificadas
                    </span>
                  ) : null}
                </span>
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="h-9 rounded-lg font-semibold"
                disabled={syncing || !currentOrganizationId || !currentUserId}
                onClick={handleSyncArticles}
              >
                <History className={`mr-1.5 h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
                Sincronizar
              </Button>
              <Button
                onClick={handleCreatePage}
                size="sm"
                className="h-9 gap-1.5 rounded-lg bg-sky-500 font-bold hover:bg-sky-600"
              >
                <Plus className="h-4 w-4" /> Nova página
              </Button>
            </div>
          </header>
        ) : null}

        {activeView !== 'page' ? (
          <WikiTopNav
            activeView={activeView}
            onSelect={handleNavSelect}
            showCuration={canManageWikiLibrary}
            triageCount={wikiStats.triage}
          />
        ) : null}

        {activeView === 'page' && selectedPage ? (
          <div className="h-full animate-in fade-in duration-300">
            <WikiPageViewer
              page={selectedPage}
              onEdit={() => setIsEditing(true)}
              onBack={handleDashboardSelect}
            />
          </div>
        ) : isEvidenceView ? (
          <div>
            <EvidenceSubNav value={activeView as EvidenceView} onChange={handleNavSelect} />
            {activeView === 'knowledge-hub' ? (
              <KnowledgeHubView
                knowledgeStats={knowledgeStats}
                knowledgeGroupsFiltered={knowledgeGroupsFiltered}
                filteredKnowledge={filteredKnowledge}
                auditItems={auditItems}
                auditProfiles={auditProfiles}
                semanticScoreMap={semanticScoreMap}
                kbFilters={kbFilters}
                setKbFilters={setKbFilters}
                syncing={syncing}
                indexing={indexing}
                onSync={handleSyncArticles}
                onIndex={handleIndexArticles}
                onCreateArticle={handleCreateArticleClick}
                onEditArticle={handleEditArticleClick}
                onDeleteArticle={handleDeleteArticleClick}
                onAuditArticle={setAuditArticle}
                articleTitleMap={articleTitleMap}
                curationMap={curationMap}
              />
            ) : activeView === 'papers' ? (
              <ScientificPapersView />
            ) : (
              <JournalClubView />
            )}
          </div>
        ) : activeView === 'dictionary' ? (
          <PhysioDictionaryView />
        ) : activeView === 'ai-hub' ? (
          <AIHubView />
        ) : activeView === 'curation' ? (
          <div className="min-w-0 space-y-8">
            <WikiCurationQueue />

            <section className="space-y-4">
              <div>
                <h2 className="text-base font-bold text-foreground">Triagem de documentação</h2>
                <p className="text-sm text-muted-foreground">
                  Fluxo editorial das páginas — arraste para mudar o estágio.
                </p>
              </div>

              <WikiTriageBoard
                triageBuckets={triageBuckets}
                onDragEnd={handleTriageDragEnd}
                onOpenPage={handlePageSelect}
                onMoveStatus={handleQuickStatusChange}
                dragEnabled={!hasActiveTriageFilters}
                wipLimits={TRIAGE_WIP_LIMITS}
              />

              <div className="rounded-xl border border-border p-4">
                <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  <History className="h-4 w-4" />
                  Atividade recente
                </div>
                <div className="grid grid-cols-1 gap-3 text-xs md:grid-cols-2 lg:grid-cols-3">
                  {triageEvents.length === 0 ? (
                    <p className="col-span-full py-4 text-center italic text-muted-foreground">
                      Nenhuma movimentação registrada.
                    </p>
                  ) : null}
                  {triageEvents.slice(0, 6).map((event) => (
                    <div
                      key={event.id}
                      className="flex flex-col gap-1 rounded-lg border border-border bg-background p-3"
                    >
                      <span className="truncate font-semibold text-foreground">
                        {event.page_title || 'Página sem título'}
                      </span>
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Badge variant="outline" className="h-4 px-1 text-[10px]">
                          {event.from_status}
                        </Badge>
                        <span className="text-[10px]">→</span>
                        <Badge variant="outline" className="h-4 px-1 text-[10px]">
                          {event.to_status}
                        </Badge>
                      </div>
                      <span className="mt-1 text-[10px] opacity-60">
                        {(event.created_at as any)?.toDate?.()?.toLocaleString('pt-BR') || '-'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </div>
        ) : activeView === 'acervo' ? (
          <div className="space-y-5">
            {searchField}

            {allTags.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Tags
                </span>
                {allTags.map(([tag, count]) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => handleTagSelect(tag)}
                    className="rounded-md border border-border px-2 py-0.5 text-xs font-semibold text-muted-foreground transition-colors hover:border-sky-300 dark:hover:border-sky-700 hover:text-sky-700 dark:hover:text-sky-300"
                  >
                    #{tag}
                    <span className="ml-1 text-muted-foreground">{count}</span>
                  </button>
                ))}
              </div>
            ) : null}

            <div className="flex items-center gap-2 text-sm font-bold text-foreground">
              <FileText className="h-4 w-4 text-muted-foreground" />
              {searchQuery ? `Resultados para "${searchQuery}"` : 'Todas as páginas'}
              <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">
                {catalogPages.length}
              </span>
            </div>

            {catalogGrid}
          </div>
        ) : (
          <div className="space-y-8">
            {searchField}

            {searchQuery ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                  <Search className="h-4 w-4 text-muted-foreground" />
                  Resultados para "{searchQuery}"
                  <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">
                    {catalogPages.length}
                  </span>
                </div>
                {catalogGrid}
              </div>
            ) : (
              <>
                {!askedQuestion ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-1 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      <Brain className="h-3.5 w-3.5" />
                      Pergunte
                    </span>
                    {aiSuggestions.map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        onClick={() => ask(suggestion)}
                        className="rounded-lg border border-border px-2.5 py-1 text-xs font-semibold text-muted-foreground transition-colors hover:border-sky-300 dark:hover:border-sky-700 hover:text-sky-700 dark:hover:text-sky-300"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                ) : null}

                {evidenceTree.root ? (
                  <section className="space-y-3">
                    <div className="flex items-end justify-between gap-3">
                      <div>
                        <h2 className="flex items-center gap-2 text-base font-bold text-foreground">
                          <Library className="h-4 w-4 text-sky-600" />
                          Trilhas de evidência
                        </h2>
                        <p className="text-sm text-muted-foreground">
                          Do diagnóstico ao retorno ao esporte, com protocolo por fase.
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="shrink-0 font-semibold text-sky-700 dark:text-sky-300 hover:text-sky-800 dark:text-sky-200"
                        onClick={() => handlePageSelect(evidenceTree.root!)}
                      >
                        Visão geral
                      </Button>
                    </div>

                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      {evidenceTree.trails.map(({ trail, protocols }) => (
                        <Card
                          key={trail.id}
                          className="border-border shadow-none transition-shadow hover:shadow-md"
                        >
                          <CardContent className="space-y-3 p-4">
                            <button
                              type="button"
                              onClick={() => handlePageSelect(trail)}
                              className="block w-full text-left"
                            >
                              <h3 className="font-bold text-foreground hover:text-sky-700 dark:hover:text-sky-300">
                                {trail.title.replace(/^Trilha:\s*/i, '')}
                              </h3>
                              <p className="mt-0.5 text-xs font-semibold text-muted-foreground">
                                {protocols.length} protocolo
                                {protocols.length === 1 ? '' : 's'}
                              </p>
                            </button>

                            {protocols.length > 0 ? (
                              <div className="flex flex-wrap gap-1.5 border-t border-border/60 pt-3">
                                {protocols.map((protocol) => (
                                  <button
                                    key={protocol.id}
                                    type="button"
                                    onClick={() => handlePageSelect(protocol)}
                                    className="inline-flex max-w-full items-center gap-1.5 rounded-lg bg-muted/50 px-2.5 py-1.5 text-xs font-semibold text-foreground/80 transition-colors hover:bg-sky-50 dark:hover:bg-sky-950/30 hover:text-sky-700 dark:hover:text-sky-300"
                                  >
                                    <FileText className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                                    <span className="truncate">
                                      {protocol.title.replace(/^Protocolo:\s*/i, '')}
                                    </span>
                                  </button>
                                ))}
                              </div>
                            ) : null}
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </section>
                ) : null}

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  {recentPages.length > 0 ? (
                    <section className="space-y-2">
                      <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-muted-foreground">
                        <History className="h-4 w-4 text-muted-foreground" />
                        Atualizadas recentemente
                      </h2>
                      <div className="divide-y divide-border/60 rounded-xl border border-border">
                        {recentPages.slice(0, 5).map((page) => (
                          <button
                            key={`recent-${page.id}`}
                            type="button"
                            onClick={() => handlePageSelect(page)}
                            className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-muted/50"
                          >
                            <FileText className="h-4 w-4 shrink-0 text-muted-foreground/60" />
                            <span className="truncate text-sm font-semibold text-foreground">
                              {page.title}
                            </span>
                          </button>
                        ))}
                      </div>
                    </section>
                  ) : null}

                  {favorites.length > 0 ? (
                    <section className="space-y-2">
                      <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-muted-foreground">
                        <Star className="h-4 w-4 text-amber-400" />
                        Mais consultadas
                      </h2>
                      <div className="divide-y divide-border/60 rounded-xl border border-border">
                        {favorites.slice(0, 5).map((page) => (
                          <button
                            key={`fav-${page.id}`}
                            type="button"
                            onClick={() => handlePageSelect(page)}
                            className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-muted/50"
                          >
                            <FileText className="h-4 w-4 shrink-0 text-muted-foreground/60" />
                            <span className="truncate text-sm font-semibold text-foreground">
                              {page.title}
                            </span>
                          </button>
                        ))}
                      </div>
                    </section>
                  ) : null}
                </div>

                {libraryInsights.length > 0 ? (
                  <section className="space-y-2">
                    <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-muted-foreground">
                      <Lightbulb className="h-4 w-4 text-amber-400" />
                      Atenção na base
                    </h2>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      {libraryInsights.map((insight) => (
                        <button
                          key={insight.id}
                          type="button"
                          onClick={() =>
                            handleNavSelect(
                              insight.id === 'triagem' && canManageWikiLibrary
                                ? 'curation'
                                : 'acervo'
                            )
                          }
                          className="rounded-xl border border-border p-3.5 text-left transition-colors hover:border-sky-300 dark:hover:border-sky-700 hover:bg-sky-50/40 dark:hover:bg-sky-950/20"
                        >
                          <p className="text-2xl font-bold tabular-nums text-foreground">
                            {insight.value}
                          </p>
                          <p className="text-sm font-semibold text-foreground/80">
                            {insight.label}
                          </p>
                          <p className="text-xs text-muted-foreground">{insight.hint}</p>
                        </button>
                      ))}
                    </div>
                  </section>
                ) : null}

                <Button
                  variant="outline"
                  className="w-full rounded-xl font-semibold"
                  onClick={() => handleNavSelect('acervo')}
                >
                  <Library className="mr-2 h-4 w-4" />
                  Ver acervo completo ({catalogPages.length} páginas)
                </Button>
              </>
            )}
          </div>
        )}
      </PageContainer>

      {/* Modals */}
      <Dialog open={isTemplateDialogOpen} onOpenChange={setIsTemplateDialogOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Nova página da Wiki</DialogTitle>
            <DialogDescription>Crie em branco ou aplique um template.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Select value={selectedTemplateId} onValueChange={setSelectedTemplateId}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione um template" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="blank">Página em branco</SelectItem>
                {templates.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {activeTemplate && (
              <div className="space-y-3 rounded-lg border p-3">
                {activeTemplate.variables.map((v) => (
                  <div key={v.key} className="space-y-1">
                    <label className="text-xs font-medium uppercase text-muted-foreground">
                      {v.label}
                    </label>
                    <Input
                      value={templateValues[v.key] ?? ''}
                      onChange={(e) =>
                        setTemplateValues((prev) => ({
                          ...prev,
                          [v.key]: e.target.value,
                        }))
                      }
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsTemplateDialogOpen(false)}>
              Cancelar
            </Button>
            <Button
              onClick={() =>
                activeTemplate ? startTemplatePage(activeTemplate) : startBlankPage()
              }
            >
              Criar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(activeArticle)}
        onOpenChange={(open) => !open && setActiveArticle(null)}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Curadoria de conteudo</DialogTitle>
          </DialogHeader>
          {activeArticle && (
            <div className="space-y-4">
              <p className="font-semibold">{activeArticle.title}</p>
              <div className="flex gap-3">
                <ToggleGroup
                  type="single"
                  value={annotationScope}
                  onValueChange={(v) => v && setAnnotationScope(v as any)}
                >
                  <ToggleGroupItem value="organization">Equipe</ToggleGroupItem>
                  <ToggleGroupItem value="user">Meu</ToggleGroupItem>
                </ToggleGroup>
                <Select
                  value={annotationStatus}
                  onValueChange={(v) => setAnnotationStatus(v as any)}
                >
                  <SelectTrigger className="w-44">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">Pendente</SelectItem>
                    <SelectItem value="review">Em revisao</SelectItem>
                    <SelectItem value="verified">Verificado</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <Textarea
                  value={annotationHighlights}
                  onChange={(e) => setAnnotationHighlights(e.target.value)}
                  placeholder="Destaques..."
                  rows={6}
                />
                <Textarea
                  value={annotationObservations}
                  onChange={(e) => setAnnotationObservations(e.target.value)}
                  placeholder="Observacoes..."
                  rows={6}
                />
              </div>
              <Textarea
                value={annotationNotes}
                onChange={(e) => setAnnotationNotes(e.target.value)}
                placeholder="Notas internas..."
                rows={3}
              />
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setActiveArticle(null)}>
              Cancelar
            </Button>
            <Button onClick={onSaveAnnotation}>Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(auditArticle)} onOpenChange={(open) => !open && setAuditArticle(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Auditoria do artigo</DialogTitle>
          </DialogHeader>
          <div className="max-h-[400px] overflow-y-auto space-y-3">
            {auditArticle &&
              auditItems
                .filter((e) => e.article_id === auditArticle.id)
                .map((e) => (
                  <div key={e.id} className="rounded-lg border p-3 text-xs">
                    <div className="flex justify-between font-medium">
                      <span>{e.action}</span>
                      <span>{(e.created_at as any)?.toDate?.()?.toLocaleString()}</span>
                    </div>
                    <div className="mt-1">Por: {e.actor_id}</div>
                  </div>
                ))}
          </div>
          <DialogFooter>
            <Button onClick={() => setAuditArticle(null)}>Fechar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <KnowledgeArticleDialog
        open={isArticleDialogOpen}
        onOpenChange={setIsArticleDialogOpen}
        article={editingArticle}
        onSave={handleSaveArticle}
      />
    </PageLayout>
  );
}
