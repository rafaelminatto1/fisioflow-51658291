# Plano — WhatsApp + calendário do paciente

## Goal

Ao salvar uma avaliação ou sessão, enviar confirmação transacional por WhatsApp com botão **Adicionar ao calendário** e permitir que o paciente escolha entre adicionar somente aquele horário ou ativar, uma única vez, a sincronização automática de todos os agendamentos futuros.

## Current context / assumptions

- Stack: Cloudflare Workers/Hono em `apps/api`, React/Vite em `src`, Expo/React Native em `apps/patient-app`, Neon/Postgres com RLS por `organization_id`.
- O backend já emite `appointment.created` depois do commit em `apps/api/src/routes/appointments.ts`; a fila trata o evento em `apps/api/src/queue.ts:1297` e já envia o template `consulta_confirmada` com nome, data e hora.
- O modal profissional já informa se a confirmação de WhatsApp será enviada em `src/components/schedule/AppointmentModal/index.tsx:178`.
- O app do paciente já lista as sessões em `apps/patient-app/app/(tabs)/appointments.tsx`, e `expo-calendar` já está instalado/configurado em `apps/patient-app/package.json` e `apps/patient-app/app.json`.
- A API do portal já entrega agendamentos em `apps/api/src/routes/patientPortal.ts:726`.
- A integração Google atual em `apps/api/src/routes/calendar.ts` **não deve ser considerada pronta**: o início não exige autenticação, o `state` não é assinado/vinculado a usuário e organização, o callback não troca nem persiste tokens, e a rota de produção foi observada retornando 404. Isso é um gate P0 antes de qualquer sincronização Google real.
- O segredo OAuth anteriormente exposto deve ser rotacionado; jamais copiá-lo para TOML, plano, teste ou log. Sempre representar como `[REDACTED]`.
- Próxima migration disponível: `0225` (a migration `0224_zenfisio_jsonb_staging` já existe).
- A Meta exige opt-in antes de mensagens iniciadas pela clínica. O cadastro do paciente deve registrar finalidade, data, fonte e revogação do consentimento de WhatsApp.
- Não incluir diagnóstico, região corporal, observação clínica ou outro dado sensível no WhatsApp ou no título do calendário. Usar apenas clínica, tipo genérico, profissional, data, hora, duração e endereço público.
- Pesquisa de referência:
  - A Doctoralia anuncia confirmação logo após o agendamento, lembretes por WhatsApp e autonomia para confirmar, alterar ou cancelar; não foi encontrada evidência pública de que ela ofereça uma autorização única para gravar indefinidamente no calendário pessoal. [Doctoralia — comunicação por WhatsApp](https://pro.doctoralia.com.br/funcionalidade/lembretes-confirmacoes-de-consulta-whatsapp/form) e [agendamento online](https://pro.doctoralia.com.br/produtos/funcionalidades/agendamento-online).
  - A família Docplanner salva a visita em “Minhas visitas” e coloca botões de ação nas comunicações, reforçando o padrão “mensagem curta → central de ação”. [Docplanner Help](https://help.docplanner.com/103/doc/wie-sie-einen-termin-mit-demder-fachkraft-vereinbaren-und-welche-benachrichtigungen-gesendet-werden-konnenwerden).
  - Convites do Google podem não entrar automaticamente quando vêm de remetente desconhecido; portanto “enviar convite como attendee” não garante a UX desejada. [Calendly Help](https://help.calendly.com/hc/en-us/articles/13009942892311-How-to-allow-Google-Calendar-invitations-from-unknown-senders).
  - A API Google cria eventos com `events.insert`; `sendUpdates=none` pode prejudicar sincronização externa. [Google Calendar Events.insert](https://developers.google.com/calendar/api/v3/reference/events/insert).
  - Uma assinatura iCal atualiza alterações automaticamente, mas o provedor controla a latência; Outlook informa que pode levar mais de 24 horas. [Microsoft Support](https://support.microsoft.com/en-us/office/import-or-subscribe-to-a-calendar-in-outlook-com-or-outlook-on-the-web-cff1429c-5af6-41ec-a5b4-74f2c278e98c). Apple suporta assinatura por URL. [Apple Support](https://support.apple.com/en-us/102301).
  - `expo-calendar` permite abrir a UI nativa sem permissão ampla; para sincronização local automática, iOS 17+ permite acesso somente de escrita. [Expo Calendar](https://docs.expo.dev/versions/latest/sdk/calendar/).
  - Templates Meta suportam botão URL com uma variável no fim da URL; o valor dinâmico deve ser percent-encoded. [Meta — Template Components](https://developers.facebook.com/docs/whatsapp/business-management-api/message-templates/components/).
  - Opt-in deve identificar a empresa e deixar claro que o paciente aceita comunicações. [Meta — Get Opt-in](https://developers.facebook.com/docs/whatsapp/overview/getting-opt-in/).

## Architecture / proposed approach

Usar um **Calendar Action Hub** público e seguro como destino único do WhatsApp: o botão contém um token aleatório opaco, e a página oferece “Adicionar esta sessão” e “Adicionar todas automaticamente”. Para a primeira opção, servir um `.ics` pontual e também deep-link para o app; para a segunda, oferecer Google OAuth do paciente como caminho instantâneo e uma assinatura iCal privada como fallback universal para Apple/Outlook/outros.

O agendamento continuará sendo salvo primeiro; só depois do commit o evento `appointment.created` entra na fila. A fila cria/recupera um link idempotente, envia o template Meta e agenda a sincronização; falha de WhatsApp ou calendário nunca desfaz o agendamento. Alterações e cancelamentos usam o mesmo mapeamento idempotente para atualizar/remover o evento e o feed.

## UX recomendada

### Jornada do profissional

1. Profissional preenche avaliação/sessão e clica **Salvar**.
2. O agendamento é confirmado imediatamente; o modal fecha sem esperar Meta/Google.
3. Toast: **“Sessão agendada. Enviaremos a confirmação pelo WhatsApp.”**
4. Se o paciente não tiver telefone ou opt-in válido, mostrar aviso não bloqueante com ação **Atualizar cadastro**.
5. Em detalhes do agendamento, mostrar status de entrega: `Na fila`, `Entregue`, `Falhou — reenviar`.

### Mensagem WhatsApp

Template transacional/UTILITY proposto, nome `sessao_agendada_calendario_v1`, idioma `pt_BR`:

```text
Olá, {{1}}! Sua {{2}} na {{3}} foi agendada para {{4}}, às {{5}}, com {{6}}.

Você pode adicionar este horário ao seu calendário e receber atualizações se houver remarcação.
```

Footer:

```text
Mensagem automática de agendamento.
```

Botão URL:

```text
Adicionar ao calendário
```

URL cadastrada na Meta:

```text
https://app.moocafisio.com.br/c/{{1}}
```

- A variável do corpo `{{2}}` deve ser somente `avaliação` ou `sessão`; não usar motivo clínico.
- O sufixo do botão é o token opaco, não o ID do paciente/agendamento.
- Não adicionar um botão “sempre” diretamente no template: o texto de botão tem pouco espaço e a decisão precisa de explicação/consentimento. O hub faz essa escolha com contexto.
- Se o template ainda não estiver `APPROVED`, usar o template atual sem botão e incluir a URL no corpo apenas dentro da janela permitida; nunca enviar texto livre iniciado pela clínica fora da janela de 24h.

Payload para criação do template:

```json
{
  "name": "sessao_agendada_calendario_v1",
  "language": "pt_BR",
  "category": "UTILITY",
  "components": [
    {
      "type": "BODY",
      "text": "Olá, {{1}}! Sua {{2}} na {{3}} foi agendada para {{4}}, às {{5}}, com {{6}}.\n\nVocê pode adicionar este horário ao seu calendário e receber atualizações se houver remarcação.",
      "example": {
        "body_text": [["Rafael", "sessão", "Mooca Fisio", "10/09/2026", "14:00", "Dra. Amanda"]]
      }
    },
    {
      "type": "FOOTER",
      "text": "Mensagem automática de agendamento."
    },
    {
      "type": "BUTTONS",
      "buttons": [
        {
          "type": "URL",
          "text": "Adicionar ao calendário",
          "url": "https://app.moocafisio.com.br/c/{{1}}",
          "example": ["example-token-not-a-real-secret"]
        }
      ]
    }
  ]
}
```

Payload de envio depois da aprovação:

```json
{
  "messaging_product": "whatsapp",
  "to": "<E164_SEM_SINAIS>",
  "type": "template",
  "template": {
    "name": "sessao_agendada_calendario_v1",
    "language": { "code": "pt_BR" },
    "components": [
      {
        "type": "body",
        "parameters": [
          { "type": "text", "text": "Rafael" },
          { "type": "text", "text": "sessão" },
          { "type": "text", "text": "Mooca Fisio" },
          { "type": "text", "text": "10/09/2026" },
          { "type": "text", "text": "14:00" },
          { "type": "text", "text": "Dra. Amanda" }
        ]
      },
      {
        "type": "button",
        "sub_type": "url",
        "index": "0",
        "parameters": [{ "type": "text", "text": "<TOKEN_URL_ENCODED>" }]
      }
    ]
  }
}
```

### Calendar Action Hub

Tela pública `https://app.moocafisio.com.br/c/<token>`:

```text
[ícone de calendário]
Sessão agendada
10 de setembro, quinta-feira · 14:00–15:00
Mooca Fisio · Dra. Amanda

[ Adicionar esta sessão ]        botão primário
[ Adicionar todas automaticamente ] botão secundário

Você controla essa integração e pode desativá-la quando quiser.
```

Após **Adicionar esta sessão**:

- Se o app está instalado: deep-link `fisioflow://appointments/<id>?action=calendar` e abrir o editor nativo do calendário.
- Se não está instalado: mostrar três opções sólidas, sem glassmorphism: `Google Calendar`, `Apple/Outlook (.ics)`, `Copiar detalhes`.
- Não pedir login para o `.ics` pontual; o token já é capability limitada àquela sessão e deve expirar 30 dias após a data.

Após **Adicionar todas automaticamente**:

1. Explicar em uma tela curta: “Novos agendamentos, remarcações e cancelamentos serão atualizados. Não acessaremos outros eventos.”
2. Opções:
   - **Google Calendar — conectar**: OAuth do paciente com escopo mínimo para eventos criados pelo app, quando suportado pelo fluxo adotado; preferir `calendar.app.created`, senão `calendar.events` com justificativa.
   - **Apple, Outlook ou outro — assinar calendário**: URL privada `webcal://.../calendar.ics`; alertar que atualizações dependem do provedor e podem demorar.
   - **Somente neste aparelho** (dentro do patient-app): criar/atualizar eventos no calendário local por `expo-calendar`.
3. Mostrar estado: `Sincronização automática ativa · Google Calendar` e botão **Desativar**.

## Data model

Criar `apps/api/migrations/0225_patient_calendar_sync.sql` e `.down.sql`.

```sql
BEGIN;

CREATE TABLE patient_calendar_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  mode TEXT NOT NULL CHECK (mode IN ('manual', 'google', 'ical_subscription', 'local_device')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('pending', 'active', 'revoked', 'error')),
  provider_account_email TEXT,
  encrypted_refresh_token TEXT,
  token_key_version INTEGER,
  calendar_id TEXT,
  scope TEXT,
  consented_at TIMESTAMPTZ,
  consent_source TEXT,
  revoked_at TIMESTAMPTZ,
  last_synced_at TIMESTAMPTZ,
  last_error_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, patient_id)
);

CREATE TABLE patient_calendar_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  appointment_id UUID REFERENCES appointments(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL CHECK (purpose IN ('appointment_action', 'calendar_subscription', 'oauth_state')),
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ,
  used_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE patient_calendar_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  appointment_id UUID NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
  provider TEXT NOT NULL CHECK (provider IN ('google', 'ical', 'local_device')),
  external_event_id TEXT,
  event_uid TEXT NOT NULL,
  source_version TEXT NOT NULL,
  sync_status TEXT NOT NULL DEFAULT 'pending' CHECK (sync_status IN ('pending', 'synced', 'cancelled', 'error')),
  last_error_code TEXT,
  synced_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, appointment_id, provider)
);

CREATE INDEX idx_patient_calendar_preferences_patient
  ON patient_calendar_preferences (organization_id, patient_id);
CREATE INDEX idx_patient_calendar_links_lookup
  ON patient_calendar_links (token_hash) WHERE revoked_at IS NULL;
CREATE INDEX idx_patient_calendar_events_appointment
  ON patient_calendar_events (organization_id, appointment_id);

ALTER TABLE patient_calendar_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE patient_calendar_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE patient_calendar_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY org_isolation_patient_calendar_preferences
  ON patient_calendar_preferences FOR ALL TO authenticated
  USING (organization_id::text = current_setting('app.org_id', true))
  WITH CHECK (organization_id::text = current_setting('app.org_id', true));
CREATE POLICY org_isolation_patient_calendar_links
  ON patient_calendar_links FOR ALL TO authenticated
  USING (organization_id::text = current_setting('app.org_id', true))
  WITH CHECK (organization_id::text = current_setting('app.org_id', true));
CREATE POLICY org_isolation_patient_calendar_events
  ON patient_calendar_events FOR ALL TO authenticated
  USING (organization_id::text = current_setting('app.org_id', true))
  WITH CHECK (organization_id::text = current_setting('app.org_id', true));

COMMIT;
```

The `.down.sql` must drop only these three tables, child-first, inside a transaction. Never run it during normal rollout.

## API contracts

Public, token-scoped routes mounted under `/api/public/calendar`:

```text
GET  /api/public/calendar/action/:token
GET  /api/public/calendar/action/:token/event.ics
GET  /api/public/calendar/subscription/:token/calendar.ics
POST /api/public/calendar/action/:token/automatic/google/start
POST /api/public/calendar/action/:token/automatic/subscription
POST /api/public/calendar/action/:token/revoke
GET  /api/public/calendar/oauth/google/callback
```

Authenticated patient routes under the existing `/api/patient-portal` router:

```text
GET    /api/patient-portal/calendar/preference
POST   /api/patient-portal/calendar/add/:appointmentId
POST   /api/patient-portal/calendar/automatic
DELETE /api/patient-portal/calendar/automatic
```

Internal queue event payloads:

```ts
export type PatientCalendarSyncEvent = {
  type: "patient-calendar.sync";
  data: {
    organizationId: string;
    patientId: string;
    appointmentId: string;
    operation: "upsert" | "cancel";
  };
};
```

Public action response — never expose token, patient ID, notes or refresh token:

```ts
export type CalendarActionView = {
  appointmentId: string;
  clinicName: string;
  professionalName: string;
  appointmentKind: "avaliação" | "sessão";
  startsAt: string;
  endsAt: string;
  timezone: "America/Sao_Paulo";
  address: string | null;
  automatic: null | {
    mode: "google" | "ical_subscription" | "local_device";
    status: "pending" | "active" | "error";
  };
};
```

## Step-by-step tasks

> Regra para todos os commits: antes de cada `git add`, rodar `git status --short` e adicionar somente os arquivos listados nesta tarefa. O working tree já teve muitos arquivos alterados; nunca usar `git add -A`, `git restore .` ou reset destrutivo.

### 0. Gate de segurança e baseline

1. **Rotacionar a credencial OAuth comprometida (ação manual do proprietário).**
   - Google Auth Platform → Clients → cliente do FisioFlow → criar novo secret/revogar o anterior.
   - Remover qualquer segredo literal de `apps/api/wrangler.toml`; manter somente variáveis públicas.
   - Configurar sem registrar o valor:
     ```bash
     cd "C:/Users/rafal/Documents/PROJETOS PROGRAMACAO/FISIOFLOW/fisioflow-51658291/apps/api"
     pnpm wrangler secret put GOOGLE_CLIENT_SECRET --env staging
     pnpm wrangler secret put GOOGLE_CLIENT_SECRET --env production
     ```
   - Esperado: `Success! Uploaded secret GOOGLE_CLIENT_SECRET` em ambos.
   - Verificar histórico sem imprimir o segredo: pesquisar apenas pelos nomes `GOOGLE_CLIENT_SECRET` e pelo nome do JSON; se o literal entrou em commit, manter o segredo antigo revogado permanentemente.

2. **Auditar o baseline sem editar.**
   ```bash
   git branch --show-current
   git status --short
   git log -5 --oneline
   pnpm --filter @fisioflow/api type-check
   pnpm --filter @fisioflow/api test -- --run
   ```
   - Esperado: branch correta; testes e type-check com exit `0`.
   - Se falhar antes da feature, registrar em `.hermes/plans/` como baseline; não atribuir falhas pré-existentes à feature.

3. **Corrigir e testar `apps/api/src/routes/calendar.ts` antes de reutilizá-lo.**
   - Escrever primeiro `apps/api/src/routes/__tests__/calendar.test.ts` cobrindo: 401 sem usuário no start interno, state assinado/expirável, callback recusa state alterado, token exchange usa o mesmo callback cadastrado, nenhum token aparece na resposta/log.
   - Rodar:
     ```bash
     pnpm --filter @fisioflow/api vitest run src/routes/__tests__/calendar.test.ts
     ```
   - Esperado RED: testes falham no comportamento inseguro atual.
   - Implementar autenticação/state ou isolar a integração profissional da nova integração do paciente; não remendar as duas identidades no mesmo registro.
   - Esperado GREEN: todos os testes novos passam.
   - Commit: `fix(calendar): secure OAuth state and callback contract`.

### 1. Schema e domínio

4. **Escrever teste estrutural da migration.**
   - Criar `apps/api/src/lib/__tests__/patientCalendarMigration.test.ts` para ler `0225_patient_calendar_sync.sql` e exigir as três tabelas, RLS, três policies, três índices e uniques de idempotência.
   - Rodar o teste e confirmar RED por arquivo ausente.

5. **Criar migrations `apps/api/migrations/0225_patient_calendar_sync.sql` e `.down.sql`.**
   - Usar o SQL da seção Data model.
   - Adicionar comments explicando token hash, consentimento e que refresh token é ciphertext.
   - Rodar o teste estrutural e confirmar GREEN.
   - Commit: `feat(calendar): add patient calendar sync schema`.

6. **Adicionar schema Drizzle.**
   - Criar `packages/db/src/schema/patientCalendar.ts` espelhando exatamente a migration e usando `withOrganizationPolicy`.
   - Exportar em `packages/db/src/schema/index.ts`.
   - Rodar:
     ```bash
     pnpm --filter @fisioflow/db type-check
     ```
   - Esperado: exit `0`.
   - Commit: `feat(db): expose patient calendar models`.

7. **Implementar geração/hash de tokens com TDD.**
   - Teste: `apps/api/src/lib/__tests__/patientCalendarTokens.test.ts`.
   - Casos: 32 bytes aleatórios → 64 hex; hash SHA-256 → 64 hex; comparação em tempo constante; token expirado/revogado rejeitado; URL nunca contém UUID.
   - Implementação: `apps/api/src/lib/patientCalendarTokens.ts`.
   - Rodar teste RED, implementar, rodar GREEN.
   - Commit: `feat(calendar): add capability token service`.

8. **Implementar criptografia de refresh token com TDD.**
   - Adicionar binding `CALENDAR_TOKEN_ENCRYPTION_KEY` a `apps/api/src/types/env.ts`; segredo somente por Wrangler.
   - Teste: `apps/api/src/lib/__tests__/tokenVault.test.ts` para round-trip AES-GCM, IV diferente, AAD com `organizationId:patientId`, falha se ciphertext/AAD mudar.
   - Implementação: `apps/api/src/lib/tokenVault.ts`; persistir envelope versionado `{v, iv, ciphertext}` sem plaintext.
   - Rodar RED/GREEN.
   - Commit: `feat(calendar): encrypt patient OAuth tokens`.

### 2. ICS e Calendar Action Hub API

9. **Criar o serializer iCalendar com TDD.**
   - Teste: `apps/api/src/lib/__tests__/ical.test.ts`.
   - Casos: CRLF; escape de vírgula/ponto-e-vírgula/quebra; `UID` estável; `DTSTAMP`; timezone `America/Sao_Paulo`; `METHOD:CANCEL` e `STATUS:CANCELLED`; sem notes/diagnóstico.
   - Implementação: `apps/api/src/lib/ical.ts` com `buildAppointmentIcs()` e `buildPatientFeedIcs()`.
   - Rodar RED/GREEN.
   - Commit: `feat(calendar): generate privacy-safe ics events`.

10. **Criar resolução pública de token com TDD.**
    - Teste: `apps/api/src/lib/__tests__/patientCalendarService.test.ts`.
    - Implementação: `apps/api/src/lib/patientCalendarService.ts`.
    - Casos: token válido resolve somente a sessão vinculada; hash não existe → 404 genérico; expirado/revogado → 410; org cruzada impossível; criação é idempotente para a mesma sessão.
    - Commit: `feat(calendar): add patient calendar domain service`.

11. **Criar rotas públicas.**
    - Teste primeiro em `apps/api/src/routes/__tests__/publicPatientCalendar.test.ts`.
    - Implementar `apps/api/src/routes/publicPatientCalendar.ts` com:
      - `Cache-Control: private, no-store` no action JSON;
      - `Content-Type: text/calendar; charset=utf-8` e `Content-Disposition: attachment` no pontual;
      - feed privado sem IDs sequenciais;
      - rate limit por IP e token hash;
      - respostas sem PII além do estritamente necessário.
    - Montar em `apps/api/src/index.ts` como `/api/public/calendar`.
    - Rodar RED/GREEN.
    - Commit: `feat(calendar): expose token-scoped calendar actions`.

12. **Criar rotas autenticadas do paciente.**
    - Teste primeiro em `apps/api/src/routes/__tests__/patientPortalCalendar.test.ts`.
    - Adicionar handlers a `apps/api/src/routes/patientPortal.ts` ou extrair para `apps/api/src/routes/patientPortalCalendar.ts` e montar no router existente.
    - Exigir paciente autenticado, vínculo `patient_id`, mesma organização e idempotência.
    - Commit: `feat(patient-portal): add calendar preference endpoints`.

### 3. Meta template e envio WhatsApp

13. **Generalizar componentes do template na fila com TDD.**
    - Em `apps/api/src/queue.ts`, substituir a suposição `components: [body]` por `components` completos no payload, preservando compatibilidade com templates atuais.
    - Testes em `apps/api/src/__tests__/queue-whatsapp-template.test.ts`: corpo legado; novo corpo + botão URL; índice `"0"`; token encoded; fallback não vaza token em log.
    - RED/GREEN.
    - Commit: `refactor(whatsapp): support template URL buttons`.

14. **Criar/atualizar template na Meta.**
    - Adicionar definição declarativa `sessao_agendada_calendario_v1` em `apps/api/src/lib/whatsappAutomationTemplates.ts`.
    - Atualizar a rota de registro existente em `apps/api/src/routes/whatsapp-inbox.ts` para aceitar BUTTONS ou criar script idempotente `scripts/register-whatsapp-calendar-template.mjs`.
    - Dry-run deve imprimir payload com exemplos fictícios e nenhum segredo.
    - Execução real somente com confirmação explícita do proprietário.
    - Verificar via Graph API que `status === "APPROVED"`; não considerar `POST 200` como aprovação.
    - Commit: `feat(whatsapp): register appointment calendar template`.

15. **Anexar link idempotente ao `appointment.created`.**
    - Testar `handleAppointmentCreated` extraindo-o de `apps/api/src/queue.ts` para `apps/api/src/lib/appointmentCreatedHandler.ts` (para não testar arquivo de 1.400 linhas).
    - RED: ao receber evento com opt-in, espera criação/recuperação do action token e componente de botão.
    - GREEN: enviar `sessao_agendada_calendario_v1` somente quando `APPROVED`; persistir `appointment_id` no metadata; fallback controlado.
    - Se não houver opt-in, não enviar e registrar código auditável `whatsapp_opt_in_missing` sem telefone no log.
    - Commit: `feat(appointments): send calendar action on booking`.

16. **Sincronizar alterações e cancelamentos.**
    - Testes para `appointment.updated` e cancelamento em `apps/api/src/lib/__tests__/appointmentCalendarEvents.test.ts`.
    - Atualizar `apps/api/src/routes/appointments.ts` para emitir operação `upsert` após remarcação e `cancel` após cancelamento, sempre depois do commit.
    - Não enviar duas confirmações quando criação e edição ocorrem dentro da janela atual de 60 s.
    - Commit: `feat(calendar): sync reschedules and cancellations`.

### 4. Página pública web

17. **Adicionar rota pública no dashboard web.**
    - Criar teste de rota em `src/routes/__tests__/publicCalendarRoute.test.tsx`.
    - Criar `src/pages/public/PatientCalendarActionPage.tsx`.
    - Registrar `/c/:token` no arquivo público correspondente dentro de `src/routes/` (sem `ProtectedRoute`).
    - Estados obrigatórios: loading, válido, expirado, revogado, erro genérico, adicionado, automático ativo.
    - Commit: `feat(web): add patient calendar action hub`.

18. **Implementar UI do hub com hierarquia fixa.**
    - Criar `src/components/patient-calendar/AppointmentSummary.tsx`, `CalendarActionButtons.tsx`, `AutomaticCalendarSheet.tsx`.
    - Superfícies sólidas; CTA primário único; altura mínima 44 px; contraste WCAG AA; PT-BR; data local sem conversão UTC indevida.
    - Testar teclado, foco inicial no título e `aria-live` para resultado.
    - Commit: `feat(web): polish calendar hub UX`.

19. **Adicionar ações por provedor.**
    - Google: construir URL oficial `calendar.google.com/calendar/render?action=TEMPLATE...` somente para adição pontual, sem informações clínicas.
    - Apple/Outlook: baixar `.ics` do backend.
    - Automático: abrir consent sheet, nunca ativar por clique acidental.
    - Testes devem afirmar URLs codificadas e ausência de `notes`.
    - Commit: `feat(web): add calendar provider actions`.

### 5. Patient app

20. **Criar serviço nativo de calendário com TDD.**
    - Criar `apps/patient-app/lib/calendar.ts` e `apps/patient-app/lib/calendar.test.ts`.
    - Funções: `presentAppointmentEvent`, `enableLocalAutomaticCalendar`, `upsertLocalAppointmentEvent`, `removeLocalAppointmentEvent`.
    - Usar editor nativo para a ação pontual; solicitar somente escrita para o modo automático quando suportado.
    - Persistir `appointmentId → nativeEventId` em AsyncStorage, nunca em logs.
    - Commit: `feat(patient-app): add native calendar service`.

21. **Adicionar ações ao card/detalhe da sessão.**
    - Em `apps/patient-app/app/(tabs)/appointments.tsx`, tornar o card pressionável e abrir um bottom sheet/detalhe.
    - Criar `apps/patient-app/components/AppointmentCalendarActions.tsx`.
    - Botões: `Adicionar ao calendário` e, se inativo, `Adicionar sempre automaticamente`; se ativo, badge `Calendário automático ativo`.
    - Testar loading, permissão negada, duplicidade e sucesso.
    - Commit: `feat(patient-app): expose calendar actions on appointments`.

22. **Integrar o modo local à fila offline-first.**
    - No processamento de deltas em `apps/patient-app/lib/sync/queue.ts`, após atualizar agendamentos, chamar upsert/remove somente se preferência local estiver ativa.
    - Testar retry, idempotência e cancelamento.
    - Não depender de background execution para prometer instantaneidade; a UI deve dizer “Atualiza quando o app sincronizar”.
    - Commit: `feat(patient-app): sync appointments to device calendar`.

23. **Configurar universal/app links.**
    - Atualizar `apps/patient-app/app.json` com associated domains/intent filters para `https://app.moocafisio.com.br/c/*`.
    - Publicar e verificar `apple-app-site-association` e `assetlinks.json` no host web.
    - Testar link com app instalado e sem app.
    - Commit: `feat(patient-app): add calendar action deep links`.

### 6. Sincronização automática Google

24. **Implementar OAuth do paciente separado do OAuth profissional.**
    - Arquivo: `apps/api/src/lib/patientGoogleCalendar.ts`.
    - State assinado deve conter somente nonce/record ID, expirar em 10 min, ser single-use e estar vinculado a `organization_id`, `patient_id` e callback exato.
    - `access_type=offline`, `prompt=consent` apenas na conexão inicial.
    - Callback troca code, valida scope, cifra refresh token, apaga/consome state e nunca retorna token ao frontend.
    - Teste em `apps/api/src/lib/__tests__/patientGoogleCalendar.test.ts` com state adulterado, replay, callback divergente, refresh token ausente e sucesso.
    - Commit: `feat(calendar): add patient Google OAuth flow`.

25. **Implementar upsert idempotente no Google.**
    - Arquivo: `apps/api/src/lib/googleCalendarSync.ts`.
    - `source_version` = hash dos campos públicos do evento; se não mudou, no-op.
    - Se há `external_event_id`, usar update/patch; senão insert e persistir ID.
    - Cancelamento deleta o evento criado pelo app; 404 da Google conta como estado final idempotente.
    - Tratar 401 com refresh único, 429/5xx com retry/backoff e 4xx permanente como `error` sem loop.
    - Testes mockados em `apps/api/src/lib/__tests__/googleCalendarSync.test.ts`.
    - Commit: `feat(calendar): sync patient events to Google`.

26. **Adicionar consumidor de `patient-calendar.sync`.**
    - Declarar tipo de fila em `apps/api/src/queue.ts` sem `as any` novo.
    - Rodar a sincronização dentro do contexto de organização.
    - Observar idempotência quando a Cloudflare Queue entrega a mesma mensagem mais de uma vez.
    - Commit: `feat(queue): process patient calendar sync events`.

### 7. Configuração clínica, consentimento e observabilidade

27. **Adicionar preferências administrativas.**
    - Reutilizar `scheduling_notification_settings`: toggle `send_calendar_action_whatsapp`, padrão `false` até template aprovado; campo somente visual com status do template Meta.
    - Atualizar a tela existente de Configurações → Políticas, não criar outra seção concorrente.
    - Testar que desligado impede botão/template sem impedir o agendamento.
    - Commit: `feat(settings): control calendar WhatsApp actions`.

28. **Registrar opt-in e opt-out de WhatsApp.**
    - Reusar mecanismo de consentimento existente se houver; caso não haja, adicionar migration separada `0226_whatsapp_consent.sql` somente após busca confirmar ausência.
    - O cadastro deve exibir: “Aceito receber confirmações e atualizações de agendamento da Mooca Fisio pelo WhatsApp.”
    - Armazenar `consented_at`, `source`, versão do texto e `revoked_at`.
    - Honrar STOP/SAIR/parar no webhook existente.
    - Commit: `feat(lgpd): audit WhatsApp appointment consent`.

29. **Adicionar telemetria sem PII.**
    - Eventos: `calendar_link_sent`, `calendar_hub_opened`, `calendar_single_added`, `calendar_auto_started`, `calendar_auto_active`, `calendar_sync_failed`, `calendar_revoked`.
    - Dimensões permitidas: org ID, appointment ID, provider, status/error code; não telefone, e-mail, token, título, URL completa.
    - Criar dashboard/funil: enviado → aberto → pontual/automático → ativo.
    - Commit: `feat(observability): track calendar adoption funnel`.

## Tests / validation

### Contratos unitários e integração

Rodar com `set -o pipefail` para não mascarar exit codes:

```bash
set -o pipefail
pnpm --filter @fisioflow/api vitest run \
  src/lib/__tests__/patientCalendarTokens.test.ts \
  src/lib/__tests__/tokenVault.test.ts \
  src/lib/__tests__/ical.test.ts \
  src/lib/__tests__/patientCalendarService.test.ts \
  src/lib/__tests__/patientGoogleCalendar.test.ts \
  src/lib/__tests__/googleCalendarSync.test.ts \
  src/routes/__tests__/publicPatientCalendar.test.ts \
  src/routes/__tests__/patientPortalCalendar.test.ts
```

Esperado: todos os arquivos verdes, exit `0`, sem snapshot contendo token/telefone/e-mail.

```bash
pnpm --filter @fisioflow/api type-check
pnpm --filter @fisioflow/db type-check
pnpm --filter @fisioflow/patient-app exec tsc --noEmit
pnpm run lint
pnpm run build
```

Esperado: todos exit `0`. Se Jest do patient-app repetir OOM, executar apenas os testes novos com worker único e heap controlado; não declarar a suíte verde sem exit code real:

```bash
cd apps/patient-app
NODE_OPTIONS='--max-old-space-size=6144' pnpm jest lib/calendar.test.ts --runInBand --detectOpenHandles
```

### Validação da migration

1. Criar branch efêmera Neon.
2. Aplicar somente `0225_patient_calendar_sync.sql`.
3. Verificar:
   - três tabelas;
   - RLS habilitada;
   - policies por organização;
   - duplicidade de `(organization_id, appointment_id, provider)` falha;
   - sessão de org A não lê org B.
4. Rodar `.down.sql` apenas na branch efêmera e confirmar que somente as três tabelas são removidas.

### Validação Meta em staging

1. Template `sessao_agendada_calendario_v1` deve estar `APPROVED`, categoria `UTILITY`, `pt_BR`.
2. Usar paciente de teste com opt-in explícito e sem dados clínicos reais.
3. Criar sessão em staging.
4. Confirmar:
   - agendamento retorna sucesso antes da mensagem;
   - uma única mensagem chega;
   - botão abre HTTPS válido;
   - URL não mostra IDs/e-mail/telefone;
   - action endpoint usa `no-store`;
   - status Meta é lido de webhook/consulta, não presumido.
5. Remarcar: hub e feed mostram a nova hora; não duplica evento.
6. Cancelar: Google/local removem; iCal emite cancelamento/omite conforme estratégia testada.

### E2E do app do paciente

Criar Playwright/Detox/Maestro conforme harness já usado no projeto:

1. Abrir sessão agendada.
2. Tocar `Adicionar ao calendário`.
3. Confirmar editor nativo com título genérico, horário, endereço e lembrete.
4. Salvar; voltar e tocar novamente; não criar duplicata silenciosa.
5. Ativar automático; aceitar permissão write-only; sincronizar outra sessão; confirmar novo evento.
6. Remarcar e sincronizar; confirmar atualização do mesmo evento.
7. Cancelar e sincronizar; confirmar remoção.
8. Negar permissão; app continua funcional e oferece `.ics`.

### E2E Google staging

1. Adicionar o Gmail real do testador em Google Auth Platform → Audience → Test users. Não criar “Rafael teste”.
2. Abrir hub com token válido e escolher automático → Google.
3. Autorizar o Gmail real.
4. Verificar preference `active` sem ler token em claro.
5. Criar um agendamento fictício sem dados clínicos.
6. Confirmar no Google Calendar que um único evento entrou.
7. Remarcar e confirmar atualização do mesmo evento.
8. Cancelar e confirmar remoção.
9. Desativar no hub/app e verificar token revogado/ciphertext inutilizável e nenhuma sincronização nova.
10. Repetir em produção somente depois de staging passar integralmente.

### Rollout

1. Deploy API staging com feature flag `PATIENT_CALENDAR_SYNC_ENABLED=false`.
2. Aplicar migration staging.
3. Aprovar template Meta e executar E2E.
4. Ativar somente para organização piloto.
5. Monitorar 48 h: erro Meta, taxa de abertura, duplicatas, erros Google, opt-outs.
6. Deploy produção ainda com flag global desligada.
7. Aplicar migration produção.
8. Ativar para Mooca Fisio; validar com agendamento fictício e Gmail real do proprietário.
9. Expandir gradualmente; rollback lógico = desligar flags e envio, sem executar `.down.sql`.

## Risks, tradeoffs, and open questions

### Decisões recomendadas

- **Não criar um usuário Gmail “Rafael teste”.** O Gmail real entra como test user enquanto o app OAuth está em Testing. Um paciente fictício no FisioFlow pode ser usado para evitar dados clínicos reais.
- **MVP em duas camadas:** primeiro botão WhatsApp + `.ics` pontual + app nativo; depois automático Google/iCal. Isso entrega valor antes de depender da aprovação OAuth/Meta completa.
- **Google OAuth e feed iCal são complementares:** Google dá atualização rápida; feed é universal, porém sofre polling lento.
- **Não usar apenas attendee/invite:** as regras antispam do Google impedem garantir adição automática para remetentes novos.
- **Não bloquear salvar:** mensageria e calendário são efeitos pós-commit, com retry e estado observável.

### Riscos

- **Segredo comprometido:** risco crítico até rotação/revogação; bloqueia produção.
- **Template Meta rejeitado/recategorizado:** manter conteúdo estritamente transacional, sem marketing.
- **OAuth app em Testing:** refresh tokens de apps externos em Testing podem ter limitações/expiração; confirmar política atual do projeto Google antes de prometer sincronização contínua em produção.
- **Latência iCal:** provedores decidem quando buscar atualizações; comunicar isso claramente.
- **Duplicatas:** três canais (Google, iCal, local device) podem criar eventos paralelos se o paciente ativar mais de um. A UI deve mostrar o modo ativo e alertar antes de trocar.
- **Token de subscription vazado:** é uma capability de longo prazo; permitir regenerar/revogar, não logar URL e usar hash no banco.
- **Timezone/DST:** persistir instante e timezone da clínica; nunca montar a partir de `new Date('YYYY-MM-DD')` sem timezone explícito.
- **LGPD:** calendário pessoal é sistema externo. Consentimento deve ser específico, revogável e auditado; não enviar conteúdo clínico.
- **App em background:** sincronização local depende do app rodar/sincronizar; não vender como instantânea.
- **Working tree grande:** fazer commits seletivos e pequenos; nunca usar `git add -A`.

### Open questions antes da implementação da fase automática

1. O automático deve permitir somente um destino ativo por paciente (recomendado) ou múltiplos calendários?
2. Qual domínio público definitivo hospedará `/c/:token`: `app.moocafisio.com.br` ou outro domínio já publicado?
3. Endereço da clínica deve entrar no evento ou apenas o nome da unidade?
4. Cancelamento deve apagar o evento ou mantê-lo riscado como cancelado? Recomendação: apagar Google/local e publicar cancelamento compatível no feed.
5. O paciente poderá escolher lembrete padrão (ex.: 24 h e 2 h) ou a clínica define? Recomendação MVP: clínica define 24 h; personalização depois.
6. O texto de opt-in WhatsApp já existe no cadastro/termo LGPD? Confirmar antes de criar migration `0226`.
7. O produto será publicado como app OAuth externo em produção ou ficará em Testing restrito durante o piloto?
