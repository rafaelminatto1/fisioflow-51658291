import React, { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import {
  Play,
  Edit,
  Trash2,
  X,
  Users,
  UserPlus,
  FileText,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Package,
  MessageCircle,
  NotepadText,
  CreditCard,
  Calendar,
  ChevronRight,
  ExternalLink,
  Save,
  Plus,
  Loader2,
  Receipt,
} from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverAnchor,
} from "@/components/ui/popover";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerDescription,
} from "@/components/ui/drawer";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import {
  useTherapists,
  formatTherapistLabel,
  getTherapistById,
  THERAPIST_SELECT_NONE,
} from "@/hooks/useTherapists";
import {
  useInterns,
  INTERN_SELECT_NONE,
  INTERN_PLACEHOLDER,
} from "@/hooks/useInterns";
import { WaitlistQuickAdd } from "./WaitlistQuickAdd";
import { PaymentRegistrationModal } from "./PaymentRegistrationModal";
import { Appointment } from "@/types/appointment";
import { useAppointmentQuickViewLogic } from "./hooks/useAppointmentQuickViewLogic";
import { useStatusConfig } from "@/hooks/useStatusConfig";
import { NFSeEmissionDialog } from "@/pages/financeiro/components/nfse/NFSeEmissionDialog";
import { useNFSeActions } from "@/pages/financeiro/components/nfse/useNFSeActions";
import { useAuth } from "@/hooks/useAuth";

interface AppointmentQuickViewProps {
  appointment: Appointment;
  children: React.ReactNode;
  onEdit?: () => void;
  onDelete?: () => void;
  onMoveToToday?: () => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export const AppointmentQuickView: React.FC<AppointmentQuickViewProps> = ({
  appointment,
  children,
  onEdit,
  onDelete,
  onMoveToToday: _onMoveToToday,
  open,
  onOpenChange,
}) => {
  const isMobile = useIsMobile();
  const { therapists = [] } = useTherapists();
  const { interns = [] } = useInterns();
  const { profile } = useAuth();
  const { createNFSe } = useNFSeActions(profile?.organization_id);
  const [isNfseDialogOpen, setIsNfseDialogOpen] = useState(false);

  const logic = useAppointmentQuickViewLogic({
    appointment,
    onEdit,
    onOpenChange,
  });

  const {
    localStatus,
    localPaymentStatus,
    localTherapistId,
    localInternId,
    handleInternChange,
    appointmentDate,
    showWaitlistQuickAdd,
    setShowWaitlistQuickAdd,
    showPaymentModal,
    setShowPaymentModal,
    showNoShowConfirmDialog,
    setShowNoShowConfirmDialog,
    handleStartAttendance,
    handleOpenProfile,
    handleOpenEvolutionInNewTab,
    handleStatusChange,
    handleNoShowConfirm,
    handleNoShowReschedule,
    handleTherapistChange,
    handlePaymentStatusChange,
    handlePaymentSuccess,
    localNotes,
    isEditingNotes,
    setIsEditingNotes,
    isSavingNotes,
    handleSaveNotes,
    patientPackages,
    isUpdatingStatus,
    isUpdatingAppointment,
    pendingAppointmentField,
  } = logic;

  const [notesDraft, setNotesDraft] = useState(localNotes);

  const { statusConfig: statusConfigMap, allStatuses } = useStatusConfig();
  const statusConfig = statusConfigMap[localStatus] || statusConfigMap.agendado;

  const linkedPackage = useMemo(() => {
    if (!appointment.session_package_id) return null;
    return (
      patientPackages.find((p) => p.id === appointment.session_package_id) ??
      null
    );
  }, [patientPackages, appointment.session_package_id]);

  const sessionNumber = linkedPackage ? linkedPackage.sessions_used + 1 : null;
  const sessionTotal = linkedPackage ? linkedPackage.sessions_purchased : null;
  const isPaid = localPaymentStatus === "paid" || localPaymentStatus === "pago";
  const isPackagePayment =
    Boolean(appointment.session_package_id) ||
    appointment.payment_method === "package";

  const time =
    appointment.time && appointment.time.trim() ? appointment.time : "00:00";
  const startHour = parseInt(time.split(":")[0] || "0");
  const startMinute = parseInt(time.split(":")[1] || "0");
  const endMinutes =
    startHour * 60 + startMinute + (appointment.duration || 60);
  const endTime = `${String(Math.floor(endMinutes / 60)).padStart(2, "0")}:${String(endMinutes % 60).padStart(2, "0")}`;

  const fieldLabel =
    "flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.08em] text-muted-foreground";
  const fieldTrigger =
    "h-9 w-full min-w-0 rounded-[14px] border-border bg-background text-[11px] font-medium hover:bg-muted/50 transition-colors";

  const Content = (
    <div className="flex flex-col h-full min-h-0 min-w-0 max-w-full overflow-hidden">
      {/* Cabeçalho — o horário é o dado âncora */}
      <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-border">
        <div className="flex items-baseline gap-2 min-w-0">
          <span className="text-base font-bold tracking-tight text-foreground tabular-nums">
            {appointment.time}
            <span className="mx-1 font-normal text-muted-foreground">—</span>
            {endTime}
          </span>
          <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground tabular-nums shrink-0">
            · {appointment.duration || 60} min
          </span>
        </div>
        {!isMobile && (
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground shrink-0"
            onClick={() => onOpenChange?.(false)}
            aria-label="Fechar detalhes"
          >
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>

      <div className="px-4 py-3 space-y-3 flex-1 overflow-y-auto custom-scrollbar">
        {/* Paciente — leva ao perfil */}
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h3 className="text-[15px] font-bold leading-tight tracking-tight">
              <button
                type="button"
                onClick={handleOpenProfile}
                title="Abrir perfil do paciente"
                className="group flex w-full items-center gap-0.5 rounded-md text-left text-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              >
                <span className="truncate underline-offset-4 group-hover:underline">
                  {appointment.patientName}
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
              </button>
            </h3>
          </div>
          {appointment.phone && (
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8 shrink-0 rounded-[14px] border-border text-muted-foreground transition-colors hover:border-emerald-500/40 hover:bg-emerald-500/10 hover:text-emerald-600"
              onClick={() =>
                window.open(
                  `https://wa.me/55${appointment.phone?.replace(/\D/g, "")}`,
                  "_blank",
                )
              }
              title="Conversar no WhatsApp"
              aria-label="Conversar no WhatsApp"
            >
              <MessageCircle className="h-4 w-4" />
            </Button>
          )}
        </div>

        {appointment.pendencyTitle && (
          <div className="flex items-start gap-2 rounded-[14px] border border-amber-500/30 bg-amber-500/10 px-2.5 py-2 text-amber-900 dark:text-amber-200">
            <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="text-[10px] font-bold uppercase tracking-[0.08em]">
                Pendência clínica
              </p>
              <p className="text-[11px] leading-snug whitespace-pre-line text-amber-800/90 dark:text-amber-200/80">
                {appointment.pendencyTitle}
              </p>
            </div>
          </div>
        )}

        {/* Equipe, status e financeiro — grade de dois campos */}
        <div className="grid grid-cols-2 gap-x-2 gap-y-2.5">
          <div
            className={cn(
              "min-w-0 space-y-1",
              interns.length === 0 && "col-span-2",
            )}
          >
            <div className="flex items-center justify-between gap-1">
              <span className={fieldLabel}>
                <Users className="h-2.5 w-2.5" />
                Fisioterapeuta
              </span>
              {pendingAppointmentField === "therapist" && (
                <Loader2 className="h-2.5 w-2.5 animate-spin text-primary" />
              )}
            </div>
            <Select
              value={localTherapistId || THERAPIST_SELECT_NONE}
              onValueChange={(v) =>
                handleTherapistChange(v === THERAPIST_SELECT_NONE ? "" : v)
              }
              disabled={isUpdatingAppointment}
            >
              <SelectTrigger className={fieldTrigger}>
                <SelectValue>
                  <span className="block truncate">
                    {getTherapistById(therapists, localTherapistId)?.name ??
                      "Activity Fisioterapia"}
                  </span>
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={THERAPIST_SELECT_NONE}>
                  Activity Fisioterapia
                </SelectItem>
                {therapists.map((t) => (
                  <SelectItem
                    key={t.id}
                    value={t.id}
                    disabled={t.selectable === false}
                  >
                    {formatTherapistLabel(t)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {interns.length > 0 && (
            <div className="min-w-0 space-y-1">
              <div className="flex items-center justify-between gap-1">
                <span className={fieldLabel}>
                  <Users className="h-2.5 w-2.5" />
                  Estagiário
                </span>
                {pendingAppointmentField === "intern" && (
                  <Loader2 className="h-2.5 w-2.5 animate-spin text-primary" />
                )}
              </div>
              <Select
                value={localInternId || INTERN_SELECT_NONE}
                onValueChange={(v) =>
                  handleInternChange(v === INTERN_SELECT_NONE ? "" : v)
                }
                disabled={isUpdatingAppointment}
              >
                <SelectTrigger className={fieldTrigger}>
                  <SelectValue>
                    <span className="block truncate">
                      {interns.find((i) => i.id === localInternId)?.name ??
                        INTERN_PLACEHOLDER}
                    </span>
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={INTERN_SELECT_NONE}>
                    {INTERN_PLACEHOLDER}
                  </SelectItem>
                  {interns.map((i) => (
                    <SelectItem
                      key={i.id}
                      value={i.id}
                      disabled={i.selectable === false}
                    >
                      {i.selectable === false ? `${i.name} — inativo` : i.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="min-w-0 space-y-1">
            <div className="flex items-center justify-between gap-1">
              <span className={fieldLabel}>
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: (statusConfig as any).color }}
                />
                Status
              </span>
              {isUpdatingStatus && (
                <Loader2 className="h-2.5 w-2.5 animate-spin text-primary" />
              )}
            </div>
            <Select
              value={localStatus}
              onValueChange={handleStatusChange}
              disabled={isUpdatingStatus}
            >
              <SelectTrigger className={fieldTrigger}>
                <SelectValue>
                  <span className="flex items-center gap-1.5 truncate">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: (statusConfig as any).color }}
                    />
                    <span className="truncate">{statusConfig.label}</span>
                  </span>
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {allStatuses.map((val) => {
                  const cfg = statusConfigMap[val] || statusConfigMap.agendado;
                  return (
                    <SelectItem key={val} value={val}>
                      <div className="flex items-center gap-2">
                        <div
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: (cfg as any).color }}
                        />
                        <span>{cfg.label}</span>
                      </div>
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>

          <div className="min-w-0 space-y-1">
            <div className="flex items-center justify-between gap-1">
              <span className={fieldLabel}>
                <CreditCard className="h-2.5 w-2.5" />
                Financeiro
              </span>
              {pendingAppointmentField === "payment" && (
                <Loader2 className="h-2.5 w-2.5 animate-spin text-primary" />
              )}
            </div>
            <Select
              value={isPaid ? "paid" : "pending"}
              onValueChange={handlePaymentStatusChange}
              disabled={isUpdatingAppointment}
            >
              <SelectTrigger
                className={cn(
                  fieldTrigger,
                  "font-semibold",
                  isPaid
                    ? isPackagePayment
                      ? "border-blue-500/30 bg-blue-500/10 text-blue-700 hover:bg-blue-500/15 dark:text-blue-400"
                      : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-400"
                    : "border-amber-500/30 bg-amber-500/10 text-amber-700 hover:bg-amber-500/15 dark:text-amber-400",
                )}
              >
                <SelectValue>
                  <span className="flex items-center gap-1.5">
                    {isPaid ? (
                      isPackagePayment ? (
                        <>
                          <Package className="h-3 w-3 shrink-0" />
                          Pacote
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-3 w-3 shrink-0" />
                          Pago
                        </>
                      )
                    ) : (
                      <>
                        <AlertCircle className="h-3 w-3 shrink-0" />
                        Pendente
                      </>
                    )}
                  </span>
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="paid">Pago</SelectItem>
                <SelectItem value="pending">Pendente</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {linkedPackage != null &&
          sessionNumber != null &&
          sessionTotal != null &&
          sessionTotal > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className={fieldLabel}>
                  <Package className="h-2.5 w-2.5" />
                  Pacote
                </span>
                <span className="text-[10px] font-bold text-foreground tabular-nums">
                  Sessão {sessionNumber} / {sessionTotal}
                </span>
              </div>
              <Progress
                value={(sessionNumber / sessionTotal) * 100}
                className="h-1 w-full bg-muted"
              />
            </div>
          )}

        {/* Observações — edição direta */}
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className={fieldLabel}>
              <NotepadText className="h-2.5 w-2.5" />
              Observações
            </span>
            {!isEditingNotes && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="-mr-1 h-5 rounded-md px-1.5 text-[10px] font-semibold text-primary hover:bg-primary/10"
                onClick={() => {
                  setNotesDraft(localNotes);
                  setIsEditingNotes(true);
                }}
              >
                {localNotes ? "Editar" : "Adicionar"}
              </Button>
            )}
          </div>

          {isEditingNotes ? (
            <div className="space-y-1.5">
              <Textarea
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                placeholder="Anote o que importa para esta sessão..."
                className="min-h-[52px] resize-none rounded-[14px] border-border bg-background text-[11px]"
                autoFocus
              />
              <div className="flex items-center justify-end gap-1.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 rounded-[12px] text-[11px] font-medium hover:bg-muted hover:text-foreground"
                  onClick={() => setIsEditingNotes(false)}
                  disabled={isSavingNotes}
                >
                  Cancelar
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="h-7 gap-1 rounded-[12px] text-[11px] font-semibold"
                  onClick={() => handleSaveNotes(notesDraft)}
                  disabled={isSavingNotes}
                >
                  {isSavingNotes ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Save className="h-3 w-3" />
                  )}
                  Salvar
                </Button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setNotesDraft(localNotes);
                setIsEditingNotes(true);
              }}
              className="w-full rounded-[14px] border border-border bg-muted/30 px-2.5 py-1.5 text-left transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              {localNotes ? (
                <span className="line-clamp-2 text-[11px] leading-snug text-foreground/90">
                  {localNotes}
                </span>
              ) : (
                <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                  <Plus className="h-3 w-3" />
                  Sem observações
                </span>
              )}
            </button>
          )}
        </div>

        {isPaid && !isPackagePayment && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setIsNfseDialogOpen(true)}
            className="h-6 w-full gap-1.5 rounded-[12px] text-[10px] font-semibold text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <Receipt className="h-3 w-3" />
            Emitir NFS-e
          </Button>
        )}
      </div>

      {/* Ações */}
      <div className="space-y-1.5 border-t border-border px-4 py-3">
        <Button
          onClick={handleStartAttendance}
          className="h-10 w-full gap-2 rounded-[14px] text-[13px] font-bold tracking-tight"
        >
          {localStatus === "avaliacao" ? (
            <FileText className="h-4 w-4" />
          ) : (
            <Play className="h-4 w-4 fill-current" />
          )}
          {localStatus === "avaliacao"
            ? "Iniciar Avaliação"
            : "Iniciar Atendimento"}
        </Button>

        <div className="flex items-center gap-1.5">
          {onEdit && (
            <Button
              variant="outline"
              size="sm"
              className="h-8 flex-1 gap-1.5 rounded-[14px] border-border text-[11px] font-semibold hover:bg-muted hover:text-foreground"
              onClick={() => {
                onEdit();
                onOpenChange?.(false);
              }}
            >
              <Edit className="h-3.5 w-3.5 text-muted-foreground" />
              Editar
            </Button>
          )}

          <Button
            variant="outline"
            size="sm"
            className="h-8 flex-1 gap-1.5 rounded-[14px] border-border text-[11px] font-semibold hover:bg-muted hover:text-foreground"
            onClick={handleOpenEvolutionInNewTab}
            title="Abrir evolução em nova aba"
          >
            <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
            Evolução
          </Button>

          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0 rounded-[14px] text-muted-foreground hover:bg-primary/10 hover:text-primary"
            onClick={() => {
              setShowWaitlistQuickAdd(true);
              onOpenChange?.(false);
            }}
            title="Adicionar à lista de espera"
            aria-label="Adicionar à lista de espera"
          >
            <UserPlus className="h-3.5 w-3.5" />
          </Button>

          {onDelete && (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0 rounded-[14px] text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              onClick={() => {
                onDelete();
                onOpenChange?.(false);
              }}
              title="Excluir agendamento"
              aria-label="Excluir agendamento"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      {isMobile ? (
        <Drawer open={open} onOpenChange={onOpenChange}>
          <DrawerContent className="max-h-[90vh]" data-week-appointment="true">
            <DrawerHeader className="text-left border-b pb-4 hidden">
              <DrawerTitle>Detalhes do Agendamento</DrawerTitle>
              <DrawerDescription>
                Visualizar e editar detalhes do agendamento
              </DrawerDescription>
            </DrawerHeader>
            <div className="pb-6 animate-in slide-in-from-bottom-4 duration-300">
              {Content}
            </div>
          </DrawerContent>
        </Drawer>
      ) : (
        <Popover open={open} onOpenChange={onOpenChange}>
          <PopoverAnchor asChild>
            {React.isValidElement(children) ? (
              React.cloneElement(children as React.ReactElement<any>, {
                "data-appointment-popover-anchor": appointment.id,
              })
            ) : (
              <div data-appointment-popover-anchor={appointment.id}>
                {children}
              </div>
            )}
          </PopoverAnchor>
          <PopoverContent
            className="z-50 flex max-h-[min(55vh,400px)] w-[360px] flex-col overflow-hidden rounded-2xl border border-border bg-card p-0 shadow-[0_10px_38px_-10px_rgba(22,23,24,0.35),0_10px_20px_-15px_rgba(22,23,24,0.2)]"
            align="start"
            side="right"
            sideOffset={12}
            collisionPadding={16}
            role="dialog"
            aria-modal="false"
            aria-label={`Detalhes do agendamento de ${appointment.patientName}`}
            data-week-appointment="true"
            onInteractOutside={(e) => {
              const target = e.target as HTMLElement;
              // Não fechar se o clique foi no anchor do próprio popover
              if (
                target.closest(
                  `[data-appointment-popover-anchor="${appointment.id}"]`,
                )
              ) {
                e.preventDefault();
                return;
              }
              // Não fechar se o clique foi dentro de um portal do Radix (modais, dialogs, selects, etc.)
              if (
                target.closest("[data-radix-popper-content-wrapper]") ||
                target.closest("[data-radix-select-content]") ||
                target.closest("[data-radix-dialog-overlay]") ||
                target.closest("[data-radix-dialog-content]") ||
                target.closest("[data-radix-alert-dialog-overlay]") ||
                target.closest("[data-radix-alert-dialog-content]") ||
                target.closest("[role='dialog']") ||
                target.closest("[role='alertdialog']") ||
                target.closest("[data-week-appointment='true']")
              ) {
                e.preventDefault();
              }
            }}
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={open ? "open" : "closed"}
                initial={{ opacity: 0, y: -4, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4, scale: 0.98 }}
                transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
                className="flex flex-col flex-1 min-h-0"
              >
                {Content}
              </motion.div>
            </AnimatePresence>
          </PopoverContent>
        </Popover>
      )}

      <WaitlistQuickAdd
        open={showWaitlistQuickAdd}
        onOpenChange={setShowWaitlistQuickAdd}
        date={appointmentDate}
        time={time}
      />

      <AlertDialog
        open={showNoShowConfirmDialog}
        onOpenChange={setShowNoShowConfirmDialog}
      >
        <AlertDialogContent
          className="max-w-md p-0 overflow-hidden rounded-2xl"
          data-week-appointment="true"
        >
          <div className="bg-gradient-to-br from-red-50 to-red-100/50 dark:from-red-950/30 dark:to-red-900/20 p-6 pb-4">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-red-100 dark:bg-red-900/50 rounded-xl ring-1 ring-red-200 dark:ring-red-800">
                <Calendar className="h-6 w-6 text-red-600 dark:text-red-400" />
              </div>
              <div className="flex-1 min-w-0">
                <AlertDialogTitle className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  Registrar Falta
                </AlertDialogTitle>
                <p className="text-sm text-muted-foreground truncate mt-0.5">
                  {appointment.patientName}
                </p>
              </div>
            </div>
          </div>
          <AlertDialogDescription className="sr-only">
            Confirmação de falta - deseja reagendar o atendimento?
          </AlertDialogDescription>
          <div className="px-6 py-5">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800">
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                O status do agendamento será alterado para{" "}
                <span className="inline-flex items-center gap-1.5 font-semibold text-red-600 dark:text-red-400">
                  <span className="w-2 h-2 rounded-full bg-red-500" />
                  Falta
                </span>
                .
              </p>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                Deseja reagendar este atendimento para outra data?
              </p>
            </div>
          </div>
          <div className="px-6 pb-6 flex flex-col gap-2 sm:flex-row sm:gap-3">
            <AlertDialogCancel className="flex-1 h-11 rounded-xl font-semibold border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800">
              Voltar
            </AlertDialogCancel>
            <Button
              variant="outline"
              onClick={handleNoShowConfirm}
              className="flex-1 h-11 rounded-xl font-semibold border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50"
            >
              Apenas registrar falta
            </Button>
            <AlertDialogAction
              onClick={handleNoShowReschedule}
              className="flex-1 h-11 rounded-xl font-semibold bg-primary hover:bg-primary/90"
            >
              Registrar e reagendar
            </AlertDialogAction>
          </div>
        </AlertDialogContent>
      </AlertDialog>

      <PaymentRegistrationModal
        open={showPaymentModal}
        onOpenChange={setShowPaymentModal}
        appointment={appointment}
        onSuccess={handlePaymentSuccess}
      />

      <NFSeEmissionDialog
        isOpen={isNfseDialogOpen}
        onClose={() => setIsNfseDialogOpen(false)}
        onSubmit={(data) => {
          createNFSe.mutate(data, {
            onSuccess: () => setIsNfseDialogOpen(false),
          });
        }}
        isSubmitting={createNFSe.isPending}
        initialPatientId={appointment.patientId}
        initialPatientName={appointment.patientName}
        initialAmount={Number(
          appointment.payment_amount || (appointment as any).price || 180,
        )}
        initialSessionId={appointment.id}
      />
    </>
  );
};
