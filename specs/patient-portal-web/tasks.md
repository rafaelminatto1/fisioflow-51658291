# Tasks: Portal Web do Paciente FisioFlow

**Spec**: `specs/patient-portal-web/spec.md` | **Plan**: `specs/patient-portal-web/plan.md`  
**Status**: In Progress

---

## ETAPA 1: Fundação, Autenticação e Casca Visual (P1)

- [ ] **T001**: Ajustar middleware `requirePatientAuth` em `apps/api/src/lib/auth/patientAuth.ts` para validar token simétrico HS256 (`PATIENT_PORTAL_SECRET` / `ML_SALT`) e injetar contexto duplo (`c.set("patient", ...)` e `c.set("user", ...)`).
- [ ] **T002**: Revisar rotas `/auth/request-otp` e `/auth/verify-otp` em `apps/api/src/routes/patientPortal.ts`, garantindo geração coerente de token e rate limiting.
- [ ] **T003**: Criar `src/contexts/PatientAuthContext.tsx` para gerenciar estado de autenticação exclusivo de pacientes (`fisioflow_patient_token`).
- [ ] **T004**: Criar componente `src/components/portal/PatientAuthGuard.tsx` para redirecionamento seguro para `/portal/login`.
- [ ] **T005**: Criar tela `src/pages/portal/PortalLogin.tsx` com input de telefone com máscara BR e input numérico de OTP de 6 dígitos.
- [ ] **T006**: Criar casca visual `src/components/portal/PatientWebLayout.tsx` (header minimalista desktop + bottom navigation mobile, estilo Stitch).
- [ ] **T007**: Atualizar `src/routes/patients.tsx` (ou extrair `src/routes/portal.tsx`), desacoplando `/portal` do `<ProtectedRoute>` de funcionários e conectando ao `PatientWebLayout`.
- [ ] **T008**: Testes unitários para autenticação de paciente e renderização limpa do layout.

---

## ETAPA 2: Core Clínico, Agendamentos e HEP com Feedback (P1/P2)

- [ ] **T009**: Criar tela de agendamentos `src/pages/portal/PortalAppointments.tsx` com visualização de próximas consultas e histórico.
- [ ] **T010**: Conectar ações de "Confirmar Presença" e "Cancelar Consulta com Motivo" na interface.
- [ ] **T011**: Adicionar modal de "Solicitar Remarcação" permitindo enviar preferências de horário para a recepção.
- [ ] **T012**: Adicionar botão e deep link de Telemedicina (Jitsi Meet) para consultas remotas.
- [ ] **T013**: Atualizar conclusão de exercício no portal para exibir modal de dor (EVA 0-10) e esforço percebido.
- [ ] **T014**: Persistir logs de feedback de exercícios no endpoint `POST /api/patient-portal/exercises/log`.
- [ ] **T015**: Criar tela de Prontuário & Orientações `src/pages/portal/PortalProgress.tsx` consumindo `/api/patient-portal/notes` auditadas.
- [ ] **T016**: Renderizar gráfico interativo de evolução temporal da dor do paciente.

---

## ETAPA 3: Autoatendimento Financeiro, Documentos e PWA (P2/P3)

- [ ] **T017**: Criar tela `src/pages/portal/PortalFinancial.tsx` com saldo de sessões em pacotes e faturas em aberto.
- [ ] **T018**: Implementar modal de pagamento PIX com renderização de QR Code dinâmico e botão Copia e Cola.
- [ ] **T019**: Disponibilizar download de recibos timbrados e notas fiscais de serviço (NFS-e Focus NFe).
- [ ] **T020**: Criar tela `src/pages/portal/PortalDocuments.tsx` com listagem de atestados e pedidos médicos.
- [ ] **T021**: Adicionar área de upload de exames (laudos/imagens) direto para o bucket Cloudflare R2 (`fisioflow-exams`).
- [ ] **T022**: Adicionar botão flutuante de atendimento WhatsApp contextualizado com nome do paciente.
- [ ] **T023**: Implementar modal de consentimento e termos de privacidade LGPD no primeiro acesso.
- [ ] **T024**: Configurar manifesto PWA (`public/portal-manifest.json`) e meta tags para instalação no smartphone.
- [ ] **T025**: Executar testes E2E com Playwright e auditoria final do fluxo completo.
