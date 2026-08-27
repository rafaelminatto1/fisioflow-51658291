import {
  Banknote,
  CalendarClock,
  CalendarX,
  ClipboardList,
  Layers,
  FileText,
  MessageCircle,
  UserRound,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import {
  PATIENT_FINANCIAL_STATUS_LABELS,
  PATIENT_ORIGIN_LABELS,
  PATIENT_PAYER_MODEL_LABELS,
} from '@/lib/constants/patient-directory';
import { cn } from '@/lib/utils';
import {
  usePatientPathologies,
  useSetPrimaryPathology,
} from '@/hooks/patients/usePatientPathologies';
import { usePatientTimeline, type TimelineEntry } from '@/hooks/usePatientTimeline';
import { PatientHelpers } from '@/types';
import type { PatientRow } from '@/types/workers';
import {
  activeProtocolLabel,
  avatarTone,
  formatPhone,
  getAdherence,
  getAge,
  getInitials,
  getNextSession,
} from './patientListMetrics';

function formatDate(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString('pt-BR');
}

const TIMELINE_TYPE_LABELS: Record<string, string> = {
  evolution: 'Evolução',
  soap: 'Evolução SOAP',
  assessment: 'Avaliação',
  appointment: 'Atendimento',
  note: 'Anotação clínica',
};

/**
 * Título de uma entrada da timeline. O backend nem sempre preenche `subject`
 * (uma evolução SOAP não tem assunto), então cai para o subjetivo e, em último
 * caso, para o próprio tipo — nunca para string vazia.
 */
function hasTimelineContent(entry: TimelineEntry): boolean {
  return Boolean(entry.subject?.trim() || entry.subjective?.trim() || entry.body?.trim());
}

function timelineTitle(entry: TimelineEntry): string {
  const raw = entry.subject?.trim() || entry.subjective?.trim() || entry.body?.trim();
  if (raw) return raw.length > 90 ? `${raw.slice(0, 89)}…` : raw;

  return TIMELINE_TYPE_LABELS[entry.entry_type] ?? entry.entry_type;
}

function timelineDate(entry: TimelineEntry): string | null {
  return formatDate(entry.record_date ?? entry.start_time ?? entry.created_at);
}

function Line({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2.5 border-b border-border/70 py-2 text-xs font-semibold last:border-b-0">
      <Icon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
      <span className="text-muted-foreground">{label}</span>
      <span className="ml-auto truncate font-bold tabular-nums">{value}</span>
    </div>
  );
}

export interface PatientPeekPanelProps {
  patient: PatientRow | null;
  onClose: () => void;
  onOpenProfile: (patient: PatientRow) => void;
}

export function PatientPeekPanel({ patient, onClose, onOpenProfile }: PatientPeekPanelProps) {
  const name = patient ? PatientHelpers.getName(patient) || 'Sem nome' : '';
  const age = patient ? getAge(patient) : null;
  const adherence = patient ? getAdherence(patient) : null;
  const next = patient ? getNextSession(patient) : null;
  const phone = patient ? formatPhone(patient.phone) : null;

  const protocol = patient
    ? activeProtocolLabel(patient)
    : { title: '', phase: null, hasProtocol: false };

  // A listagem devolve só nomes; para marcar a primária é preciso o id de cada
  // patologia, então o painel busca a lista real quando abre.
  const { data: pathologyList = [], isLoading: isPathologiesLoading } = usePatientPathologies(
    patient?.id
  );
  const setPrimary = useSetPrimaryPathology(patient?.id);

  const isActiveStatus = (status: string) =>
    ['ativo', 'active', 'em_tratamento', 'em tratamento'].includes(status.trim().toLowerCase());

  const activePathologies = pathologyList.filter((item) => isActiveStatus(item.status ?? ''));
  const previousPathologies = pathologyList.filter((item) => !isActiveStatus(item.status ?? ''));

  // Últimas evoluções: só busca quando há paciente selecionado (o hook fica
  // desabilitado com id indefinido), e só as entradas clínicas — comunicações e
  // tarefas têm painel próprio no prontuário.
  const { data: timeline, isLoading: isTimelineLoading } = usePatientTimeline(patient?.id);
  // Sem texto E sem data a entrada não informa nada — só ocupa uma das quatro
  // vagas e empurra uma evolução de verdade para fora da lista.
  const recentClinical = (timeline ?? [])
    .filter((entry) => entry.category === 'clinical')
    .filter((entry) => hasTimelineContent(entry) || timelineDate(entry) !== null)
    .slice(0, 4);

  const payer = patient
    ? (PATIENT_PAYER_MODEL_LABELS[patient.payerModel ?? patient.payer_model ?? ''] ??
      patient.health_insurance ??
      null)
    : null;

  return (
    <Sheet open={Boolean(patient)} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="right"
        className="flex w-[360px] max-w-full flex-col gap-0 p-0 sm:max-w-[360px]"
        data-testid="patient-peek-panel"
      >
        {patient ? (
          <>
            <SheetHeader className="space-y-0 border-b border-border p-4 text-left">
              <div className="flex items-start gap-3">
                <span
                  className={cn(
                    'flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[15px] font-bold text-white',
                    avatarTone(patient.id)
                  )}
                >
                  {getInitials(name)}
                </span>
                <div className="min-w-0 pr-6">
                  <SheetTitle className="truncate text-base font-bold tracking-tight">
                    {name}
                  </SheetTitle>
                  <div className="mt-0.5 truncate text-[11px] font-semibold tabular-nums text-muted-foreground">
                    {[
                      age !== null ? `${age} anos` : null,
                      payer,
                      formatDate(patient.created_at)
                        ? `desde ${formatDate(patient.created_at)}`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </div>
                </div>
              </div>
            </SheetHeader>

            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              <div className="grid grid-cols-3 gap-2">
                {[
                  {
                    value: String(patient.sessionsCompleted ?? patient.sessions_completed ?? 0),
                    label: 'SESSÕES',
                  },
                  { value: adherence === null ? '—' : `${adherence}%`, label: 'ADESÃO' },
                  {
                    value: String(patient.noShowCount ?? patient.no_show_count ?? 0),
                    label: 'FALTAS',
                  },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-xl border border-border bg-background px-2.5 py-2"
                  >
                    <div className="text-[17px] font-bold leading-none tabular-nums">
                      {stat.value}
                    </div>
                    <div className="mt-1.5 text-[8.5px] font-bold tracking-[0.07em] text-muted-foreground">
                      {stat.label}
                    </div>
                  </div>
                ))}
              </div>

              <div>
                <div className="mb-1.5 text-[9.5px] font-bold tracking-[0.11em] text-muted-foreground">
                  TRATAMENTO
                </div>
                <Line
                  icon={ClipboardList}
                  label="Protocolo"
                  value={protocol.hasProtocol ? protocol.title : 'Nenhum atribuído'}
                />
                {protocol.phase ? (
                  <Line icon={Layers} label="Fase" value={protocol.phase} />
                ) : null}
                <Line
                  icon={ClipboardList}
                  label="Condição"
                  value={
                    patient.primaryPathology ??
                    patient.primary_pathology ??
                    patient.mainCondition ??
                    patient.main_condition ??
                    '—'
                  }
                />
                <Line icon={UserRound} label="Status" value={patient.status || 'Inicial'} />
                <Line
                  icon={UserRound}
                  label="Fisio"
                  value={patient.professionalName ?? patient.professional_name ?? '—'}
                />
                <Line
                  icon={CalendarClock}
                  label="Próxima"
                  value={
                    next && !next.missing
                      ? [next.day, next.time].filter(Boolean).join(', ')
                      : 'Sem agendamento'
                  }
                />
                <Line
                  icon={CalendarX}
                  label="Última sessão"
                  value={
                    formatDate(patient.lastAppointmentDate ?? patient.last_appointment_date) ?? '—'
                  }
                />
              </div>

              <div>
                <div className="mb-1.5 text-[9.5px] font-bold tracking-[0.11em] text-muted-foreground">
                  FINANCEIRO & ORIGEM
                </div>
                <Line icon={Banknote} label="Pagamento" value={payer ?? '—'} />
                <Line
                  icon={Banknote}
                  label="Situação"
                  value={
                    PATIENT_FINANCIAL_STATUS_LABELS[
                      patient.financialStatus ?? patient.financial_status ?? ''
                    ] ?? '—'
                  }
                />
                <Line
                  icon={Banknote}
                  label="Saldo aberto"
                  value={
                    Number(patient.openBalance ?? patient.open_balance ?? 0) > 0
                      ? `R$ ${Number(patient.openBalance ?? patient.open_balance).toFixed(2)}`
                      : 'R$ 0,00'
                  }
                />
                <Line
                  icon={UserRound}
                  label="Origem"
                  value={PATIENT_ORIGIN_LABELS[patient.origin ?? ''] ?? patient.origin ?? '—'}
                />
              </div>

              {isPathologiesLoading || pathologyList.length > 0 ? (
                <div data-testid="peek-pathologies">
                  <div className="mb-1.5 text-[9.5px] font-bold tracking-[0.11em] text-muted-foreground">
                    PATOLOGIAS
                  </div>
                  {isPathologiesLoading ? (
                    <div className="h-6 animate-pulse rounded-lg bg-muted" />
                  ) : (
                    <div className="space-y-2">
                      {activePathologies.length > 0 ? (
                        <div>
                          <div className="mb-1 text-[9px] font-bold tracking-[0.08em] text-muted-foreground">
                            EM TRATAMENTO
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {/*
                              Clicar elege a patologia em tratamento. Só a
                              escolhida é enviada: o trigger da 0200 desmarca a
                              anterior, então não existe estado intermediário
                              com duas primárias.
                            */}
                            {activePathologies.map((item) => (
                              <button
                                key={item.id}
                                type="button"
                                disabled={setPrimary.isPending}
                                aria-pressed={item.is_primary === true}
                                title={
                                  item.is_primary
                                    ? 'Patologia em tratamento'
                                    : 'Marcar como a patologia em tratamento'
                                }
                                onClick={() => setPrimary.mutate(item.id)}
                                className={cn(
                                  'rounded-full border px-2 py-0.5 text-[10px] font-semibold transition-colors disabled:opacity-50',
                                  item.is_primary
                                    ? 'border-primary bg-primary/10 font-bold text-primary'
                                    : 'border-border bg-muted hover:border-primary/40 hover:text-primary'
                                )}
                              >
                                {item.name}
                              </button>
                            ))}
                          </div>
                          {activePathologies.length > 1 &&
                          !activePathologies.some((item) => item.is_primary) ? (
                            <p className="mt-1 text-[10px] font-semibold text-muted-foreground">
                              Nenhuma marcada como em tratamento — clique em uma.
                            </p>
                          ) : null}
                          {setPrimary.isError ? (
                            <p className="mt-1 text-[10px] font-semibold text-red-600 dark:text-red-400">
                              Nao foi possivel marcar. Tente de novo.
                            </p>
                          ) : null}
                        </div>
                      ) : null}

                      {previousPathologies.length > 0 ? (
                        <div>
                          <div className="mb-1 text-[9px] font-bold tracking-[0.08em] text-muted-foreground">
                            ANTERIORES
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {previousPathologies.map((item) => (
                              <span
                                key={item.id}
                                className="rounded-full border border-border px-2 py-0.5 text-[10px] font-semibold text-muted-foreground"
                              >
                                {item.name}
                              </span>
                            ))}
                          </div>
                        </div>
                      ) : null}
                    </div>
                  )}
                </div>
              ) : null}

              <div>
                <div className="mb-1.5 text-[9.5px] font-bold tracking-[0.11em] text-muted-foreground">
                  ÚLTIMAS EVOLUÇÕES
                </div>
                {isTimelineLoading ? (
                  <div className="space-y-2">
                    {Array.from({ length: 3 }).map((_, index) => (
                      <div key={index} className="h-8 animate-pulse rounded-lg bg-muted" />
                    ))}
                  </div>
                ) : recentClinical.length === 0 ? (
                  <p className="text-[11px] font-semibold text-muted-foreground">
                    Nenhuma evolução registrada.
                  </p>
                ) : (
                  <ul className="space-y-0">
                    {recentClinical.map((entry, index) => (
                      <li key={entry.id} className="relative flex gap-2.5 pb-3 last:pb-0">
                        {index < recentClinical.length - 1 ? (
                          <span
                            aria-hidden
                            className="absolute left-[5px] top-3.5 bottom-0 w-px bg-border"
                          />
                        ) : null}
                        <span
                          aria-hidden
                          className={cn(
                            'z-[1] mt-[3px] h-2.5 w-2.5 shrink-0 rounded-full border-2 bg-card',
                            index === 0 ? 'border-primary' : 'border-border'
                          )}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold leading-snug">
                            {timelineTitle(entry)}
                          </div>
                          <div className="mt-0.5 text-[10.5px] font-semibold tabular-nums text-muted-foreground">
                            {timelineDate(entry) ?? '—'}
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="flex gap-2 border-t border-border p-3">
              <Button
                variant="outline"
                className="flex-1 rounded-xl"
                disabled={!phone}
                onClick={() => {
                  const digits = (patient.phone ?? '').replace(/\D/g, '').replace(/^55/, '');
                  if (digits) window.open(`https://wa.me/55${digits}`, '_blank', 'noopener');
                }}
              >
                <MessageCircle className="mr-2 h-4 w-4" />
                WhatsApp
              </Button>
              <Button className="flex-1 rounded-xl" onClick={() => onOpenProfile(patient)}>
                <FileText className="mr-2 h-4 w-4" />
                Prontuário
              </Button>
            </div>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
