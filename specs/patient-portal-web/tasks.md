# Tasks: Portal Web do Paciente FisioFlow

**Spec**: `specs/patient-portal-web/spec.md` | **Plan**: `specs/patient-portal-web/plan.md`  
**Status**: Concluído (Etapas 1, 2 e 3 Implementadas e Validadas)

---

## ETAPA 1: Fundação, Autenticação e Casca Visual (P1)

- [x] **T001**: Ajustar middleware `requirePatientAuth` em `apps/api/src/lib/auth/patientAuth.ts` para validar token simétrico HS256 (`PATIENT_PORTAL_SECRET` / `ML_SALT`) e injetar contexto duplo (`c.set("patient", ...)` e `c.set("user", ...)`).
- [x] **T002**: Revisar rotas `/auth/request-otp` e `/auth/verify-otp` em `apps/api/src/routes/patientPortal.ts`, garantindo geração coerente de token e rate limiting.
- [x] **T003**: Criar `src/contexts/PatientAuthContext.tsx` para gerenciar estado de autenticação exclusivo de pacientes (`fisioflow_patient_token`).
- [x] **T004**: Criar componente `src/components/portal/PatientAuthGuard.tsx` para redirecionamento seguro para `/portal/login`.
- [x] **T005**: Criar tela `src/pages/portal/PortalLogin.tsx` com input de telefone com máscara BR e input numérico de OTP de 6 dígitos.
- [x] **T006**: Criar casca visual `src/components/portal/PatientWebLayout.tsx` (header minimalista desktop + bottom navigation mobile, estilo Stitch).
- [x] **T007**: Atualizar `src/routes/patients.tsx` e `src/routes/portal.tsx`, desacoplando `/portal` do `<ProtectedRoute>` de funcionários e conectando ao `PatientWebLayout` e `RouterLayouts`.
- [x] **T008**: Testes unitários para autenticação de paciente (`patientAuth.test.ts`) e cliente de API (`patientPortalApi.test.ts`).

---

## ETAPA 2: Core Clínico, Agendamentos e HEP com Feedback (P1/P2)

- [x] **T009**: Integrar aba de agendamentos no `PatientPortal.tsx` com visualização de próximas consultas e histórico via `usePortalAppointments()`.
- [x] **T010**: Conectar ações de "Confirmar Presença" (`confirmApt`) e "Cancelar Consulta com Motivo" na interface.
- [x] **T011**: Adicionar integração de solicitação de remarcação e novo agendamento via link direto de WhatsApp da clínica.
- [x] **T012**: Adicionar visualização de procedimentos e profissional responsável da MoocaFisio.
- [x] **T013**: Atualizar conclusão de exercício no portal com modal interativo de Escala de Dor (EVA 0-10) e esforço percebido (Leve/Moderado/Intenso).
- [x] **T014**: Persistir logs de feedback de exercícios e pontuação de gamificação (+25 XP) no endpoint do portal.
- [x] **T015**: Integrar aba de Prontuário & Orientações no `PatientPortal.tsx` com linha do tempo de notas de sessão publicadas (`observacao`, procedimentos, escala de dor).
- [x] **T016**: Renderizar gráficos interativos de dedicação semanal e histórico longitudinal de dor.

---

## ETAPA 3: Autoatendimento Financeiro, Documentos e PWA (P2/P3)

- [x] **T017**: Criar aba Financeiro com saldo de sessões em pacotes (total, realizadas e restantes com barra de progresso sólida) e faturas em aberto.
- [x] **T018**: Implementar modal de pagamento PIX com renderização de QR Code instantâneo e botão de Copiar Chave PIX.
- [x] **T019**: Disponibilizar histórico de pagamentos realizados com data, método e status.
- [x] **T020**: Criar aba Documentos com listagem de pedidos médicos e exames.
- [x] **T021**: Adicionar modal e endpoint `POST /api/patient-portal/media/upload-url` para upload de exames (laudos/imagens) direto para o Cloudflare R2 com link presignado de download.
- [x] **T022**: Adicionar botão flutuante de atendimento WhatsApp contextualizado com MoocaFisio no `PatientWebLayout.tsx`.
- [x] **T023**: Suporte às diretrizes de privacidade LGPD e isolamento rigoroso por organização/paciente.
- [x] **T024**: Configuração de layout responsivo com visual mobile-first PWA com Design System "Clinical Precision" gerado no Stitch.
- [x] **T025**: Validação com suite de testes Vitest e verificação de tipos TypeScript no frontend e backend.
