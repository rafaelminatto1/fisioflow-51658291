import { describe, it, expect, vi } from "vitest";
import { resolveTherapistId } from "../therapists";

/** Fake no formato `Pool` do pg (`.query`), sem `.execute`. */
const poolQueRetorna = (rows: any[]) => ({ query: vi.fn().mockResolvedValue({ rows }) });

/** Fake no formato Drizzle (`.execute`). */
const drizzleQueRetorna = (rows: any[]) => ({ execute: vi.fn().mockResolvedValue({ rows }) });

const ORG = "11111111-1111-1111-1111-111111111111";
const FISIO = "22222222-2222-2222-2222-222222222222";

describe("resolveTherapistId", () => {
  it("devolve null para vazio — quem chama decide o fallback", async () => {
    const db = poolQueRetorna([]);
    expect(await resolveTherapistId(db, ORG, "")).toEqual({ value: null });
    expect(await resolveTherapistId(db, ORG, null)).toEqual({ value: null });
    expect(await resolveTherapistId(db, ORG, undefined)).toEqual({ value: null });
    expect(db.query).not.toHaveBeenCalled();
  });

  it("aceita fisioterapeuta ativo da própria org", async () => {
    const db = poolQueRetorna([{ id: FISIO }]);
    expect(await resolveTherapistId(db, ORG, FISIO)).toEqual({ value: FISIO });
  });

  it("recusa id que não é fisioterapeuta ativo desta clínica", async () => {
    const db = poolQueRetorna([]);
    const r = await resolveTherapistId(db, ORG, FISIO);
    expect("error" in r).toBe(true);
  });

  it("recusa UUID malformado sem estourar", async () => {
    const db = { query: vi.fn().mockRejectedValue(new Error("invalid input syntax 22P02")) };
    const r = await resolveTherapistId(db, ORG, "não-é-uuid");
    expect("error" in r).toBe(true);
  });

  it("funciona também com cliente Drizzle", async () => {
    const db = drizzleQueRetorna([{ id: FISIO }]);
    expect(await resolveTherapistId(db, ORG, FISIO)).toEqual({ value: FISIO });
    expect(db.execute).toHaveBeenCalled();
  });

  it("filtra pela organização recebida — não vaza perfil de outra clínica", async () => {
    const db = poolQueRetorna([{ id: FISIO }]);
    await resolveTherapistId(db, ORG, FISIO);
    expect(db.query.mock.calls[0][1]).toEqual([FISIO, ORG]);
  });
});
