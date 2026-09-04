import { describe, it, expect } from "vitest";
import { extractClinicalTerms } from "../clinicalTermExtractor";

describe("clinicalTermExtractor", () => {
  it("extrai termos clínicos relevantes de um protocolo de tornozelo", () => {
    const page = {
      title: "Protocolo de Fratura de Tornozelo Bimaléolar",
      tags: ["tornozelo", "fratura", "ortopedia"],
      category: "Protocolos",
      content:
        "Fase 1: Mobilização precoce da articulação tíbio-társica. Fase 2: Descarga de peso gradual e fortalecimento muscular.",
      html_content: "",
    };

    const terms = extractClinicalTerms(page);
    expect(terms.length).toBeGreaterThan(0);
    expect(terms.length).toBeLessThanOrEqual(4);

    // Deve conter referências a tornozelo
    const hasAnkle = terms.some((t) => t.includes("tornozelo"));
    expect(hasAnkle).toBe(true);
  });

  it("retorna lista vazia (sinal honesto) quando o texto não tem relevância fisioterapêutica", () => {
    const page = {
      title: "Regulamento Interno da Clínica",
      tags: ["administrativo", "normas"],
      category: "Administrativo",
      content: "Horário de funcionamento das 8h às 18h. Cancelamentos devem ser feitos com 24h de antecedência.",
      html_content: "",
    };

    const terms = extractClinicalTerms(page);
    expect(terms).toEqual([]);
  });

  it("prioriza combinações de ações e regiões anatômicas", () => {
    const page = {
      title: "Reabilitação de Joelho - Pós LCA",
      tags: ["joelho", "lca"],
      category: "Reabilitação",
      content: "Treino de propriocepção e fortalecimento de quadríceps.",
      html_content: "",
    };

    const terms = extractClinicalTerms(page);
    expect(terms.length).toBeGreaterThan(0);
    expect(terms.some((t) => t.includes("propriocepção") || t.includes("propriocepcao") || t.includes("fortalecimento"))).toBe(true);
  });
});
