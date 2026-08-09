# Arquitetura

```mermaid
flowchart LR
  U[Profissional] --> W[React Web]
  W --> R[React Router]
  R --> S[Shell + Sidebar + PageHeader]
  R --> C[Fluxos clínicos]
  R --> O[Fluxos operacionais]
  C --> Q[React Query + API v2]
  O --> Q
  Q --> A[Hono API / Cloudflare Worker]
  A --> N[(Neon Postgres)]
  A --> KV[(Cloudflare KV)]
  A --> X[Serviços externos autorizados]
```

## Componentes

```mermaid
flowchart TB
  App --> ThemeProvider
  App --> AuthenticatedLayout
  AuthenticatedLayout --> Sidebar
  AuthenticatedLayout --> Outlet
  Outlet --> PageContainer
  PageContainer --> PageHeader
  PageContainer --> FeaturePage
  FeaturePage --> QueryHooks
  QueryHooks --> ApiV2
  ApiV2 --> HonoRoutes
  HonoRoutes --> TenantGuard
  TenantGuard --> Drizzle
```

As páginas de lançamento (`AvaliacaoInicial`, `EvolucaoClinica`) apenas selecionam contexto e redirecionam para rotas canônicas. Estado clínico não é duplicado nessas telas.

## Limites de segurança

- A organização vem exclusivamente da identidade autenticada.
- Toda leitura/escrita clínica usa escopo de organização e, quando aplicável, RLS.
- IDs de paciente e atribuição são validados antes do acesso.
- A API nunca aceita `organizationId` ou `professionalId` do cliente para a atribuição de protocolo.
