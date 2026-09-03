/**
 * Testes do PatientSearchAgent (R8.1).
 *
 * Estratégia: mockar `getRawSql` e `env.AI.run`. Cobrimos os 4 métodos
 * públicos sem I/O real — assertando:
 *   1. embedPatientContext delega a Workers AI e devolve o vetor correto.
 *   2. indexPatient executa UPSERT com ON CONFLICT e devolve id.
 *   3. searchByQuery gera embedding da query e roda cosine distance.
 *   4. bulkReindex itera pacientes da org e indexa cada um.
 *
 * Importante: o mock de getRawSql recebe `strings` (TemplateStringsArray)
 * + `values` (parâmetros interpolados) — não `(text, params)`. Por isso
 * o helper `flattenSql` reconstrói a string concatenada.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";

const mockSql = vi.hoisted(() => vi.fn());

vi.mock("../../../lib/db", () => ({
  getRawSql: vi.fn(() => mockSql),
}));

import { PatientSearchAgent } from "../PatientSearchAgent";

const FAKE_ORG = "00000000-0000-4000-8000-000000000001";
const FAKE_PATIENT = "00000000-0000-4000-8000-000000000002";

function makeFakeVector(seed = 0.1): number[] {
  return Array.from({ length: 1024 }, (_, i) => seed + i * 0.0001);
}

function makeEnv() {
  return {
    ENVIRONMENT: "test",
    AI: {
      run: vi.fn(async () => ({ data: [makeFakeVector()] })),
    },
  } as any;
}

/** Reconstroi a string SQL a partir do template literal. */
function flattenSql(args: unknown[]): { sql: string; values: unknown[] } {
  const strings = args[0] as readonly string[];
  const values = args.slice(1);
  let sql = "";
  for (let i = 0; i < strings.length; i++) {
    sql += strings[i];
    if (i < values.length) sql += `$${i + 1}`;
  }
  return { sql, values };
}

describe("PatientSearchAgent", () => {
  let agent: PatientSearchAgent;
  let env: any;

  beforeEach(() => {
    mockSql.mockReset();
    env = makeEnv();
    agent = new PatientSearchAgent();
  });

  // ----------------------------- 1. embedPatientContext
  it("embedPatientContext gera vetor de 1024 dims via Workers AI", async () => {
    const composite =
      "ANAMNESE:\nLombalgia crônica há 6 meses, sem irradiação.\n\n" +
      "EVOLUÇÕES:\nSessão 1: avaliação inicial.\nSessão 2: melhora parcial.";

    const vec = await agent.embedPatientContext(env, composite);

    expect(Array.isArray(vec)).toBe(true);
    expect(vec).toHaveLength(1024);
    expect(env.AI.run).toHaveBeenCalledTimes(1);
    const [modelArg, payloadArg] = env.AI.run.mock.calls[0];
    expect(modelArg).toBe("@cf/baai/bge-m3");
    expect(payloadArg).toEqual({ text: [composite] });
    // Não toca o banco.
    expect(mockSql).not.toHaveBeenCalled();
  });

  // ----------------------------- 2. indexPatient
  it("indexPatient faz UPSERT em patient_embeddings e devolve id", async () => {
    mockSql.mockResolvedValueOnce({ rows: [{ id: "pe-abc-123" }], rowCount: 1 });

    const result = await agent.indexPatient({
      env,
      organizationId: FAKE_ORG,
      patientId: FAKE_PATIENT,
      vector: makeFakeVector(),
      sourceText: "composite do paciente X",
      sourceKind: "composite",
      sourceId: null,
    });

    expect(result.upserted).toBe(true);
    expect(result.id).toBe("pe-abc-123");

    expect(mockSql).toHaveBeenCalledTimes(1);
    const { sql, values } = flattenSql(mockSql.mock.calls[0]);
    expect(sql).toMatch(/INSERT INTO patient_embeddings/i);
    expect(sql).toMatch(/ON CONFLICT/i);
    expect(sql).toMatch(/::vector/);

    // Params: org, patient, vetor literal, sourceText, sourceKind, sourceId.
    expect(values[0]).toBe(FAKE_ORG);
    expect(values[1]).toBe(FAKE_PATIENT);
    expect(String(values[2])).toMatch(/^\[.*\]$/);
    expect(values[3]).toBe("composite do paciente X");
    expect(values[4]).toBe("composite");
    expect(values[5]).toBeNull();
  });

  // ----------------------------- 3. searchByQuery
  it("searchByQuery retorna hits ranqueados por similaridade", async () => {
    mockSql.mockResolvedValueOnce({
      rows: [
        {
          patient_id: "pat-1",
          patient_name: "Maria Souza",
          similarity: 0.91,
          source_text: "Lombalgia crônica refratária a 8 semanas",
          source_kind: "composite",
        },
        {
          patient_id: "pat-2",
          patient_name: "João Lima",
          similarity: 0.73,
          source_text: "Hérnia de disco L4-L5",
          source_kind: "composite",
        },
      ],
      rowCount: 2,
    });

    const result = await agent.searchByQuery({
      env,
      organizationId: FAKE_ORG,
      query: "lombalgia crônica refratária",
      limit: 5,
    });

    expect(result.query).toBe("lombalgia crônica refratária");
    expect(result.model).toBe("@cf/baai/bge-m3");
    expect(result.dimensions).toBe(1024);
    expect(result.hits).toHaveLength(2);
    expect(result.hits[0]).toEqual({
      patientId: "pat-1",
      patientName: "Maria Souza",
      similarity: 0.91,
      snippet: "Lombalgia crônica refratária a 8 semanas",
      sourceKind: "composite",
    });

    // A query embedding foi gerada 1x, antes do SELECT.
    expect(env.AI.run).toHaveBeenCalledTimes(1);

    // O SELECT precisa estar filtrando pela org (RLS) e ordenando por cosine.
    const { sql } = flattenSql(mockSql.mock.calls[0]);
    expect(sql).toMatch(/FROM patient_embeddings/i);
    expect(sql).toMatch(/organization_id\s*=\s*\$\d/);
    expect(sql).toMatch(/<=>.*::vector/);
  });

  // ----------------------------- 4. bulkReindex
  it("bulkReindex processa pacientes em lote e indexa cada um", async () => {
    // 1) SELECT do lote retorna 2 pacientes.
    mockSql.mockResolvedValueOnce({
      rows: [
        {
          id: "pat-A",
          observations: "Lombalgia crônica há 6 meses",
          notes: "Sem alergias",
          full_name: "Maria A",
        },
        {
          id: "pat-B",
          observations: "Tendinopatia do manguito rotador",
          notes: null,
          full_name: "João B",
        },
      ],
      rowCount: 2,
    });
    // 2) Cada indexPatient = 1 INSERT.
    mockSql.mockResolvedValueOnce({ rows: [{ id: "pe-1" }] });
    mockSql.mockResolvedValueOnce({ rows: [{ id: "pe-2" }] });

    const result = await agent.bulkReindex({
      env,
      organizationId: FAKE_ORG,
      batchSize: 25,
    });

    expect(result.processed).toBe(2);
    expect(result.succeeded).toBe(2);
    expect(result.failed).toBe(0);
    expect(result.errors).toHaveLength(0);

    // SELECT + 2 INSERTs.
    expect(mockSql).toHaveBeenCalledTimes(3);
    const { sql: selectSql } = flattenSql(mockSql.mock.calls[0]);
    expect(selectSql).toMatch(/FROM patients/i);
    expect(selectSql).toMatch(/organization_id\s*=\s*\$\d/);

    // Workers AI foi chamado 2x (uma por paciente).
    expect(env.AI.run).toHaveBeenCalledTimes(2);
  });
});