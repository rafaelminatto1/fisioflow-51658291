# Especificação: Padronização Clínica FisioFlow — Procedures & Exercises

## User Stories

### P1 — Must Have
- **US-01**: Como fisioterapeuta, quero selecionar procedimentos de um dropdown padronizado (código + nome + categoria) para que a evolução fique estruturada e consultável
- **US-02**: Como fisioterapeuta, quero selecionar exercícios de um dropdown com busca por aliases (PT/EN) para planejar a sessão rapidamente
- **US-03**: Como gestor, quero que 11.947 sessões históricas tenham `procedures` e `exercises` preenchidos via parser determinístico para gerar relatórios de condutas por patologia

### P2 — Should Have
- **US-04**: Como pesquisador, quero catálogo mestre versionado (`procedure_catalog`, `exercise_catalog`) com evidência científica (DOI/PubMed) para protocolos baseados em evidência
- **US-05**: Como fisioterapeuta, quero que o parser extraia: modalidade, região anatômica, lateralidade, dosagem, equipamento do texto livre preservando o `observacao` original

### P3 — Nice to Have
- **US-06**: Como dev, quero script parser com dry-run + relatório de false positives/negatives para validar antes da migração completa
- **US-07**: Como clínica, quero migração em batches idempotentes com rollback seguro

## Acceptance Scenarios

| Cenário | Entrada (observacao) | Saída Esperada (procedures + exercises JSON) |
|---------|---------------------|---------------------------------------------|
| Lib miofascial multi-região | "Lib miofascial manual em tibial anterior, fibulares, panturrilha e quadril E" | 1 procedure: `LIB_MIOFASCIAL_MANUAL`, bodyParts: [tibial_anterior, fibulares, panturrilha, quadril], side: "E" |
| Terapia combinada | "Combinada em talo fibular anterior, regiao dorsal de pe E e panturrilha E" | 1 procedure: `TERAPIA_COMBINADA`, bodyParts: [talo_fibular_anterior, regiao_dorsal_pe, panturrilha], side: "E" |
| Laser | "Laser em talo fibular anterior e regiao dorsal de pé E" | 1 procedure: `LASER`, bodyParts: [talo_fibular_anterior, regiao_dorsal_pe], side: "E" |
| EENM + exercício | "EENM em tríceps sural realizando panturrilha Uni no step 15/10/5'" | 1 procedure: `EENM_TRICEPS_SURAL` + 1 exercise: `PANTURRILHA_UNI_STEP`, prescription: "15/10/5'" |
| Exercício com equipamento | "Soleo em posição de afundo com acqua bag 2x10rep de cada lado" | 1 exercise: `SOLEO_AFUNDO`, prescription: "2x10rep", equipment: "acqua_bag", bilateral: true |
| Educativo | "Educativo de corrida na parede 3x10rep" | 1 exercise: `EDUCATIVO_CORRIDA_PAREDE`, prescription: "3x10rep" |
| Múltiplos exercícios | "Tibial anterior batendo o pé 3x30' / Siri para fibulares com thera band azul 3x30'" | 2 exercises: `TIBIAL_ANTERIOR_BATENDO_PE` (3x30s), `FIBULARES_SIRI` (3x30s, equipment: "thera_band_azul") |
| Procedimento unilateral | "Lib mio manual em quadril D" | 1 procedure: `LIB_MIOFASCIAL_MANUAL`, bodyPart: "quadril", side: "D" |
| TENS + equipamento | "Tens Acup em região de quadril D + Bota" | 2 procedures: `TENS_ACUPUNTURA` (quadril, D), `BOTA_PNEUMATICA` |

## Technical Constraints
- **Preserve `observacao`** — nunca apagar o texto clínico original
- **Idempotência** — mesmo source_text + source_start = mesmo registro (unique index)
- **Parser determinístico** — regex + dicionários, sem LLM (method='parser', lexicon_version)
- **Hierarquia de códigos**: `CATEGORY_SUBCATEGORY_VARIANT` (ex: `LIB_MIOFASCIAL_MANUAL`, `TENS_ACUPUNTURA`)
- **Lateralidade**: D (direito), E (esquerdo), B (bilateral), U (unilateral)
- **Compatível com `clinical_extractions`** (migração 0150/0151) — popular essa tabela também