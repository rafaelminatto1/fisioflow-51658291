// ============================================================================
// DOCUMENTAÇÃO E DIRETRIZES PARA DESENVOLVEDORES E LLMs:
// Consulte o guia detalhado em: docs/clinical-tests.md antes de alterar este arquivo.
// ============================================================================

import { useState } from "react";
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  FileText,
  Image as ImageIcon,
  Search,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { ClinicalTestCatalogRecord } from "@/data/clinicalTestsCatalog";

interface ClinicalTestsGridProps {
  isLoading: boolean;
  tests: ClinicalTestCatalogRecord[];
  onSelectTest: (test: ClinicalTestCatalogRecord) => void;
  onClearFilters: () => void;
}

function getBadgeColor(category: string | null) {
  switch (category) {
    case "Esportiva":
      return "border-orange-200 bg-orange-50 text-orange-700";
    case "Pós-Operatório":
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    default:
      return "border-sky-200 bg-sky-50 text-sky-700";
  }
}

function extractPercentage(source: string | null | undefined, label: string) {
  if (!source) return null;
  const expression = new RegExp(`${label}[^0-9~]*~?([01](?:[,.]\\d+)?)`, "i");
  const match = source.match(expression);
  if (!match) return null;
  const value = Number(match[1].replace(",", "."));
  if (!Number.isFinite(value)) return null;
  return `${Math.round(value <= 1 ? value * 100 : value)}%`;
}

function ClinicalTestCard({
  test,
  index,
  onSelectTest,
}: {
  test: ClinicalTestCatalogRecord;
  index: number;
  onSelectTest: (test: ClinicalTestCatalogRecord) => void;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const imageUrl = test.image_url || test.media_urls?.[0];
  const resourceCount = test.evidence_resources?.length ?? 0;
  const sensitivity = extractPercentage(
    test.sensitivity_specificity,
    "sensibilidade",
  );
  const specificity = extractPercentage(
    test.sensitivity_specificity,
    "especificidade",
  );
  const metrics = [
    sensitivity ? { label: "Sens.", value: sensitivity } : null,
    specificity ? { label: "Espec.", value: specificity } : null,
    test.lr_positive != null
      ? { label: "LR+", value: String(test.lr_positive) }
      : null,
  ].filter(
    (metric): metric is { label: string; value: string } => metric !== null,
  );

  return (
    <button
      type="button"
      onClick={() => onSelectTest(test)}
      className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white text-left shadow-[0_2px_8px_rgba(15,23,42,0.04)] transition-[transform,box-shadow,border-color] duration-300 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-3 hover:-translate-y-1 hover:border-sky-300 hover:shadow-[0_18px_38px_rgba(15,23,42,0.09)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2"
      style={{ animationDelay: `${(index % 12) * 40}ms` }}
    >
      <div className="relative h-48 overflow-hidden border-b border-slate-100 bg-gradient-to-br from-slate-50 to-sky-50/60">
        {imageUrl && !imageFailed ? (
          <img
            src={imageUrl}
            alt={test.name}
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.035]"
            loading="lazy"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-slate-300">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white bg-white/70 shadow-sm">
              <ImageIcon className="h-6 w-6" />
            </span>
            <span className="text-[10px] font-extrabold uppercase tracking-[0.16em]">
              Ilustração
            </span>
          </div>
        )}

        <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-3">
          <span
            className={`rounded-full border px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.16em] shadow-sm backdrop-blur-sm ${getBadgeColor(test.category)}`}
          >
            {test.category || "Geral"}
          </span>
          {!test.is_builtin && (
            <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-slate-900/80 px-2 py-0.5 text-[9px] font-black uppercase tracking-[0.14em] text-white shadow-sm backdrop-blur-sm">
              Clínica
            </span>
          )}
        </div>

        {metrics.length > 0 && (
          <div className="absolute bottom-2 right-2 flex items-center gap-1.5 rounded-xl border border-white/20 bg-slate-900/70 p-1.5 shadow-lg backdrop-blur-md">
            {metrics.map((metric, i) => (
              <div key={metric.label} className={`flex flex-col items-center px-1.5 ${i > 0 ? "border-l border-white/20" : ""}`}>
                <span className="text-[7px] font-black uppercase tracking-widest text-white/70">{metric.label}</span>
                <span className="text-[10px] font-bold text-white">{metric.value}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-center justify-between gap-3 text-[10px] font-black uppercase tracking-[0.18em] text-slate-400">
          <span className="truncate">{test.target_joint || "Sem região"}</span>
          <span className="inline-flex shrink-0 items-center gap-1 text-sky-600 transition-colors group-hover:text-sky-500">
            Explorar
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
          </span>
        </div>

        <div>
          <h3 className="text-base font-black leading-tight tracking-tight text-slate-900 transition-colors group-hover:text-sky-700">
            {test.name}
          </h3>
          {test.display_subtitle && (
            <p className="mt-1 truncate text-xs font-semibold text-slate-400">
              {test.display_subtitle}
            </p>
          )}
        </div>

        {test.regularity_sessions ? (
          <div className="mt-1 inline-flex w-fit items-center gap-2 text-xs font-bold text-slate-500">
            <CalendarClock className="h-3.5 w-3.5 text-sky-600" />
            Reteste
            <span className="rounded-full bg-sky-50 px-2.5 py-1 text-[10px] font-black text-sky-700">
              a cada {test.regularity_sessions} sessões
            </span>
          </div>
        ) : null}

        <div className="mt-auto flex items-center gap-3 border-t border-slate-100 pt-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            {test.wiki_page_id ? (
              <BookOpen className="h-4 w-4" />
            ) : (
              <FileText className="h-4 w-4" />
            )}
          </span>
          <div className="min-w-0">
            <p className="truncate text-[10px] font-black uppercase tracking-[0.08em] text-slate-600">
              {test.evidence_label || "Base clínica"}
            </p>
            <p className="text-[10px] font-semibold text-slate-400">
              {resourceCount > 0
                ? `${resourceCount} materiais de apoio`
                : "Sem anexo local"}
            </p>
          </div>
        </div>
      </div>
    </button>
  );
}

export function ClinicalTestsGrid({
  isLoading,
  tests,
  onSelectTest,
  onClearFilters,
}: ClinicalTestsGridProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <div
            key={`clinical-test-skeleton-${index}`}
            className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
          >
            <Skeleton className="h-28 w-full rounded-none" />
            <div className="space-y-2 p-3">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-10 w-full rounded-xl" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (tests.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-16 text-center">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-50 text-slate-300 shadow-inner">
          <Search className="h-7 w-7" />
        </div>
        <h3 className="text-lg font-black tracking-tight text-slate-900">
          Nenhum teste encontrado
        </h3>
        <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">
          Não houve correspondência com o termo ou filtro atual. Limpe a busca
          para voltar ao acervo completo.
        </p>
        <Button
          variant="outline"
          className="mt-5 border-sky-200 text-sky-700 hover:bg-sky-50"
          onClick={onClearFilters}
        >
          Limpar filtros
        </Button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {tests.map((test, index) => (
        <ClinicalTestCard
          key={test.id}
          test={test}
          index={index}
          onSelectTest={onSelectTest}
        />
      ))}
    </div>
  );
}
