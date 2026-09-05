import { memo } from "react";
import { RotateCw, Check, CloudOff } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SyncStatusState {
  isSyncing: boolean;
  progress: number;
  statusText?: string;
  newCount?: number;
  isOffline?: boolean;
  onRetry?: () => void;
}

export const InboxSyncBar = memo(function InboxSyncBar({
  isSyncing,
  progress,
  statusText,
  newCount = 0,
  isOffline = false,
  onRetry,
}: SyncStatusState) {
  if (!isSyncing && !isOffline && progress < 100) {
    return null;
  }

  const isCompleted = !isSyncing && progress >= 100;

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "relative overflow-hidden border-b transition-all duration-300",
        isOffline
          ? "border-amber-500/30 bg-amber-500/10 text-amber-900 dark:text-amber-200"
          : isCompleted
            ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200"
            : "border-primary/20 bg-primary/10 text-foreground",
      )}
    >
      <div className="flex items-center justify-between px-3.5 py-1.5 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          {isOffline ? (
            <CloudOff className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
          ) : isCompleted ? (
            <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <RotateCw className="h-3.5 w-3.5 shrink-0 animate-spin text-primary" />
          )}

          <span className="truncate font-medium text-[11px]">
            {isOffline
              ? "Modo offline • Usando mensagens do cache"
              : isCompleted
                ? newCount > 0
                  ? `${newCount} nova${newCount > 1 ? "s" : ""} mensagem${newCount > 1 ? "s" : ""} baixada${newCount > 1 ? "s" : ""}`
                  : "Mensagens sincronizadas"
                : statusText || "Baixando mensagens recentes..."}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0 ml-2">
          {isOffline && onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 underline hover:no-underline"
            >
              Reconectar
            </button>
          )}

          {!isOffline && (
            <span className="text-[11px] font-mono font-semibold tabular-nums text-muted-foreground">
              {Math.min(100, Math.max(0, Math.round(progress)))}%
            </span>
          )}
        </div>
      </div>

      {/* Barra de progresso visual estilo WhatsApp Desktop */}
      {!isOffline && (
        <div className="h-1 w-full bg-muted/40">
          <div
            className={cn(
              "h-full transition-all duration-300 ease-out",
              isCompleted
                ? "bg-emerald-600 dark:bg-emerald-500"
                : "bg-primary",
            )}
            style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
          />
        </div>
      )}
    </div>
  );
});
