import React from "react";
import {
  AlertTriangle,
  ArrowRight,
  Cake,
  Calendar,
  DollarSign,
  MessageCircle,
  Sparkles,
  Stethoscope,
  TrendingDown,
  UserX,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { buildWhatsAppUrl } from "@/lib/whatsapp/buildWhatsAppUrl";
import type { PatientRow } from "@/types/workers";

interface DailyBriefingBannerProps {
  medicalReturnsCount: number;
  churnRiskPatients: Array<{ id: string; name: string; daysInactive: number; phone?: string }>;
  birthdaysToday: PatientRow[];
  overduePaymentsCount: number;
  overdueTotalAmount: number;
  hideFinancials?: boolean;
}

export function DailyBriefingBanner({
  medicalReturnsCount,
  churnRiskPatients,
  birthdaysToday,
  overduePaymentsCount,
  overdueTotalAmount,
  hideFinancials = false,
}: DailyBriefingBannerProps) {
  const navigate = useNavigate();

  const handleSendBirthdayWhatsApp = (patient: PatientRow) => {
    const phone = patient.telefone || patient.phone;
    if (!phone) return;
    const name = patient.nome_completo || patient.name || "Paciente";
    const firstName = name.split(" ")[0];
    const message = `Olá, ${firstName}! A equipe da FisioFlow deseja a você um Feliz Aniversário! Muita saúde, movimento e bem-estar! 🎂🎉`;
    const url = buildWhatsAppUrl(phone, message);
    window.open(url, "_blank");
  };

  const hasAnyAlerts =
    medicalReturnsCount > 0 ||
    churnRiskPatients.length > 0 ||
    birthdaysToday.length > 0 ||
    overduePaymentsCount > 0;

  return (
    <div className="space-y-4 mb-8">
      {/* AI Morning Briefing Card */}
      <Card className="rounded-[2rem] border border-primary/20 bg-slate-900 text-white p-6 shadow-sm relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Badge className="bg-primary/20 text-sky-300 border border-primary/40 font-black uppercase text-[10px] tracking-widest px-2.5 py-0.5 rounded-full flex items-center gap-1.5">
                <Sparkles className="w-3 h-3 text-sky-400" />
                Briefing Matinal com IA
              </Badge>
            </div>
            <h2 className="text-lg lg:text-xl font-bold tracking-tight text-white">
              Panorama Operacional & Clínico de Hoje
            </h2>
            <p className="text-sm text-slate-300 max-w-3xl leading-relaxed">
              {medicalReturnsCount > 0
                ? `Atenção: ${medicalReturnsCount} paciente(s) com consulta médica agendada nos próximos 14 dias. `
                : "Todos os laudos médicos estão atualizados. "}
              {churnRiskPatients.length > 0
                ? `${churnRiskPatients.length} paciente(s) com risco de abandono detectados. `
                : "Sem novos riscos de abandono identificados. "}
              {birthdaysToday.length > 0
                ? `Hoje temos ${birthdaysToday.length} aniversariante(s) na clínica!`
                : "Mantenha a agenda e evoluções em dia para garantir a excelência clínica."}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {medicalReturnsCount > 0 && (
              <Button
                onClick={() => navigate("/relatorios/medico")}
                className="rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-black text-xs uppercase tracking-wider h-11 px-5 shadow-sm"
              >
                <Stethoscope className="w-4 h-4 mr-2" />
                Laudos Médicos ({medicalReturnsCount})
              </Button>
            )}
            <Button
              variant="outline"
              onClick={() => navigate("/inteligencia?tab=overview")}
              className="rounded-xl border-slate-700 bg-slate-800/80 hover:bg-slate-800 text-white font-bold text-xs h-11 px-4"
            >
              Central IA
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </div>
        </div>
      </Card>

      {/* Priority Action Alert Cards */}
      {hasAnyAlerts && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Aniversariantes de Hoje */}
          {birthdaysToday.length > 0 ? (
            <Card className="rounded-2xl border border-pink-200/80 dark:border-pink-900/40 bg-pink-50/50 dark:bg-pink-950/20 p-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-pink-500 text-white">
                    <Cake className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-xs font-black uppercase tracking-wider text-pink-950 dark:text-pink-200">
                      Aniversariantes ({birthdaysToday.length})
                    </h3>
                    <p className="text-[11px] text-pink-700 dark:text-pink-300 font-medium">
                      {birthdaysToday[0]?.nome_completo || birthdaysToday[0]?.name}
                      {birthdaysToday.length > 1 && ` e +${birthdaysToday.length - 1}`}
                    </p>
                  </div>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between pt-2 border-t border-pink-200/60 dark:border-pink-900/40">
                <span className="text-[10px] font-bold uppercase text-pink-600 dark:text-pink-400">
                  Parabenizar
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleSendBirthdayWhatsApp(birthdaysToday[0])}
                  className="h-7 text-[11px] font-bold rounded-lg border-pink-300 text-pink-700 hover:bg-pink-100 dark:border-pink-800 dark:text-pink-300 px-2.5"
                >
                  <MessageCircle className="h-3.5 w-3.5 mr-1" />
                  WhatsApp
                </Button>
              </div>
            </Card>
          ) : null}

          {/* Risco de Abandono (Churn) */}
          {churnRiskPatients.length > 0 ? (
            <Card className="rounded-2xl border border-orange-200/80 dark:border-orange-900/40 bg-orange-50/50 dark:bg-orange-950/20 p-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-500 text-white">
                    <UserX className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-xs font-black uppercase tracking-wider text-orange-950 dark:text-orange-200">
                      Risco de Churn ({churnRiskPatients.length})
                    </h3>
                    <p className="text-[11px] text-orange-700 dark:text-orange-300 font-medium">
                      Inativos há mais de 14 dias
                    </p>
                  </div>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between pt-2 border-t border-orange-200/60 dark:border-orange-900/40">
                <span className="text-[10px] font-bold uppercase text-orange-600 dark:text-orange-400">
                  Reengajar
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => navigate("/crm")}
                  className="h-7 text-[11px] font-bold rounded-lg border-orange-300 text-orange-700 hover:bg-orange-100 dark:border-orange-800 dark:text-orange-300 px-2.5"
                >
                  Ver Lista
                </Button>
              </div>
            </Card>
          ) : null}

          {/* Retornos Médicos */}
          {medicalReturnsCount > 0 ? (
            <Card className="rounded-2xl border border-sky-200/80 dark:border-sky-900/40 bg-sky-50/50 dark:bg-sky-950/20 p-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-600 text-white">
                    <Stethoscope className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-xs font-black uppercase tracking-wider text-sky-950 dark:text-sky-200">
                      Retornos Médicos ({medicalReturnsCount})
                    </h3>
                    <p className="text-[11px] text-sky-700 dark:text-sky-300 font-medium">
                      Consultas nos próx. 14 dias
                    </p>
                  </div>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between pt-2 border-t border-sky-200/60 dark:border-sky-900/40">
                <span className="text-[10px] font-bold uppercase text-sky-600 dark:text-sky-400">
                  Emitir Laudo
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => navigate("/relatorios/medico")}
                  className="h-7 text-[11px] font-bold rounded-lg border-sky-300 text-sky-700 hover:bg-sky-100 dark:border-sky-800 dark:text-sky-300 px-2.5"
                >
                  Documentar
                </Button>
              </div>
            </Card>
          ) : null}

          {/* Pagamentos Vencidos */}
          {overduePaymentsCount > 0 ? (
            <Card className="rounded-2xl border border-amber-200/80 dark:border-amber-900/40 bg-amber-50/50 dark:bg-amber-950/20 p-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500 text-white">
                    <DollarSign className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-xs font-black uppercase tracking-wider text-amber-950 dark:text-amber-200">
                      Inadimplência ({overduePaymentsCount})
                    </h3>
                    <p className="text-[11px] text-amber-700 dark:text-amber-300 font-medium">
                      {hideFinancials
                        ? "••••••••"
                        : overdueTotalAmount.toLocaleString("pt-BR", {
                            style: "currency",
                            currency: "BRL",
                          })}
                    </p>
                  </div>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between pt-2 border-t border-amber-200/60 dark:border-amber-900/40">
                <span className="text-[10px] font-bold uppercase text-amber-600 dark:text-amber-400">
                  Cobrança
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => navigate("/financial")}
                  className="h-7 text-[11px] font-bold rounded-lg border-amber-300 text-amber-700 hover:bg-amber-100 dark:border-amber-800 dark:text-amber-300 px-2.5"
                >
                  Cobrar
                </Button>
              </div>
            </Card>
          ) : null}
        </div>
      )}
    </div>
  );
}
