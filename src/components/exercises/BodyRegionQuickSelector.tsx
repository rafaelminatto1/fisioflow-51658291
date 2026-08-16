import React from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  Activity,
  Layers,
  Sparkles,
} from "lucide-react";

export interface BodyRegionOption {
  id: string;
  label: string;
  iconText: string;
  matches: string[];
}

export const QUICK_BODY_REGIONS: BodyRegionOption[] = [
  { id: "all", label: "Todos", iconText: "✨", matches: [] },
  { id: "ombro", label: "Ombro", iconText: "💪", matches: ["Ombro", "Ombros", "Manguito Rotador", "Escápula", "Deltoide"] },
  { id: "joelho", label: "Joelho", iconText: "🦵", matches: ["Joelho", "Joelhos", "Patela", "Quadríceps", "Isquiotibiais"] },
  { id: "coluna", label: "Coluna & Tronco", iconText: "🧘", matches: ["Coluna", "Coluna Lombar", "Coluna Cervical", "Coluna Torácica", "Tronco", "Core"] },
  { id: "quadril", label: "Quadril & Glúteo", iconText: "🦿", matches: ["Quadril", "Glúteo", "Pelve", "Pélvis", "Adutores"] },
  { id: "tornozelo", label: "Tornozelo & Pé", iconText: "🦶", matches: ["Tornozelo", "Pé", "Panturrilha", "Tendão de Aquiles", "Fáscia Plantar"] },
  { id: "cotovelo_punho", label: "Cotovelo & Punho", iconText: "🦾", matches: ["Cotovelo", "Punho", "Mão", "Antebraço"] },
  { id: "cervical", label: "Cervical", iconText: "🦴", matches: ["Cervical", "Pescoço", "Trapézio"] },
];

interface BodyRegionQuickSelectorProps {
  selectedRegionId: string;
  onSelectRegion: (region: BodyRegionOption) => void;
  regionCounts?: Record<string, number>;
  className?: string;
}

export const BodyRegionQuickSelector: React.FC<BodyRegionQuickSelectorProps> = ({
  selectedRegionId,
  onSelectRegion,
  regionCounts = {},
  className,
}) => {
  return (
    <div className={cn("w-full overflow-x-auto pb-1.5 scrollbar-none", className)}>
      <div className="flex items-center gap-1.5 min-w-max">
        {QUICK_BODY_REGIONS.map((region) => {
          const isSelected = selectedRegionId === region.id;
          const count = regionCounts[region.id];

          return (
            <Button
              key={region.id}
              type="button"
              variant={isSelected ? "default" : "outline"}
              size="sm"
              onClick={() => onSelectRegion(region)}
              className={cn(
                "h-8 px-3 text-xs gap-1.5 rounded-full font-medium transition-all select-none border-border/80",
                isSelected
                  ? "bg-brand-blue text-white font-semibold shadow-xs hover:bg-brand-blue/90"
                  : "bg-card hover:bg-muted/60 text-muted-foreground hover:text-foreground"
              )}
            >
              <span className="text-sm leading-none" aria-hidden="true">
                {region.iconText}
              </span>
              <span>{region.label}</span>
              {typeof count === "number" && (
                <Badge
                  variant="secondary"
                  className={cn(
                    "ml-0.5 h-4 min-w-4 px-1 text-[10px] font-bold rounded-full",
                    isSelected
                      ? "bg-white/20 text-white"
                      : "bg-muted text-muted-foreground"
                  )}
                >
                  {count}
                </Badge>
              )}
            </Button>
          );
        })}
      </div>
    </div>
  );
};
