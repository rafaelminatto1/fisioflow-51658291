import type { Env } from "../../../types/env";

export interface CloudflareGatewayOptions {
  cacheTtl?: number;
  skipCache?: boolean;
  metadata?: Record<string, string>;
  gatewayId?: string;
}

export interface CloudflareGatewayResponse {
  text: string;
  inputTokens: number;
  outputTokens: number;
  cachedTokens: number;
  model: string;
  latencyMs: number;
}

export async function runCloudflareGateway(
  env: Env,
  model: string,
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>,
  options: CloudflareGatewayOptions & {
    temperature?: number;
    maxTokens?: number;
    organizationId?: string;
    taskType?: string;
  } = {}
): Promise<CloudflareGatewayResponse> {
  const gatewayUrl = env.FISIOFLOW_AI_GATEWAY_URL;
  const apiToken = env.CF_API_TOKEN;
  const accountId = env.CF_ACCOUNT_ID;

  if (!gatewayUrl || !apiToken || !accountId) {
    throw new Error(
      "Cloudflare AI Gateway not configured: FISIOFLOW_AI_GATEWAY_URL, CF_API_TOKEN, CF_ACCOUNT_ID required"
    );
  }

  const endpoint = `${gatewayUrl.replace(/\/$/, "")}/v1/chat/completions`;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${apiToken}`,
  };

  // Enable default 24h caching for clinical knowledge and protocols on Cloudflare Paid
  const effectiveCacheTtl = options.cacheTtl ?? (options.taskType === "protocol" || options.taskType === "exercise" ? 86400 : undefined);
  if (effectiveCacheTtl !== undefined) {
    headers["cf-aig-cache-ttl"] = String(effectiveCacheTtl);
  }

  if (options.skipCache) {
    headers["cf-aig-skip-cache"] = "true";
  }

  const hasMetadata = options.metadata || options.organizationId || options.taskType;
  if (hasMetadata) {
    headers["cf-aig-metadata"] = JSON.stringify({
      orgId: options.organizationId || "unknown",
      task: options.taskType || "general",
      ...options.metadata,
    });
  }

  const startTime = Date.now();

  const response = await fetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model,
      messages,
      temperature: options.temperature ?? 0.2,
      max_tokens: options.maxTokens,
      stream: false,
    }),
  });

  const latencyMs = Date.now() - startTime;

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(
      `Cloudflare AI Gateway error (${response.status}): ${errorBody}`
    );
  }

  const data: any = await response.json();

  const text =
    data.choices?.[0]?.message?.content ||
    data.candidates?.[0]?.content?.parts?.[0]?.text ||
    "";

  // Support both OpenAI format (usage) and Google/Gemini format (usageMetadata)
  const usage = data.usage || data.usageMetadata || {};
  const inputTokens = usage.prompt_tokens ?? usage.promptTokenCount ?? 0;
  const outputTokens = usage.completion_tokens ?? usage.candidatesTokenCount ?? 0;
  const cachedTokens = usage.cached_tokens ?? usage.cachedContentTokenCount ?? 0;

  return {
    text,
    inputTokens,
    outputTokens,
    cachedTokens,
    model,
    latencyMs,
  };
}

function extractGatewayId(gatewayUrl: string): string {
  const match = gatewayUrl.match(/\/v1\/([^/]+)\/?$/);
  return match?.[1] || "default";
}

export async function runCloudflareGatewayStream(
  env: Env,
  model: string,
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>,
  options: CloudflareGatewayOptions & {
    temperature?: number;
    maxTokens?: number;
    organizationId?: string;
    taskType?: string;
    onChunk: (chunk: string) => void;
  }
): Promise<{ text: string; inputTokens: number; outputTokens: number; cachedTokens: number; latencyMs: number }> {
  const gatewayUrl = env.FISIOFLOW_AI_GATEWAY_URL;
  const apiToken = env.CF_API_TOKEN;
  const accountId = env.CF_ACCOUNT_ID;

  if (!gatewayUrl || !apiToken || !accountId) {
    throw new Error("Cloudflare AI Gateway not configured");
  }

  const endpoint = `${gatewayUrl.replace(/\/$/, "")}/v1/chat/completions`;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${apiToken}`,
  };

  if (options.cacheTtl !== undefined) {
    headers["cf-aig-cache-ttl"] = String(options.cacheTtl);
  }

  if (options.skipCache) {
    headers["cf-aig-skip-cache"] = "true";
  }

  const hasMetadata = options.metadata || options.organizationId || options.taskType;
  if (hasMetadata) {
    headers["cf-aig-metadata"] = JSON.stringify({
      orgId: options.organizationId || "unknown",
      task: options.taskType || "general",
      ...options.metadata,
    });
  }

  const startTime = Date.now();
  let fullText = "";
  let inputTokens = 0;
  let outputTokens = 0;
  let cachedTokens = 0;

  const response = await fetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model,
      messages,
      temperature: options.temperature ?? 0.2,
      max_tokens: options.maxTokens,
      stream: true,
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Cloudflare AI Gateway error (${response.status}): ${errorBody}`);
  }

  const reader = response.body?.getReader();
  const decoder = new TextDecoder();

  if (!reader) {
    throw new Error("No response body");
  }

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value, { stream: true });
      const lines = chunk.split("\n").filter((line) => line.trim());

      for (const line of lines) {
        if (line.startsWith("data: ")) {
          const data = line.slice(6).trim();
          if (data === "[DONE]") continue;

          try {
            const parsed = JSON.parse(data);
            const delta = parsed.choices?.[0]?.delta?.content || "";
            if (delta) {
              fullText += delta;
              options.onChunk(delta);
            }

            if (parsed.usage) {
              inputTokens = parsed.usage.prompt_tokens ?? 0;
              outputTokens = parsed.usage.completion_tokens ?? 0;
              cachedTokens = parsed.usage.cached_tokens ?? 0;
            }
          } catch {
            // Ignore parse errors for partial chunks
          }
        }
      }
    }
  } finally {
    reader.releaseLock();
  }

  const latencyMs = Date.now() - startTime;

  return {
    text: fullText,
    inputTokens,
    outputTokens,
    cachedTokens,
    latencyMs,
  };
}