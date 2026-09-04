import React, { useState, useEffect } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import {
  Activity,
  CheckCircle2,
  Pill,
  Plus,
  Scissors,
  Send,
  ShieldAlert,
  Sparkles,
  Target,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  PatientPainMapPicker,
  type IntakePainPoint,
} from "@/components/intake/PatientPainMapPicker";
import { IntakeFocusFlow } from "@/components/intake/IntakeFocusFlow";
import { usePublicIntake, useSubmitIntake } from "@/hooks/usePatientIntake";
import type { IntakeSurgeryItem, IntakeMedicationItem, IntakeSubmitPayload } from "@/api/v2/intake";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const ESPORTES_POPULARES = [
  "Corrida de Rua / Atletismo",
  "Beach Tennis",
  "Crossfit",
  "Musculação / Funcional",
  "Futebol / Society",
  "Ciclismo / Bike",
  "Natação",
  "Pilates",
  "Lutas / Artes Marciais",
  "Tênis de Quadra",
  "Basquete / Vôlei",
  "Sem prática regular (Sedentário)",
];

const FREQUENCIAS_ESPORTE = [
  "1 vez por semana",
  "2 a 3 vezes por semana",
  "4 a 5 vezes por semana",
  "6 a 7 vezes por semana (diariamente)",
];

const OBJETIVOS_SUGERIDOS = [
  "🏃 Correr Maratona / Corrida de Rua (10k, 21k, 42k)",
  "⚽ Voltar a jogar futebol aos finais de semana sem dor",
  "🏋️ Fazer musculação e agachamento sem restrição no joelho",
  "👶 Pegar filho no colo e rotina diária sem travar a coluna",
  "✈️ Concluir viagem ou férias sem incômodo de dor ciática",
  "💪 Prevenção de lesões e melhora da performance esportiva",
];

const PATOLOGIAS_COMUNS = [
  "Hérnia de Disco / Protrusão Discal",
  "Dor Ciática / Radiculopatia",
  "Lombalgia Crônica",
  "Condromalácia Patelar / Dor Anterior Joelho",
  "Tendinopatia (Patelar, Aquiles ou Manguito)",
  "Fascite Plantar / Esporão de Calcâneo",
  "Lesão de Menisco ou Ligamento (LCA/LLE)",
  "Bursite ou Impacto no Ombro",
  "Artrose / Osteoartrite (Joelho ou Quadril)",
  "Fibromialgia",
  "Entorse de Tornozelo Recorrente",
];

const CANAIS_AQUISICAO = [
  "Instagram (@activityfisioterapia)",
  "Google / Pesquisa na Web",
  "Indicação de Médico / Ortopedista",
  "Indicação de Amigo / Familiar",
  "Passei em frente à clínica na Mooca",
  "Outro",
];

const RECOVERY_MODALITIES = [
  { id: "bota", label: "🥾 Bota de Compressão Pneumática", desc: "Drenagem linfática rápida e alívio do peso nas pernas" },
  { id: "crioterapia", label: "❄️ Crioterapia / Imersão em Gelo", desc: "Redução de inflamação e microlesões musculares pós-treino" },
  { id: "miofascial", label: "💆 Liberação Miofascial & Ventosa", desc: "Desativação de pontos-gatilho e nós de tensão muscular" },
  { id: "eletro", label: "⚡ Eletroestimulação / TENS", desc: "Recuperação neuromuscular ativa e analgesia" },
];

const CONDICOES_CLINICAS_COMUNS = [
  { id: "has", label: "Hipertensão Arterial (Pressão Alta)", desc: "Exige monitoramento pré-exercício e controle de esforço" },
  { id: "dm", label: "Diabetes Mellitus", desc: "Influencia na cicatrização de tendões e sensibilidade periférica" },
  { id: "cardio", label: "Cardiopatia / Problemas Cardíacos", desc: "Arritmias, infarto prévio ou marca-passo" },
  { id: "osteo", label: "Osteoporose / Osteopenia", desc: "Fragilidade óssea; contraindica cargas de flexão brusca" },
  { id: "resp", label: "Asma / Bronquite / DPOC", desc: "Pode demandar broncodilatador de resgate durante a sessão" },
  { id: "anticoag", label: "Uso de Anticoagulantes", desc: "Risco aumentado de hematomas em liberação miofascial ou ventosa" },
  { id: "labirinto", label: "Labirintite / Tonturas Frequentes", desc: "Atenção redobrada em trocas rápidas de posição" },
  { id: "autoimune", label: "Doença Autoimune / Reumatológica", desc: "Artrite reumatoide, fibromialgia, lúpus" },
  { id: "onco", label: "Histórico Oncológico / Câncer", desc: "Precauções com modalidades físicas e térmicas" },
];

export default function PatientIntakePage() {
  const { token } = useParams<{ token?: string }>();
  const activeToken = token || "direto";
  const [searchParams, setSearchParams] = useSearchParams();

  const urlLayout = searchParams.get("layout") || searchParams.get("mode");
  const savedLayout = (typeof window !== "undefined"
    ? localStorage.getItem("fisioflow_intake_default_layout")
    : null) as "focus" | "classic" | null;
  const [activeLayout, setActiveLayout] = useState<"focus" | "classic">(
    urlLayout === "classic" || urlLayout === "focus"
      ? urlLayout
      : savedLayout || "focus",
  );

  const { data: intakeInfo } = usePublicIntake(token);
  const submitMutation = useSubmitIntake(activeToken);

  const [submitted, setSubmitted] = useState(false);

  // 1. Objetivo Principal
  const [patientType, setPatientType] = useState<"recovery" | "reabilitacao" | "ambos">("reabilitacao");
  const [selectedRecoveryMethods, setSelectedRecoveryMethods] = useState<string[]>([
    "🥾 Bota de Compressão Pneumática",
  ]);

  // 2. Dados Cadastrais & Contato de Emergência
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [cpf, setCpf] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [gender, setGender] = useState<string>("masculino");
  const [neighborhood, setNeighborhood] = useState("");
  const [emergencyName, setEmergencyName] = useState("");
  const [emergencyPhone, setEmergencyPhone] = useState("");

  // 3. Esportes & Metas Clínico-Esportivas
  const [selectedSports, setSelectedSports] = useState<string[]>([]);
  const [sportFrequency, setSportFrequency] = useState("2 a 3 vezes por semana");
  const [targetGoal, setTargetGoal] = useState("");
  const [targetGoalDate, setTargetGoalDate] = useState("");
  const [painLimitationScore, setPainLimitationScore] = useState<number>(5);

  // 4. Mapa Corporal de Dor
  const [painPoints, setPainPoints] = useState<IntakePainPoint[]>([]);

  // 5. Histórico Clínico, Patologias & Cirurgias
  const [mainComplaint, setMainComplaint] = useState("");
  const [selectedPathologies, setSelectedPathologies] = useState<string[]>([]);
  const [otherPathology, setOtherPathology] = useState("");
  const [hasSurgeries, setHasSurgeries] = useState<boolean>(false);
  const [surgeriesList, setSurgeriesList] = useState<IntakeSurgeryItem[]>([]);
  const [acquisitionChannel, setAcquisitionChannel] = useState("Instagram (@activityfisioterapia)");

  // 6. Condições Não Ortopédicas, Medicamentos & Alergias
  const [nonOrthoConditions, setNonOrthoConditions] = useState<string[]>([]);
  const [newCustomCondition, setNewCustomCondition] = useState("");
  const [medications, setMedications] = useState<IntakeMedicationItem[]>([]);
  const [medNameInput, setMedNameInput] = useState("");
  const [medDosageInput, setMedDosageInput] = useState("");
  const [medReasonInput, setMedReasonInput] = useState("");
  const [noMedications, setNoMedications] = useState(false);

  const [allergies, setAllergies] = useState<string[]>([]);
  const [allergyInput, setAllergyInput] = useState("");
  const [noAllergies, setNoAllergies] = useState(false);

  // Preenchimento de dados vindos do link/token
  useEffect(() => {
    if (intakeInfo) {
      if (intakeInfo.patient_name) setFullName(intakeInfo.patient_name);
      if (intakeInfo.phone) setPhone(intakeInfo.phone);
      if (intakeInfo.email) setEmail(intakeInfo.email);
    }
  }, [intakeInfo]);

  const toggleSport = (sport: string) => {
    setSelectedSports((prev) =>
      prev.includes(sport) ? prev.filter((s) => s !== sport) : [...prev, sport],
    );
  };

  const togglePathology = (pat: string) => {
    setSelectedPathologies((prev) =>
      prev.includes(pat) ? prev.filter((p) => p !== pat) : [...prev, pat],
    );
  };

  const handleAddSurgery = () => {
    setSurgeriesList((prev) => [
      ...prev,
      { procedure: "", laterality: "direito", approximate_date: "" },
    ]);
  };

  const handleRemoveSurgery = (index: number) => {
    setSurgeriesList((prev) => prev.filter((_, i) => i !== index));
  };

  const handleUpdateSurgery = (index: number, field: keyof IntakeSurgeryItem, value: string) => {
    setSurgeriesList((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item)),
    );
  };

  const handleFocusSubmit = async (payload: IntakeSubmitPayload) => {
    await submitMutation.mutateAsync(payload);
    setSubmitted(true);
  };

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

    let finalComplaint = mainComplaint.trim();
    if ((patientType === "recovery" || patientType === "ambos") && selectedRecoveryMethods.length > 0) {
      const recSummary = `[Interesse Recovery: ${selectedRecoveryMethods.join(", ")}]`;
      finalComplaint = finalComplaint ? `${recSummary} ${finalComplaint}` : recSummary;
    }

    const sportsSummary = selectedSports.length > 0 ? selectedSports.join(", ") : "Geral";

    await submitMutation.mutateAsync({
      full_name: fullName.trim(),
      phone: phone.trim(),
      email: email.trim() || undefined,
      cpf: cpf.trim() || undefined,
      birth_date: birthDate || undefined,
      gender,
      neighborhood: neighborhood.trim() || undefined,
      emergency_contact_name: emergencyName.trim() || undefined,
      emergency_contact_phone: emergencyPhone.trim() || undefined,
      patient_type: patientType,
      sport_activity: sportsSummary,
      sport_frequency: sportFrequency,
      target_goal: targetGoal.trim() || undefined,
      target_goal_date: targetGoalDate.trim() || undefined,
      pain_limitation_score: painLimitationScore,
      pathologies: selectedPathologies,
      other_pathology: otherPathology.trim() || undefined,
      non_orthopedic_conditions: nonOrthoConditions,
      medications_list: noMedications ? [] : medications,
      allergies_list: noAllergies ? [] : allergies,
      surgeries_list: hasSurgeries ? surgeriesList.filter((s) => s.procedure.trim().length > 0) : [],
      main_complaint: finalComplaint || undefined,
      pain_points: painPoints,
      acquisition_channel: acquisitionChannel,
      layout_used: "classic",
    });

    setSubmitted(true);
  };

  if (!submitted && activeLayout === "focus") {
    return (
      <IntakeFocusFlow
        initialData={{
          patient_name: intakeInfo?.patient_name,
          phone: intakeInfo?.phone,
          email: intakeInfo?.email,
          org_name: intakeInfo?.org_name,
        }}
        onSubmit={handleFocusSubmit}
        isSubmitting={submitMutation.isPending}
        onSwitchToClassic={() => {
          setActiveLayout("classic");
          setSearchParams({ layout: "classic" });
        }}
      />
    );
  }

  if (submitted) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4">
        <Card className="max-w-md w-full p-8 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xl space-y-5">
          <div className="h-16 w-16 bg-emerald-500/10 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
            <CheckCircle2 className="h-10 w-10" />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              Ficha & Mapa de Dor Enviados!
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Obrigado, <strong className="text-slate-900 dark:text-slate-100">{fullName}</strong>. Seus dados e pontos de dor já estão registrados no sistema da clínica.
            </p>
          </div>

          <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-100 dark:border-slate-700/60 text-xs text-left text-slate-600 dark:text-slate-300 space-y-1.5">
            <p className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-cyan-600" /> Próximos passos:
            </p>
            <p>• Se estiver usando o tablet da clínica, entregue-o de volta à recepção.</p>
            <p>• Nossa equipe de fisioterapeutas já tem acesso aos seus dados e mapa de dor para a consulta.</p>
            <p>• Se você tiver exames de imagem recentes (Ressonância, Raio-X), traga-os na sessão.</p>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-400 font-medium">
            🏃 Activity Fisioterapia & Recovery • Mooca - São Paulo
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 py-8 px-4 sm:px-6 flex justify-center">
      <div className="max-w-3xl w-full space-y-6">
        {/* Cabeçalho da Clínica */}
        <div className="text-center space-y-2.5 bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between gap-2 pb-1">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-cyan-700 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/50 px-3.5 py-1.5 rounded-full border border-cyan-200 dark:border-cyan-800">
              <Activity className="h-4 w-4 text-cyan-600" /> Ficha Cadastral & Triagem 360°
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveLayout("focus");
                setSearchParams({ layout: "focus" });
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-300 hover:bg-teal-100 transition-colors cursor-pointer"
            >
              <span>⚡ Mudar para Modo Foco (Passo a Passo)</span>
            </button>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
            Activity Fisioterapia & Recovery
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 max-w-lg mx-auto leading-relaxed">
            Preencha seus dados, marque seus pontos de dor e compartilhe seus objetivos para montarmos seu plano de cuidado personalizado.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* 1. SELEÇÃO DE MODALIDADE */}
          <Card className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xs overflow-hidden">
            <div className="p-5 border-b border-slate-100 dark:border-slate-800">
              <span className="text-xs font-bold text-cyan-600 uppercase tracking-wider">Etapa 1 de 5</span>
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
                    Recuperação muscular pós-treino, bota pneumática, crioterapia e liberação.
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
                  <div className="font-bold text-sm text-slate-900 dark:text-white">Reabilitação & Fisioterapia</div>
                  <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                    Tratamento de dor ortopédica, pós-operatório ou retorno seguro ao movimento.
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
                    Combinação de fisioterapia preventiva/curativa e sessões de recovery ativo.
                  </p>
                </div>
              </button>
            </CardContent>

            {(patientType === "recovery" || patientType === "ambos") && (
              <div className="p-5 pt-0 border-t border-slate-100 dark:border-slate-800 mt-2">
                <p className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2.5">
                  Modalidades de Recovery desejadas:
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
                            isSelected ? prev.filter((m) => m !== mod.label) : [...prev, mod.label],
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

          {/* 2. DADOS CADASTRAIS & CONTATO DE EMERGÊNCIA */}
          <Card className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xs">
            <div className="p-5 border-b border-slate-100 dark:border-slate-800">
              <span className="text-xs font-bold text-cyan-600 uppercase tracking-wider">Etapa 2 de 5</span>
              <h3 className="font-bold text-base text-slate-900 dark:text-white mt-0.5">
                Dados Cadastrais & Contato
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
                    E-mail (para notas e recibos)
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

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <Label htmlFor="cpf" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    CPF (para recibo/NFS-e)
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
                  <Label htmlFor="birthDate" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Data de Nascimento
                  </Label>
                  <Input
                    id="birthDate"
                    type="date"
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    className="mt-1 h-11 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <Label htmlFor="gender" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Gênero / Sexo Biológico
                  </Label>
                  <Select value={gender} onValueChange={setGender}>
                    <SelectTrigger id="gender" className="mt-1 h-11 rounded-xl text-sm">
                      <SelectValue placeholder="Selecione" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="masculino">Masculino</SelectItem>
                      <SelectItem value="feminino">Feminino</SelectItem>
                      <SelectItem value="outro">Outro</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                <div className="space-y-1.5 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800">
                  <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                    <ShieldAlert className="h-3.5 w-3.5 text-amber-500" /> Contato de Emergência (Segurança Clínica)
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      placeholder="Nome do familiar"
                      value={emergencyName}
                      onChange={(e) => setEmergencyName(e.target.value)}
                      className="h-9 text-xs rounded-lg"
                    />
                    <Input
                      placeholder="Telefone / Celular"
                      value={emergencyPhone}
                      onChange={(e) => setEmergencyPhone(e.target.value)}
                      className="h-9 text-xs rounded-lg"
                    />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 3. ESPORTES & METAS CLÍNICO-ESPORTIVAS (GOAL ATTAINMENT) */}
          <Card className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xs">
            <div className="p-5 border-b border-slate-100 dark:border-slate-800">
              <span className="text-xs font-bold text-cyan-600 uppercase tracking-wider">Etapa 3 de 5</span>
              <h3 className="font-bold text-base text-slate-900 dark:text-white mt-0.5">
                Esportes & Metas a Alcançar
              </h3>
            </div>
            <CardContent className="p-5 space-y-4">
              <div>
                <Label className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 block">
                  Quais esportes ou atividades físicas você pratica? (Selecione quantos quiser)
                </Label>
                <div className="flex flex-wrap gap-2">
                  {ESPORTES_POPULARES.map((esp) => {
                    const isSelected = selectedSports.includes(esp);
                    return (
                      <button
                        key={esp}
                        type="button"
                        onClick={() => toggleSport(esp)}
                        className={cn(
                          "px-3 py-1.5 rounded-xl text-xs font-medium border transition-all flex items-center gap-1.5",
                          isSelected
                            ? "bg-cyan-600 text-white border-cyan-600 shadow-xs"
                            : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100",
                        )}
                      >
                        {isSelected && <CheckCircle2 className="h-3 w-3" />}
                        {esp}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <Label htmlFor="frequency" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Com qual frequência você treina / se exercita?
                </Label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-1.5">
                  {FREQUENCIAS_ESPORTE.map((freq) => (
                    <button
                      key={freq}
                      type="button"
                      onClick={() => setSportFrequency(freq)}
                      className={cn(
                        "p-2.5 rounded-xl text-xs font-medium border text-center transition-all",
                        sportFrequency === freq
                          ? "bg-cyan-50 dark:bg-cyan-950/50 border-cyan-600 text-cyan-900 dark:text-cyan-200 font-bold"
                          : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300",
                      )}
                    >
                      {freq}
                    </button>
                  ))}
                </div>
              </div>

              {/* Meta Funcional / Esportiva com Data Alvo */}
              <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-700/80 space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-cyan-700 dark:text-cyan-400">
                  <Target className="h-4 w-4 text-cyan-600" />
                  <span>Seu Maior Objetivo / Meta com o Tratamento:</span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {OBJETIVOS_SUGERIDOS.map((sug) => (
                    <button
                      key={sug}
                      type="button"
                      onClick={() => setTargetGoal(sug)}
                      className={cn(
                        "text-[11px] px-2.5 py-1 rounded-lg border text-left transition-all",
                        targetGoal === sug
                          ? "bg-cyan-600 text-white border-cyan-600 font-bold"
                          : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-300",
                      )}
                    >
                      {sug}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  <div className="sm:col-span-2">
                    <Label htmlFor="targetGoal" className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                      Descreva sua meta ou evento pretendido:
                    </Label>
                    <Input
                      id="targetGoal"
                      placeholder="Ex: Correr a Meia Maratona de SP, jogar tênis sem dor no cotovelo..."
                      value={targetGoal}
                      onChange={(e) => setTargetGoal(e.target.value)}
                      className="mt-1 h-10 rounded-xl text-xs"
                    />
                  </div>
                  <div>
                    <Label htmlFor="targetGoalDate" className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                      Data da Meta / Prazo Previsto:
                    </Label>
                    <Input
                      id="targetGoalDate"
                      placeholder="Ex: Novembro/2026 ou 60 dias"
                      value={targetGoalDate}
                      onChange={(e) => setTargetGoalDate(e.target.value)}
                      className="mt-1 h-10 rounded-xl text-xs"
                    />
                  </div>
                </div>

                {/* Grau de limitação da dor para alcançar o objetivo */}
                <div className="pt-2 border-t border-slate-200/60 dark:border-slate-700/60 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      Quanto sua dor ou desconforto atual limita essa meta?
                    </span>
                    <span className="font-black text-cyan-600">
                      {painLimitationScore}/10 ({painLimitationScore <= 3 ? "Pouco" : painLimitationScore <= 7 ? "Moderadamente" : "Totalmente limitado"})
                    </span>
                  </div>
                  <Slider
                    value={[painLimitationScore]}
                    onValueChange={(val) => setPainLimitationScore(val[0])}
                    min={0}
                    max={10}
                    step={1}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 4. MAPA CORPORAL INTERATIVO DE DOR (ICC > 0.90) */}
          <Card className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xs">
            <div className="p-5 border-b border-slate-100 dark:border-slate-800">
              <span className="text-xs font-bold text-cyan-600 uppercase tracking-wider">Etapa 4 de 5</span>
              <h3 className="font-bold text-base text-slate-900 dark:text-white mt-0.5">
                Mapa Corporal de Dor Interativo
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Toque na imagem do corpo abaixo para marcar exatamente as regiões onde você sente dor ou desconforto.
              </p>
            </div>
            <CardContent className="p-5">
              <PatientPainMapPicker
                points={painPoints}
                onChange={setPainPoints}
              />
            </CardContent>
          </Card>

          {/* 5. PATOLOGIAS PRÉVIAS, CIRURGIAS & QUEIXA PRINCIPAL */}
          <Card className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xs">
            <div className="p-5 border-b border-slate-100 dark:border-slate-800">
              <span className="text-xs font-bold text-cyan-600 uppercase tracking-wider">Etapa 5 de 5</span>
              <h3 className="font-bold text-base text-slate-900 dark:text-white mt-0.5">
                Histórico Clínico, Patologias & Cirurgias
              </h3>
            </div>
            <CardContent className="p-5 space-y-5">
              {/* Patologias / Diagnósticos Conhecidos */}
              <div>
                <Label className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 block">
                  Você já possui algum diagnóstico médico ou patologia diagnosticada?
                </Label>
                <div className="flex flex-wrap gap-2 mb-2.5">
                  {PATOLOGIAS_COMUNS.map((pat) => {
                    const isSelected = selectedPathologies.includes(pat);
                    return (
                      <button
                        key={pat}
                        type="button"
                        onClick={() => togglePathology(pat)}
                        className={cn(
                          "px-3 py-1.5 rounded-xl text-xs font-medium border transition-all text-left flex items-center gap-1.5",
                          isSelected
                            ? "bg-amber-600 text-white border-amber-600 shadow-xs font-bold"
                            : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100",
                        )}
                      >
                        {isSelected && <CheckCircle2 className="h-3 w-3" />}
                        {pat}
                      </button>
                    );
                  })}
                </div>
                <Input
                  placeholder="Outra patologia ou laudo de exame (ex: Ressonância apontou condropatia grau 2)..."
                  value={otherPathology}
                  onChange={(e) => setOtherPathology(e.target.value)}
                  className="h-10 rounded-xl text-xs"
                />
              </div>

              {/* Condições Clínicas Não Ortopédicas */}
              <div className="p-4 bg-amber-50/50 dark:bg-amber-950/20 rounded-2xl border border-amber-200 dark:border-amber-800/60 space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900 dark:text-amber-200">
                  <ShieldAlert className="h-4 w-4 text-amber-600" />
                  <span>Condições Clínicas Gerais & Comorbidades</span>
                </div>
                <p className="text-[11px] text-slate-500">
                  Marque as condições que você possui para adaptarmos a intensidade do tratamento:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {CONDICOES_CLINICAS_COMUNS.map((cond) => {
                    const isChecked = nonOrthoConditions.includes(cond.label);
                    return (
                      <button
                        key={cond.id}
                        type="button"
                        onClick={() => {
                          setNonOrthoConditions((prev) =>
                            isChecked
                              ? prev.filter((c) => c !== cond.label)
                              : [...prev, cond.label],
                          );
                        }}
                        className={cn(
                          "p-2.5 rounded-xl border text-left text-xs transition-all flex items-start gap-2.5 cursor-pointer",
                          isChecked
                            ? "bg-amber-100/80 border-amber-400 text-amber-950 font-bold"
                            : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50",
                        )}
                      >
                        <div
                          className={cn(
                            "w-4 h-4 rounded border flex items-center justify-center shrink-0 mt-0.5",
                            isChecked ? "bg-amber-600 border-amber-600 text-white" : "border-slate-300",
                          )}
                        >
                          {isChecked && <CheckCircle2 className="w-3 h-3" />}
                        </div>
                        <div>
                          <div className="leading-tight font-semibold">{cond.label}</div>
                          <div className="text-[10px] text-slate-400 font-normal mt-0.5">{cond.desc}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex gap-2 pt-1">
                  <Input
                    placeholder="Outra condição clínica geral..."
                    value={newCustomCondition}
                    onChange={(e) => setNewCustomCondition(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        if (newCustomCondition.trim()) {
                          setNonOrthoConditions((prev) => [...prev, newCustomCondition.trim()]);
                          setNewCustomCondition("");
                        }
                      }
                    }}
                    className="h-9 text-xs"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      if (newCustomCondition.trim()) {
                        setNonOrthoConditions((prev) => [...prev, newCustomCondition.trim()]);
                        setNewCustomCondition("");
                      }
                    }}
                    className="shrink-0 h-9 text-xs"
                  >
                    <Plus className="h-3.5 w-3.5 mr-1" /> Adicionar
                  </Button>
                </div>
              </div>

              {/* Medicamentos de Uso Contínuo */}
              <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-700/80 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                    <Pill className="h-4 w-4 text-teal-600" />
                    <span>Medicamentos de Uso Contínuo</span>
                  </div>
                  <label className="flex items-center gap-1.5 text-xs text-slate-500 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={noMedications}
                      onChange={(e) => {
                        setNoMedications(e.target.checked);
                        if (e.target.checked) setMedications([]);
                      }}
                      className="rounded border-slate-300 text-teal-600"
                    />
                    <span>Não tomo remédios</span>
                  </label>
                </div>

                {!noMedications && (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <Input
                        placeholder="Nome (Ex: Losartana)"
                        value={medNameInput}
                        onChange={(e) => setMedNameInput(e.target.value)}
                        className="h-9 text-xs"
                      />
                      <Input
                        placeholder="Dosagem (Ex: 50mg)"
                        value={medDosageInput}
                        onChange={(e) => setMedDosageInput(e.target.value)}
                        className="h-9 text-xs"
                      />
                      <div className="flex gap-1.5">
                        <Input
                          placeholder="Motivo (Ex: Pressão)"
                          value={medReasonInput}
                          onChange={(e) => setMedReasonInput(e.target.value)}
                          className="h-9 text-xs"
                        />
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => {
                            if (medNameInput.trim()) {
                              setMedications((prev) => [
                                ...prev,
                                {
                                  name: medNameInput.trim(),
                                  dosage: medDosageInput.trim() || undefined,
                                  reason: medReasonInput.trim() || undefined,
                                },
                              ]);
                              setMedNameInput("");
                              setMedDosageInput("");
                              setMedReasonInput("");
                              setNoMedications(false);
                            }
                          }}
                          className="h-9 px-3 bg-teal-600 hover:bg-teal-700 text-white cursor-pointer"
                        >
                          <Plus className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>

                    {medications.length > 0 && (
                      <div className="space-y-1 pt-1">
                        {medications.map((m, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between p-2 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 text-xs"
                          >
                            <span>
                              <strong>{m.name}</strong> {m.dosage ? `(${m.dosage})` : ""} {m.reason ? `• ${m.reason}` : ""}
                            </span>
                            <button
                              type="button"
                              onClick={() => setMedications((prev) => prev.filter((_, i) => i !== idx))}
                              className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                              title="Remover medicamento"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Alergias Conhecidas */}
              <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-700/80 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                    <ShieldAlert className="h-4 w-4 text-amber-600" />
                    <span>Alergias Conhecidas</span>
                  </div>
                  <label className="flex items-center gap-1.5 text-xs text-slate-500 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={noAllergies}
                      onChange={(e) => {
                        setNoAllergies(e.target.checked);
                        if (e.target.checked) setAllergies([]);
                      }}
                      className="rounded border-slate-300 text-teal-600"
                    />
                    <span>Não tenho alergias</span>
                  </label>
                </div>

                {!noAllergies && (
                  <>
                    <div className="flex gap-2">
                      <Input
                        placeholder="Ex: Dipirona, Látex, Esparadrapo..."
                        value={allergyInput}
                        onChange={(e) => setAllergyInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            if (allergyInput.trim() && !allergies.includes(allergyInput.trim())) {
                              setAllergies((prev) => [...prev, allergyInput.trim()]);
                              setAllergyInput("");
                            }
                          }
                        }}
                        className="h-9 text-xs"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          if (allergyInput.trim() && !allergies.includes(allergyInput.trim())) {
                            setAllergies((prev) => [...prev, allergyInput.trim()]);
                            setAllergyInput("");
                          }
                        }}
                        className="h-9 shrink-0 text-xs cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5 mr-1" /> Adicionar
                      </Button>
                    </div>

                    {allergies.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {allergies.map((a, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 border border-rose-200 text-rose-800"
                          >
                            <span>{a}</span>
                            <button
                              type="button"
                              onClick={() => setAllergies((prev) => prev.filter((_, i) => i !== idx))}
                              className="text-rose-600 hover:text-rose-900 cursor-pointer"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Cirurgias Prévia Estruturadas com Lateralidade */}
              <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-700/80 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                    <Scissors className="h-4 w-4 text-cyan-600" />
                    <span>Já realizou alguma cirurgia prévia?</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setHasSurgeries(false);
                        setSurgeriesList([]);
                      }}
                      className={cn(
                        "px-3 py-1 rounded-xl text-xs font-bold border transition-all",
                        !hasSurgeries
                          ? "bg-slate-700 text-white border-slate-700 shadow-xs"
                          : "bg-white dark:bg-slate-800 border-slate-200 text-slate-600",
                      )}
                    >
                      Não
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setHasSurgeries(true);
                        if (surgeriesList.length === 0) handleAddSurgery();
                      }}
                      className={cn(
                        "px-3 py-1 rounded-xl text-xs font-bold border transition-all",
                        hasSurgeries
                          ? "bg-cyan-600 text-white border-cyan-600 shadow-xs"
                          : "bg-white dark:bg-slate-800 border-slate-200 text-slate-600",
                      )}
                    >
                      Sim
                    </button>
                  </div>
                </div>

                {hasSurgeries && (
                  <div className="space-y-2.5 pt-2">
                    {surgeriesList.map((surgery, index) => (
                      <div
                        key={index}
                        className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center shadow-xs"
                      >
                        <div className="sm:col-span-5">
                          <Label className="text-[10px] font-bold text-slate-500 uppercase">
                            Nome da Cirurgia / Procedimento
                          </Label>
                          <Input
                            placeholder="Ex: Reconstrução LCA, Artroscopia..."
                            value={surgery.procedure}
                            onChange={(e) => handleUpdateSurgery(index, "procedure", e.target.value)}
                            className="mt-1 h-9 text-xs rounded-lg"
                          />
                        </div>

                        <div className="sm:col-span-4">
                          <Label className="text-[10px] font-bold text-slate-500 uppercase">
                            Lateralidade / Membro
                          </Label>
                          <Select
                            value={surgery.laterality}
                            onValueChange={(val) => handleUpdateSurgery(index, "laterality", val)}
                          >
                            <SelectTrigger className="mt-1 h-9 text-xs rounded-lg">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="direito">Lado Direito</SelectItem>
                              <SelectItem value="esquerdo">Lado Esquerdo</SelectItem>
                              <SelectItem value="bilateral">Bilateral (Ambos)</SelectItem>
                              <SelectItem value="nao_se_aplica">Central (Coluna / Geral)</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="sm:col-span-2">
                          <Label className="text-[10px] font-bold text-slate-500 uppercase">
                            Ano / Data
                          </Label>
                          <Input
                            placeholder="Ex: 2023"
                            value={surgery.approximate_date || ""}
                            onChange={(e) => handleUpdateSurgery(index, "approximate_date", e.target.value)}
                            className="mt-1 h-9 text-xs rounded-lg"
                          />
                        </div>

                        <div className="sm:col-span-1 flex justify-end pt-3 sm:pt-0">
                          <button
                            type="button"
                            onClick={() => handleRemoveSurgery(index)}
                            className="p-1.5 text-slate-400 hover:text-red-600 transition-colors"
                            title="Remover cirurgia"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleAddSurgery}
                      className="gap-1.5 rounded-xl text-xs font-semibold border-cyan-200 text-cyan-800 hover:bg-cyan-50"
                    >
                      <Plus className="h-3.5 w-3.5" /> Adicionar Outra Cirurgia
                    </Button>
                  </div>
                )}
              </div>

              {/* Queixa Principal e Como nos conheceu */}
              <div>
                <Label htmlFor="complaint" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Descreva brevemente como a dor começou ou qual sua principal queixa:
                </Label>
                <Textarea
                  id="complaint"
                  placeholder="Ex: Senti um estalo no joelho durante corrida na esteira há 2 semanas; sinto dor na lombar ao levantar da cadeira..."
                  value={mainComplaint}
                  onChange={(e) => setMainComplaint(e.target.value)}
                  className="mt-1 rounded-xl text-xs min-h-[80px]"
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
                          ? "bg-cyan-50 dark:bg-cyan-950/50 border-cyan-600 text-cyan-800 dark:text-cyan-300 font-bold"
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
            {submitMutation.isPending ? "Gravando ficha e mapa de dor..." : "Enviar Ficha Cadastral & Mapa de Dor"}
          </Button>
        </form>
      </div>
    </div>
  );
}
