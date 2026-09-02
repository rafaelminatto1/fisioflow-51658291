# Copiloto clínico: aprovações e conversas persistentes

## Contexto

O Copiloto Clínico possui duas interfaces independentes e mantém o histórico apenas no navegador. Ações de escrita precisam de uma aprovação humana durável, auditável e resistente a reenvio.

## User stories

### P1 — Aprovar ação clínica de escrita

Como administrador ou proprietário, quero revisar uma ação proposta pelo copiloto antes da execução para impedir alterações clínicas ou de agenda não confirmadas.

**Acceptance scenarios**

1. Dado um pedido de ação de escrita válido, quando ele é criado, então o banco registra organização, solicitante, função, ferramenta, argumentos, hash e expiração.
2. Dado um pedido pendente, quando um ator diferente com papel de administrador/proprietário o aprova antes da expiração, então ele fica disponível para uma única execução.
3. Dado um pedido expirado, rejeitado, já executado ou em execução, quando alguém tenta executá-lo, então nenhuma ferramenta é chamada.
4. Dado o mesmo idempotency key, quando o cliente reenvia exatamente a mesma ação, então recebe o mesmo pedido; para payload diferente, recebe conflito.
5. Dado uma execução aprovada, quando a ferramenta termina, então o estado final é gravado e devolvido; quando falha, a falha é registrada sem permitir nova execução.

### P2 — Histórico persistente e unificado

Como profissional, quero acessar a mesma conversa do copiloto na página central e no widget global para continuar meu contexto de trabalho com segurança.

**Acceptance scenarios**

1. Criar, listar, renomear e arquivar uma conversa persiste no servidor por organização e usuário.
2. Mensagens do usuário e respostas do copiloto ficam associadas à conversa e não são expostas a outra organização.
3. O widget e a página usam a mesma API e exibem a mesma conversa após recarregar.
4. Somente metadados de ferramentas e referências são persistidos; tokens e prompts de sistema não são armazenados.

### P3 — Revisão explícita na interface

Como aprovador, quero ver ferramenta, argumentos e validade antes de aprovar ou rejeitar, e como solicitante quero saber o estado da ação.

**Acceptance scenarios**

1. A interface apresenta uma prévia de argumentos sem executar a ação.
2. Aprovar, rejeitar e executar exigem confirmação explícita e mostram o estado retornado pelo servidor.
3. Controles de aprovação não aparecem para papéis sem permissão.

## Non-functional requirements

- Todas as rotas exigem JWT e respeitam RLS por `app.org_id`.
- Hashes usam JSON canônico e SHA-256; o hash inclui nome da ferramenta.
- A execução é reivindicada por atualização condicional atômica antes da chamada da ferramenta.
- Não registrar prompts completos, notas clínicas, tokens ou credenciais em logs.
