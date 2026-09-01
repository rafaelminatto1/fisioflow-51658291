import { useMemo, useState } from 'react';
import { ArrowRight, CalendarPlus, LineChart, Search, Stethoscope, UserRound } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { PageContainer, PageHeader, PageLayout } from '@/components/layout/PageLayout';
import { PatientCombobox } from '@/components/ui/patient-combobox';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useActivePatients } from '@/hooks/patients/usePatients';
import { useNavPreload } from '@/hooks/useIntelligentPreload';
import { PatientHelpers } from '@/types';

export default function EvolucaoClinica() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { data: patients = [], isLoading } = useActivePatients();
  const [patientId, setPatientId] = useState(() => searchParams.get('patientId') ?? '');
  const [query, setQuery] = useState('');

  const { preloadRoute } = useNavPreload();

  const filteredPatients = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase('pt-BR');
    const result = normalized
      ? patients.filter((patient) =>
          [PatientHelpers.getName(patient), patient.phone, patient.cpf]
            .filter(Boolean)
            .some((value) => String(value).toLocaleLowerCase('pt-BR').includes(normalized))
        )
      : patients;
    return result.slice(0, 8);
  }, [patients, query]);

  const openEvolution = (id = patientId) => {
    if (!id) return;
    navigate(`/patients/${id}?tab=evolution`);
  };

  return (
    <PageLayout>
      <PageContainer maxWidth="7xl">
        <PageHeader
          title="Evolução clínica"
          description="Acesse a linha do tempo real do paciente ou inicie uma sessão pela agenda."
          icon={LineChart}
          actions={
            <Button
              variant="outline"
              className="rounded-xl"
              onClick={() => navigate('/agenda')}
              onMouseEnter={() => preloadRoute('/agenda')}
            >
              <CalendarPlus className="mr-2 h-4 w-4" /> Abrir agenda
            </Button>
          }
        />

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
          <Card className="rounded-2xl border-border shadow-none">
            <CardHeader className="border-b border-border pb-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="text-lg font-extrabold">
                    Pacientes em acompanhamento
                  </CardTitle>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Selecione um prontuário para consultar avaliações, sessões e medidas.
                  </p>
                </div>
                <div className="relative w-full sm:w-72">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Nome, CPF ou telefone"
                    className="h-10 rounded-xl pl-9"
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent className="divide-y divide-border p-0">
              {isLoading
                ? Array.from({ length: 6 }).map((_, index) => (
                    <div key={index} className="flex items-center gap-3 p-4">
                      <Skeleton className="h-10 w-10 rounded-full" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-4 w-48" />
                        <Skeleton className="h-3 w-32" />
                      </div>
                    </div>
                  ))
                : filteredPatients.map((patient) => {
                    const name = PatientHelpers.getName(patient);
                    const initials = name
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((part) => part[0])
                      .join('')
                      .toUpperCase();
                    const targetRoute = `/patients/${patient.id}?tab=evolution`;
                    return (
                      <button
                        key={patient.id}
                        type="button"
                        onClick={() => openEvolution(patient.id)}
                        onMouseEnter={() => preloadRoute(targetRoute)}
                        className="group flex w-full items-center gap-3 p-4 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                      >
                        <Avatar className="h-11 w-11 border border-border">
                          <AvatarImage src={patient.avatar_url || ''} alt="" />
                          <AvatarFallback className="bg-primary/10 text-xs font-extrabold text-primary">
                            {initials || 'PT'}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1">
                          <strong className="block truncate text-sm font-extrabold text-foreground">
                            {name}
                          </strong>
                          <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                            {patient.phone || 'Sem telefone'} ·{' '}
                            {patient.status || 'Em acompanhamento'}
                          </span>
                        </div>
                        <span className="flex items-center gap-1 text-xs font-bold text-primary opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                          Ver evolução <ArrowRight className="h-4 w-4" />
                        </span>
                      </button>
                    );
                  })}
              {!isLoading && filteredPatients.length === 0 && (
                <div className="p-10 text-center text-sm text-muted-foreground">
                  Nenhum paciente encontrado.
                </div>
              )}
            </CardContent>
          </Card>


          <Card className="h-fit rounded-2xl border-border shadow-none lg:sticky lg:top-20">
            <CardHeader className="border-b border-border pb-4">
              <CardTitle className="flex items-center gap-2 text-lg font-extrabold">
                <Stethoscope className="h-5 w-5 text-primary" /> Acesso rápido
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 p-5">
              <div className="rounded-2xl border border-primary/15 bg-primary/5 p-4">
                <div className="flex items-center gap-2 text-sm font-extrabold text-foreground">
                  <UserRound className="h-4 w-4 text-primary" /> Selecionar paciente
                </div>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  A linha do tempo reúne somente registros persistidos no prontuário.
                </p>
              </div>
              {isLoading ? (
                <Skeleton className="h-11 rounded-xl" />
              ) : (
                <PatientCombobox
                  patients={patients}
                  value={patientId}
                  onValueChange={setPatientId}
                  className="h-11 w-full justify-between rounded-xl"
                />
              )}
              <Button
                className="h-11 w-full rounded-xl font-extrabold"
                disabled={!patientId}
                onClick={() => openEvolution()}
              >
                Abrir linha do tempo <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </CardContent>
          </Card>
        </div>
      </PageContainer>
    </PageLayout>
  );
}
