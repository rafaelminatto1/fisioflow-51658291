# Design Specification: AI Copilot Auto-Router, Hyperdrive Direct Intent SQL, PubMed Resilience & USP Institutional Proxy

**Date:** 2026-08-08  
**Status:** Approved by User & Spec Reviewer  
**Target Module:** `apps/api` (Cloudflare Workers API) & `src/components/ai` (Frontend Copilot)

---

## 1. Overview & Business Objectives

The FisioFlow AI Copilot is designed for physical therapy professionals in São Paulo, Brazil. This specification addresses three major operational and user experience requirements:

1. **Sub-Second Intent Auto-Routing**: Eliminates manual LLM model selection in the UI. Intent classification routes deterministic queries (e.g., daily appointments, patient lookups) directly to Cloudflare Hyperdrive SQL for sub-150ms execution, while complex clinical/academic queries are auto-routed to the optimal Cloudflare Workers AI LLM (`Llama 3.1 8B`, `DeepSeek R1 32B`, `Llama 3.3 70B`, or `Qwen 2.5 72B`).
2. **PubMed & Evidence Search Resilience**: Guarantees non-empty scientific evidence retrieval by implementing 3-tier fallback cascading (Strict Publication Type -> Broad Keyword Search -> OpenAlex/EuropePMC API fallback) and clinical query normalization.
3. **USP Institutional EZProxy Access**: Enables clinic-wide access to paywalled academic journals by automatically formatting article links with the USP EZProxy URL structure (`https://doi-org.ezp.usp.br/{doi}` or `https://ezp.usp.br/login?url=https://doi.org/{doi}`) and integrating Unpaywall/EuropePMC full-text retrieval.

---

## 2. Architecture & System Flow

```mermaid
flowchart TD
    UserQuery[User Query / Quick Prompt] --> IntentClassifier{Intent Classifier}
    
    IntentClassifier -- Single Deterministic System Query --> HyperdriveExecutor[Hyperdrive Parameterized SQL]
    HyperdriveExecutor --> FastResponse[Immediate Response < 150ms + History Append]
    
    IntentClassifier -- Ambiguous / Compound / Clinical Query --> AIRouter[Cloudflare AI Auto-Router]
    
    AIRouter -- Conversational / Quick --> Llama8B[Llama 3.1 8B Instruct Fast]
    AIRouter -- Clinical Reasoning --> DeepSeekR1[DeepSeek R1 32B / Llama 3.3 70B]
    AIRouter -- Academic Synthesis --> Qwen72B[Qwen 2.5 72B]
    
    AIRouter --> ToolExecution{Tool Execution}
    
    ToolExecution -- PubMed Search --> PubMedFallback[3-Tier PubMed Cascading]
    PubMedFallback -- Results --> USPProxyMapper[USP EZProxy Link Formatter]
    USPProxyMapper --> AIResponse[AI Clinical Response + USP EZProxy Links]
```

---

## 3. Detailed Component Specifications

### 3.1 AI Auto-Router & Hyperdrive Direct Intent Bypass

#### Intent Classifier & Parameterized SQL Executor (`apps/api/src/lib/copilot/intentClassifier.ts`)
- **Deterministic Pattern Matching**: Evaluates incoming queries against regex patterns before invoking LLMs.
  - `AGENDA_TODAY_REGEX`: `/^(quantas? consultas|agenda|atendimentos? (de )?hoje)$/i`
  - `PATIENT_SEARCH_REGEX`: `/^(buscar paciente|prontu[áa]rio (de )?@?)([\w\s]+)$/i`
- **Security & Data Isolation**:
  - Direct SQL queries **MUST** use parameterized bindings (`$1`, `$2`) with `getRawSql(env, "read")`. String interpolation on user inputs is strictly prohibited.
  - All queries **MUST** enforce `WHERE organization_id = $1` using `user.organizationId` extracted from the validated JWT token (`requireAuth`).
- **Execution Flow**:
  1. **Agenda Query Execution (`AGENDA_TODAY_REGEX`)**:
     - Query: `SELECT a.start_time, a.end_time, a.status, a.notes, p.full_name AS patient_name FROM appointments a LEFT JOIN patients p ON p.id = a.patient_id WHERE a.organization_id = $1 AND a.deleted_at IS NULL AND a.date = (CURRENT_DATE AT TIME ZONE 'America/Sao_Paulo') ORDER BY a.start_time ASC`
     - Returns formatted list in PT-BR with total count and patient schedule.
     - Processing time: **< 150ms**.
  2. **Patient Search Query Execution (`PATIENT_SEARCH_REGEX`)**:
     - Extract query parameter `term`.
     - Query: `SELECT id, full_name, phone, main_condition, status FROM patients WHERE organization_id = $1 AND (full_name ILIKE $2 OR phone ILIKE $2) LIMIT 5`, passing `[user.organizationId, `%${term}%`]`.
     - Returns patient details or "Nenhum paciente encontrado com o termo..."
  3. **Compound / Ambiguous Query Precedence**:
     - If query contains both patient name and date filters (e.g. *"quais as consultas de hoje do paciente João?"*), pattern matching skips Direct SQL and routes to the LLM Auto-Router with tool calling enabled (`get_daily_appointments`, `search_patients`).
- **Conversation State Retention**:
  - Responses returned by Direct SQL are returned as standard JSON `{ answer, toolCalls: [] }` and saved to `GlobalAIChatWidget` message history, ensuring multi-turn follow-ups (e.g. *"e a primeira consulta tem observação?"*) receive full context.

---

### 3.2 PubMed Search Resilience & 3-Tier Fallback Cascading

#### Multi-Tier Search Execution (`apps/api/src/lib/evidence/sources/pubmed.ts`)
1. **Tier 1 (Strict Query)**: Translates query via LLM to English keywords and appends publication type filter (e.g. `Randomized Controlled Trial[Publication Type]`).
2. **Tier 2 (Broad Keyword Query)**: If Tier 1 returns 0 articles, removes publication type restrictions and searches PubMed using core English medical keywords.
3. **Tier 3 (EuropePMC / OpenAlex Fallback)**: If Tier 2 returns 0 articles, queries EuropePMC REST API (`https://www.ebi.ac.uk/europepmc/webservices/rest/search?query={q}&format=json&pageSize=10`) and maps results (`title`, `authorString`, `journalTitle`, `pubYear`, `doi`, `pmid`) to standard `EvidenceArticle` schema.
4. **Zero-Result Handling**: If all 3 tiers yield 0 results, returns a friendly Portuguese summary suggesting broader search terms instead of an empty error.

---

### 3.3 USP Institutional Access & EZProxy Link Formatting

#### USP EZProxy Base URL Configuration (`apps/api/src/types/env.ts`)
- Optional environment variable `USP_EZPROXY_BASE_URL` (default: `"https://ezp.usp.br/login?url="` or `"https://doi-org.ezp.usp.br/"`).

#### Article Proxy URL Formatter (`apps/api/src/lib/evidence/sources/pubmed.ts` & `GlobalAIChatWidget.tsx`)
- For every article returned by `search_evidence`:
  - If `doi` exists: `uspProxyUrl = "https://doi-org.ezp.usp.br/" + encodeURIComponent(doi)` or `"https://ezp.usp.br/login?url=" + encodeURIComponent("https://doi.org/" + doi)`
  - If `pmid` exists and no `doi`: `uspProxyUrl = "https://ezp.usp.br/login?url=" + encodeURIComponent("https://pubmed.ncbi.nlm.nih.gov/" + pmid + "/")`
  - Fallback if neither exists: `uspProxyUrl = article.url`
- In the frontend chat UI, articles render a prominent badge **"🔓 Abrir via USP EZProxy"**, enabling any authenticated clinic user to access full-text PDFs through institutional credentials.

---

## 4. Security & Compliance

- **LGPD & Auth**: All patient queries executed via Direct SQL remain strictly scoped to `organization_id` extracted from the authenticated user's JWT (`requireAuth`).
- **Secret Isolation**: External credentials and proxy domain configurations are stored safely in Cloudflare Worker bindings.

---

## 5. Verification & Testing Plan

1. **Unit Tests**:
   - `intentClassifier.test.ts`: Verify regex pattern matching for daily agenda and patient search queries.
   - `pubmedFallback.test.ts`: Mock PubMed 0-result response and verify Tier 2 & Tier 3 fallback execution.
   - `uspProxy.test.ts`: Verify correct URL encoding and formatting of `uspProxyUrl` for DOIs and PMIDs.
2. **Integration Tests**:
   - Verify `/api/copilot/chat` executes sub-150ms direct SQL for daily agenda queries.
   - Verify `/api/copilot/chat` auto-selects models without requiring `model` parameter from frontend.
