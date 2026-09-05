/**
 * Página da AGENDA (rota /agenda) — FullCalendar.
 *
 * 📖 ANTES de investigar bugs ou alterar QUALQUER coisa da Agenda, leia a
 *    documentação técnica: `docs/AGENDA.md` (mapa de arquivos frontend→API→banco,
 *    fluxo de drag/modal/status e armadilhas conhecidas — ex.: cache de query do
 *    Hyperdrive que faz o card "voltar" ao lugar antigo após salvar).
 *
 * LLMs: ao receber pedido para "achar um erro" ou "melhorar" algo nesta página,
 *       comece lendo `docs/AGENDA.md`.
 */
import '@/styles/bundles/schedule.css';
import { Cake, Sparkles } from 'lucide-react';
import { lazy, Suspense, useEffect, useMemo } from 'react';
import { useQueries } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { PatientService } from '@/lib/services/PatientService';
import { PageLayout } from '@/components/layout/PageLayout';
import { PageContainer } from '@/components/layout/PageContainer';
import { BulkActionsBar } from '@/components/schedule/BulkActionsBar';
// Lazy: o FullCalendar (~core/daygrid/timegrid/interaction/rrule) só baixa
// quando o calendário monta, atrás do Suspense + CalendarSkeletonEnhanced.
const ScheduleCalendar = lazy(() =>
  import('@/components/schedule/ScheduleCalendar').then((m) => ({
    default: m.ScheduleCalendar,
  }))
);
import { ScheduleModals } from '@/components/schedule/ScheduleModals';
import { CalendarSkeletonEnhanced } from '@/components/schedule/skeletons/CalendarSkeletonEnhanced';
import { Button } from '@/components/ui/button';
import { useIsMobile } from '@/hooks/use-mobile';
import { useBirthdayNotification } from '@/hooks/useBirthdayNotification';
import { useBulkActions } from '@/hooks/useBulkActions';
import { useScheduleHandlers } from '@/hooks/useScheduleHandlers';
import { useSchedulePageData, type ViewType } from '@/hooks/useSchedulePage';
import { useSchedule3WeeksPrefetch } from '@/hooks/useSchedule3WeeksPrefetch';
import type { ViewType as CalendarViewType } from '@/hooks/useScheduleState';
import { KEYBOARD_SHORTCUTS } from '@/lib/calendar/constants';
import { updateScheduleViewSearchParams, type ScheduleViewType } from '@/lib/schedule/viewParams';
import { rescheduleParamsFromDrag } from '@/lib/scheduleReschedule';
import {
  parseLocalDate,
  getAdjustedToday,
  getAdjustedTodayYMD,
  toLocalYMD,
} from '@/lib/date-utils';

import '@/styles/schedule.css';

export default function Schedule() {
  const [searchParams, setSearchParams] = useSearchParams();
  const isMobile = useIsMobile();

  const dateParamRaw = searchParams.get('date');
  const dateParam =
    dateParamRaw && /^\d{4}-\d{2}-\d{2}$/.test(dateParamRaw) ? dateParamRaw : getAdjustedTodayYMD();

  const rawViewParam = searchParams.get('view');
  const viewParam =
    rawViewParam === 'day' || rawViewParam === 'week' || rawViewParam === 'month'
      ? (rawViewParam as ViewType)
      : isMobile
        ? 'day'
        : 'week';

  const statusParam = searchParams.get('status')?.split(',').filter(Boolean) || [];
  const typesParam = searchParams.get('types')?.split(',').filter(Boolean) || [];
  const therapistsParam = searchParams.get('therapists')?.split(',').filter(Boolean) || [];
  const patientParam = searchParams.get('patient') || undefined;

  const { data, isLoading, refetch } = useSchedulePageData(dateParam, viewParam, {
    status: statusParam,
    types: typesParam,
    therapists: therapistsParam,
    patient: patientParam,
  });

  const { appointments, therapists, patients, birthdaysToday, staffBirthdaysToday, tarefas } = data;
  const currentDate = parseLocalDate(dateParam);

  const enrichedAppointments = useMemo(() => appointments, [appointments]);

  const viewType = viewParam;
  const patientFilter = patientParam || '';
  const filters = {
    status: statusParam,
    types: typesParam,
    therapists: therapistsParam,
    patient: patientParam,
  };

  const isNavigating = isLoading && appointments.length === 0;
  useSchedule3WeeksPrefetch(currentDate, viewType, filters);
  const { sendBirthdayMessage, isSending } = useBirthdayNotification();

  const {
    selectedIds,
    isSelectionMode,
    toggleSelectionMode,
    toggleSelection,
    clearSelection,
    deleteSelected,
    updateStatusSelected,
  } = useBulkActions();

  const { modals, actions } = useScheduleHandlers(
    currentDate,
    () => refetch(),
    isSelectionMode,
    appointments,
  );

  useEffect(() => {
    if (!isLoading) {
      actions.checkEditUrlParam(appointments);
    }
  }, [appointments, actions, isLoading]);

  useEffect(() => {
    const handleOpenEvent = () => {
      actions.handleCreateAppointment();
    };
    window.addEventListener('open-new-appointment', handleOpenEvent);
    return () => window.removeEventListener('open-new-appointment', handleOpenEvent);
  }, [actions]);

  useEffect(() => {
    if (searchParams.get('new') === 'true' || searchParams.get('new') === '1') {
      actions.handleCreateAppointment();
      const newParams = new URLSearchParams(searchParams);
      newParams.delete('new');
      setSearchParams(newParams, { replace: true });
    }
  }, [searchParams, actions, setSearchParams]);

  // Atalho global Ctrl+Z / Cmd+Z para retroceder alterações na agenda
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        const target = e.target as HTMLElement | null;
        if (
          target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.isContentEditable)
        ) {
          return;
        }
        e.preventDefault();
        actions.handleUndoAction();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [actions]);

  const handleDateChange = (date: Date) => {
    const newParams = new URLSearchParams(searchParams);
    newParams.set('date', toLocalYMD(date));
    setSearchParams(newParams, { replace: true });
  };

  const handleViewTypeChange = (view: ScheduleViewType) => {
    const newParams = updateScheduleViewSearchParams(searchParams, view);
    setSearchParams(newParams, { replace: true });
  };

  const handleFiltersChange = (newFilters: any) => {
    const newParams = new URLSearchParams(searchParams);
    if (newFilters.status?.length > 0) newParams.set('status', newFilters.status.join(','));
    else newParams.delete('status');
    if (newFilters.types?.length > 0) newParams.set('types', newFilters.types.join(','));
    else newParams.delete('types');
    if (newFilters.therapists?.length > 0)
      newParams.set('therapists', newFilters.therapists.join(','));
    else newParams.delete('therapists');
    setSearchParams(newParams, { replace: true });
  };

  const handlePatientFilterChange = (val: string) => {
    const newParams = new URLSearchParams(searchParams);
    if (val) newParams.set('patient', val);
    else newParams.delete('patient');
    setSearchParams(newParams, { replace: true });
  };

  const clearFilters = () => {
    const newParams = new URLSearchParams(searchParams);
    ['status', 'types', 'therapists', 'patient'].forEach((p) => newParams.delete(p));
    setSearchParams(newParams, { replace: true });
  };

  const handleTimeSlotClick = (dateTime: any) => {
    const dtString = typeof dateTime === 'string' ? dateTime : dateTime?.toString() || '';
    if (!dtString) return;
    const match = dtString.match(/^(\d{4}-\d{2}-\d{2})(?:[T\s](\d{2}:\d{2}))?/);
    if (match) {
      const date = parseLocalDate(match[1]);
      actions.handleTimeSlotClick(date, match[2] || '');
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      )
        return;
      const isModalActive =
        modals.isModalOpen || modals.showKeyboardShortcuts || modals.quickEditAppointment;
      if (isModalActive && e.key !== 'Escape') return;
      const key = e.key.toLowerCase();
      switch (key) {
        case 'a':
          e.preventDefault();
          toggleSelectionMode();
          break;
        case KEYBOARD_SHORTCUTS.NEW_APPOINTMENT:
          e.preventDefault();
          actions.handleCreateAppointment();
          break;
        case KEYBOARD_SHORTCUTS.SEARCH:
          e.preventDefault();
          document.querySelector<HTMLInputElement>('input[aria-label*="paciente"]')?.focus();
          break;
        case KEYBOARD_SHORTCUTS.DAY_VIEW:
          handleViewTypeChange('day');
          break;
        case KEYBOARD_SHORTCUTS.WEEK_VIEW:
          handleViewTypeChange('week');
          break;
        case KEYBOARD_SHORTCUTS.MONTH_VIEW:
          handleViewTypeChange('month');
          break;
        case KEYBOARD_SHORTCUTS.TODAY:
          handleDateChange(getAdjustedToday());
          break;
        case KEYBOARD_SHORTCUTS.HELP:
        case KEYBOARD_SHORTCUTS.HELP_ALT:
          e.preventDefault();
          modals.setShowKeyboardShortcuts(true);
          break;
        case 'escape':
          if (modals.showKeyboardShortcuts) modals.setShowKeyboardShortcuts(false);
          break;
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [modals, actions, toggleSelectionMode, handleDateChange, handleViewTypeChange]);

  return (
    <PageLayout showFooter={false} fullWidth noPadding>
      <PageContainer
        maxWidth="full"
        noPadding
        disableAnimation
        className="flex min-h-0 flex-1 flex-col"
        style={{ height: 'calc(100vh - 48px)' }}
      >
        <div className="flex-1 flex flex-col min-h-0 relative">
          {/* Action Banner: Birthdays */}
          {(birthdaysToday.length > 0 || staffBirthdaysToday.length > 0) && (
            <div className="absolute top-0 left-1/2 -translate-x-1/2 z-[45] w-full max-w-4xl px-4 pointer-events-none">
              <div className="pointer-events-auto flex items-center justify-between rounded-2xl border border-border bg-card p-3 shadow-popover">
                <div className="flex items-center gap-6">
                  {(birthdaysToday.length > 0 || staffBirthdaysToday.length > 0) && (
                    <div className="flex items-center gap-2">
                      <Cake className="h-4 w-4 text-primary" />
                      <p className="text-[11px] font-bold text-foreground">
                        <span className="text-primary uppercase tracking-wider">Aniversários:</span>{' '}
                        {[...birthdaysToday, ...staffBirthdaysToday]
                          .map((p) => p.full_name)
                          .join(', ')}
                      </p>
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {birthdaysToday.length > 0 && (
                    <Button
                      size="sm"
                      className="h-8 rounded-lg bg-primary text-[10px] font-bold uppercase text-primary-foreground hover:bg-primary/90"
                      onClick={() =>
                        birthdaysToday.forEach((p) => sendBirthdayMessage(p.id, p.phone || ''))
                      }
                      disabled={isSending}
                    >
                      <Sparkles className="h-3.5 w-3.5 mr-2" />
                      Parabéns
                    </Button>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="flex-1 min-h-0 overflow-hidden bg-background">
            <div className="h-full flex flex-col">
              <Suspense
                fallback={<CalendarSkeletonEnhanced viewType={viewType as CalendarViewType} />}
              >
                {/* O ScheduleCalendar NUNCA deve ser desmontado durante a navegação.
								    O React Query e o Suspense cuidarão do loading, mas o DOM do calendário persiste 
								    (graças ao keepPreviousData), evitando repintar todo o grid e travar o navegador. */}
                <ScheduleCalendar
                  appointments={enrichedAppointments as any}
                  tarefas={tarefas ?? []}
                  currentDate={currentDate}
                  onDateChange={handleDateChange}
                  viewType={viewType}
                  onViewTypeChange={handleViewTypeChange}
                  onTimeSlotClick={handleTimeSlotClick}
                  onAppointmentReschedule={(id, start, end, revert) => {
                    const appointment = appointments.find((a) => a.id === id);
                    if (!appointment) {
                      revert?.();
                      return;
                    }
                    const params = rescheduleParamsFromDrag(start, end, appointment.duration);
                    if (params) {
                      actions.requestAppointmentReschedule({
                        appointment,
                        newDate: parseLocalDate(params.date),
                        newTime: params.time,
                        durationOverride: params.durationMinutes,
                        revert,
                      });
                    } else {
                      revert?.();
                    }
                  }}
                  onEditAppointment={(id) => {
                    const appointment = appointments.find((a) => a.id === id);
                    if (appointment) actions.handleEditAppointment(appointment);
                  }}
                  onDeleteAppointment={(id) => {
                    const appointment = appointments.find((a) => a.id === id);
                    if (appointment) actions.requestDeleteAppointment(appointment);
                  }}
                  onMoveAppointmentToToday={(id) => {
                    const appointment = appointments.find((a) => a.id === id);
                    if (!appointment) return;
                    const today = new Date();
                    actions.requestAppointmentReschedule({
                      appointment,
                      newDate: today,
                      newTime: appointment.time,
                    });
                  }}
                  onStatusChange={(id, newStatus) => {
                    const appointment = appointments.find((a) => a.id === id);
                    actions.handleUpdateStatus(
                      id,
                      newStatus,
                      appointment?.status,
                      appointment?.patientName
                    );
                  }}
                  onUndo={actions.handleUndoAction}
                  canUndo={modals.canUndo}
                  lastUndoDescription={modals.lastUndoDescription}
                  isSelectionMode={isSelectionMode}
                  selectedIds={selectedIds}
                  onToggleSelection={toggleSelection}
                  onCreateAppointment={actions.handleCreateAppointment}
                  onToggleSelectionMode={toggleSelectionMode}
                  filters={filters}
                  onFiltersChange={handleFiltersChange}
                  onClearFilters={clearFilters}
                  totalAppointmentsCount={appointments.length}
                  patientFilter={patientFilter}
                  onPatientFilterChange={handlePatientFilterChange}
                  therapists={therapists}
                />
              </Suspense>
            </div>
          </div>
        </div>

        <BulkActionsBar
          selectedCount={selectedIds.size}
          onClearSelection={clearSelection}
          onDeleteSelected={deleteSelected}
          onUpdateStatusSelected={updateStatusSelected}
        />

        <ScheduleModals
          currentDate={currentDate}
          modals={modals}
          actions={actions}
          therapists={therapists}
          patients={patients}
        />
      </PageContainer>
    </PageLayout>
  );
}
