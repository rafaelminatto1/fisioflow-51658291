# Plano técnico — Copiloto clínico: aprovações e conversas persistentes

## Contexto técnico atual

- API: Hono em `apps/api`, autenticação Neon Auth e contexto RLS propagado por `requireAuth`/`runWithOrg`.
- Copiloto: `POST /api/copilot/chat` usa `runCopilot`, `buildRegistry` e Workers AI.
- UI: `CopilotChatPage` tem estado em memória; `GlobalAIChatWidget` usa `localStorage`. Ambos chamam `copilotApi.chat`.
- `messages` é chat interno da equipe e não modela conversas de IA; não será reutilizada para não misturar propósitos nem permissões.

## Constituição — gates

| Princípio        | Decisão                                                                                                                            |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Spec-driven      | Este diretório contém spec, plano e tarefas antes das alterações P2/P3.                                                            |
| Multi-plataforma | A API de conversa é independente de UI; web e widget usam o mesmo client.                                                          |
| Privacidade      | Toda tabela possui `organization_id`, RLS e acesso por dono/approver. Nenhum prompt de sistema, token ou log clínico é persistido. |
| Test-first       | Serviços puros têm testes Vitest antes da implementação; rotas têm testes de contrato com DB mockado.                              |
| Observabilidade  | Estado de aprovação e falha de execução são persistidos; logs não incluem argumentos sensíveis.                                    |

## P1 — Aprovações duráveis

1. Criar `approval_requests` com chave de idempotência única por organização, hash SHA-256, expiração e estados restritos.
2. Manter o hash e as transições em `approvalService.ts` para testes isolados.
3. Criar API em `/api/copilot/approvals`:
   - `POST /` para criar pedido de ferramenta autorizada;
   - `POST /:id/approve` e `/reject` apenas para admin/owner, proibindo autoaprovação;
   - `POST /:id/execute` reivindica `approved → executing` atomicamente e executa com a identidade do solicitante;
   - `executing → executed|execution_failed` é persistido e verificado.

## P2 — Conversas persistentes

1. Criar tabelas próprias `copilot_conversations` e `copilot_messages`, com organização, proprietário, título, modelo e ciclo de vida.
2. Criar rotas para CRUD de conversa e paginação de mensagens, com proprietário ou aprovador como escopo de leitura.
3. Alterar `/chat` para aceitar `conversationId`, salvar apenas a mensagem do usuário, gerar a resposta e salvar resposta + metadados seguros.
4. Substituir os estados locais duplicados por hook/API compartilhado; usar `localStorage` apenas como cache de UI, não como fonte de verdade.

## P3 — UI de aprovação

1. Expandir o contrato de `copilotApi` para criar/listar/decidir/executar pedidos.
2. Adicionar painel de prévia e confirmação, evitando renderizar dados clínicos fora da conversa ativa.
3. Atualizar a conversa após decisão/executar e expor feedback de erro seguro.

## Riscos e mitigação

- **Execução exatamente uma vez:** a reivindicação atômica impede execução concorrente; se o Worker morrer após a ferramenta, o pedido permanece consumido (`executing`) para evitar duplicação.
- **Idempotência:** reuso com hash diferente retorna conflito, não reaproveita aprovação.
- **Mudança de permissão:** a aprovação exige admin/owner no momento da decisão; a execução mantém a identidade do solicitante gravada.
- **PHI em históricos:** somente usuários autorizados na mesma organização podem consultar conversas; payloads nunca vão para logs.
