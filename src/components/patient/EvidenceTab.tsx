/**
 * EvidenceTab - Aba de Evidências Clínicas no Prontuário do Paciente
 * Mostra os artigos e diretrizes vinculados ao tratamento do paciente,
 * além de busca direta no PubMed e assistência do FisioBrain.
 */

import React, { useState, useEffect } from "react";
import {
  Brain,
  Send,
  Loader2,
  BookOpen,
  Plus,
  Trash2,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { evidenceApi, type EvidenceLink } from "@/api/v2/evidence";
import { ClinicalEvidenceDrawer } from "@/components/evidence/ClinicalEvidenceDrawer";
import { getWorkersApiUrl } from "@/lib/api/config";

interface EvidenceTabProps {
  patient: any;
}

const SOURCE_BADGE_MAP: Record<string, { label: string; className: string }> = {
  paper: { label: "Artigo", className: "bg-emerald-100 text-emerald-700 border-emerald-200" },
  wiki: { label: "Wiki", className: "bg-blue-100 text-blue-700 border-blue-200" },
  protocol: { label: "Protocolo", className: "bg-emerald-100 text-emerald-700 border-emerald-200" },
  exercise: { label: "Exercício", className: "bg-amber-100 text-amber-700 border-amber-200" },
};

export const EvidenceTab = ({ patient }: EvidenceTabProps) => {
  const queryClient = useQueryClient();
  const [evidenceQuery, setEvidenceQuery] = useState<string>("");
  const [evidenceLoading, setEvidenceLoading] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [evidenceResult, setEvidenceResult] = useState<{
    answer: string;
    sources: Array<{ id: string; title: string; source: string; excerpt: string }>;
  } | null>(null);

  const patientId = patient?.id || "";
  const patientCondition = patient?.main_condition || patient?.diagnosis || "Reabilitação Fisioterapêutica";
  const linksQueryKey = ["evidence-links", "patient", patientId];

  // 1. Busca de Artigos Vinculados a este Paciente
  const { data: linkedData, isLoading: isLoadingLinks } = useQuery({
    queryKey: linksQueryKey,
    queryFn: () => (patientId ? evidenceApi.links("patient", patientId) : Promise.resolve({ data: [] })),
    enabled: Boolean(patientId),
  });

  const linkedList: EvidenceLink[] = linkedData?.data || [];

  // 2. Remoção de Vínculo
  const removeLinkMutation = useMutation({
    mutationFn: (linkId: string) => evidenceApi.removeLink(linkId),
    onSuccess: () => {
      toast.success("Evidência desvinculada do prontuário.");
      queryClient.invalidateQueries({ queryKey: linksQueryKey });
    },
    onError: () => {
      toast.error("Erro ao remover vínculo.");
    },
  });

  useEffect(() => {
    if (patient && !evidenceQuery) {
      const condition = patient.main_condition || patient.diagnosis || "";
      if (condition) setEvidenceQuery(condition);
    }
  }, [patient]);

  async function searchFisioBrain() {
    if (!evidenceQuery.trim() || evidenceQuery.trim().length < 3) return;
    setEvidenceLoading(true);
    try {
      const params = new URLSearchParams({ q: evidenceQuery.trim() });
      const res = await fetch(`${getWorkersApiUrl()}/api/fisiobrain/search?${params}`);
      const json = await res.json();
      setEvidenceResult(json);
    } catch {
      toast.error("Não foi possível consultar o FisioBrain no momento.");
    } finally {
      setEvidenceLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Seção 1: Artigos Vinculados ao Prontuário deste Paciente */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h3 className="text-lg font-bold flex items-center gap-2 text-slate-900 font-display">
              <ShieldCheck className="h-5 w-5 text-blue-600" />
              Evidências Vinculadas ao Tratamento
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Literatura científica e diretrizes que respaldam as condutas adotadas para este paciente.
            </p>
          </div>

          <Button
            onClick={() => setIsDrawerOpen(true)}
            size="sm"
            className="bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl gap-1.5"
          >
            <Plus className="h-4 w-4" /> Vincular Nova Evidência
          </Button>
        </div>

        {isLoadingLinks ? (
          <div className="py-8 text-center text-xs text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin mx-auto text-blue-600 mb-2" />
            Carregando referências...
          </div>
        ) : linkedList.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-slate-200 p-8 text-center bg-slate-50/50 space-y-2">
            <BookOpen className="h-8 w-8 text-slate-300 mx-auto" />
            <p className="text-xs font-bold text-slate-700">Nenhuma evidência vinculada a este paciente ainda.</p>
            <p className="text-[11px] text-slate-500 max-w-sm mx-auto">
              Clique no botão acima para pesquisar artigos no PubMed por diagnóstico ou conduta e anexar ao prontuário.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {linkedList.map((link) => (
              <div
                key={link.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 hover:border-blue-200 transition-all shadow-xs"
              >
                <div className="space-y-1.5 flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    {link.evidence_level && (
                      <Badge variant="outline" className="text-[9px] font-bold bg-blue-50 text-blue-700 border-blue-200">
                        {link.evidence_level}
                      </Badge>
                    )}
                    <span className="text-[11px] text-slate-500 truncate">
                      {link.journal || link.pub_date || `PMID: ${link.article_pmid}`}
                    </span>
                  </div>

                  <p className="text-xs font-bold text-slate-900 leading-snug line-clamp-2">
                    {link.title || `Artigo Científico PMID ${link.article_pmid}`}
                  </p>

                  {link.note && (
                    <p className="text-[11px] text-slate-600 bg-slate-50 p-2 rounded-lg italic">
                      Nota: {link.note}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0 ml-2">
                  {link.doi && (
                    <a
                      href={`https://doi.org/${link.doi}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1 text-slate-400 hover:text-blue-600 transition-colors"
                      title="Abrir DOI"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => removeLinkMutation.mutate(link.id)}
                    className="h-7 w-7 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                    title="Desvincular"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Seção 2: FisioBrain Assistant */}
      <div className="bg-white rounded-3xl p-6 border border-emerald-100 shadow-sm space-y-4">
        <h3 className="text-lg font-bold flex items-center gap-2 text-emerald-700 font-display">
          <Brain className="h-5 w-5" />
          Consulta Clínica — FisioBrain AI
        </h3>
        <p className="text-xs text-slate-500">
          Faça perguntas clínicas e obtenha sínteses com base nas diretrizes e artigos da base do FisioFlow.
        </p>

        <div className="flex flex-col gap-3 max-w-2xl">
          <Textarea
            className="resize-none text-xs rounded-xl"
            rows={3}
            placeholder="Ex: Qual a melhor conduta de fortalecimento excêntrico para tendinopatia patelar?"
            value={evidenceQuery}
            onChange={(e) => setEvidenceQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                searchFisioBrain();
              }
            }}
          />
          <Button
            className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white self-start rounded-xl text-xs font-bold"
            onClick={searchFisioBrain}
            disabled={evidenceLoading || evidenceQuery.trim().length < 3}
          >
            {evidenceLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            {evidenceLoading ? "Consultando FisioBrain..." : "Consultar Inteligência Clínica"}
          </Button>

          {evidenceResult && (
            <div className="flex flex-col gap-4 mt-2">
              {evidenceResult.answer && (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
                  <p className="text-xs text-emerald-900 leading-relaxed font-medium">
                    {evidenceResult.answer}
                  </p>
                </div>
              )}
              {evidenceResult.sources.length > 0 && (
                <div className="flex flex-col gap-2">
                  <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    Fontes Consultadas
                  </p>
                  {evidenceResult.sources.map((src) => {
                    const badge = SOURCE_BADGE_MAP[src.source] ?? {
                      label: src.source,
                      className: "bg-gray-100 text-gray-700 border-gray-200",
                    };
                    return (
                      <div
                        key={src.id}
                        className="rounded-xl border border-slate-200 p-3 bg-white flex flex-col gap-1"
                      >
                        <div className="flex items-center gap-2">
                          <Badge className={`text-[10px] border ${badge.className}`}>{badge.label}</Badge>
                          <span className="text-xs font-bold text-slate-800">{src.title}</span>
                        </div>
                        {src.excerpt && (
                          <p className="text-[11px] text-slate-600 line-clamp-2 mt-1">
                            {src.excerpt}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Drawer de Evidência para o Paciente */}
      <ClinicalEvidenceDrawer
        open={isDrawerOpen}
        onOpenChange={setIsDrawerOpen}
        targetType="patient"
        targetId={patientId}
        targetTitle={`Paciente: ${patient?.name || "Sem Nome"}`}
        initialQuery={patientCondition}
      />
    </div>
  );
};
