import React from "react";
import { CalendarPlus, Edit3, Eye, X } from "lucide-react";
import { CustomModalHeader, CustomModalTitle } from "@/components/ui/custom-modal";

interface AppointmentModalHeaderProps {
  currentMode: "create" | "edit" | "view";
  onClose: () => void;
}

// Sem o nome da clinica: o subtitulo era fixo em "Mooca Fisio" e aparecia assim
// para organizacoes com outra marca. O app ainda nao expoe o nome da
// organizacao logada, entao o subtitulo so diz o que e sempre verdade.
const MODE_CONFIG = {
  view: {
    label: "Detalhes do Agendamento",
    subtitle: "Sessão de fisioterapia",
    icon: Eye,
  },
  edit: {
    label: "Editar Agendamento",
    subtitle: "Sessão de fisioterapia",
    icon: Edit3,
  },
  create: {
    label: "Novo Agendamento",
    subtitle: "Sessão de fisioterapia",
    icon: CalendarPlus,
  },
} as const;

export const AppointmentModalHeader: React.FC<AppointmentModalHeaderProps> = ({
  currentMode,
  onClose,
}) => {
  const config = MODE_CONFIG[currentMode];
  const Icon = config.icon;

  return (
    // Sem `onClose`: o X do CustomModal e flutuante e caia por cima do que este
    // cabecalho desenha no canto. Aqui ele e um item da propria linha, como no
    // design, e o modal desliga o dele via `hideCloseButton`.
    <CustomModalHeader className="shrink-0 border-b border-slate-100 bg-white px-5 py-4 sm:px-6">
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
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar"
          className="ml-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-slate-200 bg-white text-slate-400 transition-colors hover:border-slate-300 hover:text-slate-600"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </CustomModalHeader>
  );
};
