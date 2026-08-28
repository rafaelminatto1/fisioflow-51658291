# Plano técnico

## Contexto

O formulário clínico atual reutiliza `ExerciseVideoUpload`/`ExerciseVideoLibrary`. A base já possui `media_gallery`, rota `/api/media` e upload R2 assinado. A solução usa essa biblioteca neutra com a pasta `Testes Clínicos` e mantém `clinical_test_templates` como consumidor das URLs.

## Constitution Check

- Spec-driven: este diretório contém spec, plano e tarefas.
- Multi-tenant: organização vem da sessão autenticada; rotas filtram tenant.
- Privacy: nenhuma informação de paciente é necessária no ativo de biblioteca.
- Test-first: testes de mapeamento, integração de picker e API serão adicionados.
- Observability/security: erros são normalizados e upload inválido não é aceito.

## Componentes

1. Corrigir o contrato de `media_gallery.metadata` e o endpoint de criação para aceitar somente campos permitidos.
2. Criar `ClinicalTestMediaPicker` com fonte clínica padrão e fonte de exercícios opcional.
3. Criar `ClinicalTestMediaUpload` usando `uploadToR2` com namespaces planos compatíveis com a sanitização existente.
4. Integrar o formulário clínico e validar tipos/URLs antes de atualizar o estado.
5. Adicionar testes e executar typecheck/testes direcionados.

## Limites

Não migrar históricos de `exercise_videos`, não criar nova tabela e não refatorar a biblioteca geral de exercícios. Preservar alterações não relacionadas existentes na árvore.
