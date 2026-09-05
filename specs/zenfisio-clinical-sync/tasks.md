# Tarefas: sync clínico ZenFisio → MoocaFisio

- [x] T001 Criar staging JSONB, normalizador e rollback.
- [x] T002 Adicionar testes de fingerprint, status, datas e idempotência.
- [x] T003 Aplicar e verificar migration em branch Neon descartável.
- [x] T004 Adicionar flag `ZENFISIO_JSONB_SYNC=1` sem mudar o padrão.
- [x] T005 Criar verificador de integridade e status.
- [ ] T006 Restaurar dependências do workspace ou fornecer runtime isolado com `pg`.
- [ ] T007 Integrar `appointment_id` do staging após reconciliação relacional.
- [ ] T008 Corrigir extração de evoluções sem `appointment_id` usando links adjacentes do histórico.
- [ ] T009 Executar dry-run real com snapshot atual e comparar contagens.
- [ ] T010 Executar apply não financeiro do intervalo aprovado.
- [ ] T011 Rodar auditoria final e repetir o sync para comprovar idempotência.
- [ ] T012 Criar cron JSONB separada, inicialmente shadow, sem substituir `ZenFisio-Daily-Sync`.
- [ ] T013 Promover cron JSONB somente após dois shadow runs sem divergências.
