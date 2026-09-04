import '@/styles/bundles/evolution.css';
import {
  AlertTriangle,
  BarChart3,
  Cake,
  Download,
  Filter,
  Handshake,
  LayoutDashboard,
  Plus,
  Tablet,
  Users,
} from 'lucide-react';
import { SendIntakeModal } from '@/components/patient/SendIntakeModal';
import { PartnershipsTab } from '@/components/patient/PartnershipsTab';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LazyComponent } from '@/components/common/LazyComponent';
import { IncompleteRegistrationAlert } from '@/components/dashboard/IncompleteRegistrationAlert';
import { PageLayout } from '@/components/layout/PageLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import { PageContainer } from '@/components/layout/PageContainer';
import {
  countActiveFilters,
  PatientAdvancedFilters,
  PatientAnalytics,
  PatientCreateModal,
  PatientsPageHeader,
  type HeaderFilterChip,
} from '@/components/patient';
import { PatientBirthdaysBanner } from '@/components/patient/PatientBirthdaysBanner';
import { PatientPeekPanel } from '@/components/patient/PatientPeekPanel';
import { PatientsKpiRow } from '@/components/patient/PatientsKpiRow';
import { PatientsTable } from '@/components/patient/PatientsTable';
import { PatientsTableFooter } from '@/components/patient/PatientsTableFooter';
import { getAdherence, getAverageAdherence } from '@/components/patient/patientListMetrics';
import { EmptyState } from '@/components/ui';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { usePatientsPageData } from '@/hooks/usePatientsPage';
import { usePatientPendingFilters } from '@/hooks/patients/usePatientPendingFilters';
import {
  PATIENT_CARE_PROFILE_LABELS,
  PATIENT_DIRECTORY_CLASSIFICATIONS,
  PATIENT_CLASSIFICATION_LABELS,
  PATIENT_FINANCIAL_STATUS_LABELS,
  PATIENT_ORIGIN_LABELS,
  PATIENT_PATHOLOGY_STATUS_LABELS,
  PATIENT_PAYER_MODEL_LABELS,
  PATIENT_THERAPY_FOCUS_LABELS,
} from '@/lib/constants/patient-directory';
import { patientRoutes } from '@/lib/routing/appRoutes';
import { cn } from '@/lib/utils';
import { AniversariantesContent } from './relatorios/AniversariantesPage';
import { usePatientsExport } from './patients/usePatientsExport';
import { usePatientsUrlState } from './patients/usePatientsUrlState';
import { ClinicPendingPanel } from "@/components/analytics/ClinicPendingPanel";

const Patients = () => {
  const navigate = useNavigate();
  const {
    filters,
    filtersState,
    searchTerm,
    setSearchTerm,
    updateSearchParams,
    handleClearAllFilters,
    isNewPatientModalOpen,
    showAnalytics,
    activeTab,
    pageParam,
  } = usePatientsUrlState();

  const { data, isLoading } = usePatientsPageData(filters);
  const { patients, totalCount, summary, facets } = data;
  const [peekPatientId, setPeekPatientId] = useState<string | null>(null);
  const peekPatient = patients.find((patient) => patient.id === peekPatientId) ?? null;
  const [isIntakeModalOpen, setIsIntakeModalOpen] = useState(false);

  const averageAdherence = useMemo(() => getAverageAdherence(patients), [patients]);
  const adherenceSampleSize = useMemo(
    () => patients.filter((patient) => getAdherence(patient) !== null).length,
    [patients]
  );

  const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const openProfile = (patient: (typeof patients)[number]) => {
    if (patient.id && UUID_REGEX.test(patient.id)) navigate(patientRoutes.profile(patient.id));
  };
  const { exportPatients } = usePatientsExport();
  // Só para rotular o chip e a linha de ajuda. O número exibido continua vindo
  // do total da listagem — os dois saem do mesmo predicado no backend.
  const { data: pendingCounts } = usePatientPendingFilters();
  const activePending =
    pendingCounts?.data.find((item) => item.key === filtersState.pending) ?? null;

  // Linha de contexto do cabeçalho: os três números que a recepção olha antes
  // de qualquer filtro. Vêm do mesmo `summary` dos KPIs, sem recontagem local.
  const headerSummaryLine = [
    `${summary.total} cadastrados`,
    `${summary.active} ativos`,
    `${summary.newPatients} novos`,
  ].join(' · ');

  // "Sem retorno agendado" é uma pendência do backend (`ativoSemProximaSessao`),
  // não um cálculo daqui — clicar no aviso aplica exatamente esse filtro.
  const withoutNextSession =
    pendingCounts?.data.find((item) => item.key === 'ativoSemProximaSessao') ?? null;

  // KPI "aguardando avaliação": mesma origem das outras pendências, para o
  // número do tile e o da listagem filtrada nunca divergirem.
  const awaitingEvaluation =
    pendingCounts?.data.find((item) => item.key === 'semAvaliacaoEmReabilitacao') ?? null;
  const isWithoutNextSessionActive = filtersState.pending === 'ativoSemProximaSessao';

  const pagination = useMemo(
    () => ({
      currentPage: pageParam,
      totalPages: Math.max(1, Math.ceil(totalCount / 20)),
      pageSize: 20,
    }),
    [pageParam, totalCount]
  );

  const activeAdvancedFiltersCount = countActiveFilters({
    hasSurgery: filtersState.hasSurgery,
    pathologyStatus: filtersState.pathologyStatus,
    pathologies: filtersState.pathologies,
    careProfiles: filtersState.careProfiles,
    sports: filtersState.sports,
    therapyFocuses: filtersState.therapyFocuses,
    paymentModel: filtersState.paymentModel,
    financialStatus: filtersState.financialStatus,
    origin: filtersState.origin,
    partnerCompany: filtersState.partnerCompany,
  });

  const headerStats = {
    noShowRisk: summary.noShowRisk,
    hasUnpaid: summary.hasUnpaid,
  };

  const hasActiveFilters =
    filtersState.status !== 'all' ||
    filtersState.condition !== 'all' ||
    filtersState.classification !== 'all' ||
    filtersState.pathologyStatus !== 'all' ||
    filtersState.paymentModel !== 'all' ||
    filtersState.financialStatus !== 'all' ||
    filtersState.origin !== 'all' ||
    filtersState.partnerCompany !== 'all' ||
    filtersState.pending !== null ||
    Boolean(filtersState.search) ||
    Boolean(filtersState.hasSurgery) ||
    filtersState.pathologies.length > 0 ||
    filtersState.careProfiles.length > 0 ||
    filtersState.sports.length > 0 ||
    filtersState.therapyFocuses.length > 0;

  const activeFilterChips = useMemo<HeaderFilterChip[]>(() => {
    const chips: HeaderFilterChip[] = [];
    const addChip = (key: string, label: string, update: Record<string, any>) => {
      chips.push({
        key,
        label,
        onRemove: () => updateSearchParams(update),
      });
    };

    if (filtersState.classification !== 'all') {
      addChip(
        'classification',
        PATIENT_CLASSIFICATION_LABELS[
          filtersState.classification as keyof typeof PATIENT_CLASSIFICATION_LABELS
        ] ?? filtersState.classification,
        { classification: 'all' }
      );
    }

    if (activePending)
      addChip('pending', `Pendência: ${activePending.label}`, { pending: undefined });

    if (filtersState.search) addChip('search', `Busca: ${filtersState.search}`, { q: undefined });
    if (filtersState.status !== 'all')
      addChip('status', `Status: ${filtersState.status}`, { status: 'all' });
    if (filtersState.condition !== 'all')
      addChip('condition', `Patologia: ${filtersState.condition}`, {
        condition: 'all',
      });
    if (filtersState.pathologyStatus !== 'all')
      addChip(
        'pathologyStatus',
        `Status clínico: ${
          PATIENT_PATHOLOGY_STATUS_LABELS[
            filtersState.pathologyStatus as keyof typeof PATIENT_PATHOLOGY_STATUS_LABELS
          ] ?? filtersState.pathologyStatus
        }`,
        { pathologyStatus: 'all' }
      );
    if (filtersState.paymentModel !== 'all')
      addChip(
        'paymentModel',
        `Pagamento: ${
          PATIENT_PAYER_MODEL_LABELS[filtersState.paymentModel] ?? filtersState.paymentModel
        }`,
        { paymentModel: 'all' }
      );
    if (filtersState.financialStatus !== 'all')
      addChip(
        'financialStatus',
        `Financeiro: ${
          PATIENT_FINANCIAL_STATUS_LABELS[filtersState.financialStatus] ??
          filtersState.financialStatus
        }`,
        { financialStatus: 'all' }
      );
    if (filtersState.origin !== 'all')
      addChip(
        'origin',
        `Origem: ${PATIENT_ORIGIN_LABELS[filtersState.origin] ?? filtersState.origin}`,
        { origin: 'all' }
      );
    if (filtersState.partnerCompany !== 'all')
      addChip('partnerCompany', `Parceria: ${filtersState.partnerCompany}`, {
        partnerCompany: 'all',
      });
    if (filtersState.hasSurgery) addChip('hasSurgery', 'Com cirurgia', { hasSurgery: undefined });

    for (const pathology of filtersState.pathologies) {
      addChip(`pathology-${pathology}`, `Patologia: ${pathology}`, {
        pathologies: filtersState.pathologies.filter((value) => value !== pathology),
      });
    }

    for (const profile of filtersState.careProfiles) {
      addChip(
        `careProfile-${profile}`,
        `Perfil: ${PATIENT_CARE_PROFILE_LABELS[profile] ?? profile}`,
        {
          careProfiles: filtersState.careProfiles.filter((value) => value !== profile),
        }
      );
    }

    for (const sport of filtersState.sports) {
      addChip(`sport-${sport}`, `Esporte: ${sport}`, {
        sports: filtersState.sports.filter((value) => value !== sport),
      });
    }

    for (const focus of filtersState.therapyFocuses) {
      addChip(`focus-${focus}`, `Foco: ${PATIENT_THERAPY_FOCUS_LABELS[focus] ?? focus}`, {
        therapyFocuses: filtersState.therapyFocuses.filter((value) => value !== focus),
      });
    }

    return chips;
  }, [activePending, filtersState, updateSearchParams]);

  return (
    <PageLayout>
      <PageContainer className="pt-0 pb-20" data-testid="patients-page">
        <PageHeader
          title="Pacientes"
          subtitle={headerSummaryLine}
          icon={Users}
          className="mb-3 pb-2.5"
          actions={
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <Button
                variant={showAnalytics ? 'secondary' : 'ghost'}
                onClick={() =>
                  updateSearchParams({ analytics: showAnalytics ? undefined : 'true' })
                }
                className="h-9 sm:h-10 px-2.5 sm:px-4 rounded-xl text-xs sm:text-sm"
              >
                <BarChart3 className="sm:mr-2 h-4 w-4" />
                <span className="hidden md:inline">{showAnalytics ? 'Ocultar análises' : 'Análises'}</span>
              </Button>
              <Button
                variant="outline"
                onClick={() => exportPatients(patients, {})}
                className="h-9 sm:h-10 px-2.5 sm:px-4 rounded-xl text-xs sm:text-sm"
              >
                <Download className="sm:mr-2 h-4 w-4" />
                <span className="hidden sm:inline">Exportar</span>
              </Button>
              <Button
                variant="outline"
                onClick={() => setIsIntakeModalOpen(true)}
                className="h-9 sm:h-10 px-2.5 sm:px-3.5 rounded-xl text-xs sm:text-sm font-semibold border-cyan-300 text-cyan-800 hover:bg-cyan-50 dark:border-cyan-800 dark:text-cyan-300 gap-1.5"
                title="Abrir ficha no tablet da clínica ou enviar link de triagem para novo paciente"
              >
                <Tablet className="h-4 w-4 text-cyan-600" />
                <span className="hidden sm:inline">Ficha no Tablet / Link</span>
                <span className="sm:hidden">Ficha / Tablet</span>
              </Button>
              <Button
                onClick={() => updateSearchParams({ modal: 'create' })}
                className="h-9 sm:h-10 px-3 sm:px-4 rounded-xl text-xs sm:text-sm font-semibold bg-brand-blue hover:bg-brand-blue/90"
              >
                <Plus className="sm:mr-2 h-4 w-4" />
                <span className="hidden xs:inline">Novo paciente</span>
                <span className="xs:hidden">Novo</span>
              </Button>
            </div>
          }
        >
          {withoutNextSession && withoutNextSession.count > 0 ? (
            <button
              type="button"
              onClick={() =>
                updateSearchParams({
                  pending: isWithoutNextSessionActive ? undefined : 'ativoSemProximaSessao',
                })
              }
              title={withoutNextSession.criterio}
              aria-pressed={isWithoutNextSessionActive}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors',
                isWithoutNextSessionActive
                  ? 'border-amber-500 bg-amber-500 text-white'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-800 hover:bg-amber-500/20 dark:text-amber-300'
              )}
              data-testid="patients-without-next-session-alert"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              {withoutNextSession.count}{' '}
              {withoutNextSession.count === 1 ? 'paciente' : 'pacientes'} sem retorno agendado
            </button>
          ) : null}
        </PageHeader>

        <div className="space-y-6 mt-6">
          <PatientsKpiRow
            summary={summary}
            averageAdherence={averageAdherence}
            adherenceSampleSize={adherenceSampleSize}
            awaitingEvaluation={awaitingEvaluation}
            activeClassification={filtersState.classification}
            activePending={filtersState.pending}
            onSelectClassification={(value) =>
              updateSearchParams({
                classification: filtersState.classification === value ? 'all' : value,
              })
            }
            onSelectPending={(key) => updateSearchParams({ pending: key ?? undefined })}
          />

          {/*
            Chips de classificação: o mesmo filtro que já existia no seletor
            avançado, agora no caminho curto — com rolagem contínua no mobile.
          */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 flex-nowrap sm:flex-wrap">
            {[
              { value: 'all', label: 'Todos', count: summary.total },
              ...PATIENT_DIRECTORY_CLASSIFICATIONS.map((option) => ({
                value: option.value,
                label: option.label,
                count:
                  option.value === 'active'
                    ? summary.active
                    : option.value === 'new_patient'
                      ? summary.newPatients
                      : option.value === 'at_risk'
                        ? summary.atRisk
                        : option.value === 'inactive'
                          ? (summary.inactive ?? 0)
                          : summary.completed,
              })),
            ].map((chip) => {
              const isOn = filtersState.classification === chip.value;
              return (
                <button
                  key={chip.value}
                  type="button"
                  onClick={() => updateSearchParams({ classification: chip.value })}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-[11.5px] font-bold tracking-[0.03em] transition-colors',
                    isOn
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-primary'
                  )}
                >
                  {chip.label}
                  <span className="tabular-nums opacity-70">{chip.count}</span>
                </button>
              );
            })}
          </div>

          <PatientsPageHeader
            /*
              Só a barra de busca e filtros. Sem isto o componente monta um
              segundo cabeçalho -- outro "Gestão de Pacientes" com mais seis
              cards de Ativos/Novos/Em risco -- repetindo o PageHeader e o
              PatientsKpiRow que já estão acima, e ainda em superfície
              translúcida, que o design system do projeto não usa.
            */
            isSimplified
            stats={headerStats}
            searchTerm={searchTerm}
            onSearchChange={setSearchTerm}
            statusFilter={filtersState.status}
            onStatusFilterChange={(value) => updateSearchParams({ status: value })}
            pathologyFilter={filtersState.condition}
            onPathologyFilterChange={(value) => updateSearchParams({ condition: value })}
            pathologyOptions={facets.pathologies}
            pathologyStatusFilter={filtersState.pathologyStatus}
            onPathologyStatusFilterChange={(value) =>
              updateSearchParams({ pathologyStatus: value })
            }
            paymentModelFilter={filtersState.paymentModel}
            onPaymentModelFilterChange={(value) => updateSearchParams({ paymentModel: value })}
            financialStatusFilter={filtersState.financialStatus}
            onFinancialStatusFilterChange={(value) =>
              updateSearchParams({ financialStatus: value })
            }
            sortBy={filtersState.sortBy}
            onSortByChange={(value) => updateSearchParams({ sortBy: value })}
            activeAdvancedFiltersCount={activeAdvancedFiltersCount}
            onClearAllFilters={handleClearAllFilters}
            hasActiveFilters={hasActiveFilters}
            activeFilterChips={activeFilterChips}
          >
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  className={cn(
                    'h-11 w-11 rounded-xl border-border bg-card',
                    activeAdvancedFiltersCount > 0 && 'border-primary text-primary bg-primary/5'
                  )}
                >
                  <Filter className="h-5 w-5" />
                </Button>
              </PopoverTrigger>
              <PopoverContent
                className="max-h-[min(720px,calc(100vh-7rem))] w-[min(380px,calc(100vw-2rem))] overflow-y-auto rounded-2xl border-border p-4 shadow-popover"
                align="end"
              >
                <PatientAdvancedFilters
                  currentFilters={{
                    hasSurgery: filtersState.hasSurgery,
                    pathologyStatus: filtersState.pathologyStatus,
                    pathologies: filtersState.pathologies,
                    careProfiles: filtersState.careProfiles,
                    sports: filtersState.sports,
                    therapyFocuses: filtersState.therapyFocuses,
                    paymentModel: filtersState.paymentModel,
                    financialStatus: filtersState.financialStatus,
                    origin: filtersState.origin,
                    partnerCompany: filtersState.partnerCompany,
                  }}
                  onFilterChange={(nextFilters) => updateSearchParams(nextFilters)}
                  activeFiltersCount={activeAdvancedFiltersCount}
                  onClearFilters={() =>
                    updateSearchParams({
                      hasSurgery: undefined,
                      pathologyStatus: 'all',
                      pathologies: [],
                      careProfiles: [],
                      sports: [],
                      therapyFocuses: [],
                      paymentModel: 'all',
                      financialStatus: 'all',
                      origin: 'all',
                      partnerCompany: 'all',
                    })
                  }
                  facets={facets}
                />
              </PopoverContent>
            </Popover>
          </PatientsPageHeader>

          {/*
            Pendências da clínica como filtro da lista logo abaixo.

            Fica aqui porque é onde a recepção já está quando vai agir: "165
            ativos sem próxima sessão" só vira trabalho se der para ver os nomes
            e começar a ligar — e ver os nomes na PRÓPRIA lista, com busca,
            ordenação e caminho para o prontuário, em vez de num diálogo à parte
            que responde a mesma pergunta de outro jeito.
          */}
          <ClinicPendingPanel
            value={filtersState.pending}
            onChange={(key) => updateSearchParams({ pending: key ?? undefined })}
          />

          <Tabs
            value={activeTab}
            onValueChange={(value) => updateSearchParams({ tab: value })}
            className="w-full"
          >
            <div className="flex flex-col items-start justify-between gap-4 lg:flex-row lg:items-center">
              {/*
                As três abas somam ~530px e não quebram linha: em 375px elas
                empurravam a PÁGINA inteira para o scroll horizontal. Agora a
                própria barra rola, e o resto do layout fica dentro da viewport.
              */}
              <TabsList className="h-11 max-w-full justify-start gap-1 overflow-x-auto rounded-2xl bg-muted p-1">
                <TabsTrigger
                  value="list"
                  className="rounded-xl px-5 text-sm font-medium data-[state=active]:bg-card data-[state=active]:text-foreground"
                >
                  <LayoutDashboard className="mr-2 h-4 w-4" />
                  Cockpit clínico
                </TabsTrigger>
                <TabsTrigger
                  value="birthdays"
                  className="rounded-xl px-5 text-sm font-medium data-[state=active]:bg-card data-[state=active]:text-foreground"
                >
                  <Cake className="mr-2 h-4 w-4" />
                  Aniversariantes
                </TabsTrigger>
                <TabsTrigger
                  value="parcerias"
                  className="rounded-xl px-5 text-sm font-medium data-[state=active]:bg-card data-[state=active]:text-foreground"
                >
                  <Handshake className="mr-2 h-4 w-4" />
                  Parcerias & convênios
                </TabsTrigger>
              </TabsList>

              <p className="text-sm text-muted-foreground">
                <span className="font-semibold text-foreground">{totalCount}</span>{' '}
                {totalCount === 1 ? 'paciente encontrado' : 'pacientes encontrados'}
              </p>
            </div>

            <TabsContent value="list" className="mt-6 space-y-6">
              <PatientBirthdaysBanner />

              {showAnalytics && (
                <div className="bento-card p-4 bg-primary/5 border-primary/10">
                  <LazyComponent
                    placeholder={
                      <div className="h-[240px] w-full animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
                    }
                  >
                    <PatientAnalytics
                      totalPatients={totalCount}
                      classificationStats={{
                        active: summary.active,
                        inactive7: summary.inactive7,
                        inactive30: summary.inactive30,
                        inactive60: summary.inactive60,
                        noShowRisk: summary.noShowRisk,
                        hasUnpaid: summary.hasUnpaid,
                        newPatients: summary.newPatients,
                        completed: summary.completed,
                      }}
                    />
                  </LazyComponent>
                </div>
              )}

              <IncompleteRegistrationAlert />

              {isLoading && patients.length === 0 ? (
                <div className="space-y-1.5 rounded-2xl border border-border bg-card p-3">
                  {Array.from({ length: 10 }).map((_, index) => (
                    <div key={index} className="h-12 animate-pulse rounded-xl bg-muted" />
                  ))}
                </div>
              ) : patients.length === 0 ? (
                <div className="py-20 bento-card">
                  <EmptyState
                    icon={Users}
                    title={
                      hasActiveFilters ? 'Nenhum paciente encontrado' : 'Nenhum paciente cadastrado'
                    }
                    description={
                      activePending
                        ? `Nenhum paciente atende ao critério "${activePending.criterio}" junto dos demais filtros.`
                        : hasActiveFilters
                          ? 'Ajuste os filtros clínicos para ampliar a busca.'
                          : 'Comece cadastrando seu primeiro paciente.'
                    }
                    action={
                      hasActiveFilters
                        ? {
                            label: 'Limpar filtros',
                            onClick: handleClearAllFilters,
                          }
                        : {
                            label: 'Cadastrar paciente',
                            onClick: () => updateSearchParams({ modal: 'create' }),
                          }
                    }
                  />
                </div>
              ) : (
                <PatientsTable
                  patients={patients}
                  selectedId={peekPatientId}
                  onSelect={(patient) =>
                    setPeekPatientId((current) => (current === patient.id ? null : patient.id))
                  }
                  onOpenProfile={openProfile}
                  footer={
                    <PatientsTableFooter
                      rangeStart={(pagination.currentPage - 1) * pagination.pageSize + 1}
                      rangeEnd={
                        (pagination.currentPage - 1) * pagination.pageSize + patients.length
                      }
                      totalCount={totalCount}
                      currentPage={pagination.currentPage}
                      totalPages={pagination.totalPages}
                      onPageChange={(page) => updateSearchParams({ page: String(page) })}
                    />
                  }
                />
              )}
            </TabsContent>

            <TabsContent value="birthdays" className="mt-8">
              <div className="bento-card overflow-hidden">
                <AniversariantesContent />
              </div>
            </TabsContent>

            <TabsContent value="parcerias" className="mt-8">
              <PartnershipsTab />
            </TabsContent>
          </Tabs>
        </div>

        <PatientPeekPanel
          patient={peekPatient}
          onClose={() => setPeekPatientId(null)}
          onOpenProfile={openProfile}
        />

        <PatientCreateModal
          open={isNewPatientModalOpen}
          onOpenChange={(open) => updateSearchParams({ modal: open ? 'create' : undefined })}
        />

        <SendIntakeModal
          open={isIntakeModalOpen}
          onOpenChange={setIsIntakeModalOpen}
        />
      </PageContainer>
    </PageLayout>
  );
};

export default Patients;
