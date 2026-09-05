# Especificação: Sync clínico ZenFisio → MoocaFisio sem financeiro

## Objetivo
Executar agora e em cron uma sincronização incremental, idempotente e auditável dos dados não financeiros do ZenFisio para o MoocaFisio.

## Escopo incluído
- Pacientes e identificadores de origem
- Agendamentos
- Datas, horários e duração
- Todos os status de agendamento existentes
- Evoluções clínicas e texto clínico
- Vínculo paciente → appointment → session/evolution
- Payload bruto e auditoria em staging JSONB
- Verificação de duplicidades, órfãos e status inválidos

## Escopo excluído
- Financeiro, pagamentos, cobranças, recibos e relatórios financeiros
- Exclusão autoritativa de dados no destino
- Substituição das tabelas relacionais por JSONB

## Critérios de aceitação
1. Uma repetição do mesmo snapshot não cria pacientes, appointments ou sessões duplicadas.
2. Cada appointment importado preserva `status`, data, hora e ID de origem.
3. Nenhum appointment fica com status nulo ou fora do catálogo.
4. Evoluções clínicas são associadas ao appointment correto; casos ambíguos ficam reportados, não silenciosamente associados.
5. O texto clínico não recebe conteúdo financeiro ou controles de interface raspados.
6. A cron atual continua funcionando sem a flag JSONB.
7. A cron JSONB somente prossegue para a reconciliação depois de staging bem-sucedido.
8. Logs contêm contagens e erros resumidos, nunca payloads, credenciais ou texto clínico.
9. Toda execução gera `run_id`, intervalo de origem, contagens e falhas.
10. O processo falha fechado quando Chrome, banco, parser ou migration não estão disponíveis.

## Cenários
- Snapshot com novo paciente e appointment: cria registros relacionais e staging.
- Snapshot repetido: atualiza staging e não duplica registro relacional.
- Status desconhecido: normaliza para `agendado` e preserva o valor original no JSONB.
- Evento sem ID: usa fingerprint determinístico dentro da organização.
- Evolução sem `appointment_id`: resolve por links do histórico e data; se não for único, reporta pendência.
- Falha de extração clínica: não atualiza checkpoint de sucesso.
- Ausência de credenciais/migration: aborta antes de escrever operação.
