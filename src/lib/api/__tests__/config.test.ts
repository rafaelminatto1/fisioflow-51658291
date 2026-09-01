import { afterEach, describe, expect, it, vi } from "vitest";
import { getWorkersApiUrl } from "../config";

/**
 * O padrao deixou de ser o `workers.dev` e passou a ser o dominio proprio da
 * API de producao — confirmado no ar: `api-pro.moocafisio.com.br/api/health/db`
 * responde 200. O teste seguia cobrando o endereco antigo.
 */
const URL_PADRAO = "https://api-pro.moocafisio.com.br";

describe("getWorkersApiUrl", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("usa a env configurada quando ela é válida", () => {
    vi.stubEnv("VITE_WORKERS_API_URL", "https://api.lab.moocafisio.com.br/");

    expect(getWorkersApiUrl()).toBe("https://api.lab.moocafisio.com.br");
  });

  it("usa o domínio de produção quando ele vem da env", () => {
    vi.stubEnv("VITE_WORKERS_API_URL", "https://api-pro.moocafisio.com.br");

    expect(getWorkersApiUrl()).toBe("https://api-pro.moocafisio.com.br");
  });

  it("cai no domínio de produção quando a env está ausente", () => {
    vi.stubEnv("VITE_WORKERS_API_URL", "");

    expect(getWorkersApiUrl()).toBe(URL_PADRAO);
  });

  it("ignora a env quando a aplicação roda em workers.dev", () => {
    vi.stubEnv("VITE_WORKERS_API_URL", "https://api.lab.moocafisio.com.br");
    vi.stubGlobal("window", {
      location: {
        hostname: "fisioflow-web.rafalegollas.workers.dev",
      },
    });

    // Servida do dominio de preview, a app nao deve falar com a API de lab
    // por causa de uma env herdada — vale o padrao.
    expect(getWorkersApiUrl()).toBe(URL_PADRAO);
  });
});
