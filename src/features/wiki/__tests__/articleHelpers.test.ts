import { describe, expect, it } from "vitest";
import { articleHelpers } from "../services/articlesApi";
import {
  type ArticleKind,
  type ArticleVisibility,
  type EditorialStatus,
  type TechnicalStatus,
} from "../types/articles";

describe("articleHelpers.getKindLabel", () => {
  it("returns the Portuguese label for each kind", () => {
    expect(articleHelpers.getKindLabel("pdf" as ArticleKind)).toBe("PDF");
    expect(articleHelpers.getKindLabel("link" as ArticleKind)).toBe("Link");
    expect(articleHelpers.getKindLabel("protocol" as ArticleKind)).toBe("Protocolo");
    expect(articleHelpers.getKindLabel("presentation" as ArticleKind)).toBe("Apresentação");
    expect(articleHelpers.getKindLabel("note" as ArticleKind)).toBe("Nota");
  });

  it("returns the raw value for unknown kinds", () => {
    expect(articleHelpers.getKindLabel("unknown" as ArticleKind)).toBe("unknown");
  });
});

describe("articleHelpers.getKindIcon", () => {
  it("returns the icon name for each kind", () => {
    expect(articleHelpers.getKindIcon("pdf" as ArticleKind)).toBe("FileText");
    expect(articleHelpers.getKindIcon("link" as ArticleKind)).toBe("Link");
    expect(articleHelpers.getKindIcon("protocol" as ArticleKind)).toBe("ShieldCheck");
    expect(articleHelpers.getKindIcon("presentation" as ArticleKind)).toBe("Presentation");
    expect(articleHelpers.getKindIcon("note" as ArticleKind)).toBe("StickyNote");
  });

  it('falls back to "FileText" for unknown kinds', () => {
    expect(articleHelpers.getKindIcon("unknown" as ArticleKind)).toBe("FileText");
  });
});

describe("articleHelpers.getVisibilityLabel", () => {
  it("returns Portuguese labels for each visibility", () => {
    expect(articleHelpers.getVisibilityLabel("public" as ArticleVisibility)).toBe("Público");
    expect(articleHelpers.getVisibilityLabel("org" as ArticleVisibility)).toBe("Organização");
    expect(articleHelpers.getVisibilityLabel("patient" as ArticleVisibility)).toBe("Paciente");
  });

  it("returns the raw value for unknown visibility", () => {
    expect(articleHelpers.getVisibilityLabel("unknown" as ArticleVisibility)).toBe("unknown");
  });
});

describe("articleHelpers.getVisibilityColor", () => {
  it("returns the correct Tailwind classes for each visibility", () => {
    expect(articleHelpers.getVisibilityColor("public" as ArticleVisibility)).toBe("bg-green-100 text-green-700");
    expect(articleHelpers.getVisibilityColor("org" as ArticleVisibility)).toBe("bg-blue-100 text-blue-700");
    expect(articleHelpers.getVisibilityColor("patient" as ArticleVisibility)).toBe("bg-indigo-100 text-indigo-700");
  });

  it('falls back to gray classes for unknown visibility', () => {
    expect(articleHelpers.getVisibilityColor("unknown" as ArticleVisibility)).toBe("bg-gray-100 text-gray-700");
  });
});

describe("articleHelpers.getEditorialStatusLabel", () => {
  it("returns Portuguese labels for each status", () => {
    expect(articleHelpers.getEditorialStatusLabel("draft" as EditorialStatus)).toBe("Rascunho");
    expect(articleHelpers.getEditorialStatusLabel("triage" as EditorialStatus)).toBe("Triagem");
    expect(articleHelpers.getEditorialStatusLabel("clinical_review" as EditorialStatus)).toBe("Revisão Clínica");
    expect(articleHelpers.getEditorialStatusLabel("approved" as EditorialStatus)).toBe("Aprovado");
    expect(articleHelpers.getEditorialStatusLabel("published" as EditorialStatus)).toBe("Publicado");
    expect(articleHelpers.getEditorialStatusLabel("review_due" as EditorialStatus)).toBe("Revisão Vencida");
    expect(articleHelpers.getEditorialStatusLabel("archived" as EditorialStatus)).toBe("Arquivado");
  });

  it("returns the raw value for unknown status", () => {
    expect(articleHelpers.getEditorialStatusLabel("unknown" as EditorialStatus)).toBe("unknown");
  });
});

describe("articleHelpers.getEditorialStatusColor", () => {
  it("returns the correct Tailwind classes for each status", () => {
    expect(articleHelpers.getEditorialStatusColor("draft" as EditorialStatus)).toBe("bg-gray-100 text-gray-700");
    expect(articleHelpers.getEditorialStatusColor("triage" as EditorialStatus)).toBe("bg-yellow-100 text-yellow-700");
    expect(articleHelpers.getEditorialStatusColor("clinical_review" as EditorialStatus)).toBe("bg-blue-100 text-blue-700");
    expect(articleHelpers.getEditorialStatusColor("approved" as EditorialStatus)).toBe("bg-green-100 text-green-700");
    expect(articleHelpers.getEditorialStatusColor("published" as EditorialStatus)).toBe("bg-emerald-100 text-emerald-700");
    expect(articleHelpers.getEditorialStatusColor("review_due" as EditorialStatus)).toBe("bg-orange-100 text-orange-700");
    expect(articleHelpers.getEditorialStatusColor("archived" as EditorialStatus)).toBe("bg-slate-100 text-slate-700");
  });

  it('falls back to gray classes for unknown status', () => {
    expect(articleHelpers.getEditorialStatusColor("unknown" as EditorialStatus)).toBe("bg-gray-100 text-gray-700");
  });
});

describe("articleHelpers.getTechnicalStatusLabel", () => {
  it("returns Portuguese labels for each technical status", () => {
    expect(articleHelpers.getTechnicalStatusLabel("not_started" as TechnicalStatus)).toBe("Não Iniciado");
    expect(articleHelpers.getTechnicalStatusLabel("queued" as TechnicalStatus)).toBe("Na Fila");
    expect(articleHelpers.getTechnicalStatusLabel("processing" as TechnicalStatus)).toBe("Processando");
    expect(articleHelpers.getTechnicalStatusLabel("indexed" as TechnicalStatus)).toBe("Indexado");
    expect(articleHelpers.getTechnicalStatusLabel("failed" as TechnicalStatus)).toBe("Falhou");
  });

  it("returns the raw value for unknown technical status", () => {
    expect(articleHelpers.getTechnicalStatusLabel("unknown" as TechnicalStatus)).toBe("unknown");
  });
});

describe("articleHelpers.getTechnicalStatusColor", () => {
  it("returns the correct Tailwind classes for each technical status", () => {
    expect(articleHelpers.getTechnicalStatusColor("not_started" as TechnicalStatus)).toBe("bg-gray-100 text-gray-700");
    expect(articleHelpers.getTechnicalStatusColor("queued" as TechnicalStatus)).toBe("bg-yellow-100 text-yellow-700");
    expect(articleHelpers.getTechnicalStatusColor("processing" as TechnicalStatus)).toBe("bg-blue-100 text-blue-700");
    expect(articleHelpers.getTechnicalStatusColor("indexed" as TechnicalStatus)).toBe("bg-green-100 text-green-700");
    expect(articleHelpers.getTechnicalStatusColor("failed" as TechnicalStatus)).toBe("bg-red-100 text-red-700");
  });

  it('falls back to gray classes for unknown technical status', () => {
    expect(articleHelpers.getTechnicalStatusColor("unknown" as TechnicalStatus)).toBe("bg-gray-100 text-gray-700");
  });
});

describe("articleHelpers.formatDate", () => {
  it("formats a date string in Brazilian format", () => {
    const result = articleHelpers.formatDate("2024-01-15T10:00:00Z");
    expect(result).toMatch(/15 de jan.*2024/);
  });
});

describe("articleHelpers.truncate", () => {
  it("returns the text unchanged if within maxLength", () => {
    expect(articleHelpers.truncate("hello", 10)).toBe("hello");
  });

  it("truncates and appends ellipsis when exceeding maxLength", () => {
    expect(articleHelpers.truncate("hello world", 5)).toBe("hello...");
  });

  it("trims trailing whitespace before adding ellipsis", () => {
    expect(articleHelpers.truncate("hello world", 6)).toBe("hello...");
  });
});

describe("articleHelpers.getCategoryLabel", () => {
  it("returns Portuguese label for known categories", () => {
    expect(articleHelpers.getCategoryLabel("sports physiotherapy")).toBe("Fisioterapia Esportiva");
    expect(articleHelpers.getCategoryLabel("post-operative orthopedic")).toBe("Pós-Operatório Ortopédico");
  });

  it("returns the raw value for unknown categories", () => {
    expect(articleHelpers.getCategoryLabel("unknown category")).toBe("unknown category");
  });
});

describe("articleHelpers.getCategoryColor", () => {
  it("returns the correct Tailwind classes for known categories", () => {
    expect(articleHelpers.getCategoryColor("sports physiotherapy")).toBe("bg-orange-100 text-orange-700");
    expect(articleHelpers.getCategoryColor("post-operative orthopedic")).toBe("bg-blue-100 text-blue-700");
  });

  it('falls back to gray classes for unknown categories', () => {
    expect(articleHelpers.getCategoryColor("unknown")).toBe("bg-gray-100 text-gray-700");
  });
});
