import type { PatientRow } from '@/types/workers';

/**
 * Adesão = sessões realizadas sobre os agendamentos que já passaram.
 *
 * O denominador é o MAIOR entre `total_appointments` e `realizadas + faltas`.
 * Só "realizadas + faltas" mentia nesta base: `no_show_count` está zerado em
 * todo mundo, então quem tinha 33 de 38 sessões aparecia com 100% de adesão —
 * contradizendo o "33/38" impresso na coluna ao lado. Cancelamentos e sessões
 * simplesmente não realizadas não viram falta registrada, mas continuam sendo
 * agendamento que não aconteceu.
 */
export function getAdherence(patient: PatientRow): number | null {
  const done = Number(patient.sessionsCompleted ?? patient.sessions_completed ?? 0);
  const noShow = Number(patient.noShowCount ?? patient.no_show_count ?? 0);
  const total = Number(patient.totalAppointments ?? patient.total_appointments ?? 0);
  // Quem nunca compareceu e nunca faltou não tem adesão a medir: um agendamento
  // futuro no total não pode carimbar 0% em paciente recém-cadastrado.
  if (done === 0 && noShow === 0) return null;

  const scheduled = Math.max(total, done + noShow);
  if (scheduled <= 0) return null;
  return Math.min(100, Math.round((done / scheduled) * 100));
}

export function getAverageAdherence(patients: PatientRow[]): number | null {
  const values = patients.map(getAdherence).filter((value): value is number => value !== null);
  if (values.length === 0) return null;
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
}

export function adherenceTone(value: number | null): 'high' | 'mid' | 'low' | 'none' {
  if (value === null) return 'none';
  if (value >= 80) return 'high';
  if (value >= 60) return 'mid';
  return 'low';
}

export function getAge(patient: PatientRow): number | null {
  const raw = patient.birth_date ?? patient.date_of_birth;
  if (!raw) return null;
  const birth = new Date(raw);
  if (Number.isNaN(birth.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const monthDiff = now.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < birth.getDate())) age -= 1;
  return age >= 0 && age < 130 ? age : null;
}

export function maskCpf(cpf: string | null | undefined): string | null {
  const digits = (cpf ?? '').replace(/\D/g, '');
  if (digits.length !== 11) return null;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.***-${digits.slice(9)}`;
}

export function formatPhone(phone: string | null | undefined): string | null {
  const digits = (phone ?? '').replace(/\D/g, '').replace(/^55/, '');
  if (digits.length === 11) return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  if (digits.length === 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return phone || null;
}

export interface NextSessionLabel {
  day: string;
  time: string | null;
  missing: boolean;
}

export function getNextSession(patient: PatientRow): NextSessionLabel {
  const raw = patient.nextAppointmentDate ?? patient.next_appointment_date;
  if (!raw) return { day: 'Sem agendamento', time: null, missing: true };
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return { day: 'Sem agendamento', time: null, missing: true };

  const today = new Date();
  const isSameDay =
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate();

  const hasTime = date.getHours() !== 0 || date.getMinutes() !== 0;
  return {
    day: isSameDay
      ? 'Hoje'
      : date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }),
    time: hasTime
      ? date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
      : null,
    missing: false,
  };
}

export interface ActiveProtocolLabel {
  /** Linha principal: o protocolo em curso ou, na falta dele, a patologia. */
  title: string;
  /** Sub-linha em caixa alta. Nula quando não há fase a mostrar. */
  phase: string | null;
  /** Falso quando o título é apenas o fallback de patologia. */
  hasProtocol: boolean;
}

/**
 * O que a coluna "Protocolo ativo" mostra.
 *
 * O protocolo vence a patologia porque é o que responde "o que está sendo
 * tratado agora": um paciente com histórico de várias patologias pode estar num
 * protocolo para uma delas. Sem protocolo atribuído, cai para a patologia
 * primária — a marcada pelo fisio, não a primeira em ordem alfabética.
 */
export function activeProtocolLabel(patient: PatientRow): ActiveProtocolLabel {
  const protocol = (patient.activeProtocolName ?? patient.active_protocol_name ?? '').trim();
  const phase = (patient.activeProtocolPhase ?? patient.active_protocol_phase ?? '').trim();

  if (protocol) {
    return { title: protocol, phase: phase ? phase.toUpperCase() : null, hasProtocol: true };
  }

  const pathology = (
    patient.primaryPathology ??
    patient.primary_pathology ??
    patient.mainCondition ??
    patient.main_condition ??
    ''
  ).trim();

  return {
    title: pathology || 'Sem condição definida',
    phase: null,
    hasProtocol: false,
  };
}

export function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

const AVATAR_TONES = [
  'bg-sky-500',
  'bg-emerald-500',
  'bg-amber-500',
  'bg-violet-500',
  'bg-cyan-600',
  'bg-slate-500',
  'bg-rose-500',
  'bg-purple-600',
];

export function avatarTone(id: string): string {
  let hash = 0;
  for (let index = 0; index < id.length; index += 1) hash = (hash * 31 + id.charCodeAt(index)) >>> 0;
  return AVATAR_TONES[hash % AVATAR_TONES.length];
}
