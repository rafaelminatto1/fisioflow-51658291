import { AIRouterError } from "./aiErrors";
import { getGatewayUrl, getGatewayHeaders, type AIGatewayOptions } from "./aiGateway";
import { runCloudflareGateway } from "./providers/cloudflareGateway";

export interface AIProviderResponse {
  text: string;
  inputTokens: number;
  outputTokens: number;
}

export interface RunProviderOptions extends AIGatewayOptions {
  organizationId?: string;
  taskType?: string;
}

export async function runWorkersAI(
  env: any,
  model: string,
  prompt: string,
  options?: RunProviderOptions
): Promise<AIProviderResponse> {
  const gatewayUrl = env.FISIOFLOW_AI_GATEWAY_URL;
  const apiToken = env.CF_API_TOKEN;
  const accountId = env.CF_ACCOUNT_ID;

  if (!gatewayUrl || !apiToken || !accountId) {
    // Fallback to direct Workers AI binding if Gateway not configured
    if (!env.AI) {
      throw new AIRouterError("Workers AI binding not found and Gateway not configured", "MISSING_BINDING");
    }
    const response = await env.AI.run(model, {
      messages: [{ role: "user", content: prompt }],
    });
    const text = response?.response || response?.result?.response || (typeof response === "string" ? response : "");
    return {
      text,
      inputTokens: Math.ceil(prompt.length / 4),
      outputTokens: Math.ceil(text.length / 4),
    };
  }

  // Use Cloudflare AI Gateway for Workers AI models (gets caching, rate limiting, guardrails)
  const result = await runCloudflareGateway(env, model, [{ role: "user", content: prompt }], {
    cacheTtl: options?.cacheTtl ?? 3600,
    metadata: {
      orgId: options?.organizationId || "unknown",
      task: options?.taskType || "general",
    },
    temperature: 0.2,
  });

  return {
    text: result.text,
    inputTokens: result.inputTokens,
    outputTokens: result.outputTokens,
  };
}

export async function runGemini(
  env: any,
  model: string,
  prompt: string,
  options?: RunProviderOptions
): Promise<AIProviderResponse> {
  const apiKey = env.GEMINI_API_KEY || env.GOOGLE_AI_STUDIO_API_KEY;
  const gatewayUrl = getGatewayUrl(env, "google-ai-studio");

  const baseUrl = gatewayUrl
    ? `${gatewayUrl}/v1beta/models/${model}:generateContent`
    : `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...getGatewayHeaders(env, {
      cacheTtl: options?.cacheTtl ?? 7200, // 2 hours edge cache for Gemini reports
      metadata: {
        orgId: options?.organizationId || "unknown",
        task: options?.taskType || "clinical_report",
      },
    }),
  };

  if (apiKey) {
    headers["x-goog-api-key"] = apiKey;
  }

  const res = await fetch(baseUrl, {
    method: "POST",
    headers,
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.2,
      },
    }),
  });

  if (!res.ok) {
    const errorBody = await res.text();
    throw new AIRouterError(`Gemini API error (${res.status}): ${errorBody}`, "GEMINI_ERROR");
  }

  const data: any = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
  const inputTokens = data?.usageMetadata?.promptTokenCount || Math.ceil(prompt.length / 4);
  const outputTokens = data?.usageMetadata?.candidatesTokenCount || Math.ceil(text.length / 4);

  return {
    text,
    inputTokens,
    outputTokens,
  };
}
