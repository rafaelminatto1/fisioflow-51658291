import React, { useState, useMemo, useEffect } from "react";
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Check,
  HeartPulse,
  Pill,
  Plus,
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

const PATOLOGIAS_ORTOPEDICAS_COMUNS = [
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

const TOTAL_STEPS = 8;

interface IntakeFocusFlowProps {
  initialData?: {
    patient_name?: string;
    phone?: string;
    email?: string;
    org_name?: string;
  };
  onSubmit: (payload: IntakeSubmitPayload) => Promise<void>;
  isSubmitting: boolean;
  onSwitchToClassic?: () => void;
}

export function IntakeFocusFlow({
  initialData,
  onSubmit,
  isSubmitting,
  onSwitchToClassic,
}: IntakeFocusFlowProps) {
  const [currentStep, setCurrentStep] = useState(1);
  const [seniorMode, setSeniorMode] = useState(false);
  const [seniorModeManualOverride, setSeniorModeManualOverride] = useState(false);

  // 1. Objetivo Principal
  const [patientType, setPatientType] = useState<"recovery" | "reabilitacao" | "ambos">("reabilitacao");
  const [selectedRecoveryMethods, setSelectedRecoveryMethods] = useState<string[]>([
    "🥾 Bota de Compressão Pneumática",
  ]);

  // 2. Identificação
  const [fullName, setFullName] = useState(initialData?.patient_name || "");
  const [birthDate, setBirthDate] = useState("");
  const [gender, setGender] = useState<string>("masculino");

  // 3. Contatos & Segurança
  const [phone, setPhone] = useState(initialData?.phone || "");
  const [email, setEmail] = useState(initialData?.email || "");
  const [cpf, setCpf] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [emergencyName, setEmergencyName] = useState("");
  const [emergencyPhone, setEmergencyPhone] = useState("");

  // 4. Esportes & Metas
  const [selectedSports, setSelectedSports] = useState<string[]>([]);
  const [sportFrequency, setSportFrequency] = useState("2 a 3 vezes por semana");
  const [targetGoal, setTargetGoal] = useState("");
  const [targetGoalDate, setTargetGoalDate] = useState("");
  const [painLimitationScore, setPainLimitationScore] = useState(5);

  // 5. Mapa de Dor
  const [painPoints, setPainPoints] = useState<IntakePainPoint[]>([]);

  // 6. Condições Clínicas & Não Ortopédicas
  const [nonOrthoConditions, setNonOrthoConditions] = useState<string[]>([]);
  const [newCustomCondition, setNewCustomCondition] = useState("");
  const [orthoPathologies, setOrthoPathologies] = useState<string[]>([]);
  const [otherPathology, setOtherPathology] = useState("");

  // 7. Medicamentos em Uso & Alergias
  const [medications, setMedications] = useState<IntakeMedicationItem[]>([]);
  const [medNameInput, setMedNameInput] = useState("");
  const [medDosageInput, setMedDosageInput] = useState("");
  const [medReasonInput, setMedReasonInput] = useState("");
  const [noMedications, setNoMedications] = useState(false);

  const [allergies, setAllergies] = useState<string[]>([]);
  const [allergyInput, setAllergyInput] = useState("");
  const [noAllergies, setNoAllergies] = useState(false);

  // 8. Cirurgias & Finalização
  const [hasSurgery, setHasSurgery] = useState<boolean | null>(null);
  const [surgeries, setSurgeries] = useState<IntakeSurgeryItem[]>([
    { procedure: "", laterality: "direito", approximate_date: "" },
  ]);
  const [mainComplaint, setMainComplaint] = useState("");
  const [acquisitionChannel, setAcquisitionChannel] = useState("Instagram (@activityfisioterapia)");

  // Detecção Inteligente de Idade para o Modo Sênior
  const calculatedAge = useMemo(() => {
    if (!birthDate || birthDate.length < 4) return null;
    const birthYear = parseInt(birthDate.slice(0, 4), 10);
    if (isNaN(birthYear) || birthYear < 1900) return null;
    const currentYear = new Date().getFullYear();
    const age = currentYear - birthYear;
    return age >= 0 && age <= 120 ? age : null;
  }, [birthDate]);

  useEffect(() => {
    if (!seniorModeManualOverride && calculatedAge !== null) {
      if (calculatedAge >= 60 && !seniorMode) {
        setSeniorMode(true);
        toast.info("Modo Conforto Visual ativado para facilitar sua leitura e toque!", {
          duration: 4000,
        });
      } else if (calculatedAge < 60 && seniorMode) {
        setSeniorMode(false);
      }
    }
  }, [calculatedAge, seniorMode, seniorModeManualOverride]);

  // Navegação
  const progressPercent = Math.round((currentStep / TOTAL_STEPS) * 100);

  const handleNext = () => {
    // Validações por passo
    if (currentStep === 1) {
      // Objetivo sempre selecionado
    } else if (currentStep === 2) {
      if (!fullName.trim()) {
        toast.error("Por favor, preencha o seu nome completo.");
        return;
      }
    } else if (currentStep === 3) {
      if (!phone.trim()) {
        toast.error("Por favor, informe seu WhatsApp para contato.");
        return;
      }
    }

    if (currentStep < TOTAL_STEPS) {
      setCurrentStep((prev) => prev + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handlePrev = () => {
    if (currentStep > 1) {
      setCurrentStep((prev) => prev - 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  // Funções de apoio
  const toggleSport = (sport: string) => {
    setSelectedSports((prev) =>
      prev.includes(sport) ? prev.filter((s) => s !== sport) : [...prev, sport],
    );
  };

  const toggleCondition = (condLabel: string) => {
    setNonOrthoConditions((prev) =>
      prev.includes(condLabel) ? prev.filter((c) => c !== condLabel) : [...prev, condLabel],
    );
  };

  const addCustomCondition = () => {
    if (!newCustomCondition.trim()) return;
    const trimmed = newCustomCondition.trim();
    if (!nonOrthoConditions.includes(trimmed)) {
      setNonOrthoConditions((prev) => [...prev, trimmed]);
    }
    setNewCustomCondition("");
  };

  const toggleOrthoPathology = (patho: string) => {
    setOrthoPathologies((prev) =>
      prev.includes(patho) ? prev.filter((p) => p !== patho) : [...prev, patho],
    );
  };

  const addMedication = () => {
    if (!medNameInput.trim()) {
      toast.error("Informe o nome do medicamento");
      return;
    }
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
  };

  const removeMedication = (index: number) => {
    setMedications((prev) => prev.filter((_, i) => i !== index));
  };

  const addAllergy = () => {
    if (!allergyInput.trim()) return;
    const trimmed = allergyInput.trim();
    if (!allergies.includes(trimmed)) {
      setAllergies((prev) => [...prev, trimmed]);
    }
    setAllergyInput("");
    setNoAllergies(false);
  };

  const removeAllergy = (index: number) => {
    setAllergies((prev) => prev.filter((_, i) => i !== index));
  };

  const addSurgery = () => {
    setSurgeries((prev) => [
      ...prev,
      { procedure: "", laterality: "direito", approximate_date: "" },
    ]);
  };

  const removeSurgery = (index: number) => {
    setSurgeries((prev) => prev.filter((_, i) => i !== index));
  };

  const updateSurgery = (
    index: number,
    field: keyof IntakeSurgeryItem,
    value: string,
  ) => {
    setSurgeries((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: value };
      return copy;
    });
  };

  const handleSubmit = async () => {
    if (!fullName.trim()) {
      toast.error("Nome completo é obrigatório");
      setCurrentStep(2);
      return;
    }

    const payload: IntakeSubmitPayload = {
      full_name: fullName.trim(),
      phone: phone.trim() || undefined,
      email: email.trim() || undefined,
      cpf: cpf.trim() || undefined,
      birth_date: birthDate || undefined,
      gender,
      neighborhood: neighborhood.trim() || undefined,
      emergency_contact_name: emergencyName.trim() || undefined,
      emergency_contact_phone: emergencyPhone.trim() || undefined,
      patient_type: patientType,
      sport_activity:
        selectedSports.length > 0
          ? selectedSports.join(", ")
          : patientType === "recovery"
            ? selectedRecoveryMethods.join(", ")
            : undefined,
      sport_frequency: sportFrequency,
      target_goal: targetGoal.trim() || undefined,
      target_goal_date: targetGoalDate.trim() || undefined,
      pain_limitation_score: painLimitationScore,
      pathologies: orthoPathologies,
      other_pathology: otherPathology.trim() || undefined,
      non_orthopedic_conditions: nonOrthoConditions,
      medications_list: noMedications ? [] : medications,
      allergies_list: noAllergies ? [] : allergies,
      surgeries_list:
        hasSurgery === true
          ? surgeries.filter((s) => s.procedure.trim().length > 0)
          : [],
      main_complaint: mainComplaint.trim() || undefined,
      pain_points: painPoints.map((p) => ({
        id: p.id,
        view: p.view,
        regionCode: p.regionCode,
        regionName: p.regionName,
        x: p.x,
        y: p.y,
        intensity: p.intensity,
        painType: p.painType,
        description: p.description,
      })),
      acquisition_channel: acquisitionChannel,
      layout_used: "focus",
      senior_mode_active: seniorMode,
    };

    await onSubmit(payload);
  };

  return (
    <div
      className={cn(
        "min-h-screen bg-slate-50 text-slate-900 transition-all duration-200 flex flex-col justify-between",
        seniorMode ? "text-lg" : "text-base",
      )}
    >
      {/* Barra de Progresso Superior e Ações de Acessibilidade */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 shadow-xs">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-teal-600 flex items-center justify-center text-white font-bold text-sm">
              FF
            </div>
            <div>
              <p className="text-xs font-semibold text-teal-700 tracking-wider uppercase">
                {initialData?.org_name || "Activity Fisioterapia"}
              </p>
              <h1 className="text-sm font-bold text-slate-900">
                Ficha de Admissão & Triagem
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Alternador do Modo Conforto Visual / Sênior */}
            <button
              type="button"
              onClick={() => {
                setSeniorModeManualOverride(true);
                setSeniorMode(!seniorMode);
              }}
              className={cn(
                "px-2.5 py-1 text-xs font-medium rounded-full border transition-colors flex items-center gap-1.5 cursor-pointer",
                seniorMode
                  ? "bg-amber-100 border-amber-300 text-amber-900 font-semibold"
                  : "bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200",
              )}
              title="Ativa letras maiores e botões mais fáceis de tocar"
            >
              <span>👁️</span>
              <span className="hidden sm:inline">
                {seniorMode ? "Conforto Visual Ativado" : "Conforto Visual"}
              </span>
            </button>

            {/* Alternador para Modo Formulário Completo */}
            {onSwitchToClassic && (
              <button
                type="button"
                onClick={onSwitchToClassic}
                className="px-2.5 py-1 text-xs font-medium rounded-full border border-slate-200 text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                title="Visualizar todas as seções em uma única página"
              >
                📄 <span className="hidden sm:inline">Modo Completo</span>
              </button>
            )}
          </div>
        </div>

        {/* Linha de Progresso */}
        <div className="w-full bg-slate-100 h-1.5 overflow-hidden">
          <div
            className="bg-teal-600 h-full transition-all duration-300 ease-out"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </header>

      {/* Conteúdo Principal Focado */}
      <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-8 sm:py-12 flex flex-col justify-center">
        {/* Indicador de Passo */}
        <div className="mb-4 flex items-center justify-between text-xs text-slate-500 font-medium">
          <span className="inline-flex items-center gap-1 text-teal-700 font-semibold bg-teal-50 px-2.5 py-1 rounded-full border border-teal-200">
            Passo {currentStep} de {TOTAL_STEPS}
          </span>
          <span>{progressPercent}% preenchido</span>
        </div>

        {/* ========================================================= */}
        {/* PASSO 1: QUAL O SEU OBJETIVO PRINCIPAL? */}
        {/* ========================================================= */}
        {currentStep === 1 && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-3 duration-300">
            <div>
              <h2
                className={cn(
                  "font-bold text-slate-900 tracking-tight",
                  seniorMode ? "text-3xl" : "text-2xl",
                )}
              >
                Qual é o seu objetivo principal hoje?
              </h2>
              <p
                className={cn(
                  "text-slate-600 mt-1",
                  seniorMode ? "text-lg" : "text-sm",
                )}
              >
                Selecione o serviço que melhor atende o que você busca na clínica.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4">
              <button
                type="button"
                onClick={() => setPatientType("reabilitacao")}
                className={cn(
                  "p-5 rounded-2xl border-2 text-left transition-all flex items-start gap-4 cursor-pointer",
                  patientType === "reabilitacao"
                    ? "border-teal-600 bg-teal-50/50 shadow-sm ring-2 ring-teal-600/20"
                    : "border-slate-200 bg-white hover:border-slate-300",
                )}
              >
                <div
                  className={cn(
                    "p-3 rounded-xl",
                    patientType === "reabilitacao"
                      ? "bg-teal-600 text-white"
                      : "bg-slate-100 text-slate-600",
                  )}
                >
                  <HeartPulse className="w-6 h-6" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <h3 className={cn("font-bold text-slate-900", seniorMode ? "text-xl" : "text-base")}>
                      Reabilitação & Fisioterapia Ortopédica
                    </h3>
                    {patientType === "reabilitacao" && (
                      <Check className="w-5 h-5 text-teal-600 font-bold" />
                    )}
                  </div>
                  <p className={cn("text-slate-500 mt-1", seniorMode ? "text-base" : "text-xs")}>
                    Tratamento de dores na coluna, joelhos, ombros, pós-operatório ou lesões do dia a dia e esporte.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPatientType("recovery")}
                className={cn(
                  "p-5 rounded-2xl border-2 text-left transition-all flex items-start gap-4 cursor-pointer",
                  patientType === "recovery"
                    ? "border-cyan-600 bg-cyan-50/50 shadow-sm ring-2 ring-cyan-600/20"
                    : "border-slate-200 bg-white hover:border-slate-300",
                )}
              >
                <div
                  className={cn(
                    "p-3 rounded-xl",
                    patientType === "recovery"
                      ? "bg-cyan-600 text-white"
                      : "bg-slate-100 text-slate-600",
                  )}
                >
                  <Activity className="w-6 h-6" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <h3 className={cn("font-bold text-slate-900", seniorMode ? "text-xl" : "text-base")}>
                      Recovery Esportivo
                    </h3>
                    {patientType === "recovery" && (
                      <Check className="w-5 h-5 text-cyan-600 font-bold" />
                    )}
                  </div>
                  <p className={cn("text-slate-500 mt-1", seniorMode ? "text-base" : "text-xs")}>
                    Recuperação muscular pós-treino ou prova (bota de compressão, gelo, liberação miofascial).
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPatientType("ambos")}
                className={cn(
                  "p-5 rounded-2xl border-2 text-left transition-all flex items-start gap-4 cursor-pointer",
                  patientType === "ambos"
                    ? "border-blue-600 bg-blue-50/50 shadow-sm ring-2 ring-blue-600/20"
                    : "border-slate-200 bg-white hover:border-slate-300",
                )}
              >
                <div
                  className={cn(
                    "p-3 rounded-xl",
                    patientType === "ambos"
                      ? "bg-blue-600 text-white"
                      : "bg-slate-100 text-slate-600",
                  )}
                >
                  <Sparkles className="w-6 h-6" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <h3 className={cn("font-bold text-slate-900", seniorMode ? "text-xl" : "text-base")}>
                      Ambos os Serviços
                    </h3>
                    {patientType === "ambos" && (
                      <Check className="w-5 h-5 text-blue-600 font-bold" />
                    )}
                  </div>
                  <p className={cn("text-slate-500 mt-1", seniorMode ? "text-base" : "text-xs")}>
                    Combinação de reabilitação fisioterapêutica e sessões de recovery muscular.
                  </p>
                </div>
              </button>
            </div>

            {(patientType === "recovery" || patientType === "ambos") && (
              <div className="p-4 bg-white rounded-2xl border border-slate-200 space-y-3">
                <Label className={cn("font-bold text-slate-800", seniorMode ? "text-base" : "text-xs")}>
                  Quais técnicas de Recovery você tem interesse?
                </Label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {RECOVERY_MODALITIES.map((item) => {
                    const isSelected = selectedRecoveryMethods.includes(item.label);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setSelectedRecoveryMethods((prev) =>
                            isSelected
                              ? prev.filter((m) => m !== item.label)
                              : [...prev, item.label],
                          );
                        }}
                        className={cn(
                          "p-3 rounded-xl border text-left text-xs transition-colors cursor-pointer",
                          isSelected
                            ? "bg-cyan-50 border-cyan-500 text-cyan-950 font-bold"
                            : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100",
                        )}
                      >
                        <div>{item.label}</div>
                        <div className="text-[11px] text-slate-500 font-normal mt-0.5">{item.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* PASSO 2: IDENTIFICAÇÃO & NASCIMENTO */}
        {/* ========================================================= */}
        {currentStep === 2 && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-3 duration-300">
            <div>
              <h2
                className={cn(
                  "font-bold text-slate-900 tracking-tight",
                  seniorMode ? "text-3xl" : "text-2xl",
                )}
              >
                Como devemos te chamar?
              </h2>
              <p
                className={cn(
                  "text-slate-600 mt-1",
                  seniorMode ? "text-lg" : "text-sm",
                )}
              >
                Seus dados cadastrais básicos para iniciarmos o seu prontuário clínico.
              </p>
            </div>

            <div className="space-y-5 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
              <div className="space-y-2">
                <Label
                  htmlFor="full-name"
                  className={cn("font-bold text-slate-800", seniorMode ? "text-lg" : "text-sm")}
                >
                  Nome Completo *
                </Label>
                <Input
                  id="full-name"
                  type="text"
                  placeholder="Ex: Carlos Eduardo de Oliveira"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  autoFocus
                  className={cn(
                    "border-slate-300 focus-visible:ring-teal-600",
                    seniorMode ? "h-14 text-xl px-4" : "h-12 text-base",
                  )}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label
                      htmlFor="birth-date"
                      className={cn("font-bold text-slate-800", seniorMode ? "text-lg" : "text-sm")}
                    >
                      Data de Nascimento
                    </Label>
                    {calculatedAge !== null && (
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                        {calculatedAge} anos
                      </span>
                    )}
                  </div>
                  <Input
                    id="birth-date"
                    type="date"
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    className={cn(
                      "border-slate-300 focus-visible:ring-teal-600",
                      seniorMode ? "h-14 text-lg px-4" : "h-12 text-base",
                    )}
                  />
                  {calculatedAge !== null && calculatedAge >= 60 && (
                    <p className="text-xs text-amber-800 bg-amber-50 p-2 rounded-lg border border-amber-200 flex items-center gap-1.5">
                      <span>✨</span>
                      <span>Modo Conforto Visual ativado para facilitar sua leitura.</span>
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label
                    htmlFor="gender"
                    className={cn("font-bold text-slate-800", seniorMode ? "text-lg" : "text-sm")}
                  >
                    Gênero / Sexo Biológico
                  </Label>
                  <Select value={gender} onValueChange={setGender}>
                    <SelectTrigger
                      id="gender"
                      className={cn(
                        "border-slate-300",
                        seniorMode ? "h-14 text-lg" : "h-12 text-base",
                      )}
                    >
                      <SelectValue placeholder="Selecione..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="masculino">Masculino</SelectItem>
                      <SelectItem value="feminino">Feminino</SelectItem>
                      <SelectItem value="outro">Outro / Prefiro não informar</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* PASSO 3: CONTATOS & SEGURANÇA */}
        {/* ========================================================= */}
        {currentStep === 3 && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-3 duration-300">
            <div>
              <h2
                className={cn(
                  "font-bold text-slate-900 tracking-tight",
                  seniorMode ? "text-3xl" : "text-2xl",
                )}
              >
                Seus dados de contato e segurança
              </h2>
              <p
                className={cn(
                  "text-slate-600 mt-1",
                  seniorMode ? "text-lg" : "text-sm",
                )}
              >
                Necessários para lembretes de sessão, emissão de recibos e segurança clínica.
              </p>
            </div>

            <div className="space-y-5 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label
                    htmlFor="phone"
                    className={cn("font-bold text-slate-800", seniorMode ? "text-lg" : "text-sm")}
                  >
                    WhatsApp / Celular *
                  </Label>
                  <Input
                    id="phone"
                    type="tel"
                    placeholder="(11) 98888-7777"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    autoFocus
                    className={cn(
                      "border-slate-300 focus-visible:ring-teal-600",
                      seniorMode ? "h-14 text-lg" : "h-12 text-base",
                    )}
                  />
                </div>

                <div className="space-y-2">
                  <Label
                    htmlFor="cpf"
                    className={cn("font-bold text-slate-800", seniorMode ? "text-lg" : "text-sm")}
                  >
                    CPF (p/ Recibo de Reembolso e NFS-e)
                  </Label>
                  <Input
                    id="cpf"
                    type="text"
                    placeholder="000.000.000-00"
                    value={cpf}
                    onChange={(e) => setCpf(e.target.value)}
                    className={cn(
                      "border-slate-300 focus-visible:ring-teal-600",
                      seniorMode ? "h-14 text-lg" : "h-12 text-base",
                    )}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label
                    htmlFor="email"
                    className={cn("font-bold text-slate-800", seniorMode ? "text-lg" : "text-sm")}
                  >
                    E-mail
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="seu.email@exemplo.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={cn(
                      "border-slate-300 focus-visible:ring-teal-600",
                      seniorMode ? "h-14 text-lg" : "h-12 text-base",
                    )}
                  />
                </div>

                <div className="space-y-2">
                  <Label
                    htmlFor="neighborhood"
                    className={cn("font-bold text-slate-800", seniorMode ? "text-lg" : "text-sm")}
                  >
                    Bairro de Residência em SP
                  </Label>
                  <Input
                    id="neighborhood"
                    type="text"
                    placeholder="Ex: Mooca, Tatuapé, Anália Franco..."
                    value={neighborhood}
                    onChange={(e) => setNeighborhood(e.target.value)}
                    className={cn(
                      "border-slate-300 focus-visible:ring-teal-600",
                      seniorMode ? "h-14 text-lg" : "h-12 text-base",
                    )}
                  />
                </div>
              </div>

              {/* Contato de Emergência */}
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                <div className="flex items-center gap-2 text-slate-800 font-bold text-xs uppercase tracking-wider">
                  <ShieldAlert className="w-4 h-4 text-amber-600" />
                  <span>Contato de Emergência (Recomendado)</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input
                    placeholder="Nome do contato (Ex: Maria / Esposa)"
                    value={emergencyName}
                    onChange={(e) => setEmergencyName(e.target.value)}
                    className={cn("bg-white", seniorMode ? "h-12 text-base" : "h-10 text-sm")}
                  />
                  <Input
                    placeholder="Telefone / Celular com DDD"
                    value={emergencyPhone}
                    onChange={(e) => setEmergencyPhone(e.target.value)}
                    className={cn("bg-white", seniorMode ? "h-12 text-base" : "h-10 text-sm")}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* PASSO 4: ESPORTES & METAS */}
        {/* ========================================================= */}
        {currentStep === 4 && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-3 duration-300">
            <div>
              <h2
                className={cn(
                  "font-bold text-slate-900 tracking-tight",
                  seniorMode ? "text-3xl" : "text-2xl",
                )}
              >
                Esportes e Metas a Alcançar
              </h2>
              <p
                className={cn(
                  "text-slate-600 mt-1",
                  seniorMode ? "text-lg" : "text-sm",
                )}
              >
                Conte-nos sobre sua rotina física e o que você deseja reconquistar ou realizar.
              </p>
            </div>

            <div className="space-y-5 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
              <div className="space-y-2">
                <Label className={cn("font-bold text-slate-800", seniorMode ? "text-lg" : "text-sm")}>
                  Quais esportes ou atividades você pratica? (Selecione quantos quiser)
                </Label>
                <div className="flex flex-wrap gap-2 pt-1">
                  {ESPORTES_POPULARES.map((sport) => {
                    const active = selectedSports.includes(sport);
                    return (
                      <button
                        key={sport}
                        type="button"
                        onClick={() => toggleSport(sport)}
                        className={cn(
                          "px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer",
                          active
                            ? "bg-teal-600 text-white shadow-xs"
                            : "bg-slate-100 text-slate-700 hover:bg-slate-200",
                          seniorMode ? "text-sm py-2.5 px-4" : "",
                        )}
                      >
                        {sport}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <Label className={cn("font-bold text-slate-800", seniorMode ? "text-lg" : "text-sm")}>
                  Com qual frequência semanal você treina?
                </Label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {FREQUENCIAS_ESPORTE.map((freq) => (
                    <button
                      key={freq}
                      type="button"
                      onClick={() => setSportFrequency(freq)}
                      className={cn(
                        "p-3 rounded-xl border text-xs font-semibold text-left transition-colors cursor-pointer",
                        sportFrequency === freq
                          ? "bg-teal-50 border-teal-600 text-teal-900 ring-1 ring-teal-600"
                          : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100",
                        seniorMode ? "text-sm p-3.5" : "",
                      )}
                    >
                      {freq}
                    </button>
                  ))}
                </div>
              </div>

              {/* Meta Clínica/Esportiva */}
              <div className="p-4 bg-teal-50/60 rounded-xl border border-teal-200 space-y-3">
                <div className="flex items-center gap-2 text-teal-900 font-bold text-xs uppercase tracking-wider">
                  <Target className="w-4 h-4 text-teal-600" />
                  <span>Sua Maior Meta com o Tratamento</span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {OBJETIVOS_SUGERIDOS.map((sug) => (
                    <button
                      key={sug}
                      type="button"
                      onClick={() => setTargetGoal(sug)}
                      className="px-2.5 py-1 text-[11px] bg-white border border-teal-200 text-teal-800 rounded-lg hover:bg-teal-100 transition-colors cursor-pointer"
                    >
                      {sug}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <Input
                      placeholder="Descreva sua meta (Ex: Correr Meia Maratona, agachar sem dor...)"
                      value={targetGoal}
                      onChange={(e) => setTargetGoal(e.target.value)}
                      className="bg-white border-teal-200"
                    />
                  </div>
                  <div>
                    <Input
                      placeholder="Data ou prazo (Ex: Dezembro/2026)"
                      value={targetGoalDate}
                      onChange={(e) => setTargetGoalDate(e.target.value)}
                      className="bg-white border-teal-200"
                    />
                  </div>
                </div>

                {/* Régua de Limitação da Dor */}
                <div className="space-y-2 pt-2 border-t border-teal-200/60">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                    <span>Quanto a dor/desconforto limita sua meta hoje?</span>
                    <span className="text-teal-700 font-bold">{painLimitationScore} / 10</span>
                  </div>
                  <Slider
                    value={[painLimitationScore]}
                    min={0}
                    max={10}
                    step={1}
                    onValueChange={(val) => setPainLimitationScore(val[0])}
                    className="py-1"
                  />
                  <div className="flex justify-between text-[10px] text-slate-400">
                    <span>0: Não limita nada</span>
                    <span>5: Limita moderadamente</span>
                    <span>10: Limita totalmente</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* PASSO 5: MAPA CORPORAL DE DOR */}
        {/* ========================================================= */}
        {currentStep === 5 && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-3 duration-300">
            <div>
              <h2
                className={cn(
                  "font-bold text-slate-900 tracking-tight",
                  seniorMode ? "text-3xl" : "text-2xl",
                )}
              >
                Onde você sente dor ou desconforto?
              </h2>
              <p
                className={cn(
                  "text-slate-600 mt-1",
                  seniorMode ? "text-lg" : "text-sm",
                )}
              >
                Toque na imagem do corpo abaixo para marcar a região exata, o nível de dor e o tipo de sensação.
              </p>
            </div>

            <div className="bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-xs">
              <PatientPainMapPicker
                points={painPoints}
                onChange={setPainPoints}
              />
              <p className="text-center text-xs text-slate-400 mt-3">
                * Se não estiver sentindo dor no momento (ex: apenas Recovery preventivo), você pode avançar sem marcar.
              </p>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* PASSO 6: CONDIÇÕES DE SAÚDE & NÃO ORTOPÉDICAS */}
        {/* ========================================================= */}
        {currentStep === 6 && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-3 duration-300">
            <div>
              <h2
                className={cn(
                  "font-bold text-slate-900 tracking-tight",
                  seniorMode ? "text-3xl" : "text-2xl",
                )}
              >
                Condições de Saúde Geral
              </h2>
              <p
                className={cn(
                  "text-slate-600 mt-1",
                  seniorMode ? "text-lg" : "text-sm",
                )}
              >
                Doenças cardiovasculares, diabetes e osteoporose influenciam diretamente a carga e a cicatrização dos exercícios.
              </p>
            </div>

            <div className="space-y-5 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
              {/* Checkboxes Rápidos de Condições Não Ortopédicas */}
              <div className="space-y-3">
                <Label className={cn("font-bold text-slate-800 block", seniorMode ? "text-lg" : "text-sm")}>
                  Você possui ou já foi diagnosticado com alguma dessas condições?
                </Label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {CONDICOES_CLINICAS_COMUNS.map((cond) => {
                    const isChecked = nonOrthoConditions.includes(cond.label);
                    return (
                      <button
                        key={cond.id}
                        type="button"
                        onClick={() => toggleCondition(cond.label)}
                        className={cn(
                          "p-3.5 rounded-xl border text-left transition-all flex items-start gap-3 cursor-pointer",
                          isChecked
                            ? "bg-amber-50 border-amber-500 text-amber-950 font-semibold ring-1 ring-amber-500"
                            : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100",
                        )}
                      >
                        <div
                          className={cn(
                            "w-5 h-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5",
                            isChecked
                              ? "bg-amber-600 border-amber-600 text-white"
                              : "border-slate-300 bg-white",
                          )}
                        >
                          {isChecked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </div>
                        <div>
                          <div className={cn("text-xs font-bold leading-tight", seniorMode ? "text-sm" : "")}>
                            {cond.label}
                          </div>
                          <div className="text-[11px] text-slate-500 font-normal mt-0.5 leading-snug">
                            {cond.desc}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Adicionar outra condição clínica */}
                <div className="pt-2 flex gap-2">
                  <Input
                    placeholder="Outra condição de saúde (Ex: Hipotireoidismo, Arritmia...)"
                    value={newCustomCondition}
                    onChange={(e) => setNewCustomCondition(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addCustomCondition();
                      }
                    }}
                    className="border-slate-300 text-sm"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={addCustomCondition}
                    className="shrink-0 border-slate-300 hover:bg-slate-100"
                  >
                    <Plus className="w-4 h-4 mr-1" /> Adicionar
                  </Button>
                </div>
              </div>

              {/* Patologias Ortopédicas */}
              <div className="space-y-3 pt-4 border-t border-slate-200">
                <Label className={cn("font-bold text-slate-800 block", seniorMode ? "text-lg" : "text-sm")}>
                  Diagnóstico ou patologia ortopédica prévia:
                </Label>
                <div className="flex flex-wrap gap-1.5">
                  {PATOLOGIAS_ORTOPEDICAS_COMUNS.map((patho) => {
                    const active = orthoPathologies.includes(patho);
                    return (
                      <button
                        key={patho}
                        type="button"
                        onClick={() => toggleOrthoPathology(patho)}
                        className={cn(
                          "px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer",
                          active
                            ? "bg-teal-700 text-white font-semibold"
                            : "bg-slate-100 text-slate-700 hover:bg-slate-200",
                        )}
                      >
                        {patho}
                      </button>
                    );
                  })}
                </div>
                <Input
                  placeholder="Outro diagnóstico médico ou laudo de exame recente (Ressonância, RX...)"
                  value={otherPathology}
                  onChange={(e) => setOtherPathology(e.target.value)}
                  className="border-slate-300 text-sm"
                />
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* PASSO 7: MEDICAMENTOS EM USO & ALERGIAS */}
        {/* ========================================================= */}
        {currentStep === 7 && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-3 duration-300">
            <div>
              <h2
                className={cn(
                  "font-bold text-slate-900 tracking-tight",
                  seniorMode ? "text-3xl" : "text-2xl",
                )}
              >
                Medicamentos & Alergias
              </h2>
              <p
                className={cn(
                  "text-slate-600 mt-1",
                  seniorMode ? "text-lg" : "text-sm",
                )}
              >
                Informações cruciais para a segurança das técnicas manuais e prescrição terapêutica.
              </p>
            </div>

            <div className="space-y-6 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
              {/* Módulo de Medicamentos */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Pill className="w-5 h-5 text-teal-600" />
                    <Label className={cn("font-bold text-slate-900", seniorMode ? "text-lg" : "text-base")}>
                      Medicamentos de Uso Contínuo
                    </Label>
                  </div>
                  <label className="flex items-center gap-2 text-xs text-slate-500 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={noMedications}
                      onChange={(e) => {
                        setNoMedications(e.target.checked);
                        if (e.target.checked) setMedications([]);
                      }}
                      className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                    />
                    <span>Não tomo remédios</span>
                  </label>
                </div>

                {!noMedications && (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-3 bg-slate-50 rounded-xl border border-slate-200">
                      <Input
                        placeholder="Nome do remédio (Ex: Losartana)"
                        value={medNameInput}
                        onChange={(e) => setMedNameInput(e.target.value)}
                        className="bg-white text-xs sm:text-sm"
                      />
                      <Input
                        placeholder="Dosagem (Ex: 50mg 1x ao dia)"
                        value={medDosageInput}
                        onChange={(e) => setMedDosageInput(e.target.value)}
                        className="bg-white text-xs sm:text-sm"
                      />
                      <div className="flex gap-2">
                        <Input
                          placeholder="Motivo (Ex: Pressão alta)"
                          value={medReasonInput}
                          onChange={(e) => setMedReasonInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              addMedication();
                            }
                          }}
                          className="bg-white text-xs sm:text-sm"
                        />
                        <Button
                          type="button"
                          onClick={addMedication}
                          className="bg-teal-600 hover:bg-teal-700 text-white shrink-0 px-3"
                        >
                          <Plus className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>

                    {/* Lista de Medicamentos Cadastrados */}
                    {medications.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        {medications.map((m, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between p-2.5 bg-teal-50/80 rounded-lg border border-teal-200 text-xs text-teal-950 font-medium"
                          >
                            <div>
                              <span className="font-bold">{m.name}</span>
                              {m.dosage && <span className="ml-1.5 text-teal-800">({m.dosage})</span>}
                              {m.reason && <span className="ml-1.5 text-teal-700">• {m.reason}</span>}
                            </div>
                            <button
                              type="button"
                              onClick={() => removeMedication(idx)}
                              className="text-slate-400 hover:text-rose-600 p-1 rounded-md cursor-pointer"
                              title="Remover medicamento"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Módulo de Alergias */}
              <div className="space-y-3 pt-4 border-t border-slate-200">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="w-5 h-5 text-amber-600" />
                    <Label className={cn("font-bold text-slate-900", seniorMode ? "text-lg" : "text-base")}>
                      Alergias Conhecidas
                    </Label>
                  </div>
                  <label className="flex items-center gap-2 text-xs text-slate-500 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={noAllergies}
                      onChange={(e) => {
                        setNoAllergies(e.target.checked);
                        if (e.target.checked) setAllergies([]);
                      }}
                      className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                    />
                    <span>Não tenho alergias</span>
                  </label>
                </div>

                {!noAllergies && (
                  <>
                    <div className="flex gap-2">
                      <Input
                        placeholder="Ex: Dipirona, Anti-inflamatórios, Látex, Esparadrapo/Bandagem..."
                        value={allergyInput}
                        onChange={(e) => setAllergyInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addAllergy();
                          }
                        }}
                        className="border-slate-300 text-xs sm:text-sm"
                      />
                      <Button
                        type="button"
                        onClick={addAllergy}
                        variant="outline"
                        className="border-slate-300 hover:bg-slate-100 shrink-0"
                      >
                        <Plus className="w-4 h-4 mr-1" /> Adicionar
                      </Button>
                    </div>

                    {/* Tags de Alergias */}
                    {allergies.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {allergies.map((a, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-50 border border-rose-200 text-rose-800"
                          >
                            <span>{a}</span>
                            <button
                              type="button"
                              onClick={() => removeAllergy(idx)}
                              className="text-rose-600 hover:text-rose-900 cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* PASSO 8: CIRURGIAS & FINALIZAÇÃO */}
        {/* ========================================================= */}
        {currentStep === 8 && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-3 duration-300">
            <div>
              <h2
                className={cn(
                  "font-bold text-slate-900 tracking-tight",
                  seniorMode ? "text-3xl" : "text-2xl",
                )}
              >
                Cirurgias Prévias & Conclusão
              </h2>
              <p
                className={cn(
                  "text-slate-600 mt-1",
                  seniorMode ? "text-lg" : "text-sm",
                )}
              >
                Última etapa para finalizarmos e montarmos seu plano de atendimento individualizado.
              </p>
            </div>

            <div className="space-y-5 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
              {/* Já realizou cirurgia? */}
              <div className="space-y-3">
                <Label className={cn("font-bold text-slate-800 block", seniorMode ? "text-lg" : "text-sm")}>
                  Já realizou alguma cirurgia ou procedimento ortopédico?
                </Label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setHasSurgery(false)}
                    className={cn(
                      "p-3.5 rounded-xl border font-bold text-xs sm:text-sm text-center transition-colors cursor-pointer",
                      hasSurgery === false
                        ? "bg-slate-900 border-slate-900 text-white"
                        : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100",
                    )}
                  >
                    Não, nunca fiz cirurgias
                  </button>
                  <button
                    type="button"
                    onClick={() => setHasSurgery(true)}
                    className={cn(
                      "p-3.5 rounded-xl border font-bold text-xs sm:text-sm text-center transition-colors cursor-pointer",
                      hasSurgery === true
                        ? "bg-teal-600 border-teal-600 text-white"
                        : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100",
                    )}
                  >
                    Sim, já operei
                  </button>
                </div>

                {hasSurgery === true && (
                  <div className="space-y-3 p-4 bg-slate-50 rounded-xl border border-slate-200">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                        Procedimentos Realizados
                      </Label>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={addSurgery}
                        className="text-xs h-7 border-teal-300 text-teal-700 hover:bg-teal-50"
                      >
                        <Plus className="w-3.5 h-3.5 mr-1" /> Adicionar Outra
                      </Button>
                    </div>

                    {surgeries.map((surg, idx) => (
                      <div key={idx} className="p-3 bg-white rounded-lg border border-slate-200 space-y-2">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <div className="sm:col-span-1">
                            <Label className="text-[11px] text-slate-500">Nome da Cirurgia</Label>
                            <Input
                              placeholder="Ex: Reconstrução LCA..."
                              value={surg.procedure}
                              onChange={(e) => updateSurgery(idx, "procedure", e.target.value)}
                              className="text-xs h-9"
                            />
                          </div>
                          <div>
                            <Label className="text-[11px] text-slate-500">Membro / Lateralidade</Label>
                            <Select
                              value={surg.laterality}
                              onValueChange={(val) => updateSurgery(idx, "laterality", val)}
                            >
                              <SelectTrigger className="text-xs h-9">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="direito">Lado Direito</SelectItem>
                                <SelectItem value="esquerdo">Lado Esquerdo</SelectItem>
                                <SelectItem value="bilateral">Bilateral</SelectItem>
                                <SelectItem value="central">Central / Coluna</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="flex items-end gap-1.5">
                            <div className="flex-1">
                              <Label className="text-[11px] text-slate-500">Ano / Data</Label>
                              <Input
                                placeholder="Ex: 2021"
                                value={surg.approximate_date || ""}
                                onChange={(e) =>
                                  updateSurgery(idx, "approximate_date", e.target.value)
                                }
                                className="text-xs h-9"
                              />
                            </div>
                            {surgeries.length > 1 && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => removeSurgery(idx)}
                                className="h-9 w-9 text-slate-400 hover:text-rose-600"
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Queixa Principal Livre */}
              <div className="space-y-2 pt-2">
                <Label className={cn("font-bold text-slate-800", seniorMode ? "text-lg" : "text-sm")}>
                  Conte resumidamente como a dor começou ou qual sua principal queixa:
                </Label>
                <Textarea
                  placeholder="Ex: Começou após uma corrida na esteira há 2 semanas; sinto incômodo ao levantar da cadeira..."
                  value={mainComplaint}
                  onChange={(e) => setMainComplaint(e.target.value)}
                  className="border-slate-300 text-sm min-h-[90px]"
                />
              </div>

              {/* Canal de Aquisição */}
              <div className="space-y-2 pt-2">
                <Label className={cn("font-bold text-slate-800", seniorMode ? "text-lg" : "text-sm")}>
                  Como você conheceu a Activity Fisioterapia?
                </Label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {CANAIS_AQUISICAO.map((canal) => (
                    <button
                      key={canal}
                      type="button"
                      onClick={() => setAcquisitionChannel(canal)}
                      className={cn(
                        "p-2.5 rounded-xl border text-xs font-semibold text-left transition-colors cursor-pointer",
                        acquisitionChannel === canal
                          ? "bg-teal-50 border-teal-600 text-teal-900 font-bold"
                          : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100",
                      )}
                    >
                      {canal}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Barra de Navegação Inferior Fixa */}
      <footer className="sticky bottom-0 z-30 bg-white border-t border-slate-200 py-4 shadow-md">
        <div className="max-w-2xl mx-auto px-4 flex items-center justify-between gap-3">
          {currentStep > 1 ? (
            <Button
              type="button"
              variant="outline"
              onClick={handlePrev}
              disabled={isSubmitting}
              className={cn(
                "border-slate-300 text-slate-700 hover:bg-slate-100 font-semibold",
                seniorMode ? "h-14 px-6 text-base" : "h-12 px-5",
              )}
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Voltar
            </Button>
          ) : (
            <div />
          )}

          {currentStep < TOTAL_STEPS ? (
            <Button
              type="button"
              onClick={handleNext}
              className={cn(
                "bg-teal-600 hover:bg-teal-700 text-white font-bold shadow-sm transition-all",
                seniorMode ? "h-14 px-8 text-lg" : "h-12 px-6 text-base",
              )}
            >
              Avançar
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          ) : (
            <Button
              type="button"
              onClick={handleSubmit}
              disabled={isSubmitting}
              className={cn(
                "bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-md transition-all",
                seniorMode ? "h-14 px-8 text-lg" : "h-12 px-6 text-base",
              )}
            >
              {isSubmitting ? (
                <span>Enviando dados...</span>
              ) : (
                <span className="flex items-center gap-2">
                  <Send className="w-4 h-4" />
                  Concluir e Enviar Ficha
                </span>
              )}
            </Button>
          )}
        </div>
      </footer>
    </div>
  );
}
