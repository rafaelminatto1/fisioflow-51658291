import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Env } from "../../../types/env";
import { runCloudflareGateway, runCloudflareGatewayStream } from "../providers/cloudflareGateway";

const mockEnv = {
  FISIOFLOW_AI_GATEWAY_URL: "https://gateway.ai.cloudflare.com/v1/test-account/test-gateway",
  CF_API_TOKEN: "test-token",
  CF_ACCOUNT_ID: "test-account-id",
};

const mockMessages = [
  { role: "system" as const, content: "You are a helpful assistant" },
  { role: "user" as const, content: "Hello, world!" },
];

describe("cloudflareGateway provider", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    global.fetch = vi.fn();
  });

  describe("runCloudflareGateway", () => {
    it("should call the correct endpoint with proper headers", async () => {
      const mockResponse = {
        ok: true,
        json: vi.fn().mockResolvedValue({
          choices: [{ message: { content: "Hello! How can I help?" } }],
          usage: { prompt_tokens: 20, completion_tokens: 10, cached_tokens: 0 },
        }),
      };
      (global.fetch as vi.Mock).mockResolvedValue(mockResponse);

      const result = await runCloudflareGateway(
        mockEnv as any,
        "@cf/meta/llama-3.1-8b-instruct-fast",
        mockMessages,
        { cacheTtl: 3600, organizationId: "org-123", taskType: "chat" }
      );

      const fetchCalls = (global.fetch as vi.Mock).mock.calls;
      expect(fetchCalls.length).toBe(1);
      const [url, options] = fetchCalls[0];
      expect(url).toBe("https://gateway.ai.cloudflare.com/v1/test-account/test-gateway/v1/chat/completions");
      expect(options.method).toBe("POST");
      console.log("Headers:", options.headers);
      expect(options.headers["Content-Type"]).toBe("application/json");
      expect(options.headers["Authorization"]).toBe("Bearer test-token");
      expect(options.headers["cf-aig-cache-ttl"]).toBe("3600");
      expect(options.headers["cf-aig-metadata"]).toBeDefined();
      expect(JSON.parse(options.headers["cf-aig-metadata"]).orgId).toBe("org-123");

      expect(result.text).toBe("Hello! How can I help?");
      expect(result.inputTokens).toBe(20);
      expect(result.outputTokens).toBe(10);
      expect(result.model).toBe("@cf/meta/llama-3.1-8b-instruct-fast");
      expect(result.latencyMs).toBeGreaterThanOrEqual(0);
    });

    it("should include skip-cache header when requested", async () => {
      const mockResponse = {
        ok: true,
        json: vi.fn().mockResolvedValue({
          choices: [{ message: { content: "Fresh response" } }],
          usage: { prompt_tokens: 10, completion_tokens: 5, cached_tokens: 0 },
        }),
      };
      (global.fetch as vi.Mock).mockResolvedValue(mockResponse);

      await runCloudflareGateway(
        mockEnv as any,
        "openai/gpt-5-mini",
        mockMessages,
        { skipCache: true }
      );

      expect(global.fetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          headers: expect.objectContaining({
            "cf-aig-skip-cache": "true",
          }),
        })
      );
    });

    it("should throw error when gateway not configured", async () => {
      const incompleteEnv = { ...mockEnv, FISIOFLOW_AI_GATEWAY_URL: "" };
      await expect(
        runCloudflareGateway(incompleteEnv as any, "test-model", mockMessages)
      ).rejects.toThrow("Cloudflare AI Gateway not configured");
    });

    it("should throw error on non-ok response", async () => {
      const mockResponse = {
        ok: false,
        status: 429,
        text: vi.fn().mockResolvedValue("Rate limit exceeded"),
      };
      (global.fetch as vi.Mock).mockResolvedValue(mockResponse);

      await expect(
        runCloudflareGateway(mockEnv as any, "test-model", mockMessages)
      ).rejects.toThrow("Cloudflare AI Gateway error (429): Rate limit exceeded");
    });

    it("should handle candidates format response", async () => {
      const mockResponse = {
        ok: true,
        json: vi.fn().mockResolvedValue({
          candidates: [{ content: { parts: [{ text: "Candidate response" }] } }],
          usageMetadata: { promptTokenCount: 15, candidatesTokenCount: 8, cachedContentTokenCount: 2 },
        }),
      };
      (global.fetch as vi.Mock).mockResolvedValue(mockResponse);

      const result = await runCloudflareGateway(
        mockEnv as any,
        "google/gemini-3.5-flash",
        mockMessages
      );

      expect(result.text).toBe("Candidate response");
      expect(result.inputTokens).toBe(15);
      expect(result.outputTokens).toBe(8);
      expect(result.cachedTokens).toBe(2);
    });

    it("should pass temperature and max_tokens in request body", async () => {
      const mockResponse = {
        ok: true,
        json: vi.fn().mockResolvedValue({
          choices: [{ message: { content: "Test" } }],
          usage: { prompt_tokens: 5, completion_tokens: 3 },
        }),
      };
      (global.fetch as vi.Mock).mockResolvedValue(mockResponse);

      await runCloudflareGateway(
        mockEnv as any,
        "test-model",
        mockMessages,
        { temperature: 0.7, maxTokens: 500 }
      );

      const callBody = JSON.parse((global.fetch as vi.Mock).mock.calls[0][1].body);
      expect(callBody.temperature).toBe(0.7);
      expect(callBody.max_tokens).toBe(500);
      expect(callBody.stream).toBe(false);
    });
  });

  describe("runCloudflareGatewayStream", () => {
    it("should stream chunks and call onChunk callback", async () => {
      const chunks = [
        'data: {"choices":[{"delta":{"content":"Hello"}}]}\n\n',
        'data: {"choices":[{"delta":{"content":" world"}}]}\n\n',
        'data: {"choices":[{"delta":{}}],"usage":{"prompt_tokens":10,"completion_tokens":5}}\n\n',
        "data: [DONE]\n\n",
      ];

      const mockStream = new ReadableStream({
        start(controller) {
          for (const chunk of chunks) {
            controller.enqueue(new TextEncoder().encode(chunk));
          }
          controller.close();
        },
      });

      const mockResponse = {
        ok: true,
        body: mockStream,
      };
      (global.fetch as vi.Mock).mockResolvedValue(mockResponse);

      const onChunk = vi.fn();
      const result = await runCloudflareGatewayStream(
        mockEnv as any,
        "test-model",
        mockMessages,
        { onChunk }
      );

      expect(onChunk).toHaveBeenCalledWith("Hello");
      expect(onChunk).toHaveBeenCalledWith(" world");
      expect(result.text).toBe("Hello world");
      expect(result.inputTokens).toBe(10);
      expect(result.outputTokens).toBe(5);
    });

    it("should throw error when gateway not configured", async () => {
      const incompleteEnv = { ...mockEnv, FISIOFLOW_AI_GATEWAY_URL: "" };
      const onChunk = vi.fn();

      await expect(
        runCloudflareGatewayStream(incompleteEnv as any, "test-model", mockMessages, { onChunk })
      ).rejects.toThrow("Cloudflare AI Gateway not configured");
    });
  });
});