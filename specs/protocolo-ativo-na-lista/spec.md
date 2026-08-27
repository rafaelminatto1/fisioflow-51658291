# Protocolo ativo e patologia primária na lista de pacientes

## Contexto

A lista de pacientes mostra uma coluna "Condição principal". Hoje ela vem de
`primary_pathology`, derivado na listagem por `MIN(pp.name) FILTER (status ativo)`
— ou seja, **ordem alfabética** entre as patologias ativas. A coluna
`patient_pathologies.is_primary` existe justamente para marcar a que está em
tratamento, mas a query de listagem a ignora.

`patient_protocols` já vincula paciente ↔ protocolo (com `status`,
`current_phase`, `progress`) e já tem CRUD em `/api/patients/:id/protocols`,
mas: (a) não registra qual patologia o protocolo trata, e (b) não é exposto na
listagem — por isso a lista não consegue mostrar "Protocolo ativo · fase".

## Decisões de produto (tomadas com o responsável clínico)

1. **Vários protocolos ativos por paciente, sem trava nova.** O índice único
   atual (`uq_patient_protocols_active`) continua como está: impede repetir o
   *mesmo* protocolo ativo, não impede dois protocolos distintos. A lista exibe
   o mais recente por `start_date`.
2. **No máximo uma patologia primária por paciente, com troca automática.**
   Marcar uma patologia como primária desmarca a anterior na mesma transação.
   A anterior continua ativa — apenas deixa de ser a principal.

## User stories

### P1 — A lista mostra o que o paciente está tratando agora
Como fisio, ao abrir a lista quero ver o protocolo ativo do paciente e a fase
em que ele está, para saber o estágio sem abrir o prontuário.

**Aceitação**
- Paciente com protocolo ativo: a coluna mostra o nome do protocolo e, abaixo,
  a fase (`current_phase`) em caixa alta.
- Paciente com mais de um protocolo ativo: mostra o de `start_date` mais
  recente; empate resolvido por `created_at` mais recente.
- Paciente sem protocolo ativo: cai para a patologia primária. Sem patologia
  primária, mostra "Sem condição definida" (comportamento atual).
- A fase só aparece quando `current_phase` está preenchida — nunca um rótulo
  vazio ou "null".

### P1 — A patologia principal é uma decisão clínica, não alfabética
Como fisio, quero que a condição exibida seja a que marquei como primária.

**Aceitação**
- Com uma patologia `is_primary`, é ela que aparece, independente do nome.
- Sem nenhuma marcada, mantém o desempate atual (`MIN(name)` entre as ativas),
  para não regredir a base existente que nunca marcou primária.
- Marcar uma nova primária desmarca a anterior; o banco impede duas.

### P2 — O protocolo registra a patologia que trata
Como fisio, ao atribuir um protocolo quero indicar qual patologia ele trata,
porque um paciente com histórico de várias patologias pode iniciar um protocolo
para uma patologia nova.

**Aceitação**
- `patient_protocols` aceita `pathology_id` opcional apontando para uma
  patologia **do mesmo paciente**; apontar para a patologia de outro paciente é
  rejeitado.
- `pathology_id` é opcional: atribuições existentes continuam válidas sem ele.
- Apagar a patologia não apaga o protocolo — o vínculo vira nulo.

### P3 — O painel lateral mostra o histórico de patologias
Como fisio, quero ver no painel lateral as patologias do paciente separadas
entre a que está em tratamento e as anteriores.

**Aceitação**
- Seção lista a primária destacada, depois as demais ativas, depois as
  resolvidas/crônicas com o status visível.
- Paciente sem patologia registrada não renderiza a seção.

## Fora de escopo

- Trava de "só 1 protocolo ativo" (decisão 1 acima descartou).
- Editor de fases do protocolo (já existe em `/protocolos`).
- Migrar `main_condition` (texto livre no cadastro) para `patient_pathologies`.
