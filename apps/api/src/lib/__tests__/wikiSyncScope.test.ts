import { describe, expect, it } from "vitest";
import { deveCarregarTudo } from "../wikiIndexing";

/**
 * Regressao: o cron do WikiSyncWorkflow so buscava paginas com updated_at nas
 * ultimas 25h. O acervo foi escrito antes do workflow existir (ultima edicao em
 * 2026-06-20), entao a janela pegava 0 paginas todo dia e o indice do AI Search
 * nunca saiu do zero — o FisioBrain respondia sempre com sources: [].
 */
describe("deveCarregarTudo", () => {
  it("promove o cron a carga completa quando o indice esta vazio", () => {
    expect(deveCarregarTudo("cron", true)).toBe(true);
  });

  it("mantem o cron incremental quando o indice ja tem conteudo", () => {
    expect(deveCarregarTudo("cron", false)).toBe(false);
  });

  it("manual sempre faz carga completa", () => {
    expect(deveCarregarTudo("manual", false)).toBe(true);
    expect(deveCarregarTudo("manual", true)).toBe(true);
  });

  it("publish nunca faz carga completa, nem com indice vazio", () => {
    // publish sincroniza uma pagina especifica; varrer tudo seria efeito
    // colateral de um simples salvar.
    expect(deveCarregarTudo("publish", true)).toBe(false);
    expect(deveCarregarTudo("publish", false)).toBe(false);
  });
});
