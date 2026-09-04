import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Activity,
  Flame,
  Stethoscope,
  Sparkles,
  CheckCircle2,
  Send,
  User,
  Phone,
  Mail,
  Calendar,
  MapPin,
  Trophy,
  Scissors,
  HelpCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { usePublicIntake, useSubmitIntake } from "@/hooks/usePatientIntake";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const ESPORTES_POPULARES = [
  "Corrida / Atletismo",
  "Crossfit",
  "Beach Tennis",
  "Musculação",
  "Futebol / Futsal",
  "Ciclismo / Bike",
  "Natação",
  "Lutas / Artes Marciais",
  "Pilates",
  "Tênis de Quadra",
  "Sedentário / Sem esporte regular",
];

const CANAIS_AQUISICAO = [
  "Instagram",
  "Google / Pesquisa",
  "Indicação de Médico / Ortopedista",
  "Indicação de Amigo / Familiar",
  "Passei em frente à clínica",
  "Outro",
];

const RECOVERY_MODALITIES = [
  { id: "bota", label: "🥾 Bota de Compressão Pneumática", desc: "Drenagem de lactato e alívio de peso nas pernas" },
  { id: "crioterapia", label: "❄️ Crioterapia / Gelo", desc: "Redução de inflamação e microlesões musculares" },
  { id: "miofascial", label: "💆 Soltura Miofascial / Ventosa", desc: "Alívio de nós de tensão e pontos de gatilho" },
  { id: "eletro", label: "⚡ Eletroestimulação / TENS", desc: "Recuperação neuromuscular ativa" },
];

export default function PatientIntakePage() {
  const { token } = useParams<{ token?: string }>();
  const activeToken = token || "direto";

  const { data: intakeInfo, isLoading } = usePublicIntake(token);
  const submitMutation = useSubmitIntake(activeToken);

  const [submitted, setSubmitted] = useState(false);

  // Form State
  const [patientType, setPatientType] = useState<"recovery" | "reabilitacao" | "ambos">(
    "reabilitacao",
  );
  const [selectedRecoveryMethods, setSelectedRecoveryMethods] = useState<string[]>([
    "🥾 Bota de Compressão Pneumática",
  ]);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [cpf, setCpf] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [selectedSport, setSelectedSport] = useState("");
  const [customSport, setCustomSport] = useState("");
  const [mainComplaint, setMainComplaint] = useState("");
  const [previousSurgeries, setPreviousSurgeries] = useState("");
  const [acquisitionChannel, setAcquisitionChannel] = useState("Instagram");

  useEffect(() => {
    if (intakeInfo) {
      if (intakeInfo.patient_name) setFullName(intakeInfo.patient_name);
      if (intakeInfo.phone) setPhone(intakeInfo.phone);
      if (intakeInfo.email) setEmail(intakeInfo.email);
    }
  }, [intakeInfo]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      toast.error("Por favor, preencha seu nome completo.");
      return;
    }
    if (!phone.trim()) {
      toast.error("Por favor, informe seu WhatsApp para contato.");
      return;
    }

    const sportFinal =
      selectedSport === "Outros" ? customSport : selectedSport || "Geral";

    let finalComplaint = mainComplaint.trim();
    if ((patientType === "recovery" || patientType === "ambos") && selectedRecoveryMethods.length > 0) {
      const recSummary = `[Interesse Recovery: ${selectedRecoveryMethods.join(", ")}]`;
      finalComplaint = finalComplaint ? `${recSummary} ${finalComplaint}` : recSummary;
    }

    await submitMutation.mutateAsync({
      full_name: fullName.trim(),
      phone: phone.trim(),
      email: email.trim() || undefined,
      cpf: cpf.trim() || undefined,
      birth_date: birthDate || undefined,
      patient_type: patientType,
      sport_activity: sportFinal,
      neighborhood: neighborhood.trim() || undefined,
      main_complaint: finalComplaint || undefined,
      previous_surgeries: previousSurgeries.trim() || undefined,
      acquisition_channel: acquisitionChannel,
    });

    setSubmitted(true);
  };

  if (submitted) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4">
        <Card className="max-w-md w-full p-8 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xl space-y-4">
          <div className="h-16 w-16 bg-emerald-500/10 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
            <CheckCircle2 className="h-10 w-10" />
          </div>
          <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            Ficha Recebida com Sucesso!
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Obrigado, <strong className="text-slate-900 dark:text-slate-100">{fullName}</strong>. Suas informações já estão salvas na nossa clínica e a equipe de fisioterapia está pronta para o seu atendimento!
          </p>
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-400 font-medium">
            🏃 Activity Fisioterapia • Mooca - São Paulo
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 py-8 px-4 sm:px-6 flex justify-center">
      <div className="max-w-2xl w-full space-y-6">
        {/* Cabeçalho da Clínica */}
        <div className="text-center space-y-2 bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-cyan-700 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/50 px-3 py-1 rounded-full border border-cyan-200 dark:border-cyan-800">
            <Activity className="h-3.5 w-3.5" /> Ficha de Inscrição & Triagem Inicial
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
            Activity Fisioterapia
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 max-w-lg mx-auto">
            Preencha seus dados para personalizarmos seu plano de atendimento na clínica. Leva menos de 2 minutos.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* 1. SELEÇÃO DE MODALIDADE: RECOVERY VS REABILITAÇÃO */}
          <Card className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xs overflow-hidden">
            <div className="p-5 border-b border-slate-100 dark:border-slate-800">
              <span className="text-xs font-bold text-cyan-600 uppercase tracking-wider">Etapa 1</span>
              <h3 className="font-bold text-base text-slate-900 dark:text-white mt-0.5">
                Qual o seu objetivo principal na clínica?
              </h3>
            </div>
            <CardContent className="p-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() => setPatientType("recovery")}
                className={cn(
                  "p-4 rounded-2xl border-2 text-left transition-all flex flex-col justify-between gap-3",
                  patientType === "recovery"
                    ? "bg-blue-50/80 dark:bg-blue-950/30 border-blue-600 ring-1 ring-blue-600 shadow-sm"
                    : "bg-slate-50/50 dark:bg-slate-850 border-slate-200 dark:border-slate-700 hover:border-slate-300",
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="text-2xl">❄️</span>
                  {patientType === "recovery" && <CheckCircle2 className="w-5 h-5 text-blue-600" />}
                </div>
                <div>
                  <div className="font-bold text-sm text-slate-900 dark:text-white">Recovery Esportivo</div>
                  <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                    Recuperação muscular pós-treino, bota de compressão pneumática, crioterapia e liberação.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPatientType("reabilitacao")}
                className={cn(
                  "p-4 rounded-2xl border-2 text-left transition-all flex flex-col justify-between gap-3",
                  patientType === "reabilitacao"
                    ? "bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-600 ring-1 ring-emerald-600 shadow-sm"
                    : "bg-slate-50/50 dark:bg-slate-850 border-slate-200 dark:border-slate-700 hover:border-slate-300",
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="text-2xl">🩺</span>
                  {patientType === "reabilitacao" && (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  )}
                </div>
                <div>
                  <div className="font-bold text-sm text-slate-900 dark:text-white">Reabilitação / Fisioterapia</div>
                  <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                    Tratamento de dor, lesão ortopédica, pós-operatório ou retorno seguro ao esporte.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPatientType("ambos")}
                className={cn(
                  "p-4 rounded-2xl border-2 text-left transition-all flex flex-col justify-between gap-3",
                  patientType === "ambos"
                    ? "bg-indigo-50/80 dark:bg-indigo-950/30 border-indigo-600 ring-1 ring-indigo-600 shadow-sm"
                    : "bg-slate-50/50 dark:bg-slate-850 border-slate-200 dark:border-slate-700 hover:border-slate-300",
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="text-2xl">⚡</span>
                  {patientType === "ambos" && (
                    <CheckCircle2 className="w-5 h-5 text-indigo-600" />
                  )}
                </div>
                <div>
                  <div className="font-bold text-sm text-slate-900 dark:text-white">Ambos os Serviços</div>
                  <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                    Combinação de tratamento fisioterapêutico contínuo e sessões de recovery.
                  </p>
                </div>
              </button>
            </CardContent>

            {(patientType === "recovery" || patientType === "ambos") && (
              <div className="p-5 pt-0 border-t border-slate-100 dark:border-slate-800 mt-2">
                <p className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2.5">
                  Selecione as modalidades de Recovery que você tem interesse:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {RECOVERY_MODALITIES.map((mod) => {
                    const isSelected = selectedRecoveryMethods.includes(mod.label);
                    return (
                      <button
                        key={mod.id}
                        type="button"
                        onClick={() => {
                          setSelectedRecoveryMethods((prev) =>
                            isSelected
                              ? prev.filter((m) => m !== mod.label)
                              : [...prev, mod.label],
                          );
                        }}
                        className={cn(
                          "p-3 rounded-xl border text-left transition-all text-xs flex items-center justify-between",
                          isSelected
                            ? "bg-cyan-50 dark:bg-cyan-950/40 border-cyan-600 font-bold text-cyan-900 dark:text-cyan-200 shadow-xs"
                            : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300",
                        )}
                      >
                        <div>
                          <div className="font-semibold">{mod.label}</div>
                          <div className="text-[10px] text-slate-400 font-normal mt-0.5">{mod.desc}</div>
                        </div>
                        {isSelected && <CheckCircle2 className="w-4 h-4 text-cyan-600 shrink-0 ml-2" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </Card>

          {/* 2. DADOS PESSOAIS */}
          <Card className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xs">
            <div className="p-5 border-b border-slate-100 dark:border-slate-800">
              <span className="text-xs font-bold text-cyan-600 uppercase tracking-wider">Etapa 2</span>
              <h3 className="font-bold text-base text-slate-900 dark:text-white mt-0.5">
                Seus Dados de Contato
              </h3>
            </div>
            <CardContent className="p-5 space-y-4">
              <div>
                <Label htmlFor="fullName" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Nome Completo *
                </Label>
                <Input
                  id="fullName"
                  placeholder="Ex: João da Silva"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1 h-11 rounded-xl text-sm"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="phone" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    WhatsApp / Celular *
                  </Label>
                  <Input
                    id="phone"
                    placeholder="(11) 99999-9999"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="mt-1 h-11 rounded-xl text-sm"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="email" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    E-mail (opcional)
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="seuemail@exemplo.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1 h-11 rounded-xl text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="cpf" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    CPF (para recibo/nota)
                  </Label>
                  <Input
                    id="cpf"
                    placeholder="000.000.000-00"
                    value={cpf}
                    onChange={(e) => setCpf(e.target.value)}
                    className="mt-1 h-11 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <Label htmlFor="neighborhood" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Bairro de Residência em SP
                  </Label>
                  <Input
                    id="neighborhood"
                    placeholder="Ex: Mooca, Tatuapé, Anália Franco..."
                    value={neighborhood}
                    onChange={(e) => setNeighborhood(e.target.value)}
                    className="mt-1 h-11 rounded-xl text-sm"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 3. ESPORTES & HÁBITOS */}
          <Card className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xs">
            <div className="p-5 border-b border-slate-100 dark:border-slate-800">
              <span className="text-xs font-bold text-cyan-600 uppercase tracking-wider">Etapa 3</span>
              <h3 className="font-bold text-base text-slate-900 dark:text-white mt-0.5">
                Prática de Esportes & Atividade Física
              </h3>
            </div>
            <CardContent className="p-5 space-y-4">
              <div className="flex flex-wrap gap-2">
                {ESPORTES_POPULARES.map((esp) => (
                  <button
                    key={esp}
                    type="button"
                    onClick={() => setSelectedSport(esp)}
                    className={cn(
                      "px-3.5 py-2 rounded-xl text-xs font-medium border transition-all",
                      selectedSport === esp
                        ? "bg-cyan-600 text-white border-cyan-600 shadow-xs"
                        : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100",
                    )}
                  >
                    {esp}
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* 4. HISTÓRICO CLÍNICO, CIRURGIAS & QUEIXA */}
          <Card className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xs">
            <div className="p-5 border-b border-slate-100 dark:border-slate-800">
              <span className="text-xs font-bold text-cyan-600 uppercase tracking-wider">Etapa 4</span>
              <h3 className="font-bold text-base text-slate-900 dark:text-white mt-0.5">
                Queixa Principal & Cirurgias
              </h3>
            </div>
            <CardContent className="p-5 space-y-4">
              <div>
                <Label htmlFor="complaint" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Qual sua queixa principal, dor ou objetivo na consulta?
                </Label>
                <Textarea
                  id="complaint"
                  placeholder="Ex: Dor no joelho direito ao correr, pós-operatório de ombro, dor na lombar há 2 meses..."
                  value={mainComplaint}
                  onChange={(e) => setMainComplaint(e.target.value)}
                  className="mt-1 rounded-xl text-sm min-h-[80px]"
                />
              </div>

              <div>
                <Label htmlFor="surgeries" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Já realizou alguma cirurgia ou procedimento prévio? (Se sim, qual e quando?)
                </Label>
                <Input
                  id="surgeries"
                  placeholder="Ex: Reconstrução de LCA em 2024, Artroscopia no ombro..."
                  value={previousSurgeries}
                  onChange={(e) => setPreviousSurgeries(e.target.value)}
                  className="mt-1 h-11 rounded-xl text-sm"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Por onde conheceu a Activity Fisioterapia?
                </Label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-1.5">
                  {CANAIS_AQUISICAO.map((canal) => (
                    <button
                      key={canal}
                      type="button"
                      onClick={() => setAcquisitionChannel(canal)}
                      className={cn(
                        "px-3 py-2 rounded-xl text-xs text-center border transition-all font-medium",
                        acquisitionChannel === canal
                          ? "bg-cyan-50 dark:bg-cyan-950/50 border-cyan-600 text-cyan-700 dark:text-cyan-300 font-bold"
                          : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300",
                      )}
                    >
                      {canal}
                    </button>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Botão de Submissão */}
          <Button
            type="submit"
            size="lg"
            disabled={submitMutation.isPending}
            className="w-full h-14 rounded-2xl bg-cyan-600 hover:bg-cyan-700 text-white font-bold text-base shadow-lg gap-2"
          >
            <Send className="w-5 h-5" />
            {submitMutation.isPending ? "Enviando seus dados..." : "Enviar Ficha de Triagem"}
          </Button>
        </form>
      </div>
    </div>
  );
}
