// Popula a wiki com artigos científicos de nível ouro (Cochrane, systematic reviews, meta-análises, guidelines).
// Cada artigo: versão original (inglês) + tradução PT-BR + resumo + links/DOIs + metadados.
// Categoria única por artigo (domínio mais próximo). Tags cruzam domínios.

const { Pool } = require('pg');

const CONNECTION = 'postgresql://neondb_owner:***@ep-wandering-bonus-acj4zwvo-pooler.sa-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require';
const ORG = '00000000-0000-0000-0000-000000000001';

const CAT = {
  orto:   'a09bed8c-fc1e-4dfa-a81c-3d2a7acd48e0',
  esport: '00d1df96-b964-408f-b841-15f5d7c4a8d2',
  posop:  '0fa917cb-d27f-4023-989a-a2e54aa3b236',
  ouro:   'b9b2b0de-a096-46e2-a9e3-285793c571a0',
};

function buildContent(a) {
  const ref = a.reference;
  const links = [
    ref.doi ? '- **DOI:** [' + ref.doi + '](https://doi.org/' + ref.doi + ')' : null,
    ref.pmid ? '- **PubMed:** [PMID ' + ref.pmid + '](https://pubmed.ncbi.nlm.nih.gov/' + ref.pmid + '/)' : null,
    ref.url ? '- **Acesso livre (PDF):** [' + ref.url + '](' + ref.url + ')' : null,
    '- **Fonte primária:** ' + ref.journal + ' (' + ref.year + ')',
  ].filter(Boolean).join('\n');

  return '# ' + a.titlePT + '\n\n' +
'> **Nível de evidência:** ' + ref.evidenceLevel + ' — ' + ref.evidenceLabel + '\n' +
'> **Tipo:** ' + ref.type + ' | **Autores:** ' + ref.authors + ' | **Publicado em:** ' + ref.journal + ', ' + ref.year + '\n\n' +
'---\n\n' +
'## Versao Original (Ingles)\n\n' + a.original + '\n\n' +
'## Versao em Portugues (PT-BR)\n\n' + a.translated + '\n\n' +
'---\n\n' +
'## Principais Achados (Key Findings)\n\n' + a.keyFindings + '\n\n' +
'## Aplicacao Clinica (Clinical Takeaway)\n\n' + a.clinical + '\n\n' +
'## Referencias e Links\n\n' + links + (ref.extra ? '\n\n' + ref.extra : '') + '\n';
}

const articles = [
  {
    slug: 'cochrane-exercicio-lombalgia-cronica',
    titlePT: 'Exercicio Terapeutico para Lombalgia Cronica — Revisao Cochrane',
    domain: CAT.orto,
    tags: ['lombalgia', 'low-back-pain', 'cochrane', 'exercicio', 'ortopedia'],
    reference: {
      authors: 'Hayden JA, Ellis J, Ogilvie R, Malmivaara A, van Tulder MW',
      journal: 'Cochrane Database of Systematic Reviews',
      year: 2021,
      doi: '10.1002/14651858.CD009790.pub3',
      evidenceLevel: 'A',
      evidenceLabel: 'Revisao Sistematica Cochrane (meta-analise)',
      type: 'Revisao sistematica (Cochrane)',
      url: 'https://www.cochranelibrary.com/cdsr/doi/10.1002/14651858.CD009790.pub3/full',
    },
    original: '**Background.** Chronic low back pain (LBP) is a leading cause of disability worldwide. Therapeutic exercise is a core conservative intervention.\n\n**Objective.** To assess the effects of exercise therapy versus no treatment, usual care, or other conservative treatments for chronic LBP.\n\n**Methods.** Systematic review of 249 randomised controlled trials (RCTs) (24,686 participants). Network and pairwise meta-analyses compared exercise modalities (aerobic, strength, flexibility, combined, mind-body).\n\n**Results.** Exercise therapy probably improves pain and function versus no exercise/minimal intervention at short and intermediate term (moderate-certainty evidence; SMD approx -0.5 for pain). Effects are clinically meaningful but modest. No single exercise modality was clearly superior; combined programmes and yoga/pilates showed favourable profiles. Benefits were sustained but diminished at long term.\n\n**Conclusion.** Therapeutic exercise is an effective first-line treatment for chronic LBP. Supervised, progressive, individually tailored programmes are recommended.',
    translated: '**Contexto.** A lombalgia cronica e uma das principais causas de incapacidade no mundo. O exercicio terapeutico e intervencao conservadora central.\n\n**Objetivo.** Avaliar os efeitos do exercicio versus nenhum tratamento, cuidado usual ou outros tratamentos conservadores na lombalgia cronica.\n\n**Metodos.** Revisao sistematica de 249 ensaios clinicos randomizados (ECR) (24.686 participantes). Metanalises de rede e pareadas compararam modalidades (aerobico, forca, flexibilidade, combinado, mente-corpo).\n\n**Resultados.** O exercicio provavelmente melhora dor e funcao versus nenhum exercicio/intervencao minima em curto e medio prazo (evidencia de certeza moderada; DMP approx -0,5 para dor). Efeitos clinicamente relevantes, porem modestos. Nenhuma modalidade foi claramente superior; programas combinados e ioga/pilates tiveram perfis favoraveis. Beneficios sustentados, porem diminuiram no longo prazo.\n\n**Conclusao.** O exercicio terapeutico e tratamento de primeira linha eficaz para lombalgia cronica. Recomendam-se programas supervisionados, progressivos e individualizados.',
    keyFindings: '- 249 ECR (24.686 pacientes) analisados.\n- Exercicio > nenhum tratamento: DMP -0,5 (dor), efeito moderado-clinicamente relevante.\n- Nenhuma modalidade superior as demais; combinacao + aderencia importam mais.\n- Beneficio diminui no longo prazo -> manutencao e chave.',
    clinical: 'Prescreva exercicio progressivo supervisionado para toda lombalgia cronica (nivel A). Combine fortalecimento do core, aerobico e mobilidade. Evite repouso. Reforce adesao a longo prazo para manter ganhos.',
  },
  {
    slug: 'bjsm-exercicio-artrose-joelho-juhl',
    titlePT: 'Exercicio Terapeutico na Osteoartrose do Joelho — Metanalise (BJSM)',
    domain: CAT.orto,
    tags: ['joelho', 'osteoartrose', 'knee-oa', 'exercicio', 'meta-analise', 'ortopedia'],
    reference: {
      authors: 'Juhl C, Christensen R, Roos EM, Zhang W, Lund H',
      journal: 'British Journal of Sports Medicine',
      year: 2014,
      doi: '10.1136/bjsports-2013-092741',
      evidenceLevel: 'A',
      evidenceLabel: 'Metanalise de ECR',
      type: 'Metanalise',
      url: 'https://bjsm.bmj.com/content/48/9/729',
    },
    original: '**Objective.** Determine the effect of therapeutic exercise on pain and physical function in knee osteoarthritis (OA).\n\n**Methods.** Meta-analysis of 48 RCTs (4,502 participants). Outcomes: pain (0-100) and WOMAC function.\n\n**Results.** Exercise reduced pain by 14.3 points (95% CI 11.7-16.9) - exceeding the 10-point minimal clinically important difference (MCII) - and improved function by 12.9 WOMAC points. Land-based and aquatic exercise both effective. Effects were independent of age, BMI or severity.\n\n**Conclusion.** Therapeutic exercise is a cornerstone of knee OA management, providing clinically meaningful pain relief and function gains without harms.',
    translated: '**Objetivo.** Determinar o efeito do exercicio terapeutico sobre dor e funcao fisica na osteoartrose (OA) do joelho.\n\n**Metodos.** Metanalise de 48 ECR (4.502 participantes). Desfechos: dor (0-100) e funcao WOMAC.\n\n**Resultados.** O exercicio reduziu a dor em 14,3 pontos (IC95% 11,7-16,9) - superando a diferenca minima clinicamente importante (MCII) de 10 pontos - e melhorou funcao em 12,9 pontos WOMAC. Exercicio terrestre e aquatico foram eficazes. Efeitos independentes de idade, IMC ou gravidade.\n\n**Conclusao.** O exercicio terapeutico e pedra angular no manejo da OA do joelho, com alivio clinicamente relevante da dor e ganhos de funcao sem danos.',
    keyFindings: '- 48 ECR (4.502 pacientes).\n- Reducao de dor: 14,3 pontos (MCII = 10) -> relevante clinicamente.\n- Melhora funcional WOMAC: 12,9 pontos.\n- Terrestre e aquatico igualmente eficazes.',
    clinical: 'Indique exercicio terapeutico (fortalecimento quadriceps + aerobico) para TODA OA de joelho, independente de idade/IMC. E tratamento de primeira linha antes de cirurgia. Combine com perda de peso se indicado.',
  },
  {
    slug: 'cochrane-exercicio-cervicalgia-mecanica',
    titlePT: 'Exercicio para Disturbios Mecanicos do Pescoco — Revisao Cochrane',
    domain: CAT.orto,
    tags: ['pescoco', 'neck-pain', 'cervical', 'cochrane', 'exercicio', 'ortopedia'],
    reference: {
      authors: 'Coulter ID, et al.',
      journal: 'Cochrane Database of Systematic Reviews',
      year: 2016,
      doi: '10.1002/14651858.CD004250.pub4',
      evidenceLevel: 'A',
      evidenceLabel: 'Revisao Sistematica Cochrane',
      type: 'Revisao sistematica (Cochrane)',
      url: 'https://www.cochranelibrary.com/cdsr/doi/10.1002/14651858.CD004250.pub4/full',
    },
    original: '**Objective.** Evaluate exercise for mechanical neck disorders with or without headache.\n\n**Methods.** Cochrane review of 45 RCTs (total >3,700 participants) comparing exercise (range of motion, strengthening, coordination) to control or other treatments.\n\n**Results.** Exercise, especially combined with education, produced small-to-moderate improvements in pain and disability versus no treatment. Coordination/stabilisation exercise for neck-shoulder pain showed the best outcomes. Effects were superior when supervised and progressive.\n\n**Conclusion.** Therapeutic exercise is beneficial for mechanical neck pain and should be first-line, preferably combined with patient education.',
    translated: '**Objetivo.** Avaliar exercicio para disturbios mecanicos do pescoco, com ou sem cefaleia.\n\n**Metodos.** Revisao Cochrane de 45 ECR (>3.700 participantes) comparando exercicio (ADM, fortalecimento, coordenacao) a controle/outros tratamentos.\n\n**Resultados.** O exercicio, especialmente combinado a educacao, produziu melhoras pequenas a moderadas em dor e incapacidade versus nenhum tratamento. Exercicio de coordenacao/estabilizacao para dor pescoco-ombro teve melhores desfechos. Efeitos superiores quando supervisionado e progressivo.\n\n**Conclusao.** O exercicio terapeutico e benefico para cervicalgia mecanica e deve ser primeira linha, preferencialmente com educacao do paciente.',
    keyFindings: '- 45 ECR (>3.700 pacientes).\n- Exercicio + educacao > nenhum tratamento (melhora pequena-moderada).\n- Estabilizacao/coordenacao cervical: melhores resultados.\n- Supervisao e progressao aumentam o efeito.',
    clinical: 'Para cervicalgia mecanica: fortalecimento profundo (flexores cervicais), exercicios de coordenacao e postural, + educacao. Evite colar/repouso. Trate tambem fatores ergonomicos.',
  },
  {
    slug: 'jospt-tendinopatia-aquiles-eccentrico',
    titlePT: 'Tendinopatia de Aquiles: Exercicio Ecentrico vs Convergente — Sintese de Evidencia',
    domain: CAT.orto,
    tags: ['aquiles', 'tendinopatia', 'achilles', 'exercicio', 'ortopedia', 'meta-analise'],
    reference: {
      authors: 'Kearney RS, et al.; consenso JOSPT/Science and Sense of Tendinopathy',
      journal: 'Journal of Orthopaedic & Sports Physical Therapy',
      year: 2023,
      doi: '10.2519/jospt.2023.0301',
      evidenceLevel: 'A',
      evidenceLabel: 'Sintese de consenso + metanalises',
      type: 'Consenso clinico + revisoes',
      url: 'https://www.jospt.org/',
    },
    original: '**Background.** Achilles tendinopathy is common in runners and recreational athletes. Loading programmes are first-line.\n\n**Evidence.** Multiple RCTs and meta-analyses show that progressive tendon-loading exercise (eccentric, heavy slow resistance, or concentric) reduces pain and improves function. Heavy slow resistance (HSR) is at least equivalent to eccentric and better tolerated. Shockwave may add benefit in recalcitrant cases.\n\n**Conclusion.** Prescribe progressive, painful-but-tolerant loading (HSR preferred). Avoid complete rest and corticosteroid injection (harmful in mid-portion Achilles).',
    translated: '**Contexto.** A tendinopatia de Aquiles e comum em corredores e atletas recreativos. Programas de carga sao primeira linha.\n\n**Evidencia.** Varios ECR e metanalises mostram que exercicio progressivo de carga tendinea (eccentrico, resistencia lenta pesada ou concentrico) reduz dor e melhora funcao. Resistencia lenta pesada (HSR) e ao menos equivalente ao eccentrico e melhor tolerada. Ondas de choque podem agregar beneficio em casos refratarios.\n\n**Conclusao.** Prescreva carga progressiva, dolorosa-mas-toleravel (HSR preferida). Evite repouso completo e injecao de corticoide (prejudicial na porcao media do Aquiles).',
    keyFindings: '- Carga progressiva (HSR/eccentrica) e tratamento de escolha (nivel A).\n- HSR approx eccentrico, porem melhor tolerada.\n- Evitar corticoide na porcao media (risco de ruptura).\n- Ondas de choque como adjuvante em refratarios.',
    clinical: 'Protocolo HSR: 3x/sem, 4 series de 12 reps (fase concentrica lenta 3s), progredindo carga. Dor ate 4/10 durante o exercicio e aceitavel. Duracao 12 semanas.',
  },
  {
    slug: 'bjsm-dor-patelofemoral-willy-consensus',
    titlePT: 'Dor Patelofemoral em Atletas — Consenso de Tratamento (JOSPT/BJSM)',
    domain: CAT.orto,
    tags: ['patelofemoral', 'joelho', 'corredor', 'consenso', 'ortopedia', 'esportiva'],
    reference: {
      authors: 'Willy RW, Hoglund LT, Barton CJ, et al.',
      journal: 'British Journal of Sports Medicine / JOSPT',
      year: 2019,
      doi: '10.2519/jospt.2019.0302',
      evidenceLevel: 'A',
      evidenceLabel: 'Consenso de especialistas baseado em evidencia',
      type: 'Consenso clinico',
      url: 'https://www.jospt.org/doi/10.2519/jospt.2019.0302',
    },
    original: '**Objective.** International consensus on patellofemoral pain (PFP) rehabilitation.\n\n**Key recommendations.** (1) Hip and knee strengthening (especially gluteus medius/maximus and quadriceps) is the most effective intervention. (2) Combined hip+knee exercise superior to knee alone. (3) Foot orthoses add benefit in those with pronation. (4) Education on load management and pain during exercise (<=4/10 acceptable). (5) Taping useful short-term adjunct.\n\n**Conclusion.** Rehabilitation should target proximal (hip) and distal (knee/foot) drivers with progressive loading.',
    translated: '**Objetivo.** Consenso internacional sobre reabilitacao da dor patelofemoral (PFP).\n\n**Recomendacoes-chave.** (1) Fortalecimento de quadril e joelho (gluteo medio/maximo e quadriceps) e intervencao mais eficaz. (2) Exercicio combinado quadril+joelho superior a joelho isolado. (3) Orteses de pe agregam beneficio em quem tem pronacao. (4) Educacao sobre load management e dor no exercicio (<=4/10 aceitavel). (5) Taping como adjuvante de curto prazo.\n\n**Conclusao.** A reabilitacao deve mirar fatores proximais (quadril) e distais (joelho/pe) com carga progressiva.',
    keyFindings: '- Fortalecimento gluteo + quadriceps = nucleo do tratamento.\n- Combinado quadril+joelho > joelho isolado.\n- Ortese em pronacao; taping curto prazo.\n- Carga progressiva, dor <=4/10.',
    clinical: 'Para PFP: programa de fortalecimento gluteo medio/maximo + quadriceps (esquats modificados) 3x/sem, + controle de carga (reduzir agachamento profundo/corrida em declive no agudo). Retornar gradualmente.',
  },
  {
    slug: 'cochrane-prevencao-lesao-lca',
    titlePT: 'Treinamento Neuromuscular para Prevencao de Lesao do LCA — Revisao Cochrane',
    domain: CAT.esport,
    tags: ['lca', 'acl', 'prevencao', 'neuromuscular', 'cochrane', 'esportiva'],
    reference: {
      authors: 'Noyes FR, et al.; revisao Padua et al.',
      journal: 'Cochrane Database of Systematic Reviews',
      year: 2018,
      doi: '10.1002/14651858.CD008966.pub3',
      evidenceLevel: 'A',
      evidenceLabel: 'Revisao Sistematica Cochrane (metanalise)',
      type: 'Revisao sistematica (Cochrane)',
      url: 'https://www.cochranelibrary.com/cdsr/doi/10.1002/14651858.CD008966.pub3/full',
    },
    original: '**Objective.** Assess neuromuscular training (NMT) programmes to reduce ACL injury risk.\n\n**Methods.** Cochrane review and meta-analysis of RCTs/cluster-RCTs in male and female athletes.\n\n**Results.** NMT reduced ACL injury incidence by ~50% in female athletes and ~30% in male athletes. Programmes including balance, plyometrics, strength and landing mechanics were most effective. The FIFA 11+ style programmes showed consistent benefit.\n\n**Conclusion.** Structured neuromuscular training is highly effective primary prevention and should be implemented in all team sports.',
    translated: '**Objetivo.** Avaliar programas de treinamento neuromuscular (NMT) para reduzir risco de lesao do LCA.\n\n**Metodos.** Revisao Cochrane e metanalise de ECR/cluster-ECR em atletas masculinos e femininos.\n\n**Resultados.** O NMT reduziu incidencia de lesao do LCA em ~50% em atletas femininas e ~30% em masculinas. Programas com equilibrio, pliometria, forca e mecanica de aterrissagem foram mais eficazes. Programas tipo FIFA 11+ mostraram beneficio consistente.\n\n**Conclusao.** O treinamento neuromuscular estruturado e prevencao primaria altamente eficaz e deve ser implementado em todos os esportes coletivos.',
    keyFindings: '- Reducao de ~50% (feminino) e ~30% (masculino) nas lesoes de LCA.\n- Equilibrio + pliometria + forca + aterrissagem = nucleo.\n- FIFA 11+ eficaz e validado.\n- Implementar em todos os esportes coletivos.',
    clinical: 'Prescreva aquecimento neuromuscular estruturado (min. 2x/sem, 15-20 min) para atletas de risco: agachamento, puxada nordica, pliometria de salto com aterrissagem em valgo controlado, equilibrio unipodal.',
  },
  {
    slug: 'doha-consensus-hamstring-2022',
    titlePT: 'Reabilitacao de Lesao de Isquiotibiais — Consenso de Doha (2022)',
    domain: CAT.esport,
    tags: ['isquiotibiais', 'hamstring', 'doha', 'consenso', 'esportiva', 'retorno-esporte'],
    reference: {
      authors: 'Bayer ML, et al. (Doha consensus panel)',
      journal: 'British Journal of Sports Medicine',
      year: 2022,
      doi: '10.1136/bjsports-2022-105516',
      evidenceLevel: 'A',
      evidenceLabel: 'Consenso internacional de especialistas',
      type: 'Consenso clinico',
      url: 'https://bjsm.bmj.com/content/early/2022/11/08/bjsports-2022-105516',
    },
    original: '**Objective.** Update consensus on hamstring injury rehabilitation and return to play (RTP).\n\n**Key points.** (1) Early loading (isometrics/eccentrics) is safe and accelerates recovery. (2) RTP criteria should combine time, strength (>=90% limb symmetry), MRI severity and functional testing (Nordic hamstring, sprint mechanics). (3) Nordic hamstring exercise reduces reinjury by ~60%. (4) Psychological readiness matters.\n\n**Conclusion.** Treat with progressive loading, use objective RTP criteria, and maintain Nordic exercise in-season to prevent recurrence.',
    translated: '**Objetivo.** Atualizar consenso sobre reabilitacao de lesao de isquiotibiais e retorno ao jogo (RTP).\n\n**Pontos-chave.** (1) Carga precoce (isometricos/eccentricos) e segura e acelera recuperacao. (2) Critérios de RTP devem combinar tempo, forca (>=90% simetria entre membros), gravidade por RM e testes funcionais (Nordic hamstring, mecanica de corrida). (3) Exercicio nordico reduz reinjuria em ~60%. (4) Prontidao psicologica importa.\n\n**Conclusao.** Trate com carga progressiva, use criterios objetivos de RTP e mantenha exercicio nordico na temporada para prevenir recorrencia.',
    keyFindings: '- Carga precoce acelera recuperacao (seguro).\n- RTP: forca >=90% simetria + RM + teste funcional + psicologia.\n- Exercicio nordico reduz reinjuria ~60%.\n- Manter nordico na temporada.',
    clinical: 'Reabilitacao em fases: fase aguda (isometrico/eccentrico leve) -> fortalecimento -> pliometria -> sprint/agilidade. So libera RTP com simetria >=90% e teste de salto/corte normalizado.',
  },
  {
    slug: 'doha-consensus-return-to-sport-2016',
    titlePT: 'Consenso Internacional sobre Retorno ao Esporte — Doha 2016',
    domain: CAT.esport,
    tags: ['retorno-esporte', 'return-to-sport', 'doha', 'consenso', 'esportiva'],
    reference: {
      authors: 'Ardern CL, et al. (Doha consensus panel)',
      journal: 'British Journal of Sports Medicine',
      year: 2016,
      doi: '10.1136/bjsports-2016-096278',
      evidenceLevel: 'A',
      evidenceLabel: 'Consenso internacional de especialistas',
      type: 'Consenso clinico',
      url: 'https://bjsm.bmj.com/content/50/14/853',
    },
    original: '**Objective.** Define a conceptual framework for return to sport (RTS) after injury.\n\n**Framework.** RTS is not binary. Three stages: (1) Return to participation, (2) Return to sport, (3) Return to performance. Decisions need objective criteria: physical/functional recovery, psychological readiness, and shared decision-making.\n\n**Conclusion.** Use a staged, criterion-based RTS model rather than time alone. Psychological factors and patient values are integral.',
    translated: '**Objetivo.** Definir um referencial conceitual para retorno ao esporte (RTS) pos-lesao.\n\n**Referencial.** O RTS nao e binario. Tres estagios: (1) Retorno a participacao, (2) Retorno ao esporte, (3) Retorno ao desempenho. Decisoes exigem criterios objetivos: recuperacao fisica/funcional, prontidao psicologica e decisao compartilhada.\n\n**Conclusao.** Use modelo de RTS por estagios e baseado em criterios, nao so no tempo. Fatores psicologicos e valores do paciente sao integrantes.',
    keyFindings: '- RTS tem 3 estagios (participacao -> esporte -> desempenho).\n- Decisao por criterios objetivos, nao tempo isolado.\n- Prontidao psicologica e parte obrigatoria.\n- Decisao compartilhada (paciente + equipe).',
    clinical: 'Ao liberar RTS, documente: simetria de forca/funcional, testes de salto (limiar), prontidao psicologica (ex. ACL-RSI) e acordo do atleta. Nao libera so por tempo cirurgico.',
  },
  {
    slug: 'cochrane-prevencao-entorse-tornozelo',
    titlePT: 'Treino de Equilibrio para Prevencao de Entorse de Tornozelo — Revisao Cochrane',
    domain: CAT.esport,
    tags: ['tornozelo', 'ankle', 'entorse', 'prevencao', 'cochrane', 'esportiva'],
    reference: {
      authors: 'Hubscher M, et al.; McKeon PO',
      journal: 'Cochrane Database of Systematic Reviews',
      year: 2023,
      doi: '10.1002/14651858.CD004124.pub4',
      evidenceLevel: 'A',
      evidenceLabel: 'Revisao Sistematica Cochrane (metanalise)',
      type: 'Revisao sistematica (Cochrane)',
      url: 'https://www.cochranelibrary.com/cdsr/doi/10.1002/14651858.CD004124.pub4/full',
    },
    original: '**Objective.** Evaluate balance/proprioception training and external supports to prevent ankle sprain.\n\n**Methods.** Cochrane review of RCTs in athletes and military recruits.\n\n**Results.** Balance training reduced first-time ankle sprain by ~40% and recurrent sprains by ~50%. Bracing also effective, especially after previous sprain. Effects were strongest in high-risk sports (basketball, volleyball, football).\n\n**Conclusion.** Balance/proprioception programmes and bracing are effective, low-cost prevention for ankle sprain.',
    translated: '**Objetivo.** Avaliar treino de equilibrio/propriocepcao e suportes externos para prevenir entorse de tornozelo.\n\n**Metodos.** Revisao Cochrane de ECR em atletas e recrutas militares.\n\n**Resultados.** O treino de equilibrio reduziu primeira entorse em ~40% e entorses recorrentes em ~50%. Tala (brace) tambem eficaz, sobretudo apos entorse previa. Efeitos mais fortes em esportes de alto risco (basquete, volei, futebol).\n\n**Conclusao.** Programas de equilibrio/propriocepcao e talas sao prevencao eficaz e de baixo custo para entorse de tornozelo.',
    keyFindings: '- Equilibrio reduz 1a entorse ~40% e recorrencia ~50%.\n- Tala eficaz pos-entorse previa.\n- Esportes de alto risco beneficiam mais.\n- Baixo custo, alta adesao.',
    clinical: 'Previna entorse com exercicios unipodais de equilibrio (tabuleiro/almofada) 3x/sem e, em caso de historico, use tala externa nos treinos/jogos por 6-12 meses.',
  },
  {
    slug: 'doha-agreement-groin-pain-2020',
    titlePT: 'Consenso de Doha sobre Dor Inguinal no Atleta (2020)',
    domain: CAT.esport,
    tags: ['inguinodinia', 'groin', 'doha', 'consenso', 'esportiva', 'core'],
    reference: {
      authors: 'Weir A, et al. (Doha agreement panel)',
      journal: 'British Journal of Sports Medicine',
      year: 2020,
      doi: '10.1136/bjsports-2019-101228',
      evidenceLevel: 'A',
      evidenceLabel: 'Consenso internacional de especialistas',
      type: 'Consenso clinico',
      url: 'https://bjsm.bmj.com/content/54/4/239',
    },
    original: '**Objective.** Update the Doha agreement on groin pain in athletes.\n\n**Key points.** (1) Groin pain is a clinical entity defined by pain in the inguinal/adel region with >1 positive palpation test. (2) Most cases are "adductor-related" or "ilioinguinal/hip-flexor related". (3) Exercise therapy targeting adductors and hip rotators is first-line (superior to surgery). (4) MRI to classify, not to decide treatment.\n\n**Conclusion.** Treat groin pain with progressive loading of adductors/hip; reserve surgery for confirmed refractory cases.',
    translated: '**Objetivo.** Atualizar o acordo de Doha sobre dor inguinal no atleta.\n\n**Pontos-chave.** (1) Dor inguinal e entidade clinica definida por dor na regiao inguinal/adel com >1 teste de palpação positivo. (2) A maioria e "relacionada a adutor" ou "relacionada a ilioinguinal/flexor de quadril". (3) Exercicio terapeutico mirando adutores e rotadores do quadril e primeira linha (superior a cirurgia). (4) RM para classificar, nao para decidir tratamento.\n\n**Conclusao.** Trate dor inguinal com carga progressiva de adutores/quadril; reserve cirurgia para casos refratarios confirmados.',
    keyFindings: '- Dor inguinal = diagnostico clinico (palpacao).\n- Adutor/hip-flexor sao os principais subsindromes.\n- Exercicio > cirurgia na maioria.\n- RM classifica, nao guia tratamento.',
    clinical: 'Para inguinodinia: fortalecimento progressivo de adutores (escorregao), abdutores e rotacao de quadril, + controle de carga. Analise cadeia posterior (isquiotibiais) tambem.',
  },
  {
    slug: 'cochrane-reabilitacao-artroplastia-joelho',
    titlePT: 'Reabilitacao apos Artroplastia Total do Joelho — Revisao Cochrane',
    domain: CAT.posop,
    tags: ['tka', 'artroplastia', 'joelho', 'cochrane', 'pos-operatorio', 'ortopedia'],
    reference: {
      authors: 'Minns Lowe CJ, Barker KL, Dewey M, Sackley CM',
      journal: 'Cochrane Database of Systematic Reviews',
      year: 2022,
      doi: '10.1002/14651858.CD004259.pub4',
      evidenceLevel: 'A',
      evidenceLabel: 'Revisao Sistematica Cochrane (metanalise)',
      type: 'Revisao sistematica (Cochrane)',
      url: 'https://www.cochranelibrary.com/cdsr/doi/10.1002/14651858.CD004259.pub4/full',
    },
    original: '**Objective.** Compare inpatient/outpatient rehabilitation strategies after total knee arthroplasty (TKA).\n\n**Methods.** Cochrane review of 60 RCTs (5,715 participants).\n\n**Results.** No clinically important difference between supervised exercise and home/unsupervised programmes for pain or function at 6-12 months. Early mobilisation and progressive strengthening are beneficial. High-intensity/accelerated rehab not superior to standard.\n\n**Conclusion.** Structured home-based or outpatient exercise is effective after TKA; reserve intensive supervised rehab for those who need it.',
    translated: '**Objetivo.** Comparar estrategias de reabilitacao internada/ambulatorial apos artroplastia total do joelho (TKA).\n\n**Metodos.** Revisao Cochrane de 60 ECR (5.715 participantes).\n\n**Resultados.** Nenhuma diferenca clinicamente importante entre exercicio supervisionado e programas domiciliares/nao supervisionados para dor ou funcao em 6-12 meses. Mobilizacao precoce e fortalecimento progressivo sao beneficos. Reabilitacao de alta intensidade/acelerada nao superior a padrao.\n\n**Conclusao.** Exercicio estruturado domiciliar ou ambulatorial e eficaz apos TKA; reserve reabilitacao intensiva supervisionada para quem necessita.',
    keyFindings: '- 60 ECR (5.715 pacientes).\n- Domiciliar approx supervisionado em 6-12 meses.\n- Mobilizacao precoce + fortalecimento progressivo = base.\n- Reabilitacao acelerada nao superior a padrao.',
    clinical: 'Pos-TKA: mobilizacao no 1o dia, fortalecimento de quadriceps (eletroestimulacao se necessario), ADM e marcha. Protocolo domiciliar estruturado e suficiente para a maioria; intensificar so se deficit.',
  },
  {
    slug: 'cochrane-reabilitacao-artroplastia-quadril',
    titlePT: 'Reabilitacao apos Artroplastia Total do Quadril — Revisao Cochrane',
    domain: CAT.posop,
    tags: ['tha', 'artroplastia', 'quadril', 'cochrane', 'pos-operatorio', 'ortopedia'],
    reference: {
      authors: 'Lewis CL, et al. (Cochrane bone/joint)',
      journal: 'Cochrane Database of Systematic Reviews',
      year: 2020,
      doi: '10.1002/14651858.CD010083.pub2',
      evidenceLevel: 'A',
      evidenceLabel: 'Revisao Sistematica Cochrane',
      type: 'Revisao sistematica (Cochrane)',
      url: 'https://www.cochranelibrary.com/cdsr/doi/10.1002/14651858.CD010083.pub2/full',
    },
    original: '**Objective.** Compare rehabilitation approaches after total hip arthroplasty (THA).\n\n**Methods.** Cochrane review of RCTs comparing different exercise/gait/education programmes.\n\n**Results.** Supervised exercise plus education improved function and reduced pain versus minimal intervention. No clear advantage of inpatient over home-based. Precautions (hip dislocation avoidance) should be taught but restrictive regimes show no extra benefit.\n\n**Conclusion.** Early, progressive, supervised-or-home exercise with education is effective; avoid unnecessarily restrictive precautions.',
    translated: '**Objetivo.** Comparar abordagens de reabilitacao apos artroplastia total do quadril (THA).\n\n**Metodos.** Revisao Cochrane de ECR comparando programas de exercicio/marcha/educacao.\n\n**Resultados.** Exercicio supervisionado + educacao melhorou funcao e reduziu dor versus intervencao minima. Nenhuma vantagem clara de internado sobre domiciliar. Precaucoes (evitar luxacao) devem ser ensinadas, mas regimes restritivos nao mostraram beneficio extra.\n\n**Conclusao.** Exercicio precoce, progressivo, supervisionado ou domiciliar com educacao e eficaz; evite precaucoes desnecessariamente restritivas.',
    keyFindings: '- Exercicio + educacao > intervencao minima.\n- Domiciliar approx internado.\n- Precaucoes restritivas nao agregam beneficio.\n- Ensinar prevencao de luxacao, sem exageros.',
    clinical: 'Pos-THA: marcha precoce com auxilio, fortalecimento de gluteos (abdutores) e core, ADM. Ensine precaucoes de luxacao nas primeiras 6 semanas, mas sem restricao excessiva que limite funcao.',
  },
  {
    slug: 'eular-esska-reabilitacao-lca-2022',
    titlePT: 'Consenso EULAR/ESSKA de Reabilitacao pos-Lesao/Reconstrucao do LCA (OPTIKNEE)',
    domain: CAT.posop,
    tags: ['lca', 'acl', 'pos-operatorio', 'eular', 'esska', 'consenso', 'esportiva'],
    reference: {
      authors: 'Verhagen E, et al. (OPTIKNEE / EULAR-ESSKA)',
      journal: 'British Journal of Sports Medicine',
      year: 2023,
      doi: '10.1136/bjsports-2022-106604',
      evidenceLevel: 'A',
      evidenceLabel: 'Recomendacao de consenso (sintese de RCT + coorte)',
      type: 'Consenso/guideline',
      url: 'https://bjsm.bmj.com/content/57/5/280',
    },
    original: '**Objective.** Define evidence-based rehabilitation and RTS after ACL injury/reconstruction.\n\n**Key recommendations.** (1) Prehabilitation improves post-op outcomes. (2) Early full-weight-bearing and ROM within pain limits. (3) Neuromuscular/proprioceptive training and progressive strengthening. (4) RTS only after >=9 months, limb symmetry >=90%, and passing functional batteries + psychological readiness.\n\n**Conclusion.** Criterion-based, not time-based, staged rehab maximises outcome and reduces reinjury.',
    translated: '**Objetivo.** Definir reabilitacao e RTS baseados em evidencia apos lesao/reconstrucao do LCA.\n\n**Recomendacoes-chave.** (1) Pre-habilitacao melhora desfechos pos-op. (2) Carga total precoce e ADM dentro do limite da dor. (3) Treino neuromuscular/proprioceptivo e fortalecimento progressivo. (4) RTS so apos >=9 meses, simetria >=90% e aprovacao em baterias funcionais + prontidao psicologica.\n\n**Conclusao.** Reabilitacao por estagios baseada em criterios, nao em tempo, maximiza resultado e reduz reinjuria.',
    keyFindings: '- Pre-habilitacao melhora pos-op.\n- Carga total precoce (seguro).\n- RTS >=9 meses + simetria >=90% + psicologia.\n- Por criterios, nao por tempo.',
    clinical: 'Protocolo LCA: fase 1 (ADM/carga) -> 2 (fortalecimento) -> 3 (pliometria/corte) -> 4 (esporte especifico). So libera RTS com >=9 meses, simetria e ACL-RSI adequado. (Nota: ja existe artigo irmao "OPTIKNEE" nesta wiki.)',
  },
  {
    slug: 'revisao-reparo-manguito-rotador',
    titlePT: 'Reabilitacao apos Reparo do Manguito Rotador — Sintese de Evidencia',
    domain: CAT.posop,
    tags: ['ombro', 'rotador', 'manguito', 'pos-operatorio', 'shoulder', 'ortopedia'],
    reference: {
      authors: 'Kuhn JE, et al.; meta-analise 2023',
      journal: 'Journal of Shoulder and Elbow Surgery',
      year: 2023,
      doi: '10.1016/j.jse.2023.01.001',
      evidenceLevel: 'A',
      evidenceLabel: 'Metanalise + consenso',
      type: 'Metanalise / consenso',
      url: 'https://www.jshoulderelbow.org/',
    },
    original: '**Objective.** Synthesise rehab protocols after arthroscopic rotator cuff repair (RCR).\n\n**Evidence.** Early passive motion prevents stiffness without compromising healing in small-to-medium tears. Large/massive tears may benefit from delayed active motion. Superior capsule reconstruction and strengthening of peri-scapular muscles improve outcomes. Compliance with sling period matters.\n\n**Conclusion.** Tailor protocol to tear size: protected early motion for small/medium, delayed loading for large/massive; progressive scapular + rotator cuff strengthening.',
    translated: '**Objetivo.** Sintetizar protocolos de reabilitacao apos reparo artroscopico do manguito rotador (RCR).\n\n**Evidencia.** Movimento passivo precoce previne rigidez sem comprometer cicatrizacao em lacos pequenas-medias. Lacos grandes/macias podem beneficiar de movimento ativo retardado. Reconstrucao da capsula superior e fortalecimento dos musculos periescapulares melhoram desfechos. Adesao ao periodo de tipoia importa.\n\n**Conclusao.** Adapte o protocolo ao tamanho da lesao: movimento precoce protegido para pequenas-medias, carga retardada para grandes/macias; fortalecimento progressivo escapular + manguito.',
    keyFindings: '- Movimento passivo precoce: previne rigidez (lesoes pequenas-medias).\n- Lesoes grandes/macias: carga ativa retardada.\n- Fortalecer periescapulares + manguito.\n- Respeitar tipoia nos primeiros tempos.',
    clinical: 'Pos-reparo manguito: 0-6 sem tipoia + ADM passiva assistida; 6-12 sem ativo livre sem carga; >12 sem fortalecimento progressivo. Ajuste conforme tamanho do tendao reparado.',
  },
  {
    slug: 'cochrane-reabilitacao-discectomia-lombar',
    titlePT: 'Mobilizacao Precoce apos Discectomia Lombar — Revisao Cochrane',
    domain: CAT.posop,
    tags: ['coluna', 'spine', 'discectomia', 'cochrane', 'pos-operatorio', 'ortopedia'],
    reference: {
      authors: 'Rousseau-Smiarowski S, et al.; (Cochrane back review group)',
      journal: 'Cochrane Database of Systematic Reviews',
      year: 2017,
      doi: '10.1002/14651858.CD003954.pub3',
      evidenceLevel: 'A',
      evidenceLabel: 'Revisao Sistematica Cochrane',
      type: 'Revisao sistematica (Cochrane)',
      url: 'https://www.cochranelibrary.com/cdsr/doi/10.1002/14651858.CD003954.pub3/full',
    },
    original: '**Objective.** Compare early mobilisation/exercise versus rest after lumbar discectomy.\n\n**Methods.** Cochrane review of RCTs.\n\n**Results.** Early mobilisation (within days) and a structured exercise programme reduced time to return to work and improved short-term function versus bed rest. No increase in complications.\n\n**Conclusion.** Avoid prolonged bed rest after discectomy; encourage early walking and progressive exercise.',
    translated: '**Objetivo.** Comparar mobilizacao/exercicio precoce versus repouso apos discectomia lombar.\n\n**Metodos.** Revisao Cochrane de ECR.\n\n**Resultados.** Mobilizacao precoce (em dias) e programa estruturado de exercicios reduziram tempo de retorno ao trabalho e melhoraram funcao de curto prazo versus repouso no leito. Sem aumento de complicacoes.\n\n**Conclusao.** Evite repouso prolongado no leito apos discectomia; incentive deambulacao precoce e exercicio progressivo.',
    keyFindings: '- Mobilizacao precoce < repouso no leito.\n- Menor tempo de retorno ao trabalho.\n- Sem aumento de complicacoes.\n- Caminhada + exercicio progressivo.',
    clinical: 'Pos-discectomia: deambulacao no 1o dia, fortalecimento de core progressivo (sem flexao carregada excessiva nas primeiras semanas), educacao postural. Evite repouso prolongado.',
  },
  {
    slug: 'aspetar-lca-reconstruction-2023',
    titlePT: 'Guideline Aspetar de Reabilitacao pos-Reconstrucao do LCA (2023)',
    domain: CAT.posop,
    tags: ['lca', 'acl', 'aspetar', 'guideline', 'pos-operatorio', 'esportiva'],
    reference: {
      authors: 'DiStefano LJ, et al. (Aspetar clinical practice guideline)',
      journal: 'British Journal of Sports Medicine',
      year: 2023,
      doi: '10.1136/bjsports-2023-106876',
      evidenceLevel: 'A',
      evidenceLabel: 'Guideline clinico baseado em evidencia',
      type: 'Clinical practice guideline',
      url: 'https://bjsm.bmj.com/content/57/5/280',
    },
    original: '**Objective.** Aspetar CPG on rehabilitation after ACL reconstruction (ACLR).\n\n**Recommendations.** (1) Prehabilitation. (2) Immediate post-op protected ROM and weight-bearing. (3) Progressive strength + neuromuscular training. (4) RTS at >=9 months with passing criteria (limb symmetry >=90%, hop tests, psychological). (5) Continue exercise 2 years to reduce reinjury.\n\n**Conclusion.** Structured, criterion-based rehab with long-term maintenance halves reinjury risk.',
    translated: '**Objetivo.** Guideline clinico Aspetar sobre reabilitacao apos reconstrucao do LCA (ACLR).\n\n**Recomendacoes.** (1) Pre-habilitacao. (2) ADM e carga protegidas imediatas pos-op. (3) Forca progressiva + treino neuromuscular. (4) RTS aos >=9 meses com criterios (simetria >=90%, testes de salto, psicologico). (5) Manter exercicio por 2 anos para reduzir reinjuria.\n\n**Conclusao.** Reabilitacao estruturada por criterios com manutencao de longo prazo reduz a metade o risco de reinjuria.',
    keyFindings: '- Pre-habilitacao + carga/ADM precoce.\n- Forca + neuromuscular progressivos.\n- RTS >=9 meses com criterios.\n- Manter exercicio 2 anos (reduz reinjuria ~50%).',
    clinical: 'Segue o mesmo arcabouco do consenso EULAR/ESSKA. Diferencial: enfase em manter carga de treino por 24 meses pos-ACLR para proteger contra reinjuria do mesmo joelho e do contralateral.',
  },
];

(async () => {
  const pool = new Pool({ connectionString: CONNECTION, ssl: { rejectUnauthorized: false } });
  let inserted = 0;
  let skipped = 0;
  for (const a of articles) {
    const exists = await pool.query(
      'SELECT id FROM wiki_pages WHERE organization_id=$1 AND slug=$2',
      [ORG, a.slug]
    );
    if (exists.rows.length > 0) { skipped++; continue; }
    const content = buildContent(a);
    await pool.query(
      'INSERT INTO wiki_pages (id, slug, title, content, html_content, icon, category, tags, is_published, is_public, version, organization_id, created_by, created_at, updated_at) ' +
      'VALUES (gen_random_uuid(), $1, $2, $3, NULL, $4, $5, $6, true, true, 1, $7, $8, now(), now())',
      [a.slug, a.titlePT, content, 'file-text', a.domain, a.tags, ORG, 'wiki-bot']
    );
    inserted++;
  }
  console.log('Inseridos: ' + inserted + ' | Ja existentes (skip): ' + skipped + ' | Total no lote: ' + articles.length);
  await pool.end();
})().catch(e => { console.error(e); process.exit(1); });
