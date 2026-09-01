import React from "react";
import { Check, Trash2, Play, Edit, MessageCircle, PhoneOff, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CustomModalFooter } from "@/components/ui/custom-modal";
import { cn } from "@/lib/utils";

interface AppointmentModalFooterActionsProps {
  currentMode: "create" | "edit" | "view";
  isCreating: boolean;
  isUpdating: boolean;
  watchedStatus: string;
  onClose: () => void;
  onDelete: () => void;
  onEdit: () => void;
  onSave: () => void;
  onScheduleOnly: () => void;
  isMobile: boolean;
  hasAppointment: boolean;
  /** Sessão de uma recorrência: excluir e salvar perguntam o escopo antes. */
  isSeries?: boolean;
  /**
   * Estado real da confirmação por WhatsApp desta sessão. `null` some com o
   * aviso — é o que vale enquanto as configurações ainda estão carregando ou
   * quando não é uma criação.
   */
  whatsappConfirmation?: "sera-enviada" | "sem-telefone" | "desligada" | null;
  /** Equipamentos, lembretes e sala — fora do fluxo principal do modal. */
  onOpenOptions?: () => void;
}

export const AppointmentModalFooterActions: React.FC<AppointmentModalFooterActionsProps> = ({
  currentMode,
  isCreating,
  isUpdating,
  watchedStatus,
  onClose,
  onDelete,
  onEdit,
  onSave,
  onScheduleOnly,
  isMobile,
  hasAppointment,
  isSeries,
  whatsappConfirmation,
  onOpenOptions,
}) => {
  const isLoading = isCreating || isUpdating;

  return (
    <CustomModalFooter
      isMobile={isMobile}
      className="items-stretch flex-col-reverse gap-2 bg-white border-t border-slate-100 px-5 sm:px-6 py-3 sm:flex-row sm:items-center sm:justify-between"
    >
      {/* Lado esquerdo: ação destrutiva ou aviso, e o acesso a "Mais opções" */}
      <div className="flex w-full flex-wrap items-center justify-center gap-x-4 gap-y-2 sm:w-auto sm:justify-start">
        {currentMode === "edit" && hasAppointment ? (
          <Button
            type="button"
            variant="ghost"
            onClick={onDelete}
            className="w-full text-red-600 hover:text-red-700 hover:bg-red-50 sm:w-auto font-medium text-sm"
          >
            <Trash2 className="w-4 h-4 mr-2" />
            {isSeries ? "Excluir…" : "Excluir"}
          </Button>
        ) : whatsappConfirmation === "sera-enviada" ? (
          <span className="flex items-center gap-1.5 text-[11.5px] font-bold text-slate-500">
            <MessageCircle className="h-3.5 w-3.5" />
            Confirmação por WhatsApp será enviada ao paciente
          </span>
        ) : whatsappConfirmation === "sem-telefone" ? (
          <span className="flex items-center gap-1.5 text-[11.5px] font-bold text-amber-600">
            <PhoneOff className="h-3.5 w-3.5" />
            Paciente sem telefone — não haverá confirmação por WhatsApp
          </span>
        ) : whatsappConfirmation === "desligada" ? (
          <span className="flex items-center gap-1.5 text-[11.5px] font-bold text-slate-400">
            <PhoneOff className="h-3.5 w-3.5" />
            Confirmação por WhatsApp desligada nas configurações
          </span>
        ) : null}

        {onOpenOptions && currentMode !== "view" && (
          <button
            type="button"
            onClick={onOpenOptions}
            title="Equipamentos, lembretes e sala"
            className="flex h-8 shrink-0 items-center gap-1.5 rounded-[10px] border border-slate-200 px-2.5 text-[11px] font-extrabold tracking-wide text-slate-500 transition-colors hover:border-blue-300 hover:text-blue-600"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            MAIS OPÇÕES
          </button>
        )}
      </div>

      {/* Lado direito: ações primárias */}
      <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:justify-end">
        <Button
          type="button"
          variant="ghost"
          onClick={onClose}
          disabled={isLoading}
          className="w-full sm:w-auto text-slate-500 hover:text-slate-700 hover:bg-slate-50 text-sm"
        >
          {currentMode === "view" ? "Fechar" : "Cancelar"}
        </Button>

        {currentMode === "view" && hasAppointment && (
          <Button
            type="button"
            variant="default"
            onClick={onEdit}
            className="w-full sm:w-auto bg-blue-600 hover:bg-blue-700 text-white shadow-sm text-sm"
          >
            <Edit className="w-4 h-4 mr-2" />
            Editar
          </Button>
        )}

        {currentMode !== "view" && watchedStatus === "avaliacao" && (
          <Button
            type="button"
            variant="outline"
            disabled={isLoading}
            className="w-full min-w-[100px] sm:w-auto border-blue-100 text-blue-700 hover:bg-blue-50 text-sm"
            onClick={onScheduleOnly}
          >
            {isLoading ? (
              <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <Check className="w-4 h-4 mr-2" />
                Agendar
              </>
            )}
          </Button>
        )}

        {currentMode !== "view" && (
          <Button
            type="submit"
            form="appointment-form"
            disabled={isLoading}
            onClick={onSave}
            className={cn(
              "w-full min-w-[140px] sm:w-auto shadow-sm bg-blue-600 hover:bg-blue-700 text-white text-sm transition-all duration-200",
              isLoading && "opacity-80",
            )}
          >
            {isLoading ? (
              <span className="flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                {currentMode === "edit" ? "Salvando..." : "Criando..."}
              </span>
            ) : (
              <span className="flex items-center gap-2">
                {watchedStatus === "avaliacao" ? (
                  <Play className="w-4 h-4" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
                {watchedStatus === "avaliacao"
                  ? "Iniciar Avaliação"
                  : currentMode === "edit"
                    ? "Salvar Alterações"
                    : "Confirmar Agendamento"}
              </span>
            )}
          </Button>
        )}
      </div>
    </CustomModalFooter>
  );
};
