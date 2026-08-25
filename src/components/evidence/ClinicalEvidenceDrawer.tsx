/**
 * ClinicalEvidenceDrawer - Modal/Gaveta de Evidência Clínica no Ponto de Cuidado
 * Permite buscar, consultar e vincular literatura médica (PubMed/Wiki) diretamente
 * a exercícios, procedimentos, protocolos e prontuários de pacientes.
 */

import React, { useState, useMemo } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Search,
  BookOpen,
  Sparkles,
  Link2,
  Trash2,
  ExternalLink,
  Loader2,
  CheckCircle2,
  Bookmark,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  Plus,
} from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { evidenceApi, type EvidenceArticle, type EvidenceLink } from "@/api/v2/evidence";

interface ClinicalEvidenceDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  targetType: "exercise" | "protocol" | "wiki" | "patient" | "assessment";
  targetId: string;
  targetTitle: string;
  initialQuery?: string;
}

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
  return {
    level: "Evidência",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
    label: "Artigo Científico",
  };
}

export function ClinicalEvidenceDrawer({
  open,
  onOpenChange,
  targetType,
  targetId,
  targetTitle,
  initialQuery = "",
}: ClinicalEvidenceDrawerProps) {
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState(initialQuery || targetTitle || "");
  const [submittedQuery, setSubmittedQuery] = useState(initialQuery || targetTitle || "");
  const [expandedAbstracts, setExpandedAbstracts] = useState<Record<string, boolean>>({});
  const [clinicalNote, setClinicalNote] = useState("");

  const queryKeyLinks = ["evidence-links", targetType, targetId];

  // 1. Busca de Artigos já Vinculados a este item
  const { data: linkedData, isLoading: isLoadingLinks } = useQuery({
    queryKey: queryKeyLinks,
    queryFn: () => evidenceApi.links(targetType, targetId),
    enabled: open && Boolean(targetId),
  });

  const linkedList: EvidenceLink[] = linkedData?.data || [];

  // 2. Busca ao vivo no PubMed
  const {
    data: searchResults,
    isLoading: isSearching,
    refetch: refetchSearch,
  } = useQuery({
    queryKey: ["pubmed-point-of-care", submittedQuery],
    queryFn: () => evidenceApi.search(submittedQuery, 8),
    enabled: open && Boolean(submittedQuery.trim()),
    staleTime: 1000 * 60 * 15,
  });

  // 3. Mutação para Vincular Evidência
  const linkMutation = useMutation({
    mutationFn: async (art: { pmid: string; level?: string }) => {
      return evidenceApi.save({
        pmid: art.pmid,
        targetType,
        targetId,
        evidenceLevel: art.level,
        note: clinicalNote || `Vinculado a ${targetTitle}`,
      });
    },
    onSuccess: () => {
      toast.success("Evidência científica vinculada com sucesso!");
      setClinicalNote("");
      queryClient.invalidateQueries({ queryKey: queryKeyLinks });
    },
    onError: () => {
      toast.error("Não foi possível vincular a evidência.");
    },
  });

  // 4. Mutação para Remover Vínculo
  const removeLinkMutation = useMutation({
    mutationFn: async (linkId: string) => {
      return evidenceApi.removeLink(linkId);
    },
    onSuccess: () => {
      toast.success("Vínculo removido.");
      queryClient.invalidateQueries({ queryKey: queryKeyLinks });
    },
    onError: () => {
      toast.error("Erro ao remover vínculo.");
    },
  });

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSubmittedQuery(searchQuery.trim());
  };

  const toggleAbstract = (id: string) => {
    setExpandedAbstracts((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const linkedPmids = useMemo(
    () => new Set(linkedList.map((l) => l.article_pmid)),
    [linkedList],
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto rounded-2xl bg-white p-6">
        <DialogHeader className="space-y-1">
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200 text-[10px] font-bold uppercase tracking-wider">
              <ShieldCheck className="mr-1 h-3.5 w-3.5 text-blue-600" /> Prática Baseada em Evidências (EBP)
            </Badge>
            <span className="text-xs text-slate-500 font-medium">Ponto de Cuidado</span>
          </div>
          <DialogTitle className="text-xl font-bold text-slate-900 font-display">
            Evidência Clínica para: <span className="text-blue-600">{targetTitle}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-600">
            Consulte a literatura internacional (PubMed) e vincule as referências que respaldam esta conduta terapêutica.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 pt-3">
          {/* Seção 1: Artigos Já Vinculados */}
          {linkedList.length > 0 && (
            <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-900">
                    Evidências Vinculadas a este Item ({linkedList.length})
                  </h4>
                </div>
              </div>

              <div className="space-y-2">
                {linkedList.map((link) => (
                  <div
                    key={link.id}
                    className="flex items-start justify-between gap-3 rounded-lg border border-emerald-200/80 bg-white p-3 shadow-xs"
                  >
                    <div className="space-y-1 flex-1">
                      <div className="flex items-center gap-2">
                        {link.evidence_level && (
                          <Badge variant="outline" className="text-[9px] font-bold bg-emerald-50 text-emerald-800 border-emerald-200">
                            {link.evidence_level}
                          </Badge>
                        )}
                        <span className="text-[11px] text-slate-500 font-medium">
                          {link.journal || link.pub_date || `PMID: ${link.article_pmid}`}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-slate-900 leading-snug">
                        {link.title || `Artigo PMID ${link.article_pmid}`}
                      </p>
                      {link.note && (
                        <p className="text-[11px] text-emerald-800 italic">
                          Nota clínica: {link.note}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {link.doi && (
                        <a
                          href={`https://doi.org/${link.doi}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1 text-slate-400 hover:text-blue-600 transition-colors"
                          title="Abrir DOI"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => removeLinkMutation.mutate(link.id)}
                        disabled={removeLinkMutation.isPending}
                        className="h-7 w-7 text-red-500 hover:bg-red-50 hover:text-red-700"
                        title="Desvincular"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Seção 2: Busca no PubMed */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <Search className="h-3.5 w-3.5 text-blue-600" /> Pesquisar Literatura Médica (PubMed)
              </h4>
            </div>

            <form onSubmit={handleSearchSubmit} className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Pesquisar por patologia, dosagem ou tipo de exercício..."
                  className="pl-9 h-10 text-xs rounded-xl border-slate-200 focus-visible:ring-blue-500"
                />
              </div>
              <Button
                type="submit"
                disabled={isSearching || !searchQuery.trim()}
                className="h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shrink-0"
              >
                {isSearching ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : <Search className="h-3.5 w-3.5 mr-1.5" />}
                Pesquisar
              </Button>
            </form>

            {/* Resultados da Busca */}
            {isSearching ? (
              <div className="p-8 text-center space-y-2">
                <Loader2 className="h-6 w-6 animate-spin mx-auto text-blue-600" />
                <p className="text-xs text-slate-500">Buscando evidências no PubMed...</p>
              </div>
            ) : searchResults?.data && searchResults.data.length > 0 ? (
              <div className="space-y-3 max-h-[360px] overflow-y-auto pr-1">
                {searchResults.data.map((art: EvidenceArticle) => {
                  const ev = classifyEvidence(art.title, art.studyType, art.abstract);
                  const isAlreadyLinked = linkedPmids.has(art.pmid);
                  const isExpanded = Boolean(expandedAbstracts[art.pmid]);

                  return (
                    <Card
                      key={art.pmid}
                      className={`border transition-all bg-white hover:border-blue-300 ${
                        isAlreadyLinked ? "border-emerald-300 bg-emerald-50/20" : "border-slate-200"
                      }`}
                    >
                      <CardContent className="p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-1 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge variant="outline" className={`text-[9px] font-bold uppercase ${ev.badgeClass}`}>
                                {ev.level} • {ev.label}
                              </Badge>
                              {art.pubDate && (
                                <span className="text-[11px] font-semibold text-slate-500">
                                  {art.pubDate.slice(0, 4)}
                                </span>
                              )}
                              {art.journal && (
                                <span className="text-[11px] text-slate-500 italic truncate max-w-xs">
                                  {art.journal}
                                </span>
                              )}
                            </div>

                            <h5 className="text-xs font-bold text-slate-900 leading-snug">
                              {art.title}
                            </h5>

                            {art.authors && art.authors.length > 0 && (
                              <p className="text-[10px] text-slate-500 truncate">
                                {art.authors.join(", ")}
                              </p>
                            )}
                          </div>

                          <Button
                            size="sm"
                            disabled={isAlreadyLinked || linkMutation.isPending}
                            onClick={() =>
                              linkMutation.mutate({
                                pmid: art.pmid,
                                level: ev.level,
                              })
                            }
                            className={`h-7 px-2.5 rounded-lg text-xs font-bold shrink-0 ${
                              isAlreadyLinked
                                ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                                : "bg-blue-600 hover:bg-blue-700 text-white"
                            }`}
                          >
                            {isAlreadyLinked ? (
                              <><CheckCircle2 className="h-3 w-3 mr-1" /> Vinculado</>
                            ) : (
                              <><Link2 className="h-3 w-3 mr-1" /> Vincular</>
                            )}
                          </Button>
                        </div>

                        {art.abstract && (
                          <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-100 text-[11px] text-slate-600 space-y-1.5">
                            <p className={isExpanded ? "" : "line-clamp-2"}>
                              {art.abstract}
                            </p>
                            <button
                              type="button"
                              onClick={() => toggleAbstract(art.pmid)}
                              className="text-[10px] font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1"
                            >
                              {isExpanded ? <>Recolher <ChevronUp className="h-3 w-3" /></> : <>Ver resumo <ChevronDown className="h-3 w-3" /></>}
                            </button>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                Nenhum artigo encontrado. Tente buscar por outros termos em inglês ou português.
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
