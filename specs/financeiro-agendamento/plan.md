# Financeiro do agendamento — fechamento das lacunas

> Varredura em 2026-08-17 (frontend + API + Neon staging/produção).

## Diagnóstico

A varredura partiu de uma pergunta simples — "o pagamento do modal da agenda
está atrelado ao financeiro e ao perfil do paciente?" — e revelou que a camada
financeira do agendamento **nunca funcionou ponta a ponta**. Números de
produção no momento da varredura:

| Métrica | Valor |
| --- | --- |
| Agendamentos (não deletados) | 14.603 |
| ...com `payment_status <> 'pending'` | 0 |
| ...com `package_id` preenchido | 0 |
| Pacotes de paciente (`patient_packages`) | 0 |
| Débitos de pacote (`package_usage`) | 0 |
| Lançamentos (`financial_accounts`) | 0 |
| Atendimentos `atendido` sem receita lançada | 11.481 |

A causa-raiz é sempre a mesma classe de defeito: **contrato quebrado entre
camadas** — a UI coleta o dado, mas ele morre antes do banco, ou volta do banco
com um nome/valor que o cliente não reconhece. Nenhum desses erros produz
exceção; tudo falha em silêncio.

## Falhas

### F1 — `/patient-packages` devolve camelCase, clientes leem snake_case
`GET /api/financial/patient-packages` seleciona `remainingSessions`,
`usedSessions`, `totalSessions`, `patientId`. Todos os consumidores
(`mapPatientPackage` em `usePackages.ts`, `InternalDashboard`,
`PatientAnalytics`) leem `remaining_sessions`, `used_sessions`, etc.

Efeito: `remaining` resolve para `0`, o pacote é classificado como `depleted` e
**a opção "Pacote" do modal nunca encontra pacote ativo** — mostra "Nenhum
pacote ativo" mesmo com saldo. Dois dashboards mostram 0 sessões restantes.

Correção: alinhar a rota ao snake_case usado pelas rotas irmãs do mesmo arquivo
(`/accounts` já faz isso). Corrige três telas de uma vez.

### F2 — `package_id` do agendamento nunca é gravado
A coluna `appointments.package_id` existe desde sempre; o cliente envia
`session_package_id`; a rota de agendamentos nunca mapeou nem no create nem no
update (`grep packageId` não retornava nada).

Correção: mapear no insert e no update, e devolver em `normalizeAppointmentRow`.

### F3 — débito do pacote só acontece na edição, e no cliente
`consumeSession` só roda quando já existe `appointmentId` — ou seja, nunca na
criação. Além disso roda no cliente, depois do agendamento já criado: se falhar,
a sessão fica registrada sem débito.

Correção: mover o débito para o servidor, dentro da rota de agendamentos,
idempotente por `package_usage.appointment_id`, e remover a chamada do cliente
para não debitar duas vezes.

### F4 — sessão paga aparece como "pendente" no perfil do paciente
`PatientFinancialTab` testa `payment_status === "paid_single" | "paid_package"`,
mas banco e API usam o enum `payment_status` (`pending | paid | partial |
refunded`). Toda sessão paga entra em "total pendente".

Correção: reconhecer `paid` (mantendo os valores de formulário por retrocompat).

### F5 — pagamento no modal não gera lançamento financeiro
Marcar "Sessão paga" grava em `appointments`, mas não cria linha em
`financial_accounts`. Só o `PaymentRegistrationModal` (QuickView) lança. Dois
caminhos paralelos e incoerentes: pelo modal o dinheiro aparece nos relatórios
analíticos (que leem `appointments.payment_amount`) mas não no livro-caixa.

Correção: no servidor, ao criar/atualizar um agendamento pago, criar o
lançamento em `financial_accounts` — idempotente por `appointment_id`, com
`payment_method`, `installments` nas notas e vínculo ao paciente. Pagamento por
pacote não gera receita nova (a receita foi na venda do pacote).

## Fora de escopo (registrado, não corrigido)

- `packages.ts` e `financial.ts` escrevem `patient_packages.status` com
  vocabulários diferentes (`ativo`/`esgotado` vs `active`/`used`). Como a tabela
  está vazia, não há conflito de dados hoje — mas as duas rotas precisam
  convergir antes de haver volume.
- Os 11.481 atendimentos históricos sem receita não são backfillados: não há
  como inferir valor e forma de pagamento retroativamente.

## Ordem de execução

1. F1 (isolada, corrige 3 telas)
2. F2 + F3 (mesma rota, mesmo fluxo)
3. F4 (uma linha)
4. F5 (depende de F2)
5. Testes + deploy web/api
