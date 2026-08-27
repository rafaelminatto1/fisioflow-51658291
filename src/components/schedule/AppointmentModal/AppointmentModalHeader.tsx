import React from "react";
import { CalendarPlus, Edit3, Eye, SlidersHorizontal } from "lucide-react";
import { CustomModalHeader, CustomModalTitle } from "@/components/ui/custom-modal";

interface AppointmentModalHeaderProps {
  currentMode: "create" | "edit" | "view";
  onClose: () => void;
  onOpenOptions?: () => void;
}

const MODE_CONFIG = {
  view: {
    label: "Detalhes do Agendamento",
    subtitle: "Sessão de fisioterapia · Mooca Fisio",
    icon: Eye,
  },
  edit: {
    label: "Editar Agendamento",
    subtitle: "Sessão de fisioterapia · Mooca Fisio",
    icon: Edit3,
  },
  create: {
    label: "Novo Agendamento",
    subtitle: "Sessão de fisioterapia · Mooca Fisio",
    icon: CalendarPlus,
  },
} as const;

export const AppointmentModalHeader: React.FC<AppointmentModalHeaderProps> = ({
  currentMode,
  onClose,
  onOpenOptions,
}) => {
  const config = MODE_CONFIG[currentMode];
  const Icon = config.icon;

  return (
    <CustomModalHeader
      onClose={onClose}
      className="shrink-0 border-b border-slate-100 bg-white px-5 py-4 sm:px-6"
    >
      <div className="flex w-full items-center gap-3">
        <div className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[11px] bg-blue-50 text-blue-600">
          <Icon className="h-[19px] w-[19px]" />
        </div>
        <div className="flex min-w-0 flex-col">
          <CustomModalTitle className="truncate text-base font-extrabold leading-tight tracking-tight text-slate-800 sm:text-xl">
            {config.label}
          </CustomModalTitle>
          <span className="mt-0.5 truncate text-xs font-semibold text-slate-500">
            {config.subtitle}
          </span>
        </div>
        {onOpenOptions && (
          <button
            type="button"
            onClick={onOpenOptions}
            aria-label="Mais opções da sessão"
            title="Equipamentos, lembretes e sala"
            className="ml-auto flex h-8 shrink-0 items-center gap-1.5 rounded-[10px] border border-slate-200 px-2.5 text-[11px] font-extrabold tracking-wide text-slate-500 transition-colors hover:border-blue-300 hover:text-blue-600 md:mr-12"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            MAIS OPÇÕES
          </button>
        )}
      </div>
    </CustomModalHeader>
  );
};
