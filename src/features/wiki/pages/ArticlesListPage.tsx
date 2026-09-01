import React, { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  Filter,
  FileText,
  ShieldCheck,
  Presentation,
  Link,
  StickyNote,
  ChevronRight,
  Clock,
  Plus,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { articlesApi, articleHelpers } from "@/features/wiki/services/articlesApi";
import { useAuth } from "@/contexts/AuthContext";
import { ArticleUploadDialog } from "@/features/wiki/components/dialogs/ArticleUploadDialog";
import type {
  Article,
  ArticleKind,
  ArticleSearchParams,
  EditorialStatus,
  ArticleVisibility,
  TechnicalStatus,
} from "@/features/wiki/types/articles";

const KIND_TABS: { value: ArticleKind | "all"; label: string; icon: React.ReactNode }[] = [
  { value: "all", label: "Todos", icon: <Search className="h-4 w-4" /> },
  { value: "pdf", label: "PDFs", icon: <FileText className="h-4 w-4" /> },
  { value: "protocol", label: "Protocolos", icon: <ShieldCheck className="h-4 w-4" /> },
  { value: "presentation", label: "Apresentações", icon: <Presentation className="h-4 w-4" /> },
  { value: "link", label: "Links", icon: <Link className="h-4 w-4" /> },
  { value: "note", label: "Notas", icon: <StickyNote className="h-4 w-4" /> },
];

export default function ArticlesListPage() {
  const { organizationId } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [filters, setFilters] = useState<Omit<ArticleSearchParams, "q">>({});
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  // A ordenacao ja era lida logo abaixo, mas o estado nunca existiu. Mais
  // recente primeiro e o padrao util para uma lista de artigos.
  const [sortBy] = useState<"created" | "updated">("updated");
  const [sortOrder] = useState<"asc" | "desc">("desc");

  const { data: articlesData } = useQuery({
    queryKey: ["articles-list", organizationId, searchQuery, filters],
    queryFn: async () => {
      const params: ArticleSearchParams = {
        q: searchQuery,
        ...filters,
        limit: 20,
      };
      return articlesApi.list(params);
    },
    enabled: !!organizationId,
  });

  const articles = articlesData?.data ?? [];
  const hasMore = articlesData?.meta?.hasMore ?? false;
  const nextCursor = articlesData?.meta?.nextCursor;

  const loadMore = () => {
    if (hasMore && nextCursor) {
      // TODO: implement cursor-based pagination
    }
  };

  const handleOpenDetail = (article: Article) => {
    navigate(`/wiki/articles/${article.id}`);
  };

  const kindCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    articles.forEach((a) => {
      counts[a.kind] = (counts[a.kind] || 0) + 1;
    });
    return counts;
  }, [articles]);

  return (
    <div className="container mx-auto p-6 max-w-7xl space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Artigos</h1>
          <p className="text-slate-500 mt-1">
            {articles.length} artigo{articles.length !== 1 ? "s" : ""} encontrado{articles.length !== 1 ? "s" : ""}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            className={isFilterOpen ? "bg-slate-100 text-slate-900" : ""}
            onClick={() => setIsFilterOpen(!isFilterOpen)}
          >
            <Filter className="h-4 w-4 mr-2" />
            Filtros
          </Button>
          <Button
            size="lg"
            className="bg-orange-600 hover:bg-orange-700 text-white font-bold shadow-lg shadow-orange-500/20"
            onClick={() => setIsUploadOpen(true)}
          >
            <Plus className="h-5 w-5 mr-2" />
            Adicionar Artigo
          </Button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative max-w-3xl">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
        <Input
          placeholder="Buscar por título, descrição, tipo..."
          className="pl-12 h-12 rounded-2xl bg-white border-slate-200 shadow-sm focus:ring-4 focus:ring-blue-500/5 focus:border-blue-500 transition-all text-lg"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      {/* Filters Panel */}
      {isFilterOpen && (
        <Card className="border-slate-200/60">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>Filtros Avançados</span>
              <Button variant="ghost" size="sm" onClick={() => setFilters({})}>
                Limpar
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label htmlFor="filter-editorial-status" className="block text-sm font-medium text-slate-700 mb-1">Status Editorial</label>
                <Select
                  value={filters.editorial_status?.[0] ?? ""}
                  onValueChange={(v) => setFilters({ ...filters, editorial_status: v ? [v as EditorialStatus] : undefined })}
                >
                  <SelectTrigger id="filter-editorial-status" className="h-9"><SelectValue placeholder="Todos" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">Todos</SelectItem>
                    <SelectItem value="draft">Rascunho</SelectItem>
                    <SelectItem value="triage">Triagem</SelectItem>
                    <SelectItem value="clinical_review">Revisão Clínica</SelectItem>
                    <SelectItem value="approved">Aprovado</SelectItem>
                    <SelectItem value="published">Publicado</SelectItem>
                    <SelectItem value="review_due">Revisão Vencida</SelectItem>
                    <SelectItem value="archived">Arquivado</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label htmlFor="filter-visibility" className="block text-sm font-medium text-slate-700 mb-1">Visibilidade</label>
                <Select
                  value={filters.visibility?.[0] ?? ""}
                  onValueChange={(v) => setFilters({ ...filters, visibility: v ? [v as ArticleVisibility] : undefined })}
                >
                  <SelectTrigger id="filter-visibility" className="h-9"><SelectValue placeholder="Todas" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">Todas</SelectItem>
                    <SelectItem value="public">Público</SelectItem>
                    <SelectItem value="org">Organização</SelectItem>
                    <SelectItem value="patient">Paciente</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label htmlFor="filter-technical-status" className="block text-sm font-medium text-slate-700 mb-1">Status Técnico</label>
                <Select
                  value={filters.technical_status?.[0] ?? ""}
                  onValueChange={(v) => setFilters({ ...filters, technical_status: v ? [v as TechnicalStatus] : undefined })}
                >
                  <SelectTrigger id="filter-technical-status" className="h-9"><SelectValue placeholder="Todos" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">Todos</SelectItem>
                    <SelectItem value="not_started">Não Iniciado</SelectItem>
                    <SelectItem value="queued">Na Fila</SelectItem>
                    <SelectItem value="processing">Processando</SelectItem>
                    <SelectItem value="indexed">Indexado</SelectItem>
                    <SelectItem value="failed">Falhou</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label htmlFor="filter-scope" className="block text-sm font-medium text-slate-700 mb-1">Escopo</label>
                <Select
                  value={filters.scope ?? ""}
                  onValueChange={(v) =>
                    setFilters({ ...filters, scope: v ? (v as ArticleSearchParams["scope"]) : undefined })
                  }
                >
                  <SelectTrigger id="filter-scope" className="h-9"><SelectValue placeholder="Todos" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">Todos</SelectItem>
                    <SelectItem value="mine">Meus</SelectItem>
                    <SelectItem value="reviewing">Em Revisão</SelectItem>
                    <SelectItem value="published">Publicados</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Kind Tabs */}
      <Tabs defaultValue="all" className="space-y-4">
        <TabsList className="grid w-full grid-cols-6 gap-1 bg-slate-100 rounded-xl p-1">
          {KIND_TABS.map(({ value, label, icon }) => (
            <TabsTrigger
              key={value}
              value={value}
              className="flex items-center justify-center gap-2 py-2.5 text-sm font-medium"
            >
              {icon} {label}
              <Badge variant="secondary" className="ml-1">
                {KIND_TABS.find((t) => t.value === value)?.value === "all" ? articles.length : (kindCounts[value] || 0)}
              </Badge>
            </TabsTrigger>
          ))}
        </TabsList>

        {KIND_TABS.map(({ value }) => (
          <TabsContent key={value} value={value} className="space-y-4">
            {articles.filter((a) => value === "all" || a.kind === value).length === 0 ? (
              <EmptyState
                icon={<FileText className="h-12 w-12" />}
                title={`Nenhum ${value === "all" ? "artigo" : KIND_TABS.find((t) => t.value === value)?.label.toLowerCase()} encontrado`}
                description={searchQuery ? `Tente ajustar sua busca por "${searchQuery}"` : "Adicione seu primeiro item para começar"}
                actionLabel={searchQuery ? "Limpar busca" : "Adicionar Artigo"}
                onAction={() => setSearchQuery("")}
              />
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {articles
                    .filter((a) => value === "all" || a.kind === value)
                    .sort((a, b) => {
                      const dateA = new Date(a[sortBy === "created" ? "created_at" : "updated_at"]).getTime();
                      const dateB = new Date(b[sortBy === "created" ? "created_at" : "updated_at"]).getTime();
                      return sortOrder === "asc" ? dateA - dateB : dateB - dateA;
                    })
                    .map((article) => (
                      <ArticleCard key={article.id} article={article} onClick={() => handleOpenDetail(article)} />
                    ))}
                </div>
                {hasMore && (
                  <div className="text-center pt-4">
                    <Button variant="outline" onClick={loadMore}>
                      Carregar mais
                    </Button>
                  </div>
                )}
              </>
            )}
          </TabsContent>
        ))}

        <ArticleUploadDialog
          open={isUploadOpen}
          onOpenChange={setIsUploadOpen}
          onSuccess={() => {
            queryClient.invalidateQueries({ queryKey: ["articles-list"] });
          }}
        />
      </Tabs>
    </div>
  );
}

function ArticleCard({ article, onClick }: { article: any; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onClick(); }}}
      tabIndex={0}
      className="group relative flex flex-col h-full rounded-xl border border-slate-200/60 bg-white p-5 shadow-sm transition-all duration-300 hover:shadow-lg hover:-translate-y-1 hover:border-blue-300/60 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
    >
      <div className="flex flex-col flex-1">
        <div className="flex items-start justify-between mb-3">
          <Badge
            variant={article.kind === "protocol" ? "default" : "secondary"}
            className={`${article.kind === "protocol" ? "bg-blue-100 text-blue-700 hover:bg-blue-100" : ""} transition-colors`}
          >
            {articleHelpers.getKindLabel(article.kind)}
          </Badge>
          <Badge variant="outline" className={articleHelpers.getEditorialStatusColor(article.editorial_status)}>
            {articleHelpers.getEditorialStatusLabel(article.editorial_status)}
          </Badge>
        </div>

        <h3 className="font-semibold text-slate-900 line-clamp-2 group-hover:text-blue-700 transition-colors duration-300 mb-2">
          {article.title}
        </h3>

        <p className="text-xs text-slate-500 line-clamp-3 flex-1 mb-4">
          {article.description || "Sem descrição disponível. Clique para ver detalhes."}
        </p>

        {article.metadata?.category && (
          <Badge variant="outline" className={articleHelpers.getCategoryColor(article.metadata.category)}>
            {articleHelpers.getCategoryLabel(article.metadata.category)}
          </Badge>
        )}

        <div className="mt-auto pt-4 border-t flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Clock className="h-3 w-3" />
            <span>{articleHelpers.formatDate(article.updated_at)}</span>
          </div>
          <div className="flex items-center gap-1 text-xs font-medium text-blue-600 opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all duration-300">
            Ver detalhes <ChevronRight className="h-3 w-3" />
          </div>
        </div>
      </div>
    </button>
  );
}

function EmptyState({ icon, title, description, actionLabel, onAction }: { icon: React.ReactNode; title: string; description: string; actionLabel: string; onAction: () => void }) {
  return (
    <div className="col-span-full text-center py-12">
      <div className="h-24 w-24 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
        {icon}
      </div>
      <h3 className="text-xl font-semibold text-slate-900 mb-2">{title}</h3>
      <p className="text-slate-500 max-w-sm mx-auto mb-6">{description}</p>
      <Button variant="outline" onClick={onAction}>
        {actionLabel}
      </Button>
        </div>
  );
}
