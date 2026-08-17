import { describe, it, expect, vi } from "vitest";
import { applyPaymentSideEffects } from "../appointmentHelpers";

/**
 * Fake do client Drizzle. Registra o que foi inserido/atualizado para que os
 * testes verifiquem efeito, não implementação. `selectResults` é consumido em
 * ordem: cada `.select()` devolve o próximo item da fila.
 */
function fakeDb(selectResults: any[][]) {
  const fila = [...selectResults];
  const inserts: { tabela: string; valores: any }[] = [];
  const updates: any[] = [];

  const db = {
    select: () => ({
      from: (tabela: any) => ({
        where: () => ({
          limit: async () => {
            void tabela;
            return fila.shift() ?? [];
          },
        }),
      }),
    }),
    insert: (tabela: any) => ({
      values: async (valores: any) => {
        inserts.push({ tabela: nomeTabela(tabela), valores });
      },
    }),
    update: (tabela: any) => ({
      set: (valores: any) => ({
        where: async () => {
          updates.push({ tabela: nomeTabela(tabela), valores });
        },
      }),
    }),
  };

  return { db, inserts, updates };
}

const nomeTabela = (t: any) =>
  Object.getOwnPropertySymbols(t)
    .map((s) => (t as any)[s])
    .find((v) => typeof v === "string") ?? "desconhecida";

const base = {
  organizationId: "org-1",
  appointmentId: "apt-1",
  patientId: "pac-1",
  packageId: null as string | null,
  paymentStatus: "paid",
  paymentAmount: 180,
  paymentMethod: "pix",
  installments: 1,
  status: "atendido",
  date: "2026-08-17",
  userId: "user-1",
};

describe("applyPaymentSideEffects", () => {
  it("lança receita para sessão avulsa paga", async () => {
    const { db, inserts } = fakeDb([[]]);
    await applyPaymentSideEffects(db, base);

    expect(inserts).toHaveLength(1);
    const lancamento = inserts[0].valores;
    expect(lancamento.type).toBe("receita");
    expect(lancamento.status).toBe("pago");
    expect(lancamento.amount).toBe("180");
    expect(lancamento.appointmentId).toBe("apt-1");
    expect(lancamento.paymentMethod).toBe("pix");
  });

  it("registra o parcelamento nas notas quando há crédito parcelado", async () => {
    const { db, inserts } = fakeDb([[]]);
    await applyPaymentSideEffects(db, {
      ...base,
      paymentMethod: "credito",
      installments: 3,
    });

    expect(inserts[0].valores.notes).toBe("Parcelado em 3x");
  });

  it("não lança nada quando a sessão não está paga", async () => {
    const { db, inserts, updates } = fakeDb([]);
    await applyPaymentSideEffects(db, { ...base, paymentStatus: "pending" });

    expect(inserts).toHaveLength(0);
    expect(updates).toHaveLength(0);
  });

  it("não lança nada para status que não cobra (faltou, cancelado)", async () => {
    for (const status of ["cancelado", "faltou", "nao_atendido_sem_cobranca"]) {
      const { db, inserts } = fakeDb([]);
      await applyPaymentSideEffects(db, { ...base, status });
      expect(inserts, `status ${status}`).toHaveLength(0);
    }
  });

  it("não duplica o lançamento se o agendamento já tem receita", async () => {
    const { db, inserts } = fakeDb([[{ id: "fin-1" }]]);
    await applyPaymentSideEffects(db, base);

    expect(inserts).toHaveLength(0);
  });

  it("debita a sessão do pacote e não gera receita nova", async () => {
    const { db, inserts, updates } = fakeDb([
      [], // package_usage: ainda não debitado
      [{ id: "pkg-1", remainingSessions: 5, usedSessions: 5, status: "active" }],
    ]);

    await applyPaymentSideEffects(db, {
      ...base,
      packageId: "pkg-1",
      paymentMethod: "package",
    });

    expect(updates).toHaveLength(1);
    expect(updates[0].valores.remainingSessions).toBe(4);
    expect(updates[0].valores.usedSessions).toBe(6);
    expect(updates[0].valores.status).toBe("active");

    // Só o registro de uso; nenhuma receita — ela foi na venda do pacote.
    expect(inserts).toHaveLength(1);
    expect(inserts[0].valores.appointmentId).toBe("apt-1");
    expect(inserts[0].valores.patientPackageId).toBe("pkg-1");
  });

  it("marca o pacote como usado ao consumir a última sessão", async () => {
    const { db, updates } = fakeDb([
      [],
      [{ id: "pkg-1", remainingSessions: 1, usedSessions: 9, status: "active" }],
    ]);

    await applyPaymentSideEffects(db, { ...base, packageId: "pkg-1", paymentMethod: "package" });

    expect(updates[0].valores.remainingSessions).toBe(0);
    expect(updates[0].valores.status).toBe("used");
  });

  it("não debita duas vezes o mesmo agendamento", async () => {
    const { db, inserts, updates } = fakeDb([[{ id: "uso-1" }]]);

    await applyPaymentSideEffects(db, { ...base, packageId: "pkg-1", paymentMethod: "package" });

    expect(updates).toHaveLength(0);
    expect(inserts).toHaveLength(0);
  });

  it("não deixa falha no financeiro derrubar o agendamento", async () => {
    const erro = vi.spyOn(console, "error").mockImplementation(() => {});
    const db = {
      select: () => ({
        from: () => ({ where: () => ({ limit: async () => [] }) }),
      }),
      insert: () => ({
        values: async () => {
          throw new Error("banco fora do ar");
        },
      }),
    };

    await expect(applyPaymentSideEffects(db, base)).resolves.toBeUndefined();
    expect(erro).toHaveBeenCalled();
    erro.mockRestore();
  });

  it("ignora valores não positivos", async () => {
    const { db, inserts } = fakeDb([[]]);
    await applyPaymentSideEffects(db, { ...base, paymentAmount: 0 });
    expect(inserts).toHaveLength(0);
  });
});
