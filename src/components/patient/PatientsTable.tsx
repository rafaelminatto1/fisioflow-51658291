import type React from 'react';
import { FileText, MessageCircle } from 'lucide-react';
import { PatientActions } from '@/components/patient/PatientActions';
import { Button } from '@/components/ui/button';
import { usePrefetchPatientOnHover } from '@/hooks/performance';
import { useNavPreload } from '@/hooks/useIntelligentPreload';
import { PATIENT_PAYER_MODEL_LABELS } from '@/lib/constants/patient-directory';
import { patientRoutes } from '@/lib/routing/appRoutes';
import { cn } from '@/lib/utils';
import { PatientHelpers } from '@/types';
import type { PatientRow } from '@/types/workers';
import {
  activeProtocolLabel,
  adherenceTone,
  avatarTone,
  formatPhone,
  getAdherence,
  getAge,
  getInitials,
  getNextSession,
  maskCpf,
} from './patientListMetrics';

const COLUMNS = [
  'Paciente',
  'Contato',
  'Protocolo ativo',
  'Adesão',
  'Sessões',
  'Próxima sessão',
  'Fisio responsável',
  'Status',
  '',
];

const STATUS_TONE: Record<string, string> = {
  active: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300',
  new_patient: 'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300',
  at_risk: 'border-red-200 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300',
  completed: 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300',
  inactive: 'border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400',
};

const CLASSIFICATION_SHORT: Record<string, string> = {
  active: 'ATIVO',
  new_patient: 'NOVO',
  at_risk: 'RISCO',
  completed: 'ALTA',
  inactive: 'INATIVO',
};

const ADHERENCE_BAR: Record<string, string> = {
  high: 'bg-emerald-500',
  mid: 'bg-amber-500',
  low: 'bg-red-500',
  none: 'bg-transparent',
};

const ADHERENCE_TEXT: Record<string, string> = {
  high: 'text-foreground',
  mid: 'text-amber-600 dark:text-amber-400',
  low: 'text-red-600 dark:text-red-400',
  none: 'text-muted-foreground',
};

interface PatientsTableRowProps {
  patient: PatientRow;
  selected: boolean;
  onSelect: () => void;
  onOpenProfile: () => void;
}

function PatientsTableRow({ patient, selected, onSelect, onOpenProfile }: PatientsTableRowProps) {
  const { prefetch } = usePrefetchPatientOnHover(patient.id);
  const { preloadRoute } = useNavPreload();

  const name = PatientHelpers.getName(patient) || 'Sem nome';
  const age = getAge(patient);
  const cpf = maskCpf(patient.cpf);
  const phone = formatPhone(patient.phone);
  const adherence = getAdherence(patient);
  const tone = adherenceTone(adherence);
  const next = getNextSession(patient);
  const done = Number(patient.sessionsCompleted ?? patient.sessions_completed ?? 0);
  const total = Number(patient.totalAppointments ?? patient.total_appointments ?? 0);
  const classification = patient.classification ?? null;
  const payer =
    PATIENT_PAYER_MODEL_LABELS[patient.payerModel ?? patient.payer_model ?? ''] ??
    patient.health_insurance ??
    null;
  const protocol = activeProtocolLabel(patient);

  // Os E2E existentes selecionam por `patient-card-`: a lista virou tabela, mas
  // o alvo continua sendo "uma linha por paciente".
  return (
    /*
      A linha abre o painel lateral no clique. Sem `tabIndex` e sem tratar
      Enter/Espaço, quem navega por teclado ou usa leitor de tela não alcança
      essa ação -- a informação do paciente ficava disponível só para o mouse.

      Sem `role="button"` de proposito: numa <tr> ele SOBRESCREVE o papel
      nativo `row` e a linha deixa de ser anunciada como parte da tabela.
      `tabIndex` + `onKeyDown` dao o acesso por teclado sem custar a semantica.
    */
    <tr
      tabIndex={0}
      aria-selected={selected}
      className={cn(
        'group cursor-pointer border-b border-border/70 transition-colors last:border-b-0 hover:bg-muted/50',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
        selected && 'bg-primary/[0.06]'
      )}
      onClick={onSelect}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onSelect();
        }
      }}
      onMouseEnter={() => {
        prefetch();
        preloadRoute(patientRoutes.profile(patient.id));
      }}
      data-testid={`patient-card-${patient.id}`}
      data-patient-id={patient.id}
    >
      <td
        className={cn(
          'px-3.5 py-2.5 align-middle',
          selected && 'shadow-[inset_3px_0_0_hsl(var(--primary))]'
        )}
      >
        <div className="flex items-center gap-2.5">
          <span
            className={cn(
              'flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white',
              avatarTone(patient.id)
            )}
          >
            {getInitials(name)}
          </span>
          <div className="min-w-0">
            <div className="truncate text-[13px] font-bold leading-tight tracking-tight">{name}</div>
            <div className="mt-0.5 truncate text-[10.5px] font-semibold tabular-nums text-muted-foreground">
              {[cpf, age !== null ? `${age} anos` : null].filter(Boolean).join(' · ') ||
                'Sem dados cadastrais'}
            </div>
          </div>
        </div>
      </td>

      <td className="px-3.5 py-2.5 align-middle">
        <div className="text-[11.5px] font-semibold leading-snug text-muted-foreground">
          {phone ? (
            <span className="inline-flex items-center gap-1.5 tabular-nums text-emerald-700 dark:text-emerald-400">
              <MessageCircle className="h-3 w-3" />
              {phone}
            </span>
          ) : (
            <span>Sem telefone</span>
          )}
          {payer ? <div>{payer}</div> : null}
        </div>
      </td>

      <td className="max-w-[220px] px-3.5 py-2.5 align-middle">
        <div
          className="truncate text-[12.5px] font-semibold leading-tight"
          data-testid="patient-protocol"
          title={protocol.title}
        >
          {protocol.title}
        </div>
        {/*
          A fase só sai do protocolo. Quando a linha é o fallback de patologia
          não há fase nenhuma — e aí a parceria, que antes ocupava essa segunda
          linha, continua sendo o que aparece.
        */}
        {protocol.phase ? (
          <div className="mt-0.5 truncate text-[9.5px] font-bold uppercase tracking-[0.06em] text-muted-foreground">
            {protocol.phase}
          </div>
        ) : patient.partnerCompanyName || patient.partner_company_name ? (
          <div className="mt-0.5 truncate text-[9.5px] font-bold uppercase tracking-[0.06em] text-muted-foreground">
            {patient.partnerCompanyName ?? patient.partner_company_name}
          </div>
        ) : null}
      </td>

      <td className="px-3.5 py-2.5 align-middle">
        <div className="flex min-w-[112px] items-center gap-2.5">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
            <div
              className={cn('h-full rounded-full', ADHERENCE_BAR[tone])}
              style={{ width: `${adherence ?? 0}%` }}
            />
          </div>
          <span
            data-testid="patient-adherence"
            className={cn(
              'w-8 text-right text-[11.5px] font-bold tabular-nums',
              ADHERENCE_TEXT[tone]
            )}
          >
            {adherence === null ? '—' : `${adherence}%`}
          </span>
        </div>
      </td>

      <td className="whitespace-nowrap px-3.5 py-2.5 align-middle text-[12.5px] font-bold tabular-nums">
        {done}
        <span className="font-semibold text-muted-foreground">/{total || '—'}</span>
      </td>

      <td className="whitespace-nowrap px-3.5 py-2.5 align-middle">
        {next.missing ? (
          <span className="text-[11.5px] font-bold text-red-600 dark:text-red-400">
            Sem agendamento
          </span>
        ) : (
          <div className="text-[12px] font-semibold tabular-nums leading-tight">
            <div className="font-bold">{next.day}</div>
            {next.time ? <div className="text-[10.5px] text-muted-foreground">{next.time}</div> : null}
          </div>
        )}
      </td>

      <td className="px-3.5 py-2.5 align-middle text-[11.5px] font-semibold text-muted-foreground">
        {patient.professionalName ?? patient.professional_name ?? '—'}
      </td>

      <td className="px-3.5 py-2.5 align-middle">
        <span
          className={cn(
            'inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold tracking-wide',
            classification
              ? STATUS_TONE[classification]
              : 'border-border bg-muted text-muted-foreground'
          )}
        >
          {(classification && CLASSIFICATION_SHORT[classification]) ??
            (patient.status || 'INICIAL').toUpperCase()}
        </span>
      </td>

      <td className="px-3.5 py-2.5 align-middle">
        <div className="flex items-center justify-end gap-1 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100 data-[selected=true]:opacity-100"
          data-selected={selected}
        >
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 rounded-xl"
            title="Abrir prontuário"
            onClick={(event) => {
              event.stopPropagation();
              onOpenProfile();
            }}
          >
            <FileText className="h-4 w-4" />
          </Button>
          <PatientActions patient={patient} variant="speed-dial" />
        </div>
      </td>
    </tr>
  );
}

export interface PatientsTableProps {
  patients: PatientRow[];
  selectedId: string | null;
  onSelect: (patient: PatientRow) => void;
  onOpenProfile: (patient: PatientRow) => void;
  /** Barra de rodapé (contagem + paginação) ancorada na mesma moldura da tabela. */
  footer?: React.ReactNode;
}

export function PatientsTable({
  patients,
  selectedId,
  onSelect,
  onOpenProfile,
  footer,
}: PatientsTableProps) {
  return (
    <div className="rounded-2xl border border-border bg-card">
      <div className="overflow-x-auto">
      <table className="w-full border-collapse" data-testid="patients-table">
        <thead>
          <tr>
            {COLUMNS.map((column, index) => (
              <th
                key={column || `col-${index}`}
                scope="col"
                className="whitespace-nowrap border-b border-border bg-card px-3.5 py-3 text-left text-[9.5px] font-bold uppercase tracking-[0.09em] text-muted-foreground"
              >
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {patients.map((patient) => (
            <PatientsTableRow
              key={patient.id}
              patient={patient}
              selected={patient.id === selectedId}
              onSelect={() => onSelect(patient)}
              onOpenProfile={() => onOpenProfile(patient)}
            />
          ))}
        </tbody>
      </table>
      </div>
      {footer ? <div className="border-t border-border">{footer}</div> : null}
    </div>
  );
}
