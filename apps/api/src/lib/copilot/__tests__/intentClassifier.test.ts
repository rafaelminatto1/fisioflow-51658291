import { describe, it, expect, vi, beforeEach } from "vitest";

const mockSql = vi.fn();
vi.mock("../../db", () => ({
  getRawSql: () => mockSql,
}));

import { tryDirectIntentBypass } from "../intentClassifier";

const env = {} as any;
const user = { uid: "u1", organizationId: "11111111-1111-4111-8111-111111111111" } as any;

describe("intentClassifier", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("bypasses LLM for daily agenda query", async () => {
    mockSql.mockResolvedValueOnce({
      rows: [
        {
          id: "a1",
          start_time: "08:00",
          end_time: "08:45",
          status: "agendado",
          notes: "Avaliação inicial",
          patient_name: "Carlos Silva",
        },
      ],
    });

    const res = await tryDirectIntentBypass(env, user, "quantas consultas hoje");
    expect(res).not.toBeNull();
    expect(res?.answer).toContain("Carlos Silva");
    expect(res?.answer).toContain("08:00");
    expect(mockSql).toHaveBeenCalled();
  });

  it("bypasses LLM for patient search query", async () => {
    mockSql.mockResolvedValueOnce({
      rows: [
        {
          id: "p1",
          full_name: "Mariana Souza",
          phone: "11999998888",
          main_condition: "LCA",
          status: "ativo",
        },
      ],
    });

    const res = await tryDirectIntentBypass(env, user, "buscar paciente Mariana");
    expect(res).not.toBeNull();
    expect(res?.answer).toContain("Mariana Souza");
    expect(mockSql).toHaveBeenCalled();
  });

  it("returns null for complex clinical reasoning queries", async () => {
    const res = await tryDirectIntentBypass(env, user, "Qual o melhor protocolo de exercícios para tendinopatia patelar?");
    expect(res).toBeNull();
    expect(mockSql).not.toHaveBeenCalled();
  });
});
