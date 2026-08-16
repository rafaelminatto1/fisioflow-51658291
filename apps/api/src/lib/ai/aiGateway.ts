export interface AIGatewayOptions {
  cacheTtl?: number;
  skipCache?: boolean;
  metadata?: Record<string, string>;
}

export function getGatewayUrl(env: any, provider: string): string {
  const gatewayUrl = env.FISIOFLOW_AI_GATEWAY_URL || env.AI_GATEWAY_URL;
  if (!gatewayUrl) {
    return "";
  }
  // Cloudflare AI Gateway format: https://gateway.ai.cloudflare.com/v1/{account_id}/{gateway_id}/{provider}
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
