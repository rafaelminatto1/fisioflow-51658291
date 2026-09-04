import React, { useState } from "react";
import {
  Activity,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Flame,
  Link2,
  MapPin,
  PenTool,
  QrCode,
  Send,
  Sparkles,
  Stethoscope,
  Tablet,
  UserCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { usePatientPresenceCard } from "@/hooks/usePresenceCards";
import { useGenerateIntakeToken } from "@/hooks/usePatientIntake";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface CrmPatient360PanelProps {
  patientId?: string | null;
  patientName?: string;
  patientPhone?: string;
  onInsertMessage?: (text: string) => void;
  className?: string;
}

export function CrmPatient360Panel({
  patientId,
  patientName = "Paciente",
  patientPhone,
  onInsertMessage,
  className,
}: CrmPatient360PanelProps) {
  const { data: presenceDetail, isLoading: isLoadingPresence } =
    usePatientPresenceCard(patientId || undefined);
  const generateIntakeMutation = useGenerateIntakeToken();
  const [copiedPix, setCopiedPix] = useState(false);

  // PIX CNPJ Activity Fisioterapia (Regra de Negócio P0)
  const PIX_KEY = "51.658.291/0001-00";
  const CLINIC_NAME = "Activity Fisioterapia";

  const handleSendPix = () => {
    const pixText = `Olá! Segue a chave PIX da clínica para pagamento:\n\n🔑 Chave CNPJ: ${PIX_KEY}\nRazão Social: ${CLINIC_NAME}\n\nAssim que realizar a transferência, por favor nos envie o comprovante por aqui! 😊`;
    
    if (onInsertMessage) {
      onInsertMessage(pixText);
      toast.success("Mensagem com chave PIX inserida no chat!");
    } else {
      navigator.clipboard.writeText(pixText);
      setCopiedPix(true);
      setTimeout(() => setCopiedPix(false), 2000);
      toast.success("Chave PIX copiada para a área de transferência!");
    }
  };

  const handleGenerateAndSendIntake = async () => {
    try {
      const result = await generateIntakeMutation.mutateAsync({
        patient_id: patientId || undefined,
        prefill_name: patientName,
        prefill_phone: patientPhone,
      });

      const intakeLink = `${window.location.origin}/triagem/${result.token}`;
      const firstName = patientName.split(" ")[0];
      const intakeMessage = `Olá ${firstName}! Para personalizarmos seu atendimento na Activity Fisioterapia, por favor preencha sua ficha rápida de triagem (leva menos de 1 minuto):\n\n🔗 ${intakeLink}\n\nSe tiver qualquer dúvida, estamos à disposição!`;

      if (onInsertMessage) {
        onInsertMessage(intakeMessage);
        toast.success("Link de triagem gerado e inserido no chat!");
      } else {
        navigator.clipboard.writeText(intakeMessage);
        toast.success("Link de triagem copiado!");
      }
    } catch (err: any) {
      toast.error(err.message || "Erro ao gerar link de triagem");
    }
  };

  const handleSendPostPainReliefTemplate = () => {
    const firstName = patientName.split(" ")[0];
    const text = `Olá ${firstName}! Parabéns pela melhora da dor na sua última sessão! Cientificamente, essa fase sem dor é o momento mais crucial do tratamento: é agora que fortalecemos e estabilizamos a musculatura para evitar recidivas e novas lesões. Vamos marcar sua próxima sessão do pacote?`;
    if (onInsertMessage) {
      onInsertMessage(text);
      toast.success("Template Pós-Alívio da Dor (Åxman 2026) inserido no chat!");
    } else {
      navigator.clipboard.writeText(text);
      toast.success("Template copiado!");
    }
  };

  const handleSendPackageReengagementTemplate = () => {
    const firstName = patientName.split(" ")[0];
    const remaining = card ? card.total_sessions - card.completed_sessions : "sessões";
    const text = `Olá ${firstName}, notamos que faz alguns dias desde sua última sessão e você ainda tem ${remaining} sessões do seu pacote em aberto. Manter a frequência semanal é fundamental para sua recuperação funcional completa. Qual o melhor horário para continuarmos esta semana?`;
    if (onInsertMessage) {
      onInsertMessage(text);
      toast.success("Template de Reengajamento de Pacote inserido no chat!");
    } else {
      navigator.clipboard.writeText(text);
      toast.success("Template copiado!");
    }
  };

  const card = presenceDetail?.card;
  const items = presenceDetail?.items || [];
  const patient = presenceDetail?.patient;

  return (
    <div className={cn("space-y-3.5", className)}>
      {/* 1. SELEÇÃO DE MODALIDADE E PERFIL CLÍNICO */}
      <div className="rounded-xl border border-border bg-card p-3 shadow-xs">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-1.5 font-bold text-xs text-foreground">
            <Stethoscope className="h-3.5 w-3.5 text-primary" />
            <span>Painel Clínico 360°</span>
          </div>
          {patient?.patient_type ? (
            <Badge
              className={cn(
                "text-[10px] px-2 py-0.5 font-bold",
                patient.patient_type === "recovery"
                  ? "bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-200"
                  : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-200",
              )}
            >
              {patient.patient_type === "recovery"
                ? "⚡ Recovery Esportivo"
                : "🏥 Reabilitação"}
            </Badge>
          ) : (
            <Badge variant="outline" className="text-[10px] px-1.5 py-0">
              Geral
            </Badge>
          )}
        </div>

        {patient && (
          <div className="grid grid-cols-2 gap-1.5 text-[11px] pt-1 border-t border-border/50 text-muted-foreground">
            {patient.sport_activity && (
              <div>
                <span className="font-semibold text-foreground">Esporte:</span>{" "}
                {patient.sport_activity}
              </div>
            )}
            {patient.neighborhood && (
              <div className="truncate">
                <span className="font-semibold text-foreground">Bairro:</span>{" "}
                {patient.neighborhood}
              </div>
            )}
            {patient.main_complaint && (
              <div className="col-span-2 truncate text-[10.5px]">
                <span className="font-semibold text-foreground">Queixa:</span>{" "}
                {patient.main_complaint}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 2. CARTÃO DE 10 SESSÕES E STATUS DE PRESENÇA */}
      {patientId ? (
        <div className="rounded-xl border border-cyan-200 dark:border-cyan-900/60 bg-cyan-50/40 dark:bg-cyan-950/20 p-3 shadow-xs">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-1.5 font-extrabold text-xs text-cyan-900 dark:text-cyan-200">
              <Activity className="h-3.5 w-3.5 text-cyan-600" />
              <span>
                {card ? `Ficha Nº ${card.card_number} (10 Sessões)` : "Cartão de Presença"}
              </span>
            </div>
            {card && (
              <span className="font-mono text-[11px] font-extrabold text-cyan-700 dark:text-cyan-300">
                {card.completed_sessions} / {card.total_sessions}
              </span>
            )}
          </div>

          {isLoadingPresence ? (
            <div className="text-[11px] text-muted-foreground py-2 text-center">
              Carregando presença...
            </div>
          ) : card ? (
            <div className="space-y-2.5">
              {/* Barra de Progresso */}
              <div className="w-full bg-cyan-200/60 dark:bg-cyan-900/50 h-2 rounded-full overflow-hidden">
                <div
                  className="bg-cyan-600 h-full transition-all duration-300 rounded-full"
                  style={{
                    width: `${Math.min(100, ((card.completed_sessions || 0) / 10) * 100)}%`,
                  }}
                />
              </div>

              {/* Grid das 10 Sessões */}
              <div className="grid grid-cols-5 gap-1.5 pt-1">
                {items.slice(0, 10).map((it) => {
                  const isSigned = !!it.signed_at;
                  const isPaid = it.payment_status === "pago";

                  return (
                    <div
                      key={it.session_number}
                      title={`Sessão ${it.session_number}: ${isSigned ? "Assinada" : "Pendente"} • ${isPaid ? "PG" : "N/P"}`}
                      className={cn(
                        "flex flex-col items-center justify-center p-1 rounded-lg border text-center font-mono transition-colors",
                        isSigned
                          ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 text-emerald-800 dark:text-emerald-300 font-bold"
                          : "bg-background border-border text-muted-foreground",
                      )}
                    >
                      <span className="text-[10px] leading-tight">#{it.session_number}</span>
                      <span
                        className={cn(
                          "text-[8.5px] uppercase font-bold px-1 rounded-sm mt-0.5",
                          isPaid
                            ? "text-rose-600 bg-rose-50 dark:bg-rose-950/40"
                            : "text-slate-400 bg-slate-100 dark:bg-slate-800",
                        )}
                      >
                        {isPaid ? "PG" : "NP"}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Botão de Atalho para o Tablet da Recepção */}
              <a
                href={`/totem?patientId=${patientId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 flex items-center justify-center gap-1.5 w-full rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white px-2.5 py-1.5 text-[11px] font-bold shadow-xs transition-colors"
              >
                <Tablet className="h-3.5 w-3.5" />
                <span>Abrir Ficha no Totem / Tablet</span>
                <ExternalLink className="h-3 w-3 ml-auto opacity-70" />
              </a>
            </div>
          ) : (
            <div className="text-xs text-muted-foreground text-center py-2">
              Nenhum cartão ativo.
            </div>
          )}
        </div>
      ) : null}

      {/* 3. AÇÕES RÁPIDAS DE ATENDIMENTO */}
      <div className="space-y-1.5">
        <h5 className="text-[10px] font-extrabold uppercase tracking-[0.08em] text-muted-foreground">
          Ações Rápidas de Atendimento
        </h5>

        {/* Botão PIX CNPJ */}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleSendPix}
          className="w-full justify-start gap-2 h-8 text-xs font-semibold border-border bg-card hover:bg-accent"
        >
          <QrCode className="h-3.5 w-3.5 text-emerald-600" />
          <span className="truncate">Enviar Chave PIX (CNPJ)</span>
          <Copy className="h-3 w-3 ml-auto text-muted-foreground" />
        </Button>

        {/* Botão Link de Triagem Online */}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleGenerateAndSendIntake}
          disabled={generateIntakeMutation.isPending}
          className="w-full justify-start gap-2 h-8 text-xs font-semibold border-border bg-card hover:bg-accent"
        >
          <Link2 className="h-3.5 w-3.5 text-blue-600" />
          <span className="truncate">
            {generateIntakeMutation.isPending
              ? "Gerando link..."
              : "Gerar & Enviar Link de Triagem"}
          </span>
          <Send className="h-3 w-3 ml-auto text-muted-foreground" />
        </Button>

        {/* Botão Template Pós-Alívio da Dor (Åxman 2026) */}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleSendPostPainReliefTemplate}
          className="w-full justify-start gap-2 h-8 text-xs font-semibold border-amber-500/20 bg-amber-500/5 hover:bg-amber-500/10 text-amber-700 dark:text-amber-300"
          title="Previne abandono precoce quando a dor cai para EVA 0-2"
        >
          <Sparkles className="h-3.5 w-3.5 text-amber-600" />
          <span className="truncate">Template Pós-Alívio da Dor</span>
          <Send className="h-3 w-3 ml-auto text-amber-600/70" />
        </Button>

        {/* Botão Template Reengajar Pacote */}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleSendPackageReengagementTemplate}
          className="w-full justify-start gap-2 h-8 text-xs font-semibold border-border bg-card hover:bg-accent text-foreground"
          title="Alerta de inatividade > 7 dias com sessões restantes no pacote"
        >
          <Clock className="h-3.5 w-3.5 text-sky-600" />
          <span className="truncate">Reengajar Pacote em Aberto</span>
          <Send className="h-3 w-3 ml-auto text-muted-foreground" />
        </Button>
      </div>
    </div>
  );
}
