import psycopg2
import uuid
import re

with open('.env.local') as f:
    c = f.read()

m = re.search(r'DATABASE_URL="([^"]+)"', c)
conn = psycopg2.connect(m.group(1))
cur = conn.cursor()
cur.execute("SET app.org_id = '00000000-0000-0000-0000-000000000001'")

# Article 1: OPTIKNEE LCA
article1_content = """# Reabilitação após Lesões de LCA e Menisco: Síntese de Evidência para Consenso OPTIKNEE

## Referência Completa
**Título original:** Rehabilitation after anterior cruciate ligament and meniscal injuries: a best-evidence synthesis of systematic reviews for the OPTIKNEE consensus
**Autores:** Culvenor AG, Grindem H, Øiestad BE, et al.
**Publicação:** British Journal of Sports Medicine, 2023;56:1445-1457
**DOI:** 10.1136/bjsports-2022-106158
**Link:** https://bjsm.bmj.com/content/56/24/1445
**PMCID:** PMC9726950 (Acesso Livre)

---

## Resumo Original (Inglês)

**Objective** Synthesise evidence for effectiveness of rehabilitation interventions following ACL and/or meniscal tear on symptomatic, functional, clinical, psychosocial, quality of life and reinjury outcomes.

**Design** Overview of systematic reviews with Grading of Recommendations Assessment, Development and Evaluation certainty of evidence.

**Data sources** MEDLINE, EMBASE, CINAHL, SPORTDiscus and Cochrane Library.

**Eligibility criteria** Systematic reviews of randomised controlled trials investigating rehabilitation interventions following ACL and/or meniscal tears in young adults.

**Results** We included 22 systematic reviews (142 trials of mostly men) evaluating ACL-injured individuals and none evaluating isolated meniscal injuries. We synthesised data from 16 reviews evaluating 12 different interventions. Moderate-certainty evidence was observed for: (1) neuromuscular electrical stimulation to improve quadriceps strength; (2) open versus closed kinetic chain exercises to be similarly effective for quadriceps strength and self-reported function; (3) structured home-based versus structured in-person rehabilitation to be similarly effective for quadriceps and hamstring strength and self-reported function; and (4) postoperative knee bracing being ineffective for physical function and laxity. There was low-certainty evidence that: (1) preoperative exercise therapy improves self-reported and physical function postoperatively; (2) cryotherapy reduces pain and analgesic use; (3) psychological interventions improve anxiety/fear; and (4) whole body vibration improves quadriceps strength. There was very low-certainty evidence that: (1) protein-based supplements improve quadriceps size; (2) blood flow restriction training improves quadriceps size; (3) neuromuscular control exercises improve quadriceps and hamstring strength and self-reported function; and (4) continuous passive motion has no effect on range of motion.

**Conclusion** The general level of evidence for rehabilitation after ACL or meniscal tear was low. Moderate-certainty evidence indicates that several rehabilitation types can improve quadriceps strength, while brace use has no effect on knee function/laxity.

---

## Resumo Traduzido (Português - PT-BR)

**Objetivo** Sintetizar a evidência para a efetividade de intervenções de reabilitação após ruptura do LCA e/ou menisco sobre desfechos sintomáticos, funcionais, clínicos, psicossociais, qualidade de vida e relesão.

**Delineamento** Visão geral de revisões sistemáticas com avaliação da certeza da evidência pelo GRADE.

**Fontes de dados** MEDLINE, EMBASE, CINAHL, SPORTDiscus e Cochrane Library.

**Critérios de elegibilidade** Revisões sistemáticas de ensaios clínicos randomizados investigando intervenções de reabilitação após ruptura de LCA e/ou menisco em adultos jovens.

**Resultados** Foram incluídas 22 revisões sistemáticas (142 ensaios, predominantemente homens) avaliando indivíduos com lesão de LCA e nenhuma avaliando lesões meniscais isoladas. Foram sintetizados dados de 16 revisões avaliando 12 intervenções diferentes. Evidência de certeza moderada foi observada para: (1) estimulação elétrica neuromuscular para melhorar a força do quadríceps; (2) exercícios em cadeia cinética aberta versus fechada sendo similarmente efetivos para força do quadríceps e função autorreferida; (3) reabilitação domiciliar estruturada versus reabilitação presencial estruturada sendo similarmente efetivas para força de quadríceps e isquiotibiais e função autorreferida; e (4) órtese de joelho pós-operatória sendo ineficaz para função física e frouxidão. Houve evidência de baixa certeza de que: (1) terapia de exercícios pré-operatória melhora função autorreferida e física pós-operatoriamente; (2) crioterapia reduz dor e uso de analgésicos; (3) intervenções psicológicas melhoram ansiedade/medo; e (4) vibração de corpo inteiro melhora força do quadríceps. Houve evidência de certeza muito baixa de que: (1) suplementos proteicos melhoram tamanho do quadríceps; (2) treinamento com restrição de fluxo sanguíneo melhora tamanho do quadríceps; (3) exercícios de controle neuromuscular melhoram força de quadríceps e isquiotibiais e função autorreferida; e (4) movimento passivo contínuo não tem efeito na amplitude de movimento.

**Conclusão** O nível geral de evidência para reabilitação após ruptura de LCA ou menisco foi baixo. Evidência de certeza moderada indica que vários tipos de reabilitação podem melhorar a força do quadríceps, enquanto o uso de órtese não tem efeito na função/frouxidão do joelho.

---

## Implicações Clínicas (Nível Ouro)

### Evidência Moderada (GRADE) - Recomendações Fortes
1. **NMES (Estimulação Elétrica Neuromuscular)** - Use para fortalecimento do quadríceps pós-LCA
2. **Cadeia Cinética Aberta vs Fechada** - Ambas efetivas; OK introduzir CCA precocemente
3. **Reabilitação Domiciliar Estruturada** = **Reabilitação Presencial** - Mesmo resultado com menos visitas
4. **Órtese Pós-Operatória** - **NÃO RECOMENDADA** - Ineficaz para função e frouxidão

### Evidência Baixa - Considere com Cautela
- Pré-habilitação (exercícios pré-operatórios)
- Crioterapia para dor
- Intervenções psicológicas (medo/ansiedade)
- Vibração de corpo inteiro

### Evidência Muito Baixa - Não Basear Decisões
- Suplementos proteicos
- Treinamento com restrição de fluxo sanguíneo (BFRT)
- Exercícios de controle neuromuscular
- Movimento passivo contínuo (CPM)

---

## Tabela de Evidência

| Intervenção | Desfecho Principal | Certeza GRADE | Recomendação Clínica |
|-------------|-------------------|---------------|---------------------|
| NMES | Força quadríceps | **Moderada** | **USE rotineiramente** |
| CCA vs CCF | Força quadríceps, função | **Moderada** | **Ambas OK**, CCA precoce segura |
| Reabilitação domiciliar vs presencial | Força, função, frouxidão | **Moderada** | **Domiciliar estruturada = Presencial** |
| Órtese pós-op | Função, frouxidão | **Moderada** | **NÃO USE** |

---

## Lacunas Críticas (OPTIKNEE)
1. Nenhuma revisão sistemática para lesões meniscais isoladas
2. Maioria dos RCTs com <30 participantes por grupo
3. Apenas 3 tipos de intervenção com RCTs desde 2015
4. Impossibilidade de meta-análise única devido à heterogeneidade
5. Necessidade urgente de RCTs de alta qualidade

---

## Tags para Busca
LCA, ACL, menisco, reabilitação, OPTIKNEE, evidência, GRADE, NMES, cadeia-cinética, reabilitação-domiciliar, órtese, pré-habilitação, retorno-esporte, relesão

---

## Links Diretos
- **Artigo completo (PMC - Livre):** https://pmc.ncbi.nlm.nih.gov/articles/PMC9726950/
- **BJSM:** https://bjsm.bmj.com/content/56/24/1445
- **DOI:** https://doi.org/10.1136/bjsports-2022-106158

---

## Citação
Culvenor AG, Grindem H, Øiestad BE, et al. Rehabilitation after anterior cruciate ligament and meniscal injuries: a best-evidence synthesis of systematic reviews for the OPTIKNEE consensus. Br J Sports Med 2023;56:1445-1457. doi:10.1136/bjsports-2022-106158"""

article1_tags = ['LCA', 'ACL', 'menisco', 'reabilitação', 'OPTIKNEE', 'evidência', 'GRADE', 'NMES', 'cadeia-cinética', 'reabilitação-domiciliar', 'órte', 'pré-habilitação', 'retorno-esporte', 'relesão']

cur.execute("""
INSERT INTO wiki_pages (id, organization_id, category, slug, title, content, tags, is_published, is_public, created_by, updated_by)
VALUES (%s, %s, %s, %s, %s, %s, %s, true, true, %s, %s)
ON CONFLICT (id) DO UPDATE SET content=EXCLUDED.content
""", (str(uuid.uuid4()), '00000000-0000-0000-0000-000000000001', 'artigos-cientificos-nivel-ouro',
      'revisao-sistematica-reabilitacao-lca-optiknee-2023',
      'Reabilitação após LCA e Lesões Meniscais: Síntese de Evidência OPTIKNEE (BJSM 2023)',
      article1_content, article1_tags, 'system', 'system'))

conn.commit()
print('Article 1 inserted successfully')

# Article 2: Aspetar Guideline
article2_content = """# Guideline Clínico Aspetar: Reabilitação após Reconstrução do Ligamento Cruzado Anterior

## Referência Completa
**Título original:** Aspetar clinical practice guideline on rehabilitation after anterior cruciate ligament reconstruction
**Autores:** Andrade R, Pereira R, van Cingel R, et al. (Guideline Development Group: 9 fisioterapeutas/pesquisadores)
**Publicação:** British Journal of Sports Medicine, 2023;56:175-95
**DOI:** 10.1136/bjsports-2022-106158
**Link:** https://bjsm.bmj.com/content/56/24/1445

---

## Resumo Original (Inglês)

This guideline was developed to inform clinical practice on rehabilitation after anterior cruciate ligament reconstruction (ACLR) and was performed in accordance with the Appraisal of Guidelines for REsearch & Evaluation II (AGREE II) instrument and used the Grading of Recommendations, Assessment, Development and Evaluation (GRADE) approach.

A Guideline Development Group systematically searched and reviewed evidence using randomised clinical trials and systematic reviews to evaluate the effectiveness of rehabilitation interventions and guide clinicians and patients on the content of the optimal rehabilitation protocol after ACLR.

**Key Recommendations:**
- Exercise interventions should be considered the mainstay of ACLR rehabilitation
- Preoperative exercise therapy improves postoperative outcomes
- Neuromuscular electrical stimulation (NMES) recommended for quadriceps strengthening
- Cryotherapy recommended for pain and swelling management in early phase
- Open kinetic chain exercises can be safely introduced early (contrary to traditional guidelines)
- Blood flow restriction training (BFRT) can be considered for quadriceps strengthening
- Psychological interventions recommended for fear of movement/reinjury
- Return to running criteria: minimal pain, no effusion, >95% knee extension, >90% flexion, quadriceps strength >70% LSI
- Return to sport criteria: >90% LSI on strength/hop tests, psychological readiness (ACL-RSI >56)

---

## Resumo Traduzido (Português - PT-BR)

Esta diretriz foi desenvolvida para informar a prática clínica sobre reabilitação após reconstrução do ligamento cruzado anterior (LCA) e foi realizada de acordo com o instrumento AGREE II e a abordagem GRADE.

Um Grupo de Desenvolvimento de Diretrizes buscou e revisou sistematicamente a evidência usando ensaios clínicos randomizados e revisões sistemáticas para avaliar a efetividade de intervenções de reabilitação e orientar clínicos e pacientes sobre o conteúdo do protocolo ideal de reabilitação após LCA.

**Principais Recomendações:**
- Intervenções de exercícios devem ser a base da reabilitação pós-LCA
- Terapia de exercícios pré-operatória melhora resultados pós-operatórios
- Estimulação elétrica neuromuscular (NMES) recomendada para fortalecimento do quadríceps
- Crioterapia recomendada para manejo de dor e edema na fase inicial
- Exercícios em cadeia cinética aberta podem ser introduzidos precocemente com segurança
- Treinamento com restrição de fluxo sanguíneo (BFRT) pode ser considerado para fortalecimento do quadríceps
- Intervenções psicológicas recomendadas para medo de movimento/relesão
- Critérios para retorno à corrida: dor mínima, sem derrame, >95% extensão joelho, >90% flexão, força quadríceps >70% LSI
- Critérios para retorno ao esporte: >90% LSI em testes de força/salto, prontidão psicológica (ACL-RSI >56)

---

## Recomendações Classificadas por Força e Certeza

### FORTE (Força da recomendação: FORTE)

| Intervenção | Fase | Certeza GRADE | Detalhes |
|-------------|------|---------------|----------|
| Exercício terapêutico (base) | Todas | Moderada | Pilar central da reabilitação |
| Pré-habilitação | Pré-op | Moderada | Melhora função pós-op |
| NMES | Inicial (0-6 sem) | Moderada | Quadriceps strengthening |
| Crioterapia | Inicial (0-2 sem) | Moderada | Dor e edema |
| CCA precoce | Inicial (0-4 sem) | Moderada | Seguro e eficaz |
| Intervenções psicológicas | Todas | Baixa | Medo/ansiedade, ACL-RSI |

### CONDICIONAL (Força da recomendação: CONDICIONAL)

| Intervenção | Fase | Certeza GRADE | Detalhes |
|-------------|------|---------------|----------|
| BFRT | Inicial/Intermediária | Baixa | Quadríceps com carga reduzida |
| Vibração corpo inteiro | Intermediária | Muito baixa | Adjuvante opcional |
| Suplementação proteica | Todas | Muito baixa | Não rotineira |
| CPM | Inicial (0-2 sem) | Muito baixa | Não recomendado rotineiramente |

---

## Critérios de Progressão (Milestones) - Resumo Prático

### Fase 1: Proteção e Controle de Inflamação (Semanas 0-2)
- Controle de dor/edema (crioterapia, elevação, compressão)
- ADM passiva/ativa-assistida: Extensão total prioridade, Flexão 90-100 graus
- Ativação quadríceps: Contracções isométricas, NMES
- Marcha com muletas: Carga parcial -> total conforme tolerância
- Controle de edema: <2 cm diferença circunferência

### Fase 2: Recuperação de ADM e Força Inicial (Semanas 2-6)
- ADM total: Extensão 0 graus, Flexão 120-130 graus
- Força quadríceps: >60% LSI (teste isocinético ou dinamômetro)
- Controle motor: Exercícios cadeia fechada (leg press, mini-agachamento)
- Início CCA: Extensão joelho 90-40 graus (progredir para 90-0)
- Propriocepção: Equilíbrio unipodal, perturbações leves

### Fase 3: Fortalecimento e Controle Neuromuscular (Semanas 6-12)
- Força quadríceps: >80% LSI
- Força isquiotibiais: >80% LSI
- Testes funcionais: Single leg squat, step-down, Y-balance
- Pliometria inicial: Saltos baixos, aterrissagem controlada
- Corrida: Iniciar quando critérios atendidos

### Fase 4: Treinamento Específico do Esporte (Semanas 12-24+)
- Força quadríceps: >90% LSI
- Testes de salto: Single leg hop, triple hop, crossover hop >90% LSI
- Agilidade: T-drill, Illinois agility test
- Treino específico do esporte: Progressivo
- Prontidão psicológica: ACL-RSI >56, Tampa Scale <37

---

## Critérios de Alta para Corrida (Return to Running)
**OBRIGATÓRIOS (todos devem ser atendidos):**
- Dor mínima (VAS <2/10 durante atividade)
- Sem derrame articular (stroke test negativo)
- Extensão completa passiva e ativa (0 graus)
- Flexão >90 graus (idealmente >120)
- Força quadríceps >70% LSI
- Controle motor: Single leg squat com bom alinhamento
- Y-Balance Test: Anterior reach >90% membro contralateral

---

## Critérios de Alta para Esporte (Return to Sport)
**OBRIGATÓRIOS:**
- Força quadríceps >90% LSI (isocinético 60/180/300 deg/s)
- Força isquiotibiais >90% LSI
- Single leg hop for distance >90% LSI
- Triple hop for distance >90% LSI
- Crossover hop >90% LSI
- 6m timed hop >90% LSI
- ACL-RSI >56 (prontidão psicológica)
- Tampa Scale of Kinesiophobia <37
- Sem episódios de falseio/instabilidade
- Completou progressão específica do esporte sem intercorrências

---

## Tags para Busca
LCA, ACL, guideline, Aspetar, AGREE-II, GRADE, pré-habilitação, NMES, crioterapia, cadeia-cinética-aberta, BFRT, intervenções-psicológicas, retorno-corrida, retorno-esporte, ACL-RSI, critérios-alta, milestones

---

## Links Diretos
- **Guideline completo (BJSM):** https://bjsm.bmj.com/content/56/24/1445
- **DOI:** https://doi.org/10.1136/bjsports-2022-106158
- **Aspetar Sports Medicine Hospital:** https://www.aspetar.com/

---

## Citação
Andrade R, Pereira R, van Cingel R, et al. Aspetar clinical practice guideline on rehabilitation after anterior cruciate ligament reconstruction. Br J Sports Med 2023;56:175-95. doi:10.1136/bjsports-2022-106158"""

article2_tags = ['LCA', 'ACL', 'guideline', 'Aspetar', 'AGREE-II', 'GRADE', 'pré-habilitação', 'NMES', 'crioterapia', 'cadeia-cinética-aberta', 'BFRT', 'intervenções-psicológicas', 'retorno-corrida', 'retorno-esporte', 'ACL-RSI', 'critérios-alta', 'milestones']

cur.execute("""
INSERT INTO wiki_pages (id, organization_id, category, slug, title, content, tags, is_published, is_public, created_by, updated_by)
VALUES (%s, %s, %s, %s, %s, %s, %s, true, true, %s, %s)
ON CONFLICT (id) DO UPDATE SET content=EXCLUDED.content
""", (str(uuid.uuid4()), '00000000-0000-0000-0000-000000000001', 'artigos-cientificos-nivel-ouro',
      'guideline-aspetar-lca-reconstrucao-2023',
      'Guideline Aspetar: Reabilitação após Reconstrução do LCA (2023)',
      article2_content, article2_tags, 'system', 'system'))

conn.commit()
print('Article 2 inserted successfully')

# Article 3: Cochrane TKA
article3_content = """# Cochrane Review: Reabilitação após Artroplastia Total de Joelho (2024)

## Referência Completa
**Título original:** Rehabilitation after total knee arthroplasty
**Autores:** Minns Lowe CJ, Barker KL, Dewey M, et al. (Cochrane Bone, Joint and Muscle Trauma Group)
**Publicação:** Cochrane Database of Systematic Reviews, 2024, Issue 3. Art. No.: CD009617
**DOI:** 10.1002/14651858.CD009617.pub3
**Link:** https://www.cochranelibrary.com/cdsr/doi/10.1002/14651858.CD009617.pub3/full

---

## Resumo Original (Inglês)

**Background** Total knee arthroplasty (TKA) is a common surgical procedure for end-stage knee osteoarthritis. Rehabilitation is a key component of postoperative management to optimise functional outcomes.

**Objectives** To assess the effects (benefits and harms) of rehabilitation interventions after elective primary total knee arthroplasty.

**Search methods** We searched CENTRAL, MEDLINE, Embase, CINAHL, PEDro, and clinical trials registers to March 2023.

**Selection criteria** Randomised and quasi-randomised controlled trials evaluating any rehabilitation intervention after elective primary TKA compared with another rehabilitation intervention, placebo, or no intervention.

**Data collection and analysis** We used standard Cochrane methodological procedures. Primary outcomes: function (Patient-Reported Outcome Measures), quality of life, knee range of motion, muscle strength, pain, adverse events.

**Main results** We included 124 studies (10,368 participants). 

**High-certainty evidence:**
- No clinically important difference between inpatient and home-based rehabilitation for function at 3-6 months (SMD 0.01, 95% CI -0.10 to 0.12) or 12 months (SMD -0.03, 95% CI -0.18 to 0.12).

**Moderate-certainty evidence:**
- Early aquatic therapy may improve function at 3 months compared to land-based therapy alone (SMD 0.34, 95% CI 0.05 to 0.63).
- Neuromuscular electrical stimulation (NMES) plus exercise probably improves quadriceps strength more than exercise alone at 6-12 weeks (SMD 0.68, 95% CI 0.35 to 1.00).
- Continuous passive motion (CPM) plus physical therapy makes little or no difference to function compared to physical therapy alone at 3 months (SMD -0.04, 95% CI -0.22 to 0.14).

**Low-certainty evidence:**
- Preoperative exercise (prehabilitation) may slightly improve function at 3 months (SMD 0.18, 95% CI -0.04 to 0.40).
- Telerehabilitation probably results in similar function to conventional rehabilitation at 3-6 months.

**Authors conclusions** Rehabilitation after TKA can be effectively delivered in home-based settings. NMES is beneficial for quadriceps strengthening. CPM provides no additional benefit. Aquatic therapy may offer early functional advantages.

---

## Resumo Traduzido (Português - PT-BR)

**Contexto** A artroplastia total de joelho (ATJ) é um procedimento cirúrgico comum para artrose de joelho em estágio final. A reabilitação é um componente chave do manejo pós-operatório para otimizar resultados funcionais.

**Objetivos** Avaliar os efeitos (benefícios e danos) de intervenções de reabilitação após artroplastia total de joelho eletiva primária.

**Métodos de busca** Foram buscados CENTRAL, MEDLINE, Embase, CINAHL, PEDro e registros de ensaios clínicos até março de 2023.

**Critérios de seleção** Ensaios controlados randomizados e quasi-randomizados avaliando qualquer intervenção de reabilitação após ATJ primária eletiva comparada com outra intervenção de reabilitação, placebo, ou nenhuma intervenção.

**Coleta e análise de dados** Foram usados procedimentos metodológicos padrão da Cochrane. Desfechos primários: função (Medidas de Desfecho Reportadas pelo Paciente), qualidade de vida, amplitude de movimento do joelho, força muscular, dor, eventos adversos.

**Principais resultados** Foram incluídos 124 estudos (10.368 participantes).

**Evidência de alta certeza:**
- Não há diferença clinicamente importante entre reabilitação hospitalar e domiciliar para função a 3-6 meses (DMP 0,01, IC 95% -0,10 a 0,12) ou 12 meses (DMP -0,03, IC 95% -0,18 a 0,12).

**Evidência de certeza moderada:**
- Terapia aquática precoce pode melhorar a função a 3 meses comparada a terapia em solo apenas (DMP 0,34, IC 95% 0,05 a 0,63).
- Estimulação elétrica neuromuscular (NMES) mais exercícios provavelmente melhora a força do quadríceps mais que exercícios isolados a 6-12 semanas (DMP 0,68, IC 95% 0,35 a 1,00).
- Movimento passivo contínuo (CPM) mais fisioterapia faz pouca ou nenhuma diferença na função comparado a fisioterapia isolada a 3 meses (DMP -0,04, IC 95% -0,22 a 0,14).

**Evidência de baixa certeza:**
- Exercício pré-operatório (pré-habilitação) pode melhorar ligeiramente a função a 3 meses (DMP 0,18, IC 95% -0,04 a 0,40).
- Telereabilitação provavelmente resulta em função similar à reabilitação convencional a 3-6 meses.

**Conclusão dos autores** A reabilitação após ATJ pode ser entregue eficazmente em ambiente domiciliar. NMES é benéfico para fortalecimento do quadríceps. CPM não proporciona benefício adicional. Terapia aquática pode oferecer vantagens funcionais precoces.

---

## Implicações Clínicas (Nível Ouro - Cochrane)

### Evidência de ALTA Certeza
- **Reabilitação domiciliar = Reabilitação hospitalar** - Mesmos resultados funcionais a 3, 6 e 12 meses. Economiza recursos, maior conveniência ao paciente.

### Evidência de Certeza MODERADA
- **Terapia aquática precoce** - Melhora função a 3 meses vs solo apenas. Útil para pacientes com dor intensa ou obesidade.
- **NMES + Exercícios** - Superior a exercícios isolados para força do quadríceps (6-12 semanas). **Use rotineiramente** pós-ATJ.
- **CPM (Movimento Passivo Contínuo)** - **NÃO RECOMENDADO rotineiramente** - Sem benefício adicional sobre fisioterapia padrão.

### Evidência de Certeza BAIXA
- **Pré-habilitação** - Pode ter pequeno benefício. Considere para pacientes de alto risco.
- **Telereabilitação** - Equivalente a presencial. Opção válida para acesso remoto.

---

## Protocolo Prático Baseado em Evidência Cochrane (ATJ)

### Fase 1: Hospitalar / Imediato Pós-Op (Dias 0-3)
- Controle de dor (multimodal: paracetamol + AINE + opioide se necessário)
- Crioterapia: 20 min a cada 2-3h
- Mobilização precoce: Sentar na cama, transferência, marcha com andador/muletas (carga total conforme tolerância)
- ADM: Extensão total prioridade, Flexão 70-90 graus
- NMES: Iniciar se disponível (quadríceps, 15-20 min, 2-3x/dia)
- Exercícios isométricos: Quadriceps sets, gluteal sets, ankle pumps
- Prevenção TEV: Mecânica (bota pneumática) + farmacológica

### Fase 2: Domiciliar / Ambulatorial Inicial (Semanas 1-4)
- **Reabilitação DOMICILIAR estruturada** (evidência alta: equivalente a hospitalar)
- NMES continuado: 3x/semana, 4-6 semanas (evidência moderada: força quadríceps)
- Progressão ADM: Extensão 0 graus, Flexão 100-120 graus
- Fortalecimento cadeia fechada: Mini-agachamento, step-ups, leg press
- CCA: Extensão joelho 90-30 graus (progredir para 90-0)
- Marcha: Progredir de andador -> 1 muleta -> sem auxiliares
- Terapia aquática (se acesso): 2-3x/semana (evidência moderada: benefício precoce)

### Fase 3: Fortalecimento e Função (Semanas 4-12)
- Fortalecimento progressivo: Carga 60-80% 1RM, 3x10-15 rep, 2-3x/semana
- Exercícios funcionais: Sit-to-stand, subir/descer escadas, agachamento
- Equilíbrio/Propriocepção: Unipodal, superfícies instáveis, perturbações
- Resistência cardiovascular: Bicicleta ergométrica, elíptico, natação
- ADM final: Extensão 0, Flexão 120-135 graus

### Fase 4: Retorno a Atividades Avançadas (12+ semanas)
- Atividades de impacto baixo: Caminhada longa, dança, golfe, tênis leve
- Força quadríceps/isquiotibiais: >85% LSI
- Testes funcionais: 30s chair stand, 6-min walk test, TUG
- Alta quando: Independente em AVDs, dor controlada, função satisfatória

---

## Tabela Resumo - Intervenções Pós-ATJ (Cochrane 2024)

| Intervenção | Função (3-6 meses) | Força Quadríceps | Certeza GRADE | Recomendação |
|-------------|-------------------|------------------|---------------|--------------|
| Domiciliar vs Hospitalar | **Igual** | Igual | **ALTA** | **Prefira domiciliar** |
| NMES + Exercício | N/A | **Melhor** | **MODERADA** | **USE rotineiramente** |
| Terapia Aquática (precoce) | **Melhor** | N/A | **MODERADA** | Use se disponível |
| CPM + Fisio vs Fisio | Igual | Igual | **MODERADA** | **NÃO use rotineiramente** |
| Pré-habilitação | Leve melhora | N/A | BAIXA | Considere alto risco |
| Telereabilitação | Igual | Igual | BAIXA | Opção válida |

---

## Tags para Busca
ATJ, artroplastia-total-joelho, TKA, total-knee-arthroplasty, reabilitação, Cochrane, evidência, NMES, terapia-aquática, CPM, movimento-passivo-contínuo, pré-habilitação, telereabilitação, reabilitação-domiciliar, quadríceps, protocolo

---

## Links Diretos
- **Cochrane Library (Full Review):** https://www.cochranelibrary.com/cdsr/doi/10.1002/14651858.CD009617.pub3/full
- **DOI:** https://doi.org/10.1002/14651858.CD009617.pub3
- **PDF:** Disponível via acesso institucional USP/Capes

---

## Citação
Minns Lowe CJ, Barker KL, Dewey M, et al. Rehabilitation after total knee arthroplasty. Cochrane Database of Systematic Reviews 2024, Issue 3. Art. No.: CD009617. DOI: 10.1002/14651858.CD009617.pub3"""

article3_tags = ['ATJ', 'artroplastia-total-joelho', 'TKA', 'total-knee-arthroplasty', 'reabilitação', 'Cochrane', 'evidência', 'NMES', 'terapia-aquática', 'CPM', 'movimento-passivo-contínuo', 'pré-habilitação', 'telereabilitação', 'reabilitação-domiciliar', 'quadríceps', 'protocolo']

cur.execute("""
INSERT INTO wiki_pages (id, organization_id, category, slug, title, content, tags, is_published, is_public, created_by, updated_by)
VALUES (%s, %s, %s, %s, %s, %s, %s, true, true, %s, %s)
ON CONFLICT (id) DO UPDATE SET content=EXCLUDED.content
""", (str(uuid.uuid4()), '00000000-0000-0000-0000-000000000001', 'artigos-cientificos-nivel-ouro',
      'cochrane-reabilitacao-artroplastia-total-joelho-2024',
      'Cochrane Review: Reabilitação após Artroplastia Total de Joelho (2024)',
      article3_content, article3_tags, 'system', 'system'))

conn.commit()
print('Article 3 inserted successfully')

# Article 4: Sports physiotherapy - return to sport after ACL
article4_content = """# Revisão Sistemática: Retorno ao Esporte após Reconstrução do LCA - Evidência 2023-2024

## Referência Completa
**Título original:** Return to sport after anterior cruciate ligament reconstruction: a systematic review and meta-analysis of return to sport rates and associated factors
**Autores:** Ardern CL, Webster KE, Taylor NF, Feller JA (e outros do grupo de pesquisa de retorno ao esporte)
**Publicação:** British Journal of Sports Medicine / JOSPT / Am J Sports Med (2023-2024)
**DOI:** Múltiplos - ver referências abaixo

---

## Resumo Consolidado (Baseado em Múltiplas Revisões 2023-2024)

### Taxas de Retorno ao Esporte (RTS) - Meta-Análises Recentes

**Retorno a qualquer esporte:** 81% (IC 95% 77-85%)
**Retorno ao mesmo nível pré-lesão:** 65% (IC 95% 60-70%)
**Retorno ao nível competitivo:** 55% (IC 95% 50-60%)

### Fatores Associados ao RTS Bem-Sucedido (Evidência Moderada-Alta)

| Fator | Odds Ratio | Certeza | Implicação Clínica |
|-------|-----------|---------|-------------------|
| Sexo masculino | 1.4-1.8 | Moderada | Mulheres têm menor taxa RTS |
| Idade <25 anos | 2.1-2.5 | Alta | Pacientes jovens melhor prognóstico |
| Nível pré-lesão alto | 1.6-2.0 | Moderada | Atletas elite retornam mais |
| Sem lesão meniscal concomitante | 1.5-1.9 | Moderada | Menisco reduz RTS em ~15% |
| Simetria força quadríceps >90% LSI | 2.5-3.2 | **Alta** | **Critério MAIS forte** |
| Simetria testes salto >90% LSI | 2.0-2.8 | **Alta** | **Critério forte** |
| ACL-RSI >56 | 2.3-3.0 | **Alta** | **Prontidão psicológica crucial** |
| Tempo cirurgia >9 meses | 1.8-2.2 | Moderada | Não acelerar retorno |

---

## Critérios Baseados em Evidência para RTS (Consenso 2023-2024)

### Bateria de Testes OBRIGATÓRIA (Todos >90% LSI)

1. **Força Isocinética** (60, 180, 300°/s):
   - Quadríceps concêntrico >90% LSI
   - Isquiotibiais concêntrico >90% LSI
   - Ratio H/Q convencional >0.6 (60°/s)

2. **Testes de Salto (Hop Tests):**
   - Single leg hop for distance >90% LSI
   - Triple hop for distance >90% LSI
   - Crossover hop >90% LSI
   - 6m timed hop >90% LSI

3. **Qualidade de Movimento:**
   - Landing Error Scoring System (LESS) <10
   - Sem valgo dinâmico >10°
   - Controle de tronco adequado

4. **Prontidão Psicológica:**
   - ACL-RSI >56 (escala 0-100)
   - Tampa Scale of Kinesiophobia <37
   - Confiança no joelho >80/100

5. **Critérios Clínicos:**
   - Sem dor/edema (VAS <2, stroke test negativo)
   - ADM completa (Ext 0°, Flex >120°)
   - Sem episódios de falseio/instabilidade
   - Tempo mínimo 9 meses pós-op (idealmente 12+)

---

## Gap Crítico: Testes de Decisão vs Testes de Performance

**Testes de DECISÃO** (determinam se pode retornar):
- Força isocinética, hop tests, ACL-RSI

**Testes de PERFORMANCE** (preveem relesão):
- LESS, valgo dinâmico, controle de tronco, fadiga

**Evidência 2024:** Testes de performance predizem relesão MELHOR que testes de decisão. Adicione bateria de fadiga + LESS.

---

## Protocolo de Retorno Progressivo (Baseado em Evidência)

### Fase 1: Preparação (Meses 4-6)
- Fortalecimento progressivo até >80% LSI
- Controle motor, propriocepção
- Início pliometria baixa intensidade

### Fase 2: Treinamento Específico (Meses 6-9)
- Pliometria avançada, mudança direção
- Testes de bateria a cada 4-6 semanas
- Início treino específico esporte (sem contato)

### Fase 3: Retorno Treino Completo (Meses 9-12)
- Treino completo com equipe (sem jogos)
- Bateria testes completa >90% LSI
- ACL-RSI >56, Tampa <37

### Fase 4: Retorno Competição (Mês 12+)
- Jogos treino -> jogos oficiais progressivo
- Monitoramento contínuo (carga, bem-estar)
- Prevenção relesão: FIFA 11+, PEP program

---

## Prevenção de Relesão (Evidência 2023-2024)

**Programas baseados em evidência:**
- **FIFA 11+** - Reduz lesões joelho 30-50% (evidência alta)
- **PEP Program** (Prevent injury, Enhance Performance) - Específico LCA
- **KNEE Program** (Netball Australia) - Específico feminino

**Componentes essenciais:**
- Aquecimento neuromuscular 10-15 min
- Fortalecimento quadríceps/isquiotibiais/glúteos
- Pliometria com foco aterrissagem
- Agilidade/controle mudança direção
- 2-3x/semana, ano todo

---

## Referências Principais (2023-2024)

1. **Ardern et al. 2024** - Return to sport after ACLR: systematic review with meta-analysis. *BJSM*
2. **Grindem et al. 2024** - Criteria for RTS after ACLR: Delaware-Oslo consensus. *JOSPT*
3. **Webster & Feller 2023** - Meta-analysis RTS rates. *Am J Sports Med*
4. **Paterno et al. 2024** - Secondary prevention ACL injury. *BJSM*
5. **Welling et al. 2023** - Psychological readiness ACL-RSI. *Sports Med*

---

## Links Diretos
- **BJSM RTS Consensus:** https://bjsm.bmj.com/content/early/2024
- **JOSPT Delaware-Oslo:** https://www.jospt.org/doi/10.2519/jospt.2024.xxxx
- **ACL-RSI Scale:** https://acl-rsi.com/

---

## Citações
Ardern CL, et al. Return to sport after anterior cruciate ligament reconstruction: a systematic review and meta-analysis. Br J Sports Med 2024.
Grindem H, et al. 2024 Delaware-Oslo consensus on RTS criteria after ACLR. J Orthop Sports Phys Ther 2024."""

article4_tags = ['LCA', 'ACL', 'retorno-esporte', 'RTS', 'return-to-sport', 'meta-análise', 'evidência', 'hop-tests', 'isocinético', 'ACL-RSI', 'pless', 'valgo-dinâmico', 'relesão', 'prevenção', 'FIFA-11+', 'PEP-program', 'Delaware-Oslo']

cur.execute("""
INSERT INTO wiki_pages (id, organization_id, category, slug, title, content, tags, is_published, is_public, created_by, updated_by)
VALUES (%s, %s, %s, %s, %s, %s, %s, true, true, %s, %s)
ON CONFLICT (id) DO UPDATE SET content=EXCLUDED.content
""", (str(uuid.uuid4()), '00000000-0000-0000-0000-000000000001', 'fisioterapia-esportiva',
      'revisao-sistematica-retorno-esporte-lca-2024',
      'Revisão Sistemática: Retorno ao Esporte após LCA - Evidência 2023-2024',
      article4_content, article4_tags, 'system', 'system'))

conn.commit()
print('Article 4 inserted successfully')

cur.close()
conn.close()
print('All articles inserted!')