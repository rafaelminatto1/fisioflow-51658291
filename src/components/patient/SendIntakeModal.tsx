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
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useGenerateIntakeToken } from "@/hooks/usePatientIntake";
import {
  Check,
  Copy,
  ExternalLink,
  Loader2,
  MessageCircle,
  Tablet,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface SendIntakeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientId?: string;
  patientName?: string;
  patientPhone?: string | null;
}

export function SendIntakeModal({
  open,
  onOpenChange,
  patientId,
  patientName = "",
  patientPhone = "",
}: SendIntakeModalProps) {
  const generateTokenMutation = useGenerateIntakeToken();
  const [intakeUrl, setIntakeUrl] = useState<string>("");
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState(false);

  // Layout selecionado (persistido no localStorage)
  const [selectedLayout, setSelectedLayout] = useState<"focus" | "classic">(() => {
    return (typeof window !== "undefined"
      ? (localStorage.getItem("fisioflow_intake_default_layout") as "focus" | "classic")
      : null) || "focus";
  });

  // Estados para quando o paciente ainda NÃO estiver criado
  const [customName, setCustomName] = useState(patientName);
  const [customPhone, setCustomPhone] = useState(patientPhone || "");

  const handleGenerate = React.useCallback(async (nameToUse?: string, phoneToUse?: string) => {
    try {
      const res = await generateTokenMutation.mutateAsync({
        patient_id: patientId || undefined,
        patient_name: (nameToUse ?? customName)?.trim() || undefined,
        phone: (phoneToUse ?? customPhone)?.trim() || undefined,
        layout: selectedLayout,
      });

      if (res?.url) {
        const full = `${window.location.origin}${res.url}`;
        setIntakeUrl(full);
      }
    } catch {
      toast.error("Erro ao gerar link da ficha de triagem.");
    }
  }, [customName, customPhone, generateTokenMutation, patientId, selectedLayout]);

  // Sincroniza props quando abertas
  useEffect(() => {
    if (open) {
      setCustomName(patientName);
      setCustomPhone(patientPhone || "");
      setIntakeUrl("");
      void handleGenerate(patientName, patientPhone || "");
    }
  }, [open, patientId, patientName, patientPhone, handleGenerate]);

  const getFinalIntakeUrl = () => {
    if (!intakeUrl) return "";
    const base = intakeUrl.split("?")[0];
    return `${base}?layout=${selectedLayout}`;
  };

  const getTargetName = () => {
    return (patientName || customName || "").trim();
  };

  const getTargetPhone = () => {
    return (patientPhone || customPhone || "").trim();
  };

  const getWhatsAppMessage = () => {
    const targetName = getTargetName();
    const firstName = targetName ? targetName.split(" ")[0] : "";
    const greeting = firstName ? `Olá, ${firstName}!` : "Olá!";
    const finalUrl = getFinalIntakeUrl();
    return `${greeting} Para agilizar seu atendimento na Activity Fisioterapia e personalizarmos sua avaliação, por favor preencha sua ficha rápida de cadastro e mapa de dor inicial (leva apenas 2 minutos):\n\n🔗 ${finalUrl}\n\nCaso você tenha exames de imagem recentes (Ressonância, Raio-X), traga-os na sua consulta. Estamos prontos para te receber! 😊`;
  };

  const handleOpenTablet = () => {
    const finalUrl = getFinalIntakeUrl();
    if (!finalUrl) return;
    window.open(finalUrl, "_blank", "noopener,noreferrer");
    toast.success("Ficha aberta para preenchimento no tablet!");
  };

  const handleCopyLink = () => {
    const finalUrl = getFinalIntakeUrl();
    if (!finalUrl) return;
    navigator.clipboard.writeText(finalUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
    toast.success("Link copiado para a área de transferência!");
  };

  const handleCopyMessage = () => {
    const msg = getWhatsAppMessage();
    navigator.clipboard.writeText(msg);
    setCopiedMsg(true);
    setTimeout(() => setCopiedMsg(false), 2000);
    toast.success("Mensagem completa copiada para envio!");
  };

  const handleOpenWhatsApp = () => {
    const msg = getWhatsAppMessage();
    const rawPhone = getTargetPhone().replace(/\D/g, "");

    if (rawPhone.length >= 10) {
      const targetPhone = rawPhone.startsWith("55") ? rawPhone : `55${rawPhone}`;
      window.open(
        `https://wa.me/${targetPhone}?text=${encodeURIComponent(msg)}`,
        "_blank",
        "noopener,noreferrer",
      );
    } else {
      // Abre o WhatsApp para o usuário escolher para quem enviar
      window.open(
        `https://wa.me/?text=${encodeURIComponent(msg)}`,
        "_blank",
        "noopener,noreferrer",
      );
    }
    toast.success("Abrindo WhatsApp...");
  };

  const isExistingPatient = Boolean(patientId);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg rounded-3xl p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl">
        <DialogHeader className="space-y-1.5 text-left">
          <div className="flex items-center gap-2">
            <Badge
              variant="outline"
              className="text-xs font-bold text-cyan-700 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/50 border-cyan-200 dark:border-cyan-800 gap-1.5"
            >
              <Tablet className="h-3.5 w-3.5 text-cyan-600" />
              {isExistingPatient ? "Paciente Cadastrado" : "Novo Paciente / Recepção"}
            </Badge>
          </div>
          <DialogTitle className="text-lg font-bold text-slate-900 dark:text-white">
            {isExistingPatient
              ? `Ficha Cadastral & Mapa de Dor: ${patientName}`
              : "Nova Ficha Cadastral & Admissão"}
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500 dark:text-slate-400">
            {isExistingPatient
              ? "Abra agora no tablet para o paciente preencher na recepção ou envie o link pelo WhatsApp."
              : "Gere o link para um novo paciente/lead preencher no celular ou abra diretamente no tablet da clínica."}
          </DialogDescription>
        </DialogHeader>

        {generateTokenMutation.isPending && !intakeUrl ? (
          <div className="py-10 flex flex-col items-center justify-center gap-2.5 text-slate-500">
            <Loader2 className="h-7 w-7 animate-spin text-cyan-600" />
            <span className="text-xs font-medium">Gerando link seguro da clínica...</span>
          </div>
        ) : (
          <div className="space-y-4 py-2">
            {/* Se for novo paciente (sem cadastro prévio), campos rápidos opcionais */}
            {!isExistingPatient && (
              <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700/60 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                  <UserPlus className="h-3.5 w-3.5 text-cyan-600" />
                  Identificação Rápida (Opcional)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <Label className="text-[10px] font-bold text-slate-500 uppercase">
                      Nome do Paciente / Lead
                    </Label>
                    <Input
                      placeholder="Ex: Carlos Oliveira"
                      value={customName}
                      onChange={(e) => setCustomName(e.target.value)}
                      className="h-9 text-xs rounded-xl bg-white dark:bg-slate-900 mt-1"
                    />
                  </div>
                  <div>
                    <Label className="text-[10px] font-bold text-slate-500 uppercase">
                      WhatsApp com DDD
                    </Label>
                    <Input
                      placeholder="Ex: 11 98888-7777"
                      value={customPhone}
                      onChange={(e) => setCustomPhone(e.target.value)}
                      className="h-9 text-xs rounded-xl bg-white dark:bg-slate-900 mt-1"
                    />
                  </div>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Se for preencher no tablet na recepção, não precisa preencher: o próprio paciente informará seus dados.
                </p>
              </div>
            )}

            {/* SELETOR DE MODELO DA FICHA */}
            <div className="space-y-1.5 p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700/60">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Modelo da Ficha de Admissão:
                </Label>
                <span className="text-[10px] text-slate-400 font-medium">Configurável a qualquer momento</span>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedLayout("focus");
                    if (typeof window !== "undefined") {
                      localStorage.setItem("fisioflow_intake_default_layout", "focus");
                    }
                  }}
                  className={cn(
                    "py-2 px-3 rounded-xl text-xs font-bold transition-all text-center flex items-center justify-center gap-1.5 cursor-pointer border",
                    selectedLayout === "focus"
                      ? "bg-white dark:bg-slate-900 border-teal-600 text-teal-800 dark:text-teal-300 shadow-xs ring-1 ring-teal-600/30"
                      : "bg-slate-100 dark:bg-slate-800/80 border-transparent text-slate-600 dark:text-slate-400 hover:bg-slate-200",
                  )}
                >
                  <span>⚡ Modo Foco (Passo a Passo)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedLayout("classic");
                    if (typeof window !== "undefined") {
                      localStorage.setItem("fisioflow_intake_default_layout", "classic");
                    }
                  }}
                  className={cn(
                    "py-2 px-3 rounded-xl text-xs font-bold transition-all text-center flex items-center justify-center gap-1.5 cursor-pointer border",
                    selectedLayout === "classic"
                      ? "bg-white dark:bg-slate-900 border-slate-800 dark:border-slate-300 text-slate-900 dark:text-white shadow-xs ring-1 ring-slate-800/30"
                      : "bg-slate-100 dark:bg-slate-800/80 border-transparent text-slate-600 dark:text-slate-400 hover:bg-slate-200",
                  )}
                >
                  <span>📄 Modo Completo (Clássico)</span>
                </button>
              </div>
            </div>

            {/* DESTAQUE PRINCIPAL: BOTÃO PREENCHER NO TABLET AGORA */}
            <div className="p-4 bg-cyan-50 dark:bg-cyan-950/40 rounded-2xl border border-cyan-200 dark:border-cyan-800 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-cyan-900 dark:text-cyan-200 flex items-center gap-1.5">
                  <Tablet className="h-4 w-4 text-cyan-600" /> Preenchimento Presencial na Recepção
                </span>
                <Badge variant="outline" className="text-[10px] bg-white dark:bg-slate-900 text-cyan-700 border-cyan-300">
                  Recomendado
                </Badge>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Clique abaixo para abrir a ficha no tablet da recepção e entregá-lo para o paciente preencher confortavelmente enquanto aguarda.
              </p>
              <Button
                type="button"
                onClick={handleOpenTablet}
                className="w-full h-12 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-bold text-sm gap-2 shadow-sm transition-all"
              >
                <Tablet className="h-4 w-4" />
                Preencher Ficha Agora no Tablet
                <ExternalLink className="h-4 w-4 ml-auto opacity-75" />
              </Button>
            </div>

            {/* SEÇÃO DE ENVIO REMOTO (WHATSAPP & LINK) */}
            <div className="space-y-2 pt-1">
              <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Ou envie o link para o celular do paciente:
              </div>

              {/* Botões de Envio via WhatsApp e Copiar Mensagem */}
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
                  className="h-11 rounded-xl border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  {copiedMsg ? (
                    <Check className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                  {copiedMsg ? "Mensagem Copiada" : "Copiar Texto Completo"}
                </Button>
              </div>

              {/* Input com Link Direto */}
              <div className="flex items-center gap-2 pt-1">
                <Input
                  value={getFinalIntakeUrl()}
                  readOnly
                  placeholder="Gerando link..."
                  className="h-10 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 font-mono text-slate-600 dark:text-slate-300"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCopyLink}
                  className="h-10 px-3 rounded-xl border-slate-200 dark:border-slate-700 text-xs font-semibold gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
                >
                  {copiedLink ? (
                    <Check className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                  {copiedLink ? "Copiado" : "Copiar Link"}
                </Button>
              </div>
            </div>
          </div>
        )}

        <DialogFooter className="pt-2 border-t border-slate-100 dark:border-slate-800">
          <Button
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
            className="w-full text-xs text-slate-500 dark:text-slate-400"
          >
            Fechar Janela
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
