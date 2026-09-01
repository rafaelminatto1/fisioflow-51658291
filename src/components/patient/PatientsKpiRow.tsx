import { ClipboardPlus, TrendingUp, UserX, Users, Wallet } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { PatientsListSummary } from '@/api/v2/patients';
import { cn } from '@/lib/utils';

interface KpiProps {
  icon: LucideIcon;
  label: string;
  value: string;
  detail: string;
  tone?: 'default' | 'accent' | 'risk';
  /** Quando presente, a célula vira botão e aplica o filtro correspondente. */
  onSelect?: () => void;
  active?: boolean;
  /** Texto longo do critério, exibido no title — vem do backend quando existe. */
  title?: string;
}

/**
 * Uma célula da faixa de indicadores.
 *
 * O formato é faixa, e não cartão: em cartões separados os cinco indicadores
 * ocupavam 225px e quebravam em três linhas nas larguras que a clínica usa,
 * empurrando a tabela — que é o conteúdo principal da página — para fora da
 * primeira dobra. Aqui cada indicador é uma coluna estreita de uma única
 * superfície, com o número acima e o rótulo abaixo.
 *
 * O detalhe ("32% da base") vira `title` em vez de terceira linha: é contexto
 * de apoio, não algo que precise ser lido de relance a cada abertura.
 */
function Kpi({
  icon: Icon,
  label,
  value,
  detail,
  tone = 'default',
  onSelect,
  active = false,
  title,
}: KpiProps) {
  const content = (
    <>
      <div
        className={cn(
          'text-[17px] font-bold leading-none tabular-nums',
          tone === 'accent' && 'text-emerald-600 dark:text-emerald-400',
          tone === 'risk' && 'text-red-600 dark:text-red-400'
        )}
      >
        {value}
      </div>
      <div className="mt-1 flex items-center gap-1 text-[9.5px] font-bold uppercase tracking-[0.06em] text-muted-foreground">
        <Icon className="h-3 w-3 shrink-0" />
        <span className="truncate">{label}</span>
      </div>
    </>
  );

  const shell =
    'flex min-w-0 flex-col justify-center px-3 py-2 text-left transition-colors first:rounded-l-xl last:rounded-r-xl';

  if (!onSelect) {
    return (
      <div className={shell} title={detail}>
        {content}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onSelect}
      title={title ?? detail}
      aria-pressed={active}
      className={cn(
        shell,
        'hover:bg-muted/60',
        active && 'bg-primary/10 shadow-[inset_2px_0_0_hsl(var(--primary))]'
      )}
    >
      {content}
    </button>
  );
}

export interface PatientsKpiRowProps {
  summary: PatientsListSummary;
  averageAdherence: number | null;
  adherenceSampleSize: number;
  /** Contagem e critério de "em reabilitação, sem avaliação", vindos do backend. */
  awaitingEvaluation?: { count: number; criterio: string } | null;
  activeClassification?: string;
  activePending?: string | null;
  onSelectClassification?: (value: string) => void;
  onSelectPending?: (key: string | null) => void;
}

export function PatientsKpiRow({
  summary,
  averageAdherence,
  adherenceSampleSize,
  awaitingEvaluation,
  activeClassification,
  activePending,
  onSelectClassification,
  onSelectPending,
}: PatientsKpiRowProps) {
  const activeShare = summary.total > 0 ? Math.round((summary.active / summary.total) * 100) : 0;
  const isAwaitingActive = activePending === 'semAvaliacaoEmReabilitacao';

  return (
    <div
      className="grid grid-cols-2 divide-x divide-y divide-border overflow-hidden rounded-xl border border-border bg-card sm:grid-cols-3 sm:divide-y-0 xl:grid-cols-5"
      data-testid="patients-kpis"
    >
      <Kpi
        icon={Users}
        label="Ativos"
        value={String(summary.active)}
        detail={`${activeShare}% da base`}
        active={activeClassification === 'active'}
        onSelect={onSelectClassification ? () => onSelectClassification('active') : undefined}
      />
      <Kpi
        icon={TrendingUp}
        label="Adesão média"
        tone="accent"
        value={averageAdherence === null ? '—' : `${averageAdherence}%`}
        detail={
          adherenceSampleSize > 0
            ? `${adherenceSampleSize} pacientes com histórico`
            : 'sem histórico de sessões'
        }
      />
      <Kpi
        icon={UserX}
        label="Em risco"
        tone="risk"
        value={String(summary.atRisk)}
        detail={`${summary.noShowRisk} com risco de falta`}
        active={activeClassification === 'at_risk'}
        onSelect={onSelectClassification ? () => onSelectClassification('at_risk') : undefined}
      />
      {/*
        O design pedia "aguardando avaliação". A contagem já existia no backend
        como a pendência `semAvaliacaoEmReabilitacao` — o tile só a expõe, e
        clicar aplica exatamente esse filtro na lista abaixo.
      */}
      <Kpi
        icon={ClipboardPlus}
        label="Aguardando aval."
        value={awaitingEvaluation ? String(awaitingEvaluation.count) : '—'}
        detail="em reabilitação, sem avaliação"
        title={awaitingEvaluation?.criterio}
        active={isAwaitingActive}
        onSelect={
          onSelectPending && awaitingEvaluation
            ? () => onSelectPending(isAwaitingActive ? null : 'semAvaliacaoEmReabilitacao')
            : undefined
        }
      />
      <Kpi
        icon={Wallet}
        label="Pendência fin."
        value={String(summary.hasUnpaid)}
        detail="com saldo em aberto"
      />
    </div>
  );
}
