# Estagiário no atendimento

## Contexto

Hoje um atendimento tem um único responsável: `appointments.therapist_id`, alimentado
por `/api/profile/therapists`, que filtra `role = 'fisioterapeuta'`. O papel
`estagiario` já existe (convites, `ProtectedRoute`, `UserRoleEnum`), mas não é
atribuível a atendimento em lugar nenhum.

Na clínica o fluxo real é: o fisioterapeuta monta a conduta, o estagiário executa o
atendimento seguindo essa conduta e pode ajustá-la na evolução conforme a resposta do
paciente no dia.

## Decisões

- **Campo separado.** `therapist_id` continua sendo o fisioterapeuta responsável
  (quem assina). `intern_id` (novo, opcional) é o estagiário que executa. Um
  atendimento nunca fica sem fisio responsável.
- **Edição livre com autoria.** O estagiário edita a conduta na evolução sem
  aprovação prévia; `sessions.last_edited_by` já registra quem alterou por último e
  o histórico de versões (`EvolutionVersionHistory`) já existe.

## User stories

### P1 — Escolher o estagiário no agendamento
Como recepcionista/fisioterapeuta, escolho no modal de agendamento qual estagiário
atenderá, mantendo o fisioterapeuta responsável.

**Aceitação**
- O modal mostra dois selects: "Fisioterapeuta" (existente) e "Estagiário" (novo, opcional).
- A lista de estagiários vem de perfis ativos da org com papel `estagiario`.
- Salvar persiste `intern_id`; reabrir o agendamento traz o estagiário selecionado.
- Deixar em branco salva `NULL` — comportamento atual preservado.

### P1 — Escolher/trocar o estagiário na evolução
Como fisioterapeuta ou estagiário, vejo e ajusto o estagiário responsável direto no
header da evolução, ao lado do select de fisioterapeuta.

**Aceitação**
- O header da evolução mostra o select de estagiário.
- O valor inicial vem do agendamento (`intern_id`) ou do rascunho já salvo.
- Salvar a evolução persiste `sessions.intern_id`.
- Concluir o atendimento continua exigindo fisioterapeuta; estagiário segue opcional.

### P2 — Estagiário edita a conduta
Como estagiário designado, edito procedimentos/exercícios da evolução do atendimento
que estou executando.

**Aceitação**
- Estagiário autenticado acessa a página de evolução e salva alterações (já permitido
  por `ProtectedRoute` com `allowedRoles` incluindo `estagiario`).
- Cada save grava `last_edited_by` com o usuário que salvou.

## Fora de escopo

- Fluxo de aprovação/revisão do supervisor (o enum `session_status` já tem
  `under_review`, mas nada o usa — fica para outra spec).
- Filtro da agenda por estagiário, relatórios e comissionamento por estagiário.

---

## Fase 2 — extensão para o resto do sistema

Entregue depois da fase 1, no mesmo modelo (supervisor + estagiário).

### P1 — Estagiário só é designável se for estagiário daquela clínica

A primeira versão aceitava qualquer UUID no payload como `intern_id`, inclusive o
id de um perfil de outra organização — o nome dessa pessoa vazaria em toda tela
que resolve o estagiário. `resolveInternId` (`apps/api/src/lib/interns.ts`)
confirma numa query que o perfil existe, é da org do usuário, está ativo e tem o
papel `estagiario`; qualquer outra coisa devolve 400. Vale para criar/editar
agendamento e para o autosave da evolução.

### P1 — Trocar o estagiário sem abrir o modal completo

`AppointmentQuickView` (troca inline, otimista) e `AppointmentQuickEditModal`
ganharam o select de estagiário, como já tinham o de fisioterapeuta.

### P2 — Filtrar a agenda por estagiário

`AdvancedFilters` ganhou a seção "Estagiários" e o filtro é aplicado em
`useSchedulePage` e `useFilteredAppointments`. O backend aceita `?internId=` em
`GET /api/appointments`, com o mesmo suporte a Profile ID/Auth ID do filtro de
fisioterapeuta. O campo `interns` é **opcional** em todas as formas de filtro,
para não quebrar filtros já persistidos no estado/URL dos usuários.

## Fase 3 — prontuário e uso diário

### P1 — O prontuário identifica quem executou

O PDF do histórico de evolução não trazia responsável nenhum — nem o
fisioterapeuta. Ganhou a coluna "Responsável": o fisio que assina e, quando
houve, `exec.: <estagiário>` embaixo. `usePatientEvolutionReport` resolve o nome
do estagiário junto com o do fisio, em uma chamada paralela.

### P1 — "Só os meus atendimentos"

Atalho no topo do `AdvancedFilters` que filtra pelo profissional logado — pela
coluna `intern_id` se ele for estagiário, pela `therapist_id` se for
fisioterapeuta. Quem não é nem um nem outro (recepção, admin) não vê o atalho.

### P2 — `treatment-sessions` também grava o estagiário

`POST /api/evolution/treatment-sessions` escreve na mesma tabela `sessions` que o
autosave. Sem `intern_id` ali, concluir o atendimento gravava a sessão final sem
o estagiário. Passou a gravar, com a mesma validação.

## Fase 4 — quem assina o documento

**Regra**: o estagiário é escolhido e registrado internamente, mas **não aparece em
relatório entregue a paciente nem a médico**. Quem assina documento clínico é o
profissional inscrito no conselho.

### P1 — Escolher o fisioterapeuta na evolução, com CREFITO

A tela de evolução não tinha seletor de fisioterapeuta: o único existia no
`EvolutionHeader` legado, que não é renderizado por nenhuma rota. O
`EvolutionHeaderV3` ganhou o dropdown, ao lado do de estagiário.

`therapistName` e `therapistCrefito` estavam **fixos em `""`** em dois pontos de
`usePatientEvolutionState` — nenhuma evolução jamais carregou CREFITO. Agora são
derivados do fisioterapeuta escolhido.

### P1 — Estagiário fora dos relatórios

A fase 3 tinha posto `exec.: <estagiário>` na coluna "Responsável" do PDF do
prontuário. Revertido: a coluna mostra o fisioterapeuta e o CREFITO dele.

### P1 — Relatório médico/convênio não pode ser assinado por quem não tem CREFITO

Ambos fixavam o emissor a partir do **usuário logado** na criação, sem campo para
corrigir depois — um estagiário gerando o relatório assinava com o próprio nome e
registro em branco, permanentemente. Agora:

- o pré-preenchimento só acontece se o usuário logado for fisioterapeuta;
- o `RelatorioMedicoEditor` ganhou o card "Fisioterapeuta Responsável", com
  dropdown dos fisioterapeutas e o CREFITO preenchido automaticamente (somente
  leitura, vem do cadastro).

## Fase 5 — produção e o buraco que o seletor revelou

### Migration aplicada

`0193` aplicada em produção (`purple-union-72678311`) pelo MCP Neon. Verificado
depois: as duas colunas e os dois índices existem, 15.082 atendimentos e 11.734
sessões com `intern_id` NULL. Não precisou de `GRANT` — os grants de
`appointments`/`sessions` são table-level, então `app_rls` recebeu
SELECT/INSERT/UPDATE na coluna nova automaticamente (48 colunas após a migration).

### P0 — O seletor escondia o responsável de 55% dos atendimentos

`/api/profile/therapists` filtrava `role='fisioterapeuta' AND is_active`. Em
produção isso exclui 6 fisioterapeutas com CREFITO já desligados (3.558
atendimentos) e o perfil `admin` do Rafael (4.749, com agenda até 2026-10-28):
**8.307 de 15.082 registros**. Um `<Select>` cujo `value` não está entre os itens
renderiza vazio — o atendimento parecia sem responsável, e mexer no campo
sobrescrevia o histórico. Enquanto não havia seletor na evolução, ninguém via.

A query passa a devolver dois conjuntos: quem pode receber atendimento novo e
quem já é responsável por algum (`EXISTS` em `appointments.therapist_id`), com
flag `selectable`. Inativo aparece rotulado `— inativo` e **desabilitado**: dá
para ler quem assinou, não dá para escolher de novo. `/interns` recebeu o mesmo
tratamento — o bug é simétrico e apareceria no primeiro estagiário desligado.

### P2 — Carga horária de estágio

`GET /api/analytics/interns` e a seção "Estagiários" em Performance da Equipe.

A duração **não** vem de `sessions.duration`: essa coluna está zerada nas 11.734
linhas de produção e somá-la daria 0 hora para todo mundo — descoberto validando
a query com dados reais antes de ligar a tela. A fonte é
`appointments.duration_minutes`, preenchida em 100% dos 15.082 agendamentos
(15–840 min, média 61); as 132 sessões sem agendamento vinculado caem no padrão
de 60 min. A contagem usa `sessions.intern_id`, não a agenda: designar não é
atender.

## Backlog (não implementado)

- **Supervisão explícita**: usar o `session_status.under_review` que já existe no
  enum — estagiário finaliza, fisio revisa e assina. Contraria a decisão de
  "edição livre" da fase 1; só faz sentido se a clínica pedir.
- **Comissão/produtividade** por estagiário (`therapist_commissions` e os
  relatórios por profissional ignoram `intern_id`).
- **Carga horária de estágio**: total de horas por estagiário no período — o dado
  já existe (`sessions.intern_id` + duração), falta a tela.
- **Lembrete de WhatsApp/e-mail** cita só `therapist_name`. Mexer aqui muda
  mensagem que chega no paciente: decisão da clínica, não técnica.
- **Timeline da evolução** não mostra autoria de nenhum tipo (nem do fisio).
- **Relatório de convênio** ainda não tem dropdown de responsável (só o guard do
  pré-preenchimento); o campo é editável no formulário da própria página.
- **Grupos e escalas** (`groups.therapist_id`, `staff_schedules`) ignoram estagiário.
