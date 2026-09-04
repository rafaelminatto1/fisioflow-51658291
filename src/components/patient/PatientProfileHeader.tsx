import { useState } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { Patient } from '@/types';
import {
  ArrowLeft,
  Brain,
  Calendar as CalendarIcon,
  ClipboardPen,
  ClipboardList,
  Edit,
  FileText,
  Mail,
  MapPin,
  Phone,
  Sparkles,
  Stethoscope,
  Tablet,
} from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { SendIntakeModal } from '@/components/patient/SendIntakeModal';

interface PatientProfileHeaderProps {
  patient: Patient;
  patientName: string;
  initials: string;
  onBack: () => void;
  onOpenReport: () => void;
  onOpenPremiumReport?: () => void;
  onOpenProntuario?: () => void;
  onEdit: () => void;
  onEvaluate: () => void;
  onSchedule: () => void;
  onAskAI?: () => void;
  onOpenMedicalReport?: () => void;
}

function getPatientAge(birthDate: string): number {
  return Math.floor(
    (new Date().getTime() - new Date(birthDate).getTime()) / (365.25 * 24 * 60 * 60 * 1000)
  );
}

export function PatientProfileHeader({
  patient,
  patientName,
  initials,
  onBack,
  onOpenReport,
  onOpenPremiumReport,
  onOpenProntuario,
  onEdit,
  onEvaluate,
  onSchedule,
  onAskAI,
  onOpenMedicalReport,
}: PatientProfileHeaderProps) {
  const status = patient.status;
  const isActiveStatus = status === 'active' || status === 'Em Tratamento';
  const [intakeModalOpen, setIntakeModalOpen] = useState(false);

  return (
    <>
      <div className="flex items-center gap-2 text-muted-foreground mb-2">
        <Button
          variant="ghost"
          size="icon"
          onClick={onBack}
          className="-ml-2 hover:bg-muted hover:text-primary"
          aria-label="Voltar para pacientes"
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <button type="button" className="text-sm font-semibold hover:text-primary" onClick={onBack}>
          Voltar para pacientes
        </button>
      </div>

      <div className="space-y-6 rounded-2xl border border-border bg-card p-6 shadow-none">
        <div className="flex flex-col md:flex-row gap-6 items-start md:items-center justify-between relative z-10">
          <div className="flex items-center gap-5">
            <div className="relative">
              <Avatar className="h-20 w-20 border border-border shadow-none">
                <AvatarImage src={patient.photo_url} className="object-cover" />
                <AvatarFallback className="text-xl bg-blue-50 text-blue-600 font-bold">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div
                className={cn(
                  'absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full border-2 border-white',
                  isActiveStatus ? 'bg-emerald-500' : 'bg-slate-300'
                )}
              />
            </div>

            <div className="space-y-1">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">{patientName}</h1>
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant="outline"
                  className={cn(
                    'px-2 py-0 text-[10px] font-bold uppercase tracking-wider',
                    isActiveStatus
                      ? 'border-emerald-100 bg-emerald-50 text-emerald-700'
                      : 'border-slate-100 bg-slate-50 text-slate-600'
                  )}
                >
                  {status || 'Status desconhecido'}
                </Badge>
                {patient.birth_date && (
                  <span className="text-xs text-slate-500 flex items-center gap-1.5 bg-slate-50 px-2 py-0.5 rounded-md border border-slate-100">
                    <CalendarIcon className="h-3 w-3 text-blue-500" />
                    {format(new Date(patient.birth_date), 'dd/MM/yyyy')}
                    <span className="text-slate-300">|</span>
                    {getPatientAge(patient.birth_date)} anos
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 w-full md:w-auto">
            <Button
              onClick={onAskAI}
              variant="default"
              size="sm"
              className="flex-1 gap-2 bg-primary text-primary-foreground hover:bg-primary/90 md:flex-none"
            >
              <Brain className="h-4 w-4" />
              Chat IA
            </Button>
            <Button
              onClick={onOpenMedicalReport}
              variant="outline"
              size="sm"
              className="flex-1 md:flex-none gap-2 border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors shadow-sm font-bold"
            >
              <Stethoscope className="h-4 w-4 text-indigo-600" />
              Laudo Médico (IA)
            </Button>
            <Button
              onClick={onOpenPremiumReport}
              variant="default"
              size="sm"
              className="flex-1 md:flex-none gap-2 bg-primary text-white hover:bg-primary-hover transition-all shadow-premium-md font-bold"
            >
              <Sparkles className="h-4 w-4" />
              Relatório Premium (IA)
            </Button>
            <Button
              onClick={onOpenReport}
              variant="outline"
              size="sm"
              className="flex-1 md:flex-none gap-2 border-blue-100 text-blue-700 hover:bg-blue-50 hover:text-blue-800 transition-colors shadow-sm font-medium"
            >
              <FileText className="h-4 w-4" />
              Relatório
            </Button>
            {onOpenProntuario && (
              <Button
                onClick={onOpenProntuario}
                variant="outline"
                size="sm"
                className="flex-1 md:flex-none gap-2 border-emerald-100 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800 transition-colors shadow-sm font-medium"
              >
                <ClipboardList className="h-4 w-4" />
                Prontuário
              </Button>
            )}
            <Button
              onClick={() => window.open(`/totem?patientId=${patient.id}`, "_blank")}
              variant="outline"
              size="sm"
              className="flex-1 md:flex-none gap-2 border-cyan-200 text-cyan-700 hover:bg-cyan-50 shadow-sm font-medium"
              title="Abrir Ficha de Presença de 10 Sessões no Tablet da Recepção"
            >
              <Tablet className="h-4 w-4 text-cyan-600" />
              Ficha no Totem
            </Button>
            <Button
              onClick={() => setIntakeModalOpen(true)}
              variant="outline"
              size="sm"
              className="flex-1 md:flex-none gap-2 border-emerald-200 text-emerald-700 hover:bg-emerald-50 shadow-sm font-medium"
              title="Preencher ficha e mapa de dor agora no tablet ou enviar link pelo WhatsApp"
            >
              <ClipboardPen className="h-4 w-4 text-emerald-600" />
              Ficha & Triagem
            </Button>
            <Button
              onClick={onEdit}
              variant="outline"
              size="sm"
              className="flex-1 md:flex-none gap-2 border-slate-200 text-slate-600 hover:bg-slate-50 shadow-sm font-medium"
            >
              <Edit className="h-4 w-4" />
              Editar
            </Button>
            <Button
              onClick={() => {
                const url = `https://fisioflow-api.rafalegollas.workers.dev/api/calendar/feed/${patient.id}.ics`;
                navigator.clipboard.writeText(url);
                toast.success("Link de assinatura iCal copiado para a área de transferência!");
              }}
              variant="outline"
              size="sm"
              className="flex-1 md:flex-none gap-2 border-sky-200 text-sky-700 hover:bg-sky-50 shadow-sm font-medium"
              title="Copiar link do feed iCal para sincronizar na Apple/Google Agenda"
            >
              <CalendarIcon className="h-4 w-4 text-sky-600" />
              Sincronizar Agenda
            </Button>
            <Button
              onClick={onEvaluate}
              size="sm"
              className="flex-1 gap-2 bg-primary text-primary-foreground hover:bg-primary/90 md:flex-none"
            >
              <ClipboardList className="h-4 w-4" />
              Avaliar
            </Button>
            <Button
              onClick={onSchedule}
              size="sm"
              className="flex-1 gap-2 bg-primary text-primary-foreground hover:bg-primary/90 md:flex-none"
            >
              <CalendarIcon className="h-4 w-4" />
              Agendar
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 border-t border-border pt-6 md:grid-cols-3">
          <div className="flex items-center gap-3 text-sm">
            <div className="p-2 bg-blue-50 rounded-lg text-blue-600 shrink-0">
              <Phone className="h-4 w-4" />
            </div>
            <div className="overflow-hidden">
              <p className="text-slate-400 text-[10px] font-bold uppercase tracking-wider mb-0.5">
                Telefone
              </p>
              <p className="font-semibold text-slate-700 truncate">
                {patient.phone || 'Não informado'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 text-sm">
            <div className="p-2 bg-blue-50 rounded-lg text-blue-600 shrink-0">
              <Mail className="h-4 w-4" />
            </div>
            <div className="overflow-hidden">
              <p className="text-slate-400 text-[10px] font-bold uppercase tracking-wider mb-0.5">
                Email
              </p>
              <p className="font-semibold text-slate-700 truncate" title={patient.email}>
                {patient.email || 'Não informado'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 text-sm">
            <div className="p-2 bg-blue-50 rounded-lg text-blue-600 shrink-0">
              <MapPin className="h-4 w-4" />
            </div>
            <div className="overflow-hidden">
              <p className="text-slate-400 text-[10px] font-bold uppercase tracking-wider mb-0.5">
                Localização
              </p>
              <p className="font-semibold text-slate-700 truncate">
                {patient.city ? `${patient.city}/${patient.state || ''}` : 'Não informado'}
              </p>
            </div>
          </div>
        </div>
      </div>

      <SendIntakeModal
        open={intakeModalOpen}
        onOpenChange={setIntakeModalOpen}
        patientId={patient.id}
        patientName={patientName}
        patientPhone={patient.phone}
      />
    </>
  );
}
