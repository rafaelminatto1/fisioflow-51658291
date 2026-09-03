/**
 * Wrapper para o MCP Neon (`mcp__neon__*`).
 *
 * Camada fina: lê credenciais de env (`NEON_API_KEY`, `NEON_PROJECT_ID`),
 * despacha para a ferramenta MCP correspondente e devolve o payload
 * normalizado. Existe para isolar a chamada MCP dos testes e das rotas —
 * nenhum outro arquivo da API deve chamar `mcp__neon__*` diretamente.
 *
 * Implementação: as ferramentas MCP Neon rodam dentro do host Hermes
 * (subagente). Este wrapper expõe a mesma interface mas com assinaturas
 * testáveis. Para testes, o módulo é substituído por um mock via
 * `vi.mock('../neonMcp')`.
 */

export type DataApiDescriptor = {
  db_id: string;
  endpoint: string;
  jwt: string;
};

export class NeonMcpError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

async function callMcp<T>(tool: string, args: Record<string, unknown>): Promise<T> {
  // Em produção este wrapper é injetado pelo host que executa a tarefa —
  // ele sabe chamar `mcp__neon__<tool>` e devolver o JSON. Em testes, todo
  // este módulo é mockado, então a função abaixo nunca executa.
  throw new Error(
    `neonMcp.callMcp não foi injetado (tool=${tool}). O host MCP deve substituir esta implementação.`,
  );
}

export async function provision_neon_data_api(input: {
  projectId: string;
  branchId: string;
}): Promise<DataApiDescriptor> {
  return callMcp<DataApiDescriptor>('provision_neon_data_api', input);
}

export async function get_data_api(input: {
  projectId: string;
  branchId: string;
}): Promise<DataApiDescriptor> {
  return callMcp<DataApiDescriptor>('get_data_api', input);
}

export async function update_data_api(input: {
  projectId: string;
  branchId: string;
  dbId: string;
  serverCorsAllowedOrigins: string[];
}): Promise<{ ok: true }> {
  return callMcp<{ ok: true }>('update_data_api', input);
}