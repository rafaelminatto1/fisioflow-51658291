/**
 * ArticlesEvidenceView - Central Científica & Workspace de Evidências Clínicas
 * Integração ativa com PubMed, acervo local da clínica, comparador lado a lado
 * e ações clínicas instantâneas (Gerar Protocolo + Cartilha do Paciente).
 */

import React, { useState, useMemo } from "react";
import {
  Search,
  BookOpen,
  Sparkles,
  HeartHandshake,
  GitCompareArrows,
  Plus,
  Bookmark,
  BookmarkCheck,
  ExternalLink,
  Filter,
  CheckCircle2,
  Loader2,
  Share2,
  Layers,
  ArrowRight,
  HelpCircle,
  FileCheck2,
  FolderPlus,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Clock,
  Check,
} from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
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

import { evidenceApi, type EvidenceArticle as PubmedArticle } from "@/api/v2/evidence";
import {
  useClinicalEvidenceWorkspace,
  type EvidenceArticle as WorkspaceArticle,
} from "@/hooks/wiki/useClinicalEvidenceWorkspace";
import { EvidenceToProtocolDialog } from "./dialogs/EvidenceToProtocolDialog";
import { PatientEducationDialog } from "./dialogs/PatientEducationDialog";

const SUGGESTED_QUERIES = [
  { label: "LCA Reabilitação", query: "anterior cruciate ligament rehabilitation return to sport" },
  { label: "Manguito Rotador", query: "rotator cuff tendinopathy physical therapy exercise" },
  { label: "Lombalgia Crônica", query: "chronic low back pain exercise therapy guidelines" },
  { label: "Tendinopatia Patelar", query: "patellar tendinopathy heavy slow resistance exercise" },
  { label: "Artroplastia Joelho", query: "total knee arthroplasty postoperative physiotherapy" },
  { label: "Instabilidade Tornozelo", query: "chronic ankle instability neuromuscular training" },
  { label: "Dry Needling", query: "dry needling trigger points musculoskeletal pain" },
];

function classifyEvidence(title: string, studyType?: string, abstract?: string): {
  level: string;
  badgeClass: string;
  label: string;
} {
  const text = `${title} ${studyType || ""} ${abstract || ""}`.toLowerCase();
  if (text.includes("systematic review") || text.includes("meta-analysis") || text.includes("cochrane")) {
    return {
      level: "Nível I",
      badgeClass: "bg-blue-100 text-blue-800 border-blue-300",
      label: "Revisão Sistemática / Metanálise",
    };
  }
  if (text.includes("randomized") || text.includes("randomised") || text.includes("clinical trial") || text.includes("rct")) {
    return {
      level: "Nível II",
      badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-300",
      label: "Ensaio Clínico Randomizado (ECR)",
    };
  }
  if (text.includes("guideline") || text.includes("consensus") || text.includes("recommendation")) {
    return {
      level: "Diretriz",
      badgeClass: "bg-sky-100 text-sky-800 border-sky-300",
      label: "Diretriz de Prática Clínica (CPG)",
    };
  }
  if (text.includes("cohort") || text.includes("prospective")) {
    return {
      level: "Nível III",
      badgeClass: "bg-slate-100 text-slate-800 border-slate-300",
      label: "Estudo de Coorte",
    };
  }
  return {
    level: "Evidência",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
    label: "Artigo Científico",
  };
}

export function ArticlesEvidenceView() {
  const queryClient = useQueryClient();
  const workspace = useClinicalEvidenceWorkspace();

  // Estados locais
  const [activeSubTab, setActiveSubTab] = useState<"search" | "saved" | "compare">("search");
  const [searchQuery, setSearchQuery] = useState("anterior cruciate ligament rehabilitation return to sport");
  const [submittedQuery, setSubmittedQuery] = useState("anterior cruciate ligament rehabilitation return to sport");
  const [filterLevel, setFilterLevel] = useState<string>("all");
  const [selectedArticlesForCompare, setSelectedArticlesForCompare] = useState<
    Array<{ id: string; title: string; authors: string[]; abstract?: string; journal?: string; year?: number }>
  >([]);

  // Modais de Ação Clínica
  const [protocolArticle, setProtocolArticle] = useState<{
    title: string;
    abstract?: string;
    doi?: string;
    pmid?: string;
    journal?: string;
    year?: number;
  } | null>(null);

  const [handoutArticle, setHandoutArticle] = useState<{
    title: string;
    abstract?: string;
    takeaways?: string[];
  } | null>(null);

  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importType, setImportType] = useState<"doi" | "pmid">("doi");
  const [importValue, setImportValue] = useState("");
  const [expandedAbstracts, setExpandedAbstracts] = useState<Record<string, boolean>>({});
  const [savedPmids, setSavedPmids] = useState<Set<string>>(new Set());

  // Busca Live PubMed via endpoint /api/evidence/search
  const {
    data: searchResults,
    isLoading: isSearching,
    isError: searchError,
    refetch: refetchSearch,
  } = useQuery({
    queryKey: ["pubmed-search", submittedQuery],
    queryFn: () => evidenceApi.search(submittedQuery, 15),
    enabled: Boolean(submittedQuery.trim()),
    staleTime: 1000 * 60 * 15,
  });

  // Salvar artigo na biblioteca
  const saveMutation = useMutation({
    mutationFn: async (art: { pmid: string; title: string; evidenceLevel?: string }) => {
      return evidenceApi.save({
        pmid: art.pmid,
        targetType: "wiki",
        targetId: "clinic-evidence-hub",
        evidenceLevel: art.evidenceLevel,
        note: `Salvo da busca científica: ${art.title}`,
      });
    },
    onSuccess: (_, variables) => {
      setSavedPmids((prev) => new Set([...prev, variables.pmid]));
      toast.success("Artigo salvo no acervo da clínica com sucesso!");
      queryClient.invalidateQueries({ queryKey: ["clinical-evidence-workspace"] });
    },
    onError: () => {
      toast.error("Erro ao salvar artigo na base da clínica.");
    },
  });

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSubmittedQuery(searchQuery.trim());
  };

  const handleChipClick = (query: string) => {
    setSearchQuery(query);
    setSubmittedQuery(query);
  };

  const toggleAbstract = (id: string) => {
    setExpandedAbstracts((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleToggleCompare = (item: {
    id: string;
    title: string;
    authors: string[];
    abstract?: string;
    journal?: string;
    year?: number;
  }) => {
    setSelectedArticlesForCompare((prev) => {
      const exists = prev.some((a) => a.id === item.id);
      if (exists) {
        return prev.filter((a) => a.id !== item.id);
      }
      if (prev.length >= 3) {
        toast.info("Você pode comparar até 3 artigos simultaneamente.");
        return prev;
      }
      return [...prev, item];
    });
  };

  const handleImportSubmit = async () => {
    if (!importValue.trim()) return;
    try {
      await workspace.importArticle({
        identifierType: importType,
        identifier: importValue.trim(),
      });
      toast.success("Artigo importado com sucesso para o acervo!");
      setImportValue("");
      setIsImportModalOpen(false);
    } catch (err: any) {
      toast.error(err?.message || "Não foi possível importar o artigo.");
    }
  };

  // Filtragem dos resultados de busca por nível
  const filteredPubmedArticles = useMemo(() => {
    const list = searchResults?.data || [];
    if (filterLevel === "all") return list;
    return list.filter((art) => {
      const ev = classifyEvidence(art.title, art.studyType, art.abstract);
      if (filterLevel === "level1") return ev.level === "Nível I";
      if (filterLevel === "level2") return ev.level === "Nível II";
      if (filterLevel === "cpg") return ev.level === "Diretriz";
      return true;
    });
  }, [searchResults, filterLevel]);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Top Banner da Central Científica */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-200">
              <BookOpen className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200 text-[10px] font-bold uppercase tracking-wider">
                  Medicina Baseada em Evidências (EBP)
                </Badge>
                <Badge variant="secondary" className="text-[10px] font-semibold">
                  PubMed Live + Europe PMC
                </Badge>
              </div>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 font-display">
                Central de Artigos & Evidências Clínicas
              </h2>
              <p className="mt-0.5 text-sm text-slate-600">
                Pesquise ensaios clínicos, converta evidências em protocolos práticos e gere cartilhas explicativas para seus pacientes.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selectedArticlesForCompare.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setActiveSubTab("compare")}
                className="rounded-xl border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 font-bold"
              >
                <GitCompareArrows className="mr-2 h-4 w-4" /> Comparar ({selectedArticlesForCompare.length}/3)
              </Button>
            )}
            <Button
              onClick={() => setIsImportModalOpen(true)}
              size="sm"
              className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-sm"
            >
              <Plus className="mr-2 h-4 w-4" /> Importar DOI/PMID
            </Button>
          </div>
        </div>

        {/* Sub-navegação interna */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <Tabs
            value={activeSubTab}
            onValueChange={(val) => setActiveSubTab(val as any)}
            className="w-full sm:w-auto"
          >
            <TabsList className="bg-slate-100 p-1 rounded-xl">
              <TabsTrigger value="search" className="rounded-lg text-xs font-bold gap-2 data-[state=active]:bg-white data-[state=active]:text-blue-700 data-[state=active]:shadow-sm">
                <Search className="h-3.5 w-3.5" /> Explorar Literatura (PubMed)
              </TabsTrigger>
              <TabsTrigger value="saved" className="rounded-lg text-xs font-bold gap-2 data-[state=active]:bg-white data-[state=active]:text-blue-700 data-[state=active]:shadow-sm">
                <Bookmark className="h-3.5 w-3.5" /> Acervo da Clínica ({workspace.articles.length})
              </TabsTrigger>
              <TabsTrigger value="compare" className="rounded-lg text-xs font-bold gap-2 data-[state=active]:bg-white data-[state=active]:text-blue-700 data-[state=active]:shadow-sm">
                <GitCompareArrows className="h-3.5 w-3.5" /> Comparador de Estudos ({selectedArticlesForCompare.length})
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <span>Artigos verificados e prontos para prescrição</span>
          </div>
        </div>
      </div>

      {/* ABA 1: EXPLORAR LITERATURA / PUBMED */}
      {activeSubTab === "search" && (
        <div className="space-y-5">
          {/* Barra de Busca Principal */}
          <Card className="border-slate-200 bg-white shadow-sm">
            <CardContent className="p-5 space-y-4">
              <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar artigos por patologia, teste, conduta ou termo em inglês/português..."
                    className="pl-10 h-11 rounded-xl border-slate-200 text-sm focus-visible:ring-blue-500"
                  />
                </div>
                <Button
                  type="submit"
                  disabled={isSearching || !searchQuery.trim()}
                  className="h-11 px-6 rounded-xl bg-blue-600 hover:bg-blue-700 font-bold text-white shrink-0"
                >
                  {isSearching ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Search className="h-4 w-4 mr-2" />}
                  Buscar no PubMed
                </Button>
              </form>

              {/* Sugestões Rápidas (Chips) */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-xs font-semibold text-slate-500 mr-1">Sugestões:</span>
                {SUGGESTED_QUERIES.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => handleChipClick(item.query)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200 transition-colors"
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {/* Filtros por Nível de Evidência */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                <div className="flex items-center gap-2">
                  <Filter className="h-3.5 w-3.5 text-slate-400" />
                  <span className="text-xs font-bold text-slate-600">Filtrar por tipo:</span>
                  <div className="flex flex-wrap gap-1">
                    {[
                      { key: "all", label: "Todos" },
                      { key: "level1", label: "🥇 Revisão Sistemática (Nível I)" },
                      { key: "level2", label: "🥈 ECR / Randomizado (Nível II)" },
                      { key: "cpg", label: "📋 Diretriz Clínica (CPG)" },
                    ].map((f) => (
                      <Button
                        key={f.key}
                        type="button"
                        variant={filterLevel === f.key ? "default" : "ghost"}
                        size="sm"
                        onClick={() => setFilterLevel(f.key)}
                        className={`h-7 rounded-lg text-xs font-semibold px-2.5 ${
                          filterLevel === f.key
                            ? "bg-blue-600 text-white"
                            : "text-slate-600 hover:bg-slate-100"
                        }`}
                      >
                        {f.label}
                      </Button>
                    ))}
                  </div>
                </div>

                {searchResults?.count !== undefined && (
                  <span className="text-xs text-slate-500 font-medium">
                    {filteredPubmedArticles.length} resultados encontrados
                  </span>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Listagem de Resultados */}
          {isSearching ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-44 rounded-2xl bg-white border border-slate-200 p-5 animate-pulse space-y-3">
                  <div className="h-4 bg-slate-200 rounded w-1/4" />
                  <div className="h-6 bg-slate-200 rounded w-3/4" />
                  <div className="h-4 bg-slate-100 rounded w-1/2" />
                  <div className="h-8 bg-slate-100 rounded w-full mt-4" />
                </div>
              ))}
            </div>
          ) : searchError ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center">
              <p className="text-sm font-semibold text-red-800">Não foi possível consultar o PubMed no momento.</p>
              <p className="text-xs text-red-600 mt-1">Verifique sua conexão ou tente novamente mais tarde.</p>
              <Button variant="outline" size="sm" onClick={() => refetchSearch()} className="mt-3">
                Tentar novamente
              </Button>
            </div>
          ) : filteredPubmedArticles.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-slate-200 p-12 text-center bg-white space-y-3">
              <Search className="h-10 w-10 text-slate-300 mx-auto" />
              <h3 className="text-base font-bold text-slate-800">Nenhum artigo encontrado para os filtros atuais</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Tente buscar por outro termo médico em inglês ou português, ou selecione uma das sugestões acima.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredPubmedArticles.map((article) => {
                const evidence = classifyEvidence(article.title, article.studyType, article.abstract);
                const isSelectedForCompare = selectedArticlesForCompare.some((a) => a.id === article.pmid);
                const isExpanded = Boolean(expandedAbstracts[article.pmid]);
                const isSaved = savedPmids.has(article.pmid);

                return (
                  <Card
                    key={article.pmid}
                    className={`border transition-all duration-200 bg-white hover:border-blue-300 hover:shadow-md ${
                      isSelectedForCompare ? "border-blue-500 ring-1 ring-blue-500/20" : "border-slate-200"
                    }`}
                  >
                    <CardContent className="p-5 space-y-3.5">
                      <div className="flex items-start justify-between gap-4">
                        <div className="space-y-1.5 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="outline" className={`text-[10px] font-bold uppercase tracking-wider ${evidence.badgeClass}`}>
                              {evidence.level} • {evidence.label}
                            </Badge>
                            {article.pubDate && (
                              <span className="text-xs font-semibold text-slate-500">
                                {article.pubDate.slice(0, 4)}
                              </span>
                            )}
                            {article.journal && (
                              <span className="text-xs text-slate-500 italic truncate max-w-xs">
                                {article.journal}
                              </span>
                            )}
                          </div>

                          <h3 className="text-base font-bold text-slate-900 leading-snug font-display">
                            {article.title}
                          </h3>

                          {article.authors && article.authors.length > 0 && (
                            <p className="text-xs text-slate-500 truncate">
                              Autores: {article.authors.join(", ")}
                            </p>
                          )}
                        </div>

                        {/* Comparar Checkbox */}
                        <div className="flex items-center gap-2 shrink-0">
                          <Checkbox
                            id={`compare-${article.pmid}`}
                            checked={isSelectedForCompare}
                            onCheckedChange={() =>
                              handleToggleCompare({
                                id: article.pmid,
                                title: article.title,
                                authors: article.authors || [],
                                abstract: article.abstract,
                                journal: article.journal,
                                year: article.pubDate ? parseInt(article.pubDate.slice(0, 4), 10) : undefined,
                              })
                            }
                            className="rounded"
                          />
                          <label
                            htmlFor={`compare-${article.pmid}`}
                            className="text-xs font-medium text-slate-600 cursor-pointer select-none hidden sm:inline"
                          >
                            Comparar
                          </label>
                        </div>
                      </div>

                      {/* Resumo Expansível */}
                      {article.abstract && (
                        <div className="rounded-xl bg-slate-50 p-3.5 border border-slate-100 text-xs text-slate-700 leading-relaxed space-y-2">
                          <p className={isExpanded ? "" : "line-clamp-3"}>
                            {article.abstract}
                          </p>
                          <button
                            type="button"
                            onClick={() => toggleAbstract(article.pmid)}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 hover:text-blue-800 transition-colors"
                          >
                            {isExpanded ? (
                              <>Recolher resumo <ChevronUp className="h-3 w-3" /></>
                            ) : (
                              <>Ver resumo completo <ChevronDown className="h-3 w-3" /></>
                            )}
                          </button>
                        </div>
                      )}

                      {/* Botões de Ação Clínica */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              setProtocolArticle({
                                title: article.title,
                                abstract: article.abstract,
                                doi: article.doi,
                                pmid: article.pmid,
                                journal: article.journal,
                                year: article.pubDate ? parseInt(article.pubDate.slice(0, 4), 10) : undefined,
                              })
                            }
                            className="h-8 rounded-lg text-xs font-bold text-blue-700 border-blue-200 bg-blue-50/50 hover:bg-blue-100"
                            title="Traduzir evidência em protocolo de exercícios práticos"
                          >
                            <Sparkles className="mr-1.5 h-3.5 w-3.5 text-blue-600" />
                            Gerar Protocolo
                          </Button>

                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              setHandoutArticle({
                                title: article.title,
                                abstract: article.abstract,
                                takeaways: [article.title, evidence.label],
                              })
                            }
                            className="h-8 rounded-lg text-xs font-bold text-emerald-700 border-emerald-200 bg-emerald-50/50 hover:bg-emerald-100"
                            title="Gerar cartilha explicativa em linguagem simples para o paciente"
                          >
                            <HeartHandshake className="mr-1.5 h-3.5 w-3.5 text-emerald-600" />
                            Cartilha Paciente
                          </Button>

                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={isSaved || saveMutation.isPending}
                            onClick={() =>
                              saveMutation.mutate({
                                pmid: article.pmid,
                                title: article.title,
                                evidenceLevel: evidence.level,
                              })
                            }
                            className={`h-8 rounded-lg text-xs font-semibold ${
                              isSaved ? "text-emerald-700 font-bold" : "text-slate-600 hover:bg-slate-100"
                            }`}
                          >
                            {isSaved ? (
                              <><Check className="mr-1.5 h-3.5 w-3.5 text-emerald-600" /> Salvo no Acervo</>
                            ) : (
                              <><Bookmark className="mr-1.5 h-3.5 w-3.5" /> Salvar na Clínica</>
                            )}
                          </Button>
                        </div>

                        <div className="flex items-center gap-2">
                          {article.doi && (
                            <a
                              href={`https://doi.org/${article.doi}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-blue-600 transition-colors"
                            >
                              DOI <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                          <a
                            href={`https://pubmed.ncbi.nlm.nih.gov/${article.pmid}/`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-blue-600 transition-colors"
                          >
                            PubMed <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ABA 2: ACERVO SALVO NA CLÍNICA */}
      {activeSubTab === "saved" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200">
            <div>
              <h3 className="text-base font-bold text-slate-900">Artigos Salvos na Clínica</h3>
              <p className="text-xs text-slate-500">
                Evidências curadas e organizadas para consulta rápida de toda a equipe.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => workspace.refetch()}
                className="h-8 rounded-lg text-xs"
              >
                <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${workspace.isFetching ? "animate-spin" : ""}`} /> Atualizar
              </Button>
              <Button
                size="sm"
                onClick={() => setIsImportModalOpen(true)}
                className="h-8 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
              >
                <Plus className="h-3.5 w-3.5 mr-1.5" /> Adicionar Artigo
              </Button>
            </div>
          </div>

          {workspace.isLoading ? (
            <div className="p-12 text-center">
              <Loader2 className="h-6 w-6 animate-spin mx-auto text-slate-400" />
              <p className="text-xs text-slate-500 mt-2">Carregando acervo...</p>
            </div>
          ) : workspace.articles.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-slate-200 p-12 text-center bg-white space-y-3">
              <Bookmark className="h-10 w-10 text-slate-300 mx-auto" />
              <h3 className="text-base font-bold text-slate-800">Nenhum artigo salvo no acervo da clínica</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Utilize a aba "Explorar Literatura (PubMed)" para pesquisar e favoritar estudos clínicos, ou importe via DOI.
              </p>
              <Button
                onClick={() => setActiveSubTab("search")}
                variant="outline"
                className="rounded-xl text-xs font-bold text-blue-700"
              >
                Buscar Artigos no PubMed
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {workspace.articles.map((art) => {
                const evidence = classifyEvidence(art.title, "", art.abstract);
                return (
                  <Card key={art.id} className="border-slate-200 bg-white hover:border-blue-300 hover:shadow-sm transition-all">
                    <CardContent className="p-5 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <Badge variant="outline" className={`text-[10px] font-bold uppercase tracking-wider ${evidence.badgeClass}`}>
                          {art.evidenceLevel || evidence.level}
                        </Badge>
                        <div className="flex items-center gap-1">
                          {art.doi && (
                            <a
                              href={`https://doi.org/${art.doi}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-slate-400 hover:text-blue-600"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </div>
                      </div>

                      <h4 className="text-sm font-bold text-slate-900 leading-snug line-clamp-2">
                        {art.title}
                      </h4>

                      <p className="text-xs text-slate-500 truncate">
                        {[art.authors?.join(", "), art.journal, art.year].filter(Boolean).join(" • ")}
                      </p>

                      {art.abstract && (
                        <p className="text-xs text-slate-600 line-clamp-2 bg-slate-50 p-2 rounded-lg">
                          {art.abstract}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setProtocolArticle({
                              title: art.title,
                              abstract: art.abstract,
                              doi: art.doi,
                              pmid: art.pmid,
                              journal: art.journal,
                              year: art.year,
                            })
                          }
                          className="h-7 text-[11px] font-bold text-blue-700 bg-blue-50 hover:bg-blue-100"
                        >
                          <Sparkles className="h-3 w-3 mr-1" /> Gerar Protocolo
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setHandoutArticle({
                              title: art.title,
                              abstract: art.abstract,
                              takeaways: [art.title, art.evidenceLevel],
                            })
                          }
                          className="h-7 text-[11px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100"
                        >
                          <HeartHandshake className="h-3 w-3 mr-1" /> Cartilha
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ABA 3: COMPARADOR DE ESTUDOS */}
      {activeSubTab === "compare" && (
        <div className="space-y-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Comparador de Evidências Clínicas</h3>
                <p className="text-xs text-slate-500">
                  Compare metodologia, intervenções e conclusões de até 3 artigos simultaneamente.
                </p>
              </div>
              {selectedArticlesForCompare.length > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedArticlesForCompare([])}
                  className="text-xs text-red-600 hover:bg-red-50 hover:text-red-700"
                >
                  Limpar Seleção
                </Button>
              )}
            </div>
          </div>

          {selectedArticlesForCompare.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-slate-200 p-12 text-center bg-white space-y-3">
              <GitCompareArrows className="h-10 w-10 text-slate-300 mx-auto" />
              <h3 className="text-base font-bold text-slate-800">Nenhum artigo selecionado para comparação</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Volte para a aba "Explorar Literatura (PubMed)" e marque a caixa "Comparar" nos artigos de interesse.
              </p>
              <Button
                onClick={() => setActiveSubTab("search")}
                variant="outline"
                className="rounded-xl text-xs font-bold text-blue-700"
              >
                Ir para a Busca
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {selectedArticlesForCompare.map((art) => {
                const evidence = classifyEvidence(art.title, "", art.abstract);
                return (
                  <Card key={art.id} className="border-slate-200 bg-white">
                    <CardHeader className="p-4 pb-2">
                      <div className="flex items-center justify-between">
                        <Badge variant="outline" className={`text-[10px] font-bold uppercase ${evidence.badgeClass}`}>
                          {evidence.level}
                        </Badge>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleToggleCompare(art)}
                          className="h-6 px-2 text-[10px] text-red-600 hover:bg-red-50"
                        >
                          Remover
                        </Button>
                      </div>
                      <CardTitle className="text-sm font-bold text-slate-900 leading-snug mt-2">
                        {art.title}
                      </CardTitle>
                      <CardDescription className="text-xs">
                        {[art.authors?.slice(0, 2).join(", "), art.journal, art.year].filter(Boolean).join(" • ")}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="p-4 pt-2 space-y-3 text-xs">
                      <div>
                        <span className="font-bold text-slate-700 block mb-1">Resumo & Conclusão:</span>
                        <p className="text-slate-600 bg-slate-50 p-2.5 rounded-lg leading-relaxed line-clamp-6">
                          {art.abstract || "Resumo detalhado não disponível."}
                        </p>
                      </div>

                      <div className="pt-2 border-t flex gap-2">
                        <Button
                          size="sm"
                          onClick={() => setProtocolArticle(art)}
                          className="w-full h-8 text-[11px] font-bold bg-blue-600 hover:bg-blue-700 text-white"
                        >
                          <Sparkles className="h-3 w-3 mr-1" /> Criar Protocolo
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* DIÁLOGO: Gerar Protocolo a partir da Evidência */}
      <EvidenceToProtocolDialog
        open={Boolean(protocolArticle)}
        onOpenChange={(open) => !open && setProtocolArticle(null)}
        article={protocolArticle}
      />

      {/* DIÁLOGO: Gerar Cartilha para o Paciente */}
      <PatientEducationDialog
        open={Boolean(handoutArticle)}
        onOpenChange={(open) => !open && setHandoutArticle(null)}
        conditionName={handoutArticle?.title || ""}
        scientificTakeaways={handoutArticle?.takeaways || []}
      />

      {/* MODAL: Importar DOI / PMID */}
      <Dialog open={isImportModalOpen} onOpenChange={setIsImportModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Importar Artigo Científico</DialogTitle>
            <DialogDescription className="text-xs">
              Informe o DOI ou PMID para buscar metadados automaticamente e incluir no acervo.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="flex gap-2">
              <Select value={importType} onValueChange={(v) => setImportType(v as any)}>
                <SelectTrigger className="w-28">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="doi">DOI</SelectItem>
                  <SelectItem value="pmid">PMID</SelectItem>
                </SelectContent>
              </Select>
              <Input
                value={importValue}
                onChange={(e) => setImportValue(e.target.value)}
                placeholder={importType === "doi" ? "10.1000/182..." : "39876543"}
                className="flex-1"
              />
            </div>
            <p className="text-[11px] text-slate-500">
              O FisioFlow buscará título, autores, resumo e nível de evidência diretamente nas bases científicas.
            </p>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsImportModalOpen(false)}>
              Cancelar
            </Button>
            <Button
              onClick={handleImportSubmit}
              disabled={!importValue.trim() || workspace.isImporting}
              className="bg-blue-600 hover:bg-blue-700 text-white font-bold"
            >
              {workspace.isImporting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Plus className="h-4 w-4 mr-2" />}
              Importar Artigo
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
