"""Seed 32 verified PMC open-access physiotherapy papers into FisioFlow wiki.
Creates bilingual original-abstract/PT-BR pages and papers records. Does not claim R2 upload.
"""
from __future__ import annotations
import json, re, time, urllib.parse, urllib.request
from pathlib import Path

ORG = "00000000-0000-0000-0000-000000000001"
AUTHOR = "4a383769-d85b-4613-bace-b1d4530bac03"
ROOT = Path(r"C:/Users/rafal/Documents/PROJETOS PROGRAMACAO/FISIOFLOW/fisioflow-51658291")
OUT_SQL = ROOT / "scripts" / "seed_32_open_access_articles.sql"
OUT_MANIFEST = ROOT / "artifacts" / "open-access-physio-32-manifest.json"

# 32 records: with the pre-existing 18 evidence pages, this makes 50 articles total.
# The two omitted candidates were duplicates of existing topics (TKA and hamstring rehabilitation).
SELECTION = {
  "fisioterapia-ortopedica": [
    "PMC8432114", "PMC8458083", "PMC7745103", "PMC10611995", "PMC5795289", "PMC7606577",
    "PMC8343092", "PMC11420712", "PMC10409676", "PMC7406028", "PMC10858207", "PMC3080334",
  ],
  "fisioterapia-esportiva": [
    "PMC7982922", "PMC8634001", "PMC5930290", "PMC9778585", "PMC10781021", "PMC10657019",
    "PMC10792684", "PMC5112179",
  ],
  "fisioterapia-pos-operatoria-ortopedica": [
    "PMC12942418", "PMC12085949", "PMC11658508", "PMC8273721", "PMC8161237", "PMC7874382",
    "PMC6825510", "PMC7026225", "PMC5215510", "PMC5487693", "PMC4378993", "PMC1766476",
  ],
}

def get_json(url: str, params: dict) -> dict:
    query = urllib.parse.urlencode(params)
    req = urllib.request.Request(url + "?" + query, headers={"User-Agent": "FisioFlowEvidenceBot/1.0 (research; contact=clinic)"})
    with urllib.request.urlopen(req, timeout=45) as r:
        return json.loads(r.read().decode("utf-8"))

def translate(text: str) -> str:
    """Google Translate public endpoint; falls back to source text on network error."""
    if not text.strip(): return ""
    # One request per abstract keeps the bulk job bounded; split only above URL-safe size.
    chunks = [text[i:i + 3500] for i in range(0, len(text), 3500)]
    out = []
    for chunk in chunks:
        try:
            data = get_json("https://translate.googleapis.com/translate_a/single", {
                "client":"gtx", "sl":"en", "tl":"pt", "dt":"t", "q":chunk,
            })
            out.append("".join(x[0] for x in data[0] if x and x[0]))
        except Exception:
            out.append("[Tradução automática indisponível; consulte o original.] " + chunk)
    return "\n\n".join(out)

def clean(s: str | None) -> str:
    return re.sub(r"\s+", " ", s or "").strip()

def slugify(title: str, pmid: str) -> str:
    s = title.lower()
    s = s.encode("ascii", "ignore").decode()
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    return ("oa-" + s[:290].rstrip("-") + "-pmid-" + pmid)[:345]

def q(value: str | None) -> str:
    return "'" + (value or "").replace("'", "''") + "'"

def arr(values: list[str]) -> str:
    return "ARRAY[" + ",".join(q(x) for x in values) + "]::text[]"

def cc_license(pmcid: str) -> tuple[str, str]:
    try:
        req = urllib.request.Request(f"https://www.ebi.ac.uk/europepmc/webservices/rest/{pmcid}/fullTextXML", headers={"User-Agent":"FisioFlowEvidenceBot/1.0"})
        with urllib.request.urlopen(req, timeout=45) as r: xml = r.read().decode("utf-8", "ignore")
        urls = re.findall(r"https?://creativecommons\.org/licenses/[^\"<> ]+", xml, re.I)
        text = re.sub(r"<[^>]+>", " ", " ".join(re.findall(r"<license-p[^>]*>(.*?)</license-p>", xml, re.S|re.I)))
        return (urls[0] if urls else "Open access in PMC; verify reuse terms at source", clean(text)[:800])
    except Exception as e:
        return ("Open access in PMC; license retrieval failed", str(e))

all_ids = [(category, p) for category, ps in SELECTION.items() for p in ps]
records = []
for category, pmcid in all_ids:
    data = get_json("https://www.ebi.ac.uk/europepmc/webservices/rest/search", {
        "query": "PMCID:" + pmcid, "format":"json", "resultType":"core", "pageSize":1,
    })
    r = data["resultList"]["result"][0]
    title, abstract = clean(r.get("title")), clean(r.get("abstractText"))
    pmid, doi = r.get("pmid") or "", r.get("doi") or ""
    authors = clean(r.get("authorString"))
    lic_url, lic_text = cc_license(pmcid)
    translated = translate(abstract)
    slug = slugify(title, pmid)
    evidence_type = clean(r.get("pubType")) or "Estudo revisado por pares"
    normalized_type = "meta_analysis" if any(t in evidence_type.lower() for t in ("meta-analysis", "meta analysis")) else ("review" if "review" in evidence_type.lower() else ("randomized_controlled" if any(t in title.lower() + " " + abstract.lower() for t in ("randomized", "randomised", "randomized controlled")) else "other"))
    source = f"https://pmc.ncbi.nlm.nih.gov/articles/{pmcid}/"
    doi_url = f"https://doi.org/{doi}" if doi else ""
    tags = ["artigo-cientifico", "acesso-aberto", "pubmed", "pmc", "nivel-ouro", category]
    content = f"""# {title}

> **Evidência:** {evidence_type}  
> **Acesso aberto:** [PMC {pmcid}]({source})  
> **Licença / direitos:** {lic_url}

## Referência

- **Autores:** {authors}
- **Periódico:** {clean(r.get('journalTitle'))}
- **Ano:** {r.get('pubYear') or ''}
- **PMID:** [{pmid}](https://pubmed.ncbi.nlm.nih.gov/{pmid}/)
- **PMCID:** [{pmcid}]({source})
- **DOI:** [{doi}]({doi_url})

## Versão original — abstract em inglês

{abstract}

## Tradução PT-BR — abstract

{translated}

## Aplicação clínica

Use esta síntese como apoio à decisão clínica; confira população, intervenção, desfechos e limitações no texto integral antes de aplicar ao paciente.

## Arquivo e acesso

- **Texto original de acesso aberto:** [abrir no PubMed Central]({source})
- **Registro PubMed:** [PMID {pmid}](https://pubmed.ncbi.nlm.nih.gov/{pmid}/)
- **Licença:** {lic_text or lic_url}
- **Nota de direitos:** o sistema registra a fonte aberta e sua licença. Arquivos integrais e traduções integrais só devem ser redistribuídos quando a licença permitir tal uso; este registro contém a tradução do abstract e links oficiais verificáveis.
"""
    records.append({
        "category":category, "pmcid":pmcid, "pmid":pmid, "doi":doi, "title":title,
        "abstract":abstract, "abstract_ptbr":translated, "authors":authors, "journal":clean(r.get("journalTitle")),
        "year":r.get("pubYear") or "", "evidence_type":evidence_type, "normalized_type":normalized_type, "license_url":lic_url,
        "license_text":lic_text, "source_url":source, "slug":slug, "tags":tags, "content":content,
    })

OUT_MANIFEST.parent.mkdir(parents=True, exist_ok=True)
OUT_MANIFEST.write_text(json.dumps(records, ensure_ascii=False, indent=2), encoding="utf-8")

sql = ["BEGIN;"]
for x in records:
    authors_json = json.dumps([a.strip() for a in re.split(r";|,", x['authors']) if a.strip()], ensure_ascii=False)
    sql.append(f"""
INSERT INTO wiki_pages (id, slug, title, content, icon, category, tags, is_published, is_public, patient_visible, version, organization_id, created_by, updated_by, created_at, updated_at)
VALUES (gen_random_uuid(), {q(x['slug'])}, {q(x['title'])}, {q(x['content'])}, '📚', {q(x['category'])}, {arr(x['tags'])}, true, true, false, 1, {q(ORG)}::uuid, {q(AUTHOR)}, {q(AUTHOR)}, now(), now())
ON CONFLICT (slug) DO UPDATE SET title=EXCLUDED.title, content=EXCLUDED.content, category=EXCLUDED.category, tags=EXCLUDED.tags, updated_by=EXCLUDED.updated_by, updated_at=now();

INSERT INTO papers (id, organization_id, pmid, doi, title, abstract, authors, journal, pub_date, study_type, url, embedding_status, created_by, created_at, updated_at)
SELECT gen_random_uuid(), {q(ORG)}::uuid, {q(x['pmid'])}, {q(x['doi'])}, {q(x['title'])}, {q(x['abstract'])}, {q(authors_json)}::jsonb, {q(x['journal'])}, {q(x['year'])}, {q(x['normalized_type'])}, {q(x['source_url'])}, 'pending', {q(AUTHOR)}, now(), now()
WHERE NOT EXISTS (SELECT 1 FROM papers WHERE organization_id={q(ORG)}::uuid AND pmid={q(x['pmid'])});
""")
sql.append("COMMIT;")
OUT_SQL.write_text("\n".join(sql), encoding="utf-8")

# Extend the master evidence index once, with the 32 verified OA records.
index_lines = ["\n\n---\n\n## Coleção adicional — 32 artigos de acesso aberto (PMC)\n", "> Cada página contém referência, abstract original em inglês, tradução PT-BR do abstract, licença e links oficiais.\n"]
for category in ("fisioterapia-ortopedica", "fisioterapia-esportiva", "fisioterapia-pos-operatoria-ortopedica"):
    label = {"fisioterapia-ortopedica":"Fisioterapia Ortopédica", "fisioterapia-esportiva":"Fisioterapia Esportiva", "fisioterapia-pos-operatoria-ortopedica":"Fisioterapia Pós-Operatória Ortopédica"}[category]
    index_lines.append(f"\n### {label}\n")
    for r in (r for r in records if r['category'] == category):
        index_lines.append(f"- **[{r['title']}](wiki:{r['slug']})** — [{r['pmcid']}]({r['source_url']}) · {r['year']}\n")
index_block = "".join(index_lines)
index_sql = f"""UPDATE wiki_pages
SET content = content || {q(index_block)}, updated_at = now(), updated_by = {q(AUTHOR)}
WHERE organization_id = {q(ORG)}::uuid
  AND slug = 'indice-artigos-cientificos-nivel-ouro'
  AND content NOT LIKE '%## Coleção adicional — 32 artigos de acesso aberto (PMC)%';\n"""
(ROOT / "scripts" / "append_oa_index.sql").write_text(index_sql, encoding="utf-8")
print(json.dumps({"records":len(records), "manifest":str(OUT_MANIFEST), "sql":str(OUT_SQL), "index_sql": str(ROOT / 'scripts' / 'append_oa_index.sql')}, ensure_ascii=False))
