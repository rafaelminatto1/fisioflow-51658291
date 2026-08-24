import type { WikiPage } from '@/types/wiki';

export const EVIDENCE_ROOT_SLUG = 'trilhas-evidencia-fisioterapia';

/**
 * Ordem preferencial das trilhas ja consolidadas. NAO e a lista de quais
 * existem: a deteccao e por convencao de slug (ver `isTrailSlug`). Uma trilha
 * fora desta lista continua aparecendo, so que depois destas.
 *
 * Antes esta constante decidia o que existia, e uma trilha real de vocês
 * ("trilha-dor-inguinal-isquiotibiais", com conteudo) ficava invisivel na wiki
 * por nao estar aqui.
 */
export const EVIDENCE_TRAIL_ORDER = [
  'trilha-lca-retorno-esporte',
  'trilha-artroplastia-joelho-quadril',
  'trilha-ombro-ortopedico-pos-operatorio',
  'trilha-tornozelo-aquiles-instabilidade',
] as const;

export const EVIDENCE_PROTOCOL_ORDER = [
  'protocolo-lca-retorno-esporte',
  'protocolo-artroplastia-joelho-quadril',
  'protocolo-ombro-ortopedico-pos-operatorio',
  'protocolo-tornozelo-aquiles-instabilidade',
] as const;

const ORDEM_CONHECIDA: string[] = [
  EVIDENCE_ROOT_SLUG,
  ...EVIDENCE_TRAIL_ORDER,
  ...EVIDENCE_PROTOCOL_ORDER,
];

export function isTrailSlug(slug: string): boolean {
  return slug.startsWith('trilha-');
}

export function isProtocolSlug(slug: string): boolean {
  return slug.startsWith('protocolo-');
}

/** Paginas da arvore de evidencia saem do acervo geral para nao duplicar. */
export function isEvidencePage(page: Pick<WikiPage, 'slug'>): boolean {
  const slug = page.slug ?? '';
  return slug === EVIDENCE_ROOT_SLUG || isTrailSlug(slug) || isProtocolSlug(slug);
}

function getOrderIndex(slug: string): number {
  const index = ORDEM_CONHECIDA.indexOf(slug);
  // Trilhas novas vao para o fim, em ordem alfabetica entre si.
  return index === -1 ? Number.MAX_SAFE_INTEGER : index;
}

export function sortEvidencePages<T extends Pick<WikiPage, 'slug'>>(pages: T[]): T[] {
  return [...pages].sort((left, right) => {
    const diff = getOrderIndex(left.slug) - getOrderIndex(right.slug);
    return diff !== 0 ? diff : left.slug.localeCompare(right.slug);
  });
}

export type EvidenceTrailNode = {
  trail: WikiPage;
  protocols: WikiPage[];
};

export function getEvidenceTree(pages: WikiPage[]): {
  root: WikiPage | null;
  trails: EvidenceTrailNode[];
} {
  const bySlug = new Map(pages.map((page) => [page.slug, page]));
  const root = bySlug.get(EVIDENCE_ROOT_SLUG) ?? null;

  const trailPages = sortEvidencePages(pages.filter((page) => isTrailSlug(page.slug ?? '')));

  const trails = trailPages.map((trail) => {
    const byParent = pages.filter((page) => page.parent_id === trail.id && isEvidencePage(page));

    // Fallback por convencao de slug: os protocolos seeded vieram com
    // parent_id nulo, o que os tornava inalcancaveis na UI (nao apareciam sob
    // a trilha nem no acervo, ja que isEvidencePage os filtra de la).
    const pairedSlug = trail.slug.replace(/^trilha-/, 'protocolo-');
    const bySlugPair =
      pairedSlug === trail.slug
        ? []
        : pages.filter(
            (page) =>
              page.slug === pairedSlug && !byParent.some((existing) => existing.id === page.id)
          );

    return { trail, protocols: sortEvidencePages([...byParent, ...bySlugPair]) };
  });

  return { root, trails };
}
