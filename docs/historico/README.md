# Histórico — sedimento cronológico

Esta pasta guarda documentos **superados**. Nenhum deles descreve o estado atual do
sistema e nenhum deve ser usado como fonte de verdade para decisões novas. Eles ficam
versionados porque explicam *por que* o projeto tomou o caminho que tomou — e porque
apagá-los apagaria o rastro das decisões.

## Por que "sedimento"

A cadeia de roadmaps abaixo não é um conjunto de planos complementares: é a **mesma
intenção reescrita seis vezes**, cada versão nascendo para substituir a anterior sem que
a anterior fosse removida da raiz do repositório. O resultado era uma raiz onde seis
documentos afirmavam, simultaneamente e com datas diferentes, qual era "o plano".

Ordem de deposição (data de entrada no repositório; entre parênteses, a data que o próprio
documento declara no cabeçalho quando difere):

| Data | Documento | O que era |
|---|---|---|
| 2026-01-10 | `IMPLEMENTATION_SUMMARY.md` | Nota de implementação de um único fix (Enter no autocomplete de exercícios) |
| 2026-04-30 | `PLANO_IMPLEMENTACAO_2026.md` | PRD/plano de implementação completo de 2026 |
| 2026-04-30 | `TASKS_ROADMAP_2026.md` | Rastreamento de tarefas do PRD acima — marcado "Concluído" |
| 2026-04-30 | `TASKS_NPS.md` | Continuação da feature de NPS |
| 2026-05-05 | `ROADMAP_FISIOFLOW_2026.md` (04/05) | Relatório estratégico + roadmap, com pesquisa competitiva de 9 concorrentes |
| 2026-05-05 | `NEXT_PHASE_PLAN.md` (handoff 12/05) | Plano de go-live e escala, maio–dezembro |
| 2026-05-06 | `fisioflow-phase2.md` | Plano da Fase 2 (E2E, stores, UX, qualidade) |
| 2026-06-19 | `AUDITORIA_PRODUCAO_2026-06-19.md` | Auditoria de produção via Playwright em `moocafisio.com.br` |
| 2026-06-19 | `PLAN.md` | Plano pontual de correção de thumbnails ausentes em exercícios |
| 2026-07-03 | `CHECKLIST_APRESENTACAO_60MIN.md` | Roteiro de apresentação da análise competitiva de julho |
| 2026-07-11 | `agenda-settings-rebranding.md` | Proposta de rebranding das configurações da agenda |

## Onde está o que vale hoje

- Análise competitiva e de gaps de julho/2026 (consolidada): [`docs/estrategia/analise-competitiva-2026-07.md`](../estrategia/analise-competitiva-2026-07.md)
- Roadmap técnico vigente: [`docs/roadmap/roadmap-tecnico-gaps.md`](../roadmap/roadmap-tecnico-gaps.md)
- Backlog corrente: [`BACKLOG.md`](../../BACKLOG.md) na raiz
- Arquitetura, regras de negócio e design system: `ARCHITECTURE.md`, `BUSINESS_RULES.md`, `DESIGN_SYSTEM.md` na raiz

## Regra para novos documentos

Um plano novo que substitui um plano antigo **move o antigo para cá no mesmo commit**.
Se dois documentos sobre o mesmo assunto convivem na raiz, um deles já está errado.
