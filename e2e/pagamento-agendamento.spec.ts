import { test, expect } from "@playwright/test";
import { getSharedBearer } from "./helpers/neon-auth";
import { testUsers } from "./fixtures/test-data";

/**
 * Round-trip do pagamento do agendamento, contra a API de produção.
 *
 * Cobre os defeitos corrigidos em 2026-08-17/18, todos de persistência — por
 * isso o teste é de API e não de tela: o bug estava no dado que ia e voltava,
 * não em pixel.
 *
 *  1. forma de pagamento e parcelas eram descartadas pela API
 *  2. reabrir um atendimento pago e salvar de novo o devolvia para "pendente"
 *  3. marcar como paga não gerava lançamento em financial_accounts
 *  4. corrigir o valor não atualizava o lançamento; desmarcar não o removia
 *
 * Requer as credenciais em ambiente (nunca no código):
 *   E2E_LOGIN_EMAIL=... E2E_LOGIN_PASSWORD=... VITE_NEON_AUTH_URL=... \
 *     npx playwright test e2e/pagamento-agendamento.spec.ts
 */

const API = (
  process.env.VITE_WORKERS_API_URL || "https://api-pro.moocafisio.com.br"
).replace(/\/+$/, "");

const EMAIL = testUsers.fisio.email;
const PASSWORD = testUsers.fisio.password;

type Json = Record<string, any>;

async function api(bearer: string, path: string, init?: RequestInit): Promise<{ status: number; body: Json }> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: bearer,
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const body = (await res.json().catch(() => ({}))) as Json;
  return { status: res.status, body };
}

const hoje = () => new Date().toISOString().slice(0, 10);

test.describe("pagamento do agendamento — round-trip", () => {
  test.skip(!EMAIL || !PASSWORD, "E2E_LOGIN_EMAIL/E2E_LOGIN_PASSWORD ausentes.");

  let bearer: string;
  let patientId: string;
  const criados: string[] = [];

  test.beforeAll(async () => {
    bearer = await getSharedBearer(EMAIL, PASSWORD);

    const { body } = await api(bearer, "/api/patients?limit=1");
    const lista = Array.isArray(body?.data) ? body.data : [];
    patientId = lista[0]?.id ?? "";
    expect(patientId, "nenhum paciente disponível para o teste").toBeTruthy();
  });

  test.afterAll(async () => {
    // Limpa o que o teste criou, para não sujar a agenda da clínica.
    for (const id of criados) {
      await api(bearer, `/api/appointments/${id}`, { method: "DELETE" }).catch(() => {});
    }
  });

  async function criarAgendamento(extra: Json = {}) {
    const { status, body } = await api(bearer, "/api/appointments", {
      method: "POST",
      body: JSON.stringify({
        patient_id: patientId,
        date: hoje(),
        start_time: "07:00",
        end_time: "08:00",
        duration: 60,
        status: "atendido",
        type: "Fisioterapia",
        notes: "E2E pagamento — pode excluir",
        ignoreCapacity: true,
        ...extra,
      }),
    });
    expect(status, `falha ao criar agendamento: ${JSON.stringify(body)}`).toBe(201);
    const id = String(body?.data?.id ?? "");
    expect(id).toBeTruthy();
    criados.push(id);
    return id;
  }

  const buscar = async (id: string) => (await api(bearer, `/api/appointments/${id}`)).body?.data ?? {};

  const lancamentoDe = async (id: string) => {
    const { body } = await api(bearer, "/api/financial/accounts?limit=200");
    const linhas = Array.isArray(body?.data) ? body.data : [];
    return linhas.find((l: Json) => l.appointment_id === id) ?? null;
  };

  test("grava forma de pagamento e parcelas do crédito", async () => {
    const id = await criarAgendamento({
      payment_status: "paid",
      payment_amount: 180,
      payment_method: "credito",
      installments: 3,
    });

    const apt = await buscar(id);
    expect(apt.payment_status).toBe("paid");
    expect(apt.payment_method).toBe("credito");
    expect(Number(apt.installments)).toBe(3);
  });

  test("limita o parcelamento a 6x e zera fora do crédito", async () => {
    const acima = await criarAgendamento({
      payment_status: "paid",
      payment_amount: 180,
      payment_method: "credito",
      installments: 12,
    });
    expect(Number((await buscar(acima)).installments)).toBe(6);

    const pix = await criarAgendamento({
      payment_status: "paid",
      payment_amount: 180,
      payment_method: "pix",
      installments: 3,
    });
    expect(Number((await buscar(pix)).installments)).toBe(1);
  });

  test("reabrir e salvar de novo NÃO apaga o pagamento", async () => {
    const id = await criarAgendamento({
      payment_status: "paid",
      payment_amount: 180,
      payment_method: "pix",
    });

    // Reenvia o que a tela devolveria ao abrir e salvar sem mudar nada.
    const antes = await buscar(id);
    const { status } = await api(bearer, `/api/appointments/${id}`, {
      method: "PUT",
      body: JSON.stringify({
        date: antes.date ?? hoje(),
        start_time: antes.start_time,
        status: antes.status,
        payment_status: antes.payment_status,
        payment_amount: antes.payment_amount,
        payment_method: antes.payment_method,
        installments: antes.installments,
        ignoreCapacity: true,
      }),
    });
    expect(status).toBe(200);

    const depois = await buscar(id);
    expect(depois.payment_status, "o pagamento voltou para pendente").toBe("paid");
    expect(depois.payment_method).toBe("pix");
  });

  test("sessão paga gera lançamento no financeiro, e corrigir o valor atualiza", async () => {
    const id = await criarAgendamento({
      payment_status: "paid",
      payment_amount: 180,
      payment_method: "dinheiro",
    });

    const lancamento = await lancamentoDe(id);
    expect(lancamento, "nenhuma receita lançada para o atendimento pago").toBeTruthy();
    expect(Number(lancamento.amount)).toBe(180);
    expect(lancamento.payment_method).toBe("dinheiro");
    expect(lancamento.status).toBe("pago");

    await api(bearer, `/api/appointments/${id}`, {
      method: "PUT",
      body: JSON.stringify({ payment_status: "paid", payment_amount: 200, payment_method: "dinheiro" }),
    });

    const corrigido = await lancamentoDe(id);
    expect(Number(corrigido.amount), "a correção do valor não chegou ao financeiro").toBe(200);
  });

  test("desmarcar sessão paga remove a receita do caixa", async () => {
    const id = await criarAgendamento({
      payment_status: "paid",
      payment_amount: 180,
      payment_method: "pix",
    });
    expect(await lancamentoDe(id)).toBeTruthy();

    await api(bearer, `/api/appointments/${id}`, {
      method: "PUT",
      body: JSON.stringify({ payment_status: "pending", payment_amount: null, payment_method: null }),
    });

    expect(await lancamentoDe(id), "a receita ficou no caixa após desmarcar").toBeNull();
  });

  test("atendimento marcado como falta não mantém receita", async () => {
    const id = await criarAgendamento({
      payment_status: "paid",
      payment_amount: 180,
      payment_method: "pix",
    });
    expect(await lancamentoDe(id)).toBeTruthy();

    await api(bearer, `/api/appointments/${id}`, {
      method: "PUT",
      body: JSON.stringify({ status: "faltou", ignoreCapacity: true }),
    });

    expect(await lancamentoDe(id)).toBeNull();
  });

  test("excluir o atendimento tira a receita do caixa", async () => {
    // Encontrado por este proprio teste rodando contra producao: os
    // agendamentos eram apagados no fim, mas as receitas ficavam. Excluir um
    // atendimento pago deixava dinheiro que nao existe no livro-caixa.
    const id = await criarAgendamento({
      payment_status: "paid",
      payment_amount: 180,
      payment_method: "pix",
    });
    expect(await lancamentoDe(id)).toBeTruthy();

    const { status } = await api(bearer, `/api/appointments/${id}`, { method: "DELETE" });
    expect(status).toBe(200);

    expect(await lancamentoDe(id), "a receita sobreviveu a exclusao").toBeNull();
  });

  test("atendimento novo não nasce marcado como migrado", async () => {
    const id = await criarAgendamento();
    expect((await buscar(id)).payment_legacy).toBe(false);
  });

  test("atendimentos antigos estão marcados como migrados", async () => {
    const { body } = await api(bearer, "/api/appointments?dateFrom=2021-01-01&dateTo=2026-08-12&limit=20");
    const antigos = Array.isArray(body?.data) ? body.data : [];
    test.skip(antigos.length === 0, "sem atendimentos antigos para conferir");

    // Todo atendimento anterior à migração deve estar marcado — é o que impede
    // a recepção de ler "não pago" como dívida.
    const naoMarcados = antigos.filter((a: Json) => a.payment_legacy !== true && a.payment_status === "pending");
    expect(naoMarcados, "atendimento antigo sem a marca de migrado").toHaveLength(0);
  });
});
