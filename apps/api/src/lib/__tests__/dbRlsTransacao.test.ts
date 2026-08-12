import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * O que estes testes protegem
 *
 * `set_config('app.org_id', $1, true)` e escopo de TRANSACAO. Fora de um bloco
 * de transacao ele vale so ate o fim do proprio statement `set_config` — a
 * query seguinte ja roda com o GUC vazio. Enquanto o Worker conectar com uma
 * role que tem BYPASSRLS isso nao aparece, porque nenhuma policy e avaliada.
 * No dia do cutover, apareceria como agenda, prontuario e financeiro em branco.
 *
 * O bug e invisivel para `scripts/rls-probe.mjs`, que mede no nivel do SQL, e
 * tambem para qualquer teste feito contra o endpoint `-pooler` do Neon, que
 * mascara o descarte do GUC (medido: no endpoint direto, sem BEGIN, `patients`
 * devolve 0; com BEGIN, 1022; no `-pooler`, 1022 nos dois casos).
 *
 * Por isso a asercao aqui e sobre a SEQUENCIA dos statements: o set_config e a
 * query precisam cair dentro do mesmo BEGIN/COMMIT.
 */

type Statement = { text: string; params?: unknown[] };

const statements: Statement[] = [];
let falharEm: string | null = null;

vi.mock("pg", () => {
  class ClientFalso {
    async connect() {}
    async end() {}
    async query(text: string, params?: unknown[]) {
      statements.push({ text, params });
      if (falharEm && text.includes(falharEm)) throw new Error("boom");
      return { rows: [], rowCount: 0, fields: [], command: "SELECT" };
    }
  }
  return {
    Client: ClientFalso,
    Pool: ClientFalso,
    default: { Client: ClientFalso },
  };
});

const { createDb, createPool, getRawSql, runWithOrg, withRls } = await import("../db");

const env = {
  ENVIRONMENT: "development",
  DATABASE_URL: "postgresql://u:p@localhost:5432/db",
} as any;

/** Indices dos statements, para falar de ordem sem depender de espacos. */
function posicoes() {
  const acha = (agulha: string) =>
    statements.findIndex((s) => s.text.replace(/\s+/g, " ").includes(agulha));
  return {
    begin: acha("BEGIN"),
    setConfig: acha("set_config('app.org_id'"),
    commit: acha("COMMIT"),
    consulta: acha("FROM patients"),
  };
}

const setConfigDoOrg = () =>
  statements.find((s) => s.text.includes("set_config('app.org_id'"));

beforeEach(() => {
  statements.length = 0;
  falharEm = null;
});

describe("db: org sempre no mesmo escopo transacional da query", () => {
  it("createPool.query poe BEGIN, set_config, query e COMMIT nessa ordem", async () => {
    const db = createPool(env);

    await runWithOrg("org-a", () => db.query("SELECT 1 FROM patients", []));

    const p = posicoes();
    expect(p.begin).toBeGreaterThanOrEqual(0);
    expect(p.setConfig).toBeGreaterThan(p.begin);
    expect(p.consulta).toBeGreaterThan(p.setConfig);
    expect(p.commit).toBeGreaterThan(p.consulta);
  });

  it("usa escopo de transacao (is_local=true), nao de sessao", async () => {
    const db = createPool(env);

    await runWithOrg("org-a", () => db.query("SELECT 1 FROM patients", []));

    const set = setConfigDoOrg();
    expect(set?.text).toContain("true");
    // `false` seria escopo de sessao: sobrevive ao COMMIT e depende do RESET do
    // Hyperdrive para nao vazar pela conexao reaproveitada.
    expect(set?.text).not.toMatch(
      /set_config\('app\.org_id',\s*\$1,\s*false\)/,
    );
    expect(set?.params?.[0]).toBe("org-a");
  });

  it("sem organizacao no contexto, seta o GUC vazio em vez de nao setar", async () => {
    const db = createPool(env);

    await db.query("SELECT 1 FROM patients", []);

    const set = setConfigDoOrg();
    expect(
      set,
      "query sem org tem de limpar o GUC, nao herdar o de quem usou a conexao antes",
    ).toBeDefined();
    expect(set?.params?.[0]).toBe("");
  });

  it("faz ROLLBACK quando a query falha", async () => {
    const db = createPool(env);
    falharEm = "FROM patients";

    await expect(
      runWithOrg("org-a", () => db.query("SELECT 1 FROM patients", [])),
    ).rejects.toThrow("boom");

    expect(statements.some((s) => s.text.includes("ROLLBACK"))).toBe(true);
    expect(statements.some((s) => s.text.includes("COMMIT"))).toBe(false);
  });

  it("createPool.transaction agrupa todas as queries sob um unico set_config", async () => {
    const db = createPool(env);

    await runWithOrg("org-a", () =>
      db.transaction([
        { text: "SELECT 1 FROM patients" },
        { text: "SELECT 2 FROM patients" },
      ]),
    );

    expect(
      statements.filter((s) => s.text.includes("set_config('app.org_id'")),
    ).toHaveLength(1);
    const p = posicoes();
    expect(p.setConfig).toBeGreaterThan(p.begin);
    expect(p.commit).toBeGreaterThan(p.setConfig);
  });

  it("getRawSql segue a mesma regra do createPool", async () => {
    const sql = getRawSql(env);

    await runWithOrg("org-a", () => sql("SELECT 1 FROM patients", []));

    const p = posicoes();
    expect(p.begin).toBeGreaterThanOrEqual(0);
    expect(p.setConfig).toBeGreaterThan(p.begin);
    expect(p.consulta).toBeGreaterThan(p.setConfig);
  });

  it("createDb: transacao do Drizzle recebe o org logo apos o proprio BEGIN", async () => {
    // O Drizzle pega um client e manda o BEGIN sozinho. Setar o org no checkout
    // seria antes desse BEGIN e valeria por um statement so.
    const db: any = createDb(env);
    const client = await db.$client.connect();

    await runWithOrg("org-a", async () => {
      await client.query("BEGIN");
      await client.query("SELECT 1 FROM patients", []);
      await client.query("COMMIT");
    });

    const p = posicoes();
    expect(p.setConfig).toBeGreaterThan(p.begin);
    expect(p.consulta).toBeGreaterThan(p.setConfig);
    expect(p.commit).toBeGreaterThan(p.consulta);
  });

  it("withRls entrega ao callback um client ja dentro da transacao", async () => {
    await withRls(env, "org-a", async (client: any) => {
      await client.query("SELECT 1 FROM patients", []);
    });

    const p = posicoes();
    expect(p.setConfig).toBeGreaterThan(p.begin);
    expect(p.consulta).toBeGreaterThan(p.setConfig);
    expect(p.commit).toBeGreaterThan(p.consulta);
  });
});
