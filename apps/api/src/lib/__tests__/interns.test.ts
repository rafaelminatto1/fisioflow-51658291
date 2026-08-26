import { describe, it, expect, vi } from "vitest";
import { resolveInternId } from "../interns";

const ORG = "11111111-1111-1111-1111-111111111111";
const INTERN = "22222222-2222-2222-2222-222222222222";

const dbWith = (rows: any[]) => ({ execute: vi.fn().mockResolvedValue({ rows }) });

describe("resolveInternId", () => {
  it("vazio/null/undefined limpam a designação sem consultar o banco", async () => {
    const db = dbWith([]);
    for (const raw of [null, undefined, "", "   "]) {
      expect(await resolveInternId(db, ORG, raw)).toEqual({ value: null });
    }
    expect(db.execute).not.toHaveBeenCalled();
  });

  it("estagiário ativo da org é aceito", async () => {
    const db = dbWith([{ id: INTERN }]);
    expect(await resolveInternId(db, ORG, ` ${INTERN} `)).toEqual({ value: INTERN });
  });

  it("perfil de outra org / inativo / sem o papel é recusado", async () => {
    const result = await resolveInternId(dbWith([]), ORG, INTERN);
    expect(result).toHaveProperty("error");
  });

  it("funciona com Pool do pg (.query) além do Drizzle (.execute)", async () => {
    const pool = { query: vi.fn().mockResolvedValue({ rows: [{ id: INTERN }] }) };
    expect(await resolveInternId(pool, ORG, INTERN)).toEqual({ value: INTERN });
    expect(pool.query).toHaveBeenCalledWith(expect.stringContaining("estagiario"), [INTERN, ORG]);
  });

  it("uuid malformado não derruba a rota", async () => {
    const db = { execute: vi.fn().mockRejectedValue(new Error("invalid input syntax")) };
    const result = await resolveInternId(db, ORG, "nao-e-uuid");
    expect(result).toHaveProperty("error");
  });
});
