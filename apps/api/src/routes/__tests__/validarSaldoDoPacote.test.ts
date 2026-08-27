import { describe, it, expect, vi } from "vitest";
import { validarSaldoDoPacote } from "../appointmentHelpers";

/**
 * Fake mínimo do Drizzle: `.select().from(X).where().limit()` devolve o que o
 * teste programou para aquela tabela, na ordem das chamadas.
 */
function fakeDb(respostas: any[][]) {
  let indice = 0;
  const chain: any = {
    select: () => chain,
    from: () => chain,
    where: () => chain,
    limit: async () => respostas[indice++] ?? [],
  };
  return chain;
}

const base = {
  organizationId: "org-1",
  packageId: "pkg-1",
  paymentStatus: "paid",
  status: "agendado",
};

describe("validarSaldoDoPacote", () => {
  it("passa direto quando não é cobrança por pacote", async () => {
    const db = fakeDb([]);
    expect(await validarSaldoDoPacote(db, { ...base, packageId: null })).toBeNull();
  });

  it("passa direto quando a sessão não está paga", async () => {
    const db = fakeDb([]);
    expect(await validarSaldoDoPacote(db, { ...base, paymentStatus: "pending" })).toBeNull();
  });

  it("passa direto em status que não cobra — faltou não debita pacote", async () => {
    const db = fakeDb([]);
    expect(await validarSaldoDoPacote(db, { ...base, status: "faltou" })).toBeNull();
    expect(await validarSaldoDoPacote(db, { ...base, status: "cancelado" })).toBeNull();
  });

  it("recusa pacote que não existe na clínica", async () => {
    const db = fakeDb([[]]);
    const erro = await validarSaldoDoPacote(db, base);
    expect(erro?.error).toMatch(/não existe/i);
  });

  it("recusa pacote sem sessões restantes em vez de falhar calado", async () => {
    const db = fakeDb([[{ remainingSessions: 0, status: "used" }]]);
    const erro = await validarSaldoDoPacote(db, base);
    expect(erro?.error).toMatch(/não tem sessões restantes/i);
  });

  it("aceita pacote com saldo", async () => {
    const db = fakeDb([[{ remainingSessions: 3, status: "active" }]]);
    expect(await validarSaldoDoPacote(db, base)).toBeNull();
  });

  it("não recusa edição da sessão que JÁ debita este mesmo pacote", async () => {
    // 1ª resposta: o package_usage existente aponta para o mesmo pacote.
    const db = fakeDb([[{ patientPackageId: "pkg-1" }]]);
    const erro = await validarSaldoDoPacote(db, { ...base, appointmentId: "apt-1" });
    expect(erro).toBeNull();
  });

  it("revalida quando a edição troca para OUTRO pacote", async () => {
    const db = fakeDb([
      [{ patientPackageId: "pkg-antigo" }],
      [{ remainingSessions: 0, status: "used" }],
    ]);
    const erro = await validarSaldoDoPacote(db, { ...base, appointmentId: "apt-1" });
    expect(erro?.error).toMatch(/não tem sessões restantes/i);
  });
});
