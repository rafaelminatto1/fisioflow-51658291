# Notes Platform — implementação do grande lançamento

## Objetivo

Entregar uma experiência de notas multiplataforma para desktop/PWA, iPhone 15 e iPad 10, compartilhando contratos, API e regras de segurança, com interfaces próprias para cada superfície.

## Fases

1. **Fundação (atual)**
   - Contratos versionados de operações, checkpoints, conflitos e leases de dispositivos confiáveis em `@fisioflow/core`.
   - Fila nativa tipada, idempotente e separada de conteúdo clínico.
   - Política fail-closed: offline clínico permanece desativado até cofre criptografado, biometria/PIN, expiração e revogação serem implementados e auditados.

2. **Autorização e sincronização**
   - Endpoint de lease com escopo de tenant, profissional, paciente, nota e bloco sensível.
   - Durable Object como stream autoritativo de operações; Postgres como autoridade durável e projeções/outbox para recuperação.
   - Idempotência, ordenação, locks de finalização e conflitos explícitos.

3. **Cofre offline nativo**
   - Armazenamento criptografado por dispositivo, chave protegida por Secure Enclave/Keystore, bloqueio biométrico/PIN e limpeza por revogação, logout, expiração ou baixa de armazenamento.
   - Captura offline limitada a pacientes/notas autorizados; PWA clínica permanece opt-in após auditoria.

4. **Produto de conhecimento**
   - Blocos ricos, backlinks, tags, busca full-text, templates, diário clínico, tarefas e importação/exportação.
   - Colaboração ao vivo com presença, comentários, histórico e recuperação.
   - IA com consentimento, minimização e trilha de auditoria; sem treinamento por padrão.

5. **Apps e lançamento**
   - App Store iPhone/iPad com privacy manifest, usage descriptions, deep links, share sheet, background tasks e exclusão de backup indevido.
   - Canary interno, métricas de sync/offline e critérios de rollback antes da publicação ampla.

## Critérios de aceite da fundação

- Contratos rejeitam envelopes incompletos ou timestamps inválidos.
- Nenhum lease expirado/revogado habilita offline clínico.
- A política permanece desativada por padrão até o cofre criptografado existir.
- Testes rodam no pacote core sem depender de rede ou dados clínicos reais.
