import React, { useState, useRef, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Users,
  Search,
  CheckCircle2,
  Clock,
  RotateCcw,
  PenTool,
  Calendar,
  Sparkles,
  Plus,
  RefreshCw,
  ArrowRight,
  ShieldCheck,
  Check,
  X,
  CreditCard,
  DollarSign,
  Activity,
  Flame,
  Stethoscope,
  Printer,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  useTodayPresence,
  usePatientPresenceCard,
  useSignPresence,
  useUpdatePresencePayment,
  useNewPresenceCard,
  TodayAppointmentPresence,
  AttendanceItem,
} from "@/hooks/usePresenceCards";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export default function ReceptionTotemPage() {
  const [searchParams] = useSearchParams();
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(
    searchParams.get("patientId") || null,
  );
  const [selectedApptId, setSelectedApptId] = useState<string | null>(null);
  const [activeSessionNumber, setActiveSessionNumber] = useState<number>(1);
  const [painLevel, setPainLevel] = useState<number | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [currentTime, setCurrentTime] = useState(new Date());

  // Deep-link sincroniza patientId da URL se alterado
  useEffect(() => {
    const pId = searchParams.get("patientId");
    if (pId) {
      setSelectedPatientId(pId);
    }
  }, [searchParams]);

  // Relógio em tempo real
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const { data: todayList = [], isLoading: isLoadingToday, refetch: refetchToday } =
    useTodayPresence();
  const { data: presenceDetail, isLoading: isLoadingDetail } =
    usePatientPresenceCard(selectedPatientId || undefined);

  const signMutation = useSignPresence();
  const updatePaymentMutation = useUpdatePresencePayment();
  const newCardMutation = useNewPresenceCard();

  // Canvas de Assinatura
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasSignature, setHasSignature] = useState(false);

  // Inicializa e limpa canvas
  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Linha de base suave para assinatura
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(30, canvas.height - 45);
    ctx.lineTo(canvas.width - 30, canvas.height - 45);
    ctx.stroke();
    ctx.setLineDash([]);

    setHasSignature(false);
  };

  useEffect(() => {
    clearCanvas();
  }, [selectedPatientId, activeSessionNumber]);

  // Eventos de desenho com suporte a Stylus / Toque / Mouse
  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    setIsDrawing(true);
    setHasSignature(true);

    const rect = canvas.getBoundingClientRect();
    const clientX = "touches" in e ? e.touches[0].clientX : e.clientX;
    const clientY = "touches" in e ? e.touches[0].clientY : e.clientY;

    const x = (clientX - rect.left) * (canvas.width / rect.width);
    const y = (clientY - rect.top) * (canvas.height / rect.height);

    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2.8;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const clientX = "touches" in e ? e.touches[0].clientX : e.clientX;
    const clientY = "touches" in e ? e.touches[0].clientY : e.clientY;

    const x = (clientX - rect.left) * (canvas.width / rect.width);
    const y = (clientY - rect.top) * (canvas.height / rect.height);

    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  // Pacientes filtrados
  const filteredToday = useMemo(() => {
    if (!searchTerm.trim()) return todayList;
    const s = searchTerm.toLowerCase();
    return todayList.filter(
      (a) =>
        a.patient_name.toLowerCase().includes(s) ||
        (a.patient_phone && a.patient_phone.includes(s)),
    );
  }, [todayList, searchTerm]);

  // Define automaticamente a próxima sessão não assinada ao carregar a ficha
  useEffect(() => {
    if (presenceDetail?.items) {
      const firstUnsigned = presenceDetail.items.find((item) => !item.signed_at);
      if (firstUnsigned) {
        setActiveSessionNumber(firstUnsigned.session_number);
      } else {
        setActiveSessionNumber(10);
      }
    }
  }, [presenceDetail]);

  const handleSelectAppointment = (appt: TodayAppointmentPresence) => {
    setSelectedPatientId(appt.patient_id);
    setSelectedApptId(appt.appointment_id);
    clearCanvas();
  };

  // Confirmação de Assinatura
  const handleConfirmSignature = async () => {
    if (!selectedPatientId || !presenceDetail?.card) {
      toast.error("Nenhum paciente selecionado.");
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas || !hasSignature) {
      toast.error("Por favor, faça a assinatura no campo abaixo com a caneta ou dedo.");
      return;
    }

    const signatureData = canvas.toDataURL("image/png");
    const now = new Date();
    const sessionDate = now.toISOString().split("T")[0];
    const sessionTime = now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

    await signMutation.mutateAsync({
      card_id: presenceDetail.card.id,
      patient_id: selectedPatientId,
      session_number: activeSessionNumber,
      signature_data: signatureData,
      appointment_id: selectedApptId,
      session_date: sessionDate,
      session_time: sessionTime,
      payment_status: "pago",
      notes: painLevel !== null ? `EVA: ${painLevel}/10` : undefined,
    });

    clearCanvas();
    setPainLevel(null);
  };

  const handleTogglePayment = async (item: AttendanceItem) => {
    if (!item.id || !selectedPatientId) return;
    const nextStatus = item.payment_status === "pago" ? "pendente" : "pago";
    await updatePaymentMutation.mutateAsync({
      itemId: item.id,
      payment_status: nextStatus as any,
      patientId: selectedPatientId,
    });
  };

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-foreground flex flex-col select-none">
      {/* Top Header Totem Kiosk */}
      <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex items-center justify-between shadow-xs shrink-0">
        <div className="flex items-center gap-4">
          <div className="h-11 w-11 rounded-2xl bg-cyan-600 text-white flex items-center justify-center font-black text-xl shadow-md tracking-wider">
            AF
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
              Activity Fisioterapia
              <Badge variant="outline" className="text-[11px] font-semibold text-cyan-600 border-cyan-300">
                Totem Recepção
              </Badge>
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ficha de Presença de 10 Sessões & Assinatura Digital no Tablet
            </p>
          </div>
        </div>

        <div className="flex items-center gap-6">
          <div className="text-right">
            <div className="text-lg font-mono font-bold text-slate-800 dark:text-slate-100">
              {currentTime.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
            </div>
            <div className="text-xs text-slate-500 capitalize">
              {currentTime.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "short" })}
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetchToday()}
            className="rounded-xl gap-1.5"
            title="Atualizar lista de pacientes"
          >
            <RefreshCw className={cn("h-4 w-4", isLoadingToday && "animate-spin text-cyan-600")} />
            Atualizar
          </Button>
        </div>
      </header>

      {/* Main Grid: Lista Lateral de Pacientes + Ficha Central + Signature Pad */}
      <div className="flex-1 p-4 md:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5 overflow-hidden">
        {/* Coluna Esquerda: Pacientes Agendados Hoje (3 cols) */}
        <div className="lg:col-span-4 flex flex-col gap-4 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs h-full">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-cyan-600" />
              Agendados Hoje ({todayList.length})
            </h3>
            <Badge variant="secondary" className="text-xs font-mono">
              {new Date().toLocaleDateString("pt-BR")}
            </Badge>
          </div>

          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Buscar nome do paciente..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 h-10 rounded-xl text-sm"
            />
          </div>

          <div className="flex-1 overflow-y-auto space-y-2 pr-1">
            {isLoadingToday ? (
              <div className="py-12 text-center text-xs text-slate-400">Carregando agendamentos...</div>
            ) : filteredToday.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">
                Nenhum paciente agendado encontrado para hoje.
              </div>
            ) : (
              filteredToday.map((appt) => {
                const isSelected = selectedPatientId === appt.patient_id;
                const isSignedToday = !!appt.signed_at;

                return (
                  <div
                    key={appt.appointment_id}
                    onClick={() => handleSelectAppointment(appt)}
                    className={cn(
                      "p-3.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3",
                      isSelected
                        ? "bg-cyan-50 dark:bg-cyan-950/30 border-cyan-500 shadow-sm ring-1 ring-cyan-500"
                        : "bg-slate-50/70 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/50 hover:bg-slate-100 dark:hover:bg-slate-800",
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-sm text-slate-900 dark:text-white truncate">
                          {appt.patient_name}
                        </span>
                        {appt.patient_type === "recovery" ? (
                          <Badge className="bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-200 text-[10px] px-1.5 py-0">
                            Recovery
                          </Badge>
                        ) : (
                          <Badge className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-200 text-[10px] px-1.5 py-0">
                            Reabilitação
                          </Badge>
                        )}
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                        <span className="flex items-center gap-1 font-mono font-medium">
                          <Clock className="w-3 h-3 text-cyan-600" />
                          {appt.start_time?.slice(0, 5) || "Horário Livre"}
                        </span>
                        {appt.sport_activity && (
                          <span className="text-[11px] text-slate-400 truncate">
                            • {appt.sport_activity}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="shrink-0 flex items-center gap-1.5">
                      {isSignedToday ? (
                        <span
                          title="Presença assinada hoje"
                          className="h-7 w-7 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-xs"
                        >
                          <Check className="h-4 w-4" />
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-cyan-700 dark:text-cyan-400 bg-cyan-100 dark:bg-cyan-900/40 px-2 py-1 rounded-lg">
                          Assinar
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Coluna Central e Direita: Ficha de 10 Sessões + Pad de Assinatura (8 cols) */}
        <div className="lg:col-span-8 flex flex-col gap-4 overflow-y-auto">
          {!selectedPatientId ? (
            <div className="flex-1 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center p-12 text-center shadow-xs">
              <div className="h-16 w-16 rounded-full bg-cyan-50 dark:bg-cyan-950/50 text-cyan-600 flex items-center justify-center mb-4">
                <PenTool className="h-8 w-8" />
              </div>
              <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">
                Selecione um paciente ao lado
              </h3>
              <p className="text-xs text-slate-500 max-w-md mt-1">
                Toque no nome do paciente para abrir a Ficha de Presença de 10 Sessões e assinar no tablet.
              </p>
            </div>
          ) : isLoadingDetail ? (
            <div className="flex-1 bg-white dark:bg-slate-900 rounded-2xl border p-12 text-center text-xs text-slate-400">
              Carregando ficha de presença...
            </div>
          ) : presenceDetail ? (
            <div className="space-y-5">
              {/* Card Cabeçalho da Ficha de Presença */}
              <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black uppercase tracking-wider text-cyan-600 bg-cyan-50 dark:bg-cyan-950/50 px-2.5 py-0.5 rounded-md border border-cyan-200 dark:border-cyan-800">
                      Ficha Nº {presenceDetail.card.card_number}
                    </span>
                    <Badge
                      className={cn(
                        "text-xs",
                        presenceDetail.patient.patient_type === "recovery"
                          ? "bg-blue-600 text-white"
                          : "bg-emerald-600 text-white",
                      )}
                    >
                      {presenceDetail.patient.patient_type === "recovery"
                        ? "Recovery Esportivo"
                        : "Reabilitação Fisioterapêutica"}
                    </Badge>
                  </div>
                  <h2 className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 tracking-tight">
                    {presenceDetail.patient.full_name}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Bairro: {presenceDetail.patient.neighborhood || "São Paulo"} • Esporte:{" "}
                    {presenceDetail.patient.sport_activity || "Geral"}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <div className="text-xs text-slate-400">Progresso do Pacote</div>
                    <div className="text-lg font-bold font-mono text-cyan-600">
                      {presenceDetail.card.completed_sessions} / {presenceDetail.card.total_sessions} Sessões
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => window.print()}
                    className="rounded-xl gap-1 text-xs text-slate-700 dark:text-slate-200 border-slate-300"
                    title="Imprimir / Salvar PDF da Ficha de Presença"
                  >
                    <Printer className="h-3.5 w-3.5 text-slate-600 dark:text-slate-300" />
                    Imprimir / PDF
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      newCardMutation.mutate({
                        patientId: presenceDetail.patient.id,
                        modality: presenceDetail.card.modality,
                      })
                    }
                    className="rounded-xl gap-1 text-xs"
                    title="Iniciar próxima ficha de 10 sessões"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Nova Ficha
                  </Button>
                </div>
              </div>

              {/* Grid 2 Painéis: A Folha de Presença (Esquerda) + Pad de Assinatura (Direita) */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                {/* A Folha de Presença de 10 Sessões (Cópia da Folha Física) */}
                <div className="xl:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                    <span className="font-bold text-sm text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                      <Activity className="h-4 w-4 text-cyan-600" />
                      FICHA DE PRESENÇA (1 a 10)
                    </span>
                    <span className="text-[11px] text-slate-400">Clique na linha para assinar</span>
                  </div>

                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead>
                        <tr className="text-[11px] font-bold uppercase tracking-wider text-slate-400 border-b">
                          <th className="py-2 px-1 text-center w-8">Nº</th>
                          <th className="py-2 px-2">Data</th>
                          <th className="py-2 px-2">Horário</th>
                          <th className="py-2 px-2 text-center">Assinatura</th>
                          <th className="py-2 px-2 text-center w-16">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                        {presenceDetail.items.map((item) => {
                          const isCurrentActive = activeSessionNumber === item.session_number;
                          const isSigned = !!item.signed_at;

                          return (
                            <tr
                              key={item.session_number}
                              onClick={() => setActiveSessionNumber(item.session_number)}
                              className={cn(
                                "transition-colors cursor-pointer",
                                isCurrentActive
                                  ? "bg-cyan-50/80 dark:bg-cyan-950/40 font-semibold"
                                  : "hover:bg-slate-50 dark:hover:bg-slate-800/50",
                              )}
                            >
                              {/* Nº Sessão */}
                              <td className="py-2.5 px-1 text-center font-bold text-slate-800 dark:text-slate-200">
                                {item.session_number}
                              </td>

                              {/* Data e Escala EVA */}
                              <td className="py-2.5 px-2 text-slate-700 dark:text-slate-300">
                                <div>
                                  {isSigned
                                    ? new Date(item.session_date).toLocaleDateString("pt-BR")
                                    : "--/--/--"}
                                </div>
                                {item.notes && item.notes.includes("EVA:") && (
                                  <span className="inline-block mt-0.5 text-[9.5px] font-bold text-amber-700 dark:text-amber-300 bg-amber-100 dark:bg-amber-950/60 px-1.5 py-0.2 rounded">
                                    {item.notes}
                                  </span>
                                )}
                              </td>

                              {/* Horário */}
                              <td className="py-2.5 px-2 text-slate-700 dark:text-slate-300">
                                {isSigned ? item.session_time || "--:--" : "--:--"}
                              </td>

                              {/* Assinatura Vetorial / Imagem */}
                              <td className="py-1 px-2 text-center">
                                {item.signature_data ? (
                                  <img
                                    src={item.signature_data}
                                    alt={`Assinatura Sessão ${item.session_number}`}
                                    className="h-7 max-w-[110px] mx-auto object-contain"
                                  />
                                ) : isCurrentActive ? (
                                  <span className="inline-flex items-center gap-1 text-[10px] text-cyan-600 bg-cyan-100 dark:bg-cyan-900/50 px-2 py-0.5 rounded-md animate-pulse">
                                    <PenTool className="w-2.5 h-2.5" /> Assinar agora
                                  </span>
                                ) : (
                                  <span className="text-[10px] text-slate-300 dark:text-slate-600 italic">
                                    Pendente
                                  </span>
                                )}
                              </td>

                              {/* Coluna PG / Pendente */}
                              <td className="py-1 px-2 text-center">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleTogglePayment(item);
                                  }}
                                  className={cn(
                                    "px-2 py-0.5 rounded font-bold text-[11px] uppercase transition-transform active:scale-95",
                                    item.payment_status === "pago"
                                      ? "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-300"
                                      : "bg-slate-100 text-slate-500 border border-slate-300",
                                  )}
                                  title="Clique para alternar PG / Pendente"
                                >
                                  {item.payment_status === "pago" ? "PG" : "N/P"}
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Pad de Assinatura Ampliado para Stylus (Direita) */}
                <div className="xl:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between pb-2 border-b">
                      <div>
                        <span className="text-xs font-bold text-cyan-600 uppercase">
                          Sessão Nº {activeSessionNumber}
                        </span>
                        <h4 className="font-bold text-base text-slate-900 dark:text-white">
                          Assinatura no Tablet
                        </h4>
                      </div>
                      <Badge variant="outline" className="text-xs">
                        Caneta / Stylus
                      </Badge>
                    </div>

                    {/* Escala Visual Analógica de Dor / Cansaço (Nível Ouro - Biofeedback) */}
                    <div className="mt-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                      <div className="flex items-center justify-between text-[11px] font-bold mb-1.5 text-slate-700 dark:text-slate-200">
                        <span>Como está sua dor / cansaço hoje? (0 a 10)</span>
                        <span className="font-mono text-cyan-600">
                          {painLevel !== null ? `Nível ${painLevel}/10` : "Opcional"}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-1">
                        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((score) => (
                          <button
                            key={score}
                            type="button"
                            onClick={() => setPainLevel(score === painLevel ? null : score)}
                            className={cn(
                              "flex-1 h-7 rounded-md font-mono text-[11px] font-bold transition-all active:scale-95 border",
                              painLevel === score
                                ? score <= 2
                                  ? "bg-emerald-600 text-white border-emerald-700"
                                  : score <= 6
                                    ? "bg-amber-500 text-white border-amber-600"
                                    : "bg-rose-600 text-white border-rose-700"
                                : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100",
                            )}
                          >
                            {score}
                          </button>
                        ))}
                      </div>
                      <div className="flex justify-between text-[9px] font-semibold text-slate-400 mt-1">
                        <span>0: Sem dor</span>
                        <span>5: Moderada</span>
                        <span>10: Intensa</span>
                      </div>
                    </div>

                    <p className="text-xs text-slate-500 mt-2">
                      Assine no retângulo abaixo para confirmar sua presença na sessão de hoje.
                    </p>

                    {/* Canvas Touch / Stylus */}
                    <div className="mt-2 relative border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-2xl bg-white overflow-hidden shadow-inner">
                      <canvas
                        ref={canvasRef}
                        width={460}
                        height={200}
                        onMouseDown={startDrawing}
                        onMouseMove={draw}
                        onMouseUp={stopDrawing}
                        onMouseLeave={stopDrawing}
                        onTouchStart={startDrawing}
                        onTouchMove={draw}
                        onTouchEnd={stopDrawing}
                        className="w-full h-[190px] touch-none cursor-crosshair"
                      />
                      {!hasSignature && (
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none text-slate-400 text-xs font-medium">
                          ✍️ Toque com a caneta ou dedo e assine aqui
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Controles do Pad de Assinatura */}
                  <div className="mt-4 pt-3 border-t flex items-center gap-2 justify-between">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={clearCanvas}
                      className="rounded-xl text-xs gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Limpar
                    </Button>

                    <Button
                      size="default"
                      onClick={handleConfirmSignature}
                      disabled={!hasSignature || signMutation.isPending}
                      className="rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-bold gap-2 flex-1 shadow-md"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {signMutation.isPending
                        ? "Confirmando..."
                        : `Confirmar Sessão Nº ${activeSessionNumber}`}
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
