/**
 * BiomechanicsWorkbench — component integration tests
 *
 * Feature: Workbench Integration
 */
import { render, screen, waitFor, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// ─── Mock factories ───────────────────────────────────────────────────────────

function makeAssessmentData(id: string, status = "needs_review") {
  return {
    data: {
      assessment: {
        id,
        organizationId: "org-1",
        patientId: "patient-1",
        profileId: "profile-1",
        type: "gait_analysis",
        status,
        analysisData: null,
        observations: null,
        conclusions: null,
        pdfHash: null,
        signedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        mediaUrl: null,
      },
      media: [],
      jobs: [],
      metrics: [],
      frames: [],
      events: [],
      annotations: [],
    },
  };
}

// ─── Mocks ────────────────────────────────────────────────────────────────────

const mockUseWorkbench = vi.fn();
const mockUseJobPolling = vi.fn();
const mockPatchMutate = vi.fn();
const mockValidateMutate = vi.fn();
const mockPdfMutate = vi.fn();
const mockSignMutate = vi.fn();

vi.mock("../hooks/useBiomechanicsAssessment", () => ({
  useWorkbench: (...args: any[]) => mockUseWorkbench(...args),
  useJobPolling: (...args: any[]) => mockUseJobPolling(...args),
  usePatchAssessment: () => ({ mutate: mockPatchMutate, isPending: false }),
  useValidateAssessment: () => ({ mutate: mockValidateMutate, isPending: false }),
  useGeneratePdf: () => ({ mutate: mockPdfMutate, isPending: false }),
  useSignAssessment: () => ({ mutate: mockSignMutate, isPending: false }),
}));

vi.mock("../hooks/useEventMarkers", () => ({
  useEventMarkers: vi.fn(() => ({
    events: [],
    addEvent: vi.fn(),
    deleteEvent: vi.fn(),
    moveEvent: vi.fn(),
    derivedMetrics: { tcSec: null, tfSec: null },
  })),
}));

// Mock VideoAnalysisCanvas — heavy Konva component
vi.mock("../VideoAnalysisCanvas", () => ({
  VideoAnalysisCanvas: vi.fn(() => <div data-testid="video-canvas-mock" />),
}));

const mockAssessmentStoreState = {
  assessmentId: null,
  declaredFps: 30,
  activeModule: "gait" as const,
  patientMass: null,
  legLength: null,
  runSpeed: 2.5,
  pendingChanges: null,
  lastSavedAt: null,
  saveStatus: "idle" as const,
  localDraft: null,
  setAssessmentId: vi.fn(),
  setDeclaredFps: vi.fn(),
  setActiveModule: vi.fn(),
  setPatientMass: vi.fn(),
  setLegLength: vi.fn(),
  setRunSpeed: vi.fn(),
  queueChange: vi.fn(),
  markSaving: vi.fn(),
  markSaved: vi.fn(),
  markSaveError: vi.fn(),
  clearPendingChanges: vi.fn(),
  restoreLocalDraft: vi.fn(),
  discardLocalDraft: vi.fn(),
};

vi.mock("../stores/assessmentStore", () => ({
  useAssessmentStore: vi.fn((selector?: (s: typeof mockAssessmentStoreState) => unknown) =>
    selector ? selector(mockAssessmentStoreState) : mockAssessmentStoreState,
  ),
}));

vi.mock("../stores/canvasStore", () => ({
  useCanvasStore: vi.fn((selector?: (s: any) => any) => {
    const state = {
      activeTool: "select",
      currentFrame: 0,
      totalFrames: 0,
      scale: 1,
      offsetX: 0,
      offsetY: 0,
      goniometerPoints: [],
      stageWidth: 640,
      stageHeight: 480,
      moveNetEnabled: false,
      isPlaying: false,
      overlayConfig: {
        showGoniometer: false,
        showEventMarkers: true,
        showTrajectory: false,
        showLandmarks: false,
      },
      setActiveTool: vi.fn(),
      setOverlayConfig: vi.fn(),
      setCurrentFrame: vi.fn(),
      setTotalFrames: vi.fn(),
      seekToFrame: vi.fn(),
      setScale: vi.fn(),
      resetZoom: vi.fn(),
      addGoniometerPoint: vi.fn(),
      clearGoniometerPoints: vi.fn(),
      setStageDimensions: vi.fn(),
      toggleMoveNet: vi.fn(),
      setIsPlaying: vi.fn(),
    };
    return selector ? selector(state) : state;
  }),
}));

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
}

async function renderWorkbench(props: Record<string, unknown> = {}) {
  // Lazy import AFTER mocks are registered
  const { BiomechanicsWorkbench } = await import("../BiomechanicsWorkbench");
  const client = makeClient();
  return render(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <BiomechanicsWorkbench patientId="patient-1" {...props} />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("BiomechanicsWorkbench", () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.clearAllMocks();
    // Default: data loaded, no loading, assessment present
    mockUseWorkbench.mockReturnValue({
      data: makeAssessmentData("assess-1"),
      isLoading: false,
      isError: false,
      error: null,
    });
    mockUseJobPolling.mockReturnValue({ data: undefined });
  });

  afterEach(() => {
    cleanup();
  });

  describe("tab rendering", () => {
    it("renders all 4 analysis tabs", async () => {
      await renderWorkbench({ assessmentId: "assess-1" });
      expect(screen.getAllByRole("tab", { name: /marcha/i }).length).toBeGreaterThan(0);
      expect(screen.getAllByRole("tab", { name: /salto/i }).length).toBeGreaterThan(0);
      expect(screen.getAllByRole("tab", { name: /postura/i }).length).toBeGreaterThan(0);
      expect(screen.getAllByRole("tab", { name: /funcional/i }).length).toBeGreaterThan(0);
    });

    it("renders a tab list", async () => {
      const { container } = await renderWorkbench({ assessmentId: "assess-1" });
      expect(container.querySelector('[role="tablist"]')).toBeInTheDocument();
    });
  });

  describe("no assessment placeholder", () => {
    it("shows placeholder when no assessmentId provided", async () => {
      await renderWorkbench({ assessmentId: undefined });
      expect(screen.getByText(/laboratório de biomecânica/i)).toBeInTheDocument();
      expect(screen.getByText(/para abrir uma avaliação/i)).toBeInTheDocument();
    });
  });

  describe("loading state", () => {
    it("shows skeleton while loading", async () => {
      mockUseWorkbench.mockReturnValue({
        data: undefined,
        isLoading: true,
        isError: false,
        error: null,
      });
      await renderWorkbench({ assessmentId: "assess-1" });
      // WorkbenchSkeleton renders Skeleton components with animate-pulse
      const skeletons = document.querySelectorAll(".animate-pulse, [data-slot=\"skeleton\"]");
      expect(skeletons.length).toBeGreaterThan(0);
    });
  });

  describe("defaultTab prop", () => {
    it("activates the jump tab when defaultTab=jump", async () => {
      await renderWorkbench({ assessmentId: "assess-1", defaultTab: "jump" });
      const jumpTab = screen.getByRole("tab", { name: /salto/i });
      expect(jumpTab).toHaveAttribute("data-state", "active");
    });

    it("activates the gait tab by default (defaultTab=gait)", async () => {
      await renderWorkbench({ assessmentId: "assess-1", defaultTab: "gait" });
      const gaitTab = screen.getByRole("tab", { name: /marcha/i });
      expect(gaitTab).toHaveAttribute("data-state", "active");
    });

    it("activates the posture tab when defaultTab=posture", async () => {
      await renderWorkbench({ assessmentId: "assess-1", defaultTab: "posture" });
      const postureTab = screen.getByRole("tab", { name: /postura/i });
      expect(postureTab).toHaveAttribute("data-state", "active");
    });

    it("activates the functional tab when defaultTab=functional", async () => {
      await renderWorkbench({ assessmentId: "assess-1", defaultTab: "functional" });
      const functionalTab = screen.getByRole("tab", { name: /funcional/i });
      expect(functionalTab).toHaveAttribute("data-state", "active");
    });
  });

  describe("tab switching", () => {
    it("switches to jump tab when clicked", async () => {
      await renderWorkbench({ assessmentId: "assess-1", defaultTab: "gait" });
      const jumpTab = screen.getByRole("tab", { name: /salto/i });
      await userEvent.click(jumpTab);
      await waitFor(() => {
        expect(jumpTab).toHaveAttribute("data-state", "active");
      });
    });
  });
});
