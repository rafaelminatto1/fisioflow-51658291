/**
 * AssessmentStore — integration tests for auto-save and draft recovery
 *
 * Feature: Auto-Save, Integration tests
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "@testing-library/react";
import { useAssessmentStore } from "../stores/assessmentStore";

// Reset store state between tests
function resetStore() {
  useAssessmentStore.setState({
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
  });
}

describe("assessmentStore", () => {
  beforeEach(() => {
    resetStore();
  });

  describe("queueChange", () => {
    it("merges changes into pendingChanges", () => {
      act(() => {
        useAssessmentStore.getState().queueChange({ observations: "test obs" });
      });
      expect(useAssessmentStore.getState().pendingChanges).toEqual({
        observations: "test obs",
      });
    });

    it("merges subsequent calls into the same pendingChanges", () => {
      act(() => {
        useAssessmentStore.getState().queueChange({ observations: "obs 1" });
        useAssessmentStore.getState().queueChange({ conclusions: "conc 1" });
      });
      expect(useAssessmentStore.getState().pendingChanges).toEqual({
        observations: "obs 1",
        conclusions: "conc 1",
      });
    });

    it("also writes to localDraft", () => {
      act(() => {
        useAssessmentStore.getState().queueChange({ observations: "draft obs" });
      });
      expect(useAssessmentStore.getState().localDraft).toEqual({
        observations: "draft obs",
      });
    });

    it("keeps localDraft in sync with multiple queued changes", () => {
      act(() => {
        useAssessmentStore.getState().queueChange({ observations: "obs" });
        useAssessmentStore.getState().queueChange({ analysisData: { key: "value" } });
      });
      const { localDraft } = useAssessmentStore.getState();
      expect(localDraft?.observations).toBe("obs");
      expect(localDraft?.analysisData).toEqual({ key: "value" });
    });
  });

  describe("markSaved", () => {
    it("clears localDraft on markSaved", () => {
      act(() => {
        useAssessmentStore.getState().queueChange({ observations: "to save" });
        useAssessmentStore.getState().markSaved();
      });
      expect(useAssessmentStore.getState().localDraft).toBeNull();
    });

    it("sets saveStatus to saved", () => {
      act(() => {
        useAssessmentStore.getState().markSaving();
        useAssessmentStore.getState().markSaved();
      });
      expect(useAssessmentStore.getState().saveStatus).toBe("saved");
    });

    it("records lastSavedAt timestamp", () => {
      const before = new Date();
      act(() => {
        useAssessmentStore.getState().markSaved();
      });
      const { lastSavedAt } = useAssessmentStore.getState();
      expect(lastSavedAt).not.toBeNull();
      expect(lastSavedAt!.getTime()).toBeGreaterThanOrEqual(before.getTime());
    });
  });

  describe("clearPendingChanges", () => {
    it("clears pendingChanges without touching localDraft", () => {
      act(() => {
        useAssessmentStore.getState().queueChange({ observations: "obs" });
        useAssessmentStore.getState().clearPendingChanges();
      });
      expect(useAssessmentStore.getState().pendingChanges).toBeNull();
      // localDraft should still have the data
      expect(useAssessmentStore.getState().localDraft?.observations).toBe("obs");
    });
  });

  describe("draft recovery", () => {
    it("restoreLocalDraft copies localDraft into pendingChanges", () => {
      act(() => {
        useAssessmentStore.setState({ localDraft: { observations: "recovered" } });
        useAssessmentStore.getState().restoreLocalDraft();
      });
      expect(useAssessmentStore.getState().pendingChanges).toEqual({
        observations: "recovered",
      });
    });

    it("discardLocalDraft clears localDraft", () => {
      act(() => {
        useAssessmentStore.setState({ localDraft: { observations: "orphan" } });
        useAssessmentStore.getState().discardLocalDraft();
      });
      expect(useAssessmentStore.getState().localDraft).toBeNull();
    });
  });

  describe("auto-save simulation", () => {
    it("simulates the full auto-save cycle: queue → clear → markSaved", () => {
      const mockMutate = vi.fn();

      // Simulate queueChange (user edits)
      act(() => {
        useAssessmentStore.getState().queueChange({ observations: "edited" });
      });

      const pending = useAssessmentStore.getState().pendingChanges;
      expect(pending).not.toBeNull();

      // Simulate the debounced mutation firing
      act(() => {
        useAssessmentStore.getState().markSaving();
        mockMutate(pending);
        useAssessmentStore.getState().clearPendingChanges();
        useAssessmentStore.getState().markSaved();
      });

      expect(mockMutate).toHaveBeenCalledWith({ observations: "edited" });
      expect(useAssessmentStore.getState().pendingChanges).toBeNull();
      expect(useAssessmentStore.getState().localDraft).toBeNull();
      expect(useAssessmentStore.getState().saveStatus).toBe("saved");
    });
  });
});
