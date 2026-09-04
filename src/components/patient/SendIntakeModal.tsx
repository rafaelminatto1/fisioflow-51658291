import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useGenerateIntakeToken } from "@/hooks/usePatientIntake";
import {
  Check,
  Copy,
  ExternalLink,
  Loader2,
  MessageCircle,
  QrCode,
  Send,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";

interface SendIntakeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientId: string;
  patientName: string;
  patientPhone?: string | null;
}

export function SendIntakeModal({
  open,
  onOpenChange,
  patientId,
  patientName,
  patientPhone,
}: SendIntakeModalProps) {
  const generateTokenMutation = useGenerateIntakeToken();
  const [intakeUrl, setIntakeUrl] = useState<string>("");
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState(false);

  useEffect(() => {
    if (open && !intakeUrl) {
      void handleGenerate();
    }
  }, [open]);

  const handleGenerate = async () => {
    try {
      const res = await generateTokenMutation.mutateAsync({
        patient_id: patientId,
        patient_name: patientName,
        phone: patientPhone || undefined,
      });

      if (res?.url) {
        const full = `${window.location.origin}${res.url}`;
        setIntakeUrl(full);
      }
    } catch {
      toast.error("Erro ao gerar link da ficha de triagem.");
    }
  };

  const getWhatsAppMessage = () => {
    const firstName = patientName.split(" ")[0];
    return `Olá ${firstName}! Para personalizarmos seu atendimento na Activity Fisioterapia, por favor preencha sua ficha rápida de cadastro e mapa de dor (leva apenas 2 minutos):\n\n🔗 ${intakeUrl}\n\nCaso tenha exames de imagem recentes (Ressonância, Raio-X), traga-os na sua consulta. Estamos ansiosos para te receber! 😊`;
  };

  const handleCopyLink = () => {
    if (!intakeUrl) return;
    navigator.clipboard.writeText(intakeUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
    toast.success("Link da ficha copiado para a área de transferência!");
  };

  const handleCopyMessage = () => {
    const msg = getWhatsAppMessage();
    navigator.clipboard.writeText(msg);
    setCopiedMsg(true);
    setTimeout(() => setCopiedMsg(false), 2000);
    toast.success("Mensagem formatada copiada!");
  };

  const handleOpenWhatsApp = () => {
    const msg = getWhatsAppMessage();
    const cleanPhone = (patientPhone || "").replace(/\D/g, "");
    const targetPhone = cleanPhone.startsWith("55") ? cleanPhone : `55${cleanPhone}`;

    if (cleanPhone.length >= 10) {
      window.open(
        `https://wa.me/${targetPhone}?text=${encodeURIComponent(msg)}`,
        "_blank",
        "noopener,noreferrer",
      );
    } else {
      window.open(
        `https://wa.me/?text=${encodeURIComponent(msg)}`,
        "_blank",
        "noopener,noreferrer",
      );
    }
    toast.success("Abrindo WhatsApp...");
  };

  const qrCodeUrl = intakeUrl
    ? `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(intakeUrl)}`
    : "";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md rounded-3xl p-6">
        <DialogHeader className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-cyan-700 bg-cyan-50 w-fit px-2.5 py-0.5 rounded-full border border-cyan-200">
            <QrCode className="h-3.5 w-3.5" /> Admissão Digital
          </div>
          <DialogTitle className="text-lg font-bold text-slate-900">
            Enviar Ficha Cadastral & Mapa de Dor
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            Envie para <strong>{patientName}</strong> preencher no celular antes da consulta.
          </DialogDescription>
        </DialogHeader>

        {generateTokenMutation.isPending && !intakeUrl ? (
          <div className="py-8 flex flex-col items-center justify-center gap-2 text-slate-500">
            <Loader2 className="h-6 w-6 animate-spin text-cyan-600" />
            <span className="text-xs font-medium">Gerando link seguro de triagem...</span>
          </div>
        ) : (
          <div className="space-y-4 py-2">
            {/* Input com Link Exclusivo */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Link Direto da Ficha:</label>
              <div className="flex items-center gap-2">
                <Input
                  value={intakeUrl}
                  readOnly
                  className="h-10 text-xs rounded-xl bg-slate-50 border-slate-200 select-all"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCopyLink}
                  className="h-10 px-3 rounded-xl shrink-0 gap-1.5 text-xs font-semibold"
                >
                  {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedLink ? "Copiado" : "Copiar"}
                </Button>
              </div>
            </div>

            {/* Ações de Envio WhatsApp & Abertura */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <Button
                type="button"
                onClick={handleOpenWhatsApp}
                className="h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs gap-2 shadow-xs"
              >
                <MessageCircle className="h-4 w-4" />
                Enviar no WhatsApp
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={handleCopyMessage}
                className="h-11 rounded-xl border-slate-200 text-slate-700 font-semibold text-xs gap-1.5 hover:bg-slate-50"
              >
                {copiedMsg ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                {copiedMsg ? "Mensagem Copiada" : "Copiar Mensagem"}
              </Button>
            </div>

            {/* QR Code para Preenchimento Presencial no Balcão */}
            {qrCodeUrl && (
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 flex items-center gap-4">
                <img
                  src={qrCodeUrl}
                  alt="QR Code da Ficha de Triagem"
                  className="w-20 h-20 rounded-xl bg-white p-1 border border-slate-200 shadow-xs shrink-0"
                />
                <div className="space-y-1 text-xs">
                  <span className="font-bold text-slate-800 flex items-center gap-1">
                    <QrCode className="h-3.5 w-3.5 text-cyan-600" /> Paciente na recepção?
                  </span>
                  <p className="text-[11px] text-slate-500 leading-tight">
                    Peça para ele apontar a câmera do celular para este QR Code para preencher agora mesmo.
                  </p>
                  <button
                    type="button"
                    onClick={() => window.open(intakeUrl, "_blank")}
                    className="text-[11px] text-cyan-700 hover:underline font-bold flex items-center gap-1 pt-0.5"
                  >
                    Ou abrir ficha nesta tela <ExternalLink className="h-3 w-3" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
            className="w-full text-xs text-slate-500"
          >
            Fechar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
