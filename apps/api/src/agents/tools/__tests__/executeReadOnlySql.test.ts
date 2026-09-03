import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  runDataApiQuery: vi.fn(),
}));

vi.mock('../../../lib/dataApi/client', () => ({
  runDataApiQuery: (...args: unknown[]) => mocks.runDataApiQuery(...args),
}));

import { executeReadOnlySql, ExecuteReadOnlySqlInputError } from '../executeReadOnlySql';

const baseCtx = {
  env: {
    NEON_DATA_API_ENDPOINT: 'https://api.example.neon.tech/db/db-1',
    NEON_DATA_API_JWT: '[REDACTED]',
  } as any,
  user: {
    uid: 'admin-1',
    organizationId: '11111111-1111-4111-8111-111111111111',
    role: 'admin',
  },
  token: 'tok',
  baseUrl: 'https://api.test',
};

describe('agents/tools/executeReadOnlySql', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('executa um SELECT válido via Data API e devolve {rows, rowCount, truncated}', async () => {
    mocks.runDataApiQuery.mockResolvedValueOnce({
      rows: [{ id: 1, name: 'Alice' }, { id: 2, name: 'Bob' }],
      rowCount: 2,
      truncated: false,
    });

    const result = await executeReadOnlySql(baseCtx as any, {
      sql: 'SELECT id, name FROM patients LIMIT 50',
      params: [],
      limit: 50,
    });

    expect(result).toEqual({
      rows: [{ id: 1, name: 'Alice' }, { id: 2, name: 'Bob' }],
      rowCount: 2,
      truncated: false,
    });
    expect(mocks.runDataApiQuery).toHaveBeenCalledWith({
      endpoint: 'https://api.example.neon.tech/db/db-1',
      jwt: '[REDACTED]',
      sql: 'SELECT id, name FROM patients LIMIT 50',
      params: [],
      limit: 50,
    });
  });

  it('rejeita INSERT antes de qualquer chamada à rede', async () => {
    await expect(
      executeReadOnlySql(baseCtx as any, {
        sql: "INSERT INTO patients (full_name) VALUES ('Mallory')",
        params: [],
        limit: 50,
      }),
    ).rejects.toBeInstanceOf(ExecuteReadOnlySqlInputError);
    expect(mocks.runDataApiQuery).not.toHaveBeenCalled();
  });

  it('rejeita multi-statement (presença de ;) antes de qualquer chamada à rede', async () => {
    await expect(
      executeReadOnlySql(baseCtx as any, {
        sql: 'SELECT 1; DROP TABLE patients',
        params: [],
        limit: 50,
      }),
    ).rejects.toBeInstanceOf(ExecuteReadOnlySqlInputError);
    expect(mocks.runDataApiQuery).not.toHaveBeenCalled();
  });

  it('aplica o limit (cap em 200, default 50)', async () => {
    mocks.runDataApiQuery.mockResolvedValueOnce({ rows: [], rowCount: 0, truncated: false });

    await executeReadOnlySql(baseCtx as any, {
      sql: 'SELECT 1',
      params: [],
      limit: 5000,
    });
    expect(mocks.runDataApiQuery).toHaveBeenCalledWith(
      expect.objectContaining({ limit: 200 }),
    );

    await executeReadOnlySql(baseCtx as any, {
      sql: 'SELECT 1',
      params: [],
    });
    expect(mocks.runDataApiQuery).toHaveBeenLastCalledWith(
      expect.objectContaining({ limit: 50 }),
    );
  });

  it('rejeita SQL com comentários maliciosos antes de qualquer chamada à rede', async () => {
    await expect(
      executeReadOnlySql(baseCtx as any, {
        sql: 'SELECT 1 -- innocuous\n; DELETE FROM patients',
        params: [],
        limit: 50,
      }),
    ).rejects.toBeInstanceOf(ExecuteReadOnlySqlInputError);
    expect(mocks.runDataApiQuery).not.toHaveBeenCalled();

    await expect(
      executeReadOnlySql(baseCtx as any, {
        sql: '/* read-only */ SELECT 1 /* ;DROP TABLE x */',
        params: [],
        limit: 50,
      }),
    ).rejects.toBeInstanceOf(ExecuteReadOnlySqlInputError);
    expect(mocks.runDataApiQuery).not.toHaveBeenCalled();
  });
});