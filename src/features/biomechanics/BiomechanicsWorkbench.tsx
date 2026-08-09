/**
 * BiomechanicsWorkbench — Unified biomechanics assessment page.
 *
 * Consolidates the four legacy studio pages (Gait, Jump, Posture, Functional)
 * into a single route with shadcn Tabs. The active tab is persisted in
 * sessionStorage so the user returns to the same module after navigation.
 *
 * Layout (≥ lg): two-column grid — VideoAnalysisCanvas left, Studio right.
 * Layout (< lg): single-column flex stack.
 *
 * Data flow:
 *   - useWorkbench        → assessment + media + events (TanStack Query)
 *   - useJobPolling       → progress banner for queued / processing jobs
 *   - useEventMarkers     → local event CRUD + tc/tf derivation
 *   - assessmentStore     → FPS, mass, legLength, pendingChanges, localDraft
 *   - Auto-save           → debounce 2 s, PATCH /api/biomechanics/:id
 *   - Draft recovery      → Dialog when localDraft detected on mount
 */

import * as React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, ChevronDown, ChevronUp, Loader2 } from "lucide-react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

import { useWorkbench, useJobPolling, usePatchAssessment, useValidateAssessment, useGeneratePdf, useSignAssessment } from "./hooks/useBiomechanicsAssessment";
import { useEventMarkers } from "./hooks/useEventMarkers";
import { useAssessmentStore } from "./stores/assessmentStore";
import { useCanvasStore } from "./stores/canvasStore";

import { AssessmentHeader } from "./components/AssessmentHeader";
import { FPSConfig } from "./components/FPSConfig";
import { EventTimeline } from "./components/EventTimeline";
import { ProtocolPanel } from "./components/ProtocolPanel";
import { ReportActions } from "./components/ReportActions";

import { VideoAnalysisCanvas } from "./VideoAnalysisCanvas";
import type { CompletedAngle } from "./VideoAnalysisCanvas";
import type { Trajectory } from "./VideoAnalysisCanvas";

import { GaitStudio } from "./studios/GaitStudio";
import { JumpStudio } from "./studios/JumpStudio";
import { PostureStudio } from "./studios/PostureStudio";
import { FunctionalStudio } from "./studios/FunctionalStudio";

import type { BiomechanicsModule, EventType } from "./lib/types";
import type { LocalEvent } from "./hooks/useEventMarkers";
import type { GaitMetrics, JumpMetrics } from "./lib/formulas";

// ─── Constants ─────────────────────────────────────────────────────────────────

const VALID_TABS: BiomechanicsModule[] = ["gait", "jump", "posture", "functional"];

const TAB_LABELS: Record<BiomechanicsModule, string> = {
  gait: "Marcha",
  jump: "Salto",
  posture: "Postura",
  functional: "Funcional",
};

const SESSION_STORAGE_KEY = "bio-tab";

/** Job statuses that should show the progress banner. */
const ACTIVE_JOB_STATUSES = new Set(["queued", "processing"]);

// ─── Types ─────────────────────────────────────────────────────────────────────

export interface BiomechanicsWorkbenchProps {
  /** ID of an existing assessment to load. If absent, shows a placeholder. */
  assessmentId?: string;
  /** ID of the patient (required for creating new assessments). */
  patientId?: string;
  /** Override the initial tab. Supersedes sessionStorage. */
  defaultTab?: BiomechanicsModule;
}

// ─── Helper: map server events → LocalEvent ────────────────────────────────────

function serverEventsToLocal(
  serverEvents: {
    id: string;
    eventType: string;
    frameIndex: number | null;
    timeMs: number;
  }[],
): LocalEvent[] {
  return serverEvents
    .filter((e) => e.eventType === "contact_initial" || e.eventType === "toe_off")
    .map((e) => ({
      id: e.id,
      type: e.eventType as EventType,
      frameIndex: e.frameIndex ?? 0,
      timeMs: e.timeMs,
    }));
}

// ─── Skeleton placeholder ──────────────────────────────────────────────────────

function WorkbenchSkeleton() {
  return (
    <div className="flex flex-col gap-4 p-4">
      <Skeleton className="h-16 w-full rounded-lg" />
      <Skeleton className="h-10 w-64 rounded-md" />
      <div className="lg:grid lg:grid-cols-[1fr_380px] gap-4 flex flex-col">
        <Skeleton className="h-[420px] w-full rounded-lg" />
        <div className="flex flex-col gap-3">
          <Skeleton className="h-12 w-full rounded-md" />
          <Skeleton className="h-64 w-full rounded-lg" />
          <Skeleton className="h-24 w-full rounded-lg" />
        </div>
      </div>
    </div>
  );
}

// ─── No assessment placeholder ─────────────────────────────────────────────────

function NoAssessmentPlaceholder({ defaultTab }: { defaultTab?: BiomechanicsModule }) {
  const moduleLabel = defaultTab
    ? { gait: "Corrida & Marcha", jump: "Performance de Salto", posture: "Postura & Escoliose", functional: "Gesto Funcional" }[defaultTab]
    : null;

  return (
    <div className="flex flex-col items-center justify-center gap-5 py-24 text-center text-muted-foreground px-4">
      <AlertCircle className="h-10 w-10 opacity-30" />
      <div>
        <p className="text-base font-semibold text-foreground">
          {moduleLabel ? `Análise de ${moduleLabel}` : "Laboratório de Biomecânica"}
        </p>
        <p className="text-sm mt-1 max-w-xs mx-auto">
          Para abrir uma avaliação, acesse o perfil do paciente e selecione ou crie uma avaliação biomecânica.
        </p>
      </div>
      <div className="flex gap-3">
        <a
          href="/patients"
          className="inline-flex items-center gap-2 rounded-xl border border-input bg-background px-4 py-2 text-sm font-medium hover:bg-muted transition-colors"
        >
          Ir para Pacientes
        </a>
        <a
          href="/biomechanics"
          className="inline-flex items-center gap-2 rounded-xl bg-primary text-primary-foreground px-4 py-2 text-sm font-medium hover:bg-primary/90 transition-colors"
        >
          Avaliações recentes
        </a>
      </div>
    </div>
  );
}

// ─── Component ─────────────────────────────────────────────────────────────────

export function BiomechanicsWorkbench({
  assessmentId,
  patientId: _patientId,
  defaultTab,
}: BiomechanicsWorkbenchProps) {
  // ── Store ─────────────────────────────────────────────────────────────────
  const declaredFps = useAssessmentStore((s) => s.declaredFps);
  const activeModule = useAssessmentStore((s) => s.activeModule);
  const setActiveModule = useAssessmentStore((s) => s.setActiveModule);
  const patientMass = useAssessmentStore((s) => s.patientMass);
  const legLength = useAssessmentStore((s) => s.legLength);
  const pendingChanges = useAssessmentStore((s) => s.pendingChanges);
  const clearPendingChanges = useAssessmentStore((s) => s.clearPendingChanges);
  const localDraft = useAssessmentStore((s) => s.localDraft);
  const restoreLocalDraft = useAssessmentStore((s) => s.restoreLocalDraft);
  const discardLocalDraft = useAssessmentStore((s) => s.discardLocalDraft);

  // ── Server data ───────────────────────────────────────────────────────────
  const workbenchQuery = useWorkbench(assessmentId ?? "");
  const jobQuery = useJobPolling(assessmentId ?? "");

  const workbench = workbenchQuery.data?.data ?? null;
  const assessment = workbench?.assessment ?? null;
  const isSigned = assessment?.status === "signed";

  // ── Mutations ─────────────────────────────────────────────────────────────
  const patchAssessment = usePatchAssessment(assessmentId ?? "");
  const validateAssessment = useValidateAssessment(assessmentId ?? "");
  const generatePdf = useGeneratePdf(assessmentId ?? "");
  const signAssessment = useSignAssessment(assessmentId ?? "");

  // ── Tab restoration from sessionStorage ──────────────────────────────────
  const [activeTab, setActiveTab] = useState<BiomechanicsModule>(() => {
    // Direct defaultTab prop takes priority over sessionStorage
    if (defaultTab && (VALID_TABS as string[]).includes(defaultTab)) {
      return defaultTab;
    }
    try {
      const saved = sessionStorage.getItem(SESSION_STORAGE_KEY);
      if (saved && (VALID_TABS as string[]).includes(saved)) {
        return saved as BiomechanicsModule;
      }
    } catch {
      // sessionStorage may be unavailable (SSR, private mode)
    }
    return activeModule;
  });

  const handleTabChange = (tab: string) => {
    const module = tab as BiomechanicsModule;
    setActiveTab(module);
    setActiveModule(module);
    try {
      sessionStorage.setItem(SESSION_STORAGE_KEY, module);
    } catch {
      // ignore
    }
  };

  // ── Draft recovery dialog ─────────────────────────────────────────────────
  const [showDraftDialog, setShowDraftDialog] = useState(false);
  const draftCheckedRef = useRef(false);

  useEffect(() => {
    if (!draftCheckedRef.current && localDraft && Object.keys(localDraft).length > 0) {
      setShowDraftDialog(true);
      draftCheckedRef.current = true;
    }
  }, [localDraft]);

  const handleRestoreDraft = () => {
    clearPendingChanges(); // ensures pendingChanges transitions null → restored
    restoreLocalDraft();
    setShowDraftDialog(false);
  };

  const handleDiscardDraft = () => {
    discardLocalDraft();
    setShowDraftDialog(false);
  };

  // ── Event markers ─────────────────────────────────────────────────────────
  const initialEvents = useMemo(
    () => serverEventsToLocal(workbench?.events ?? []),
    // Only initialise once when workbench first loads
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [workbench?.assessment?.id],
  );

  const { events, addEvent, deleteEvent, moveEvent } = useEventMarkers(
    initialEvents,
    declaredFps,
  );

  // Active event type for EventTimeline selector
  const [activeAddType, setActiveAddType] = useState<EventType>("contact_initial");

  // ── Canvas state ──────────────────────────────────────────────────────────
  const [completedAngles] = useState<CompletedAngle[]>([]);
  const [trajectories] = useState<Trajectory[]>([]);
  const totalFrames = useCanvasStore((s) => s.totalFrames);
  const currentFrame = useCanvasStore((s) => s.currentFrame);
  const seekToFrame = useCanvasStore((s) => s.seekToFrame);

  // ── Auto-save: debounce 2 s ────────────────────────────────────────────────
  useEffect(() => {
    if (!pendingChanges || !assessmentId) return;
    const timer = setTimeout(() => {
      patchAssessment.mutate(pendingChanges);
      clearPendingChanges();
    }, 2000);
    return () => clearTimeout(timer);
  }, [pendingChanges, assessmentId, patchAssessment.mutate, clearPendingChanges]);

  // ── Protocol panel collapse ───────────────────────────────────────────────
  const [protocolOpen, setProtocolOpen] = useState(false);

  // ── Job banner ────────────────────────────────────────────────────────────
  const jobStatus = jobQuery.data?.data?.status;
  const showJobBanner = assessmentId && jobStatus && ACTIVE_JOB_STATUSES.has(jobStatus);
  const jobProgress = jobQuery.data?.data?.progress ?? 0;

  // ── Studio metrics callback (no-op; studios manage themselves) ───────────
  const handleGaitMetricsChange = React.useCallback((_m: Partial<GaitMetrics>) => {}, []);
  const handleJumpMetricsChange = React.useCallback((_m: Partial<JumpMetrics>) => {}, []);

  // ── Render: no assessmentId ───────────────────────────────────────────────
  if (!assessmentId) {
    return <NoAssessmentPlaceholder defaultTab={defaultTab} />;
  }

  // ── Render: loading ───────────────────────────────────────────────────────
  if (workbenchQuery.isLoading) {
    return <WorkbenchSkeleton />;
  }

  // ── Render: error ─────────────────────────────────────────────────────────
  if (workbenchQuery.error || !assessment) {
    return (
      <div className="p-4">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Erro ao carregar a avaliação. Tente novamente.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  const videoUrl = assessment.mediaUrl ?? "";
  const detectedFps: number | null = (() => {
    const media = workbench?.media?.[0];
    if (!media?.fps) return null;
    const n = Number(media.fps);
    return isFinite(n) ? n : null;
  })();

  return (
    <div className="flex flex-col gap-4 p-4">
      {/* Draft recovery dialog */}
      <Dialog open={showDraftDialog} onOpenChange={setShowDraftDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rascunho não salvo encontrado</DialogTitle>
            <DialogDescription>
              Há alterações não salvas desta avaliação. Deseja restaurá-las ou descartá-las?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={handleDiscardDraft}>
              Descartar
            </Button>
            <Button onClick={handleRestoreDraft}>
              Restaurar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Header */}
      <AssessmentHeader
        assessment={assessment}
        patientName="Paciente"
        activeModule={activeTab}
      />

      {/* Job progress banner */}
      {showJobBanner && (
        <Alert className="border-blue-200 bg-blue-50">
          <Loader2 className="h-4 w-4 text-blue-600 animate-spin" />
          <AlertDescription className="text-blue-700 text-sm">
            {jobStatus === "queued"
              ? "Vídeo na fila de processamento…"
              : `Processando análise biomecânica… ${jobProgress}%`}
          </AlertDescription>
        </Alert>
      )}

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={handleTabChange}>
        <TabsList className="w-full sm:w-auto">
          {VALID_TABS.map((tab) => (
            <TabsTrigger key={tab} value={tab}>
              {TAB_LABELS[tab]}
            </TabsTrigger>
          ))}
        </TabsList>

        {VALID_TABS.map((tab) => (
          <TabsContent key={tab} value={tab} className="mt-4">
            <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[1fr_380px]">
              {/* ── Left: VideoAnalysisCanvas + EventTimeline ── */}
              <div className="flex flex-col gap-3">
                <div className="relative rounded-lg overflow-hidden bg-black min-h-[320px]">
                  <VideoAnalysisCanvas
                    videoUrl={videoUrl}
                    fps={declaredFps}
                    events={events.map((e) => ({
                      id: e.id,
                      eventType: e.type,
                      frameIndex: e.frameIndex,
                      timeMs: e.timeMs,
                      assessmentId: assessmentId,
                      organizationId: "",
                      mediaId: null,
                      confidence: null,
                      metadata: {},
                      provenance: "manual" as const,
                      jobId: null,
                      supersededAt: null,
                      createdAt: new Date(),
                    }))}
                    completedAngles={completedAngles}
                    trajectories={trajectories}
                    onAngleMeasure={(_points, _angle) => {}}
                    onMarkerPlace={(markerEvent) => {
                      addEvent(markerEvent.type, markerEvent.frameIndex, declaredFps);
                    }}
                    className="w-full h-[360px]"
                  />
                </div>

                {/* EventTimeline */}
                <EventTimeline
                  events={events.map((e) => ({
                    id: e.id,
                    eventType: e.type,
                    frameIndex: e.frameIndex,
                    timeMs: e.timeMs,
                    assessmentId: assessmentId,
                    organizationId: "",
                    mediaId: null,
                    confidence: null,
                    metadata: {},
                    provenance: "manual" as const,
                    jobId: null,
                    supersededAt: null,
                    createdAt: new Date(),
                  }))}
                  totalFrames={totalFrames}
                  currentFrame={currentFrame}
                  fps={declaredFps}
                  onEventAdd={(type, frameIndex) => {
                    addEvent(type, frameIndex, declaredFps);
                  }}
                  onEventDelete={deleteEvent}
                  onEventMove={(id, newFrame) => {
                    moveEvent(id, newFrame, declaredFps);
                  }}
                  onSeek={seekToFrame}
                  activeAddType={activeAddType}
                  onActiveAddTypeChange={setActiveAddType}
                  disabled={isSigned}
                />

                {/* Protocol panel (collapsible) */}
                <Collapsible open={protocolOpen} onOpenChange={setProtocolOpen}>
                  <CollapsibleTrigger asChild>
                    <Button variant="ghost" size="sm" className="w-full justify-between text-xs">
                      Protocolo clínico
                      {protocolOpen ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </Button>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <ProtocolPanel
                      activeModule={tab}
                      disabled={isSigned}
                      className="mt-2"
                    />
                  </CollapsibleContent>
                </Collapsible>
              </div>

              {/* ── Right: FPSConfig + Studio + ReportActions ── */}
              <div className="flex flex-col gap-4">
                {/* FPS config */}
                <FPSConfig
                  detectedFps={detectedFps}
                  value={declaredFps}
                  onChange={() => {}}
                  disabled={isSigned}
                />

                {/* Active studio */}
                <div className="rounded-lg border p-4">
                  {tab === "gait" && (
                    <GaitStudio
                      metrics={null}
                      events={events.map((e) => ({
                        id: e.id,
                        eventType: e.type,
                        frameIndex: e.frameIndex,
                        timeMs: e.timeMs,
                        assessmentId: assessmentId,
                        organizationId: "",
                        mediaId: null,
                        confidence: null,
                        metadata: {},
                        provenance: "manual" as const,
                        jobId: null,
                        supersededAt: null,
                        createdAt: new Date(),
                      }))}
                      fps={declaredFps}
                      mass={patientMass}
                      legLength={legLength}
                      onEventsChange={() => {}}
                      onMetricsChange={handleGaitMetricsChange}
                    />
                  )}

                  {tab === "jump" && (
                    <JumpStudio
                      metrics={null}
                      events={events.map((e) => ({
                        id: e.id,
                        eventType: e.type,
                        frameIndex: e.frameIndex,
                        timeMs: e.timeMs,
                        assessmentId: assessmentId,
                        organizationId: "",
                        mediaId: null,
                        confidence: null,
                        metadata: {},
                        provenance: "manual" as const,
                        jobId: null,
                        supersededAt: null,
                        createdAt: new Date(),
                      }))}
                      fps={declaredFps}
                      mass={patientMass}
                      onMetricsChange={handleJumpMetricsChange}
                    />
                  )}

                  {tab === "posture" && (
                    <PostureStudio fps={declaredFps} />
                  )}

                  {tab === "functional" && (
                    <FunctionalStudio fps={declaredFps} />
                  )}
                </div>

                {/* Report actions */}
                <ReportActions
                  assessment={assessment}
                  patientName="Paciente"
                  onValidate={() => validateAssessment.mutate()}
                  onGeneratePdf={() => generatePdf.mutate({ patientName: "Paciente" })}
                  onSign={() => signAssessment.mutate()}
                  isValidating={validateAssessment.isPending}
                  isGeneratingPdf={generatePdf.isPending}
                  isSigning={signAssessment.isPending}
                />
              </div>
            </div>
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
