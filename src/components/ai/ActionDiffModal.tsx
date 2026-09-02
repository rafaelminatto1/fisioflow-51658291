import { AlertTriangle, CalendarClock, Check, Play, X } from 'lucide-react';
import type { CopilotApproval } from '@/api/v2';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

const TOOL_LABELS: Record<string, { title: string; description: string }> = {
  schedule_session: {
    title: 'Revisar agendamento proposto',
    description: 'Confirme os dados antes de autorizar a criação desta sessão na agenda.',
  },
};

const ARGUMENT_LABELS: Record<string, string> = {
  patientId: 'Paciente',
  date: 'Data e horário',
  startTime: 'Horário',
  durationMinutes: 'Duração',
  notes: 'Observações',
};

function formatDateTime(arguments_: Record<string, unknown>): string | null {
  const date = typeof arguments_.date === 'string' ? arguments_.date : null;
  if (!date) return null;

  const [year, month, day] = date.split('-');
  if (!year || !month || !day) return date;

  const formattedDate = `${day}/${month}/${year}`;
  return typeof arguments_.startTime === 'string'
    ? `${formattedDate} às ${arguments_.startTime}`
    : formattedDate;
}

function formatArgument(key: string, value: unknown, arguments_: Record<string, unknown>): string {
  if (key === 'date') return formatDateTime(arguments_) ?? String(value);
  if (key === 'durationMinutes') return `${String(value)} minutos`;
  if (typeof value === 'string') return value;
  return JSON.stringify(value);
}

function visibleArguments(arguments_: Record<string, unknown>) {
  return Object.entries(arguments_).filter(([key, value]) => {
    if (key === 'startTime' && typeof arguments_.date === 'string') return false;
    return value !== undefined && value !== null && value !== '';
  });
}

type ActionDiffModalProps = {
  open: boolean;
  approval: CopilotApproval | null;
  busy?: boolean;
  onOpenChange: (open: boolean) => void;
  onApprove: (approval: CopilotApproval) => void;
  onReject: (approval: CopilotApproval) => void;
  onExecute: (approval: CopilotApproval) => void;
};

export function ActionDiffModal({
  open,
  approval,
  busy = false,
  onOpenChange,
  onApprove,
  onReject,
  onExecute,
}: ActionDiffModalProps) {
  if (!approval) return null;

  const labels = TOOL_LABELS[approval.toolName] ?? {
    title: 'Revisar ação proposta',
    description: 'Confira o payload persistido antes de autorizar esta ação.',
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{labels.title}</DialogTitle>
          <DialogDescription>{labels.description}</DialogDescription>
        </DialogHeader>

        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100">
          <div className="flex gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              Esta ação ainda não foi executada. A aprovação autoriza somente o payload abaixo,
              protegido por hash e com uso único.
            </p>
          </div>
        </div>

        <dl className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950">
          {visibleArguments(approval.arguments).map(([key, value]) => (
            <div key={key} className="grid gap-1 px-3 py-2 sm:grid-cols-[9rem_1fr]">
              <dt className="text-xs font-bold text-slate-500 dark:text-slate-400">
                {ARGUMENT_LABELS[key] ?? key}
              </dt>
              <dd className="break-words text-sm font-semibold text-slate-900 dark:text-slate-100">
                {formatArgument(key, value, approval.arguments)}
              </dd>
            </div>
          ))}
        </dl>

        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <CalendarClock className="h-4 w-4" />
          Expira em {new Date(approval.expiresAt).toLocaleString('pt-BR')}
        </div>

        <DialogFooter className="gap-2 sm:space-x-0">
          {approval.status === 'pending' && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => onReject(approval)}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-red-300 px-4 text-sm font-bold text-red-700 hover:bg-red-50 disabled:opacity-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950"
              >
                <X className="h-4 w-4" />
                Rejeitar proposta
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => onApprove(approval)}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <Check className="h-4 w-4" />
                Aprovar proposta
              </button>
            </>
          )}
          {approval.status === 'approved' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onExecute(approval)}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              <Play className="h-4 w-4" />
              Executar ação aprovada
            </button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
