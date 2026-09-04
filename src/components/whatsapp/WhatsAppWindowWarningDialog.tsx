import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  AlertCircle,
  Clock3,
  ExternalLink,
  LayoutTemplate,
  Send,
  UserPlus,
} from "lucide-react";
import type { WhatsAppWindowStatus } from "@/lib/whatsappWindow";
import { formatBrazilPhone } from "@/lib/phone";

interface WhatsAppWindowWarningDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  status: WhatsAppWindowStatus;
  messagePreview: string;
  contactName?: string;
  contactPhone?: string;
  onSendFreeText: (rememberSession: boolean) => void;
  onSendTemplate: (rememberSession: boolean) => void;
  templateName?: string;
  sending?: boolean;
}

export function WhatsAppWindowWarningDialog({
  open,
  onOpenChange,
  status,
  messagePreview,
  contactName,
  contactPhone,
  onSendFreeText,
  onSendTemplate,
  templateName = "reengajamento",
  sending = false,
}: WhatsAppWindowWarningDialogProps) {
  const [rememberSession, setRememberSession] = useState(false);

  const cleanPhone = (contactPhone || "").replace(/\D/g, "");
  const formattedPhone = cleanPhone ? formatBrazilPhone(cleanPhone) : "";

  const handleOpenWhatsAppDirect = () => {
    if (!cleanPhone) return;
    const directUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(messagePreview)}`;
    window.open(directUrl, "_blank", "noopener,noreferrer");
    onOpenChange(false);
  };

  const isNew = status.isNewContact;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg p-6 bg-card text-card-foreground border-border shadow-xl">
        <DialogHeader className="space-y-3">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                isNew
                  ? "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300"
                  : "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300"
              }`}
            >
              {isNew ? (
                <UserPlus className="h-6 w-6" />
              ) : (
                <Clock3 className="h-6 w-6" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider ${
                    isNew
                      ? "bg-blue-100 text-blue-800 dark:bg-blue-900/60 dark:text-blue-200"
                      : "bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200"
                  }`}
                >
                  {isNew ? "Novo Contato" : "Janela de 24h Fechada"}
                </span>
                {formattedPhone && (
                  <span className="text-xs text-muted-foreground font-mono">
                    {formattedPhone}
                  </span>
                )}
              </div>
              <DialogTitle className="text-lg font-bold mt-1 text-foreground">
                {isNew
                  ? "Primeiro contato com este número"
                  : "Janela de atendimento de 24h expirada"}
              </DialogTitle>
            </div>
          </div>

          <DialogDescription className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            {isNew ? (
              <>
                Você está iniciando uma conversa com um número novo{" "}
                {contactName ? `(${contactName}) ` : ""}que ainda não respondeu à
                clínica. Pelas políticas oficiais da Meta, o primeiro contato
                normalmente requer um <strong>modelo (template) aprovado</strong>{" "}
                para garantir a entrega.
              </>
            ) : (
              <>
                A última mensagem deste contato foi há mais de 24 horas
                {status.hoursSinceLastInbound
                  ? ` (cerca de ${status.hoursSinceLastInbound}h atrás)`
                  : ""}
                . Fora da janela de 24h, a Meta bloqueia o recebimento de textos
                livres (erro 131047).
              </>
            )}
          </DialogDescription>
        </DialogHeader>

        {/* Alerta explicativo */}
        <div className="rounded-lg border border-amber-200/80 bg-amber-50/70 dark:border-amber-900/50 dark:bg-amber-950/20 p-3 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
          <div className="space-y-1">
            <p className="font-semibold">O que você gostaria de fazer?</p>
            <p className="text-[11px] text-amber-800/90 dark:text-amber-300/80">
              Você pode enviar o texto digitado diretamente pela API, usar um
              modelo oficial aprovado pela Meta ou abrir a conversa direto no
              WhatsApp Web sem qualquer restrição de API.
            </p>
          </div>
        </div>

        {/* Prévia do texto digitado */}
        {messagePreview.trim() && (
          <div className="space-y-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Sua mensagem digitada:
            </span>
            <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs sm:text-[13px] text-foreground font-normal max-h-28 overflow-y-auto whitespace-pre-wrap break-words">
              {messagePreview}
            </div>
          </div>
        )}

        {/* Opções de Envio */}
        <div className="space-y-2 pt-1">
          {/* Opção 1: Enviar como texto livre mesmo assim */}
          <button
            type="button"
            onClick={() => onSendFreeText(rememberSession)}
            disabled={sending}
            className="w-full flex items-center justify-between gap-3 p-3 rounded-xl border border-border bg-card hover:bg-secondary/70 transition-all text-left group disabled:opacity-50"
          >
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0 group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                <Send className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs sm:text-sm font-bold text-foreground">
                  Enviar como texto livre mesmo assim
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Envia o texto digitado diretamente via API oficial da Meta.
                </p>
              </div>
            </div>
            <span className="text-[11px] font-semibold text-primary shrink-0 hidden sm:inline">
              Enviar livre →
            </span>
          </button>

          {/* Opção 2: Enviar modelo oficial (Template) */}
          <button
            type="button"
            onClick={() => onSendTemplate(rememberSession)}
            disabled={sending}
            className="w-full flex items-center justify-between gap-3 p-3 rounded-xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/20 hover:bg-emerald-100/50 dark:hover:bg-emerald-950/40 transition-all text-left group disabled:opacity-50"
          >
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <LayoutTemplate className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs sm:text-sm font-bold text-emerald-950 dark:text-emerald-100">
                  Enviar modelo aprovado da Meta
                </p>
                <p className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80">
                  Garante 100% de entrega (modelo:{" "}
                  <code className="font-mono text-[10px]">{templateName}</code>).
                </p>
              </div>
            </div>
            <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 shrink-0 hidden sm:inline">
              Enviar modelo →
            </span>
          </button>

          {/* Opção 3: Abrir no WhatsApp Web */}
          {cleanPhone && (
            <button
              type="button"
              onClick={handleOpenWhatsAppDirect}
              disabled={sending}
              className="w-full flex items-center justify-between gap-3 p-3 rounded-xl border border-border bg-card hover:bg-secondary/70 transition-all text-left group disabled:opacity-50"
            >
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-lg bg-muted text-foreground flex items-center justify-center shrink-0 group-hover:bg-foreground group-hover:text-background transition-colors">
                  <ExternalLink className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs sm:text-sm font-bold text-foreground">
                    Abrir no WhatsApp Web / Celular
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Abre a conversa no WhatsApp Web com o texto pronto para envio
                    sem limites da API.
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-semibold text-muted-foreground shrink-0 hidden sm:inline">
                Abrir Web ↗
              </span>
            </button>
          )}
        </div>

        {/* Opção de não perguntar novamente e Cancelar */}
        <DialogFooter className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 border-t border-border mt-2">
          <label className="flex items-center gap-2 cursor-pointer select-none text-xs text-muted-foreground hover:text-foreground transition-colors self-start sm:self-center">
            <Checkbox
              checked={rememberSession}
              onCheckedChange={(checked) => setRememberSession(Boolean(checked))}
            />
            <span>Não perguntar novamente nesta sessão</span>
          </label>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={sending}
            className="text-xs text-muted-foreground hover:text-foreground self-end sm:self-auto"
          >
            Cancelar e continuar editando
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
