import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const requestMock = vi.fn();
const getNeonAccessTokenMock = vi.fn();

vi.mock('../base', () => ({
  request: (...args: unknown[]) => requestMock(...args),
}));

vi.mock('@/lib/auth/neon-token', () => ({
  getNeonAccessToken: (...args: unknown[]) => getNeonAccessTokenMock(...args),
}));

describe('api v2 exercises', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    getNeonAccessTokenMock.mockResolvedValue('jwt-token');
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('monta query string apenas com parâmetros definidos em list()', async () => {
    requestMock.mockResolvedValueOnce({ data: [] });

    const { exercisesApi } = await import('../exercises');

    await exercisesApi.list({
      q: 'ombro',
      category: 'mobilidade',
      difficulty: undefined,
      page: 2,
      limit: 20,
    });

    expect(requestMock).toHaveBeenCalledWith(
      '/api/exercises?q=ombro&category=mobilidade&page=2&limit=20'
    );
  });

  it('faz encoding da query no searchSemantic()', async () => {
    requestMock.mockResolvedValueOnce({ data: [] });

    const { exercisesApi } = await import('../exercises');

    await exercisesApi.searchSemantic('dor lombar + ciático', 5);

    expect(requestMock).toHaveBeenCalledWith(
      '/api/exercises/search/semantic?q=dor%20lombar%20%2B%20ci%C3%A1tico&limit=5'
    );
  });

  it('analyzeImage usa o endpoint configurado e envia Bearer token', async () => {
    vi.stubEnv('VITE_EXERCISE_ANALYSIS_API_URL', 'https://analysis.example.com/');
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ labels: ['agachamento'] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    const { exercisesApi } = await import('../exercises');

    await expect(
      exercisesApi.analyzeImage('https://cdn.example.com/exercise.png')
    ).resolves.toEqual({ labels: ['agachamento'] });
    expect(getNeonAccessTokenMock).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith(
      'https://analysis.example.com/api/exercises/analyze',
      expect.objectContaining({
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer jwt-token',
        },
        body: JSON.stringify({
          imageUrl: 'https://cdn.example.com/exercise.png',
        }),
      })
    );
  });

  it('analyzeImage falha com erro claro quando a env não está configurada', async () => {
    vi.stubEnv('VITE_EXERCISE_ANALYSIS_API_URL', '');

    const { exercisesApi } = await import('../exercises');

    await expect(exercisesApi.analyzeImage('https://cdn.example.com/exercise.png')).rejects.toThrow(
      'VITE_EXERCISE_ANALYSIS_API_URL não configurada'
    );
    expect(fetch).not.toHaveBeenCalled();
  });

  it('cria vínculo real entre paciente e protocolo', async () => {
    requestMock.mockResolvedValueOnce({ data: { id: 'assignment-1' } });
    const { patientProtocolsApi } = await import('../exercises');

    await patientProtocolsApi.create('patient/with space', { protocolId: 'protocol-1' });

    expect(requestMock).toHaveBeenCalledWith('/api/patients/patient%2Fwith%20space/protocols', {
      method: 'POST',
      body: JSON.stringify({ protocolId: 'protocol-1' }),
    });
  });

  it('carrega o painel operacional do protocolo', async () => {
    requestMock.mockResolvedValueOnce({ data: { activePatients: [] } });
    const { protocolsApi } = await import('../exercises');

    await protocolsApi.operations('joelho pós-operatório');

    expect(requestMock).toHaveBeenCalledWith(
      '/api/protocols/joelho%20p%C3%B3s-operat%C3%B3rio/operations'
    );
  });
});
