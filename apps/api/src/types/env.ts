import type {
  AppointmentReminderWorkflow,
  PatientOnboardingWorkflow,
  NFSeWorkflow,
  HEPComplianceWorkflow,
  PatientDischargeWorkflow,
  PatientReengagementWorkflow,
  PatientDigitalTwinWorkflow,
  WikiSyncWorkflow,
  KnowledgeSyncWorkflow,
  SessionSummaryWorkflow,
  BiomechanicsAnalysisWorkflow,
  AutomationExecutor,
} from "../workflows";
import type { EvolutionCollaborationSql } from "../agents/EvolutionCollaboration";

/**
 * Cloudflare Stream binding (GA 2026-05-07).
 * `wrangler.toml`: `[stream] binding = "STREAM"`. Permite criar direct-uploads
 * e iniciar uploads do servidor sem credentials adicionais (CF REST API).
 */
export interface StreamBinding {
  /** Upload server-to-server a partir de uma URL pública. */
  upload(
    url: string,
    options?: {
      meta?: Record<string, string>;
      thumbnailTimestampPct?: number;
      requireSignedURLs?: boolean;
      watermark?: { uid: string };
    },
  ): Promise<StreamVideoDetails>;
  /**
   * Direct creator upload — retorna URL temporária para `tus-js-client` ou
   * upload simples via PUT no browser, sem expor credenciais CF.
   */
  directUpload(options?: {
    maxDurationSeconds?: number;
    expiryMinutes?: number;
    meta?: Record<string, string>;
    requireSignedURLs?: boolean;
    creator?: string;
  }): Promise<{ uploadURL: string; uid: string }>;
  /** Operações sobre um vídeo específico. */
  video(uid: string): {
    details(): Promise<StreamVideoDetails>;
    update(params: {
      meta?: Record<string, string>;
      allowedOrigins?: string[];
    }): Promise<StreamVideoDetails>;
    delete(): Promise<void>;
    generateToken(params?: { exp?: number; nbf?: number; downloadable?: boolean }): Promise<string>;
  };
  videos: {
    list(params?: { limit?: number; creator?: string }): Promise<{ result: StreamVideoDetails[] }>;
  };
}

export interface StreamVideoDetails {
  uid: string;
  thumbnail?: string;
  preview?: string;
  readyToStream: boolean;
  status?: { state: string };
  meta?: Record<string, string>;
  duration?: number;
  playback?: { hls: string; dash: string };
}

/**
 * Cloudflare Workers Environment Bindings
 * Define todas as variáveis e bindings disponíveis no Worker
 */
export type AiSearchBinding = {
  search(options: Record<string, unknown>): Promise<any>;
  chatCompletions?(options: Record<string, unknown>): Promise<any>;
  stats?(): Promise<any>;
  items: {
    uploadAndPoll(
      filename: string,
      content: ReadableStream | ArrayBuffer | Blob | string,
      options?: { metadata?: Record<string, unknown>; pollIntervalMs?: number; timeoutMs?: number },
    ): Promise<{ id: string; filename: string; status: string }>;
    upload(
      filename: string,
      content: ReadableStream | ArrayBuffer | Blob | string,
      options?: { metadata?: Record<string, unknown> },
    ): Promise<{ id: string; filename: string; status: string }>;
    delete(itemId: string): Promise<void>;
    list(options?: {
      page?: number;
      per_page?: number;
      search?: string;
      status?: string;
      metadata_filter?: string;
    }): Promise<{
      result?: Array<{
        id: string;
        key?: string;
        filename?: string;
        status: string;
        metadata?: Record<string, unknown>;
      }>;
      items?: Array<{ id: string; filename: string; status: string }>;
    }>;
  };
};

/** Documento de entrada de `AI.toMarkdown()`. */
export interface MarkdownDocument {
  name: string;
  blob: Blob;
}

/** Resultado de `AI.toMarkdown()`. `data` ausente quando `format === "error"`. */
export interface ConversionResult {
  id?: string;
  name: string;
  format: "markdown" | "text" | "error";
  mimetype?: string;
  tokens?: number;
  data?: string;
  error?: string;
}

export interface Env {
  // Hyperdrive: connection pooler edge → Neon PostgreSQL
  HYPERDRIVE: Hyperdrive;

  // Variáveis de ambiente
  ENVIRONMENT: "production" | "staging" | "development";
  MONITOR_NTFY_TOPIC?: string; // tópico ntfy.sh para alertas de health monitor
  MONITOR_HEALTH_URL?: string; // URL verificada pelo cron de health monitor
  DATABASE_URL?: string;
  NEON_URL?: string;
  // Connection string (pooled) da read replica do Neon — scale-to-zero, só p/
  // leituras de analytics/relatório (eventual-consistente). Se ausente, o modo
  // "replica" cai no primário. Provisionar no Console (projeto minatto/
  // purple-union-72678311) e setar via `wrangler secret put NEON_REPLICA_URL`.
  NEON_REPLICA_URL?: string;
  ALLOWED_ORIGINS: string; // CSV: "https://a.com,https://b.com"
  FRONTEND_URL?: string;
  PAGES_URL?: string;
  GOOGLE_AI_API_KEY: string;
  GOOGLE_MAPS_API_KEY?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  GOOGLE_AUTH_CLIENT_ID?: string;
  GOOGLE_AUTH_CLIENT_SECRET?: string;
  APPLE_AUTH_CLIENT_ID?: string;
  APPLE_AUTH_TEAM_ID?: string;
  APPLE_AUTH_PRIVATE_KEY?: string;
  APPLE_AUTH_KEY_ID?: string;
  GOOGLE_REDIRECT_URI?: string;
  DICOM_BASE_URL?: string;
  DICOM_AUTH_TOKEN?: string;
  DICOM_AUTH_HEADER?: string;
  NEON_AUTH_URL?: string;
  NEON_AUTH_JWKS_URL?: string;
  NEON_AUTH_ISSUER?: string;
  NEON_AUTH_AUDIENCE?: string;
  NEON_DATA_API_URL?: string;
  // R5 release-e — provisionado por /api/data-api/provision
  NEON_DATA_API_ENDPOINT?: string;
  NEON_DATA_API_JWT?: string;
  ML_SALT?: string;
  VITE_ML_SALT?: string;
  FISIOFLOW_AI_GATEWAY_URL?: string;
  FISIOFLOW_AI_GATEWAY_TOKEN?: string;
  /** "true" para habilitar refinamento via IA no lead scoring (default: heurística). */
  LEAD_SCORING_AI?: string;
  /** Base URL pública para links de NPS (ex: https://app.moocafisio.com.br). */
  NPS_PUBLIC_BASE_URL?: string;
  /** Recursos de notas sensíveis; desligados por padrão e sujeitos a opt-in. */
  NOTES_CLINICAL_AI_ENABLED?: string;
  NOTES_OFFLINE_ENABLED?: string;
  NOTES_PUBLIC_LINKS_ENABLED?: string;
  /** R5 Fase 2 — bypass do TOTP do Portal Supervisor (1/0). Aceita "000000" como codigo valido. */
  MFA_DEV_BYPASS?: string;

  // Cloudflare Images API (transform, resize, WebP/AVIF, watermark)
  IMAGES?: {
    input(stream: ReadableStream | ArrayBuffer | Blob): ImageInput;
  };

  // Cloudflare R2 Config
  MEDIA_BUCKET: R2Bucket;
  /** Container de reextração de pose (fase 2 da biomecânica). */
  BIOMECHANICS_POSE?: DurableObjectNamespace;
  /** Segredo do HMAC do callback do container. */
  BIOMECHANICS_CALLBACK_SECRET?: string;
  EXAMS_BUCKET?: R2Bucket; // fisioflow-exams: exames, fotos, vídeos clínicos (privado)
  CLINICAL_DOCS_BUCKET?: R2Bucket; // fisioflow-clinical-docs: PDFs de referência (diretrizes/protocolos)

  // Cloudflare Stream (vídeo: encoding adaptativo, HLS, thumbnails) — GA 2026-05-07
  STREAM?: StreamBinding;
  R2_ACCOUNT_ID: string;
  R2_ACCESS_KEY_ID: string;
  R2_SECRET_ACCESS_KEY: string;
  R2_PUBLIC_URL: string;
  R2_EXAMS_BUCKET_NAME?: string; // "fisioflow-exams" (default se não definido)

  // Cloudflare D1
  DB?: D1Database; // fisioflow-db: evolution_index, feriados_nacionais
  EDGE_CACHE?: D1Database; // fisioflow-edge-cache: rate_limits, query_cache

  // Cloudflare KV
  FISIOFLOW_CONFIG?: KVNamespace;

  // Analytics Engine (observabilidade em tempo real, free tier)
  ANALYTICS?: AnalyticsEngineDataset;
  // Token da API de R2 SQL (perm "R2 Data Catalog Read" + "R2 Storage Read")
  // p/ consultar a tabela Iceberg analytics.events no data lake. Setar via
  // `wrangler secret put R2_SQL_TOKEN --env production`. Ausente = data lake off.
  R2_SQL_TOKEN?: string;

  // AI Search (RAG gerenciado — wiki, protocolos, artigos científicos)
  // Bound via [[ai_search]] binding = "AI_SEARCH" instance_name = "fisioflow-rag".
  // As rotas usam apps/api/src/lib/cloudflareAiSearch.ts para a API atual
  // com ai_search_options.retrieval e compatibilidade com mocks antigos.
  AI_SEARCH?: AiSearchBinding;

  // Instância isolada do assistente do paciente — só conteúdo patient_visible.
  // Bound via [[ai_search]] binding = "AI_SEARCH_PATIENT" instance_name = "fisioflow-rag-paciente".
  AI_SEARCH_PATIENT?: AiSearchBinding;

  // Instância dedicada para busca semântica de exercícios (movement descriptions).
  // Bound via [[ai_search]] binding = "AI_SEARCH_EXERCISES" instance_name = "fisioflow-rag-exercises".
  // Isolada da wiki/protocolos p/ evitar contaminação de filtros e permitir embedding model otimizado.
  AI_SEARCH_EXERCISES?: AiSearchBinding;

  // Vectorize index para embeddings de artigos científicos (1024d, cosine similarity).
  // Declaranted via [[vectorize]] binding = "PAPER_EMBEDDINGS" no wrangler.toml.
  // Usado para busca semântica específica de papers (PAPER_EMBEDDINGS.cosine similarity).
  PAPER_EMBEDDINGS: Vectorize;

  // Agent Memory (private beta). Namespace: fisioflow-memory.
  AGENT_MEMORY?: {
    getProfile(profileId: string): Promise<any>;
    deleteProfile(profileId: string): Promise<void>;
  };

  // Pipelines (data warehouse → R2 Iceberg, open beta)
  EVENTS_PIPELINE?: {
    send(events: Array<Record<string, unknown>>): Promise<void>;
  };

  // Durable Objects
  ORGANIZATION_STATE: DurableObjectNamespace;
  PATIENT_AGENT?: DurableObjectNamespace;
  ASSESSMENT_LIVE_SESSION?: DurableObjectNamespace;
  CLINIC_AGENT?: DurableObjectNamespace;
  VOICE_SCRIBE_AGENT?: DurableObjectNamespace;
  EVOLUTION_COLLABORATION: DurableObjectNamespace<EvolutionCollaborationSql>;
  NOTES_COLLABORATION?: DurableObjectNamespace;

  // Premium AI (opt-in): Gemini Live API para avaliações em tempo real
  GOOGLE_AI_PREMIUM_ENABLED?: string; // "true" para habilitar

  // Cloudflare Workflows (automações duráveis)
  WORKFLOW_APPOINTMENT_REMINDER?: Workflow<AppointmentReminderWorkflow>;
  WORKFLOW_PATIENT_ONBOARDING?: Workflow<PatientOnboardingWorkflow>;
  WORKFLOW_NFSE?: Workflow<NFSeWorkflow>;
  WORKFLOW_HEP_COMPLIANCE?: Workflow<HEPComplianceWorkflow>;
  WORKFLOW_DISCHARGE?: Workflow<PatientDischargeWorkflow>;
  WORKFLOW_REENGAGEMENT?: Workflow<PatientReengagementWorkflow>;
  WORKFLOW_DIGITAL_TWIN?: Workflow<PatientDigitalTwinWorkflow>;
  WORKFLOW_WIKI_SYNC?: Workflow<WikiSyncWorkflow>;
  WORKFLOW_KNOWLEDGE_SYNC?: Workflow<KnowledgeSyncWorkflow>;
  WORKFLOW_SESSION_SUMMARY?: Workflow<SessionSummaryWorkflow>;
  WORKFLOW_BIOMECHANICS_ANALYSIS?: Workflow<BiomechanicsAnalysisWorkflow>;
  WORKFLOW_AUTOMATION?: Workflow<AutomationExecutor>;

  // AI & Browser Rendering
  AI: {
    run(model: string, input: any, options?: any): Promise<any>;
    autorag(indexName: string): {
      aiSearch(options: {
        query: string;
        model?: string;
        system_prompt?: string;
        rewrite_query?: boolean;
        max_num_results?: number;
        ranking_options?: {
          score_threshold?: number;
        };
        reranking?: {
          enabled?: boolean;
          model?: string;
        };
        stream?: boolean;
        filters?: Record<string, any>;
      }): Promise<any>;
    };
    /**
     * Conversão de documento para markdown.
     *
     * A declaração anterior dizia `(ArrayBuffer) => Promise<string>` e estava
     * errada nos dois lados: a API recebe `{ name, blob }` e devolve um OBJETO
     * com o texto em `.data`. Quem tratava o retorno como string obtinha
     * "[object Object]" — falha silenciosa, porque o tipo prometia string e o
     * TypeScript não reclamava.
     *
     * Ref.: developers.cloudflare.com/workers-ai/features/markdown-conversion
     */
    toMarkdown(
      files: MarkdownDocument | MarkdownDocument[],
      options?: { conversionOptions?: Record<string, unknown> },
    ): Promise<ConversionResult | ConversionResult[]>;
  };
  BROWSER: any;

  // Queues
  BACKGROUND_QUEUE: Queue;

  /** WhatsApp inbound queue — decouples webhook receipt from heavy processing (AI, DB writes, etc.) */
  WHATSAPP_QUEUE: Queue;

  /** WhatsApp Dead Letter Queue — stores failed messages for manual review */
  WHATSAPP_DLQ: Queue;

  /** Article indexing queue — for RAG vector search indexing */
  ARTICLE_INDEXING_QUEUE: Queue;

  // Cloudflare Stream Webhook Secret — para validar POST /api/exercise-videos/stream-webhook
  STREAM_WEBHOOK_SECRET?: string;

  // Cloudflare REST API (AutoRAG document management via CF REST API)
  CF_API_TOKEN?: string;
  CF_ACCOUNT_ID?: string;
  WHATSAPP_BUSINESS_ACCOUNT_ID?: string;

  // TEMPORARY: token for /api/exercises/content/backfill/preview (dry-run only)
  ADMIN_PREVIEW_TOKEN?: string;

  // Token estático comparado contra o header `X-Internal-Token` em
  // endpoints internos (ex: POST /api/visual-qa/trigger). Gerado via
  // `wrangler secret put INTERNAL_TRIGGER_TOKEN`; ausente => 503.
  INTERNAL_TRIGGER_TOKEN?: string;

  // URL base da API (ex: https://api-pro.moocafisio.com.br)
  API_BASE_URL?: string;

  // WhatsApp Business API
  WHATSAPP_PHONE_NUMBER_ID?: string;
  WHATSAPP_ACCESS_TOKEN?: string;
  WHATSAPP_VERIFY_TOKEN?: string;
  WHATSAPP_APP_SECRET?: string; // App Secret para validação HMAC dos webhooks
  FLOWS_PRIVATE_KEY?: string; // Chave privada RSA-2048 PKCS#8 (PEM) p/ WhatsApp Flows endpoint
  FLOWS_BOOKING_FLOW_ID?: string; // ID do Flow "Agendar atendimento" publicado (override do default)

  // Instagram Direct (Messaging API) — mesmo Meta App do WhatsApp
  IG_ACCESS_TOKEN?: string; // token da conta IG/Página (System User)
  IG_VERIFY_TOKEN?: string; // verify token do webhook do Instagram
  IG_APP_SECRET?: string; // secret do app Instagram p/ validar assinatura (opcional; endurecimento)

  // LiveKit Telehealth
  LIVEKIT_API_KEY?: string;
  LIVEKIT_API_SECRET?: string;
  LIVEKIT_URL?: string;

  // Resend (Email)
  RESEND_API_KEY?: string;
  RESEND_FROM_EMAIL?: string;
  ADMIN_NOTIFICATION_EMAIL?: string;

  // Cloudflare Email Routing (send_email binding) — modo sombra ao lado do Resend
  EMAIL?: SendEmail;
  EMAIL_TRANSPORT?: "resend" | "shadow" | "cloudflare";
  EMAIL_SHADOW_TO?: string;

  // Morning Briefing daily dispatch (off unless explicitly enabled)
  MORNING_BRIEFING_ENABLED?: string;
  MORNING_BRIEFING_TO?: string;
  MORNING_BRIEFING_ORG_ID?: string;

  // Automation real-action execution from event bus (off by default until enabled)
  AUTOMATION_EXECUTION_ENABLED?: string;

  // Stripe
  STRIPE_SECRET_KEY?: string;

  // Twilio WhatsApp fallback
  TWILIO_ACCOUNT_SID?: string;
  TWILIO_AUTH_TOKEN?: string;
  TWILIO_PHONE_NUMBER?: string;

  // Z.AI (GLM models) — OpenAI-compatible API
  ZAI_API_KEY?: string;

  // Focus NFe / NFSe (legacy — sendo substituído por emissão direta SP)
  FOCUS_NFE_TOKEN?: string;
  FOCUS_NFE_ENVIRONMENT?: string;

  // NFSe São Paulo — emissão direta via webservice SOAP + mTLS
  NFSE_SP_CERT?: Fetcher; // mTLS binding (apresenta certificado na conexão TLS)
  NFSE_SP_CERT_PEM?: string; // Certificado PEM para assinatura XML
  NFSE_SP_KEY_PEM?: string; // Chave privada PEM para assinatura XML
  NFSE_SANDBOX?: string; // "true"/"1" força modo sandbox/mock (sem chamada à prefeitura)

  // Cloudflare Turnstile (anti-bot para rotas públicas)
  TURNSTILE_SECRET_KEY?: string;
  TURNSTILE_SITE_KEY?: string;

  // Web Push / VAPID
  VAPID_PUBLIC_KEY?: string;
  VAPID_PRIVATE_KEY?: string;
  VAPID_SUBJECT?: string;

  // NCBI E-utils (PubMed)
  NCBI_API_KEY?: string;
  NCBI_EMAIL?: string;

  // Wearable OAuth
  GARMIN_CLIENT_ID?: string;
  GARMIN_CLIENT_SECRET?: string;
  STRAVA_CLIENT_ID?: string;
  STRAVA_CLIENT_SECRET?: string;
  OURA_CLIENT_ID?: string;
  OURA_CLIENT_SECRET?: string;
  WEARABLE_OAUTH_REDIRECT_BASE?: string; // e.g. https://app.moocafisio.com.br
  WGER_API_TOKEN?: string;
}

// Helper type para Workflow binding
type Workflow<_T> = {
  create(opts: { id?: string; params?: Record<string, unknown> }): Promise<WorkflowInstance>;
  get(id: string): Promise<WorkflowInstance>;
};

type WorkflowInstance = {
  id: string;
  status(): Promise<{ status: string; error?: string; output?: unknown }>;
  sendEvent(event: { type: string; payload?: unknown }): Promise<void>;
  pause(): Promise<void>;
  resume(): Promise<void>;
  terminate(): Promise<void>;
};

export interface ImageInput {
  transform(options: {
    width?: number;
    height?: number;
    fit?: "scale-down" | "contain" | "cover" | "crop" | "pad";
    quality?: number;
    format?: string;
    blur?: number;
    rotate?: 0 | 90 | 180 | 270;
    brightness?: number;
    contrast?: number;
    saturation?: number;
    trim?: { top?: number; right?: number; bottom?: number; left?: number };
  }): ImageInput;
  draw(
    layer: any,
    options?: {
      opacity?: number;
      repeat?: boolean;
      top?: number;
      left?: number;
      bottom?: number;
      right?: number;
    },
  ): ImageInput;
  output(options: {
    format?: "image/avif" | "image/webp" | "image/jpeg" | "image/png";
    quality?: number;
  }): Promise<{ response(): Response }>;
}
