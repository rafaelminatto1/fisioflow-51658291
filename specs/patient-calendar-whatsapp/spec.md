# Especificação — Calendário do paciente via WhatsApp

## Problema

Depois que a clínica agenda uma avaliação ou sessão, o paciente recebe a confirmação, mas precisa copiar data e hora manualmente para o calendário. Remarcações e cancelamentos podem deixar compromissos antigos no aparelho.

## Objetivo

Enviar confirmação transacional via WhatsApp com acesso a uma central segura onde o paciente adiciona uma sessão ou autoriza uma vez a sincronização dos próximos agendamentos.

## User Story P1 — Adição pontual

Como paciente, quero tocar em “Adicionar ao calendário” no WhatsApp ou no app para salvar uma sessão sem digitar os dados.

### Acceptance scenarios

1. **Given** um agendamento salvo, telefone válido, opt-in WhatsApp e template Meta aprovado, **when** `appointment.created` for processado, **then** uma única mensagem transacional é enviada com botão URL e sem dados clínicos.
2. **Given** um token válido, **when** o paciente abre o botão, **then** vê clínica, profissional, data, hora, duração e endereço, mas não IDs internos, diagnóstico ou notas.
3. **Given** uma sessão válida, **when** escolhe Google ou `.ics`, **then** recebe um evento com UID estável, timezone correto e conteúdo mínimo.
4. **Given** o app nativo, **when** toca “Adicionar ao calendário”, **then** abre o editor de calendário do sistema e não cria duplicata silenciosa.

## User Story P2 — Sincronização automática

Como paciente, quero autorizar uma vez para que sessões futuras, remarcações e cancelamentos atualizem meu calendário automaticamente.

### Acceptance scenarios

1. **Given** o consentimento explícito, **when** escolhe Google, **then** OAuth usa state assinado, expirável e single-use, e refresh token é cifrado e vinculado a organização/paciente.
2. **Given** Apple/Outlook/outro, **when** escolhe assinatura, **then** recebe URL privada `webcal` revogável e é avisado sobre possível latência do provedor.
3. **Given** sincronização ativa, **when** uma sessão é remarcada, **then** o mesmo evento é atualizado sem duplicata.
4. **Given** uma sessão cancelada, **when** a fila processa o cancelamento, **then** o evento é removido/cancelado conforme o provedor.
5. **Given** revogação, **when** o paciente desativa, **then** novas sessões deixam de sincronizar e o token/capability é revogado.

## User Story P3 — Operação clínica

Como profissional/recepção, quero saber se a confirmação foi enviada sem bloquear o salvamento do agendamento.

### Acceptance scenarios

1. Salvar não espera Meta/Google e nunca é revertido por falha de integração.
2. Sem telefone/opt-in, a UI mostra aviso não bloqueante.
3. A clínica pode desligar o recurso; desligado não altera o agendamento.
4. Entrega, abertura, ativação, erro e revogação são observáveis sem telefone, e-mail, token ou PHI nos logs.

## Requisitos não funcionais

- RLS em todas as tabelas novas via `current_setting('app.org_id', true)`.
- Tokens públicos aleatórios; banco armazena apenas SHA-256.
- Refresh tokens cifrados com AES-GCM e AAD `organizationId:patientId`.
- `Cache-Control: private, no-store` nas ações públicas.
- PT-BR, WCAG AA, superfícies sólidas e ações com pelo menos 44 px.
- Timezone clínico explícito (`America/Sao_Paulo`).
- Filas idempotentes; entrega duplicada não gera evento ou mensagem duplicada.

## Fora do escopo inicial

- Leitura dos outros eventos pessoais do paciente.
- Conteúdo clínico no calendário.
- Sincronização bidirecional na qual mudanças feitas pelo paciente alteram a agenda clínica.
- Suporte simultâneo a múltiplos calendários automáticos por paciente no MVP.
