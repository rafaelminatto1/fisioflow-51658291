import { memo } from "react";
import { PageLayout, PageContainer } from "@/components/layout/PageLayout";

/**
 * EvolutionSkeleton
 *
 * Esqueleto de carregamento ultra-rápido e fidedigno para a tela de Evolução Clínica.
 * Elimina qualquer sensação de lentidão ou telas em branco durante a abertura
 * do prontuário ou transição de abas.
 */
export const EvolutionSkeleton = memo(function EvolutionSkeleton() {
  return (
    <PageLayout compactHeader fullWidth>
      <PageContainer maxWidth="full" noPadding className="px-3 md:px-5 pt-0">
        <div
          className="space-y-4 animate-pulse pb-8"
          role="status"
          aria-live="polite"
          aria-label="Carregando prontuário e evolução clínica"
        >
          {/* Header do Prontuário / Paciente */}
          <div className="sticky top-0 z-30 rounded-2xl border border-border bg-card p-4 shadow-xs">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3.5 min-w-0 flex-1">
                {/* Botão voltar */}
                <div className="h-9 w-9 shrink-0 rounded-xl bg-muted" />

                {/* Avatar do paciente */}
                <div className="h-12 w-12 shrink-0 rounded-full bg-muted" />

                {/* Nome e metadados clínicos */}
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="h-5 w-44 rounded-md bg-muted" />
                    <div className="h-4 w-16 rounded-full bg-emerald-500/10" />
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="h-3.5 w-24 rounded bg-muted/80" />
                    <div className="h-3.5 w-32 rounded bg-muted/60" />
                  </div>
                </div>
              </div>

              {/* Ações e status de autosave */}
              <div className="flex items-center gap-2.5 shrink-0">
                <div className="h-8 w-24 rounded-full bg-muted/70" />
                <div className="h-9 w-28 rounded-xl bg-muted" />
                <div className="h-9 w-24 rounded-xl bg-primary/20" />
              </div>
            </div>

            {/* Barra de Abas da Evolução */}
            <div className="flex items-center gap-2 mt-4 pt-3 border-t border-border/60 overflow-hidden">
              <div className="h-8 w-24 rounded-lg bg-emerald-600/20" />
              <div className="h-8 w-24 rounded-lg bg-muted/70" />
              <div className="h-8 w-24 rounded-lg bg-muted/70" />
              <div className="h-8 w-24 rounded-lg bg-muted/70" />
              <div className="h-8 w-28 rounded-lg bg-muted/50" />
            </div>
          </div>

          {/* Grid Principal da Evolução */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Coluna Esquerda: Linha do tempo / Histórico recente */}
            <div className="lg:col-span-4 space-y-3.5">
              <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-border/40">
                  <div className="h-4 w-28 rounded bg-muted" />
                  <div className="h-4 w-12 rounded bg-muted/60" />
                </div>
                {/* 3 Sessões anteriores */}
                {Array.from({ length: 3 }).map((_, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-xl border border-border/40 bg-muted/20 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <div className="h-3.5 w-20 rounded bg-muted" />
                      <div className="h-3 w-16 rounded bg-muted/60" />
                    </div>
                    <div className="space-y-1.5 pt-1">
                      <div className="h-3 w-full rounded bg-muted/70" />
                      <div className="h-3 w-4/5 rounded bg-muted/50" />
                    </div>
                  </div>
                ))}
              </div>

              {/* Card de Informações Médicas e Metas */}
              <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
                <div className="h-4 w-32 rounded bg-muted" />
                <div className="space-y-2">
                  <div className="h-3 w-full rounded bg-muted/60" />
                  <div className="h-3 w-3/4 rounded bg-muted/40" />
                </div>
              </div>
            </div>

            {/* Coluna Centro/Direita: Editor Clínico SOAP / Observação Livre */}
            <div className="lg:col-span-8 space-y-4">
              <EvolutionEditorSkeleton />
            </div>
          </div>
        </div>
      </PageContainer>
    </PageLayout>
  );
});

export const EvolutionEditorSkeleton = memo(function EvolutionEditorSkeleton() {
  return (
    <div
      className="rounded-2xl border border-border bg-card p-5 space-y-5 animate-pulse"
      role="status"
      aria-live="polite"
      aria-label="Carregando editor clínico"
    >
      {/* Toolbar do editor */}
      <div className="flex items-center justify-between pb-3 border-b border-border/50">
        <div className="flex items-center gap-1.5">
          <div className="h-8 w-8 rounded-lg bg-muted" />
          <div className="h-8 w-8 rounded-lg bg-muted" />
          <div className="h-8 w-8 rounded-lg bg-muted" />
          <div className="h-8 w-px bg-border mx-1" />
          <div className="h-8 w-24 rounded-lg bg-muted/80" />
        </div>
        <div className="h-8 w-28 rounded-lg bg-primary/15" />
      </div>

      {/* Canvas de texto da evolução */}
      <div className="space-y-3 py-2 min-h-[260px]">
        <div className="h-4 w-1/3 rounded bg-muted" />
        <div className="h-3.5 w-full rounded bg-muted/70" />
        <div className="h-3.5 w-11/12 rounded bg-muted/70" />
        <div className="h-3.5 w-4/5 rounded bg-muted/60" />
        <div className="h-3.5 w-full rounded bg-muted/70" />
        <div className="h-3.5 w-3/4 rounded bg-muted/50" />
        <div className="h-3.5 w-5/6 rounded bg-muted/60" />
      </div>

      {/* Régua da Escala de Dor (EVA 0-10) */}
      <div className="pt-4 border-t border-border/50 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="h-4 w-28 rounded bg-muted" />
          <div className="h-4 w-8 rounded bg-muted" />
        </div>
        <div className="h-3 w-full rounded-full bg-muted/60" />
      </div>

      {/* Tags de Procedimentos e Condutas */}
      <div className="pt-2 flex flex-wrap gap-2">
        <div className="h-7 w-28 rounded-lg bg-muted/80" />
        <div className="h-7 w-32 rounded-lg bg-muted/80" />
        <div className="h-7 w-24 rounded-lg bg-muted/80" />
      </div>
    </div>
  );
});
