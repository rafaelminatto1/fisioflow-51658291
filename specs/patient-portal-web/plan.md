# Implementation Plan: Portal Web do Paciente FisioFlow

**Branch**: `feature/patient-portal-web` | **Date**: 2026-09-04 | **Spec**: `specs/patient-portal-web/spec.md`  
**Constitution**: `.specify/memory/constitution.md` | **Stitch Project**: `projects/17082184733603147952`

---

## 1. Technical Context

- **Backend**: Cloudflare Workers (Hono) em `apps/api/src/routes/patientPortal.ts` + `patientAuth.ts`.
- **Database**: Neon Postgres 17 (AWS São Paulo / `sa-east-1`), Drizzle ORM schemas em `packages/db/src/schema/portal.ts`.
- **Frontend**: React 19.2 + Vite + Tailwind CSS v4 + Shadcn UI em `src/`.
- **Storage**: Cloudflare R2 (`fisioflow-exams` para laudos e exames do paciente).
- **Design Tokens**: Stitch MCP Design System (Teal `#005F73` / `#0D9488`, Slate `#0F172A`, Sage Green `#81B29A`, Ivory `#F9F9F7`, superfícies sólidas, sem glassmorphism).

---

## 2. Constitution Check

- [x] **I. Spec-Driven by Default**: Especificação formal em `specs/patient-portal-web/spec.md`, plano técnico em `plan.md` e tarefas em `tasks.md`.
- [x] **II. Multi-plataforma Consistency**: Reutilização das mesmas tabelas (`patient_portal_users`, `patient_exercise_logs`, `patients`) e endpoints consumidos pelo app mobile Expo (`apps/patient-app`), garantindo sincronia total de dados entre Web e Mobile.
- [x] **III. Privacy & Compliance First**: RLS por `organization_id` e `patient_id`. Projeção restrita em `note_portal_publications` (paciente nunca lê `notes` internas brutas). Registro imutável de leitura em `note_audit_logs`.
- [x] **IV. Test-First & Incremental Delivery**: Entregas fatiadas em 3 fases testáveis (Fase 1: Auth & Layout; Fase 2: Core Clínico & HEP; Fase 3: Financeiro & Documentos).
- [x] **V. Observability & Security**: Tratamento de logs sem PII em Cloudflare Workers; rate limiting em rotas de OTP.

---

## 3. Architecture & Key Changes

### 3.1 Correção de Segurança e Contexto no Backend (`apps/api`)
1. **Unificação de JWT de Paciente**:
   - Ajustar `requirePatientAuth` para verificar tokens assinados com chave simétrica (`PATIENT_PORTAL_SECRET` / `ML_SALT`) ou tokens válidos do Better Auth, eliminando o erro de algoritmo incompatível (`alg mismatch`).
2. **Injeção Dupla de Contexto no Hono**:
   - Setar simultaneamente `c.set("patient", patientUser)` e `c.set("user", { uid: patientUser.id, organizationId: patientUser.organizationId, role: "patient" })`.
   - Isso elimina qualquer quebra de `TypeError` nas rotas já escritas que acessam `c.get("user")`.

### 3.2 Isolamento de Layout e Guarda de Rotas no Frontend (`src/`)
1. **Desacoplamento de Rotas (`src/routes/patients.tsx` ou `src/routes/portal.tsx`)**:
   - `/portal/login`: Rota pública de login com número de telefone celular e código OTP de 6 dígitos.
   - `/portal/*`: Rota do portal protegida pelo `PatientAuthGuard` (validação de `fisioflow_patient_token`).
2. **Casca Visual `PatientWebLayout`**:
   - Substitui o `PageLayout` / `MainLayout` que continha a sidebar de funcionários.
   - Desktop: Header limpo com logo, nome do paciente e logout.
   - Mobile (< 768px): Barra inferior fixa (Bottom Navigation: Início, Agenda, Exercícios, Prontuário, Mais).

### 3.3 Core Clínico e HEP com Feedback
1. **Agendamentos**: Ações diretas de confirmação de presença (`confirmAppointment`) e cancelamento com motivo (`cancelAppointment`).
2. **HEP com Escala EVA e Esforço**: Ao completar exercício, modal captura nível de dor (0-10) e esforço (Fácil/Médio/Difícil), persistindo via `POST /api/patient-portal/exercises/log`.
3. **Prontuário e Orientações**: Consumo e leitura de resumos liberados em `/api/patient-portal/notes`.

---

## 4. Validation & Verification

1. **Testes Unitários**:
   - Vitest validando a rota `/auth/verify-otp` e o middleware `requirePatientAuth`.
   - Teste de renderização do `PatientWebLayout` garantindo ausência de menus de funcionários.
2. **Testes End-to-End**:
   - Execução de fluxo de login OTP em staging/local.
   - Confirmação de presença em agendamento.
   - Registro de exercício com dor e validação da gravação no banco de dados.
