import React from "react";
import { Trash2, EyeOff, AlertCircle, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { Message } from "@/services/whatsapp-api";

interface DeleteMessageDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  message: Message | null;
  onConfirm: (scope: "local" | "everyone") => Promise<void> | void;
  isDeleting?: boolean;
}

const WHATSAPP_DELETE_WINDOW_MS = 60 * 60 * 60 * 1000; // 60 horas (216.000.000 ms)

export const DeleteMessageDialog: React.FC<DeleteMessageDialogProps> = ({
  open,
  onOpenChange,
  message,
  onConfirm,
  isDeleting = false,
}) => {
  if (!message) return null;

  const isOutbound = message.direction === "outbound";
  const msgTime = message.timestamp ? new Date(message.timestamp).getTime() : Date.now();
  const isWithinWindow =
    message.canDeleteForEveryone !== false &&
    Date.now() - msgTime <= WHATSAPP_DELETE_WINDOW_MS;

  const canDeleteForEveryone =
    isOutbound &&
    (message.canDeleteForEveryone === true ||
      (message.canDeleteForEveryone !== false && isWithinWindow));

  const isExpiredForEveryone = isOutbound && !canDeleteForEveryone;

  const messagePreview =
    typeof message.content === "string"
      ? message.content.slice(0, 100) + (message.content.length > 100 ? "…" : "")
      : "[Mensagem com anexo ou modelo]";

  return (
    <Dialog open={open} onOpenChange={(val) => !isDeleting && onOpenChange(val)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2.5 text-destructive mb-1">
            <div className="rounded-full bg-destructive/10 p-2">
              <Trash2 className="h-5 w-5" />
            </div>
            <DialogTitle className="text-lg font-bold text-foreground">
              Apagar mensagem?
            </DialogTitle>
          </div>
          <DialogDescription className="text-sm text-muted-foreground">
            Escolha como deseja excluir esta mensagem. Esta ação não pode ser desfeita.
          </DialogDescription>
        </DialogHeader>

        {messagePreview && (
          <div className="my-2 rounded-xl border border-border/70 bg-muted/30 p-3 text-xs italic text-muted-foreground line-clamp-2">
            &ldquo;{messagePreview}&rdquo;
          </div>
        )}

        {isExpiredForEveryone && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-500/20 bg-amber-500/10 p-2.5 text-xs text-amber-700 dark:text-amber-400">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>O prazo do WhatsApp para apagar para todos (~60h) já expirou.</span>
          </div>
        )}

        {!isOutbound && (
          <div className="flex items-center gap-2 rounded-xl border border-border/60 bg-muted/20 p-2.5 text-xs text-muted-foreground">
            <EyeOff className="h-4 w-4 shrink-0" />
            <span>Mensagens recebidas podem ser apagadas apenas do histórico do seu atendimento.</span>
          </div>
        )}

        <DialogFooter className="flex-col sm:flex-col gap-2 mt-4">
          {canDeleteForEveryone && (
            <Button
              type="button"
              variant="destructive"
              className="w-full justify-center gap-2 font-semibold"
              onClick={() => onConfirm("everyone")}
              disabled={isDeleting}
            >
              {isDeleting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
              Apagar para todos
            </Button>
          )}

          <Button
            type="button"
            variant={canDeleteForEveryone ? "outline" : "destructive"}
            className="w-full justify-center gap-2 font-medium"
            onClick={() => onConfirm("local")}
            disabled={isDeleting}
          >
            {isDeleting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <EyeOff className="h-4 w-4" />
            )}
            Apagar para mim
          </Button>

          <Button
            type="button"
            variant="ghost"
            className="w-full justify-center font-normal text-muted-foreground"
            onClick={() => onOpenChange(false)}
            disabled={isDeleting}
          >
            Cancelar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
