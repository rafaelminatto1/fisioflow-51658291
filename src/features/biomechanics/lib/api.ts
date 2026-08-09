/**
 * Biomechanics feature — typed API client
 *
 * Wraps the 19 Hono endpoints at /api/biomechanics with fully-typed request/
 * response shapes. All calls delegate to the shared `request()` helper which
 * injects the Neon Auth JWT and handles 401 token refresh automatically.
 *
 * Multi-tenant: organizationId is embedded in the JWT and extracted server-side
 * by the auth middleware — it must NEVER be sent in the request body.
 */

import { request } from "@/api/v2/base";
import type {
  WorkbenchData,
  BiomechanicsAssessmentRow,
  BiomechanicsJobRow,
  BiomechanicsAnnotationRow,
  BiomechanicsMediaRow,
} from "./types";

// ─── Generic API envelope ─────────────────────────────────────────────────────

interface ApiResponse<T> {
  data: T;
}

// ─── Request / Response shapes ────────────────────────────────────────────────

/** POST /api/biomechanics/captures */
export interface CreateCaptureInput {
  patientId: string;
  protocolId?: string;
  type?:
    | "static_posture"
    | "gait_analysis"
    | "running_analysis"
    | "functional_movement";
  view?: "sagittal" | "frontal" | "posterior" | "superior";
  fps?: number;
  contentType?: string;
  source?: string;
}

export interface CreateCaptureResponse {
  assessment: BiomechanicsAssessmentRow;
  media: BiomechanicsMediaRow;
  job: BiomechanicsJobRow;
}

/** POST /api/biomechanics/:id/media/upload-url */
export interface GetUploadUrlInput {
  mediaId?: string;
  contentType?: string;
}

export interface GetUploadUrlResponse {
  uploadUrl: string;
  key: string;
  media: BiomechanicsMediaRow;
}

/** POST /api/biomechanics/:id/media/complete */
export interface CompleteUploadInput {
  mediaId: string;
  fps?: number;
  durationMs?: number;
  width?: number;
  height?: number;
  sizeBytes?: number;
}

/** PATCH /api/biomechanics/:id */
export interface PatchAssessmentInput {
  analysisData?: Record<string, unknown>;
  observations?: string;
  conclusions?: string;
  status?: string;
}

/** POST /api/biomechanics/:id/annotations */
export interface CreateAnnotationInput {
  mediaId?: string;
  frameIndex?: number;
  timeMs?: number;
  tool: "goniometer" | "event_marker" | "trajectory" | "note";
  geometry?: Record<string, unknown>;
  label?: string;
}

/** POST /api/biomechanics/:id/pdf */
export interface GeneratePdfInput {
  patientName: string;
  comparisonAssessmentId?: string;
}

export interface GeneratePdfResponse {
  pdfUrl: string;
  pdfHash: string;
  cached: boolean;
}

// ─── API client ───────────────────────────────────────────────────────────────

export const biomechanicsApiClient = {
  // ── Capture lifecycle ────────────────────────────────────────────────────

  /** Creates a new assessment + media record + initial job. */
  createCapture: (input: CreateCaptureInput) =>
    request<ApiResponse<CreateCaptureResponse>>("/api/biomechanics/captures", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  /** Generates a presigned PUT URL for direct upload to R2. */
  getUploadUrl: (assessmentId: string, input: GetUploadUrlInput = {}) =>
    request<ApiResponse<GetUploadUrlResponse>>(
      `/api/biomechanics/${assessmentId}/media/upload-url`,
      {
        method: "POST",
        body: JSON.stringify(input),
      },
    ),

  /** Confirms a successful upload and records media metadata (fps, duration…). */
  completeUpload: (assessmentId: string, input: CompleteUploadInput) =>
    request<ApiResponse<BiomechanicsMediaRow>>(
      `/api/biomechanics/${assessmentId}/media/complete`,
      {
        method: "POST",
        body: JSON.stringify(input),
      },
    ),

  /** Enqueues a PROCESS_BIOMECHANICS_MEDIA job on the CF Queue. */
  processMedia: (assessmentId: string) =>
    request<ApiResponse<BiomechanicsJobRow>>(
      `/api/biomechanics/${assessmentId}/process`,
      { method: "POST" },
    ),

  // ── Assessment CRUD ───────────────────────────────────────────────────────

  /**
   * Returns the full workbench aggregate: assessment + media + jobs + metrics
   * + frames + events + annotations.
   */
  getWorkbench: (assessmentId: string) =>
    request<ApiResponse<WorkbenchData>>(
      `/api/biomechanics/${assessmentId}/workbench`,
    ),

  /** Partial update of analysisData / observations / conclusions. */
  patchAssessment: (assessmentId: string, input: PatchAssessmentInput) =>
    request<ApiResponse<BiomechanicsAssessmentRow>>(
      `/api/biomechanics/${assessmentId}`,
      {
        method: "PATCH",
        body: JSON.stringify(input),
      },
    ),

  // ── Job polling ───────────────────────────────────────────────────────────

  /** Polls the current job status for an assessment. */
  getJob: (assessmentId: string) =>
    request<ApiResponse<BiomechanicsJobRow>>(
      `/api/biomechanics/${assessmentId}/job`,
    ),

  // ── Annotations ──────────────────────────────────────────────────────────

  /** Creates a manual canvas annotation (goniometry, event marker, etc.). */
  createAnnotation: (assessmentId: string, input: CreateAnnotationInput) =>
    request<ApiResponse<BiomechanicsAnnotationRow>>(
      `/api/biomechanics/${assessmentId}/annotations`,
      {
        method: "POST",
        body: JSON.stringify(input),
      },
    ),

  // ── Report workflow ───────────────────────────────────────────────────────

  /** Validates the assessment — transitions status → "validated". */
  validate: (assessmentId: string) =>
    request<ApiResponse<BiomechanicsAssessmentRow>>(
      `/api/biomechanics/${assessmentId}/validate`,
      { method: "POST" },
    ),

  /** Generates (or re-uses cached) PDF report. */
  generatePdf: (assessmentId: string, input: GeneratePdfInput) =>
    request<ApiResponse<GeneratePdfResponse>>(
      `/api/biomechanics/${assessmentId}/pdf`,
      {
        method: "POST",
        body: JSON.stringify(input),
      },
    ),

  /**
   * Signs the assessment — transitions status → "signed".
   * The record becomes immutable after this call.
   */
  sign: (assessmentId: string) =>
    request<ApiResponse<BiomechanicsAssessmentRow>>(
      `/api/biomechanics/${assessmentId}/sign`,
      { method: "POST" },
    ),

  /**
   * Verifies the cryptographic integrity of a signed report.
   * Returns whether the content hash matches the stored signature.
   */
  verify: (assessmentId: string) =>
    request<ApiResponse<{ valid: boolean; signedAt: string | null }>>(
      `/api/biomechanics/${assessmentId}/verify`,
    ),

  // ── Metrics ───────────────────────────────────────────────────────────────

  /** Edits a computed metric value (for manual correction). */
  patchMetric: (assessmentId: string, metricId: string, value: number) =>
    request<ApiResponse<{ id: string; value: string }>>(
      `/api/biomechanics/${assessmentId}/metrics/${metricId}`,
      {
        method: "PATCH",
        body: JSON.stringify({ value }),
      },
    ),

  /** Clinician acknowledges a metric value (adds provenance). */
  acknowledgeMetric: (assessmentId: string, metricId: string) =>
    request<ApiResponse<{ id: string; acknowledgedAt: string }>>(
      `/api/biomechanics/${assessmentId}/metrics/${metricId}/acknowledge`,
      { method: "POST" },
    ),

  // ── Patient-scoped queries ────────────────────────────────────────────────

  /** Lists all assessments for a patient (most recent first). */
  listByPatient: (patientId: string) =>
    request<ApiResponse<BiomechanicsAssessmentRow[]>>(
      `/api/biomechanics/patient/${patientId}`,
    ),

  /** Timeline of metrics across assessments for a patient. */
  getPatientTimeline: (patientId: string) =>
    request<ApiResponse<Record<string, unknown>[]>>(
      `/api/biomechanics/patient/${patientId}/timeline`,
    ),

  /** Side-by-side metric comparison between two assessments. */
  getComparison: (patientId: string, assessmentIds: [string, string]) =>
    request<ApiResponse<Record<string, unknown>>>(
      `/api/biomechanics/patient/${patientId}/comparison?ids=${assessmentIds.join(",")}`,
    ),

  // ── Protocols ─────────────────────────────────────────────────────────────

  /** Lists available protocols (public + org-specific). */
  getProtocols: (category?: string) => {
    const qs = category ? `?category=${encodeURIComponent(category)}` : "";
    return request<ApiResponse<Record<string, unknown>[]>>(
      `/api/biomechanics/protocols${qs}`,
    );
  },

  // ── Dashboard ─────────────────────────────────────────────────────────────

  /** Operational hub with recent assessments and pending jobs. */
  getDashboard: () =>
    request<ApiResponse<Record<string, unknown>>>("/api/biomechanics/dashboard"),
} as const;
