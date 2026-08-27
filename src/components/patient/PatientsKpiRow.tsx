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
  /** Quando presente, o tile vira botão e aplica o filtro correspondente. */
  onSelect?: () => void;
  active?: boolean;
  /** Texto longo do critério, exibido no title — vem do backend quando existe. */
  title?: string;
}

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
      <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.09em] text-muted-foreground">
        <Icon className="h-3.5 w-3.5" />
        <span className="truncate">{label}</span>
      </div>
      <div
        className={cn(
          'text-[22px] font-bold leading-none tabular-nums',
          tone === 'accent' && 'text-emerald-600 dark:text-emerald-400',
          tone === 'risk' && 'text-red-600 dark:text-red-400'
        )}
      >
        {value}
      </div>
      <div className="text-[11px] font-semibold text-muted-foreground">{detail}</div>
    </>
  );

  const shell =
    'flex flex-col gap-1.5 rounded-2xl border bg-card px-3.5 py-3 text-left transition-colors';

  if (!onSelect) {
    return <div className={cn(shell, 'border-border')}>{content}</div>;
  }

  return (
    <button
      type="button"
      onClick={onSelect}
      title={title}
      aria-pressed={active}
      className={cn(
        shell,
        'hover:border-primary/40',
        active ? 'border-primary bg-primary/5' : 'border-border'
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
      className="grid grid-cols-2 gap-2.5 md:grid-cols-3 xl:grid-cols-5"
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
        label="Em risco de abandono"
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
        label="Aguardando avaliação"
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
        label="Pendência financeira"
        value={String(summary.hasUnpaid)}
        detail="com saldo em aberto"
      />
    </div>
  );
}
