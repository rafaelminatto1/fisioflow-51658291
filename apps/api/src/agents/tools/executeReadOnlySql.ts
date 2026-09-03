/**
 * Tool: executeReadOnlySql
 *
 * FAIL-CLOSED SQL executor via Neon Data API. Validação acontece ANTES de
 * qualquer chamada de rede — o Data API só é contactado se o SQL passar
 * por todos os filtros abaixo.
 *
 * Validação aplicada (todas geram `ExecuteReadOnlySqlInputError`):
 *   1. Whitelist do primeiro token: SELECT / WITH / VALUES / TABLE / EXPLAIN
 *      (não case-sensitive; trim inicial).
 *   2. Rejeita ponto-e-vírgula (qualquer) — bloqueia multi-statement.
 *   3. Rejeita comentarios (--) e bloco barra-asterisco - vetor classico para esconder
 *      statements destrutivos depois de um SELECT benigno.
 *   4. Rejeita palavras-chave destrutivas: DROP, INSERT, UPDATE, DELETE,
 *      TRUNCATE, ALTER, CREATE, GRANT, REVOKE, VACUUM, REINDEX, COPY
 *      (case-insensitive, com word-boundary).
 *
 * Limites:
 *   - `limit` default 50, cap em 200 (clamp server-side pelo Data API).
 *   - `params` opcional, passado como JSON.
 *
 * Persistência de auditoria NÃO é responsabilidade desta tool. A rota
 * HTTP grava em `supervisor_audit_log` quando o ator é `supervisor`.
 */

import { z } from "zod";
import type { CopilotTool, ToolCtx } from "../../lib/copilot/types";
import { runDataApiQuery } from "../../lib/dataApi/client";

export class ExecuteReadOnlySqlInputError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

const DESTRUCTIVE_KEYWORDS = [
  'DROP',
  'INSERT',
  'UPDATE',
  'DELETE',
  'TRUNCATE',
  'ALTER',
  'CREATE',
  'GRANT',
  'REVOKE',
  'VACUUM',
  'REINDEX',
  'COPY',
] as const;

const ALLOWED_LEAD = /^(SELECT|WITH|VALUES|TABLE|EXPLAIN)\b/i;

const Parameters = z.object({
  sql: z.string().min(1).max(20_000),
  params: z.array(z.unknown()).max(200).optional(),
  limit: z.coerce.number().int().min(1).optional(),
});

export type ExecuteReadOnlySqlArgs = z.infer<typeof Parameters>;

export function validateReadOnlySql(rawSql: unknown): string {
  if (typeof rawSql !== 'string' || rawSql.length === 0) {
    throw new ExecuteReadOnlySqlInputError('SQL_VAZIO', 'sql deve ser uma string não vazia');
  }

  const sql = rawSql.replace(/\s+$/, '');

  // Comentários primeiro: vetor clássico para esconder statements
  // destrutivos depois de SELECT inocente.
  if (/--/.test(sql)) {
    throw new ExecuteReadOnlySqlInputError('SQL_COM_COMENTARIO', 'comentários (--) não são permitidos');
  }
  if (/\/\*/.test(sql)) {
    throw new ExecuteReadOnlySqlInputError('SQL_COM_COMENTARIO', 'comentários (/* */) não são permitidos');
  }

  // Multi-statement: o `;` separa statements. Permitimos apenas statement
  // único, então QUALQUER `;` é proibido.
  if (/;/.test(sql)) {
    throw new ExecuteReadOnlySqlInputError('SQL_MULTI_STATEMENT', 'múltiplos statements (;) não são permitidos');
  }

  // Whitelist do primeiro token.
  const lead = sql.trim().toUpperCase();
  if (!ALLOWED_LEAD.test(lead)) {
    throw new ExecuteReadOnlySqlInputError(
      'SQL_PRIMEIRO_TOKEN_INVALIDO',
      'sql deve começar com SELECT, WITH, VALUES, TABLE ou EXPLAIN',
    );
  }

  // Palavras-chave destrutivas com word-boundary (case-insensitive).
  for (const keyword of DESTRUCTIVE_KEYWORDS) {
    const re = new RegExp(`\\b${keyword}\\b`, 'i');
    if (re.test(sql)) {
      throw new ExecuteReadOnlySqlInputError(
        'SQL_PALAVRA_DESTRUTIVA',
        `palavra-chave destrutiva não permitida: ${keyword}`,
      );
    }
  }

  return sql;
}

export async function executeReadOnlySql(
  ctx: Pick<ToolCtx, 'env'>,
  args: Record<string, unknown>,
): Promise<{ rows: Array<Record<string, unknown>>; rowCount: number; truncated: boolean }> {
  const parsed = Parameters.safeParse(args);
  if (!parsed.success) {
    throw new ExecuteReadOnlySqlInputError(
      'SQL_ARGUMENTOS_INVALIDOS',
      parsed.error.issues.map((i) => i.message).join('; '),
    );
  }

  const safeSql = validateReadOnlySql(parsed.data.sql);
  const endpoint = ctx.env.NEON_DATA_API_ENDPOINT;
  const jwt = ctx.env.NEON_DATA_API_JWT;

  if (!endpoint || !jwt) {
    throw new ExecuteReadOnlySqlInputError(
      'DATA_API_NAO_CONFIGURADA',
      'NEON_DATA_API_ENDPOINT/JWT ausentes — provisione via /api/data-api/provision',
    );
  }

  return runDataApiQuery({
    endpoint,
    jwt,
    sql: safeSql,
    params: parsed.data.params ?? [],
    limit: Math.min(Math.max(parsed.data.limit ?? 50, 1), 200),
  });
}

export const executeReadOnlySqlTool: CopilotTool = {
  name: 'execute_read_only_sql',
  description:
    'Executa um SELECT read-only no Neon Data API. Aceita apenas SELECT/WITH/VALUES/TABLE/EXPLAIN, sem `;`, sem comentários, sem palavras destrutivas. Limite 50 (max 200). Retorna {rows, rowCount, truncated}.',
  parameters: Parameters,
  execute: async (ctx, args) => executeReadOnlySql(ctx, args),
};