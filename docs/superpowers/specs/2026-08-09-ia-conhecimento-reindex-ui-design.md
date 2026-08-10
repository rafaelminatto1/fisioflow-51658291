# Tela de reindexação da base clínica

## Objetivo

Disponibilizar em Configurações → IA e Conhecimento uma ação segura para administradores e proprietários reindexarem Exercícios, Protocolos e Wiki no Cloudflare AI Search, sem uso de console ou credenciais.

## Interface

- Rota protegida `/configuracoes/ia-conhecimento`, disponível somente para `admin` e `owner`.
- Card com explicação do impacto da operação e três seleções independentes: Exercícios, Protocolos e Wiki.
- Botão “Reindexar base selecionada” desabilitado sem seleção ou durante execução.
- Confirmação explícita antes do envio.
- Status com itens enfileirados, pendentes, em execução e com erro; atualização periódica enquanto houver trabalho.
- Mensagens de sucesso, permissão, indisponibilidade e falha de rede via toast/alerta.

## Fluxo técnico

1. A página carrega `GET /api/ai-search/reindex/status` com `credentials: include`.
2. Ao confirmar, envia `POST /api/ai-search/reindex` com `{ types }`.
3. O backend enfileira a operação e a UI consulta status até conclusão.
4. A UI não aplica exercícios nem altera planos de pacientes.

## Segurança e erros

O controle visual é complementado pelo `requireAuth` e pela validação de papel do backend. Respostas 401/403 são exibidas como falta de permissão; 5xx como indisponibilidade. Nenhum segredo é armazenado no frontend.

## Validação

Testar componente com seleção, confirmação, sucesso, polling, erro e bloqueio para papéis não autorizados; executar TypeScript, lint direcionado e testes existentes.
