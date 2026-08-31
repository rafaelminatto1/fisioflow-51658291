# Cloudflare Binding Inventory

**Created**: 2026-04-28  
**Scope**: `apps/api/wrangler.toml`, root `wrangler.toml`

## API Worker

| Binding                         | Type              | Default/Production Resource                                     | Staging Resource                                                        | Data Bearing      | PHI Risk   | Status                                       |
| ------------------------------- | ----------------- | --------------------------------------------------------------- | ----------------------------------------------------------------------- | ----------------- | ---------- | -------------------------------------------- |
| `HYPERDRIVE`                    | Hyperdrive        | `12b9fefcfbc04074a63342a9212e1b4f`                              | `37189eb42d314a0a8fd0e169a2b27ad1`                                      | Yes               | High       | Isolated                                     |
| `MEDIA_BUCKET`                  | R2                | `fisioflow-media`                                               | `fisioflow-media-staging`                                               | Yes               | High       | Isolated                                     |
| `FISIOFLOW_CONFIG`              | KV                | `4284b33fa7ed40b6bc9c59b6041c03ed`                              | `774bb5738e634d7ea9dc53d410a13218`                                      | Yes               | Medium     | Isolated                                     |
| `DB`                            | D1                | `fisioflow-db` / `bf781be2-527d-471d-9cf2-dd18f8e6c2b2`         | `fisioflow-db-staging` / `39b12788-3de4-4421-b5c3-1cc594abe207`         | Yes               | Medium     | Isolated                                     |
| `EDGE_CACHE`                    | D1                | `fisioflow-edge-cache` / `9eba3eb7-5486-49d0-9684-c325f8b1ddc2` | `fisioflow-edge-cache-staging` / `adb59c9c-f22b-467d-a04e-e8e54cf987ed` | Yes               | Medium     | Isolated                                     |
| `ANALYTICS`                     | Analytics Engine  | `fisioflow_events`                                              | `fisioflow_events_staging`                                              | Yes               | Low/Medium | Isolated                                     |
| `CLINICAL_KNOWLEDGE`            | Vectorize         | `fisioflow-clinical`                                            | `fisioflow-clinical-staging`                                            | Yes               | High       | Isolated                                     |
| `EVENTS_PIPELINE`               | Pipeline stream   | `701aff68d26e4c45a29f090389bcd4f2`                              | `cbf62503169e4dadacbcb72b0534100f`                                      | Yes               | Medium     | Isolated                                     |
| `WORKFLOW_APPOINTMENT_REMINDER` | Workflow          | `appointment-reminder`                                          | `appointment-reminder`                                                  | Yes               | Medium     | Shared name, env-scoped binding              |
| `WORKFLOW_PATIENT_ONBOARDING`   | Workflow          | `patient-onboarding`                                            | `patient-onboarding`                                                    | Yes               | Medium     | Shared name, env-scoped binding              |
| `WORKFLOW_NFSE`                 | Workflow          | `nfse-emission`                                                 | `nfse-emission`                                                         | Yes               | High       | Shared name, env-scoped binding              |
| `WORKFLOW_HEP_COMPLIANCE`       | Workflow          | `hep-compliance`                                                | `hep-compliance`                                                        | Yes               | High       | Shared name, env-scoped binding              |
| `WORKFLOW_DISCHARGE`            | Workflow          | `patient-discharge`                                             | `patient-discharge`                                                     | Yes               | High       | Shared name, env-scoped binding              |
| `WORKFLOW_REENGAGEMENT`         | Workflow          | `patient-reengagement`                                          | `patient-reengagement`                                                  | Yes               | Medium     | Shared name, env-scoped binding              |
| `WORKFLOW_DIGITAL_TWIN`         | Workflow          | `patient-digital-twin`                                          | `patient-digital-twin`                                                  | Yes               | High       | Bound in staging                             |
| `ORGANIZATION_STATE`            | Durable Object    | `OrganizationState`                                             | `OrganizationState`                                                     | Yes               | Medium     | Class shared, namespace env-scoped by Worker |
| `PATIENT_AGENT`                 | Durable Object    | `PatientAgent`                                                  | `PatientAgent`                                                          | Yes               | High       | Class shared, namespace env-scoped by Worker |
| `ASSESSMENT_LIVE_SESSION`       | Durable Object    | `AssessmentLiveSession`                                         | `AssessmentLiveSession`                                                 | Yes               | High       | Class shared, namespace env-scoped by Worker |
| `AI`                            | Workers AI        | Account binding                                                 | Account binding                                                         | No direct storage | Medium     | Shared account capability                    |
| `BROWSER`                       | Browser Rendering | Account binding                                                 | Account binding                                                         | No direct storage | Medium     | Shared account capability                    |
| `CF_API_TOKEN`                  | Secret            | `cfut_nIzBH11aNhLdHtyb26nuAbSxi7sNaDYb62VXYmNZca7ad64c`        | Same                                                                    | No                | High       | Cloudflare AI Gateway auth                   |
| `CF_ACCOUNT_ID`                 | Var               | `32156f9a72a32d1ece28ab74bcd398fb`                              | Same                                                                    | No                | Low        | Cloudflare account ID                        |
| `AI_SEARCH`                     | AI Search         | `fisioflow-rag` & `fisioflow-rag-paciente`                      | `fisioflow-rag-staging`                                                 | Yes               | High       | Isolated                                     |
| `AGENT_MEMORY`                  | Agent Memory      | Future beta release                                             | Future beta release                                                     | Yes               | High       | Waitlist blocked                             |
| `BACKGROUND_QUEUE`              | Queue             | `fisioflow-background-tasks`                                    | `fisioflow-background-tasks-staging`                                    | Yes               | Medium     | Isolated                                     |

## API Variables

| Variable                   | Production                        | Staging                           | Notes                                                     |
| -------------------------- | --------------------------------- | --------------------------------- | --------------------------------------------------------- |
| `ENVIRONMENT`              | `production`                      | `staging`                         | Correctly separated                                       |
| `R2_PUBLIC_URL`            | `https://media.moocafisio.com.br` | R2 dev URL                        | Correctly separated                                       |
| `ALLOWED_ORIGINS`          | Production domains and dev URLs   | Staging and localhost             | Review production dev URLs before final hardening         |
| `NEON_AUTH_*`              | Production Neon Auth host         | Staging Neon Auth host            | Correctly separated                                       |
| `FISIOFLOW_AI_GATEWAY_URL` | Production gateway                | Staging gateway                   | Correctly separated                                       |
| `CF_ACCOUNT_ID`            | `32156f9a72a32d1ece28ab74bcd398fb` | Same                              | Cloudflare account ID                                     |
| `TURNSTILE_SITE_KEY`       | Shared site key                   | Shared site key                   | Acceptable only if dashboard domain rules cover both envs |
| `MONITOR_NTFY_TOPIC`       | Production topic                  | Staging topic                     | Environment-specific                                      |
| `MONITOR_HEALTH_URL`       | Production readiness URL          | Staging workers.dev readiness URL | Environment-specific                                      |
| `MONITOR_AI_GATEWAY_URL`   | `https://gateway.ai.cloudflare.com/v1/32156f9a72a32d1ece28ab74bcd398fb/fisioflow-gateway/health` | Staging gateway health | Cloudflare AI Gateway native health check |

## AI Models (Workers AI + Cloudflare AI Gateway)

### Workers AI (Free on Workers Paid Plan)

| Model ID | Registry Key | Capabilities | Context | Cost |
|----------|--------------|--------------|---------|------|
| `@cf/zai-org/glm-5.3-flash` | `glm_5_3_flash` | chat, vision, thinking, function-calling | 200K | **Free** |
| `@cf/moonshotai/kimi-k2.7-code` | `kimi_k2_7_code` | chat, thinking, function-calling | 262K | **Free** |
| `@cf/deepseek-ai/deepseek-v4-flash-0731` | `deepseek_v4_flash` | chat, thinking | 1M | **Free** |
| `@cf/deepseek-ai/deepseek-v4-pro-0813` | `deepseek_v4_pro` | chat, thinking, function-calling | 1M | **Free** |
| `@cf/openai/gpt-oss-120b` | `gpt_oss_120b` | chat, thinking | 128K | **Free** |
| `@cf/openai/gpt-oss-20b` | `gpt_oss_20b` | chat | 128K | **Free** |
| `@cf/qwen/qwen3.8-27b` | `qwen_3_8_27b` | chat, thinking | 262K | **Free** |
| `@cf/meta/llama-3.3-70b-instruct-fp8-fast` | `llama_3_3_70b` | chat | — | **Free** |
| `@cf/meta/llama-3.1-8b-instruct-fast` | `llama_3_1_8b` | chat, JSON mode | — | **Free** |
| `@cf/meta/llama-4-scout-17b-16e-instruct` | `llama_4_scout` | chat, vision | — | **Free** |
| `@cf/zai-org/glm-5.2` | `glm_5_2` | chat, thinking, function-calling | 262K | **Free** |
| `@cf/openai/whisper-large-v3-turbo` | `whisper` | audio, transcription | — | **Free** |
| `@cf/baai/bge-m3` | `embeddings_bge_m3` | embeddings (1024d) | — | **Free** |

### Cloudflare AI Gateway (Pay-per-token, Unified Billing)

| Model ID | Provider | Capabilities | Context | Input/Output per 1M tokens (USD) |
|----------|----------|--------------|---------|----------------------------------|
| `openai/gpt-5-mini` | OpenAI | chat, vision, thinking, function-calling | 400K | $0.25 / $2.00 |
| `google/gemini-3.5-flash` | Google | chat, vision, thinking | 1M | $0.50 / $3.00 |
| `anthropic/claude-sonnet-5` | Anthropic | chat, thinking, function-calling | 200K | $3.00 / $15.00 |
| `openai/gpt-5` | OpenAI | chat, vision, thinking, function-calling | 400K | $1.25 / $10.00 |
| `google/gemini-3.6-flash` | Google | chat, vision, thinking | 1M | $1.50 / $7.50 |

### Routing Strategy (AIRouter)

| Complexity | Task Examples | Model (Provider) | Cost |
|------------|---------------|------------------|------|
| Low | `patient_message`, `exercise_suggestion`, `rag_answer` | `llama-3.1-8b-fast` (Workers AI) | **Free** |
| Medium | `soap_draft`, `clinical_summary`, `discharge_summary` | `glm-5.3-flash` (Workers AI) | **Free** |
| High (text) | `clinical_reasoning`, `treatment_planning`, `patient_360_analysis` | `gpt-5-mini` (Gateway) | ~$0.25/$2 |
| High (vision) | `image_analysis`, `document_analysis` | `gemini-3.5-flash` (Gateway) | ~$0.50/$3 |
| High (reasoning) | `patient_360_analysis`, `treatment_planning` | `claude-sonnet-5` (Gateway) | ~$3/$15 |

## Web Asset Worker

| Binding  | Type                  | Production Resource | Staging Resource  | Data Bearing | Status                   |
| -------- | --------------------- | ------------------- | ----------------- | ------------ | ------------------------ |
| `ASSETS` | Workers Static Assets | `./apps/web/dist`   | `./apps/web/dist` | No           | Shared build output path |

## Immediate Risks

1. Staging monitor URL uses the expected workers.dev host and should be confirmed after deploy.
2. NFS-e mTLS binding is typed in `Env` but not configured in Wrangler.

## Recommended Resource Names

| Resource                 | Recommended Staging Name                                                      |
| ------------------------ | ----------------------------------------------------------------------------- |
| Vectorize clinical index | `fisioflow-clinical-staging`                                                  |
| Pipeline stream          | `cbf62503169e4dadacbcb72b0534100f`                                            |
| Workflow digital twin    | `patient-digital-twin-staging` or same workflow name if Cloudflare env-scoped |
| Monitor URL var          | `MONITOR_HEALTH_URL`                                                          |
