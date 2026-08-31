# Plataforma Browser Run e Agentes — Implementation Plan

> **For Hermes:** Use subagent-driven-development skill to implement this plan task-by-task.

**Goal:** Transformar Browser Run/Browser Rendering e Cloudflare Agents em uma plataforma compartilhada do FisioFlow, começando por artigos, PDFs e QA e expandindo para pesquisa, monitoramento e automações assistidas.

**Architecture:** Um `BrowserAutomationAgent` mantém interação em tempo real, Live View e estado, enquanto Cloudflare Workflows executam pipelines duráveis.[7][10]

Sub-agentes especializados cuidam de aquisição, validação, extração e revisão; Quick Actions atendem tarefas simples e CDP/Playwright atende jornadas persistentes.[1][2][9]

**Tech Stack:** Browser Run, Agents SDK, Durable Objects, Workflows, Workers AI, R2, Playwright/CDP, Neon, React, notificações existentes, Hermes/Claude Code/Codex para desenvolvimento.

---

## Oportunidades priorizadas

### P0 — fundação e correções necessárias

1. **Browser Automation Hub**
   - Criar serviço central com tipos `pdf`, `screenshot`, `extract`, `crawl`, `agent-session` e `human-handoff`.
   - Página profissional “Central de Agentes” com jobs, progresso, Live View, cancelamento, retries, resultados e notificações.
   - Reutilizar esse núcleo para artigos e futuras automações, evitando integrações Browser Run duplicadas.

2. **Modernizar PDFs clínicos**
   - O projeto ainda chama `https://browser.ai.cloudflare.com/api/v1/pdf` diretamente em `apps/api/src/routes/reportsPdf.ts`, `apps/api/src/lib/pdf.ts` e caminhos irmãos.
   - Migrar para `env.BROWSER.quickAction("pdf", ...)`, suportado pelo binding existente, com cabeçalho/rodapé, paginação, fonte da clínica e validação visual.[2][4]
   - Eliminar links públicos de relatórios clínicos: R2 privado + download autenticado ou URL assinada curta.

3. **Importação inteligente de artigos**
   - Implementar o plano já aprovado usando Browser Run Agent, sessão dinâmica, Live View/Handoff para USP, tradução avaliada, dois PDFs no mesmo item e notificação.
   - Usar `/json` com schema para metadados de páginas públicas e verificar tudo contra PubMed/Crossref/PDF antes do cadastro.[3]

### P1 — alto valor para a clínica

4. **QA visual contínuo do FisioFlow**
   - Após deploy em staging, testar login, agenda, cadastro, evolução, prescrição, Wiki e portal do paciente com dados sintéticos.
   - Guardar screenshot, accessibility tree, console/network e, quando apropriado, gravação da sessão; comparar com baseline e abrir alerta em regressões.[5]
   - Como é zona própria, permitir Browser Run no WAF pelo identificador criptográfico oficial, não alterando User-Agent para esconder automação.[8]

5. **Auditoria de acessibilidade automática**
   - Usar `/accessibilityTree` em rotas críticas, detectar controles sem nome, diálogos sem título, ordem de foco e regressões de navegação por teclado.
   - Relatório semanal por severidade e rota, com screenshot do elemento e tarefa vinculada.

6. **Radar científico e regulatório**
   - Monitorar PubMed, PEDro, diretrizes oficiais, CREFITO/COFFITO e páginas de sociedades autorizadas.
   - `/crawl` ou `/markdown` coleta conteúdo público; hash/diff evita reprocessar páginas iguais; IA classifica relevância; um profissional aprova antes de entrar na Wiki.
   - Notificar apenas mudanças materiais, não gerar ruído diário.

7. **Assistente de portais externos**
   - Jornadas autorizadas como artigo institucional, NFSe ou convênios podem usar sessão remota, Live View e handoff.
   - O agente prepara e navega; o profissional assume apenas em login, MFA, CAPTCHA, assinatura ou confirmação irreversível.[6]
   - Nunca usar stealth/proxy para burlar controles; Browser Run é identificado como bot e pode ser recusado.[8]

8. **Gerador visual de documentos e materiais**
   - Prescrições, relatórios de alta, evolução, pareceres, materiais de exercícios e versões para impressão com layout consistente.
   - Preview PNG antes de finalizar PDF; validação de páginas cortadas, tabelas, assinatura e contraste.

### P2 — diferenciais interessantes

9. **Agente supervisor da clínica**
   - Um agente por organização coordena sub-agentes isolados: Pesquisa, Documentos, QA, Agenda e Auditoria.[9]
   - Cada execução aparece como timeline com milestones; tarefas longas são delegadas a Workflows e continuam com a tela fechada.[10]

10. **Agente de suporte técnico interno**
    - Reproduz erros em staging, coleta console/rede/screenshot, compara com execução saudável e prepara relatório técnico.
    - Sem acesso autônomo a prontuários reais; produção somente com consentimento e redaction.

11. **Receitas que melhoram com uso**
    - Sucessos revisados viram recipes/skills por domínio; falhas viram testes de regressão.
    - Cloudflare Agent Skills é promissor, mas experimental; começar com recipes versionadas no repositório/R2 e adotar Skills depois de estabilizar.[7]

12. **WebMCP preparado, não dependente**
    - Preferir ferramentas estruturadas quando sites oferecerem WebMCP; manter Playwright/CDP como fallback.
    - Não usar WebMCP experimental como dependência crítica hoje.[1]

## Uso das assinaturas Claude e ChatGPT

- **Claude Code/Cowork:** usar na implementação, arquitetura e revisão em worktrees isolados. A assinatura cobre uso pessoal do Claude Code, mas credenciais OAuth de Pro/Max não podem ser embutidas nem intermediadas pelo FisioFlow; produto em produção exigiria API comercial separada.[11]
- **ChatGPT/Codex:** usar Codex CLI para implementar, gerar testes e fazer revisão independente; Codex está incluído nos planos ChatGPT conforme limites da conta.[12]
- **Hermes:** orquestrador principal de desenvolvimento, distribui tarefas para Claude Code e Codex, compara resultados e executa os gates do repositório.
- **Produção:** priorizar Workers AI já ligado ao projeto. Assinaturas pessoais ajudam a construir e revisar, mas não são backend gratuito para todos os profissionais.

## Plano de execução

### Fase 0 — especificação e inventário

- Criar `specs/browser-automation-platform/{spec,plan,tasks}.md` e Constitution Check.
- Inventariar todos os usos antigos de Browser Rendering, PDFs públicos, R2 e automações de navegador.
- Definir matriz por tarefa: Quick Action, Workflow, Agent/CDP ou handoff.

### Fase 1 — SDK compartilhado

- Criar `apps/api/src/lib/browser-run/` com client por binding, políticas de URL, timeouts, métricas, redaction e tipos de resultado.
- Migrar primeiro PDFs e screenshots; remover endpoints legados somente após testes comparativos.
- Criar tabelas `browser_jobs`, `browser_job_events` e `browser_artifacts`, com RLS por organização.

### Fase 2 — Agent + Workflow

- Criar agente supervisor e sub-agentes mínimos `AcquisitionAgent`, `VerifierAgent` e `QaAgent`.
- Usar Workflow para jobs multietapa/retries e Agent para WebSocket, Live View, aprovação e progresso.
- Integrar notificações internas/Web Push exatamente uma vez.

### Fase 3 — interface

- Sidebar “Central de Agentes” somente para profissionais autorizados.
- Cards de jobs, filtros, progresso ao vivo, milestones, botão Live View, cancelamento e artefatos.
- Manter entrada específica “Importar artigo” dentro da Wiki, usando a mesma infraestrutura.

### Fase 4 — pilotos

1. PDF clínico privado e validado.
2. Importação de artigo open access.
3. Artigo USP com handoff.
4. Smoke visual em staging.
5. Radar de uma fonte científica autorizada.

Promover cada piloto somente depois de testes, segurança e métricas aprovados.

## Segurança e limites

- Roles no frontend e backend; RLS por organização; R2 privado.
- Allowlist de destinos, bloqueio SSRF/redes privadas e redirects limitados.
- Sem credenciais, cookies ou tokens em prompts, banco, gravações ou logs.
- Session recording desligado durante login e em páginas com dados clínicos.
- QA sempre com dados sintéticos; nenhuma automação deve tomar decisão clínica ou ação irreversível sem gate humano.
- O Browser Run não contorna bot protection; falhas legítimas viram handoff ou fallback, não tentativa de evasão.[6][8]

## Verificação

- Testes unitários de segurança, idempotência, roles, RLS e redaction.
- Testes de integração Worker/Workflow/Agent com Browser binding remoto controlado.
- Playwright E2E em staging com traces e screenshots.
- Comparação byte/hash/páginas dos PDFs e revisão visual automatizada.
- Gates finais: `pnpm run test`, `pnpm run lint`, `pnpm run build`; deploy somente com autorização.

## Sources

[1] https://developers.cloudflare.com/browser-run/llms.txt — Browser Run documentation index
[2] https://developers.cloudflare.com/browser-run/quick-actions — Browser Run Quick Actions
[3] https://developers.cloudflare.com/browser-run/quick-actions/json-endpoint — Browser Run JSON extraction
[4] https://developers.cloudflare.com/browser-run/quick-actions/pdf-endpoint — Browser Run PDF rendering
[5] https://developers.cloudflare.com/browser-run/quick-actions/screenshot-endpoint — Browser Run screenshots
[6] https://developers.cloudflare.com/browser-run/features/human-in-the-loop — Browser Run Human in the Loop
[7] https://developers.cloudflare.com/agents/llms.txt — Cloudflare Agents documentation index
[8] https://developers.cloudflare.com/browser-run/reference/automatic-request-headers — Browser Run automatic request headers
[9] https://developers.cloudflare.com/agents/runtime/execution/sub-agents — Cloudflare sub-agents
[10] https://developers.cloudflare.com/agents/concepts/workflows — Cloudflare Agents with Workflows
[11] https://docs.anthropic.com/en/docs/claude-code/legal-and-compliance — Claude Code legal and compliance
[12] https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan — Using Codex with a ChatGPT plan
