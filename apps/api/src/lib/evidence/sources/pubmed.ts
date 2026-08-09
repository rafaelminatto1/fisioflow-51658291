import type { Env } from "../../../types/env";
import type { EvidenceArticle, SearchParams } from "../types";
import { eutilsFetch } from "../ncbiClient";

export function buildTerm(p: SearchParams): string {
  const parts: string[] = [];
  if (p.q && p.q.length >= 3) {
    parts.push(p.q);
  } else {
    for (const t of [p.p, p.i, p.c, p.o]) {
      if (t && t.length >= 3) parts.push(t);
    }
  }
  let term = parts.join(" AND ");
  if (p.type) term += ` AND ${p.type}[Publication Type]`;
  if (p.from || p.to) {
    const from = p.from ?? "1900";
    const to = p.to ?? "3000";
    term += ` AND ${from}:${to}[dp]`;
  }
  return term;
}

export function normalizeSummary(entry: any): EvidenceArticle {
  const ids: any[] = entry.articleids ?? [];
  const doi = ids.find((i) => i.idtype === "doi")?.value ?? null;
  const pmc = ids.find((i) => i.idtype === "pmc")?.value ?? null;
  const pmid = String(entry.uid);

  let uspProxyUrl = `https://ezp.usp.br/login?url=${encodeURIComponent(`https://pubmed.ncbi.nlm.nih.gov/${pmid}/`)}`;
  if (doi) {
    uspProxyUrl = `https://doi-org.ezp.usp.br/${encodeURIComponent(doi)}`;
  }

  return {
    pmid,
    doi,
    source: "pubmed",
    title: entry.title ?? "",
    abstract: null,
    authors: (entry.authors ?? []).map((a: any) => a.name).filter(Boolean),
    journal: entry.fulljournalname ?? entry.source ?? null,
    pubDate: entry.pubdate ?? null,
    mesh: [],
    pmcId: pmc,
    oaStatus: pmc ? "open" : "unknown",
    studyType: null,
    url: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`,
    uspProxyUrl,
    raw: entry,
  };
}

const XML_ENTITIES: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&apos;": "'", "&#39;": "'" };

function decodeXmlEntities(s: string): string {
  return s.replace(/&(?:amp|lt|gt|quot|apos|#39);/g, (m) => XML_ENTITIES[m] ?? m);
}

/**
 * Extrai abstracts do XML do efetch (rettype=abstract). Sem DOMParser no workerd,
 * o parse é por regex sobre a estrutura estável PubmedArticle > PMID + AbstractText.
 */
export function parseEfetchAbstracts(xml: string): Record<string, string> {
  const out: Record<string, string> = {};
  const articles = xml.match(/<PubmedArticle[\s\S]*?<\/PubmedArticle>/g) ?? [];
  for (const block of articles) {
    const pmid = block.match(/<PMID[^>]*>(\d+)<\/PMID>/)?.[1];
    if (!pmid) continue;
    const sections: string[] = [];
    for (const m of block.matchAll(/<AbstractText([^>]*)>([\s\S]*?)<\/AbstractText>/g)) {
      const label = m[1].match(/Label="([^"]+)"/)?.[1];
      const text = decodeXmlEntities(m[2].replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
      if (!text) continue;
      sections.push(label ? `${label}: ${text}` : text);
    }
    if (sections.length > 0) out[pmid] = sections.join("\n");
  }
  return out;
}

async function fetchEuropePMC(query: string, limit: number = 10): Promise<EvidenceArticle[]> {
  try {
    const url = `https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${encodeURIComponent(query)}&format=json&pageSize=${limit}`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = (await res.json()) as any;
    const resultList = data?.resultList?.result ?? [];

    return resultList.map((item: any) => {
      const pmid = item.pmid ? String(item.pmid) : String(item.id ?? Date.now());
      const doi = item.doi ?? null;
      let uspProxyUrl = `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`;
      if (doi) {
        uspProxyUrl = `https://doi-org.ezp.usp.br/${encodeURIComponent(doi)}`;
      } else if (item.pmid) {
        uspProxyUrl = `https://ezp.usp.br/login?url=${encodeURIComponent(`https://pubmed.ncbi.nlm.nih.gov/${pmid}/`)}`;
      }

      return {
        pmid,
        doi,
        source: "europepmc" as const,
        title: item.title ?? "",
        abstract: item.abstractText ?? null,
        authors: item.authorString ? item.authorString.split(", ") : [],
        journal: item.journalTitle ?? null,
        pubDate: item.pubYear ? String(item.pubYear) : null,
        mesh: [],
        pmcId: item.pmcid ?? null,
        oaStatus: item.isOpenAccess === "Y" ? ("open" as const) : ("unknown" as const),
        studyType: null,
        url: `https://europepmc.org/article/MED/${pmid}`,
        uspProxyUrl,
        raw: item,
      };
    });
  } catch (e) {
    console.error("[evidence] EuropePMC fallback search failed", e);
    return [];
  }
}

export async function searchPubmed(env: Env, p: SearchParams): Promise<EvidenceArticle[]> {
  const sort = p.sort === "date" ? "pub_date" : "relevance";

  // Tier 1: Strict Search with buildTerm
  let term = buildTerm(p);
  let esearch = await eutilsFetch<any>(env, "esearch.fcgi", {
    db: "pubmed", term, retmax: p.limit, retmode: "json", sort,
  });
  let ids: string[] = esearch?.esearchresult?.idlist ?? [];

  // Tier 2: Broad Keyword Fallback if Tier 1 returned 0 results
  if (ids.length === 0 && (p.type || p.q)) {
    const broadTerm = p.q || [p.p, p.i, p.c, p.o].filter(Boolean).join(" AND ");
    if (broadTerm) {
      esearch = await eutilsFetch<any>(env, "esearch.fcgi", {
        db: "pubmed", term: broadTerm, retmax: p.limit, retmode: "json", sort,
      });
      ids = esearch?.esearchresult?.idlist ?? [];
    }
  }

  // Tier 3: EuropePMC REST API Fallback if PubMed returns 0 results
  if (ids.length === 0) {
    const query = p.q || [p.p, p.i, p.c, p.o].filter(Boolean).join(" ");
    if (query) {
      return fetchEuropePMC(query, p.limit);
    }
    return [];
  }

  const esummary = await eutilsFetch<any>(env, "esummary.fcgi", {
    db: "pubmed", id: ids.join(","), retmode: "json",
  });

  let abstracts: Record<string, string> = {};
  try {
    const xml = await eutilsFetch<string>(
      env, "efetch.fcgi",
      { db: "pubmed", id: ids.join(","), rettype: "abstract", retmode: "xml" },
      { raw: true },
    );
    abstracts = parseEfetchAbstracts(xml);
  } catch (e) {
    console.error("[evidence] efetch abstracts failed", e);
  }

  const result = esummary?.result ?? {};
  return ids
    .map((id) => {
      const art = normalizeSummary(result[id]);
      return { ...art, abstract: abstracts[id] ?? null };
    })
    .filter((a) => a.title);
}
