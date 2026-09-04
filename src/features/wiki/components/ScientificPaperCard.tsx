import React from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Users,
  ExternalLink,
  BookOpen,
  FolderDown,
  Pencil,
  CheckCircle2,
  Clock,
  AlertCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";

export interface ScientificPaperItem {
  id: string;
  title: string;
  abstract?: string | null;
  authors?: string[] | null;
  journal?: string | null;
  pub_date?: string | null;
  study_type?: string | null;
  pmid?: string | null;
  doi?: string | null;
  pdf_r2_key?: string | null;
  embedding_status?: string;
  url?: string | null;
}

interface ScientificPaperCardProps {
  paper: ScientificPaperItem;
  onView: (paperId: string) => void;
  onNotes?: (paperId: string) => void;
  onTranslate?: (paperId: string) => void;
  onFavorite?: (paperId: string) => void;
  onEdit?: (paper: ScientificPaperItem) => void;
}

const STATUS_CONFIG: Record<string, { label: string; className: string; icon?: React.ReactNode }> = {
  not_started: { label: "Não iniciado", className: "bg-slate-100 text-slate-600 border-slate-200" },
  queued: { label: "Na fila", className: "bg-amber-50 text-amber-700 border-amber-200" },
  processing: { label: "Processando", className: "bg-blue-50 text-blue-700 border-blue-200", icon: <Clock className="h-2.5 w-2.5" /> },
  indexed: { label: "Indexado", className: "bg-emerald-50 text-emerald-700 border-emerald-200", icon: <CheckCircle2 className="h-2.5 w-2.5" /> },
  failed: { label: "Erro IA", className: "bg-red-50 text-red-700 border-red-200", icon: <AlertCircle className="h-2.5 w-2.5" /> },
};

function StatusBadge({ status }: { status?: string }) {
  const config = (status && STATUS_CONFIG[status]) || STATUS_CONFIG.not_started;
  return (
    <span className={cn("inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold border", config.className)}>
      {config.icon}
      {config.label}
    </span>
  );
}

const STUDY_TYPE_CONFIG: Record<string, { label: string; className: string }> = {
  randomized_controlled: { label: "RCT", className: "bg-blue-50 text-blue-800 border-blue-200" },
  systematic_review: { label: "Revisão Sistemática", className: "bg-indigo-50 text-indigo-800 border-indigo-200" },
  meta_analysis: { label: "Meta-análise", className: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  observational: { label: "Observacional", className: "bg-cyan-50 text-cyan-800 border-cyan-200" },
  case_series: { label: "Série de Casos", className: "bg-amber-50 text-amber-800 border-amber-200" },
  review: { label: "Revisão", className: "bg-slate-100 text-slate-700 border-slate-200" },
  other: { label: "Artigo", className: "bg-slate-100 text-slate-700 border-slate-200" },
};

function StudyTypeBadge({ studyType }: { studyType?: string }) {
  const config = (studyType && STUDY_TYPE_CONFIG[studyType]) || STUDY_TYPE_CONFIG.other;
  return (
    <span className={cn("inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold tracking-tight border", config.className)}>
      {config.label}
    </span>
  );
}

export function ScientificPaperCard({
  paper,
  onView,
  onEdit,
}: ScientificPaperCardProps) {
  const formattedAuthors = React.useMemo(() => {
    if (!paper.authors) return null;
    if (Array.isArray(paper.authors)) {
      if (paper.authors.length === 0) return null;
      if (paper.authors.length <= 2) return paper.authors.join(", ");
      return `${paper.authors[0]} et al. (${paper.authors.length} autores)`;
    }
    return String(paper.authors);
  }, [paper.authors]);

  const year = React.useMemo(() => {
    if (!paper.pub_date) return null;
    const match = paper.pub_date.match(/\b(19\d{2}|20\d{2})\b/);
    return match ? match[0] : null;
  }, [paper.pub_date]);

  const targetSiteUrl = paper.url || (paper.doi ? `https://doi.org/${paper.doi}` : paper.pmid ? `https://pubmed.ncbi.nlm.nih.gov/${paper.pmid}/` : null);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onView(paper.id);
    }
  };

  return (
    <Card
      role="button"
      tabIndex={0}
      aria-label={`Ver artigo: ${paper.title}`}
      className="group flex flex-col justify-between cursor-pointer rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-400 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 select-none"
      onClick={() => onView(paper.id)}
      onKeyDown={handleKeyDown}
    >
      {/* Topo: Categoria/Revista e Badges */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-blue-700 truncate max-w-[170px]" title={paper.journal || "Artigo Científico"}>
              {paper.journal || "Artigo Científico"}
            </span>
            {year && (
              <span className="text-[10px] font-semibold text-slate-400 shrink-0">
                • {year}
              </span>
            )}
          </div>
          <div className="shrink-0 flex items-center gap-1">
            <StudyTypeBadge studyType={paper.study_type || undefined} />
          </div>
        </div>

        {/* Título */}
        <h3 className="text-[15px] font-bold leading-snug tracking-tight text-slate-900 group-hover:text-blue-700 transition-colors line-clamp-2" title={paper.title}>
          {paper.title}
        </h3>

        {/* Autores */}
        {formattedAuthors && (
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Users className="h-3 w-3 shrink-0 text-slate-400" />
            <span className="truncate font-medium">{formattedAuthors}</span>
          </div>
        )}

        {/* Resumo truncado */}
        <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
          {paper.abstract?.trim() || "Resumo textual ainda não cadastrado para esta publicação."}
        </p>
      </div>

      {/* Rodapé: Badges de status e ações rápidas */}
      <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          {paper.pdf_r2_key ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
              <FolderDown className="h-2.5 w-2.5 text-emerald-600" />
              PDF Original
            </span>
          ) : (
            <StatusBadge status={paper.embedding_status} />
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
          {targetSiteUrl && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label="Abrir publicação oficial"
              className="h-8 px-2 text-xs font-semibold text-slate-600 hover:text-blue-700 hover:bg-blue-50 rounded-lg gap-1"
              onClick={() => window.open(targetSiteUrl, "_blank", "noopener,noreferrer")}
              title="Acessar site oficial da revista ou PubMed"
            >
              <ExternalLink className="h-3 w-3 text-blue-600" />
              <span className="hidden sm:inline">Site</span> ↗
            </Button>
          )}

          {onEdit && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label="Editar metadados do artigo"
              className="h-8 px-2 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg gap-1"
              onClick={() => onEdit(paper)}
              title="Editar dados e PDF"
            >
              <Pencil className="h-3 w-3 text-slate-500" />
              <span className="hidden sm:inline">Editar</span>
            </Button>
          )}

          <Button
            type="button"
            variant="default"
            size="sm"
            aria-label="Ler artigo em modo estudo"
            className="h-8 px-3 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-lg shadow-2xs gap-1.5"
            onClick={() => onView(paper.id)}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Ler</span>
          </Button>
        </div>
      </div>
    </Card>
  );
}