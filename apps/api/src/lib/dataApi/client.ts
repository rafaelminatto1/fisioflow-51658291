/**
 * Wrapper de alto nível para o Neon Data API.
 *
 * Responsabilidades:
 *     1. provisionar (idempotente) o Data API numa branch;
 *     2. atualizar a lista de origens CORS permitidas;
 *     3. executar queries SQL read-only autenticadas (tool do copiloto).
 *
 * Toda chamada MCP passa por `./neonMcp` para isolar testabilidade.
 * Credenciais nunca são aceitas via argumento — leem-se de env
 * (`NEON_PROJECT_ID`, `NEON_API_KEY`) ou são passadas pelo host que
 * injetou `neonMcp`.
 */

import {
  NeonMcpError,
  get_data_api,
  provision_neon_data_api,
  update_data_api,
} from './neonMcp';

export type DataApiHandle = {
  endpoint: string;
  jwt: string;
  dbId: string;
};

export type DataApiQueryResult = {
  rows: Array<Record<string, unknown>>;
  rowCount: number;
  truncated: boolean;
};

export const DEFAULT_DATA_API_ORIGINS = [
  'https://moocafisio.com.br',
  'https://app.moocafisio.com.br',
  'https://api-pro.moocafisio.com.br',
] as const;

export async function provisionOrGetDataApi(input: {
  projectId: string;
  branchId: string;
}): Promise<DataApiHandle> {
  try {
    const descriptor = await provision_neon_data_api(input);
    return {
      endpoint: descriptor.endpoint,
      jwt: descriptor.jwt,
      dbId: descriptor.db_id,
    };
  } catch (error) {
    if (error instanceof NeonMcpError && error.code === 'ALREADY_EXISTS') {
      const existing = await get_data_api(input);
      return {
        endpoint: existing.endpoint,
        jwt: existing.jwt,
        dbId: existing.db_id,
      };
    }
    throw error;
  }
}

export async function updateCors(input: {
  projectId: string;
  branchId: string;
  dbId: string;
  allowedOrigins: readonly string[];
}): Promise<{ ok: true }> {
  return update_data_api({
    projectId: input.projectId,
    branchId: input.branchId,
    dbId: input.dbId,
    serverCorsAllowedOrigins: [...input.allowedOrigins],
  });
}

/**
 * Executa um SELECT no Data API e devolve `{rows, rowCount, truncated}`.
 *
 * Esta função NÃO faz validação de SQL — a validação é responsabilidade da
 * tool do copiloto (`executeReadOnlySql`), que roda antes e rejeita qualquer
 * statement não-read-only com falha explícita. Aqui só recebemos SQL
 * previamente validado + parâmetros.
 */
export async function runDataApiQuery(input: {
  endpoint: string;
  jwt: string;
  sql: string;
  params?: unknown[];
  limit?: number;
}): Promise<DataApiQueryResult> {
  const limit = Math.min(Math.max(input.limit ?? 50, 1), 200);
  const res = await fetch(input.endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${input.jwt}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      query: input.sql,
      params: input.params ?? [],
      limit,
    }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`Data API error ${res.status}: ${detail.slice(0, 500)}`);
  }

  const payload = (await res.json().catch(() => ({}))) as {
    rows?: Array<Record<string, unknown>>;
  };
  const rows = Array.isArray(payload.rows) ? payload.rows : [];
  return {
    rows,
    rowCount: rows.length,
    truncated: rows.length >= limit,
  };
}