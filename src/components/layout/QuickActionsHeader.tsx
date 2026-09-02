import React from "react";
import { Button } from "@/components/ui/button";
import { Calendar, Mic, Target } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";

export const QuickActionsHeader = ({ className }: { className?: string }) => {
  const navigate = useNavigate();

  return (
    <div
      className={cn(
        "flex items-center gap-1.5 bg-card p-1 rounded-xl border border-border shadow-sm transition-all",
        className
      )}
    >
      <Button
        variant="ghost"
        size="sm"
        onClick={() => navigate("/agenda")}
        className="h-8 px-2.5 text-xs font-bold text-foreground hover:bg-muted hover:text-primary rounded-lg transition-all"
        title="Ir para a Agenda Rapidamente"
      >
        <Calendar className="h-3.5 w-3.5 mr-1 text-primary" />
        <span className="hidden sm:inline">+ Agenda</span>
      </Button>
      
      <Button
        variant="ghost"
        size="sm"
        onClick={() => navigate("/evolucao-clinica")}
        className="h-8 px-2.5 text-xs font-bold text-foreground hover:bg-muted hover:text-primary rounded-lg transition-all"
        title="Nova Evolução de Paciente (SOAP / Voz)"
      >
        <Mic className="h-3.5 w-3.5 mr-1 text-primary" />
        <span className="hidden sm:inline">Evolução</span>
      </Button>

      <Button
        variant="ghost"
        size="sm"
        onClick={() => navigate("/inteligencia")}
        className="h-8 px-2.5 text-xs font-bold text-foreground hover:bg-muted hover:text-primary rounded-lg transition-all"
        title="AI Studio & Central de Inteligência"
      >
        <Target className="h-3.5 w-3.5 mr-1 text-primary" />
        <span className="hidden sm:inline">IA Studio</span>
      </Button>
    </div>
  );
};
