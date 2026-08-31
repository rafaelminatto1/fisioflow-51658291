import type { Env } from "../types/env";

export type AiSearchMessage = {
  role: "system" | "developer" | "user" | "assistant" | "tool";
  content: string;
};

export type AiSearchFilterValue =
  | string
  | number
  | boolean
  | Array<string | number | boolean>
  | Record<string, unknown>;

export type AiSearchSource = {
  id: string;
  filename: string;
  content: string;
  metadata: Record<string, unknown>;
  score: number;
};

type SearchParams = {
  /**
   * Org do solicitante. Obrigatorio de proposito: o indice AI Search e unico e
   * compartilhado por todas as clinicas, e filtro por metadata customizada e
   * ignorado em silencio em instancias builtin (testado: mandar
   * filters.organizationId de outra org devolve os mesmos resultados, sem erro).
   * Entao o isolamento so existe se for aplicado aqui, no Worker. Deixar o campo
   * obrigatorio faz o compilador apontar qualquer chamada que esqueca — um ponto
   * esquecido seria o furo inteiro. Passe null apenas para busca deliberadamente
   * global, e nesse caso so conteudo sem org e devolvido.
   */
  organizationId: string | null;
  query?: string;
  messages?: AiSearchMessage[];
  maxNumResults?: number;
  filters?: Record<string, AiSearchFilterValue>;
  retrievalType?: "vector" | "keyword" | "hybrid";
  matchThreshold?: number;
  contextExpansion?: 0 | 1 | 2 | 3;
  rerank?: boolean;
  rewrite?: boolean;
};

/**
 * Descarta fontes de outra organizacao.
 *
 * Conteudo sem organizationId no metadata (exercicios, protocolos e as paginas
 * de catalogo global) e compartilhado e permanece visivel. Divergencia falha
 * fechada: na duvida, some.
 */
export function filtrarFontesPorOrg(
  sources: AiSearchSource[],
  organizationId: string | null,
): AiSearchSource[] {
  return sources.filter((source) => {
    const dona = source.metadata?.organizationId;
    if (dona === undefined || dona === null || dona === "") return true;
    return String(dona) === organizationId;
  });
}

export function buildAiSearchRequest(params: SearchParams): Record<string, unknown> {
  const request: Record<string, unknown> = params.query
    ? { query: params.query }
    : { messages: params.messages ?? [] };

  request.ai_search_options = {
    retrieval: {
      // Instância com hybrid habilitado (vetor + BM25 keyword, fusão RRF, match "and").
      // Default hybrid p/ precisão em termos clínicos exatos (CID, teste, fármaco);
      // o reranker cross-encoder reordena por cima. Callers podem forçar "vector".
      retrieval_type: params.retrievalType ?? "hybrid",
      max_num_results: params.maxNumResults ?? 10,
      context_expansion: params.contextExpansion ?? 0,
      ...(params.matchThreshold !== undefined ? { match_threshold: params.matchThreshold } : {}),
      ...(params.filters ? { filters: normalizeAiSearchFilters(params.filters) } : {}),
    },
    query_rewrite: { enabled: params.rewrite ?? true },
    reranking: { enabled: params.rerank ?? true },
    cache: { enabled: true, cache_threshold: "close_enough" },
  };

  return request;
}

export async function searchAiSearchOn(
  binding: NonNullable<Env["AI_SEARCH"]> | undefined,
  params: SearchParams,
): Promise<{
  raw: any;
  sources: AiSearchSource[];
}> {
  if (!binding) {
    throw new Error("AI Search nao configurado");
  }

  const raw = await binding.search(buildAiSearchRequest(params));
  return {
    raw,
    sources: filtrarFontesPorOrg(normalizeAiSearchSources(raw), params.organizationId),
  };
}

export async function searchAiSearch(
  env: Env,
  params: SearchParams,
): Promise<{
  raw: any;
  sources: AiSearchSource[];
}> {
  return searchAiSearchOn(env.AI_SEARCH, params);
}

// Helper para instância dedicada de exercícios (AI_SEARCH_EXERCISES).
// Uso: busca semântica de exercícios por descrição de movimento.
export async function searchAiSearchExercises(
  env: Env,
  params: SearchParams,
): Promise<{
  raw: any;
  sources: AiSearchSource[];
}> {
  return searchAiSearchOn(env.AI_SEARCH_EXERCISES, params);
}

// Helper para instância de paciente (AI_SEARCH_PATIENT).
// Uso: assistente do app do paciente — só conteúdo patient_visible.
export async function searchAiSearchPatient(
  env: Env,
  params: SearchParams,
): Promise<{
  raw: any;
  sources: AiSearchSource[];
}> {
  return searchAiSearchOn(env.AI_SEARCH_PATIENT, params);
}

export async function chatAiSearchOn(
  binding: NonNullable<Env["AI_SEARCH"]> | undefined,
  params: SearchParams & { model?: string },
): Promise<{
  raw: any;
  answer: string;
  sources: AiSearchSource[];
  fontesDeOutraOrg: number;
}> {
  if (!binding) {
    throw new Error("AI Search nao configurado");
  }

  const request = {
    ...buildAiSearchRequest(params),
    model: params.model ?? "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
    stream: false,
  };

  const raw =
    typeof binding.chatCompletions === "function"
      ? await binding.chatCompletions(request)
      : await binding.search(request);

  // Aqui quem redige a resposta e o proprio servico, a partir dos chunks que ele
  // recuperou. Filtrar as fontes depois nao desfaz isso: se um chunk de outra
  // clinica entrou na geracao, o texto ja pode carregar o conteudo. Por isso
  // contamos o que foi removido e deixamos o chamador descartar a resposta.
  const todas = normalizeAiSearchSources(raw);
  const permitidas = filtrarFontesPorOrg(todas, params.organizationId);

  return {
    raw,
    answer: extractAiSearchAnswer(raw),
    sources: permitidas,
    fontesDeOutraOrg: todas.length - permitidas.length,
  };
}

export async function chatAiSearch(
  env: Env,
  params: SearchParams & { model?: string },
): Promise<{
  raw: any;
  answer: string;
  sources: AiSearchSource[];
  fontesDeOutraOrg: number;
}> {
  return chatAiSearchOn(env.AI_SEARCH, params);
}

export function normalizeAiSearchSources(raw: any): AiSearchSource[] {
  if (Array.isArray(raw?.sources)) {
    return raw.sources.map((source: any) => ({
      id: String(source.id ?? source.filename ?? source.key ?? crypto.randomUUID()),
      filename: String(source.filename ?? source.key ?? source.id ?? "documento"),
      content: String(source.content ?? source.text ?? ""),
      metadata: normalizeMetadata(source.metadata),
      score: Number(source.score ?? 1),
    }));
  }

  if (Array.isArray(raw?.chunks)) {
    return raw.chunks.map((chunk: any) => {
      const item = chunk.item ?? {};
      return {
        id: String(chunk.id ?? item.key ?? crypto.randomUUID()),
        filename: String(item.key ?? chunk.id ?? "documento"),
        content: String(chunk.text ?? ""),
        metadata: normalizeMetadata(item.metadata),
        score: Number(chunk.score ?? 1),
      };
    });
  }

  return [];
}

export function extractAiSearchAnswer(raw: any): string {
  return String(raw?.choices?.[0]?.message?.content ?? raw?.response ?? raw?.answer ?? "");
}

function normalizeMetadata(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function normalizeAiSearchFilters(
  filters: Record<string, AiSearchFilterValue>,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(filters).map(([key, value]) => {
      if (Array.isArray(value)) return [key, { $in: value }];
      if (value && typeof value === "object") return [key, value];
      return [key, { $eq: value }];
    }),
  );
}
