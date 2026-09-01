import type {
  Article,
  ArticleKind,
  ArticleListResponse,
  ArticleSearchParams,
  ArticleSearchResponse,
  ArticleStats,
  CreateArticleRequest,
  UpdateArticleRequest,
  EditorialStatus,
  ArticleVisibility,
  TechnicalStatus,
  ArticleAskResponse,
} from "@/features/wiki/types/articles";

const API_BASE = "/api/articles";

async function fetchWithAuth(url: string, options: RequestInit = {}): Promise<Response> {
  const response = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
    credentials: "include",
  });
  return response;
}

export const articlesApi = {
  // List articles with filters and pagination
  async list(params: ArticleSearchParams = {}): Promise<ArticleListResponse> {
    const searchParams = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null) {
        if (Array.isArray(value)) {
          for (const v of value) {
            searchParams.append(key, v);
          }
        } else {
          searchParams.set(key, String(value));
        }
      }
    }
    const response = await fetchWithAuth(`${API_BASE}?${searchParams.toString()}`);
    if (!response.ok) throw new Error("Falha ao listar artigos");
    return response.json();
  },

  // Get article statistics for dashboard
  async getStats(): Promise<{ data: ArticleStats }> {
    const response = await fetchWithAuth(`${API_BASE}/stats`);
    if (!response.ok) throw new Error("Falha ao buscar estatísticas");
    return response.json();
  },

  // Get single article by ID
  async getById(id: string): Promise<{ data: Article }> {
    const response = await fetchWithAuth(`${API_BASE}/${id}`);
    if (!response.ok) throw new Error("Artigo não encontrado");
    return response.json();
  },

  // Create new article
  async create(data: CreateArticleRequest): Promise<{ data: Article }> {
    const response = await fetchWithAuth(API_BASE, {
      method: "POST",
      body: JSON.stringify(data),
    });
    if (!response.ok) throw new Error("Falha ao criar artigo");
    return response.json();
  },

  // Update article
  async update(id: string, data: UpdateArticleRequest, ifMatch?: string): Promise<{ data: Article }> {
    const headers: Record<string, string> = {};
    if (ifMatch) headers["If-Match"] = ifMatch;
    const response = await fetchWithAuth(`${API_BASE}/${id}`, {
      method: "PUT",
      headers,
      body: JSON.stringify(data),
    });
    if (!response.ok) throw new Error("Falha ao atualizar artigo");
    return response.json();
  },

  // Delete article (soft delete)
  async delete(id: string): Promise<{ ok: boolean }> {
    const response = await fetchWithAuth(`${API_BASE}/${id}`, {
      method: "DELETE",
    });
    if (!response.ok) throw new Error("Falha ao excluir artigo");
    return response.json();
  },

  // Unified RAG search
  async search(params: ArticleSearchParams): Promise<ArticleSearchResponse> {
    const searchParams = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null) {
        if (Array.isArray(value)) {
          for (const v of value) {
            searchParams.append(key, v);
          }
        } else {
          searchParams.set(key, String(value));
        }
      }
    }
    const response = await fetchWithAuth(`${API_BASE}/search?${searchParams.toString()}`);
    if (!response.ok) throw new Error("Falha na busca");
    return response.json();
  },

  // Ask question about specific article (RAG)
  async ask(id: string, question: string, scope: "article" | "organization" = "article"): Promise<ArticleAskResponse> {
    const response = await fetchWithAuth(`${API_BASE}/${id}/ask`, {
      method: "POST",
      body: JSON.stringify({ question, scope }),
    });
    if (!response.ok) throw new Error("Falha ao processar pergunta");
    return response.json();
  },

  // Upload file (PDF/PPTX)
  async upload(file: File, title: string, areaClinica: string): Promise<{ id: string; indexed: boolean; aiSearchId?: string }> {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("title", title);
    formData.append("area_clinica", areaClinica);

    const response = await fetch(`${API_BASE}/upload`, {
      method: "POST",
      body: formData,
      credentials: "include",
    });
    if (!response.ok) throw new Error("Falha no upload");
    return response.json();
  },
};

// Helper functions for UI
export const articleHelpers = {
  getKindLabel: (kind: ArticleKind): string => {
    const labels: Record<ArticleKind, string> = {
      pdf: "PDF",
      link: "Link",
      protocol: "Protocolo",
      presentation: "Apresentação",
      note: "Nota",
    };
    return labels[kind] ?? kind;
  },

  getKindIcon: (kind: ArticleKind): string => {
    const icons: Record<ArticleKind, string> = {
      pdf: "FileText",
      link: "Link",
      protocol: "ShieldCheck",
      presentation: "Presentation",
      note: "StickyNote",
    };
    return icons[kind] ?? "FileText";
  },

  getVisibilityLabel: (visibility: ArticleVisibility): string => {
    const labels: Record<ArticleVisibility, string> = {
      public: "Público",
      org: "Organização",
      patient: "Paciente",
    };
    return labels[visibility] ?? visibility;
  },

  getVisibilityColor: (visibility: ArticleVisibility): string => {
    const colors: Record<ArticleVisibility, string> = {
      public: "bg-green-100 text-green-700",
      org: "bg-blue-100 text-blue-700",
      patient: "bg-purple-100 text-purple-700",
    };
    return colors[visibility] ?? "bg-gray-100 text-gray-700";
  },

  getEditorialStatusLabel: (status: EditorialStatus): string => {
    const labels: Record<EditorialStatus, string> = {
      draft: "Rascunho",
      triage: "Triagem",
      clinical_review: "Revisão Clínica",
      approved: "Aprovado",
      published: "Publicado",
      review_due: "Revisão Vencida",
      archived: "Arquivado",
    };
    return labels[status] ?? status;
  },

  getEditorialStatusColor: (status: EditorialStatus): string => {
    const colors: Record<EditorialStatus, string> = {
      draft: "bg-gray-100 text-gray-700",
      triage: "bg-yellow-100 text-yellow-700",
      clinical_review: "bg-blue-100 text-blue-700",
      approved: "bg-green-100 text-green-700",
      published: "bg-emerald-100 text-emerald-700",
      review_due: "bg-orange-100 text-orange-700",
      archived: "bg-slate-100 text-slate-700",
    };
    return colors[status] ?? "bg-gray-100 text-gray-700";
  },

  getTechnicalStatusLabel: (status: TechnicalStatus): string => {
    const labels: Record<TechnicalStatus, string> = {
      not_started: "Não Iniciado",
      queued: "Na Fila",
      processing: "Processando",
      indexed: "Indexado",
      failed: "Falhou",
    };
    return labels[status] ?? status;
  },

  getTechnicalStatusColor: (status: TechnicalStatus): string => {
    const colors: Record<TechnicalStatus, string> = {
      not_started: "bg-gray-100 text-gray-700",
      queued: "bg-yellow-100 text-yellow-700",
      processing: "bg-blue-100 text-blue-700",
      indexed: "bg-green-100 text-green-700",
      failed: "bg-red-100 text-red-700",
    };
    return colors[status] ?? "bg-gray-100 text-gray-700";
  },

  formatDate: (dateString: string): string => {
    return new Date(dateString).toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  },

  formatDateTime: (dateString: string): string => {
    return new Date(dateString).toLocaleString("pt-BR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  },

  truncate: (text: string, maxLength: number): string => {
    if (text.length <= maxLength) return text;
    return text.slice(0, maxLength).trim() + "...";
  },

  getCategoryLabel: (category: string): string => {
    const labels: Record<string, string> = {
      "sports physiotherapy": "Fisioterapia Esportiva",
      "post-operative orthopedic": "Pós-Operatório Ortopédico",
    };
    return labels[category] ?? category;
  },

  getCategoryColor: (category: string): string => {
    const colors: Record<string, string> = {
      "sports physiotherapy": "bg-orange-100 text-orange-700",
      "post-operative orthopedic": "bg-blue-100 text-blue-700",
    };
    return colors[category] ?? "bg-gray-100 text-gray-700";
  },
};