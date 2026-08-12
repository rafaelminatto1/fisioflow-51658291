import { neon } from "@neondatabase/serverless";
import { drizzle as drizzleHttp } from "drizzle-orm/neon-http";
import { drizzle as drizzleNodePg } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { Client } from "pg";
import { type PgDatabase } from "drizzle-orm/pg-core";
import * as schema from "@fisioflow/db";
import type { Env } from "../types/env";
import { wrapQueryWithTimeout, DEFAULT_TIMEOUTS } from "./dbWrapper";
import { AsyncLocalStorage } from "node:async_hooks";

const rlsContext = new AsyncLocalStorage<string>();

export type DbRow = any;

export interface DbQueryResult<Row extends DbRow = DbRow> {
  rows: Row[];
  rowCount: number | null;
  fields: unknown[];
  command: string;
}

export type DbQuery = {
  <Row extends DbRow = DbRow>(text: string, params?: unknown[]): Promise<DbQueryResult<Row>>;
  <Row extends DbRow = DbRow>(
    strings: TemplateStringsArray,
    ...values: any[]
  ): Promise<DbQueryResult<Row>>;
};

/**
 * Interface unificada para o Pool, compatível com pg e neon-http (emulado)
 */
export interface DbPool {
  query: DbQuery;
  transaction: (queries: { text: string; values?: any[] }[]) => Promise<any[]>;
  end: () => Promise<void>;
}

export function runWithOrg<T>(organizationId: string, fn: () => Promise<T>): Promise<T> {
  return rlsContext.run(organizationId, fn);
}

export function getOrgContext(): string | undefined {
  return rlsContext.getStore();
}

export type DbMode = "read" | "write" | "replica";

/**
 * Seleção pura da connection string base (sem os params de timeout). Exportada
 * para teste. In deployed Workers, prefere Hyperdrive sobre NEON_URL para que um
 * secret direto obsoleto não fure o binding pooled gerenciado. No modo "replica"
 * usa NEON_REPLICA_URL quando presente; senão cai no primário.
 */
export function selectBaseUrl(env: Env, mode: DbMode): string | undefined {
  const hyperdriveUrl = env.HYPERDRIVE?.connectionString;
  const directUrl = env.NEON_URL || env.DATABASE_URL || process.env.DATABASE_URL;
  const shouldPreferHyperdrive = env.ENVIRONMENT !== "development" && Boolean(hyperdriveUrl);
  const primary = (shouldPreferHyperdrive ? hyperdriveUrl : directUrl) || hyperdriveUrl;
  if (mode === "replica" && env.NEON_REPLICA_URL) return env.NEON_REPLICA_URL;
  return primary;
}

function getUrl(env: Env, mode: DbMode = "write"): string {
  let url = selectBaseUrl(env, mode);

  if (!url) throw new Error("Database configuration error: URL missing");

  // Otimização para Neon + Cloudflare (Pooling & Cold Starts)
  // Aumentamos o timeout para 15s para evitar erros em Cold Starts do Neon
  if (url.includes("neon.tech") && !url.includes("connect_timeout")) {
    const separator = url.includes("?") ? "&" : "?";
    url += `${separator}connect_timeout=20&sslmode=require&pool_timeout=15`;
  }

  return url;
}

export function isTcpConnection(env: Env, mode: DbMode = "write"): boolean {
  const url = getUrl(env, mode);
  if (env.HYPERDRIVE?.connectionString && url === env.HYPERDRIVE.connectionString) return true;
  // URL postgres direta (ex.: read replica) — pg-over-TCP só funciona no Node
  // (dev/local). Nos Workers, usar o driver neon-http (@neondatabase/serverless);
  // sem esta guarda, o modo "replica" tentaria abrir TCP cru pro Neon (sem
  // Hyperdrive) e falharia no runtime dos Workers.
  if (
    env.ENVIRONMENT === "development" &&
    (url.startsWith("postgres://") || url.startsWith("postgresql://"))
  ) {
    return true;
  }
  return false;
}

class HyperdrivePoolEmulator {
  constructor(private url: string) {}

  async query(...args: any[]) {
    const client = await this.connect();
    try {
      return await (client as any).query(...args);
    } finally {
      (client as any).release();
    }
  }

  async connect() {
    const client = new Client({ connectionString: this.url });
    await client.connect();
    (client as any).release = (err?: Error) => {
      client.end().catch(() => {});
    };
    return client;
  }

  async end() {}
}

const connectionPools = new Map<string, any>();

/**
 * Roda `fn` numa transacao explicita com o org da requisicao setado em escopo
 * de transacao.
 *
 * O BEGIN nao e cerimonia — e a diferenca entre a policy funcionar e a tela
 * ficar em branco. `set_config(..., true)` FORA de um bloco de transacao vale
 * so ate o fim do statement corrente, que e o proprio set_config; a query
 * seguinte ja roda com o GUC vazio e, sob RLS, devolve zero linhas. Medido
 * contra o endpoint direto do Neon com uma role sem BYPASSRLS: sem BEGIN,
 * `patients` devolve 0; com BEGIN, 1022.
 *
 * O endpoint `-pooler` MASCARA esse defeito (la o valor sobrevive ao
 * statement), entao teste de RLS feito contra o pooler nao serve como prova.
 *
 * Escopo de transacao tambem e o unico que sobrevive ao Hyperdrive, que opera
 * em transaction mode e da RESET na conexao ao devolve-la ao pool: um SET
 * solto so vale "for the duration of a transaction or a query".
 *
 * Sem organizacao no contexto, o GUC e setado como string vazia em vez de nao
 * ser setado. Assim uma conexao reaproveitada nunca e lida com o org de quem a
 * usou antes: a falha cai sempre para o lado de nao ver nada, nunca para o de
 * ver o do outro.
 */
async function comOrgNaTransacao<T>(
  pool: any,
  orgId: string | undefined,
  fn: (client: any) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      `SELECT set_config('app.org_id', $1, true),
              set_config('app.organization_id', $1, true),
              set_config('app.current_organization_id', $1, true)`,
      [orgId ?? ""],
    );
    const resultado = await fn(client);
    await client.query("COMMIT");
    return resultado;
  } catch (erro) {
    await client.query("ROLLBACK").catch(() => {});
    throw erro;
  } finally {
    client.release();
  }
}

function getPool(env: Env, mode: DbMode = "write"): any {
  const url = getUrl(env, mode);
  if (!connectionPools.has(url)) {
    // Para Cloudflare Hyperdrive, NÃO devemos usar pg.Pool porque ele gerencia o ciclo
    // de vida de sockets TCP de forma assíncrona, o que falha em isolates que são suspensos.
    // Hyperdrive já é o connection pooler; a recomendação oficial é instanciar um novo Client por request.
    const pool = new HyperdrivePoolEmulator(url);
    connectionPools.set(url, pool);
  }
  return connectionPools.get(url)!;
}

class RlsPoolWrapper {
  constructor(private pool: Pool) {}
  
  async query(...args: any[]) {
    return comOrgNaTransacao(this.pool, getOrgContext(), (client) =>
      (client.query as any)(...args),
    );
  }

  /**
   * Usado pelo Drizzle em `db.transaction(...)`: ele pega um client, manda o
   * BEGIN por conta propria e so entao roda as queries.
   *
   * Setar o org aqui, no checkout, nao funcionaria — seria antes do BEGIN do
   * Drizzle e valeria por um statement so. Por isso o client e embrulhado para
   * emendar o `set_config` logo APOS o BEGIN, ja dentro da transacao dele.
   */
  async connect() {
    const client: any = await this.pool.connect();
    const queryOriginal = client.query.bind(client);

    client.query = async (...args: any[]) => {
      const resultado = await queryOriginal(...args);
      const texto = typeof args[0] === "string" ? args[0] : args[0]?.text;
      if (typeof texto === "string" && /^\s*BEGIN\b/i.test(texto)) {
        await queryOriginal(
          `SELECT set_config('app.org_id', $1, true),
                  set_config('app.organization_id', $1, true),
                  set_config('app.current_organization_id', $1, true)`,
          [getOrgContext() ?? ""],
        );
      }
      return resultado;
    };

    return client;
  }
}

function normalizeQueryArgs(
  textOrStrings: string | TemplateStringsArray,
  paramsOrValues: any[],
): { text: string; params: any[] } {
  if (typeof textOrStrings === "string") {
    return { text: textOrStrings, params: paramsOrValues[0] ?? [] };
  }

  let text = textOrStrings[0];
  const params: any[] = [];
  for (let i = 0; i < paramsOrValues.length; i++) {
    text += `$${i + 1}${textOrStrings[i + 1]}`;
    params.push(paramsOrValues[i]);
  }
  return { text, params };
}

export async function queryWithCache<T>(
  env: Env,
  cacheKey: string,
  ttlSeconds: number,
  neonQuery: () => Promise<T>,
): Promise<T> {
  const d1 = env.EDGE_CACHE || env.DB;
  if (!d1) return await neonQuery();

  try {
    const cached = await d1
      .prepare("SELECT value, expires_at FROM query_cache WHERE id = ?")
      .bind(cacheKey)
      .first<{ value: string; expires_at: number }>();

    if (cached && cached.expires_at > Date.now()) {
      return JSON.parse(cached.value) as T;
    }

    const result = await neonQuery();

    await d1
      .prepare("INSERT OR REPLACE INTO query_cache (id, value, expires_at) VALUES (?, ?, ?)")
      .bind(cacheKey, JSON.stringify(result), Date.now() + ttlSeconds * 1000)
      .run();

    return result;
  } catch (error) {
    console.error(`[D1 Cache Error]: ${cacheKey}`, error);
    return await neonQuery();
  }
}

export type FisioDb = PgDatabase<any, typeof schema>;

/**
 * Cria uma instância do Drizzle configurada para o ambiente atual.
 */
export function createDb(env: Env, _mode: DbMode = "write"): FisioDb {
  if (isTcpConnection(env, _mode)) {
    const pool = getPool(env, _mode);
    const wrapper = new RlsPoolWrapper(pool);
    return drizzleNodePg(wrapper as any, { schema }) as any;
  }

  const url = getUrl(env, _mode);
  const baseSql = neon(url, { fullResults: true });

  const client = {
    query: async (
      queryText: string,
      queryParams: any[] = [],
      queryOpts?: Record<string, unknown>,
    ) => {
      let orgId = getOrgContext();

      try {
        const results = await baseSql.transaction([
          baseSql.query(`SELECT set_config('app.org_id', $1, true)`, [orgId ?? ""]),
          baseSql.query(queryText, queryParams, queryOpts as any),
        ]);

        const result = results[1] as any;

        // Drizzle neon-http espera o formato fullResults, não apenas o array de rows.
        if (result?.rows && Array.isArray(result.rows)) {
          for (const row of result.rows) {
            if (!row || Array.isArray(row) || typeof row !== "object") continue;
            for (const key in row) {
              if (row[key] instanceof Date) {
                row[key] = row[key].toISOString();
              }
            }
          }
        }

        return result;
      } catch (dbErr: any) {
        const errorMsg = `Database Error: ${dbErr.message}${dbErr.detail ? ` (${dbErr.detail})` : ""}`;
        console.error(`[DB/Neon] Query Error: ${errorMsg}`, {
          queryText: queryText?.substring(0, 300),
          queryParams: JSON.stringify(queryParams)?.substring(0, 300),
          orgId,
          errorCode: dbErr.code,
        });

        const enhancedError = new Error(errorMsg);
        (enhancedError as any).code = dbErr.code;
        (enhancedError as any).detail = dbErr.detail;
        (enhancedError as any).hint = dbErr.hint;
        (enhancedError as any).query = queryText;
        (enhancedError as any).params = queryParams;
        throw enhancedError;
      }
    },
  } as const;

  return drizzleHttp(client as any, { schema });
}

export async function withRls<T>(
  env: Env,
  organizationId: string,
  fn: (sql: any) => Promise<T>,
  mode: DbMode = "write",
): Promise<T> {
  const url = getUrl(env, mode);

  if (isTcpConnection(env, mode)) {
    const pool = getPool(env, mode);
    return comOrgNaTransacao(pool, organizationId, (client) => fn(client));
  }

  // Nao adianta setar o org numa transacao propria e chamar `fn` depois: aquela
  // transacao fecha e leva o GUC junto, e `fn` roda sem organizacao nenhuma —
  // sob RLS, sem ver nada. Cada query de `fn` precisa carregar o set_config na
  // sua propria transacao, que e o que este proxy faz.
  const sql = neon(url);
  const comOrg = async (text: string, params?: unknown[]) => {
    const resultados = await (sql as any).transaction([
      (sql as any).query(`SELECT set_config('app.org_id', $1, true)`, [organizationId]),
      (sql as any).query(text, params),
    ]);
    return resultados[1];
  };

  const proxy = (textOrStrings: any, ...values: any[]) => {
    if (typeof textOrStrings === "string") return comOrg(textOrStrings, values[0] ?? []);
    const { text, params } = normalizeQueryArgs(textOrStrings, values);
    return comOrg(text, params);
  };
  (proxy as any).query = comOrg;
  (proxy as any).transaction = (queries: any[]) =>
    (sql as any)
      .transaction([
        (sql as any).query(`SELECT set_config('app.org_id', $1, true)`, [organizationId]),
        ...queries,
      ])
      .then((r: any[]) => r.slice(1));

  return await fn(proxy);
}

export function createPool(
  env: Env,
  defaultTimeout: number = DEFAULT_TIMEOUTS.query,
  mode: DbMode = "read",
): DbPool {
  const url = getUrl(env, mode);
  const orgId = getOrgContext();

  if (isTcpConnection(env, mode)) {
    const pool = getPool(env, mode);
    
    const queryProxy = async <Row extends DbRow = any>(
      textOrStrings: string | TemplateStringsArray,
      ...paramsOrValues: any[]
    ): Promise<DbQueryResult<Row>> => {
      const { text, params } = normalizeQueryArgs(textOrStrings, paramsOrValues);
      const effectiveOrgId = getOrgContext() || orgId;

      const res = await comOrgNaTransacao<any>(pool, effectiveOrgId, (client) =>
        client.query(text, params),
      );
      return {
        rows: res.rows as any[],
        rowCount: res.rowCount,
        fields: res.fields as any[],
        command: res.command,
      } as DbQueryResult<Row>;
    };

    const wrappedQuery = wrapQueryWithTimeout(queryProxy as any, defaultTimeout);

    return {
      query: wrappedQuery,
      transaction: async (queries: { text: string; values?: any[] }[]) => {
        const effectiveOrgId = getOrgContext() || orgId;
        return comOrgNaTransacao(pool, effectiveOrgId, async (client) => {
          const results = [];
          for (const q of queries) {
            results.push(await client.query(q.text, q.values));
          }
          return results;
        });
      },
      end: async () => {},
    };
  }

  // Fallback HTTP (Neon)
  const sql = neon(url, { fullResults: true });
  const queryProxy = async <Row extends DbRow = DbRow>(
    text: string,
    params?: unknown[],
  ): Promise<DbQueryResult<Row>> => {
    const effectiveOrgId = getOrgContext() ?? orgId;
    if (effectiveOrgId) {
      const results = await (sql as any).transaction([
        (sql as any).query(`SELECT set_config('app.org_id', $1, true)`, [effectiveOrgId]),
        (sql as any).query(text, params),
      ]);
      return results[1] as DbQueryResult<Row>;
    }
    const res = await sql.query(text, params);
    return {
      rows: res.rows as any[],
      rowCount: res.rowCount ?? null,
      fields: res.fields as any[],
      command: res.command ?? "SELECT",
    } as DbQueryResult<Row>;
  };

  const wrappedQuery = wrapQueryWithTimeout(queryProxy, defaultTimeout);

  return {
    query: wrappedQuery,
    transaction: async (queries: { text: string; values?: any[] }[]) => {
      const effectiveOrgId = getOrgContext() ?? orgId;
      const neonQueries = queries.map((q) => (sql as any).query(q.text, q.values));
      const allQueries = effectiveOrgId
        ? [
            (sql as any).query(`SELECT set_config('app.org_id', $1, true)`, [effectiveOrgId]),
            ...neonQueries,
          ]
        : neonQueries;
      const results = await (sql as any).transaction(allQueries);
      return effectiveOrgId ? results.slice(1) : results;
    },
    end: async () => {},
  } as DbPool;
}

export function getRawSql(env: Env, mode: DbMode = "read"): DbQuery {
  const url = getUrl(env, mode);
  const orgId = getOrgContext();

  if (isTcpConnection(env, mode)) {
    const pool = getPool(env, mode);
    const processQuery = async <Row extends DbRow = DbRow>(
      textOrStrings: string | TemplateStringsArray,
      ...paramsOrValues: any[]
    ): Promise<DbQueryResult<Row>> => {
      const { text, params } = normalizeQueryArgs(textOrStrings, paramsOrValues);
      const effectiveOrgId = getOrgContext() ?? orgId;

      const res = await comOrgNaTransacao<any>(pool, effectiveOrgId, (client) =>
        client.query(text, params),
      );
      return {
        rows: res.rows as any[],
        rowCount: res.rowCount,
        fields: res.fields as any[],
        command: res.command,
      } as DbQueryResult<Row>;
    };

    return processQuery as DbQuery;
  }

  const processQuery = async <Row extends DbRow = DbRow>(
    textOrStrings: string | TemplateStringsArray,
    ...paramsOrValues: any[]
  ): Promise<DbQueryResult<Row>> => {
    let text = "";
    let params: any[] = [];

    if (typeof textOrStrings === "string") {
      text = textOrStrings;
      params = paramsOrValues[0] ?? [];
    } else {
      text = textOrStrings[0];
      for (let i = 0; i < paramsOrValues.length; i++) {
        text += `$${i + 1}${textOrStrings[i + 1]}`;
        params.push(paramsOrValues[i]);
      }
    }

    const sql = neon(url, { fullResults: true });

    if (orgId) {
      const results = await (sql as any).transaction([
        (sql as any).query(`SELECT set_config('app.org_id', $1, true)`, [orgId]),
        (sql as any).query(text, params),
      ]);
      return results[1] as DbQueryResult<Row>;
    }

    const res = await sql.query(text, params);
    return {
      rows: res.rows as any[],
      rowCount: res.rowCount ?? null,
      fields: res.fields as any[],
      command: res.command ?? "SELECT",
    } as DbQueryResult<Row>;
  };

  return processQuery as DbQuery;
}

export async function createPoolForOrg(env: Env, organizationId: string, defaultTimeout?: number) {
  return await runWithOrg(organizationId, async () => createPool(env, defaultTimeout, "write"));
}

/**
 * Pool para queries de ANALYTICS/RELATÓRIO (agregações read-only que toleram
 * staleness). Roteia p/ a read replica do Neon (scale-to-zero) quando
 * NEON_REPLICA_URL está setada; senão usa o primário. NUNCA usar p/
 * read-after-write (a réplica é eventual-consistente).
 */
export function createReplicaPool(env: Env, defaultTimeout?: number): DbPool {
  return createPool(env, defaultTimeout, "replica");
}

export async function getDbForOrg(organizationId: string, env: Env) {
  return await runWithOrg(organizationId, async () => createDb(env, "write"));
}

