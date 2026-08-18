import { describe, it, expect, vi } from "vitest";
import { applyPaymentSideEffects } from "../appointmentHelpers";

/**
 * Fake do client Drizzle. Registra insert/update/delete para que os testes
 * verifiquem efeito, nao implementacao. `selectResults` e consumido em ordem:
 * cada `.select()` devolve o proximo item da fila.
 */
function fakeDb(selectResults: any[][]) {
  const fila = [...selectResults];
  const inserts: { tabela: string; valores: any }[] = [];
  const updates: { tabela: string; valores: any }[] = [];
  const deletes: { tabela: string }[] = [];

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
    delete: (tabela: any) => ({
      where: async () => {
        deletes.push({ tabela: nomeTabela(tabela) });
      },
    }),
  };

  return { db, inserts, updates, deletes };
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

const semPacote = { comUso: [] as any[], comLancamento: [] as any[] };

/** Fila de selects na ordem em que o helper consulta: package_usage, depois financial_accounts. */
const filaPadrao = (o: Partial<typeof semPacote> = {}) => [
  o.comUso ?? [],
  o.comLancamento ?? [],
];

describe("applyPaymentSideEffects", () => {
  describe("receita da sessao avulsa", () => {
    it("lanca receita quando a sessao e marcada como paga", async () => {
      const { db, inserts } = fakeDb(filaPadrao());
      await applyPaymentSideEffects(db, base);

      expect(inserts).toHaveLength(1);
      const lancamento = inserts[0].valores;
      expect(lancamento.type).toBe("receita");
      expect(lancamento.status).toBe("pago");
      expect(lancamento.amount).toBe("180");
      expect(lancamento.appointmentId).toBe("apt-1");
      expect(lancamento.paymentMethod).toBe("pix");
    });

    it("registra o parcelamento nas notas do credito", async () => {
      const { db, inserts } = fakeDb(filaPadrao());
      await applyPaymentSideEffects(db, { ...base, paymentMethod: "credito", installments: 3 });
      expect(inserts[0].valores.notes).toBe("Parcelado em 3x");
    });

    it("lanca a receita no caixa de hoje, e a competencia na data do atendimento", async () => {
      const { db, inserts } = fakeDb(filaPadrao());
      // Atendimento de 2023 cobrado hoje: o dinheiro entra hoje.
      await applyPaymentSideEffects(db, { ...base, date: "2023-04-10" });

      const lancamento = inserts[0].valores;
      expect(lancamento.dueDate).toBe("2023-04-10");
      expect(lancamento.paidAt).toBe(new Date().toISOString().slice(0, 10));
    });

    it("atualiza o lancamento existente quando o valor e corrigido", async () => {
      const { db, inserts, updates } = fakeDb(filaPadrao({ comLancamento: [{ id: "fin-1" }] }));
      await applyPaymentSideEffects(db, { ...base, paymentAmount: 200 });

      expect(inserts).toHaveLength(0);
      expect(updates).toHaveLength(1);
      expect(updates[0].valores.amount).toBe("200");
    });

    it("remove o lancamento quando a sessao deixa de ser paga", async () => {
      const { db, deletes } = fakeDb(filaPadrao({ comLancamento: [{ id: "fin-1" }] }));
      await applyPaymentSideEffects(db, { ...base, paymentStatus: "pending" });

      expect(deletes).toHaveLength(1);
      expect(deletes[0].tabela).toContain("financial_accounts");
    });

    it("remove o lancamento quando o atendimento vira falta ou cancelamento", async () => {
      for (const status of ["cancelado", "faltou", "nao_atendido_sem_cobranca"]) {
        const { db, deletes, inserts } = fakeDb(filaPadrao({ comLancamento: [{ id: "fin-1" }] }));
        await applyPaymentSideEffects(db, { ...base, status });

        expect(deletes, `status ${status}`).toHaveLength(1);
        expect(inserts, `status ${status}`).toHaveLength(0);
      }
    });

    it("nao lanca nada quando nao ha valor", async () => {
      const { db, inserts } = fakeDb(filaPadrao());
      await applyPaymentSideEffects(db, { ...base, paymentAmount: 0 });
      expect(inserts).toHaveLength(0);
    });
  });

  describe("debito no pacote", () => {
    const comPacote = { ...base, packageId: "pkg-1", paymentMethod: "package" };

    it("debita a sessao e nao gera receita nova", async () => {
      const { db, inserts, updates } = fakeDb([
        [], // package_usage: ainda nao debitado
        [{ id: "pkg-1", remainingSessions: 5, usedSessions: 5, status: "active" }],
        [], // financial_accounts
      ]);

      await applyPaymentSideEffects(db, comPacote);

      expect(updates).toHaveLength(1);
      expect(updates[0].valores.remainingSessions).toBe(4);
      expect(updates[0].valores.usedSessions).toBe(6);

      // Só o registro de uso; a receita foi reconhecida na venda do pacote.
      expect(inserts).toHaveLength(1);
      expect(inserts[0].valores.patientPackageId).toBe("pkg-1");
    });

    it("marca o pacote como usado ao consumir a ultima sessao", async () => {
      const { db, updates } = fakeDb([
        [],
        [{ id: "pkg-1", remainingSessions: 1, usedSessions: 9, status: "active" }],
        [],
      ]);
      await applyPaymentSideEffects(db, comPacote);

      expect(updates[0].valores.remainingSessions).toBe(0);
      expect(updates[0].valores.status).toBe("used");
    });

    it("nao debita duas vezes o mesmo atendimento", async () => {
      const { db, inserts, updates } = fakeDb([
        [{ id: "uso-1", patientPackageId: "pkg-1" }],
        [],
      ]);
      await applyPaymentSideEffects(db, comPacote);

      expect(updates).toHaveLength(0);
      expect(inserts).toHaveLength(0);
    });

    it("devolve a sessao quando o atendimento deixa de ser pago por pacote", async () => {
      const { db, updates, deletes } = fakeDb([
        [{ id: "uso-1", patientPackageId: "pkg-1" }],
        [{ id: "pkg-1", remainingSessions: 3, usedSessions: 7, status: "active" }],
        [],
      ]);

      await applyPaymentSideEffects(db, { ...comPacote, paymentStatus: "pending" });

      expect(updates[0].valores.remainingSessions).toBe(4);
      expect(updates[0].valores.usedSessions).toBe(6);
      expect(deletes.some((d) => d.tabela.includes("package_usage"))).toBe(true);
    });

    it("reabre o pacote esgotado ao devolver a sessao", async () => {
      const { db, updates } = fakeDb([
        [{ id: "uso-1", patientPackageId: "pkg-1" }],
        [{ id: "pkg-1", remainingSessions: 0, usedSessions: 10, status: "used" }],
        [],
      ]);

      await applyPaymentSideEffects(db, { ...comPacote, status: "cancelado" });

      expect(updates[0].valores.remainingSessions).toBe(1);
      expect(updates[0].valores.status).toBe("active");
    });

    it("troca o debito de pacote quando o pacote escolhido muda", async () => {
      const { db, inserts, updates, deletes } = fakeDb([
        [{ id: "uso-1", patientPackageId: "pkg-antigo" }],
        [{ id: "pkg-antigo", remainingSessions: 2, usedSessions: 8, status: "active" }],
        [{ id: "pkg-1", remainingSessions: 6, usedSessions: 4, status: "active" }],
        [],
      ]);

      await applyPaymentSideEffects(db, comPacote);

      // Devolve no antigo, debita no novo.
      expect(updates[0].valores.remainingSessions).toBe(3);
      expect(updates[1].valores.remainingSessions).toBe(5);
      expect(deletes.some((d) => d.tabela.includes("package_usage"))).toBe(true);
      expect(inserts.some((i) => i.valores.patientPackageId === "pkg-1")).toBe(true);
    });

    it("nao debita pacote sem saldo", async () => {
      const { db, inserts } = fakeDb([
        [],
        [{ id: "pkg-1", remainingSessions: 0, usedSessions: 10, status: "used" }],
        [],
      ]);
      await applyPaymentSideEffects(db, comPacote);
      expect(inserts).toHaveLength(0);
    });
  });

  it("nao deixa falha no financeiro derrubar o agendamento", async () => {
    const erro = vi.spyOn(console, "error").mockImplementation(() => {});
    const db = {
      select: () => ({ from: () => ({ where: () => ({ limit: async () => [] }) }) }),
      insert: () => ({
        values: async () => {
          throw new Error("banco fora do ar");
        },
      }),
      update: () => ({ set: () => ({ where: async () => {} }) }),
      delete: () => ({ where: async () => {} }),
    };

    await expect(applyPaymentSideEffects(db, base)).resolves.toBeUndefined();
    expect(erro).toHaveBeenCalled();
    erro.mockRestore();
  });
});
