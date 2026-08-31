# Agente treinável para aquisição de artigos — Implementation Plan

> **For Hermes:** Use subagent-driven-development skill to implement this plan task-by-task.

**Goal:** Evoluir o plano de importação da Wiki para um agente que melhora por testes repetidos, executa o máximo possível sem operador local e usa intervenção humana somente para credenciais, MFA, CAPTCHA ou aprovação obrigatória.

**Architecture:** Cloudflare Workflow mantém o estado do job; um Agent SDK/Browser Run Agent controla uma sessão remota persistente. O usuário recebe um Live View quando o SSO exigir intervenção, digita os dados diretamente no navegador remoto e o agente retoma. A melhoria vem de receitas de domínio, traces sanitizados, regressões e métricas — não de “treinar” cegamente um modelo com cookies ou senhas.

**Tech Stack:** Cloudflare Agents SDK, Browser Run/CDP/Live View/Handoff, Workflows, R2, Workers AI, Playwright, Vitest/Playwright Test, Neon e Hermes para orquestração de desenvolvimento.

---

## Decisão principal

O vídeo demonstra corretamente o padrão `create browser session → Live View → intervenção humana → retomar`, e o exemplo oficial usa sessão persistente, browser tools e `browser_handoff`.[1][4] Isso permite eliminar o helper local na maioria dos casos.

Não é seguro nem realista prometer **zero intervenção** em SSO, MFA ou CAPTCHA. Nesses pontos, o agente deve pausar; o profissional digita os dados no Live View sem fornecê-los ao modelo. A documentação confirma pausa durável, retomada com abas/cookies e handoff estruturado, mas também alerta que Browser Run continua identificado como bot e alguns editores podem bloqueá-lo.[2][3]

Para reduzir dependência do DeepL, o plano usará:

1. tradução primária pelo Workers AI já configurado;
2. revisor independente comparando fonte e tradução por seção;
3. glossário clínico e memória de tradução aprovados pela equipe;
4. Google NMT textual opcional apenas dentro da franquia, para segunda opinião em trechos de baixa confiança;
5. revisão humana obrigatória somente quando os gates detectarem omissão, divergência numérica ou baixa confiança.

Não faremos fine-tuning inicialmente: sem corpus paralelo revisado, ele pode consolidar erros. Correções aprovadas serão acumuladas; fine-tuning só será avaliado depois de um conjunto de validação representativo e com ganho medido.

## Plano conciso

### 1. Prototipar três modos de aquisição

- **Autônomo:** OA/PubMed/PMC/links diretos, sem humano.
- **Browser Run + Handoff:** publisher/USP abre em sessão remota; a UI notifica e abre Live View; gravação e leitura do DOM são suspensas durante credenciais; após “Done”, o agente continua e baixa o PDF.
- **Fallback local opcional:** Playwright MCP Bridge conecta apenas à aba escolhida e reutiliza a sessão já autenticada quando o editor bloquear Browser Run.[5][6]

Escolher automaticamente o modo mais simples; nunca tentar contornar CAPTCHA ou proteção institucional.

### 2. Criar agentes especializados com permissões mínimas

- **Orchestrator:** máquina de estados e retries; não navega nem traduz.
- **Acquisition Agent:** somente hosts permitidos, Browser Run e download para R2 temporário.
- **PDF Verifier:** valida magic bytes, páginas, hash, DOI, título e completude; não confia na saída do Acquisition Agent.
- **Metadata Agent:** PubMed/Crossref/OpenAlex primeiro; IA somente para lacunas.
- **Translation Agent + Critic:** tradução em blocos e revisão independente de omissões, terminologia, números e referências.
- **Publisher Adapter Agent:** propõe receitas de domínio; não as publica sem testes.

WebMCP será preferido quando o site expuser ferramentas estruturadas; hoje é experimental e não será requisito de produção.[7]

### 3. “Treinar” por repetição de forma verificável

- Montar conjunto ouro autorizado com artigos públicos e páginas simuladas de Elsevier/Springer/Wiley/PubMed.
- Executar cada jornada repetidamente com variações de cookies, modais, idioma, viewport e redirects.
- Salvar somente estados, ações, locators semânticos, erros e resultado; excluir cookies, tokens, conteúdo de campos sensíveis e frames de login.
- Transformar sucesso revisado em `publisher-recipes/<domain>.json`; usar receita determinística primeiro e agente genérico como fallback.
- Transformar cada falha em teste de regressão. Um healer pode propor correção, mas não pode enfraquecer validações nem autopublicar a receita.
- Metas antes de produção: nenhum PDF incorreto aceito; aquisição pública ≥95%; retomada pós-handoff ≥95%; metadados obrigatórios ≥98%; todos os hashes, DOI e números críticos preservados.

### 4. Segurança do handoff remoto

- Live View com URL curta, usuário/organização/job vinculados e expiração; abrir em nova aba.
- Pausar ferramentas do agente durante o handoff e exigir evento `Cloudflare.handoffComplete` antes de retomar.
- Desligar session recording durante autenticação; redigir console/network logs; não persistir storage state institucional.
- Encerrar sessão após o download e revogar links Live View.
- Se o site bloquear tráfego de bot, mudar para upload manual ou Bridge local; nunca usar stealth/proxy para burlar controles.

### 5. Qualidade da tradução sem DeepL

- Criar corpus de avaliação com resumos e seções clínicas revisadas em pt-BR.
- Medir: omissões, terminologia, números/unidades, negação, direção do efeito, citações e legibilidade — não apenas similaridade textual.
- Aplicar glossário versionado e translation memory somente com correções aprovadas.
- Tradutor e crítico não compartilham a mesma resposta; o crítico recebe original, tradução e schema de erros.
- Baixa confiança vira `review_required`; o artigo permanece em `triage`, nunca publicado automaticamente.

### 6. Implementação e revisão multiagente

- Runtime de produção: Cloudflare Agents SDK + Workflow; Claude/ChatGPT/Hermes não serão dependências do usuário final.
- Hermes coordena implementação em worktrees: agente backend, frontend, segurança e testes.
- Claude Code e Codex podem atuar como revisores independentes; nenhum deles recebe credenciais, cookies ou PDFs licenciados fora do ambiente autorizado.
- Executar piloto em staging com artigos OA; depois testar um handoff USP real autorizado; somente então habilitar para todos os profissionais.

## Alterações ao plano anterior

- Substituir `awaiting_user_upload` como caminho principal institucional por `awaiting_browser_handoff`.
- Manter upload manual e Playwright Bridge como fallbacks.
- Remover DeepL do caminho padrão.
- Adicionar tabelas/artefatos para `publisher_recipes`, `agent_runs`, métricas e versão do recipe usado.
- Adicionar UI de Live View, timeout, “Concluí o login”, cancelamento e retomada.
- Adicionar suite de evals e promoção controlada de recipes antes de implementar automação ampla.

## Pesquisa realizada

O vídeo fornecido foi analisado pelo transcript anexado. Busquei também materiais sobre contratos de browser agents, Playwright MCP, sessão autenticada e agentes Planner/Generator/Healer. A extração direta de transcripts adicionais foi bloqueada pelo YouTube para este IP; não usei cookies nem proxy para contornar. O MCP `rafalegollas` localizou o Context7, mas o Context7 retornou “Monthly quota exceeded”; completei a verificação nas documentações oficiais e repositórios dos fornecedores.

## Sources

[1] https://www.youtube.com/watch?v=s5PQE8bklNY — Cloudflare Browser Run: CAPTCHAs and Logins for AI Agents
[2] https://developers.cloudflare.com/agents/api-reference/browse-the-web — Cloudflare Agents browser tools
[3] https://developers.cloudflare.com/browser-run/features/human-in-the-loop — Cloudflare Human in the Loop
[4] https://github.com/harshil1712/agent-browsing — Cloudflare agent-browsing example
[5] https://github.com/microsoft/playwright-mcp — Microsoft Playwright MCP
[6] https://github.com/microsoft/playwright-mcp/blob/main/packages/extension/README.md — Playwright MCP browser extension
[7] https://developers.cloudflare.com/browser-run/features/webmcp — Cloudflare WebMCP
