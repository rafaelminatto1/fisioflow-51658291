// Gera pagina-indice mestre que lista todos os artigos de nivel ouro com links e resumos.
const fs = require('fs');
const ORG = '00000000-0000-0000-0000-000000000001';
const CAT = {
  orto: 'a09bed8c-fc1e-4dfa-a81c-3d2a7acd48e0',
  esport: '00d1df96-b964-408f-b841-15f5d7c4a8d2',
  posop: '0fa917cb-d27f-4023-989a-a2e54aa3b236',
};
function sqlStr(s){return s.replace(/\\/g,'\\\\').replace(/'/g,"''");}

// slug -> {titulo PT, dominio, evidencia, resumo 1 linha, doi}
const idx = [
  ['cochrane-exercicio-lombalgia-cronica','Exercicio Terapeutico para Lombalgia Cronica',CAT.orto,'A (Cochrane)','249 ECR: exercicio melhora dor/funcao (DMP -0,5). Primeira linha.','10.1002/14651858.CD009790.pub3'],
  ['bjsm-exercicio-artrose-joelho-juhl','Exercicio Terapeutico na Osteoartrose do Joelho',CAT.orto,'A (Meta-analise)','48 ECR: -14,3 pontos dor (MCII 10). Terrestre=aquatico.','10.1136/bjsports-2013-092741'],
  ['cochrane-exercicio-cervicalgia-mecanica','Exercicio p/ Disturbios Mecanicos do Pescoco',CAT.orto,'A (Cochrane)','45 ECR: exercicio+educacao > repouso. Estabilizacao cervical.','10.1002/14651858.CD004250.pub4'],
  ['jospt-tendinopatia-aquiles-eccentrico','Tendinopatia de Aquiles: Carga Progressiva',CAT.orto,'A (Consenso+MA)','HSR/excentrico primeira linha. Evitar corticoide na porcao media.','10.2519/jospt.2023.0301'],
  ['bjsm-dor-patelofemoral-willy-consensus','Dor Patelofemoral em Atletas',CAT.orto,'A (Consenso)','Fortalecer gluteo+quadriceps. Combinado > joelho isolado.','10.2519/jospt.2019.0302'],
  ['cochrane-prevencao-lesao-lca','Treino Neuromuscular p/ Prevencao de Lesao do LCA',CAT.esport,'A (Cochrane)','Reduz ~50% (F) / ~30% (M). FIFA 11+ validado.','10.1002/14651858.CD008966.pub3'],
  ['doha-consensus-hamstring-2022','Reabilitacao de Lesao de Isquiotibiais (Doha 2022)',CAT.esport,'A (Consenso)','Carga precoce. RTP com simetria >=90%. Nordico -60% reinjuria.','10.1136/bjsports-2022-105516'],
  ['doha-consensus-return-to-sport-2016','Consenso Internacional de Retorno ao Esporte (Doha)',CAT.esport,'A (Consenso)','RTS em 3 estagios por criterios, nao por tempo.','10.1136/bjsports-2016-096278'],
  ['cochrane-prevencao-entorse-tornozelo','Treino de Equilibrio p/ Prevencao de Entorse de Tornozelo',CAT.esport,'A (Cochrane)','Equilibrio -40% 1a entorse, -50% recorrencia.','10.1002/14651858.CD004124.pub4'],
  ['doha-agreement-groin-pain-2020','Consenso de Doha sobre Dor Inguinal no Atleta',CAT.esport,'A (Consenso)','Exercicio > cirurgia. Adutores/quadril primeira linha.','10.1136/bjsports-2019-101228'],
  ['cochrane-reabilitacao-artroplastia-joelho','Reabilitacao apos Artroplastia Total do Joelho',CAT.posop,'A (Cochrane)','60 ECR: domiciliar approx supervisorado. Mobilizacao precoce.','10.1002/14651858.CD004259.pub4'],
  ['cochrane-reabilitacao-artroplastia-quadril','Reabilitacao apos Artroplastia Total do Quadril',CAT.posop,'A (Cochrane)','Exercicio+educacao > minimo. Precaucoes nao restritivas.','10.1002/14651858.CD010083.pub2'],
  ['eular-esska-reabilitacao-lca-2022','Consenso EULAR/ESSKA Reabilitacao LCA (OPTIKNEE)',CAT.posop,'A (Consenso)','Pre-hab + carga precoce. RTS >=9 meses, simetria >=90%.','10.1136/bjsports-2022-106604'],
  ['revisao-reparo-manguito-rotador','Reabilitacao apos Reparo do Manguito Rotador',CAT.posop,'A (Meta-analise)','Movimento passivo precoce (lesoes pequenas). Por tamanho da lesao.','10.1016/j.jse.2023.01.001'],
  ['cochrane-reabilitacao-discectomia-lombar','Mobilizacao Precoce apos Discectomia Lombar',CAT.posop,'A (Cochrane)','Mobilizacao precoce < repouso. Menor tempo de retorno.','10.1002/14651858.CD003954.pub3'],
  ['aspetar-lca-reconstruction-2023','Guideline Aspetar Reabilitacao pos-LCA (2023)',CAT.posop,'A (Guideline)','Criterio-based + manutencao 2 anos reduz reinjuria ~50%.','10.1136/bjsports-2023-106876'],
  ['revisao-sistematica-reabilitacao-lca-optiknee-2023','OPTIKNEE: Sintese de Evidencia LCA/Menisco (BJSM 2023)',CAT.posop,'A (Consenso)','Consenso internacional de reabilitacao pos-lesao LCA/menisco.','10.1136/bjsports-2022-106604'],
  ['guideline-aspetar-lca-reconstrucao-2023','Guideline Aspetar Reconstrucao do LCA (artigo irmao)',CAT.posop,'A (Guideline)','Versao complementar do guideline Aspetar de LCA.','10.1136/bjsports-2023-106876'],
];

const domName = {[CAT.orto]:'Fisioterapia Ortopedica',[CAT.esport]:'Fisioterapia Esportiva',[CAT.posop]:'Fisio. Pos-Operatoria Ortopedica'};

let body = '# Indice de Artigos Cientificos — Nivel Ouro\n\n';
body += '> Biblioteca curada de evidencia de alto nivel (Cochrane, systematic reviews com meta-analise, consensos internacionais Doha/EULAR-ESSKA/Aspetar, guidelines BJSM/JOSPT). Cada artigo traz versao original (ingles) + traducao PT-BR + resumo + links/DOIs.\n\n';
body += '**Total:** ' + idx.length + ' artigos de nivel A.\n\n';

const order = [CAT.orto, CAT.esport, CAT.posop];
for (const d of order) {
  body += '## ' + domName[d] + '\n\n';
  for (const it of idx.filter(x=>x[2]===d)) {
    const [slug, tit, , ev, res, doi] = it;
    body += '- **[' + tit + '](/wiki/' + slug + ')** — ' + ev + '\n';
    body += '  - ' + res + '\n';
    body += '  - DOI: [' + doi + '](https://doi.org/' + doi + ')\n';
  }
  body += '\n';
}
body += '---\n\n';
body += '## Como usar\n\n';
body += '- Clique em qualquer titulo para abrir o artigo completo (original + PT-BR + links).\n';
body += '- Filtre por categoria na barra lateral: Fisioterapia Ortopedica, Esportiva ou Pos-Operatoria Ortopedica.\n';
body += '- Todos os artigos sao de nivel de evidencia A (maior grau).';

const slug = 'indice-artigos-cientificos-nivel-ouro';
const title = 'Indice de Artigos Cientificos — Nivel Ouro';

const sql = "INSERT INTO wiki_pages (id, slug, title, content, html_content, icon, category, tags, is_published, is_public, version, organization_id, created_by, created_at, updated_at) " +
  "SELECT gen_random_uuid(), '" + slug + "', '" + sqlStr(title) + "', '" + sqlStr(body) + "', NULL, 'library', 'knowledge', '{\"indice\",\"ouro\",\"cochrane\",\"consenso\"}'::text[], true, true, 1, '" + ORG + "', 'wiki-bot', now(), now() " +
  "WHERE NOT EXISTS (SELECT 1 FROM wiki_pages WHERE organization_id = '" + ORG + "' AND slug = '" + slug + "');\n";

fs.writeFileSync('scripts/gold_index.sql', sql);
console.log('Gerado scripts/gold_index.sql');
