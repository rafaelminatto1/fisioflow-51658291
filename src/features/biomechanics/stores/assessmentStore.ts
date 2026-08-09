/**
 * Biomechanics assessment Zustand store (v5 + persist)
 *
 * Manages the state of the current biomechanics assessment being edited:
 * declared FPS, patient physical parameters, active module, pending changes
 * and localStorage draft for crash-recovery.
 *
 * Persisted fields (localStorage key: 'fisioflow-biomechanics-draft'):
 *   assessmentId, localDraft, declaredFps, activeModule, patientMass, legLength
 */

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { BiomechanicsModule } from "../lib/types";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface PendingChanges {
  analysisData?: Record<string, unknown>;
  observations?: string;
  conclusions?: string;
}

export type SaveStatus = "idle" | "saving" | "saved" | "error";

interface AssessmentState {
  // ── Identity ──────────────────────────────────────────────────────────────
  assessmentId: string | null;

  // ── Capture parameters ────────────────────────────────────────────────────
  /** Declared FPS of the video (persisted). Default: 30. */
  declaredFps: number;

  // ── Active module (persisted via localStorage) ────────────────────────────
  activeModule: BiomechanicsModule;

  // ── Patient physical inputs (persisted) ───────────────────────────────────
  /** Body mass in kg [20, 300]. Null until the user provides a value. */
  patientMass: number | null;
  /** Leg length in metres [0.5, 1.5]. Null until the user provides a value. */
  legLength: number | null;
  /** Running speed in m/s. Default: 2.5 (brisk walk). */
  runSpeed: number;

  // ── Auto-save ─────────────────────────────────────────────────────────────
  /** Changes queued for debounced PATCH — merged on every queueChange call. */
  pendingChanges: PendingChanges | null;
  lastSavedAt: Date | null;
  saveStatus: SaveStatus;

  // ── Draft recovery (persisted to localStorage) ────────────────────────────
  /**
   * Mirror of pendingChanges written to localStorage so unsaved work survives
   * a page reload or crash. Cleared on markSaved().
   */
  localDraft: PendingChanges | null;

  // ── Actions ───────────────────────────────────────────────────────────────
  setAssessmentId: (id: string | null) => void;
  setDeclaredFps: (fps: number) => void;
  setActiveModule: (module: BiomechanicsModule) => void;
  setPatientMass: (mass: number | null) => void;
  setLegLength: (length: number | null) => void;
  setRunSpeed: (speed: number) => void;
  /**
   * Merges changes into both pendingChanges and localDraft so the draft is
   * always kept in sync with what is waiting to be saved.
   */
  queueChange: (changes: PendingChanges) => void;
  markSaving: () => void;
  /** Sets saveStatus → "saved", records lastSavedAt, and clears localDraft. */
  markSaved: () => void;
  markSaveError: () => void;
  clearPendingChanges: () => void;
  /** Copies localDraft into pendingChanges so the debounce loop can pick it up. */
  restoreLocalDraft: () => void;
  discardLocalDraft: () => void;
}

// ─── Store ────────────────────────────────────────────────────────────────────

export const useAssessmentStore = create<AssessmentState>()(
  persist(
    (set, get) => ({
      // ── Initial state ───────────────────────────────────────────────────
      assessmentId: null,
      declaredFps: 30,
      activeModule: "gait",
      patientMass: null,
      legLength: null,
      runSpeed: 2.5,
      pendingChanges: null,
      lastSavedAt: null,
      saveStatus: "idle",
      localDraft: null,

      // ── Actions ─────────────────────────────────────────────────────────
      setAssessmentId: (id) => set({ assessmentId: id }),

      setDeclaredFps: (fps) => set({ declaredFps: fps }),

      setActiveModule: (module) => set({ activeModule: module }),

      setPatientMass: (mass) => set({ patientMass: mass }),

      setLegLength: (length) => set({ legLength: length }),

      setRunSpeed: (speed) => set({ runSpeed: speed }),

      queueChange: (changes) =>
        set((s) => ({
          pendingChanges: { ...s.pendingChanges, ...changes },
          localDraft: { ...s.localDraft, ...changes },
        })),

      markSaving: () => set({ saveStatus: "saving" }),

      markSaved: () =>
        set({
          saveStatus: "saved",
          lastSavedAt: new Date(),
          localDraft: null,
        }),

      markSaveError: () => set({ saveStatus: "error" }),

      clearPendingChanges: () => set({ pendingChanges: null }),

      restoreLocalDraft: () =>
        set((s) => ({ pendingChanges: s.localDraft })),

      discardLocalDraft: () => set({ localDraft: null }),
    }),
    {
      name: "fisioflow-biomechanics-draft",
      // Only persist fields needed for draft recovery and session continuity.
      // Ephemeral state (pendingChanges, saveStatus, lastSavedAt, runSpeed) is
      // intentionally excluded so it is always derived fresh on mount.
      partialize: (s) => ({
        assessmentId: s.assessmentId,
        localDraft: s.localDraft,
        declaredFps: s.declaredFps,
        activeModule: s.activeModule,
        patientMass: s.patientMass,
        legLength: s.legLength,
      }),
    },
  ),
);
