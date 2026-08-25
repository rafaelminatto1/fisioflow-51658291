import { describe, expect, it } from "vitest";
import { filtrarFontesPorOrg } from "../cloudflareAiSearch";

const ORG_A = "00000000-0000-0000-0000-000000000001";
const ORG_B = "04f4477c-7833-4f96-8571-33157940787e";

function fonte(organizationId?: string | null) {
  return {
    id: "x",
    filename: "wiki/x.md",
    content: "conteudo",
    metadata: organizationId === undefined ? {} : { organizationId },
    score: 0.9,
  };
}

/**
 * O indice AI Search e unico e compartilhado por todas as clinicas. Filtro por
 * metadata customizada e ignorado em silencio em instancias builtin — mandar
 * filters.organizationId de outra org devolve os mesmos resultados, sem erro.
 * Entao o isolamento entre clinicas so existe se for aplicado aqui.
 */
describe("filtrarFontesPorOrg", () => {
  it("mantem fonte da propria org", () => {
    expect(filtrarFontesPorOrg([fonte(ORG_A)], ORG_A)).toHaveLength(1);
  });

  it("descarta fonte de outra org", () => {
    expect(filtrarFontesPorOrg([fonte(ORG_B)], ORG_A)).toHaveLength(0);
  });

  it("mantem conteudo compartilhado, sem org no metadata", () => {
    // Exercicios, protocolos e as paginas de catalogo global nao pertencem a
    // nenhuma clinica e valem para todas.
    expect(filtrarFontesPorOrg([fonte(undefined)], ORG_A)).toHaveLength(1);
    expect(filtrarFontesPorOrg([fonte(null)], ORG_A)).toHaveLength(1);
    expect(filtrarFontesPorOrg([fonte("")], ORG_A)).toHaveLength(1);
  });

  it("com org desconhecida entrega so o compartilhado", () => {
    const fontes = [fonte(ORG_A), fonte(ORG_B), fonte(undefined)];
    expect(filtrarFontesPorOrg(fontes, null)).toHaveLength(1);
  });

  it("separa corretamente uma mistura", () => {
    const fontes = [fonte(ORG_A), fonte(ORG_B), fonte(undefined), fonte(ORG_A)];
    expect(filtrarFontesPorOrg(fontes, ORG_A)).toHaveLength(3);
  });

  it("nao deixa passar por diferenca de tipo", () => {
    const numerica = { ...fonte(), metadata: { organizationId: 12345 } };
    expect(filtrarFontesPorOrg([numerica], ORG_A)).toHaveLength(0);
    expect(filtrarFontesPorOrg([numerica], "12345")).toHaveLength(1);
  });
});
