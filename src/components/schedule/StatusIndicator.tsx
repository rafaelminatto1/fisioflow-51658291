import React, { useEffect, useMemo, useState } from "react";
import { useIsFetching, useQueryClient } from "@tanstack/react-query";
import { toLocalYMD } from "@/lib/date-utils";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Circle, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

/** Threshold (ms) after which cached data is considered stale. */
const STALE_THRESHOLD_MS = 60_000;

export interface StatusIndicatorProps {
  currentDate: Date;
  viewType: "day" | "week" | "month";
  filters?: {
    status?: string[];
    types?: string[];
    therapists?: string[];
    patient?: string;
  };
  /** Optional extra classes applied to the root wrapper. */
  className?: string;
}

type DataStatus = "fresh" | "stale" | "loading";

/**
 * Displays a colored dot indicating how fresh the schedule data is.
 *
 * - 🟢 Green  — data updated within the last minute.
 * - 🔴 Red    — data is older than 1 minute (stale). Click to refetch.
 * - 🔄 Spin   — actively fetching or updating data.
 * - ⚪ Gray   — no data in cache yet (loading / first fetch).
 */
export const StatusIndicator = React.memo<StatusIndicatorProps>(
  ({ currentDate, viewType, filters, className }) => {
    const queryClient = useQueryClient();
    const [currentTime, setCurrentTime] = useState(Date.now());

    const queryKey = useMemo(
      () => [
        "schedule-appointments",
        toLocalYMD(currentDate),
        viewType,
        filters?.status,
        filters?.types,
        filters?.therapists,
        filters?.patient,
      ],
      [currentDate, viewType, filters],
    );

    // Track active fetching state
    const isFetchingCount = useIsFetching({ queryKey });
    const isFetching = isFetchingCount > 0;

    // Periodic tick every 15s to update stale state automatically
    useEffect(() => {
      const interval = setInterval(() => {
        setCurrentTime(Date.now());
      }, 15_000);
      return () => clearInterval(interval);
    }, []);

    const { status, updatedAtLabel } = useMemo(() => {
      const state = queryClient.getQueryState(queryKey);

      if (!state || !state.dataUpdatedAt) {
        return { status: "loading" as DataStatus, updatedAtLabel: null };
      }

      const isStale = currentTime - state.dataUpdatedAt > STALE_THRESHOLD_MS;
      const label = format(new Date(state.dataUpdatedAt), "HH:mm:ss", {
        locale: ptBR,
      });

      return {
        status: (isStale ? "stale" : "fresh") as DataStatus,
        updatedAtLabel: label,
      };
    }, [queryClient, queryKey, currentTime]);

    const handleRefetch = () => {
      if (isFetching) return;
      queryClient.invalidateQueries({ queryKey });
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        handleRefetch();
      }
    };

    const dotClass = {
      fresh: "text-green-500",
      stale: "text-red-500 animate-pulse",
      loading: "text-muted-foreground",
    }[status];

    const ariaLabel = isFetching
      ? "Sincronizando agenda..."
      : status === "stale"
        ? `Dados desatualizados. Última atualização: ${updatedAtLabel ?? "N/A"}. Clique para atualizar agora.`
        : status === "fresh"
          ? `Agenda atualizada às ${updatedAtLabel}. Clique para atualizar.`
          : "Carregando dados da agenda";

    const tooltipText = isFetching
      ? "Sincronizando agenda com o servidor..."
      : status === "loading"
        ? "Carregando agenda..."
        : status === "stale"
          ? `Última atualização: ${updatedAtLabel} (desatualizado). Clique para atualizar.`
          : `Última atualização: ${updatedAtLabel}. Clique para sincronizar.`;

    return (
      <TooltipProvider delayDuration={300}>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={handleRefetch}
              onKeyDown={handleKeyDown}
              disabled={isFetching}
              role="button"
              aria-label={ariaLabel}
              aria-live="polite"
              className={cn(
                "flex items-center justify-center w-5 h-5 rounded-md transition-colors",
                "hover:bg-muted/80 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring cursor-pointer",
                isFetching && "cursor-wait opacity-70",
                className,
              )}
            >
              {isFetching ? (
                <Loader2
                  className="w-3 h-3 text-primary animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <Circle
                  className={cn("w-2.5 h-2.5 fill-current", dotClass)}
                  aria-hidden="true"
                />
              )}
            </button>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="text-xs">
            {tooltipText}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  },
);

StatusIndicator.displayName = "StatusIndicator";

