import React, { useState } from "react";
import {
  Search,
  Sparkles,
  FileText,
  ShieldCheck,
  ArrowRight,
  Filter,
  Plus,
  BookOpen,
  Users,
  AlertTriangle,
  LayoutDashboard,
  Briefcase,
  Star,
  Presentation,
  StickyNote,
  History,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { articlesApi, articleHelpers } from "@/features/wiki/services/articlesApi";
import { useAuth } from "@/contexts/AuthContext";
import type { Article, ArticleKind } from "@/features/wiki/types/articles";

export default function WikiDashboard() {
  const { organizationId, user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [activeView, setActiveView] = useState<"personal" | "management">("personal");

  // A rota devolve `{ data, meta }`; o codigo abaixo trata `articles` como
  // lista. Sem desembrulhar, todo `.filter`/`.sort` daqui caia em cima do
  // envelope da resposta.
  const { data: articlesResponse, isLoading: _articlesLoading } = useQuery({
    queryKey: ["articles", organizationId],
    queryFn: () =>
      organizationId
        ? articlesApi.list({ limit: 50 })
        : Promise.resolve({ data: [], meta: { hasMore: false, nextCursor: null } }),
    enabled: !!organizationId,
  });
  const articles = articlesResponse?.data ?? [];

  const { data: stats } = useQuery({
    queryKey: ["articles-stats", organizationId],
    queryFn: () => organizationId ? articlesApi.getStats() : Promise.resolve({ data: { total: 0, byKind: {}, byStatus: {}, byVisibility: {}, myArticles: 0 } }),
    enabled: !!organizationId,
  });

  const myArticles = articles.filter((a) => a.created_by === user?.uid);
  const recentArticles = [...articles].sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()).slice(0, 5);
  const favoriteArticles = articles.filter((a) => a.metadata?.is_favorite).slice(0, 5); // TODO: add favorites tracking

  const _filteredArticles = articles.filter(
    (art) =>
      art.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (art.description?.toLowerCase().includes(searchQuery.toLowerCase()) ?? false) ||
      art.kind.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const handleOpenDetail = (article: Article) => {
    setSelectedArticle(article);
  };

  if (selectedArticle) {
    return (
      <ArticleDetailView
        article={selectedArticle}
        onClose={() => setSelectedArticle(null)}
        onEdit={() => navigate(`/wiki/articles/${selectedArticle.id}/edit`)}
      />
    );
  }

  return (
    <div className="container mx-auto p-6 max-w-7xl space-y-8">
      {/* Header with View Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Biblioteca Clínica</h1>
          <p className="text-slate-500 mt-1">Seu acervo unificado de protocolos, artigos, apresentações e notas</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex bg-slate-100 rounded-xl p-1" role="tablist" aria-label="Visualização">
            <button
              type="button"
              role="tab"
              aria-selected={activeView === "personal"}
              onClick={() => setActiveView("personal")}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                activeView === "personal"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              <LayoutDashboard className="w-4 h-4 mr-2 inline-block" />
              Pessoal
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeView === "management"}
              onClick={() => setActiveView("management")}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                activeView === "management"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              <Briefcase className="w-4 h-4 mr-2 inline-block" />
              Gestão
            </button>
          </div>
          <Button
            premium
            glow
            size="lg"
            className="h-12 px-6 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-lg shadow-lg shadow-orange-500/20"
            onClick={() => setIsUploadOpen(true)}
          >
            <Plus className="h-5 w-5 mr-2" />
            Adicionar Artigo
          </Button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative max-w-3xl mx-auto mb-8">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
        <Input
          placeholder="Busque por 'LCA', 'Ombro', 'Protocolo', 'Artroplastia'..."
          className="pl-12 h-14 rounded-2xl bg-white border-slate-200 shadow-sm focus:ring-4 focus:ring-blue-500/5 focus:border-blue-500 transition-all text-lg"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      {activeView === "personal" ? (
        <PersonalView
          stats={stats?.data}
          myArticles={myArticles}
          recentArticles={recentArticles}
          favoriteArticles={favoriteArticles}
          onOpenDetail={handleOpenDetail}
        />
      ) : (
        <ManagementView
          stats={stats?.data}
          articles={articles}
          onOpenDetail={handleOpenDetail}
        />
      )}

      <ArticleUploadDialog
        open={isUploadOpen}
        onOpenChange={setIsUploadOpen}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ["articles"] });
          queryClient.invalidateQueries({ queryKey: ["articles-stats"] });
        }}
      />
    </div>
  );
}

function PersonalView({
  stats,
  myArticles: _myArticles,
  recentArticles,
  favoriteArticles,
  onOpenDetail,
}: {
  stats?: {
    total: number;
    byKind: Record<string, number>;
    byStatus: Record<string, number>;
    byVisibility: Record<string, number>;
    myArticles: number;
  };
  myArticles: any[];
  recentArticles: any[];
  favoriteArticles: any[];
  onOpenDetail: (article: any) => void;
}) {
  return (
    <div className="space-y-8">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Meus Artigos"
          value={stats?.myArticles ?? 0}
          icon={<FileText className="h-5 w-5 text-blue-600" />}
          color="blue"
        />
        <StatCard
          title="Favoritos"
          value={0} // TODO: implement favorites count
          icon={<Star className="h-5 w-5 text-orange-500" />}
          color="orange"
        />
        <StatCard
          title="Recentes"
          value={5}
          icon={<History className="h-5 w-5 text-cyan-500" />}
          color="cyan"
        />
        <StatCard
          title="Total da Org"
          value={0} // TODO: get from stats
          icon={<Users className="h-5 w-5 text-purple-500" />}
          color="purple"
        />
      </div>

      {/* Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {recentArticles.length > 0 && (
            <SectionCard title="Recentes" icon={<History className="h-5 w-5" />}>
              <div className="space-y-3">
                {recentArticles.map((article) => (
                  <ArticleRow
                    key={article.id}
                    article={article}
                    onClick={() => onOpenDetail(article)}
                  />
                ))}
              </div>
            </SectionCard>
          )}

          {favoriteArticles.length > 0 && (
            <SectionCard title="Favoritos" icon={<Star className="h-5 w-5 text-orange-500" />}>
              <div className="space-y-3">
                {favoriteArticles.map((article) => (
                  <ArticleRow
                    key={article.id}
                    article={article}
                    onClick={() => onOpenDetail(article)}
                  />
                ))}
              </div>
            </SectionCard>
          )}

          {recentArticles.length === 0 && favoriteArticles.length === 0 && (
            <EmptyState
              icon={<FileText className="h-12 w-12" />}
              title="Nenhum artigo ainda"
              description="Adicione seu primeiro artigo, protocolo ou apresentação para começar sua biblioteca pessoal."
              actionLabel="Adicionar Artigo"
              onAction={() => {}}
            />
          )}
        </div>

        <div className="space-y-6">
          <SectionCard title="Por Tipo" icon={<BookOpen className="h-5 w-5" />}>
            <div className="space-y-3">
              {[
                { kind: "pdf", label: "PDFs", icon: "FileText" },
                { kind: "protocol", label: "Protocolos", icon: "ShieldCheck" },
                { kind: "presentation", label: "Apresentações", icon: "Presentation" },
                { kind: "link", label: "Links", icon: "Link" },
                { kind: "note", label: "Notas", icon: "StickyNote" },
              ].map(({ kind, label }) => (
                <KindStatRow key={kind} label={label} count={0} /> // TODO: get from stats
              ))}
            </div>
          </SectionCard>

          <SectionCard title="Ações Rápidas" icon={<Sparkles className="h-5 w-5" />}>
            <div className="space-y-2">
              <QuickActionButton
                label="Novo Protocolo"
                description="Criar protocolo clínico estruturado"
                icon="ShieldCheck"
                color="blue"
                onClick={() => {}}
              />
              <QuickActionButton
                label="Nova Apresentação"
                description="Upload PPTX/PDF ou editor de slides"
                icon="Presentation"
                color="purple"
                onClick={() => {}}
              />
              <QuickActionButton
                label="Novo PDF/Artigo"
                description="Upload de artigo científico"
                icon="FileText"
                color="green"
                onClick={() => {}}
              />
              <QuickActionButton
                label="Nova Nota Clínica"
                description="Registrar pearl clínico ou observação"
                icon="StickyNote"
                color="orange"
                onClick={() => {}}
              />
            </div>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}

function ManagementView({
  stats,
  articles,
  onOpenDetail,
}: {
  stats?: {
    total: number;
    byKind: Record<string, number>;
    byStatus: Record<string, number>;
    byVisibility: Record<string, number>;
    myArticles: number;
  };
  articles: any[];
  onOpenDetail: (article: any) => void;
}) {
  const draftCount = articles.filter((a) => a.editorial_status === "draft").length;
  const triageCount = articles.filter((a) => a.editorial_status === "triage").length;
  const reviewCount = articles.filter((a) => a.editorial_status === "clinical_review").length;
  const publishedCount = articles.filter((a) => a.editorial_status === "published").length;
  const failedIndexCount = articles.filter((a) => a.technical_status === "failed").length;

  return (
    <div className="space-y-8">
      {/* Management Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4">
        <ManagementStatCard title="Caixa de Entrada" value={draftCount + triageCount} icon={<BookOpen className="h-5 w-5" />} color="blue" />
        <ManagementStatCard title="Em Triagem" value={triageCount} icon={<Filter className="h-5 w-5" />} color="yellow" />
        <ManagementStatCard title="Em Revisão" value={reviewCount} icon={<ShieldCheck className="h-5 w-5" />} color="blue" />
        <ManagementStatCard title="Publicados" value={publishedCount} icon={<CheckCircle className="h-5 w-5" />} color="green" />
        <ManagementStatCard title="Falhas Índice" value={failedIndexCount} icon={<AlertTriangle className="h-5 w-5" />} color="red" />
        <ManagementStatCard title="Total" value={articles.length} icon={<BookOpen className="h-5 w-5" />} color="purple" />
      </div>

      {/* Articles Table */}
      <Card className="overflow-hidden">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Todos os Artigos</CardTitle>
          <div className="flex items-center gap-2">
            <Input placeholder="Filtrar..." className="w-64" />
            <Button variant="outline" size="sm">Filtros</Button>
          </div>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-200">
                <th className="text-left p-4 font-medium text-slate-500">Título</th>
                <th className="text-left p-4 font-medium text-slate-500 hidden md:table-cell">Tipo</th>
                <th className="text-left p-4 font-medium text-slate-500 hidden lg:table-cell">Status Editorial</th>
                <th className="text-left p-4 font-medium text-slate-500 hidden lg:table-cell">Status Técnico</th>
                <th className="text-left p-4 font-medium text-slate-500 hidden md:table-cell">Visibilidade</th>
                <th className="text-left p-4 font-medium text-slate-500">Atualizado</th>
                <th className="text-right p-4 font-medium text-slate-500">Ações</th>
              </tr>
            </thead>
            <tbody>
              {articles.slice(0, 20).map((article) => (
                <tr key={article.id} className="border-b border-slate-100 hover:bg-slate-50 transition-colors">
                  <td className="p-4">
                    <div>
                      <p className="font-medium text-slate-900 truncate max-w-xs">{article.title}</p>
                      <p className="text-sm text-slate-500 truncate max-w-xs">{article.description?.slice(0, 60) || "Sem descrição"}</p>
                    </div>
                  </td>
                  <td className="p-4 hidden md:table-cell">
                    <Badge variant="secondary" className="gap-1">
                      {articleHelpers.getKindIcon(article.kind)}
                      {articleHelpers.getKindLabel(article.kind)}
                    </Badge>
                  </td>
                  <td className="p-4 hidden lg:table-cell">
                    <Badge variant="outline" className={articleHelpers.getEditorialStatusColor(article.editorial_status)}>
                      {articleHelpers.getEditorialStatusLabel(article.editorial_status)}
                    </Badge>
                  </td>
                  <td className="p-4 hidden lg:table-cell">
                    <Badge variant="secondary" className={articleHelpers.getTechnicalStatusColor(article.technical_status)}>
                      {articleHelpers.getTechnicalStatusLabel(article.technical_status)}
                    </Badge>
                  </td>
                  <td className="p-4 hidden md:table-cell">
                    <Badge variant="outline" className={articleHelpers.getVisibilityColor(article.visibility)}>
                      {articleHelpers.getVisibilityLabel(article.visibility)}
                    </Badge>
                  </td>
                  <td className="p-4 text-sm text-slate-500 hidden md:table-cell">
                    {articleHelpers.formatDate(article.updated_at)}
                  </td>
                  <td className="p-4 text-right">
                    <Button variant="ghost" size="sm" onClick={() => onOpenDetail(article)}>
                      Ver
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function ArticleDetailView({
  article,
  onClose,
  onEdit,
}: {
  article: any;
  onClose: () => void;
  onEdit: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex min-h-full items-center justify-center p-4">
        <button
          className="fixed inset-0 bg-black/50"
          onClick={onClose}
          type="button"
          aria-label="Fechar detalhes"
        />
        <div className="relative bg-white rounded-2xl shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col">
          <div className="flex items-center justify-between p-6 border-b border-slate-200">
            <div className="flex items-center gap-3">
              <Badge variant="secondary" className={articleHelpers.getVisibilityColor(article.visibility)}>
                {articleHelpers.getVisibilityLabel(article.visibility)}
              </Badge>
              <Badge variant="outline" className={articleHelpers.getEditorialStatusColor(article.editorial_status)}>
                {articleHelpers.getEditorialStatusLabel(article.editorial_status)}
              </Badge>
              <Badge variant="secondary">
                {articleHelpers.getKindLabel(article.kind)}
              </Badge>
            </div>
            <Button variant="ghost" size="icon" onClick={onClose}>
              <X className="h-5 w-5" />
            </Button>
          </div>
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            <div className="space-y-4">
              <h2 className="text-2xl font-bold text-slate-900">{article.title}</h2>
              <p className="text-slate-600">{article.description || "Sem descrição"}</p>
              <div className="flex flex-wrap gap-2">
                <Badge variant="outline">{articleHelpers.getCategoryLabel(article.metadata?.category || "")}</Badge>
                <Badge variant="outline">{articleHelpers.getTechnicalStatusLabel(article.technical_status)}</Badge>
                <Badge variant="outline">v{article.version}</Badge>
              </div>
            </div>

            <div className="border-t pt-6">
              <h3 className="text-lg font-semibold mb-4">Conteúdo</h3>
              <div className="prose prose-slate max-w-none">
                <div>{article.content_html ? (() => { try { return new DOMParser().parseFromString(article.content_html, "text/html").body.textContent || ""; } catch { return article.content_md || ""; } })() : article.content_md || ""}</div>
              </div>
            </div>

            {article.metadata && Object.keys(article.metadata).length > 0 && (
              <div className="border-t pt-6">
                <h3 className="text-lg font-semibold mb-4">Metadados</h3>
                <dl className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  {article.metadata.authors && (
                    <>
                      <dt className="text-slate-500">Autores</dt>
                      <dd className="font-medium">{(article.metadata.authors as string[]).join(", ")}</dd>
                    </>
                  )}
                  {article.metadata.journal && (
                    <>
                      <dt className="text-slate-500">Periódico</dt>
                      <dd className="font-medium">{article.metadata.journal}</dd>
                    </>
                  )}
                  {article.metadata.year && (
                    <>
                      <dt className="text-slate-500">Ano</dt>
                      <dd className="font-medium">{article.metadata.year}</dd>
                    </>
                  )}
                  {article.metadata.doi && (
                    <>
                      <dt className="text-slate-500">DOI</dt>
                      <dd className="font-medium"><a href={`https://doi.org/${article.metadata.doi}`} target="_blank" rel="noopener" className="text-blue-600 hover:underline">{article.metadata.doi}</a></dd>
                    </>
                  )}
                  {article.metadata.evidence_level && (
                    <>
                      <dt className="text-slate-500">Nível de Evidência</dt>
                      <dd className="font-medium">{article.metadata.evidence_level}</dd>
                    </>
                  )}
                </dl>
              </div>
            )}

            {article.file_key && (
              <div className="border-t pt-6">
                <h3 className="text-lg font-semibold mb-4">Arquivo</h3>
                <p className="text-sm text-slate-500">{article.file_name || "Arquivo anexado"}</p>
              </div>
            )}
          </div>
          <div className="flex items-center justify-end gap-3 p-6 border-t border-slate-200">
            <Button variant="ghost" onClick={onClose}>Fechar</Button>
            <Button variant="outline" onClick={() => { onEdit(); onClose(); }}>Editar</Button>
            <Button onClick={() => { /* TODO: ask AI */ onClose(); }}>
              <Sparkles className="h-4 w-4 mr-2" />
              Perguntar IA
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ArticleRow({ article, onClick }: { article: any; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full text-left p-4 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50 hover:shadow-md transition-all duration-200"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <Badge variant="secondary" className="gap-1">
              {articleHelpers.getKindIcon(article.kind)}
              {articleHelpers.getKindLabel(article.kind)}
            </Badge>
            <Badge variant="outline" className={articleHelpers.getEditorialStatusColor(article.editorial_status)}>
              {articleHelpers.getEditorialStatusLabel(article.editorial_status)}
            </Badge>
          </div>
          <h4 className="font-semibold text-slate-900 truncate">{article.title}</h4>
          <p className="text-sm text-slate-500 truncate mt-1">{article.description?.slice(0, 80) || "Sem descrição"}</p>
        </div>
        <div className="flex items-center gap-2 text-slate-400">
          <span className="text-xs">{articleHelpers.formatDate(article.updated_at)}</span>
          <ArrowRight className="h-4 w-4" />
        </div>
      </div>
    </button>
  );
}

function SectionCard({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <span className="p-2 bg-slate-100 rounded-lg">{icon}</span>
          <CardTitle className="text-base">{title}</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="pt-0">{children}</CardContent>
    </Card>
  );
}

function KindStatRow({ label, count }: { label: string; count: number }) {
  return (
    <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 hover:bg-slate-100 transition-colors">
      <span className="font-medium text-slate-700">{label}</span>
      <Badge variant="secondary">{count}</Badge>
    </div>
  );
}

function QuickActionButton({ label, description, icon: IconName, color, onClick }: { label: string; description: string; icon: string; color: string; onClick: () => void }) {
  const icons: Record<string, React.ReactNode> = {
    ShieldCheck: <ShieldCheck className="h-5 w-5" />,
    Presentation: <Presentation className="h-5 w-5" />,
    FileText: <FileText className="h-5 w-5" />,
    StickyNote: <StickyNote className="h-5 w-5" />,
  };
  const colors: Record<string, string> = {
    blue: "bg-blue-50 text-blue-700 hover:bg-blue-100",
    purple: "bg-purple-50 text-purple-700 hover:bg-purple-100",
    green: "bg-green-50 text-green-700 hover:bg-green-100",
    orange: "bg-orange-50 text-orange-700 hover:bg-orange-100",
  };
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full p-4 rounded-xl border border-slate-200 hover:border-${color}-300 hover:bg-${color}-50 transition-all text-left ${colors[color] || colors.blue}`}
    >
      <div className="flex items-start gap-3">
        <span className="p-2 rounded-lg bg-white shadow-sm">{icons[IconName] || <Sparkles className="h-5 w-5" />}</span>
        <div>
          <p className="font-semibold text-slate-900">{label}</p>
          <p className="text-sm text-slate-500 mt-0.5">{description}</p>
        </div>
      </div>
    </button>
  );
}

function StatCard({ title, value, icon, color }: { title: string; value: number; icon: React.ReactNode; color: string }) {
  const colors: Record<string, string> = {
    blue: "bg-blue-50 text-blue-600",
    orange: "bg-orange-50 text-orange-600",
    cyan: "bg-cyan-50 text-cyan-600",
    purple: "bg-purple-50 text-purple-600",
    green: "bg-green-50 text-green-600",
    red: "bg-red-50 text-red-600",
    yellow: "bg-yellow-50 text-yellow-600",
  };
  return (
    <Card className="border-slate-200/60 shadow-sm hover:shadow-lg transition-all duration-300">
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div className={`p-3 rounded-xl ${colors[color] || colors.blue}`}>{icon}</div>
        </div>
        <div className="mt-4">
          <p className="text-3xl font-bold text-slate-900">{value}</p>
          <p className="text-sm text-slate-500">{title}</p>
        </div>
      </CardContent>
    </Card>
  );
}

function ManagementStatCard({ title, value, icon, color }: { title: string; value: number; icon: React.ReactNode; color: string }) {
  const colors: Record<string, string> = {
    blue: "bg-blue-50 text-blue-600 border-blue-200",
    green: "bg-green-50 text-green-600 border-green-200",
    yellow: "bg-yellow-50 text-yellow-600 border-yellow-200",
    red: "bg-red-50 text-red-600 border-red-200",
    purple: "bg-purple-50 text-purple-600 border-purple-200",
  };
  return (
    <Card className={`border ${colors[color] || colors.blue}`}>
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div className="p-2 rounded-lg bg-white/50">{icon}</div>
        </div>
        <p className="text-2xl font-bold text-slate-900 mt-2">{value}</p>
        <p className="text-xs text-slate-500">{title}</p>
      </CardContent>
    </Card>
  );
}

function EmptyState({ icon, title, description, actionLabel, onAction }: { icon: React.ReactNode; title: string; description: string; actionLabel: string; onAction: () => void }) {
  return (
    <Card className="border-2 border-dashed border-slate-200">
      <CardContent className="py-12 px-6 text-center">
        <div className="mx-auto mb-4 text-slate-300">{icon}</div>
        <h3 className="text-lg font-semibold text-slate-900 mb-2">{title}</h3>
        <p className="text-slate-500 mb-6 max-w-sm mx-auto">{description}</p>
        <Button onClick={onAction} className="mx-auto">
          <Plus className="h-4 w-4 mr-2" />
          {actionLabel}
        </Button>
      </CardContent>
    </Card>
  );
}

function ArticleUploadDialog({
  open,
  onOpenChange,
  onSuccess,
}: { open: boolean; onOpenChange: (open: boolean) => void; onSuccess: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [areaClinica, setAreaClinica] = useState("");
  const [kind, setKind] = useState<ArticleKind>("pdf");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !title.trim() || !areaClinica.trim()) {
      setError("Preencha todos os campos e selecione um arquivo");
      return;
    }
    setUploading(true);
    setError("");
    try {
      await articlesApi.upload(file, title, areaClinica);
      onSuccess();
      onOpenChange(false);
      setFile(null);
      setTitle("");
      setAreaClinica("");
    } catch {
      setError("Falha no upload. Tente novamente.");
    } finally {
      setUploading(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <button
        className="fixed inset-0 bg-black/50"
        onClick={() => onOpenChange(false)}
        type="button"
        aria-label="Fechar diálogo"
      />
      <div className="relative mx-auto mt-20 max-w-lg w-full px-4">
        <Card className="shadow-xl">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>Adicionar Artigo</span>
              <Button variant="ghost" size="icon" onClick={() => onOpenChange(false)}>
                <X className="h-5 w-5" />
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && <div className="p-3 rounded-lg bg-red-50 text-red-700 text-sm">{error}</div>}
              <div>
                <label htmlFor="article-kind" className="block text-sm font-medium text-slate-700 mb-1">Tipo</label>
                <select
                  id="article-kind"
                  value={kind}
                  onChange={(e) => setKind(e.target.value as ArticleKind)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                >
                  <option value="pdf">PDF / Artigo Científico</option>
                  <option value="protocol">Protocolo Clínico</option>
                  <option value="presentation">Apresentação / Aula</option>
                  <option value="link">Link Externo</option>
                  <option value="note">Nota Clínica</option>
                </select>
              </div>
              <div>
                <label htmlFor="article-title" className="block text-sm font-medium text-slate-700 mb-1">Título *</label>
                <Input
                  id="article-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex: Protocolo Reabilitação Pós-LCA"
                  required
                />
              </div>
              <div>
                <label htmlFor="article-area" className="block text-sm font-medium text-slate-700 mb-1">Área Clínica *</label>
                <Input
                  id="article-area"
                  value={areaClinica}
                  onChange={(e) => setAreaClinica(e.target.value)}
                  placeholder="Ex: Joelho, Ombro, Coluna, Esportiva"
                  required
                />
              </div>
              <div>
                <label htmlFor="article-file" className="block text-sm font-medium text-slate-700 mb-1">Arquivo (PDF/PPTX ≤ 4MB) *</label>
                <input
                  id="article-file"
                  type="file"
                  accept=".pdf,.pptx"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                  required
                />
                {file && <p className="text-sm text-slate-500 mt-1">{file.name} ({(file.size / 1024 / 1024).toFixed(2)} MB)</p>}
              </div>
              <div className="flex gap-3 pt-4">
                <Button type="button" variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={uploading} className="flex-1">
                  {uploading ? "Enviando..." : "Enviar e Indexar"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

import { X, CheckCircle } from "lucide-react";