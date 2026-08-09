/**
 * Biomechanics feature — TanStack Query v5 hooks
 *
 * Provides:
 *  - useWorkbench       — loads workbench data with 30s staleTime
 *  - useJobPolling      — polls job status at 3s; stops on terminal states
 *  - usePatchAssessment — debounce-compatible save mutation
 *  - useValidateAssessment
 *  - useGeneratePdf
 *  - useSignAssessment
 *
 * TanStack Query v5 note: useQuery does NOT accept onSuccess/onError callbacks.
 * To react to query data changes use useEffect(fn, [data]) in the component,
 * or use the query client directly in onSuccess of a mutation.
 */

import { useEffect } from "react";
import {
  useQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

import { biomechanicsKeys } from "../lib/queryKeys";
import { biomechanicsApiClient } from "../lib/api";
import type { GeneratePdfInput, PatchAssessmentInput } from "../lib/api";
import { useAssessmentStore } from "../stores/assessmentStore";

// ─── Workbench query ──────────────────────────────────────────────────────────

/**
 * Loads the full workbench aggregate (assessment + media + jobs + metrics +
 * frames + events + annotations). Stale after 30 s — subsequent navigations
 * to the same workbench reuse the cache.
 */
export function useWorkbench(assessmentId: string) {
  return useQuery({
    queryKey: biomechanicsKeys.workbench(assessmentId),
    queryFn: () => biomechanicsApiClient.getWorkbench(assessmentId),
    staleTime: 30_000,
    enabled: Boolean(assessmentId),
  });
}

// ─── Job polling query ────────────────────────────────────────────────────────

/**
 * Polls the job status every 3 s.
 *
 * Stops polling automatically when the job reaches a terminal state:
 *   "needs_review" | "failed" | "awaiting_landmarks"
 *
 * When the job transitions to "needs_review" the workbench query is
 * invalidated so the canvas picks up the new landmarks immediately.
 */
export function useJobPolling(assessmentId: string) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: biomechanicsKeys.job(assessmentId),
    queryFn: () => biomechanicsApiClient.getJob(assessmentId),
    refetchInterval: (query) => {
      const status = query.state.data?.data?.status;
      if (
        status !== undefined &&
        ["needs_review", "failed", "awaiting_landmarks"].includes(status)
      ) {
        return false; // terminal state — stop polling
      }
      return 3_000; // 3 s interval
    },
    enabled: Boolean(assessmentId),
  });

  // Invalidate workbench when job completes successfully
  useEffect(() => {
    const status = query.data?.data?.status;
    if (status === "needs_review") {
      void queryClient.invalidateQueries({
        queryKey: biomechanicsKeys.workbench(assessmentId),
      });
    }
  }, [query.data?.data?.status, assessmentId, queryClient]);

  return query;
}

// ─── Mutations ────────────────────────────────────────────────────────────────

/**
 * Saves pending analysis data / observations / conclusions.
 *
 * onSuccess: marks the assessment store as saved and invalidates the
 * workbench cache so any open panels see fresh data.
 */
export function usePatchAssessment(assessmentId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (changes: PatchAssessmentInput) =>
      biomechanicsApiClient.patchAssessment(assessmentId, changes),
    onSuccess: () => {
      useAssessmentStore.getState().markSaved();
      void queryClient.invalidateQueries({
        queryKey: biomechanicsKeys.workbench(assessmentId),
      });
    },
    onError: () => {
      useAssessmentStore.getState().markSaveError();
    },
  });
}

/**
 * Validates the assessment — transitions status to "validated".
 * Invalidates the workbench cache so the UI reflects the new status.
 */
export function useValidateAssessment(assessmentId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => biomechanicsApiClient.validate(assessmentId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: biomechanicsKeys.workbench(assessmentId),
      });
    },
  });
}

/**
 * Generates (or reuses a cached) PDF report.
 * Invalidates workbench so the download link becomes available immediately.
 */
export function useGeneratePdf(assessmentId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (params: GeneratePdfInput) =>
      biomechanicsApiClient.generatePdf(assessmentId, params),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: biomechanicsKeys.workbench(assessmentId),
      });
    },
  });
}

/**
 * Signs the assessment — transitions status to "signed".
 * The record becomes immutable after this call. Invalidates workbench so
 * ReportActions disables all edit controls.
 */
export function useSignAssessment(assessmentId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => biomechanicsApiClient.sign(assessmentId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: biomechanicsKeys.workbench(assessmentId),
      });
    },
  });
}
