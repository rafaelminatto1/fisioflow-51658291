/**
 * Registry centralizado dos modelos Workers AI.
 *
 * Why: changelog Cloudflare 2026-05-08 deprecia 18 modelos em 30/05/2026.
 * Manter strings hardcoded espalhadas pelo código tornou auditorias frágeis.
 * Toda referência a modelo deve passar por `WORKERS_AI_MODELS`.
 *
 * Política: a variante `-fast` permanece ativa após a deprecação — substituímos
 * `@cf/meta/llama-3.1-8b-instruct` por `@cf/meta/llama-3.1-8b-instruct-fast`
 * (mesma família, formato de saída idêntico, latência inferior).
 *
 * Linter futuro: ver `apps/api/src/__tests__/ai-models.test.ts` que falha se
 * qualquer string deprecada reaparecer em apps/api/src/.
 */
export const WORKERS_AI_MODELS = {
  /** Llama 3.1 8B — JSON mode, prompts curtos, baixa latência. Substitui o legado deprecado. */
  llama_3_1_8b: "@cf/meta/llama-3.1-8b-instruct-fast",
  /** Llama 3.3 70B — raciocínio clínico, sumarização longa. */
  llama_3_3_70b: "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
  /** Llama 4 Scout — multimodal (visão), análise de imagens clínicas. */
  llama_4_scout: "@cf/meta/llama-4-scout-17b-16e-instruct",
  /** GLM-5.2 (Z.ai, hospedado no Workers AI) — contexto 262K, reasoning, tool calling. Conteúdo público (evidência) apenas. */
  glm_5_2: "@cf/zai-org/glm-5.2",
  /** GLM-5.3 Flash (Z.ai, hospedado no Workers AI) — multimodal (visão+texto), 320B MoE, 18B ativos, reasoning, tool calling. */
  glm_5_3_flash: "@cf/zai-org/glm-5.3-flash",
  /** Kimi K2.7 Code (Moonshot AI) — 1T MoE, 32B ativos, coding/agentic, 262K context. */
  kimi_k2_7_code: "@cf/moonshotai/kimi-k2.7-code",
  /** DeepSeek V4 Flash — 1M context, reasoning. */
  deepseek_v4_flash: "@cf/deepseek-ai/deepseek-v4-flash-0731",
  /** DeepSeek V4 Pro — 1M context, advanced reasoning. */
  deepseek_v4_pro: "@cf/deepseek-ai/deepseek-v4-pro-0813",
  /** GPT-OSS 120B — open weights, 128K context. */
  gpt_oss_120b: "@cf/openai/gpt-oss-120b",
  /** GPT-OSS 20B — open weights, 128K context. */
  gpt_oss_20b: "@cf/openai/gpt-oss-20b",
  /** Qwen 3.8 27B — 262K context, reasoning. */
  qwen_3_8_27b: "@cf/qwen/qwen3.8-27b",
  /** Llama Guard 3 — moderação de saída. */
  llama_guard: "@cf/meta/llama-guard-3-8b",
  /** Whisper turbo — transcrição PT-BR (primário). */
  whisper: "@cf/openai/whisper-large-v3-turbo",
  /** Whisper original — transcrição PT-BR (fallback). */
  whisper_legacy: "@cf/openai/whisper",
  /** Aura-2 ES — TTS PT-BR (espanhol similar). */
  aura_2: "@cf/deepgram/aura-2-es",
  /** BGE M3 — embeddings 1024d multi-língua. */
  embeddings_bge_m3: "@cf/baai/bge-m3",
  /** BGE base EN — embeddings 768d, índice clínico legado. */
  embeddings_bge_base: "@cf/baai/bge-base-en-v1.5",
  /** Reranker BGE para hybrid search. */
  reranker: "@cf/baai/bge-reranker-base",
  /** Tradução M2M-100. */
  translate: "@cf/meta/m2m100-1.2b",
} as const;

/**
 * Dimensão do vetor produzido por cada modelo de embedding.
 *
 * Why: `clinical_embeddings.embedding` foi criada como `vector(1536)` (comentário
 * do schema dizia "compatível com OpenAI/Gemini") enquanto o writer usava bge-m3,
 * que devolve 1024. Todo INSERT falhava com erro de dimensão e era engolido por um
 * `catch` que só logava — a tabela ficou vazia por meses sem nenhum alerta.
 *
 * Sempre derive a dimensão da coluna daqui, nunca de um literal.
 */
export const EMBEDDING_DIMENSIONS = {
  embeddings_bge_m3: 1024,
  embeddings_bge_base: 768,
} as const satisfies Partial<Record<keyof typeof WORKERS_AI_MODELS, number>>;

/** Modelo e dimensão do índice clínico (`clinical_embeddings`). */
export const CLINICAL_EMBEDDING_MODEL = WORKERS_AI_MODELS.embeddings_bge_m3;
export const CLINICAL_EMBEDDING_DIM = EMBEDDING_DIMENSIONS.embeddings_bge_m3;

/** Lista dos modelos deprecados em 2026-05-30 (para o teste de regressão). */
export const DEPRECATED_MODELS_2026_05_30 = [
  "@cf/moonshotai/kimi-k2.5",
  "@hf/meta-llama/meta-llama-3-8b-instruct",
  "@cf/meta/llama-3-8b-instruct",
  "@cf/meta/llama-3-8b-instruct-awq",
  "@cf/meta/llama-3.1-8b-instruct",
  "@cf/meta/llama-3.1-8b-instruct-awq",
  "@cf/meta/llama-3.1-70b-instruct",
  "@cf/meta/llama-2-7b-chat-int8",
  "@cf/meta/llama-2-7b-chat-fp16",
  "@cf/mistral/mistral-7b-instruct-v0.1",
  "@hf/mistral/mistral-7b-instruct-v0.2",
  "@hf/google/gemma-7b-it",
  "@cf/google/gemma-3-12b-it",
  "@hf/nousresearch/hermes-2-pro-mistral-7b",
  "@cf/microsoft/phi-2",
  "@cf/defog/sqlcoder-7b-2",
  "@cf/unum/uform-gen2-qwen-500m",
  "@cf/facebook/bart-large-cnn",
] as const;

export type WorkersAiModelKey = keyof typeof WORKERS_AI_MODELS;
