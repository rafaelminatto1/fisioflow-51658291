# Plano Técnico: Padronização Clínica FisioFlow

## Contexto Técnico

**Stack**: Neon Postgres 17 + Drizzle ORM (Worker via `pg`), Cloudflare Workers (Hono), React 19 + Vite + Tailwind v4 + Shadcn/Radix
**Tabelas existentes**: `sessions` (observacao, procedures JSONB, exercises JSONB), `clinical_extractions` (migração 0150/0151), `exercises` (catálogo com aliases PT/EN)
**Org alvo**: `00000000-0000-0000-0000-000000000001` — 11.947 sessões com `observacao` não vazio

## Constitution Check

- [x] **TypeScript strict** — parser em TS, tipos compartilhados
- [x] **PT-BR em UI** — labels, placeholders, mensagens
- [x] **Sem glassmorphism** — superfícies sólidas, tokens de cor
- [x] **RLS pattern** — `current_setting('app.org_id', true)` no Worker
- [x] **Tests Vitest + Testing Library** — parser unit tests, component tests
- [x] **Preservar observacao** — additive only, never destructive

## Arquitetura da Solução

### 1. Catálogo Mestre (SQL Seeds)
```
procedure_catalog (
  code PK,           -- LIB_MIOFASCIAL_MANUAL
  name_pt,           -- Liberação Miofascial Manual
  name_en,           -- Manual Myofascial Release
  category,          -- MANUAL | ELETRO | TERMO_FOTO | EENM | OUTROS
  subcategory,       -- LIB_MIOFASCIAL | TENS | LASER | EENM_NEUROMUSCULAR
  body_parts[],      -- ["tibial_anterior", "fibulares", "panturrilha", "quadril"]
  default_side,      -- D | E | B | U
  evidence_level,    -- A | B | C | expert_opinion
  doi_refs[],        -- ["10.1002/xxx"]
  description_pt,
  aliases_pt[],      -- ["lib miofascial", "liberação manual", "MFR"]
  aliases_en[],      -- ["myofascial release", "MFR"]
  is_active,
  version,
  created_at
)

exercise_catalog (
  code PK,           -- PANTURRILHA_UNI_STEP
  name_pt,           -- Panturrilha Unilateral no Step
  name_en,           -- Unilateral Calf Raise on Step
  group,             -- TORNOZELO | JOELHO | QUADRIL | CORE | MMSS | PUNHO_COTOVELO
  muscle_primary,    -- tríceps_sural
  muscle_secondary[], -- ["soleo"]
  default_prescription, -- "3x12rep"
  equipment[],       -- ["step", "acqua_bag", "thera_band"]
  progression_level, -- 1-5
  evidence_level,    -- A | B | C
  doi_refs[],
  description_pt,
  aliases_pt[],      -- ["elevação de calcanhar", "calf raise"]
  aliases_en[],      -- ["heel raise", "calf raise"]
  is_active,
  version,
  created_at
)
```

### 2. Parser TypeScript (scripts/parse-clinical-notes.ts)

**Estrutura**:
- `lexicon/` — dicionários YAML/JSON por categoria
- `parsers/` — regex por padrão (modalidade + região + lateralidade + dosagem)
- `extractors/` — funções puras: `extractProcedures(text)`, `extractExercises(text)`
- `mappers/` — normalização para códigos do catálogo
- `cli.ts` — dry-run, batch, relatório JSON/CSV

**Regras de Extração** (baseado nos exemplos):
```
Modalidades (procedures):
  - "lib miofascial manual" → LIB_MIOFASCIAL_MANUAL (MANUAL)
  - "combinada" → TERAPIA_COMBINADA (ELETRO)
  - "laser" → LASER (TERMO_FOTO)
  - "eenm" → EENM_TRICEPS_SURAL (EENM)
  - "tens acup" → TENS_ACUPUNTURA (ELETRO)
  - "bota" → BOTA_PNEUMATICA (OUTROS)

Regiões anatômicas (mapeamento):
  - "tibial anterior" → tibial_anterior
  - "fibulares" → fibulares
  - "panturrilha" → panturrilha (tríceps_sural)
  - "quadril" → quadril
  - "talo fibular anterior" → talo_fibular_anterior
  - "regiao dorsal de pe" → regiao_dorsal_pe
  - "tríceps sural" → triceps_sural

Lateralidade:
  - " E" final → side: "E"
  - " D" final → side: "D"
  - "de cada lado" / "bilateral" → side: "B"
  - "Uni" / "unilateral" → side: "U"

Dosagem (exercises):
  - "15/10/5'" → EENM: on/off/total_min
  - "2x10rep" → sets x reps
  - "3x30'" → sets x duration_seconds
  - "3x10rep" → sets x reps

Equipamentos:
  - "acqua bag" → acqua_bag
  - "thera band azul" → thera_band (color: azul)
  - "step" → step
  - "parede" → parede (para educativo)
```

### 3. Componentes React (Frontend)

**Novos arquivos**:
- `src/components/evolution/ProcedureAutocomplete.tsx` — busca procedures do catálogo
- `src/components/evolution/SessionProceduresPanel.tsx` — painel igual ao de exercícios
- `src/hooks/useProcedures.ts` — hook para buscar procedure_catalog
- Atualizar `SessionEvolutionForm.tsx` para incluir ambos painéis

**Integração**:
- Dropdowns usam `Command` + `Popover` (mesmo pattern do ExerciseAutocomplete)
- Aliases PT/EN para busca fuzzy
- Seleção popula `procedures: ProcedureItem[]` e `exercises: ExerciseItem[]` no form

### 4. Migração em Batches

```sql
-- Strategy: Processar 500 sessões/batch, idempotente via clinical_extractions
-- 1. SELECT id, observacao FROM sessions WHERE org_id = '...' AND observacao IS NOT NULL
-- 2. Para cada batch: parser → upsert clinical_extractions + update sessions (procedures, exercises JSONB)
-- 3. Log: batch_id, processed, errors, duration
-- 4. Rollback: TRUNCATE clinical_extractions WHERE lexicon_version = 'v1.0'; UPDATE sessions SET procedures='[]', exercises='[]'
```

## Riscos e Mitigações

| Risco | Probabilidade | Impacto | Mitigação |
|-------|--------------|---------|-----------|
| Falsos positivos no parser | Alta | Médio | Dry-run 100 sessões + revisão manual + confusion matrix |
| Variações de ortografia ("pe" vs "pé") | Alta | Baixo | `unaccent(lower())` + dicionário de sinônimos |
| Exercícios compostos ("Siri para fibulares") | Média | Médio | Regras específicas para nomes compostos |
| Performance 11k sessões | Baixa | Alto | Batches de 500, índices GIN em JSONB, paralllel workers |
| Breaking changes no frontend | Baixa | Alto | Feature flag, rollback imediato |

## Entregáveis

1. `specs/clinical-standardization/spec.md` ✓
2. `specs/clinical-standardization/plan.md` (este arquivo)
3. `specs/clinical-standardization/tasks.md` — T001 a T025
4. `scripts/parse-clinical-notes.ts` — parser completo com CLI
5. `scripts/lexicon/procedures.yaml` — dicionário procedures
6. `scripts/lexicon/exercises.yaml` — dicionário exercises
7. `apps/api/migrations/XXX_procedure_catalog.sql` — seed procedure_catalog
8. `apps/api/migrations/XXX_exercise_catalog.sql` — seed exercise_catalog
9. `src/components/evolution/ProcedureAutocomplete.tsx`
10. `src/components/evolution/SessionProceduresPanel.tsx`
11. `src/hooks/useProcedures.ts`
12. Testes unitários + integração