import { WORKERS_AI_MODELS } from "../workersAi";

export interface AIGatewayOptions {
  cacheTtl?: number;
  skipCache?: boolean;
  metadata?: Record<string, string>;
}

export interface AIFallbackConfig {
  provider: string;
  model: string;
  maxTokens?: number;
  temperature?: number;
}

export interface AIGatewayCallOptions {
  prompt: string;
  systemPrompt?: string;
  fallbacks?: AIFallbackConfig[];
  cacheTtl?: number;
  skipCache?: boolean;
  metadata?: Record<string, string>;
  organizationId?: string;
  userId?: string;
  sessionId?: string;
}

export interface AIGatewayResponse {
  content: string;
  model: string;
  provider: string;
  tokensIn: number;
  tokensOut: number;
  latencyMs: number;
  costUsd?: number;
  fallbackUsed?: number;
  cached?: boolean;
}

export function getGatewayUrl(env: any, provider: string): string {
  const gatewayUrl = env.FISIOFLOW_AI_GATEWAY_URL || env.AI_GATEWAY_URL;
  if (!gatewayUrl) {
    return "";
  }
  return gatewayUrl.endsWith("/") ? `${gatewayUrl}${provider}` : `${gatewayUrl}/${provider}`;
}

export function getGatewayHeaders(env: any, options?: AIGatewayOptions): Record<string, string> {
  const headers: Record<string, string> = {};

  if (options?.cacheTtl !== undefined) {
    headers["cf-aig-cache-ttl"] = options.cacheTtl.toString();
  }

  if (options?.skipCache) {
    headers["cf-aig-skip-cache"] = "true";
  }

  if (options?.metadata) {
    headers["cf-aig-metadata"] = JSON.stringify(options.metadata);
  }

  return headers;
}

export const DEFAULT_FALLBACK_CHAIN: AIFallbackConfig[] = [
  { provider: "workers-ai", model: WORKERS_AI_MODELS.llama_3_3_70b, maxTokens: 4096 },
  { provider: "workers-ai", model: "@cf/meta/gpt-oss-120b", maxTokens: 4096 },
  { provider: "workers-ai", model: WORKERS_AI_MODELS.llama_3_1_8b, maxTokens: 2048 },
];

export function maskPII(text: string): string {
  return text
    .replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, "[CPF]")
    .replace(/\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/g, "[CNPJ]")
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g, "[EMAIL]")
    .replace(/\b(?:\+55\s?)?(?:\(?\d{2}\)?\s?)?(?:9\s?)?\d{4}-?\d{4}\b/g, "[PHONE]")
    .replace(/\bCREFITO\s*\d+\/\d+\b/gi, "[CREFITO]")
    .replace(/\bCRM\s*\d+\b/gi, "[CRM]")
    .replace(/\bCID\s*[A-Z]\d{2,3}(\.\d)?\b/gi, "[CID]");
}

export function buildPromptHash(prompt: string, context?: string): string {
  const crypto = require("crypto");
  const hash = crypto.createHash("sha256");
  hash.update(prompt);
  if (context) hash.update(context);
  return hash.digest("hex").slice(0, 16);
}

export function buildCacheKey(prompt: string, context?: string, model?: string): string {
  const parts = [prompt];
  if (context) parts.push(context);
  if (model) parts.push(model);
  return buildPromptHash(parts.join("|"));
}

export function estimateCost(model: string, tokensIn: number, tokensOut: number): number {
  const rates: Record<string, { input: number; output: number }> = {
    [WORKERS_AI_MODELS.llama_3_3_70b]: { input: 0.0005, output: 0.0015 },
    "@cf/meta/gpt-oss-120b": { input: 0.0003, output: 0.001 },
    [WORKERS_AI_MODELS.llama_3_1_8b]: { input: 0.0001, output: 0.0003 },
    "google-vertex": { input: 0.001, output: 0.003 },
  };
  const rate = rates[model] || rates[WORKERS_AI_MODELS.llama_3_3_70b];
  return (tokensIn / 1000) * rate.input + (tokensOut / 1000) * rate.output;
}

export interface AIGatewayLogEntry {
  timestamp: string;
  organizationId: string;
  userId: string;
  sessionId?: string;
  promptHash: string;
  responseHash: string;
  model: string;
  provider: string;
  fallbackUsed: number;
  tokensIn: number;
  tokensOut: number;
  latencyMs: number;
  costUsd: number;
  cached: boolean;
  error?: string;
}

export function createAIGatewayLogEntry(
  options: AIGatewayCallOptions,
  response: AIGatewayResponse,
): AIGatewayLogEntry {
  return {
    timestamp: new Date().toISOString(),
    organizationId: options.organizationId || "unknown",
    userId: options.userId || "unknown",
    sessionId: options.sessionId,
    promptHash: buildPromptHash(options.prompt, options.systemPrompt),
    responseHash: buildPromptHash(response.content),
    model: response.model,
    provider: response.provider,
    fallbackUsed: response.fallbackUsed ?? 0,
    tokensIn: response.tokensIn,
    tokensOut: response.tokensOut,
    latencyMs: response.latencyMs,
    costUsd: response.costUsd ?? estimateCost(response.model, response.tokensIn, response.tokensOut),
    cached: response.cached ?? false,
  };
}

export async function callAIGateway(
  env: any,
  options: AIGatewayCallOptions,
): Promise<AIGatewayResponse> {
  const startTime = Date.now();
  const fallbacks = options.fallbacks || DEFAULT_FALLBACK_CHAIN;
  const orgRateLimit = Number(env.AI_GATEWAY_RATE_LIMIT_PER_MIN) || 60;

  let lastError: Error | null = null;

  for (let i = 0; i < fallbacks.length; i++) {
    const fallback = fallbacks[i];
    const providerUrl = getGatewayUrl(env, fallback.provider);

    if (!providerUrl) {
      lastError = new Error(`AI Gateway URL not configured for provider: ${fallback.provider}`);
      continue;
    }

    try {
      const maskedPrompt = maskPII(options.prompt);
      const maskedSystemPrompt = options.systemPrompt ? maskPII(options.systemPrompt) : undefined;

      const response = await fetch(providerUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getGatewayHeaders(env, {
            cacheTtl: options.cacheTtl,
            skipCache: options.skipCache,
            metadata: {
              organizationId: options.organizationId || "",
              userId: options.userId || "",
              sessionId: options.sessionId || "",
              fallbackIndex: i.toString(),
              ...options.metadata,
            },
          }),
        },
        body: JSON.stringify({
          model: fallback.model,
          messages: [
            ...(maskedSystemPrompt ? [{ role: "system", content: maskedSystemPrompt }] : []),
            { role: "user", content: maskedPrompt },
          ],
          max_tokens: fallback.maxTokens,
          temperature: fallback.temperature ?? 0.3,
          stream: false,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`AI Gateway ${fallback.provider}/${fallback.model} returned ${response.status}: ${errorText}`);
      }

      const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
        response?: string;
        usage?: { prompt_tokens?: number; completion_tokens?: number };
        prompt_tokens?: number;
        completion_tokens?: number;
        cached?: boolean;
      };
      const content = data.choices?.[0]?.message?.content || data.response || "";
      const tokensIn = data.usage?.prompt_tokens || data.prompt_tokens || 0;
      const tokensOut = data.usage?.completion_tokens || data.completion_tokens || 0;
      const latencyMs = Date.now() - startTime;

      const gatewayResponse: AIGatewayResponse = {
        content,
        model: fallback.model,
        provider: fallback.provider,
        tokensIn,
        tokensOut,
        latencyMs,
        costUsd: estimateCost(fallback.model, tokensIn, tokensOut),
        fallbackUsed: i,
        cached: data.cached === true || response.headers.get("cf-aig-cache-status") === "HIT",
      };

      const logEntry = createAIGatewayLogEntry(options, gatewayResponse);
      console.log("[AI Gateway] Call completed:", JSON.stringify(logEntry));

      return gatewayResponse;
    } catch (error: any) {
      lastError = error;
      console.warn(`[AI Gateway] Fallback ${i + 1}/${fallbacks.length} failed:`, error.message);
      continue;
    }
  }

  throw lastError || new Error("All AI Gateway fallbacks exhausted");
}

export function getRateLimitConfig(env: any): { requestsPerMinute: number; burstAllowance: number } {
  return {
    requestsPerMinute: Number(env.AI_GATEWAY_RATE_LIMIT_PER_MIN) || 60,
    burstAllowance: Number(env.AI_GATEWAY_BURST_ALLOWANCE) || 10,
  };
}