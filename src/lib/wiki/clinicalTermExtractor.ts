/**
 * clinicalTermExtractor.ts
 *
 * Extrator determinístico de termos de busca fisioterapêuticos a partir de páginas
 * e protocolos da Wiki (WikiPage).
 *
 * Funciona 100% no cliente, sem requisições adicionais de IA, analisando
 * regiões anatômicas, intervenções fisioterapêuticas e patologias.
 */

import type { WikiPage } from "@/types/wiki";

const ANATOMICAL_REGIONS = [
  "tornozelo",
  "joelho",
  "quadril",
  "ombro",
  "coluna lombar",
  "coluna cervical",
  "coluna torácica",
  "coluna",
  "lombar",
  "cervical",
  "punho",
  "cotovelo",
  "mão",
  "pé",
  "escápula",
  "escapular",
  "pelve",
  "quadríceps",
  "isquiotibiais",
  "panturrilha",
  "gastrocnêmio",
  "manguito rotador",
  "manguito",
  "glúteo",
  "tendão de aquiles",
  "fáscia plantar",
];

const CLINICAL_ACTIONS = [
  "mobilização",
  "mobilizacao",
  "fortalecimento",
  "alongamento",
  "propriocepção",
  "propriocepcao",
  "estabilidade",
  "estabilização",
  "descarga de peso",
  "sustentação de peso",
  "amplitude de movimento",
  "isometria",
  "controle motor",
  "exercício resistido",
  "exercicio resistido",
  "treino sensoriomotor",
  "liberação miofascial",
  "liberacao miofascial",
  "ponte",
  "agachamento",
  "prancha",
];

const PATHOLOGY_KEYWORDS = [
  "fratura",
  "entorse",
  "pós-operatório",
  "pos-operatorio",
  "artroplastia",
  "lca",
  "tendinopatia",
  "tendinite",
  "bursite",
  "fascite",
  "impacto",
  "instabilidade",
  "lesão",
  "lesao",
];

/**
 * Remove tags HTML simples do conteúdo
 */
function stripHtml(html: string): string {
  return html.replace(/<[^>]*>?/gm, " ");
}

/**
 * Normaliza string para busca (minúsculas, remove acentos para comparação)
 */
function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/**
 * Extrai até 5 termos de busca semântica para exercícios clínicos baseando-se no conteúdo da página.
 * Se não identificar termos com coerência clínica mínima, retorna array vazio (sinal honesto).
 */
export function extractClinicalTerms(page: Pick<WikiPage, "title" | "tags" | "category" | "content" | "html_content">): string[] {
  if (!page) return [];

  const rawFullText = [
    page.title || "",
    page.category || "",
    ...(page.tags || []),
    page.content ? stripHtml(page.content) : "",
    page.html_content ? stripHtml(page.html_content) : "",
  ].join(" ");

  const normalized = normalizeText(rawFullText);

  // 1. Identificar regiões anatômicas presentes
  const detectedRegions: string[] = [];
  for (const region of ANATOMICAL_REGIONS) {
    const normRegion = normalizeText(region);
    if (normalized.includes(normRegion)) {
      detectedRegions.push(region);
    }
  }

  // 2. Identificar ações fisioterapêuticas presentes
  const detectedActions: string[] = [];
  for (const action of CLINICAL_ACTIONS) {
    const normAction = normalizeText(action);
    if (normalized.includes(normAction)) {
      detectedActions.push(action);
    }
  }

  // 3. Identificar patologias presentes
  const detectedPathologies: string[] = [];
  for (const pathology of PATHOLOGY_KEYWORDS) {
    const normPath = normalizeText(pathology);
    if (normalized.includes(normPath)) {
      detectedPathologies.push(pathology);
    }
  }

  const queries: string[] = [];

  // Se identificamos região anatômica
  if (detectedRegions.length > 0) {
    const primaryRegion = detectedRegions[0];

    // Se temos ações específicas citadas no texto, combinamos com a região
    if (detectedActions.length > 0) {
      for (const action of detectedActions.slice(0, 3)) {
        queries.push(`${action} ${primaryRegion}`);
      }
    } else {
      // Padrões canônicos de reabilitação fisioterapêutica para a região
      queries.push(`mobilização de ${primaryRegion}`);
      queries.push(`fortalecimento de ${primaryRegion}`);
      queries.push(`propriocepção de ${primaryRegion}`);
    }

    // Se temos patologia específica, adicionar consulta contextual
    if (detectedPathologies.length > 0) {
      const primaryPath = detectedPathologies[0];
      queries.push(`exercício para ${primaryPath} de ${primaryRegion}`);
    }
  } else if (detectedActions.length > 0) {
    // Caso raro: protocolo focado em ação geral (ex.: "estabilização central / core")
    for (const action of detectedActions.slice(0, 3)) {
      queries.push(action);
    }
  }

  // Deduplicar e limitar a no máximo 4 consultas concisas
  const uniqueQueries = Array.from(new Set(queries.map((q) => q.trim())))
    .filter((q) => q.length > 3)
    .slice(0, 4);

  return uniqueQueries;
}
