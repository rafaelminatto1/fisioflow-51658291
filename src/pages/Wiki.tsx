/**
 * Wiki Page - Hub de Conhecimento & Evidências Clínicas FisioFlow
 * Refatorada para ser ultra-funcional, intuitiva e moderna.
 * Pilares: Guias & Protocolos, Artigos & Evidências, Trilhas de Tratamento, FisioBrain AI e Recursos.
 */

import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import {
  BookOpenCheck,
  FileText,
  History,
  Library,
  Plus,
  Search,
  Sparkles,
  Star,
  BookOpen,
  GitBranch,
  ShieldCheck,
  Filter,
  CheckCircle2,
  Clock,
  Layers,
  ArrowRight,
  ChevronRight,
  Folder,
} from "lucide-react";

import { PageContainer, PageLayout } from "@/components/layout/PageLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { WikiTopNav, type WikiNavView } from "@/components/wiki/WikiTopNav";
import { WikiEditor, WikiPageViewer } from "@/components/wiki/WikiEditor";
import { useAuth } from "@/contexts/AuthContext";
import { wikiService } from "@/lib/services/wikiService";
import { instantiateTemplate } from "@/features/wiki/templates/templateTransform";
import {
  getTemplateById,
  listTemplateCatalog,
  type WikiTemplateBlueprint,
} from "@/features/wiki/templates/templateCatalog";
import { toast } from "sonner";

import type { WikiPage } from "@/types/wiki";

// Hooks
import { useWikiPages } from "@/hooks/wiki/useWikiPages";
import { useWikiTriage } from "@/hooks/wiki/useWikiTriage";
import { useKnowledgeBase } from "@/hooks/wiki/useKnowledgeBase";
import { useWikiCurationCapabilities } from "@/hooks/wiki/useWikiCuration";
import { bilingualFilter } from "@/lib/utils/bilingualSearch";
import { isEvidencePage } from "@/features/wiki/utils/evidenceTrails";

// Views Consolidadas
import { ArticlesEvidenceView } from "@/features/wiki/components/ArticlesEvidenceView";
import { EvidenceTrailsView } from "@/features/wiki/components/EvidenceTrailsView";
import { WikiPageCard } from "@/features/wiki/components/WikiPageCard";
import { PhysioDictionaryView } from "@/features/wiki/components/PhysioDictionaryView";
import { AIHubView } from "@/features/wiki/components/AIHubView";
import { JournalClubView } from "@/features/wiki/components/JournalClubView";
import { WikiCurationQueue } from "@/features/wiki/components/WikiCurationQueue";
import { WikiTriageBoard } from "@/features/wiki/components/WikiTriageBoard";

const TRIAGE_WIP_LIMITS = {
  backlog: 30,
  "in-progress": 10,
  done: 999,
};

const VALID_VIEWS: WikiNavView[] = [
  "dashboard",
  "articles",
  "trails",
  "ai-hub",
  "dictionary",
  "journal-club",
  "curation",
];

function normalizeView(param: string | null): WikiNavView {
  if (!param) return "dashboard";
  if (param === "papers" || param === "knowledge-hub") return "articles";
  if (param === "evidence-trails") return "trails";
  if (VALID_VIEWS.includes(param as WikiNavView)) {
    return param as WikiNavView;
  }
  return "dashboard";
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
  const [activeView, setActiveView] = useState<WikiNavView>(() =>
    normalizeView(searchParams.get("view")),
  );
  const [searchQuery, setSearchQuery] = useState(searchParams.get("search") || "");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [dashboardPageLimit, setDashboardPageLimit] = useState(8);
  const [isEditing, setIsEditing] = useState(false);
  const [selectedPage, setSelectedPage] = useState<WikiPage | null>(null);
  const [draftPage, setDraftPage] = useState<Partial<WikiPage> | null>(null);

  // Template Modal
  const [isTemplateDialogOpen, setIsTemplateDialogOpen] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("blank");
  const [templateValues, setTemplateValues] = useState<Record<string, string>>({});

  // Curadoria Tab Interna
  const [curationSubTab, setCurationSubTab] = useState<"triage" | "queue">("triage");

  // Hooks Customizados
  const {
    pages,
    categories,
    favorites,
    recentPages,
    isLoading,
    savePage,
    deletePage,
  } = useWikiPages(currentOrganizationId, currentUserId);

  const {
    triageBuckets,
    triageEvents,
    handleTriageDragEnd,
    handleQuickStatusChange,
    hasActiveTriageFilters,
  } = useWikiTriage(pages, currentOrganizationId, currentUserId);

  const { knowledgeStats } = useKnowledgeBase(currentOrganizationId, currentUserId);

  const templates = useMemo(() => listTemplateCatalog(), []);
  const activeTemplate = useMemo(
    () =>
      selectedTemplateId === "blank"
        ? null
        : getTemplateById(selectedTemplateId),
    [selectedTemplateId],
  );

  // Filtragem de páginas do catálogo
  const filteredPages = useMemo(() => {
    let result = pages;

    // Filtro de categoria
    if (selectedCategory !== "all") {
      result = result.filter((p) => (p.category || "uncategorized") === selectedCategory);
    }

    // Filtro por tag (#tag)
    if (searchQuery.startsWith("#")) {
      const tagName = searchQuery.slice(1).toLowerCase();
      return result.filter((page) =>
        (page.tags || []).some((t) => t && t.toLowerCase().includes(tagName)),
      );
    }

    if (!searchQuery) return result;

    // Busca bilíngue (Português/Inglês) + Sinônimos
    return bilingualFilter(result, searchQuery, ["title", "content", "tags"]);
  }, [pages, selectedCategory, searchQuery]);

  const displayedPages = useMemo(() => {
    if (searchQuery) return filteredPages;
    return filteredPages.filter((page) => !isEvidencePage(page));
  }, [filteredPages, searchQuery]);

  const recentPageIds = useMemo(
    () => new Set(recentPages.map((page) => page.id)),
    [recentPages],
  );
  const catalogPages = useMemo(
    () =>
      searchQuery
        ? displayedPages
        : displayedPages.filter((page) => !recentPageIds.has(page.id)),
    [displayedPages, recentPageIds, searchQuery],
  );
  const visibleCatalogPages = catalogPages.slice(0, dashboardPageLimit);

  // Estatísticas Rápidas
  const wikiStats = useMemo(
    () => ({
      pages: pages.filter((p) => !isEvidencePage(p)).length,
      published: pages.filter((page) => page.is_published && !isEvidencePage(page)).length,
      verified: knowledgeStats.verified,
      triage:
        (triageBuckets.backlog?.length ?? 0) +
        (triageBuckets["in-progress"]?.length ?? 0),
    }),
    [knowledgeStats.verified, pages, triageBuckets],
  );

  // Sincronização de URL
  useEffect(() => {
    if (slug) return;
    const view = searchParams.get("view");
    const search = searchParams.get("search");
    const normalized = normalizeView(view);

    setActiveView(normalized);
    if (normalized === "dashboard") {
      setSearchQuery(search || "");
    }

    if (view && view !== normalized) {
      const next = new URLSearchParams(searchParams);
      if (normalized === "dashboard") next.delete("view");
      else next.set("view", normalized);
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, slug]);

  useEffect(() => setDashboardPageLimit(8), [searchQuery, selectedCategory]);

  useEffect(() => {
    if (!slug) {
      setSelectedPage(null);
      return;
    }
    const page = pages.find((p) => p.slug === slug || p.id === slug) ?? null;
    if (page) {
      setSelectedPage(page);
      setActiveView("page");
    }
  }, [pages, slug]);

  // Handlers de Navegação
  const handlePageSelect = (page: WikiPage) => {
    setSelectedPage(page);
    setActiveView("page");
    navigate(`/wiki/${page.slug}`);
  };

  const handleViewChange = (view: WikiNavView) => {
    setActiveView(view);
    setSelectedPage(null);
    const next = new URLSearchParams();
    if (view !== "dashboard") next.set("view", view);
    if (view === "dashboard" && searchQuery) next.set("search", searchQuery);
    navigate(`/wiki${next.size ? `?${next}` : ""}`);
  };

  const handleTagSelect = (tag: string) => {
    const query = `#${tag}`;
    setActiveView("dashboard");
    setSearchQuery(query);
    setSelectedPage(null);
    const next = new URLSearchParams({ search: query });
    navigate(`/wiki?${next.toString()}`);
  };

  const handleDashboardSearchChange = (value: string) => {
    setSearchQuery(value);
    const next = new URLSearchParams();
    if (value) next.set("search", value);
    setSearchParams(next, { replace: true });
  };

  // Criação de Páginas & Templates
  const handleCreatePage = () => {
    setSelectedPage(null);
    setDraftPage(null);
    setSelectedTemplateId("blank");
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
        toast.error(
          `Campos obrigatórios ausentes: ${instantiated.missingRequired.join(", ")}`,
        );
        return;
      }

      const lines = (instantiated.content || "").split("\n");
      const derivedTitle =
        lines[0]?.replace(/^#\s*/, "").trim() || template.name;
      const isTriageTemplate = [
        "incident-postmortem-v1",
        "meeting-notes-v1",
        "product-prd-v1",
      ].includes(template.id);

      setDraftPage({
        title: derivedTitle,
        content: instantiated.content,
        category: isTriageTemplate ? "triage" : template.domain,
        tags: template.tags,
        is_published: true,
        template_id: template.id,
      });
      setSelectedPage(null);
      setIsTemplateDialogOpen(false);
      setIsEditing(true);
    } catch (error) {
      console.error("Erro ao instanciar template:", error);
      toast.error("Não foi possível aplicar o template.");
    }
  };

  const onSavePage = async (data: any) => {
    try {
      const savedId = await savePage(
        data,
        selectedPage?.id,
        selectedPage?.version,
      );
      setIsEditing(false);
      setDraftPage(null);
      const refreshed = await queryClient.fetchQuery({
        queryKey: ["wiki-pages", currentOrganizationId],
        queryFn: () => wikiService.listPages(currentOrganizationId!),
      });
      const page = refreshed.find((p) => p.id === savedId);
      if (page) {
        setSelectedPage(page);
        setActiveView("page");
        navigate(`/wiki/${page.slug}`);
      }
    } catch {
      // Toast exibido no hook
    }
  };

  const handleDeletePage = async (page: WikiPage) => {
    if (
      !window.confirm(`Tem certeza que deseja excluir o documento "${page.title}"?`)
    )
      return;
    await deletePage(page.id);
  };

  // Renderização: Modo Editor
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

  return (
    <PageLayout className="bg-slate-50/50">
      {/* Top Banner da Wiki (quando não em visualizador de página específica) */}
      {activeView !== "page" && (
        <PageContainer>
          <section className="relative mb-4 mt-2 overflow-hidden rounded-2xl border border-slate-800 bg-[#101c31] text-white p-6 shadow-md">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-2xl space-y-1.5">
                <div className="inline-flex items-center gap-2 rounded-full border border-sky-400/20 bg-sky-400/10 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-sky-300">
                  <BookOpenCheck className="h-3.5 w-3.5" />
                  Hub de Conhecimento & Evidências Clínicas
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white font-display">
                  Biblioteca & Wiki Clínica
                </h1>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed font-medium">
                  Diretrizes institucionais, pesquisa em artigos científicos no PubMed, protocolos práticos e inteligência clínica em um só lugar.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="grid grid-cols-3 gap-2 bg-white/5 border border-white/10 p-2 rounded-xl">
                  <div className="px-3 py-1 text-center border-r border-white/10">
                    <p className="text-base sm:text-lg font-black text-white">{wikiStats.pages}</p>
                    <p className="text-[9px] uppercase font-bold text-slate-400">POPs / Guias</p>
                  </div>
                  <div className="px-3 py-1 text-center border-r border-white/10">
                    <p className="text-base sm:text-lg font-black text-sky-400">4</p>
                    <p className="text-[9px] uppercase font-bold text-slate-400">Trilhas</p>
                  </div>
                  <div className="px-3 py-1 text-center">
                    <p className="text-base sm:text-lg font-black text-emerald-400">{wikiStats.published}</p>
                    <p className="text-[9px] uppercase font-bold text-slate-400">Publicados</p>
                  </div>
                </div>

                <Button
                  onClick={handleCreatePage}
                  size="sm"
                  className="h-10 rounded-xl bg-sky-500 hover:bg-sky-400 text-white font-bold px-4 shadow-sm"
                >
                  <Plus className="mr-2 h-4 w-4" /> Novo Guia / POP
                </Button>
              </div>
            </div>
          </section>
        </PageContainer>
      )}

      {/* Barra de Navegação Horizontal das 5 Abas */}
      <WikiTopNav
        activeView={activeView}
        pages={pages}
        categories={categories}
        selectedPageId={selectedPage?.id}
        onPageSelect={handlePageSelect}
        onCreatePage={handleCreatePage}
        onViewChange={handleViewChange}
        showCuration={canManageWikiLibrary}
        onTagSelect={handleTagSelect}
      />

      {/* Conteúdo Principal */}
      <PageContainer className="py-6">
        {/* 1. VISUALIZADOR DE PÁGINA ESPECÍFICA */}
        {activeView === "page" && selectedPage ? (
          <div className="animate-in fade-in duration-300">
            <WikiPageViewer
              page={selectedPage}
              onEdit={() => setIsEditing(true)}
              onBack={() => handleViewChange("dashboard")}
            />
          </div>
        ) : activeView === "articles" ? (
          /* 2. CENTRAL CIENTÍFICA / ARTIGOS & EVIDÊNCIAS (REPENSADA) */
          <ArticlesEvidenceView />
        ) : activeView === "trails" ? (
          /* 3. TRILHAS DE TRATAMENTO */
          <EvidenceTrailsView pages={pages} onPageSelect={handlePageSelect} />
        ) : activeView === "ai-hub" ? (
          /* 4. FISIOBRAIN AI */
          <div className="animate-in slide-in-from-bottom-2 duration-300">
            <AIHubView />
          </div>
        ) : activeView === "dictionary" ? (
          /* 5A. DICIONÁRIO DE TERMOS */
          <PhysioDictionaryView />
        ) : activeView === "journal-club" ? (
          /* 5B. JOURNAL CLUB */
          <JournalClubView />
        ) : activeView === "curation" ? (
          /* 6. CURADORIA & GESTÃO (ADMIN) */
          <div className="space-y-6 animate-in fade-in duration-300">
            <div className="bg-white p-5 rounded-2xl border border-slate-200">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-amber-50 rounded-xl text-amber-700 border border-amber-200">
                    <ShieldCheck className="h-6 w-6" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-slate-900 font-display">
                      Gestão de Qualidade & Curadoria Clínica
                    </h2>
                    <p className="text-xs text-slate-500">
                      Fluxo de revisão de novos documentos, triagem Kanban e auditoria de evidências.
                    </p>
                  </div>
                </div>

                <Tabs value={curationSubTab} onValueChange={(v) => setCurationSubTab(v as any)}>
                  <TabsList className="bg-slate-100 p-1 rounded-xl">
                    <TabsTrigger value="triage" className="rounded-lg text-xs font-bold">
                      Triagem Kanban
                    </TabsTrigger>
                    <TabsTrigger value="queue" className="rounded-lg text-xs font-bold">
                      Fila de Auditoria
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>
            </div>

            {curationSubTab === "triage" ? (
              <div className="space-y-6">
                <WikiTriageBoard
                  triageBuckets={triageBuckets}
                  onDragEnd={handleTriageDragEnd}
                  onOpenPage={handlePageSelect}
                  onMoveStatus={handleQuickStatusChange}
                  dragEnabled={!hasActiveTriageFilters}
                  wipLimits={TRIAGE_WIP_LIMITS}
                />

                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <History className="w-4 h-4 text-slate-500" />
                    <span className="text-xs uppercase tracking-wider font-bold text-slate-600">
                      Atividade Recente no Workflow
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                    {triageEvents.length === 0 && (
                      <p className="text-slate-400 italic col-span-full py-4 text-center">
                        Nenhuma movimentação registrada.
                      </p>
                    )}
                    {triageEvents.slice(0, 6).map((event) => (
                      <div
                        key={event.id}
                        className="flex flex-col gap-1 rounded-lg border border-slate-200 bg-slate-50 p-3"
                      >
                        <span className="font-semibold text-slate-900 truncate">
                          {event.page_title || "Página sem título"}
                        </span>
                        <div className="flex items-center gap-2 text-slate-500">
                          <Badge variant="outline" className="text-[10px] h-4 px-1">
                            {event.from_status}
                          </Badge>
                          <span className="text-[10px]">→</span>
                          <Badge variant="outline" className="text-[10px] h-4 px-1">
                            {event.to_status}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <WikiCurationQueue />
            )}
          </div>
        ) : (
          /* ABA PADRÃO: 1. GUIAS & PROTOCOLOS (CATÁLOGO INSTITUCIONAL) */
          <div className="space-y-8 animate-in fade-in duration-300">
            {/* Barra de Busca e Filtros de Categoria */}
            <Card className="border-slate-200 bg-white shadow-sm">
              <CardContent className="p-5 space-y-4">
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <Input
                      placeholder="Pesquisar por protocolo, POP, conduta ou #tag..."
                      value={searchQuery}
                      onChange={(e) => handleDashboardSearchChange(e.target.value)}
                      className="pl-10 h-11 rounded-xl border-slate-200 text-sm focus-visible:ring-blue-500"
                    />
                  </div>

                  <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                    <SelectTrigger className="w-full sm:w-56 h-11 rounded-xl border-slate-200 font-medium">
                      <SelectValue placeholder="Todas as Categorias" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Todas as Especialidades</SelectItem>
                      {categories.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name}
                        </SelectItem>
                      ))}
                      <SelectItem value="uncategorized">Sem Categoria</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Tags Rápidas */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100">
                  <span className="text-xs font-semibold text-slate-500 mr-1">Filtrar por tag:</span>
                  {["lca", "ombro", "lombar", "joelho", "tornozelo", "pos-op", "avaliacao"].map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => handleTagSelect(tag)}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200 transition-colors"
                    >
                      #{tag}
                    </button>
                  ))}
                  {searchQuery && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setSearchQuery("")}
                      className="h-6 px-2 text-xs text-red-600 hover:bg-red-50 ml-auto"
                    >
                      Limpar busca
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Destaques: Mais Acessadas (quando sem busca) */}
            {favorites.length > 0 && !searchQuery && selectedCategory === "all" && (
              <section className="space-y-4">
                <div className="flex items-center gap-2">
                  <Star className="h-4 w-4 text-amber-500 fill-amber-500" />
                  <h3 className="text-sm font-bold uppercase tracking-wider text-slate-700">
                    Mais Acessadas da Clínica
                  </h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {favorites.map((page) => (
                    <WikiPageCard
                      key={page.id}
                      page={page}
                      onClick={() => handlePageSelect(page)}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* Destaques: Atualizadas Recentemente (quando sem busca) */}
            {recentPages.length > 0 && !searchQuery && selectedCategory === "all" && (
              <section className="space-y-4">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-blue-600" />
                  <h3 className="text-sm font-bold uppercase tracking-wider text-slate-700">
                    Atualizadas Recentemente
                  </h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {recentPages.slice(0, 3).map((page) => (
                    <WikiPageCard
                      key={`recent-${page.id}`}
                      page={page}
                      onClick={() => handlePageSelect(page)}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* Catálogo Geral de Guias & Protocolos */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-slate-600" />
                  <h3 className="text-sm font-bold uppercase tracking-wider text-slate-700">
                    {searchQuery
                      ? `Resultados para "${searchQuery}"`
                      : "Todos os Guias & Protocolos"}
                  </h3>
                  <Badge variant="secondary" className="font-mono text-xs">
                    {catalogPages.length}
                  </Badge>
                </div>
              </div>

              {isLoading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {[1, 2, 3, 4].map((i) => (
                    <div
                      key={i}
                      className="h-56 rounded-2xl bg-white border border-slate-200 p-5 animate-pulse"
                    />
                  ))}
                </div>
              ) : catalogPages.length > 0 ? (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {visibleCatalogPages.map((page) => (
                      <WikiPageCard
                        key={page.id}
                        page={page}
                        onClick={() => handlePageSelect(page)}
                        onDelete={() => handleDeletePage(page)}
                      />
                    ))}
                  </div>

                  {visibleCatalogPages.length < catalogPages.length && (
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full rounded-xl py-5 font-bold text-slate-700 hover:bg-slate-100"
                      onClick={() => setDashboardPageLimit((limit) => limit + 8)}
                    >
                      Carregar mais documentos ({catalogPages.length - visibleCatalogPages.length} restantes)
                    </Button>
                  )}
                </>
              ) : (
                <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-white p-12 text-center space-y-3">
                  <Search className="h-10 w-10 text-slate-300 mx-auto" />
                  <h3 className="text-base font-bold text-slate-800">Nenhum documento encontrado</h3>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    Tente ajustar seus termos de busca ou selecionar outra categoria.
                  </p>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setSearchQuery("");
                      setSelectedCategory("all");
                    }}
                    className="text-xs"
                  >
                    Limpar filtros
                  </Button>
                </div>
              )}
            </section>
          </div>
        )}
      </PageContainer>

      {/* Modal: Novo Guia / Template */}
      <Dialog open={isTemplateDialogOpen} onOpenChange={setIsTemplateDialogOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Novo Documento ou Diretriz</DialogTitle>
            <DialogDescription className="text-xs">
              Crie uma página em branco ou selecione um modelo clínico estruturado.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <Select value={selectedTemplateId} onValueChange={setSelectedTemplateId}>
              <SelectTrigger className="rounded-xl">
                <SelectValue placeholder="Selecione um modelo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="blank">📄 Página em Branco</SelectItem>
                {templates.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    📋 {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {activeTemplate && (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <p className="text-xs font-bold text-slate-700">Preencher variáveis do modelo:</p>
                {activeTemplate.variables.map((v) => (
                  <div key={v.key} className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-600 uppercase">
                      {v.label}
                    </label>
                    <Input
                      value={templateValues[v.key] ?? ""}
                      onChange={(e) =>
                        setTemplateValues((prev) => ({
                          ...prev,
                          [v.key]: e.target.value,
                        }))
                      }
                      className="h-9 text-xs bg-white"
                      placeholder={`Informe ${v.label.toLowerCase()}...`}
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
                activeTemplate
                  ? startTemplatePage(activeTemplate)
                  : startBlankPage()
              }
              className="bg-blue-600 hover:bg-blue-700 text-white font-bold"
            >
              Criar Documento
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageLayout>
  );
}
