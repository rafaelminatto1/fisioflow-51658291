# Plano técnico

## Contexto técnico

- Banco: Neon Postgres 17, migrações em `apps/api/migrations/` (próxima: 0195).
- Schema Drizzle espelhado em `packages/db/src/schema/` (`clinical.ts` para
  `patient_pathologies`, `protocols.ts` para `patient_protocols`).
- Listagem: SQL cru em `apps/api/src/routes/patients.ts` (CTE `pathology_agg`).
- Front: `src/components/patient/PatientsTable.tsx` e `PatientPeekPanel.tsx`.

## Constitution Check

| Princípio | Situação |
|---|---|
| I. Spec-driven | Este spec + plan + tasks, escritos antes do código. |
| II. Multi-plataforma | Mudança no `patients.ts` da API serve web e mobile: os dois consomem o mesmo `PatientRow`. Campos novos são aditivos e opcionais. |
| III. Privacy | Nenhum dado pessoal novo é exposto. Nome de protocolo e fase já são visíveis a quem tem acesso ao prontuário; a lista respeita a mesma RLS por `organization_id`. |
| IV. Test-first | Critérios de aceitação no spec; testes de `activeProtocolLabel` e da normalização de primária antes da UI. |
| V. Observability/Security | `patient_protocols` e `patient_pathologies` já têm RLS por `app.org_id`; a FK nova não cria caminho de leitura cruzada. O trigger de primária roda na mesma transação do UPDATE. |

## Abordagem

### Banco (0195)

1. `ALTER TABLE patient_protocols ADD COLUMN pathology_id uuid REFERENCES patient_pathologies(id) ON DELETE SET NULL` — opcional, para não invalidar as atribuições existentes.
2. Índice `idx_patient_protocols_pathology` para o lookup por patologia.
3. Normalizar dados: onde houver mais de uma `is_primary` por paciente, manter a
   mais recente por `diagnosed_at`/`created_at` e desmarcar as demais.
4. `CREATE UNIQUE INDEX uq_patient_pathologies_primary ON patient_pathologies(patient_id) WHERE is_primary AND deleted_at IS NULL` — a trava de "no máximo uma".
5. Trigger `BEFORE INSERT OR UPDATE`: quando a linha entra com `is_primary = true`,
   desmarca as outras do mesmo paciente. É isso que torna a troca automática em
   vez de erro de índice.

**Coerência entre paciente e patologia**: a FK sozinha não impede apontar para a
patologia de outro paciente. Um trigger de validação em `patient_protocols`
rejeita `pathology_id` cujo `patient_id` não bate. (Uma FK composta exigiria
`UNIQUE(id, patient_id)` em `patient_pathologies` — mais barulho no schema para o
mesmo efeito.)

### API

- CTE nova `protocol_agg` na listagem: `DISTINCT ON (patient_id)` sobre
  `patient_protocols` ativos, ordenado por `start_date DESC, created_at DESC`,
  com join em `exercise_protocols` para o nome.
- `pathology_agg` passa a preferir `is_primary`:
  `COALESCE(MIN(name) FILTER (WHERE is_primary AND ativo), MIN(name) FILTER (WHERE ativo))`.
- Campos novos no `PatientRow`: `activeProtocolName`, `activeProtocolPhase`.
- `POST/PATCH /api/patients/:id/protocols` aceitam `pathologyId`.

### Front

- `PatientsTable`: coluna vira "Protocolo ativo", com fallback para a patologia.
- `PatientPeekPanel`: seção de patologias separando primária / ativas / anteriores.

## Riscos

- **Base com duas primárias.** Mitigado pelo passo 3 antes do índice; se a
  normalização falhar, a migração aborta antes de criar o índice (mesma transação).
- **Custo da CTE nova na listagem.** `patient_protocols` já tem índice
  `(organization_id, patient_id) WHERE deleted_at IS NULL`; o `DISTINCT ON` usa ele.
