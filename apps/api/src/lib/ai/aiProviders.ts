import { AIRouterError } from "./aiErrors";
import { getGatewayUrl, getGatewayHeaders, type AIGatewayOptions } from "./aiGateway";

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
  if (!env.AI) {
    throw new AIRouterError("Workers AI binding not found", "MISSING_BINDING");
  }

  const gatewayUrl = getGatewayUrl(env, "workers-ai");
  const headers = getGatewayHeaders(env, {
    cacheTtl: options?.cacheTtl ?? 3600, // 1 hour edge cache default for common clinical tasks
    metadata: {
      orgId: options?.organizationId || "unknown",
      task: options?.taskType || "general",
    },
  });

  // If AI Gateway URL is defined, we can pass gateway headers to env.AI or fetch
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
