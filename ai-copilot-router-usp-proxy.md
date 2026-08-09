# Implementation Plan: AI Copilot Auto-Router, Direct SQL Bypass, PubMed Resilience & USP EZProxy

## Goal
Implement sub-150ms Direct Intent SQL execution, automatic LLM model routing, 3-tier PubMed search fallback, protocol/wiki grounding fallback, and USP EZProxy institutional link formatting in FisioFlow.

## Tasks
- [ ] Task 1: Create Intent Classifier & Direct SQL Executor (`apps/api/src/lib/copilot/intentClassifier.ts`) → Verify: `npx vitest run apps/api/src/lib/copilot/__tests__/intentClassifier.test.ts`
- [ ] Task 2: Integrate Direct Bypass & Auto-Router in Copilot API (`apps/api/src/routes/copilot.ts`) → Verify: Direct agenda query returns in <150ms without manual model parameter
- [ ] Task 3: Implement 3-Tier PubMed Cascading & EuropePMC Fallback (`apps/api/src/lib/evidence/sources/pubmed.ts`) → Verify: PubMed search for "Diretrizes RCT Reabilitação Tendão de Aquiles" returns non-empty articles
- [ ] Task 4: Add USP EZProxy Article Link Formatter (`apps/api/src/lib/evidence/sources/pubmed.ts` & `GlobalAIChatWidget.tsx`) → Verify: Article objects contain `uspProxyUrl` and render "🔓 Abrir via USP EZProxy" link
- [ ] Task 5: Enhance Protocol & Wiki RAG Grounding (`apps/api/src/agents/tools.ts`) → Verify: `search_clinical_knowledge` returns results from DB protocols when RAG vector search has zero matches
- [ ] Task 6: UI Refinement for Auto-Router (`src/components/ai/GlobalAIChatWidget.tsx`) → Verify: Replace manual model selector with `⚡ FisioFlow AI Auto-Router` badge
- [ ] Task 7: Full Verification Suite → Verify: `npx tsc --noEmit` and `npm --prefix apps/api test` pass clean

## Done When
- [ ] Direct agenda queries answer in <150ms via Hyperdrive Direct SQL
- [ ] UI manual model dropdown replaced with Auto-Router badge
- [ ] Evidence searches for Portuguese topics return articles with USP EZProxy links
- [ ] Internal protocols and wiki pages are queried and cited in responses
