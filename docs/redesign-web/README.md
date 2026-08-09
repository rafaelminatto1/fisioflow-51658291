# Redesign web FisioFlow

Implementação do sistema visual gerado no Claude Design sobre os contratos reais do FisioFlow. O escopo é o produto web desktop, com referência em 1440×900 e suporte mínimo a 1280×800, temas claro/escuro e preferências de redução de movimento.

## Decisões canônicas

- Fonte: Nunito local, sem dependência do Google Fonts.
- Cor de ação: `#0080ff`; teal é reservado a estados clínicos positivos.
- Superfícies planas, bordas frias, raio de 12–16 px e sombras discretas.
- Evolução: Workspace clínico, preservando autosave, offline, conflitos, voz e finalização.
- Protocolos: dossiê clínico com painel operacional real de pacientes e sessões.
- Não há mocks nos lançadores de avaliação/evolução nem na atribuição de protocolos.

## Documentos

- [Arquitetura](./architecture.md)
- [Fluxos e sequências](./flows.md)
- [Modelo de dados](./data-model.md)
- [Contratos de UI](./ui-contracts.md)
- [Rollout e QA](./rollout-and-qa.md)

## Fonte visual

Os artefatos em `design-system/` são referência, não código de runtime. Tokens, componentes e rotas existentes são a implementação canônica. Imagens de comparação do brainstorm não são carregadas pela aplicação.
