import React from "react";
import { useQuery } from "@tanstack/react-query";
import { iaStudioApi } from "@/api/v2";
// Direto do modulo: o barril reexporta um `AtRiskPatient` de gamificacao
// (types/workers) que sombreia este, de outro dominio e outro formato.
import type { AtRiskPatient } from "@/api/v2/iaStudio";
import { MessageSquare, AlertTriangle, ArrowUpRight, Clock, CheckCircle2, Package, Sparkles } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface FisioRetentionProps {
  compact?: boolean;
}

export const FisioRetention: React.FC<FisioRetentionProps> = ({ compact }) => {
  const { data, isLoading } = useQuery({
    queryKey: ["ia-studio", "retention"],
    queryFn: () => iaStudioApi.getAtRiskPatients(),
  });

  const handleSendWhatsApp = (patient: AtRiskPatient) => {
    const firstName = patient.fullName.split(" ")[0];
    let message = `Olá ${firstName}, sentimos sua falta na clínica! Tudo bem com sua recuperação? Gostaríamos de agendar sua próxima sessão.`;

    if (patient.isPostPainReliefRisk) {
      // Template Científico Åxman et al. (2026): Prevenção do abandono precoce no ponto cego do alívio da dor
      message = `Olá ${firstName}! Parabéns pela melhora da dor na sua última sessão! Cientificamente, a fase sem dor é o momento mais crucial do tratamento: é agora que fortalecemos e estabilizamos a musculatura para evitar recidivas e lesões futuras. Vamos marcar sua próxima sessão do pacote?`;
    } else if (patient.packageInfo && patient.packageInfo.remainingSessions > 0) {
      // Template Marshall et al. (2025) & Fatoye et al. (2024): Reengajamento de pacote em aberto (>7 dias inativo)
      message = `Olá ${firstName}, notamos que faz ${patient.daysAbsent || "mais de 7"} dias desde sua última sessão e você ainda tem ${patient.packageInfo.remainingSessions} sessões do seu pacote de ${patient.packageInfo.totalSessions} em aberto. Manter a frequência semanal é fundamental para sua recuperação completa. Qual o melhor horário para continuarmos esta semana?`;
    }

    const url = `https://wa.me/${patient.phone?.replace(/\D/g, "") || ""}?text=${encodeURIComponent(message)}`;
    window.open(url, "_blank");
    toast.success(`Iniciando contato científico com ${patient.fullName}`);
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className={cn("w-full rounded-2xl", compact ? "h-16" : "h-24")} />
        ))}
      </div>
    );
  }

  const patients = Array.isArray(data?.data) ? data.data : [];

  if (compact) {
    return (
      <div className="divide-y divide-slate-100 dark:divide-slate-800">
        {patients.slice(0, 5).map((p) => (
          <div
            key={p.id}
            className="p-4 hover:bg-slate-50 dark:hover:bg-slate-900/50 transition-colors flex items-center justify-between group"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-bold text-xs text-slate-500 flex-shrink-0">
                {p.fullName.charAt(0)}
              </div>
              <div className="min-w-0">
                <h4 className="text-xs font-bold truncate flex items-center gap-1.5">
                  {p.fullName}
                  {p.isPostPainReliefRisk && (
                    <span className="inline-block w-2 h-2 rounded-full bg-amber-500" title="Ponto cego do alívio da dor (Åxman 2026)" />
                  )}
                </h4>
                <p className="text-[10px] text-slate-500 truncate">{p.reason}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge className="bg-amber-500/10 text-amber-600 border-none text-[8px] h-4 px-1">
                {p.riskScore}%
              </Badge>
              <Button
                size="icon"
                variant="ghost"
                className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity"
                onClick={() => handleSendWhatsApp(p)}
                title="Reengajar pelo WhatsApp"
              >
                <MessageSquare className="w-3.5 h-3.5 text-emerald-500" />
              </Button>
            </div>
          </div>
        ))}
        {patients.length === 0 && (
          <div className="p-8 text-center">
            <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2 opacity-20" />
            <p className="text-[10px] text-slate-500 font-medium">Sem riscos pendentes.</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-bold flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-500" />
            Rastreador de Retenção & Churn
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Monitoramento de inatividade &gt; 7 dias e pontos cegos de abandono de pacotes (Åxman et al., 2026).
          </p>
        </div>
        <Badge variant="outline" className="bg-amber-500/10 text-amber-600 border-amber-500/20">
          {patients.length} em Risco
        </Badge>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {patients.map((p, idx) => (
          <motion.div
            key={p.id}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: idx * 0.1 }}
          >
            <Card className="border border-border/80 shadow-sm hover:shadow-md transition-all bg-card rounded-2xl overflow-hidden group">
              <CardContent className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-start gap-4">
                  <div className="relative shrink-0">
                    <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center font-bold text-muted-foreground">
                      {p.fullName.charAt(0)}
                    </div>
                    <div className="absolute -top-1 -right-1 w-5 h-5 bg-amber-500 rounded-full border-2 border-background flex items-center justify-center text-[10px] text-white font-bold">
                      !
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-bold text-foreground">
                        {p.fullName}
                      </h4>
                      <Badge className="bg-rose-500/10 text-rose-600 border-none text-[9px] h-4 font-semibold">
                        Risco {p.riskScore}%
                      </Badge>
                      {p.isPostPainReliefRisk && (
                        <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 text-[9px] h-4 font-bold flex items-center gap-1">
                          <Sparkles className="w-2.5 h-2.5" />
                          Ponto Cego da Dor (Åxman 2026)
                        </Badge>
                      )}
                    </div>

                    <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      Última sessão: {p.lastSession ? new Date(p.lastSession).toLocaleDateString("pt-BR") : "—"} • {p.reason}
                    </p>

                    {p.packageInfo && (
                      <div className="mt-2 pt-2 border-t border-border/60 max-w-md">
                        <div className="flex items-center justify-between text-[11px] mb-1">
                          <span className="font-semibold flex items-center gap-1 text-foreground">
                            <Package className="w-3 h-3 text-primary" />
                            {p.packageInfo.name}
                          </span>
                          <span className="text-muted-foreground">
                            Sessão {p.packageInfo.usedSessions} de {p.packageInfo.totalSessions} ({p.packageInfo.progressPercentage}%) — <strong>{p.packageInfo.remainingSessions} restantes</strong>
                          </span>
                        </div>
                        <Progress value={p.packageInfo.progressPercentage} className="h-1.5" />
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-xl h-9 gap-1.5 border-emerald-500/30 text-emerald-600 hover:bg-emerald-500/10 font-semibold"
                    onClick={() => handleSendWhatsApp(p)}
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    {p.isPostPainReliefRisk ? "Template Pós-Alívio" : "Reengajar WhatsApp"}
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="rounded-full h-9 w-9 text-muted-foreground"
                    onClick={() => window.open(`/pacientes/${p.id}`, "_blank")}
                    title="Ver prontuário do paciente"
                  >
                    <ArrowUpRight className="w-4 h-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}

        {patients.length === 0 && (
          <div className="text-center py-12 bg-emerald-500/5 rounded-2xl border border-dashed border-emerald-500/20">
            <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-4 opacity-50" />
            <p className="text-emerald-700 font-medium">Parabéns! Sua retenção está em 100%.</p>
            <p className="text-xs text-emerald-600/70">
              Nenhum paciente inativo &gt; 7 dias com risco de churn detectado hoje.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
