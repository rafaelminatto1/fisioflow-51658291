import React from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  FileText,
  Folder,
  Users,
  Calendar,
  Settings,
  RefreshCw,
  Trash2,
  Eye,
  FolderDownload,
  Link,
  Mail,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { PaperSearchResult } from "@/types/wiki";

interface ScientificPaperCardProps {
  paper: PaperSearchResult;
  onView: (paperId: string) => void;
  onNotes?: (paperId: string) => void;
  onTranslate?: (paperId: string) => void;
  onFavorite?: (paperId: string) => void;
}

const STATUS_BADGES: Record<string, string> = {
  not_started: "Não iniciado",
  queued: "Em fila",
  processing: "Processando",
  indexed: "Indexado",
  failed: "Falhou",
};

function StatusBadge(status: string) {
  const label = STATUS_BADGES[status] ?? status;
  const bg = {
    not_started: "bg-gray-100 text-gray-800",
    queued: "bg-amber-100 text-amber-800",
    processing: "bg-blue-100 text-blue-800",
    indexed: "bg-green-100 text-green-800",
    failed: "bg-red-100 text-red-800",
  }[status] ?? "bg-gray-200 text-gray-600";

  return <Badge variant="outline" className={bg}>{label}</Badge>;
}

function StudyTypeBadge(studyType?: string) {
  const map: Record<string, [string, string]> = {
    randomized_controlled: ["RCT", "bg-blue-100 text-blue-800/90"],
    observational: ["Observacional", "bg-purple-100 text-purple-800/90"],
    case_series: ["Series de casos", "bg-orange-100 text-orange-800/90"],
    review: ["Revisão", "bg-yellow-100 text-yellow-800/90"],
    meta_analysis: ["Meta-análise", "bg-green-100 text-green-800/90"],
    other: ["Outro", "bg-gray-100 text-gray-600"],
  };
  const [label, bg] = map[studyType] ?? ["Outro", "bg-gray-100 text-gray-600"];
  return <Badge variant="outline" className={bg}>{label}</Badge>;
}

export function ScientificPaperCard({
  paper,
  onView,
  onNotes,
  onTranslate,
  onFavorite,
}: ScientificPaperCardProps) {
  const status = StatusBadge(paper.embedding_status);
  const studyType = StudyTypeBadge(paper.study_type);
  const authors = Array.isArray(paper.authors)
    ? paper.authors.slice(0, 3).join(", ") + (paper.authors.length > 3 ? ` +${paper.authors.length - 3} mais` : "")
    : paper.authors ?? "";

  const handleKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onView(paper.id);
    }
  };

  return (
    <Card
      role="link"
      tabIndex={0}
      aria-label={`Ver artigo: ${paper.title}`}
      className="group relative flex cursor-pointer overflow-hidden rounded-2xl border-slate-200/80 bg-card shadow-sm outline-none transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 motion-reduce:transform-none"
      onClick={() => onView(paper.id)}
      onKeyDown={handleKeyDown}
    >
      <div className="absolute top-2 right-2 flex gap-1">
        {onFavorite && (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Favoritar artigo"
            className="h-7 w-7 rounded-xl text-muted-foreground hover:bg-muted"
            onClick={(e) => e.stopPropagation()}
          >
            <Settings className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>

      <div className="absolute top-2 left-2 flex gap-2">
        {onNotes && (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Notas do artigo"
            className="h-7 w-7 rounded-xl text-muted-foreground hover:bg-muted"
            onClick={(e) => e.stopPropagation()}
          >
            <FileText className="h-3.5 w-3.5" />
          </Button>
        )}
        {onTranslate && (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Traduzir resumo"
            className="h-7 w-7 rounded-xl text-muted-foreground hover:bg-muted"
            onClick={(e) => e.stopPropagation()}
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>

      <div className="min-w-0 flex-1 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <FileText
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/8 text-lg text-primary"
            aria-hidden="true"
          />

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-primary">
                {paper.journal || "Artigo Científico"}
              </span>
            </div>

            <h3 className="mt-1 line-clamp-2 font-display text-base font-extrabold leading-snug tracking-tight text-foreground sm:text-[17px]">
              {paper.title}
            </h3>
          </div>
        </div>

        <p className="mt-2 line-clamp-3 font-body text-sm leading-relaxed text-muted-foreground">
          {paper.abstract?.substring(0, 200)?.trim() ?? "Resumo não disponível."}
        </p>

        <div className="mt-3 flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-0">
          <span className="text-[10px] font-medium text-muted-foreground">
            {authors}
          </span>
          {paper.pub_date && (
            <span className="text-[10px] text-muted-foreground ml-2">
              • {new Date(paper.pub_date).getFullYear()}
            </span>
          )}
          {paper.study_type && <StudyTypeBadge studyType={paper.study_type} />}
        </div>

        <div className="mt-4 flex flex-col sm:flex-row items-center gap-2">
          <StatusBadge status={paper.embedding_status} />
          {paper.doi && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Ver no PubMed"
              className="h-6 w-6 rounded-xl text-muted-foreground hover:bg-muted"
              onClick={() => window.open(`https://pubmed.ncbi.nlm.nih.gov/${paper.pmid}/`, "_blank")}
            >
              <Eye className="h-3 w-3" />
            </Button>
          )}
          {paper.pdf_r2_key && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Visualizar PDF"
              className="h-6 w-6 rounded-xl text-muted-foreground hover:bg-muted"
              onClick={() => onView(paper.id)}
            >
              <FolderDownload className="h-3 w-3" />
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}