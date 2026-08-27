# Plano técnico — canonicalização do catálogo

1. Alinhar o schema Drizzle aos campos multilíngues já existentes no Neon e expor aliases nas APIs.
2. Fazer a pesquisa de exercícios e testes considerar nome, nome em inglês e aliases; filtrar testes excluídos logicamente.
3. Aplicar uma migração auditável que cria o registro de merges, move dependências de exercícios e inativa as fontes.
4. Atualizar resultados e listas textuais de testes para o título canônico.
5. Testar a normalização de aliases e validar a migração em um branch Neon antes de qualquer aplicação em produção.

## Segurança de dados

- A migração não faz `DELETE` de exercícios ou testes.
- Evidências duplicadas por DOI permanecem no item histórico inativo para não violar unicidade.
- A tabela de auditoria guarda o snapshot do registro de origem e o ID canônico.
