import React, { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { Flame, Info, Plus, Trash2, X } from "lucide-react";

export interface IntakePainPoint {
  id: string;
  view: "front" | "back";
  regionCode: string;
  regionName: string;
  x: number;
  y: number;
  intensity: number; // 1 to 10
  painType: string;
  description?: string;
}

interface PatientPainMapPickerProps {
  points: IntakePainPoint[];
  onChange: (points: IntakePainPoint[]) => void;
  className?: string;
}

// Regiões anatômicas calibradas (coordenadas % no SVG 100x100)
const ANATOMICAL_REGIONS = {
  front: [
    { code: "head_front", name: "Cabeça / Face", x: 50, y: 10, width: 14, height: 10 },
    { code: "neck_front", name: "Pescoço / Cervical", x: 50, y: 18, width: 12, height: 6 },
    { code: "shoulder_right", name: "Ombro Direito", x: 30, y: 22, width: 14, height: 8 },
    { code: "shoulder_left", name: "Ombro Esquerdo", x: 70, y: 22, width: 14, height: 8 },
    { code: "chest_right", name: "Peito Direito", x: 40, y: 28, width: 14, height: 10 },
    { code: "chest_left", name: "Peito Esquerdo", x: 60, y: 28, width: 14, height: 10 },
    { code: "arm_right", name: "Braço Direito", x: 22, y: 32, width: 10, height: 14 },
    { code: "arm_left", name: "Braço Esquerdo", x: 78, y: 32, width: 10, height: 14 },
    { code: "elbow_right", name: "Cotovelo Direito", x: 20, y: 44, width: 10, height: 8 },
    { code: "elbow_left", name: "Cotovelo Esquerdo", x: 80, y: 44, width: 10, height: 8 },
    { code: "forearm_right", name: "Antebraço Direito", x: 18, y: 52, width: 10, height: 12 },
    { code: "forearm_left", name: "Antebraço Esquerdo", x: 82, y: 52, width: 10, height: 12 },
    { code: "wrist_hand_right", name: "Punho / Mão Direita", x: 14, y: 64, width: 10, height: 10 },
    { code: "wrist_hand_left", name: "Punho / Mão Esquerda", x: 86, y: 64, width: 10, height: 10 },
    { code: "abdomen", name: "Abdômen / Estômago", x: 50, y: 38, width: 22, height: 12 },
    { code: "pelvis_hip_right", name: "Quadril / Virilha Direita", x: 42, y: 52, width: 12, height: 10 },
    { code: "pelvis_hip_left", name: "Quadril / Virilha Esquerda", x: 58, y: 52, width: 12, height: 10 },
    { code: "thigh_right_front", name: "Coxa Direita", x: 40, y: 64, width: 13, height: 14 },
    { code: "thigh_left_front", name: "Coxa Esquerda", x: 60, y: 64, width: 13, height: 14 },
    { code: "knee_right_front", name: "Joelho Direito", x: 40, y: 76, width: 12, height: 8 },
    { code: "knee_left_front", name: "Joelho Esquerdo", x: 60, y: 76, width: 12, height: 8 },
    { code: "shin_right", name: "Canela Direita", x: 39, y: 85, width: 11, height: 10 },
    { code: "shin_left", name: "Canela Esquerda", x: 61, y: 85, width: 11, height: 10 },
    { code: "ankle_foot_right", name: "Tornozelo / Pé Direito", x: 38, y: 94, width: 12, height: 7 },
    { code: "ankle_foot_left", name: "Tornozelo / Pé Esquerdo", x: 62, y: 94, width: 12, height: 7 },
  ],
  back: [
    { code: "head_back", name: "Nuca / Cabeça Posterior", x: 50, y: 10, width: 14, height: 10 },
    { code: "cervical_back", name: "Coluna Cervical", x: 50, y: 18, width: 12, height: 6 },
    { code: "trapezius_right", name: "Trapézio / Ombro Direito", x: 32, y: 22, width: 14, height: 8 },
    { code: "trapezius_left", name: "Trapézio / Ombro Esquerdo", x: 68, y: 22, width: 14, height: 8 },
    { code: "upper_back_right", name: "Dorsal / Escápula Direita", x: 40, y: 28, width: 14, height: 12 },
    { code: "upper_back_left", name: "Dorsal / Escápula Esquerda", x: 60, y: 28, width: 14, height: 12 },
    { code: "spine_thoracic", name: "Coluna Torácica (Meio)", x: 50, y: 30, width: 10, height: 12 },
    { code: "lumbar_spine", name: "Coluna Lombar (Baixa)", x: 50, y: 44, width: 18, height: 10 },
    { code: "glute_right", name: "Glúteo Direito", x: 41, y: 54, width: 14, height: 12 },
    { code: "glute_left", name: "Glúteo Esquerdo", x: 59, y: 54, width: 14, height: 12 },
    { code: "hamstring_right", name: "Posterior Coxa Direita", x: 40, y: 66, width: 13, height: 14 },
    { code: "hamstring_left", name: "Posterior Coxa Esquerda", x: 60, y: 66, width: 13, height: 14 },
    { code: "popliteal_right", name: "Atrás do Joelho Direito", x: 40, y: 76, width: 12, height: 8 },
    { code: "popliteal_left", name: "Atrás do Joelho Esquerdo", x: 60, y: 76, width: 12, height: 8 },
    { code: "calf_right_back", name: "Panturrilha Direita", x: 39, y: 85, width: 12, height: 11 },
    { code: "calf_left_back", name: "Panturrilha Esquerda", x: 61, y: 85, width: 12, height: 11 },
    { code: "achilles_right", name: "Tendão Aquiles / Calcanhar D", x: 38, y: 94, width: 12, height: 7 },
    { code: "achilles_left", name: "Tendão Aquiles / Calcanhar E", x: 62, y: 94, width: 12, height: 7 },
  ],
};

const PAIN_SENSATIONS = [
  { label: "Pontada / Aguda", icon: "📍" },
  { label: "Queimação / Ardência", icon: "🔥" },
  { label: "Latejante / Pulsante", icon: "💓" },
  { label: "Peso / Cansaço", icon: "🏋️" },
  { label: "Rigidez / Travamento", icon: "🔒" },
  { label: "Formigamento / Dormência", icon: "✨" },
  { label: "Choque / Radiação", icon: "⚡" },
];

function getIntensityColor(intensity: number): string {
  if (intensity <= 3) return "#10b981"; // Verde (Leve)
  if (intensity <= 6) return "#f59e0b"; // Amarelo/Laranja (Moderada)
  if (intensity <= 8) return "#ef4444"; // Vermelho (Intensa)
  return "#991b1b"; // Vermelho escuro (Insuportável)
}

function getIntensityLabel(intensity: number): string {
  if (intensity <= 2) return "1-2: Dor Leve (desconforto brando)";
  if (intensity <= 4) return "3-4: Dor Moderada (incomoda nas atividades)";
  if (intensity <= 6) return "5-6: Dor Moderada-Alta (atrapalha o movimento)";
  if (intensity <= 8) return "7-8: Dor Intensa (limita bastante a rotina)";
  return "9-10: Dor Severa / Insuportável (impede movimentos)";
}

export function PatientPainMapPicker({
  points,
  onChange,
  className,
}: PatientPainMapPickerProps) {
  const [view, setView] = useState<"front" | "back">("front");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [pendingRegion, setPendingRegion] = useState<{
    code: string;
    name: string;
    x: number;
    y: number;
  } | null>(null);

  // Dialog State
  const [intensity, setIntensity] = useState<number>(5);
  const [selectedSensation, setSelectedSensation] = useState<string>("Pontada / Aguda");
  const [description, setDescription] = useState<string>("");

  const currentRegions = ANATOMICAL_REGIONS[view];

  const handleRegionClick = (region: (typeof ANATOMICAL_REGIONS.front)[0]) => {
    const existing = points.find((p) => p.regionCode === region.code && p.view === view);
    if (existing) {
      setIntensity(existing.intensity);
      setSelectedSensation(existing.painType);
      setDescription(existing.description || "");
    } else {
      setIntensity(5);
      setSelectedSensation("Pontada / Aguda");
      setDescription("");
    }
    setPendingRegion(region);
    setDialogOpen(true);
  };

  const handleSavePoint = () => {
    if (!pendingRegion) return;

    const filtered = points.filter(
      (p) => !(p.regionCode === pendingRegion.code && p.view === view),
    );

    const newPoint: IntakePainPoint = {
      id: "pt_" + Math.random().toString(36).substring(2, 9),
      view,
      regionCode: pendingRegion.code,
      regionName: pendingRegion.name,
      x: pendingRegion.x,
      y: pendingRegion.y,
      intensity,
      painType: selectedSensation,
      description: description.trim() || undefined,
    };

    onChange([...filtered, newPoint]);
    setDialogOpen(false);
    setPendingRegion(null);
  };

  const handleRemovePoint = (pointId: string) => {
    onChange(points.filter((p) => p.id !== pointId));
  };

  return (
    <div className={cn("space-y-4", className)}>
      {/* Seletor de Visão Frente / Costas */}
      <div className="flex items-center justify-between gap-3 p-1.5 bg-slate-100 dark:bg-slate-800 rounded-2xl">
        <button
          type="button"
          onClick={() => setView("front")}
          className={cn(
            "flex-1 py-2.5 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5",
            view === "front"
              ? "bg-white dark:bg-slate-900 text-cyan-800 dark:text-cyan-300 shadow-xs border border-slate-200/80 dark:border-slate-700"
              : "text-slate-600 dark:text-slate-400 hover:text-slate-900",
          )}
        >
          <span>👤</span> Vista Frontal (Frente)
        </button>
        <button
          type="button"
          onClick={() => setView("back")}
          className={cn(
            "flex-1 py-2.5 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5",
            view === "back"
              ? "bg-white dark:bg-slate-900 text-cyan-800 dark:text-cyan-300 shadow-xs border border-slate-200/80 dark:border-slate-700"
              : "text-slate-600 dark:text-slate-400 hover:text-slate-900",
          )}
        >
          <span>🔄</span> Vista Posterior (Costas)
        </button>
      </div>

      <div className="p-3 bg-cyan-50/70 dark:bg-cyan-950/30 rounded-2xl border border-cyan-200/70 dark:border-cyan-800 text-[11px] text-cyan-900 dark:text-cyan-200 flex items-center gap-2">
        <Info className="h-4 w-4 shrink-0 text-cyan-700 dark:text-cyan-400" />
        <span>
          <strong>Instrução:</strong> Toque na região do corpo onde você sente dor para marcar. Você pode marcar múltiplos pontos.
        </span>
      </div>

      {/* SVG Canvas do Corpo */}
      <div className="relative mx-auto max-w-[320px] aspect-[1/1.3] bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 shadow-inner flex items-center justify-center">
        <svg
          viewBox="0 0 100 100"
          className="w-full h-full select-none"
          role="img"
          aria-label={`Mapa anatômico corporal vista ${view === "front" ? "frontal" : "posterior"}`}
        >
          {/* Silhueta Anatômica Limpa */}
          <g fill="none" stroke="#94a3b8" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" opacity="0.6">
            {view === "front" ? (
              <>
                <ellipse cx="50" cy="10" rx="7" ry="9" />
                <path d="M47 18 L47 21 M53 18 L53 21" />
                <path d="M47 21 Q38 22 28 24 L22 36 L18 50 L14 65 M53 21 Q62 22 72 24 L78 36 L82 50 L86 65" />
                <path d="M44 21 L44 50 L38 52 L36 74 L34 90 L42 96 M56 21 L56 50 L62 52 L64 74 L66 90 L58 96" />
                <path d="M44 50 L56 50 M44 50 L46 74 M56 50 L54 74" />
              </>
            ) : (
              <>
                <ellipse cx="50" cy="10" rx="7" ry="9" />
                <path d="M47 18 L47 21 M53 18 L53 21" />
                <path d="M47 21 Q38 22 28 24 L22 36 L18 50 L14 65 M53 21 Q62 22 72 24 L78 36 L82 50 L86 65" />
                <path d="M50 21 L50 48" strokeDasharray="1,1" strokeWidth="0.8" />
                <path d="M44 21 L44 50 L38 54 L36 74 L34 90 L42 96 M56 21 L56 50 L62 54 L64 74 L66 90 L58 96" />
                <path d="M44 50 L56 50" />
              </>
            )}
          </g>

          {/* Regiões Anatômicas Interativas (Áreas de toque) */}
          {currentRegions.map((region) => {
            const hasPoint = points.find((p) => p.regionCode === region.code && p.view === view);

            return (
              <g key={region.code} className="cursor-pointer">
                <rect
                  x={region.x - region.width / 2}
                  y={region.y - region.height / 2}
                  width={region.width}
                  height={region.height}
                  rx="3"
                  fill={hasPoint ? getIntensityColor(hasPoint.intensity) : "rgba(14, 165, 233, 0.08)"}
                  fillOpacity={hasPoint ? "0.35" : "0.05"}
                  stroke={hasPoint ? getIntensityColor(hasPoint.intensity) : "rgba(14, 165, 233, 0.3)"}
                  strokeWidth={hasPoint ? "1.5" : "0.8"}
                  strokeDasharray={hasPoint ? "none" : "2,2"}
                  className="transition-all hover:fill-cyan-500/25 hover:stroke-cyan-600"
                  onClick={() => handleRegionClick(region)}
                />
                {hasPoint && (
                  <circle
                    cx={region.x}
                    cy={region.y}
                    r="4"
                    fill={getIntensityColor(hasPoint.intensity)}
                    stroke="#ffffff"
                    strokeWidth="1.5"
                    className="animate-pulse"
                  />
                )}
              </g>
            );
          })}
        </svg>

        <div className="absolute top-3 left-3 bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 text-[10px] font-bold px-2 py-0.5 rounded-full text-slate-700 dark:text-slate-300">
          {view === "front" ? "Frente" : "Costas"}
        </div>
      </div>

      {/* Lista de Pontos de Dor Marcados */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
          <span>Pontos de Dor Marcados ({points.length}):</span>
          {points.length > 0 && (
            <button
              type="button"
              onClick={() => onChange([])}
              className="text-[11px] text-red-600 hover:underline font-semibold"
            >
              Limpar todos
            </button>
          )}
        </div>

        {points.length === 0 ? (
          <div className="p-4 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 text-center text-xs text-slate-400">
            Nenhum ponto marcado ainda. Se você não está sentindo dores no momento (ex: apenas Recovery esportivo ou prevenção), pode prosseguir sem marcar.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {points.map((pt) => (
              <div
                key={pt.id}
                className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl flex items-start justify-between gap-2 shadow-xs"
              >
                <div className="space-y-1 text-xs">
                  <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-slate-100">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: getIntensityColor(pt.intensity) }}
                    />
                    <span>{pt.regionName}</span>
                    <span className="text-[10px] text-slate-400 font-normal">
                      ({pt.view === "front" ? "Frente" : "Costas"})
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <Badge
                      variant="outline"
                      className="text-[10px] px-1.5 py-0 border-slate-200"
                      style={{ color: getIntensityColor(pt.intensity) }}
                    >
                      Dor {pt.intensity}/10
                    </Badge>
                    <Badge variant="outline" className="text-[10px] px-1.5 py-0 bg-slate-50 text-slate-600">
                      {pt.painType}
                    </Badge>
                  </div>
                  {pt.description && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 italic">
                      "{pt.description}"
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleRemovePoint(pt.id)}
                  className="p-1 text-slate-400 hover:text-red-600 transition-colors"
                  title="Remover ponto de dor"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal para Registrar/Editar Ponto de Dor */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md rounded-3xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              <span className="text-xl">📍</span> {pendingRegion?.name} ({view === "front" ? "Frente" : "Costas"})
            </DialogTitle>
            <DialogDescription className="text-xs">
              Detalhe a intensidade e o tipo de sensação que você sente nesta região.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {/* Intensidade da Dor (EVA 1 a 10) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Intensidade da Dor (Escala 0 a 10):
                </span>
                <span
                  className="font-black text-sm px-2.5 py-0.5 rounded-full text-white"
                  style={{ backgroundColor: getIntensityColor(intensity) }}
                >
                  {intensity} / 10
                </span>
              </div>
              <Slider
                value={[intensity]}
                onValueChange={(val) => setIntensity(val[0])}
                min={1}
                max={10}
                step={1}
                className="py-2"
              />
              <p className="text-[11px] font-medium" style={{ color: getIntensityColor(intensity) }}>
                {getIntensityLabel(intensity)}
              </p>
            </div>

            {/* Sensação / Tipo de Dor */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Como você descreve essa dor?
              </span>
              <div className="grid grid-cols-2 gap-2">
                {PAIN_SENSATIONS.map((sens) => (
                  <button
                    key={sens.label}
                    type="button"
                    onClick={() => setSelectedSensation(sens.label)}
                    className={cn(
                      "p-2.5 rounded-xl border text-xs text-left transition-all flex items-center gap-2",
                      selectedSensation === sens.label
                        ? "bg-cyan-50 dark:bg-cyan-950/50 border-cyan-600 text-cyan-900 dark:text-cyan-200 font-bold"
                        : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100",
                    )}
                  >
                    <span>{sens.icon}</span>
                    <span className="truncate">{sens.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Descrição Adicional / Gatilho */}
            <div className="space-y-1.5">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Observações ou quando a dor piora (opcional):
              </span>
              <Textarea
                placeholder="Ex: Dói ao acordar, piora após correr 5km, sinto estalo ao agachar..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="text-xs rounded-xl min-h-[70px]"
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDialogOpen(false)}
              className="rounded-xl text-xs"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={handleSavePoint}
              className="rounded-xl text-xs font-bold bg-cyan-600 hover:bg-cyan-700 text-white"
            >
              Salvar Ponto de Dor
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
