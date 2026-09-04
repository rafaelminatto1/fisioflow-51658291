import React, { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ShieldCheck,
  Link as LinkIcon,
  FileText,
  Clock,
  ExternalLink,
  Edit,
  Sparkles,
  AlertCircle,
  ChevronLeft,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { articlesApi, articleHelpers } from "@/features/wiki/services/articlesApi";
import { useAuth } from "@/contexts/AuthContext";
import type { Article } from "@/features/wiki/types/articles";
import { Copy as CopyIcon } from "lucide-react";

export default function ArticleDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user: _user } = useAuth();
  const [isAskOpen, setIsAskOpen] = useState(false);
  const [askQuestion, setAskQuestion] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState<Partial<Article>>({});

  const { data: articleData, isLoading, error } = useQuery({
    queryKey: ["article", id],
    queryFn: () => id ? articlesApi.getById(id) : Promise.resolve({ data: null }),
    enabled: !!id,
  });

  const article = articleData?.data;

  const updateMutation = useMutation({
    mutationFn: (data: Partial<Article>) => articlesApi.update(id!, data, editForm.row_version),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["article", id] });
      queryClient.invalidateQueries({ queryKey: ["articles-list"] });
      setIsEditing(false);
    },
  });

  const askMutation = useMutation({
    mutationFn: (question: string) => articlesApi.ask(id!, question),
    onSuccess: (data) => {
      setIsAskOpen(false);
      setAskQuestion("");
      console.log("RAG Answer:", data);
    },
  });

  if (isLoading) {
    return (
      <div className="container mx-auto p-6 max-w-4xl">
        <div className="animate-pulse space-y-6">
          <div className="h-8 bg-slate-200 rounded w-1/4" />
          <div className="h-64 bg-slate-200 rounded" />
          <div className="grid grid-cols-3 gap-4">
            <div className="h-10 bg-slate-200 rounded" />
            <div className="h-10 bg-slate-200 rounded" />
            <div className="h-10 bg-slate-200 rounded" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !article) {
    return (
      <div className="container mx-auto p-6 max-w-4xl text-center py-12">
        <AlertCircle className="h-16 w-16 text-slate-300 mx-auto mb-4" />
        <h2 className="text-2xl font-bold text-slate-900 mb-2">Artigo não encontrado</h2>
        <p className="text-slate-500 mb-6">O artigo solicitado não existe ou foi removido.</p>
        <Button onClick={() => navigate("/wiki/articles")}>Voltar à lista</Button>
      </div>
    );
  }

  const handleEdit = () => {
    setEditForm({
      title: article.title,
      description: article.description || "",
      content_md: article.content_md || "",
      visibility: article.visibility,
      editorial_status: article.editorial_status,
      metadata: article.metadata,
      row_version: article.row_version,
    });
    setIsEditing(true);
  };

  const handleSave = () => {
    updateMutation.mutate(editForm);
  };

  const handleAsk = () => {
    if (askQuestion.trim()) {
      askMutation.mutate(askQuestion);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  const renderContent = () => {
    if (article.content_html) {
      // Safe HTML rendering without dangerouslySetInnerHTML
      const parser = new DOMParser();
      const doc = parser.parseFromString(article.content_html, "text/html");
      return <div className="prose prose-slate max-w-none">{doc.body.textContent || ""}</div>;
    } else if (article.content_md) {
      return <div className="whitespace-pre-wrap text-slate-700">{article.content_md}</div>;
    }
    return <p className="text-slate-500 italic">Sem conteúdo disponível</p>;
  };

  return (
    <div className="container mx-auto p-6 max-w-4xl space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/wiki/articles")} type="button">
            <ChevronLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Detalhes do Artigo</h1>
            <p className="text-slate-500 text-sm">Visualização e edição completa</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={handleEdit} disabled={isEditing} type="button">
            <Edit className="h-4 w-4 mr-2" />
            {isEditing ? "Salvando..." : "Editar"}
          </Button>
          <Dialog open={isAskOpen} onOpenChange={setIsAskOpen}>
            <DialogTrigger asChild>
              <Button type="button">
                <Sparkles className="h-4 w-4 mr-2" />
                Perguntar IA
              </Button>
            </DialogTrigger>
          </Dialog>
        </div>
      </div>

      {isEditing && (
        <ArticleEditForm
          article={article}
          formData={editForm}
          onChange={setEditForm}
          onSave={handleSave}
          onCancel={() => setIsEditing(false)}
          isSaving={updateMutation.isPending}
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Article Header */}
          <Card>
            <CardHeader className="flex flex-row items-start justify-between">
              <div className="flex flex-col gap-2">
                <div className="flex items-center flex-wrap gap-2">
                  <Badge
                    variant={article.kind === "protocol" ? "default" : "secondary"}
                    className={`${article.kind === "protocol" ? "bg-blue-100 text-blue-700" : ""}`}
                  >
                    {articleHelpers.getKindIcon(article.kind)}
                    {articleHelpers.getKindLabel(article.kind)}
                  </Badge>
                  <Badge variant="outline" className={articleHelpers.getEditorialStatusColor(article.editorial_status)}>
                    {articleHelpers.getEditorialStatusLabel(article.editorial_status)}
                  </Badge>
                  <Badge variant="secondary" className={articleHelpers.getVisibilityColor(article.visibility)}>
                    {articleHelpers.getVisibilityLabel(article.visibility)}
                  </Badge>
                  {article.metadata?.category && (
                    <Badge variant="outline" className={articleHelpers.getCategoryColor(article.metadata.category)}>
                      {articleHelpers.getCategoryLabel(article.metadata.category)}
                    </Badge>
                  )}
                </div>
                <div className="flex items-center gap-2 text-sm text-slate-500">
                  <span>v{article.version}</span>
                  <Separator className="h-4 mx-2" orientation="vertical" />
                  <span>Criado em {articleHelpers.formatDate(article.created_at)}</span>
                  <Separator className="h-4 mx-2" orientation="vertical" />
                  <span>Atualizado em {articleHelpers.formatDate(article.updated_at)}</span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="icon" onClick={() => copyToClipboard(window.location.href)} type="button">
                  <CopyIcon className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="icon" onClick={() => navigate(`/wiki/articles/${article.id}/edit`)} type="button">
                  <Edit className="h-4 w-4" />
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {article.description && (
                <p className="text-slate-600 mb-4">{article.description}</p>
              )}

              <Tabs defaultValue="content" className="space-y-4">
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="content">Conteúdo</TabsTrigger>
                  <TabsTrigger value="metadata">Metadados</TabsTrigger>
                  <TabsTrigger value="versions">Versões</TabsTrigger>
                </TabsList>

                <TabsContent value="content" className="prose prose-slate max-w-none">
                  {renderContent()}
                </TabsContent>

                <TabsContent value="metadata" className="space-y-4">
                  {article.metadata && Object.keys(article.metadata).length > 0 ? (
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
                          <dd className="font-medium">
                            <a href={`https://doi.org/${article.metadata.doi}`} target="_blank" rel="noopener" className="text-blue-600 hover:underline">
                              {article.metadata.doi}
                            </a>
                          </dd>
                        </>
                      )}
                      {article.metadata.pmid && (
                        <>
                          <dt className="text-slate-500">PMID</dt>
                          <dd className="font-medium">
                            <a href={`https://pubmed.ncbi.nlm.nih.gov/${article.metadata.pmid}/`} target="_blank" rel="noopener" className="text-blue-600 hover:underline">
                              {article.metadata.pmid}
                            </a>
                          </dd>
                        </>
                      )}
                      {article.metadata.evidence_level && (
                        <>
                          <dt className="text-slate-500">Nível de Evidência</dt>
                          <dd className="font-medium">{article.metadata.evidence_level}</dd>
                        </>
                      )}
                      {article.metadata.condition && (
                        <>
                          <dt className="text-slate-500">Condição</dt>
                          <dd className="font-medium">{article.metadata.condition}</dd>
                        </>
                      )}
                      {article.metadata.protocol_type && (
                        <>
                          <dt className="text-slate-500">Tipo de Protocolo</dt>
                          <dd className="font-medium">{article.metadata.protocol_type}</dd>
                        </>
                      )}
                      {article.metadata.phases && Array.isArray(article.metadata.phases) && (
                        <>
                          <dt className="text-slate-500">Fases</dt>
                          <dd className="font-medium">
                            <ul className="list-disc list-inside space-y-1">
                              {(article.metadata.phases as any[]).map((phase) => (
                                <li key={`${phase.week_start}-${phase.week_end}`}>
                                  <strong>Semanas {phase.week_start}-{phase.week_end}:</strong> {phase.objectives?.join(", ") || "Sem objetivos definidos"}
                                </li>
                              ))}
                            </ul>
                          </dd>
                        </>
                      )}
                      {article.metadata.slides_count && (
                        <>
                          <dt className="text-slate-500">Slides</dt>
                          <dd className="font-medium">{article.metadata.slides_count}</dd>
                        </>
                      )}
                      {article.metadata.format && (
                        <>
                          <dt className="text-slate-500">Formato</dt>
                          <dd className="font-medium">{article.metadata.format}</dd>
                        </>
                      )}
                    </dl>
                  ) : (
                    <p className="text-slate-500 italic">Sem metadados adicionais</p>
                  )}
                </TabsContent>

                <TabsContent value="versions" className="space-y-3">
                  <p className="text-sm text-slate-500">Histórico de versões será implementado em breve</p>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>

          {/* Ask AI Section */}
          <Card className="bg-orange-50 border-orange-200">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-orange-600" />
                Perguntar à IA sobre este artigo
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-slate-600">
                Faça perguntas específicas sobre o conteúdo deste artigo. A IA buscará no conteúdo indexado e responderá com citações.
              </p>
              <Textarea
                placeholder="Ex: Quais são as principais fases do protocolo? Qual o nível de evidência? Quais exercícios são recomendados na fase 2?"
                value={askQuestion}
                onChange={(e) => setAskQuestion(e.target.value)}
                rows={3}
                className="resize-none"
              />
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setIsAskOpen(false)} disabled={askMutation.isPending} type="button">
                  Cancelar
                </Button>
                <Button onClick={handleAsk} disabled={askMutation.isPending || !askQuestion.trim()} type="button">
                  {askMutation.isPending ? "Processando..." : "Perguntar"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Quick Stats */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Resumo
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <StatItem label="Tipo" value={articleHelpers.getKindLabel(article.kind)} icon={<FileText className="h-4 w-4" />} />
                <StatItem label="Status" value={articleHelpers.getEditorialStatusLabel(article.editorial_status)} icon={<ShieldCheck className="h-4 w-4" />} />
                <StatItem label="Visibilidade" value={articleHelpers.getVisibilityLabel(article.visibility)} icon={<LinkIcon className="h-4 w-4" />} />
                <StatItem label="Versão" value={`v${article.version}`} icon={<Clock className="h-4 w-4" />} />
              </div>
              <Separator />
              <div>
                <h4 className="font-medium text-slate-900 mb-2">Tags</h4>
                <div className="flex flex-wrap gap-2">
                  {article.metadata?.tags && (article.metadata.tags as string[]).length > 0 ? (
                    (article.metadata.tags as string[]).map((tag) => (
                      <Badge key={tag} variant="secondary">{tag}</Badge>
                    ))
                  ) : (
                    <Badge variant="outline" className="text-slate-400">Sem tags</Badge>
                  )}
                </div>
              </div>
              {article.file_key && (
                <>
                  <Separator />
                  <div>
                    <h4 className="font-medium text-slate-900 mb-2">Arquivo Anexado</h4>
                    <p className="text-sm text-slate-600">{article.file_name || "Arquivo anexado"}</p>
                    <p className="text-xs text-slate-400">{(article.file_size ? (article.file_size / 1024 / 1024).toFixed(2) + " MB" : "Tamanho desconhecido")}</p>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Actions */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-5 w-5" />
                Ações
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button variant="outline" className="w-full justify-start" onClick={() => navigate(`/wiki/articles/${article.id}/edit`)} type="button">
                <Edit className="h-4 w-4 mr-2" />
                Editar Artigo
              </Button>
              <Button variant="outline" className="w-full justify-start" onClick={() => setIsAskOpen(true)} type="button">
                <Sparkles className="h-4 w-4 mr-2" />
                Perguntar à IA
              </Button>
              <Button variant="outline" className="w-full justify-start" onClick={() => copyToClipboard(window.location.href)} type="button">
                <CopyIcon className="h-4 w-4 mr-2" />
                Copiar Link
              </Button>
              {article.file_key && (
                <Button variant="outline" className="w-full justify-start text-blue-700 bg-blue-50/50 hover:bg-blue-50" onClick={() => window.open(`/api/media/${article.file_key}`, "_blank")} type="button">
                  <FileText className="h-4 w-4 mr-2" />
                  Visualizar PDF Original
                </Button>
              )}
              {(article.metadata as any)?.url && (
                <Button variant="outline" className="w-full justify-start text-slate-800 hover:text-blue-600" onClick={() => window.open((article.metadata as any).url, "_blank")} type="button">
                  <ExternalLink className="h-4 w-4 mr-2" />
                  Acessar Site Oficial
                </Button>
              )}
              {article.metadata?.doi && (
                <Button variant="outline" className="w-full justify-start" onClick={() => window.open(`https://doi.org/${article.metadata.doi}`, "_blank")} type="button">
                  <ExternalLink className="h-4 w-4 mr-2" />
                  Ver DOI ({article.metadata.doi})
                </Button>
              )}
              {article.metadata?.pmid && (
                <Button variant="outline" className="w-full justify-start" onClick={() => window.open(`https://pubmed.ncbi.nlm.nih.gov/${article.metadata.pmid}/`, "_blank")} type="button">
                  <ExternalLink className="h-4 w-4 mr-2" />
                  Ver no PubMed (PMID: {article.metadata.pmid})
                </Button>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function StatItem({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 p-3 rounded-lg bg-slate-50">
      <div className="p-2 bg-white rounded-lg shadow-sm">{icon}</div>
      <div>
        <p className="text-xs text-slate-500">{label}</p>
        <p className="font-semibold text-slate-900">{value}</p>
      </div>
    </div>
  );
}

function ArticleEditForm({
  _article,
  formData,
  onChange,
  onSave,
  onCancel,
  isSaving,
}: {
  article: Article;
  formData: Partial<Article>;
  onChange: (data: Partial<Article>) => void;
  onSave: () => void;
  onCancel: () => void;
  isSaving: boolean;
}) {
  return (
    <Card className="bg-blue-50 border-blue-200">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Edit className="h-5 w-5" />
          Editando Artigo
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <label htmlFor="edit-title" className="block text-sm font-medium text-slate-700 mb-1">Título *</label>
          <Input
            id="edit-title"
            value={formData.title || ""}
            onChange={(e) => onChange({ ...formData, title: e.target.value })}
            required
          />
        </div>
        <div>
          <label htmlFor="edit-description" className="block text-sm font-medium text-slate-700 mb-1">Descrição</label>
          <Textarea
            id="edit-description"
            value={formData.description || ""}
            onChange={(e) => onChange({ ...formData, description: e.target.value })}
            rows={3}
          />
        </div>
        <div>
          <label htmlFor="edit-content" className="block text-sm font-medium text-slate-700 mb-1">Conteúdo (Markdown)</label>
          <Textarea
            id="edit-content"
            value={formData.content_md || ""}
            onChange={(e) => onChange({ ...formData, content_md: e.target.value })}
            rows={6}
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="edit-visibility" className="block text-sm font-medium text-slate-700 mb-1">Visibilidade</label>
            <select
              id="edit-visibility"
              value={formData.visibility || "org"}
              onChange={(e) => onChange({ ...formData, visibility: e.target.value as any })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            >
              <option value="public">Público</option>
              <option value="org">Organização</option>
              <option value="patient">Paciente</option>
            </select>
          </div>
          <div>
            <label htmlFor="edit-status" className="block text-sm font-medium text-slate-700 mb-1">Status Editorial</label>
            <select
              id="edit-status"
              value={formData.editorial_status || "draft"}
              onChange={(e) => onChange({ ...formData, editorial_status: e.target.value as any })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            >
              <option value="draft">Rascunho</option>
              <option value="triage">Triagem</option>
              <option value="clinical_review">Revisão Clínica</option>
              <option value="approved">Aprovado</option>
              <option value="published">Publicado</option>
              <option value="review_due">Revisão Vencida</option>
              <option value="archived">Arquivado</option>
            </select>
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-4">
          <Button variant="outline" onClick={onCancel} type="button">Cancelar</Button>
          <Button onClick={onSave} disabled={isSaving} type="button">
            {isSaving ? "Salvando..." : "Salvar"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}