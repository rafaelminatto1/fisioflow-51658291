# Tarefas — Copiloto clínico: aprovações e conversas persistentes

## P1 — Aprovações duráveis

- [x] T001 Criar migration reversível para `approval_requests` com RLS, expiração, hash e unicidade de idempotência.
- [x] T002 Criar schema Drizzle e exportá-lo no pacote compartilhado.
- [x] T003 Criar testes RED/GREEN para hash canônico, persistência, autoaprovação e claim atômico.
- [x] T004 Implementar `approvalService.ts` com transições de estado atômicas.
- [x] T005 Criar e montar `copilotApprovalsRoutes` protegido por JWT/papel.
- [x] T006 Executar testes unitários, suite API, type-check, lint e formatter.

## P2 — Conversas persistentes

- [x] T007 Criar migration/schema para conversas e mensagens do copiloto com RLS.
- [x] T008 Escrever testes de contrato de CRUD e isolamento por organização/proprietário.
- [x] T009 Implementar serviço/rotas de conversa e paginação.
- [x] T010 Associar chamadas de chat a conversa persistente e salvar metadados seguros.
- [ ] T011 Criar client/hook compartilhado para página e widget.

## P3 — Revisão na interface

- [x] T012 Expandir o contrato de `copilotApi` para aprovações e conversas.
- [x] T013 Exibir prévia, expiração e estado de aprovação na página do copiloto.
- [x] T014 Conectar widget ao histórico persistente, sem `localStorage` como fonte de verdade.
- [ ] T015 Testar autorização, expiração, reenvio e execução única na UI/API.
