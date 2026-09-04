import { request } from "./base";

export interface PaperRow {
  id: string;
  organization_id: string;
  pmid?: string | null;
  doi?: string | null;
  title: string;
  abstract?: string | null;
  authors?: string[] | null;
  journal?: string | null;
  pub_date?: string | null;
  study_type?: string | null;
  url?: string | null;
  pdf_r2_key?: string | null;
  pdf_object_key?: string | null;
  embedding_status: "pending" | "processing" | "indexed" | "failed";
  created_by?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface PaperNoteRow {
  id: string;
  paper_id: string;
  user_id: string;
  content: string;
  page_ref?: string | null;
  highlight_color: "yellow" | "blue" | "green" | "red" | "purple";
  created_at?: string;
}

export interface ListPapersParams {
  status?: PaperRow["embedding_status"];
  search?: string;
  limit?: number;
  offset?: number;
}

export interface ImportPaperParams {
  pmid?: string;
  doi?: string;
}

export interface SemanticSearchParams {
  query: string;
  limit?: number;
  study_type?: string;
}

export interface SemanticSearchResult {
  paper_id: string;
  score: number;
  title: string;
  abstract?: string;
}

export interface UploadPdfResponse {
  success: boolean;
  r2_key?: string;
  ai_search_file_id?: string;
  embedding_status: string;
}

export interface TranslationResponse {
  translation: string;
  abstract_original: string;
}

export const papersApi = {
  list: (params?: ListPapersParams) => {
    const qs = new URLSearchParams(
      Object.fromEntries(
        Object.entries(params ?? {})
          .filter(([, v]) => v != null && v !== "")
          .map(([k, v]) => [k, String(v)]),
      ),
    ).toString();
    return request<{ data: PaperRow[] }>(`/api/papers${qs ? `?${qs}` : ""}`);
  },

  getById: (id: string) =>
    request<{ data: PaperRow }>(`/api/papers/${encodeURIComponent(id)}`),

  importPaper: (data: ImportPaperParams) =>
    request<{ data: PaperRow }>("/api/papers/import", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  uploadPdf: (paperId: string, formData: FormData) =>
    request<UploadPdfResponse>(`/api/papers/${encodeURIComponent(paperId)}/upload-pdf`, {
      method: "POST",
      body: formData,
    }),

  generateEmbeddings: (paperId: string) =>
    request<{ success: boolean; embedding_status: string }>(
      `/api/papers/${encodeURIComponent(paperId)}/embeddings`,
      { method: "POST", body: JSON.stringify({}) },
    ),

  semanticSearch: (params: SemanticSearchParams) =>
    request<{ data: SemanticSearchResult[] }>("/api/papers/semantic-search", {
      method: "POST",
      body: JSON.stringify(params),
    }),

  listNotes: (paperId: string) =>
    request<{ data: PaperNoteRow[] }>(
      `/api/papers/${encodeURIComponent(paperId)}/notes`,
    ),

  addNote: (paperId: string, data: { content: string; page_ref?: string; highlight_color?: PaperNoteRow["highlight_color"] }) =>
    request<{ data: PaperNoteRow }>(
      `/api/papers/${encodeURIComponent(paperId)}/notes`,
      { method: "POST", body: JSON.stringify(data) },
    ),

  getTranslation: (paperId: string) =>
    request<{ data: TranslationResponse }>(
      `/api/papers/${encodeURIComponent(paperId)}/translation`,
    ),

  update: (paperId: string, data: Partial<PaperRow>) =>
    request<{ data: PaperRow }>(`/api/papers/${encodeURIComponent(paperId)}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  delete: (paperId: string) =>
    request<{ ok: boolean }>(`/api/papers/${encodeURIComponent(paperId)}`, {
      method: "DELETE",
    }),
};
