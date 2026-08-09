import { useMemo, useState } from 'react';
import { CalendarClock, ClipboardCheck, Loader2, Play, Search, UserRound } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { PageContainer, PageHeader, PageLayout } from '@/components/layout/PageLayout';
import { PatientCombobox } from '@/components/ui/patient-combobox';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { useEvaluationForms, useCreatePatientEvaluationResponse } from '@/hooks/useEvaluationForms';
import { useActivePatients } from '@/hooks/patients/usePatients';
import { cn } from '@/lib/utils';

type Timing = 'now' | 'scheduled';

export default function AvaliacaoInicial() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { data: patients = [], isLoading: isLoadingPatients } = useActivePatients();
  const { data: forms = [], isLoading: isLoadingForms } = useEvaluationForms();
  const createResponse = useCreatePatientEvaluationResponse();

  const [patientId, setPatientId] = useState(() => searchParams.get('patientId') ?? '');
  const [formId, setFormId] = useState(() => searchParams.get('formId') ?? '');
  const [query, setQuery] = useState('');
  const [timing, setTiming] = useState<Timing>('now');
  const [scheduledFor, setScheduledFor] = useState('');

  const visibleForms = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase('pt-BR');
    if (!normalized) return forms;
    return forms.filter((form) =>
      [form.nome, form.descricao, form.tipo].some((value) =>
        String(value ?? '')
          .toLocaleLowerCase('pt-BR')
          .includes(normalized)
      )
    );
  }, [forms, query]);

  const startEvaluation = async () => {
    if (!patientId || !formId) {
      toast.error('Selecione um paciente e um modelo de avaliação.');
      return;
    }

    const scheduledDate = timing === 'scheduled' ? new Date(scheduledFor) : null;
    if (timing === 'scheduled' && (!scheduledFor || Number.isNaN(scheduledDate?.getTime()))) {
      toast.error('Informe uma data válida para agendar a avaliação.');
      return;
    }
    if (scheduledDate && scheduledDate.getTime() < Date.now() - 60_000) {
      toast.error('A avaliação não pode ser agendada no passado.');
      return;
    }

    try {
      const now = new Date().toISOString();
      const response = await createResponse.mutateAsync({
        formId,
        patient_id: patientId,
        responses: {},
        status: timing === 'now' ? 'in_progress' : 'scheduled',
        started_at: timing === 'now' ? now : null,
        scheduled_for: scheduledDate?.toISOString() ?? null,
      });

      if (timing === 'scheduled') {
        toast.success('Avaliação agendada no perfil do paciente.');
        navigate(`/patients/${patientId}?tab=clinical`);
        return;
      }

      navigate(`/patients/${patientId}/evaluations/new/${formId}?evaluationId=${response.id}`);
    } catch {
      toast.error('Não foi possível iniciar a avaliação.');
    }
  };

  return (
    <PageLayout>
      <PageContainer maxWidth="7xl">
        <PageHeader
          title="Avaliação inicial"
          description="Escolha o paciente e o modelo clínico. O rascunho será vinculado ao prontuário real."
          icon={ClipboardCheck}
          breadcrumb={[{ label: 'Pacientes', href: '/patients' }, { label: 'Avaliação inicial' }]}
        />

        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
          <Card className="rounded-2xl border-border shadow-none">
            <CardHeader className="border-b border-border pb-4">
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div>
                  <CardTitle className="text-lg font-extrabold">Modelo de avaliação</CardTitle>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {forms.length} modelos ativos disponíveis para a clínica.
                  </p>
                </div>
                <div className="relative w-full md:w-72">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Buscar modelo..."
                    className="h-10 rounded-xl pl-9"
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
              {isLoadingForms
                ? Array.from({ length: 6 }).map((_, index) => (
                    <Skeleton key={index} className="h-32 rounded-2xl" />
                  ))
                : visibleForms.map((form) => {
                    const selected = form.id === formId;
                    return (
                      <button
                        key={form.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setFormId(form.id)}
                        className={cn(
                          'rounded-2xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          selected
                            ? 'border-primary bg-primary/5 ring-1 ring-primary/20'
                            : 'border-border bg-card hover:border-primary/30 hover:bg-muted/40'
                        )}
                      >
                        <span className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-primary">
                          {form.tipo || 'Geral'}
                        </span>
                        <strong className="mt-2 block text-sm font-extrabold text-foreground">
                          {form.nome}
                        </strong>
                        <span className="mt-2 line-clamp-2 block text-xs leading-5 text-muted-foreground">
                          {form.descricao || 'Modelo estruturado para registro clínico.'}
                        </span>
                      </button>
                    );
                  })}
              {!isLoadingForms && visibleForms.length === 0 && (
                <div className="col-span-full rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                  Nenhum modelo corresponde à busca.
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="h-fit rounded-2xl border-border shadow-none xl:sticky xl:top-20">
            <CardHeader className="border-b border-border pb-4">
              <CardTitle className="flex items-center gap-2 text-lg font-extrabold">
                <UserRound className="h-5 w-5 text-primary" /> Preparar avaliação
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5 p-5">
              <div className="space-y-2">
                <Label>Paciente</Label>
                {isLoadingPatients ? (
                  <Skeleton className="h-11 rounded-xl" />
                ) : (
                  <PatientCombobox
                    patients={patients}
                    value={patientId}
                    onValueChange={setPatientId}
                    className="h-11 w-full justify-between rounded-xl"
                  />
                )}
              </div>

              <div className="space-y-2">
                <Label>Quando realizar</Label>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant={timing === 'now' ? 'default' : 'outline'}
                    onClick={() => setTiming('now')}
                    className="rounded-xl"
                  >
                    <Play className="mr-2 h-4 w-4" /> Agora
                  </Button>
                  <Button
                    type="button"
                    variant={timing === 'scheduled' ? 'default' : 'outline'}
                    onClick={() => setTiming('scheduled')}
                    className="rounded-xl"
                  >
                    <CalendarClock className="mr-2 h-4 w-4" /> Agendar
                  </Button>
                </div>
              </div>

              {timing === 'scheduled' && (
                <div className="space-y-2">
                  <Label htmlFor="evaluation-scheduled-for">Data e hora</Label>
                  <Input
                    id="evaluation-scheduled-for"
                    type="datetime-local"
                    value={scheduledFor}
                    onChange={(event) => setScheduledFor(event.target.value)}
                    className="h-11 rounded-xl"
                  />
                </div>
              )}

              <Button
                onClick={startEvaluation}
                disabled={!patientId || !formId || createResponse.isPending}
                className="h-11 w-full rounded-xl font-extrabold"
              >
                {createResponse.isPending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : timing === 'now' ? (
                  <Play className="mr-2 h-4 w-4" />
                ) : (
                  <CalendarClock className="mr-2 h-4 w-4" />
                )}
                {timing === 'now' ? 'Iniciar avaliação' : 'Agendar avaliação'}
              </Button>
            </CardContent>
          </Card>
        </div>
      </PageContainer>
    </PageLayout>
  );
}
