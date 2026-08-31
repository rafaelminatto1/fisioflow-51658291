# Respostas para Formulário WhatsApp Business Messaging — FisioFlow

---

## 1. Como esse app usará o whatsapp_business_messaging?

**Descreva como seu aplicativo usa esta permissão ou recurso:**

> FisioFlow é um sistema de gestão para clínicas de fisioterapia no Brasil. Usamos a **WhatsApp Business API** exclusivamente para comunicação **transacional e operacional** com pacientes, com consentimento explícito (opt-in) registrado por organização (clínica), em conformidade com a **LGPD (Lei 13.709/2018)** e as políticas do WhatsApp.
>
> **Casos de uso implementados:**
> 1. **Confirmação e lembrete de agendamentos** (templates aprovados: `confirmacao_agendamento`, `lembrete_sessao`, `solicitar_confirmacao`, `cancelamento`, `oferta_vaga`)
> 2. **Prescrição de exercícios domiciliares** (template `prescricao` com link seguro para portal do paciente)
> 3. **Caixa de entrada compartilhada (Shared Inbox)** para equipe da clínica responder dúvidas operacionais (reagendamento, localização, documentação)
> 4. **Automações baseadas em regras** (resposta automática fora do horário, escalação por SLA, atribuição a fisioterapeuta responsável)
> 5. **Rastreamento de consentimento** (tabela `wa_opt_in_out` com auditoria completa de opt-in/opt-out por paciente)
>
> **NÃO enviamos:** marketing não solicitado, promoções, spam, ou mensagens sem template aprovado. Toda comunicação é iniciada pela clínica em resposta a ação do paciente (agendamento, sessão finalizada, dúvida) ou via template de utilidade aprovado.

---

## 2. Analise as políticas do whatsapp_business_messaging e informe-nos como você pretende usá-lo

> **Conformidade com políticas do WhatsApp Business:**
>
> ✅ **Opt-in explícito:** Pacientes consentem via formulário digital LGPD-compliant ou iniciam conversa. Armazenamos timestamp, origem e IP em `wa_opt_in_out`.
>
> ✅ **Apenas templates aprovados:** 6 templates de categoria `UTILITY` (appointment, reminder, clinical, waitlist). Zero templates de marketing.
>
> ✅ **Janela de 24h:** Respostas livres apenas dentro de 24h da última mensagem do paciente. Fora da janela, só templates.
>
> ✅ **LGPD / Data Protection:**
> - Multi-tenancy com RLS PostgreSQL (isolamento por `organizationId`)
> - Auditoria completa em D1 + Analytics Engine (ações: `whatsapp.message_sent`, `whatsapp.opt_in`, `whatsapp.opt_out`)
> - Direito ao esquecimento via anonimização (função `deleteContactData` em `compliance-service.ts`)
> - Exportação de dados (portabilidade) via `exportContactData`
> - Criptografia em trânsito (TLS 1.3) e em repouso (Neon AES-256, R2 AES-256)
>
> ✅ **Rate limiting & SLA:** Configuração por organização (`wa_sla_config`) com `firstResponseMinutes`, `resolutionMinutes`, `businessHoursOnly`, escalação automática.
>
> ✅ **RBAC:** Permissões por role (`admin`, `fisioterapeuta`, `recepcionista`, `estagiario`) — ex.: fisioterapeuta só vê conversas dos seus pacientes.
>
> ✅ **Webhook seguro:** Validação de assinatura `X-Hub-Signature-256`, idempotência via `wa_raw_events`, processamento assíncrono via Cloudflare Queues.

---

## 3. Carregue o screencast mostrando a experiência do usuário de ponta a ponta

> **Roteiro do vídeo (2-3 min):**
> 1. **Paciente agenda** → recebe template `confirmacao_agendamento` no WhatsApp
> 2. **Clínica visualiza** na Shared Inbox (tempo real via WebSocket)
> 3. **Recepcionista responde** dúvida do paciente (janela 24h)
> 4. **Sessão finalizada** → paciente recebe `prescricao` com link do exercício
> 5. **Paciente pede "SAIR"** → opt-out registrado, mensagens param, auditoria gerada
> 6. **Admin acessa** relatório de consentimento e SLA no dashboard
>
> **Formato:** MP4, 1080p, narração em PT-BR, sem dados reais de pacientes (usar dados de teste).

---

## 4. Verifique se você fez as ligações de teste de API exigidas

> ✅ **Testes realizados em ambiente de staging (Cloudflare Workers + Neon branch):**
> - Envio de todos os 6 templates via `WHATSAPP_QUEUE` (Cloudflare Queues)
> - Recebimento de webhooks (mensagens, status `delivered`/`read`/`failed`)
> - Validação de assinatura HMAC SHA-256
> - Fluxo opt-in/opt-out completo com auditoria
> - SLA breach simulation (escalação automática)
> - RBAC: tentativas de acesso cross-organização bloqueadas por RLS
> - Rate limiting: 80 msg/s respeitado via queue backpressure
> - Testes de idempotência: reentrega de webhook não duplica mensagens
> - Teste de falha graciosa: queue retry com backoff exponencial

---

## 5. Você concorda que está em conformidade com o uso permitido.

> ✅ **Sim, confirmo conformidade total.** FisioFlow usa WhatsApp Business API exclusivamente para:
> - Comunicação transacional/operacional de saúde (agendamentos, prescrições clínicas)
> - Suporte ao paciente via Shared Inbox (dúvidas operacionais)
> - Com consentimento explícito, auditoria LGPD, templates aprovados, sem marketing
> - Isolamento multi-tenant, criptografia, retenção conforme CFM 2.145/2016 (20 anos prontuário)

---

## 6. Descrição do negócio

> **FisioFlow** — Sistema SaaS B2B para clínicas de fisioterapia no Brasil.
>
> **Público:** Clínicas (organizações) e seus pacientes.
>
> **Funcionalidades core:** Agendamento, prontuário eletrônico (Observação Livre/SOAP), prescrição de exercícios com IA, telemedicina (Jitsi), faturamento NFS-e (Focus NFe), WhatsApp Business shared inbox + automações.
>
> **Stack:** Cloudflare Workers (Hono) + Neon Postgres 17 (Drizzle ORM, RLS) + Cloudflare R2/D1/Queues/AI Gateway + React 19 + Tailwind v4 + Shadcn/Radix.
>
> **Conformidade:** LGPD, CFM, ANVISA, LGPD Art. 7 (consentimento), Art. 18 (direitos do titular), Art. 37 (auditoria), Resolução CFM 2.145/2016 (retenção 20 anos).
>
> **Website:** https://fisioflow.com.br (em desenvolvimento)
>
> **Contato técnico:** rafalegollas@hotmail.com

---

## Apêndice: Referências Técnicas (para revisão do Meta)

| Componente | Arquivo / Localização |
|------------|----------------------|
| Rotas WhatsApp | `apps/api/src/routes/whatsapp.ts` |
| Schema DB (WhatsApp) | `src/server/db/schema/whatsapp-inbox.ts` |
| Templates padrão | `apps/api/src/routes/whatsapp.ts` (linhas ~150-200) |
| Automações | `wa_automation_rules` table + `apps/api/src/services/whatsapp-automation.ts` |
| SLA Config | `wa_sla_config` / `wa_sla_tracking` tables |
| Consentimento (Opt-in/out) | `wa_opt_in_out` table + `apps/api/src/services/compliance-service.ts` |
| Auditoria LGPD | `apps/api/src/lib/auditLog.ts` + D1 `audit_log` table |
| RLS Multi-tenant | `src/server/db/schema/rls_helper.ts` |
| RBAC WhatsApp | `apps/api/src/middleware/whatsapp-rbac.ts` |
| Queue Processing | `WHATSAPP_QUEUE` binding no `wrangler.toml` |
| Webhook Handler | `apps/api/src/routes/whatsapp.ts` (endpoint `/webhook`) |
| Anonimização LGPD | `apps/api/src/services/compliance-service.ts` → `deleteContactData()` |
| Exportação dados | `apps/api/src/services/compliance-service.ts` → `exportContactData()` |

---

*Documento gerado automaticamente para submissão no Meta Developer Dashboard.*
*Última atualização: 2026-08-31*