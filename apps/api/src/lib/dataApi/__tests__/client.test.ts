import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  provision: vi.fn(),
  getDataApi: vi.fn(),
  updateDataApi: vi.fn(),
}));

// Mock do módulo MCP Neon — a camada real (apps/api/src/lib/dataApi/client.ts)
// não chama MCP diretamente; ela chama o wrapper `neonMcp` que é o ponto
// único de interação com o MCP Neon (testável, mockável).
const { NeonMcpError } = vi.hoisted(() => {
  class NeonMcpError extends Error {
    readonly code: string;
    constructor(code: string, message: string) {
      super(message);
      this.code = code;
    }
  }
  return { NeonMcpError };
});
vi.mock('../neonMcp', () => ({
  NeonMcpError,
  provision_neon_data_api: (...args: unknown[]) => mocks.provision(...args),
  get_data_api: (...args: unknown[]) => mocks.getDataApi(...args),
  update_data_api: (...args: unknown[]) => mocks.updateDataApi(...args),
}));

import { provisionOrGetDataApi, updateCors } from '../client';

describe('dataApi/client', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('provisiona o Data API e devolve {endpoint, jwt, dbId} na primeira chamada', async () => {
    mocks.provision.mockResolvedValueOnce({
      db_id: 'db-new',
      endpoint: 'https://api.example.neon.tech/db/db-new',
      jwt: '[REDACTED]',
    });

    const result = await provisionOrGetDataApi({
      projectId: 'proj-1',
      branchId: 'br-1',
    });

    expect(result).toEqual({
      endpoint: 'https://api.example.neon.tech/db/db-new',
      jwt: '[REDACTED]',
      dbId: 'db-new',
    });
    expect(mocks.provision).toHaveBeenCalledWith({
      projectId: 'proj-1',
      branchId: 'br-1',
    });
    expect(mocks.getDataApi).not.toHaveBeenCalled();
  });

  it('cai em get_data_api quando o provisionamento já existe, e updateCors envia allowedOrigins', async () => {
    mocks.provision.mockRejectedValueOnce(new NeonMcpError('ALREADY_EXISTS', 'exists'));
    mocks.getDataApi.mockResolvedValueOnce({
      db_id: 'db-existing',
      endpoint: 'https://api.example.neon.tech/db/db-existing',
      jwt: '[REDACTED]',
    });
    mocks.updateDataApi.mockResolvedValueOnce({ ok: true });

    const result = await provisionOrGetDataApi({
      projectId: 'proj-1',
      branchId: 'br-1',
    });
    expect(result.dbId).toBe('db-existing');
    expect(result.endpoint).toBe('https://api.example.neon.tech/db/db-existing');
    expect(mocks.getDataApi).toHaveBeenCalledWith({
      projectId: 'proj-1',
      branchId: 'br-1',
    });

    const cors = await updateCors({
      projectId: 'proj-1',
      branchId: 'br-1',
      dbId: 'db-existing',
      allowedOrigins: [
        'https://moocafisio.com.br',
        'https://app.moocafisio.com.br',
        'https://api-pro.moocafisio.com.br',
      ],
    });
    expect(cors.ok).toBe(true);
    expect(mocks.updateDataApi).toHaveBeenCalledWith({
      projectId: 'proj-1',
      branchId: 'br-1',
      dbId: 'db-existing',
      serverCorsAllowedOrigins: [
        'https://moocafisio.com.br',
        'https://app.moocafisio.com.br',
        'https://api-pro.moocafisio.com.br',
      ],
    });
  });
});