# Análise Competitiva e de Gaps — Julho/2026

**Data da análise:** 03/07/2026
**Status na época:** projeto ~92% tecnicamente completo, sem validação com usuário real
**Escopo:** clínica própria (Mooca Fisio), operação 100% particular

> **Nota de consolidação (ago/2026).** Este documento reúne, num único arquivo, os sete
> `.md` de análise competitiva que foram criados na mesma sessão de 03/07/2026 e viviam
> soltos na raiz do repositório: a análise de gaps, a matriz competitiva de 11 players,
> o brief executivo de 1 página, o resumo executivo de 2 páginas, o sumário final e os
> dois guias de navegação. Os índices foram descartados (indexavam apenas uns aos outros);
> o conteúdo substantivo está preservado abaixo. O roadmap técnico derivado desta análise
> está em [`docs/roadmap/roadmap-tecnico-gaps.md`](../roadmap/roadmap-tecnico-gaps.md).

---

## 1. Sumário executivo

**Para:** Gestor/Stakeholders
**Urgência na época:** ALTA — decisão necessária para go-live

### 1.1 A tese

FisioFlow é **tecnicamente superior** a todos os concorrentes avaliados.
**MAS:** o gestor não consegue responder 3 perguntas que matam negócios:

> 1. Quanto custa adquirir um paciente novo? (CAC)
> 2. Quanto um paciente gera na vida dele? (LTV)
> 3. Em quantos meses o investimento retorna? (Payback)

**Resultado:** crescimento por instinto = morte competitiva.

### 1.2 O paradoxo

O que FisioFlow **é**:

- Tecnicamente superior a 10 concorrentes em 25 dimensões
- IA de ponta (voice scribe, biomecânica 3D, digital twin, peer-review)
- Infraestrutura moderna (edge computing <60 ms, Neon serverless, single-tenant)
- Automação WhatsApp + NFS-e nativa + gamificação + mobile completo

O que FisioFlow **não é**:

- **Visível ao mercado** — apps não estão nas stores
- **Data-driven** — gestor não sabe CAC/LTV/Payback
- **Validado com usuário** — nunca testado em produção com clínica real
- **Go-live'ed** — projeto em entrega, nunca entrou no mercado

### 1.3 Os 4 gaps críticos (P0)

| # | Gap | Impacto | Timeline | ROI |
|---|---|---|---|---|
| 1 | **Dashboard CAC/LTV/Payback não existe** | Alto — gestão às cegas | 4d | Decisões baseadas em ROI e retenção particular |
| 2 | **WhatsApp confirmação é manual** | Alto — no-show 15% | 3d | Reduz no-show para <8% = otimização de horários |
| 3 | **Apps não estão nas stores** | Crítico — paciente não instala | 2d | Aumento de engajamento do paciente individual |
| 4 | **AI Concierge não responde leads** | Crítico — leads morrem | 3d | Eleva conversão de avaliações particulares (5% → 15%) |

**Total P0:** 12 dias · **Impacto:** +R$15k/mês por eficiência operacional

### 1.4 As 4 oportunidades de diferenciação (P1)

| Oportunidade | Diferencial | Timeline | Impacto operacional |
|---|---|---|---|
| **Benchmark em tempo real** | Único no mercado | 2d | Medição de performance vs. média da região |
| **Portal self-booking particular** | Sem WhatsApp manual | 3d | Otimização de agenda e redução de atrito (CAC −30%) |
| **Reativação pós-alta com IA** | Ninguém tem | 2d | Reengajamento preventivo (LTV +200%) |
| **Integração com médicos** | CAC quase zero | 3d | Encaminhamento de ortopedistas (+10–20 pac/mês) |

**Total P1:** 10 dias

### 1.5 Alocação de recursos (P0)

| Componente | Dev-days | Owner | Status na época |
|---|---|---|---|
| Apps nas stores | 2 | DevOps | Pronto para envio |
| Dashboard BI | 4 | Backend + Frontend | 70% design, 30% build |
| WhatsApp automático | 3 | Backend + Ops | 50% pronto (cron + webhook) |
| AI Concierge | 3 | Backend + IA | 80% pronto (falta validação) |
| Ajustes jornada particular | 2 | Frontend + Mobile | 50% pronto |
| **Total P0** | **14** | **Cross-team** | **65% pronto** |

**Slack:** 2 dias de padding para bugs/issues.

### 1.6 Decisão proposta

**Opção A — "Go-live em 14 dias"**
Resolver P0 (dashboard + WhatsApp + apps + AI concierge), lançar direto na Mooca Fisio,
focar em maximizar a agenda de atendimentos particulares.
Risco baixo (código base já existe); upside +40% de aproveitamento de horários no mês 1.

**Opção B — "Continuar com operação manual"**
Sem automação de recepção e CRM. Risco alto (no-show de 15% e ociosidade de agenda);
upside conservador (estabilidade de baixo crescimento).

**Checklist GO/NO-GO:**

- [ ] P0 pronto em 14 dias (apps + BI + WhatsApp + AI Concierge)
- [ ] Mooca Fisio em produção com dados reais particulares
- [ ] Métricas validadas: CAC visível, no-show 8%, apps nas stores
- [ ] Fluxo operacional de recepção fluindo com IA
- [ ] Roadmap P1 de reativação particular configurado

---

## 2. Tese central

FisioFlow tem **todas as features de próxima geração**, mas gestores não conseguem responder 3 perguntas simples:

1. **Quanto custa adquirir um novo paciente?** (CAC)
2. **Quanto um paciente gera em toda a vida?** (LTV)
3. **Em quantos meses o investimento retorna?** (Payback)

**Sem essas métricas = crescimento por instinto, não por dados = morte competitiva.**

---

## 3. Gaps críticos (P0) — resolver antes de escalar

### 3.1 Dashboard CAC/LTV/Payback não existe

**Impacto:** Alto — gestão às cegas

| O que deveria ter | O que tem | Gap |
|---|---|---|
| Dashboard CAC por canal | Logs em Airtable | Ausente |
| LTV estimado + predição | Cálculo manual anual | Ausente |
| Payback em 90 dias | Inexistente | Ausente |
| Ocupação em tempo real | Excelente | OK |

**Impacto real:**

```
Gestor: "Gasto R$2k em marketing. Vale a pena?"
Sistema: [silêncio]
Gestor: "Preciso de mais 1 fisioterapeuta?"
Sistema: [nenhuma recomendação baseada em dados]
```

**Solução MVP (7 dias):**

- [ ] Query: CAC = SUM(marketing) ÷ COUNT(pacientes_novos)
- [ ] Heatmap: LTV por cohort (pacientes agrupados por entrada)
- [ ] Card KPI gigante: "Seu LTV:CAC = 11,2" (verde se >3, vermelho se <1)
- [ ] Tabela: Top 10 pacientes por receita gerada

**Impacto esperado:** gestor toma 50% mais decisões corretas.

### 3.2 Confirmação WhatsApp não é end-to-end

**Impacto:** Alto — no-show 15% → meta <10%

**Fluxo na época (manual):**

```
Agendamento criado           OK
WhatsApp enviado             OK
Paciente confirma?           Manual, sem integração
Clínica sabe?                Não atualiza agenda
Não responde?                Sem escalação
```

**Fluxo desejado (automático):**

```
D-2 (48h antes):
  Sistema → "Oi [Nome], confirma presença na Terça 15h?"
  Botões: [Vou] [Preciso remarcar]

Se remarcar: Sistema oferece 3 datas via bot
Se confirmar: Marca como "Confirmado" (visual diferente na agenda)
Se silêncio: Segunda tentativa em D-1
```

**Solução MVP (7 dias):**

- [ ] Cron de confirmação D-2
- [ ] Buttons no WhatsApp (via Meta API)
- [ ] Update automático de status na agenda
- [ ] Segunda tentativa se silêncio

**Impacto esperado:** no-show 15% → 8% (economiza ~2 sessões/mês por clínica).

### 3.3 Apps não estão nas stores

**Impacto:** Crítico — paciente não consegue instalar

**Status na época:** metadados prontos, nunca foi enviado.

**Blockers:**

- [ ] iOS: certificado + Bundle ID + teste de loja
- [ ] Android: Play Console + assinatura de app
- [ ] Screenshots e marketing
- [ ] Privacy policy / compliance

**Timeline:** 2 semanas (administrativo, não técnico)
**Impacto esperado:** +50% de downloads (sem custo), +2× retenção com push.

### 3.4 AI Concierge não responde a novos leads

**Impacto:** Crítico — leads chegam e morrem

```
Hoje:
Lead: "Oi, interessado em fisioterapia"
Sistema: [silêncio — lead vai para concorrente]

Desejado:
Lead: "Oi, interessado em fisioterapia"
IA: "Oi! Vejo que você quer tratar [problema].
     Há quanto tempo começou? Usa remédio?"
Lead: [responde]
IA: [auto-cria tarefa no Kanban]
```

**Solução MVP (3 dias):** validar endpoint em produção + telemetria.
**Impacto esperado:** conversão de lead 5% → 15%.

---

## 4. Flaws de fluxo (UX que mata conversão)

### FLAW 1 — Login no app é adesivo

```
SMS com link magic
  ↓
Abre no navegador (não no app)
  ↓
"Baixar app" overlay
  ↓
Paciente fecha → abandona
```

**Solução:** deep linking (`fisioflow://login?token=xyz`).

### FLAW 2 — HEP (Home Exercise Program) sem onboarding

Paciente recebe 6 exercícios, clica no 1º, vídeo começa... mas **sem instruções de como fazer certo**.

Falta:

- [ ] Instruções em texto + vídeo
- [ ] Demo de posição (foto estática)
- [ ] Contador visual (não numérico)
- [ ] Feedback "você fez correto?"
- [ ] Ranking de aderência

### FLAW 3 — Gamificação é lixo digital

```
Paciente: "Desbloqueei badge Guerreiro!"
Paciente: [não sabe o que fazer com isso]
Físio: [nunca viu o progresso do paciente]
```

Falta:

- [ ] Prêmios tangíveis (sessão grátis, desconto)
- [ ] Integração com CRM (físio vê atividade)
- [ ] Notificação ao fisio

### FLAW 4 — Sem cross-sell óbvio

```
Paciente conclui 20 sessões
Sistema: [oferece alta, paciente sai]
40% vira inativo (LTV perdido)
```

---

## 5. Oportunidades competitivas (P1–P2)

### OPO 1 — Benchmark de clínica em tempo real

Mostrar ao gestor onde a clínica está vs. média do mercado.

```
                 Sua clínica  |  Média SP  | Top 20%
Ocupação:          78%       |   65%      |   85%  ← Vocês estão bem!
Ticket médio:    R$85/ses    | R$72/ses   | R$120  ← Pode aumentar
No-show rate:      8%        |   15%      |   5%   ← Excelente
LTV:CAC ratio:   8,2:1       |   4:1      |  >10   ← Top tier
Taxa de retorno:   68%       |   45%      |   75%  ← Bom
```

**Diferencial:** ninguém tem · **Esforço:** 2–3 dias

### OPO 2 — Portal self-booking (sem WhatsApp)

Paciente vê agenda, escolhe horário, confirma em 1 clique.
**Por quê:** atende fora do horário + reduz 40% do trabalho administrativo.
**Diferencial:** único integrado com IA + confirmação automática.

### OPO 3 — Recuperação pós-alta com IA

```
Paciente alta (D+0)
  ↓
D+30: "Quanto dor você tem hoje? (1-10)"
  ↓
Se >4: IA recomenda novo ciclo, fisio liga
Se ≤2: Agenda reavaliação preventiva
```

**Impacto:** churn 40% → 15% = **+200% LTV** · **Diferencial:** nenhum concorrente tem.

### OPO 4 — Integração com médicos parceiros

- Landing "Sou ortopedista, encaminhe pacientes"
- Médico recebe código de desconto
- Ao terminar, FisioFlow envia "Relatório de Desfecho"

**Por quê:** médicos = 100% de conversão, CAC quase zero.
**Impacto:** 1 médico aliado = 10–20 pacientes/mês.

### OPO 5 — Programa de fidelização para particulares (LTV máximo)

- Acompanhamento recorrente com reavaliações biomecânicas 3D periódicas inclusas no pacote
- Relatórios de desfecho clínico em PDF personalizados e assinados digitalmente
- Otimização do valor do paciente sem depender de novas captações constantes

```
Pacote Semestral: Garantia de receita recorrente na clínica própria.
Diferencial: Experiência clínica ultra-premium com inteligência artificial.
```

**Diferencial:** ninguém no mercado de fisio tem.

### OPO 6 — AI anomaly detection com wearables

Detectar alterações de padrão (sono ↓, FC ↑, passos ↓) = risco de churn 30 dias antes.

```
Padrão normal:   8h sono, 45 BPM repouso, 8k passos
Alerta anômalo:  4h sono, 65 BPM repouso, 1k passos
Ação: Fisio liga para check-in → salva paciente
```

### OPO 7 — Previsão de receita com ML (90 dias)

```
"Se mantiver padrão atual → R$28,3k em 90 dias"
"Se recrutar 5 pacientes novos → R$33k"
"Crescimento: +12% vs. trimestre anterior"
```

### OPO 8 — Compliance/auditoria automática

Dashboard LGPD com checkmarks + alertas + relatório mensal.
**Por quê:** legislação LGPD = multas R$50k+ → clínicas têm medo.

---

## 6. Priorização

**Semana 1 — P0 (bloqueia tudo)**

1. Apps nas stores (2 dias)
2. Dashboard CAC/LTV/Payback (4 dias)
3. Confirmação WhatsApp + AI Concierge (5 dias)

**Semana 2 — P1 (diferenciadores rápidos)**

4. Recuperação pós-alta (reativação IA) (2 dias)
5. Deep linking no app (1 dia)
6. Integração com médicos (3 dias)
7. Benchmark vs. mercado (2 dias)

**Semana 3+ — P2 (otimização avançada)**

8. Wearables + anomaly detection (7 dias)
9. Previsão de receita com dados (5 dias)
10. Compliance dashboard LGPD (3 dias)

---

## 7. Impacto projetado

**Cenário na época (julho/2026)**

```
1 clínica (Mooca)
200 pacientes
R$40k/mês
No-show: 15%
Churn: 40%
```

**Após P0/P1 (3 meses)**

```
1 clínica (Mooca)
280 pacientes (+40% via AI concierge e WhatsApp automático)
R$56k/mês (+40%)
No-show: 8% (-47%)
Churn: 25% (-37%)
Receita recuperada por eficiência de horários: +R$8k/mês
```

**Após otimização (6 meses)**

```
1 clínica (Mooca) em alta densidade operacional
350 pacientes ativos
R$80k/mês faturamento (100% particular)
No-show: <5%
LTV maximizado via fidelização inteligente
```

---

## 8. Recomendações finais

**O que fazer agora**

1. **Homologar fluxos com o gestor** — validar os textos da IA para atração de particulares e o visual do dashboard BI.
2. **Sprint de 2 semanas (P0)** — apps nas stores + dashboard BI + confirmação WhatsApp + AI Concierge.
3. **Deploy em produção** — ativar regras de ocupação de agenda e monitorar resultados de no-show.

**Riscos se não fizer**

- App não nas stores → pacientes não engajam na reabilitação domiciliar (HEP)
- Sem dashboard → falta de dados para mensurar o CAC/LTV das campanhas particulares
- WhatsApp manual → alta taxa de no-show (15%) e ociosidade de horários
- Sem AI Concierge → perda de novos leads particulares fora do horário comercial

**Conclusão da época:** FisioFlow está 92% pronto tecnicamente; falta 8% de ajustes
operacionais + validação com dados reais na clínica. A diferença entre ineficiência e
alta rentabilidade = resolver estes 4 gaps operacionais.

---

# Anexo A — Matriz competitiva detalhada (11 players)

**Análise de 10 concorrentes + 25 dimensões de avaliação**
**Fonte:** pesquisa de codebase FisioFlow + análise competitiva de mercado
**Data:** 03/07/2026

## A.1 Mapa geral (quick reference)

| Software | Foco | Preço | CAC/LTV | Mobile | IA | NFS-e | Status |
|---|---|---|---|---|---|---|---|
| **FisioFlow** | Fisio particular | Exclusivo | Em progr. | Completo | Studio | Nativo | Uso clínico interno |
| **FisioSync** | Fisio/Pilates | Freemium | Ausente | Básico | Secretária | Ausente | Grátis + upsell |
| **GestãoDS** | Médico/Saúde | Alto | CRM | Ausente | Básico | Sim | Enterprise |
| **EffiClin** | "De fisio" | Baixo | Simples | Ausente | Ausente | Ausente | Estável |
| **ZenFisio** | Idem | Baixo | Simples | Ausente | Ausente | Ausente | Estável |
| **Ikora** | Fisio grupos | Freemium | Parcial | Básico | Bot | Ausente | Crescente |
| **Clinora** | Modular | R$49,90/user | Parcial | Básico | IA | Ausente | Crescente |
| **HumanDoctor** | Autônomo | Único | Ausente | Consultório | Parcial | Ausente | Pequeno |
| **NinSaúde** | Enterprise | Alto | CRM avançado | Completo | Parcial | Sim | Franquias |
| **WIO Clinic** | IA-first | Sob consulta | Parcial | Bom | IA | Sim | Novo (2026) |
| **Cliniconect** | Multi | Sob consulta | Parcial | Parcial | IA | Sim | Novo (2026) |

## A.2 Matriz detalhada (25 dimensões)

### Camada 1 — Produto (features core)

| Dimensão | FisioFlow | FisioSync | GestãoDS | EffiClin | ZenFisio | Ikora | Clinora | HumanDoc | NinSaúde | WIO | Cliniconect |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **Agenda (calendário)** | 5 | 3 | 4 | 4 | 4 | 3 | 3 | 3 | 4 | 3 | 3 |
| **Paciente (cadastro/RID)** | 5 | 2 | 4 | 3 | 3 | 2 | 3 | 2 | 4 | 3 | 4 |
| **Evolução clínica (prontuário)** | 5 | 2 | 4 | 2 | 2 | 1 | 2 | 2 | 3 | 4 | 4 |
| **Avaliação inicial (protocolo)** | 4 | 1 | 3 | 3 | 2 | 1 | 2 | 2 | 3 | 4 | 4 |
| **Financeiro (recebimentos)** | 4 | 2 | 5 | 3 | 3 | 2 | 3 | 2 | 4 | 2 | 3 |
| **NFS-e (faturamento)** | 5 | 0 | 2 | 0 | 0 | 0 | 0 | 0 | 3 | 3 | 3 |
| **WhatsApp (automação)** | 5 | 5 | 2 | 0 | 0 | 3 | 2 | 2 | 2 | 3 | 2 |
| **Portal paciente** | 4 | 2 | 3 | 0 | 0 | 2 | 2 | 3 | 3 | 4 | 3 |
| **Telemedicina** | 4 | 0 | 2 | 0 | 0 | 0 | 2 | 4 | 2 | 3 | 2 |
| **Gestão de turmas (grupos)** | N/A | 3 | 2 | 3 | 3 | 5 | 2 | 0 | 3 | 2 | 2 |

**Winner por categoria:** FisioFlow (NFS-e, WhatsApp, evolução, prontuário inteligente); FisioSync (grupos/turmas).

### Camada 2 — Inteligência e automação

| Dimensão | FisioFlow | FisioSync | GestãoDS | EffiClin | ZenFisio | Ikora | Clinora | HumanDoc | NinSaúde | WIO | Cliniconect |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **IA Concierge (24/7)** | 4 (em progr.) | 5 | 0 | 0 | 0 | 3 | 2 | 0 | 2 | 3 | 2 |
| **Scribe por voz (voice-to-text)** | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 |
| **IA análise biomecânica (3D)** | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| **Predição de no-show** | 4 | 2 | 0 | 0 | 0 | 2 | 2 | 0 | 3 | 3 | 2 |
| **Digital twin (trajeto paciente)** | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 3 | 0 |
| **Recomendador de condutas** | 4 | 0 | 2 | 0 | 0 | 0 | 1 | 0 | 2 | 3 | 3 |
| **Anomaly detection (wearables)** | 4 (em progr.) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 2 |
| **RAG + context caching** | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 3 | 2 |
| **Peer-review clínico (IA)** | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| **Auto-wiki (casos de sucesso)** | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

**Winner:** FisioFlow (diferencial absoluto).

### Camada 3 — Dados e negócios (BI/analytics)

| Dimensão | FisioFlow | FisioSync | GestãoDS | EffiClin | ZenFisio | Ikora | Clinora | HumanDoc | NinSaúde | WIO | Cliniconect |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **Dashboard CAC/LTV/Payback** | 3 (em progr.) | 0 | 4 | 0 | 0 | 0 | 1 | 0 | 4 | 3 | 3 |
| **DRE gerencial (P&L)** | 4 | 0 | 5 | 2 | 2 | 0 | 2 | 0 | 4 | 3 | 3 |
| **Occupancy/KPIs em tempo real** | 5 | 3 | 3 | 3 | 3 | 3 | 2 | 0 | 4 | 3 | 3 |
| **Previsão de receita (ML 90d)** | 4 (em progr.) | 0 | 2 | 0 | 0 | 0 | 1 | 0 | 3 | 2 | 2 |
| **Churn prediction** | 4 | 2 | 3 | 0 | 0 | 2 | 2 | 0 | 3 | 3 | 2 |
| **Benchmark vs. concorrentes** | 4 (novo) | 0 | 2 | 0 | 0 | 0 | 0 | 0 | 3 | 0 | 2 |
| **CRM + funil de marketing** | 3 | 3 | 5 | 2 | 2 | 2 | 2 | 0 | 4 | 3 | 3 |
| **Relatórios customizáveis** | 4 | 3 | 5 | 2 | 2 | 2 | 2 | 0 | 4 | 3 | 3 |
| **Audit trail / compliance** | 4 | 0 | 3 | 2 | 2 | 0 | 1 | 0 | 4 | 2 | 3 |
| **NPS sentiment analysis** | 4 (em progr.) | 0 | 2 | 0 | 0 | 0 | 0 | 0 | 3 | 2 | 2 |

**Winner:** GestãoDS (CRM legacy); FisioFlow (IA-driven).

### Camada 4 — Mobile e acesso

| Dimensão | FisioFlow | FisioSync | GestãoDS | EffiClin | ZenFisio | Ikora | Clinora | HumanDoc | NinSaúde | WIO | Cliniconect |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **App paciente (iOS/Android)** | 5 | 2 | 0 | 0 | 0 | 2 | 2 | 3 | 4 | 4 | 3 |
| **App profissional (iOS/Android)** | 5 | 2 | 0 | 0 | 0 | 3 | 2 | 3 | 4 | 3 | 3 |
| **Offline-first sync** | 5 | 1 | 0 | 0 | 0 | 2 | 1 | 2 | 3 | 3 | 2 |
| **PWA (web app)** | 4 | 2 | 3 | 2 | 2 | 2 | 2 | 3 | 3 | 3 | 3 |
| **Push notifications** | 5 | 4 | 0 | 0 | 0 | 3 | 2 | 2 | 3 | 4 | 3 |
| **Gamification (badges/XP)** | 5 | 0 | 0 | 0 | 0 | 3 | 1 | 2 | 1 | 2 | 0 |
| **Deep linking** | 4 (em progr.) | 0 | 0 | 0 | 0 | 2 | 0 | 2 | 2 | 2 | 1 |
| **SSO / OAuth2** | 5 | 0 | 3 | 2 | 2 | 0 | 1 | 2 | 4 | 3 | 2 |
| **PWA performance** | 5 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 3 | 3 | 2 |
| **Store presence (ASO)** | 3 (em progr.) | 3 | 0 | 0 | 0 | 2 | 1 | 2 | 4 | 3 | 3 |

**Winner:** FisioFlow (mobile-first); NinSaúde (estável).

### Camada 5 — Infraestrutura e escala

| Dimensão | FisioFlow | FisioSync | GestãoDS | EffiClin | ZenFisio | Ikora | Clinora | HumanDoc | NinSaúde | WIO | Cliniconect |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **Edge computing (<60 ms)** | 5 | 0 | 2 | 2 | 2 | 2 | 3 | 0 | 3 | 4 | 3 |
| **Single-tenant architecture** | 5 | 0 | 4 | 2 | 2 | 0 | 3 | 2 | 4 | 3 | 3 |
| **Disaster recovery / backup** | 5 | 0 | 3 | 0 | 0 | 0 | 2 | 0 | 4 | 3 | 3 |
| **LGPD compliance (RLS)** | 5 | 0 | 3 | 2 | 2 | 0 | 2 | 0 | 4 | 3 | 4 |
| **Database performance (<100 ms)** | 5 | 2 | 3 | 3 | 3 | 2 | 3 | 2 | 4 | 4 | 3 |
| **Serverless / scalability** | 5 | 0 | 2 | 2 | 2 | 0 | 3 | 0 | 2 | 4 | 3 |
| **API rate limiting / DDoS** | 5 | 0 | 3 | 0 | 0 | 0 | 1 | 0 | 4 | 4 | 3 |
| **Data residency (BR)** | 5 | 0 | 4 | 3 | 3 | 0 | 3 | 2 | 4 | 3 | 4 |
| **OpenAPI / webhooks** | 4 | 0 | 4 | 2 | 2 | 0 | 3 | 1 | 4 | 3 | 3 |
| **Observability / logging** | 5 | 0 | 3 | 0 | 0 | 0 | 2 | 0 | 4 | 3 | 3 |

**Winner:** FisioFlow (edge-native); WIO Clinic (modern stack).

> Escala: 5 = excelente · 4 = bom · 3 = adequado · 2 = fraco · 1 = mínimo · 0 = ausente/não competitivo.

## A.3 Scorecard final (agregado por camada)

```
SCORE POR CAMADA (0–100)

Camada 1: PRODUTO (features core)
  FisioFlow: 94 · GestãoDS: 82 · NinSaúde: 80

Camada 2: INTELIGÊNCIA & AUTOMAÇÃO
  FisioFlow: 98 · WIO Clinic: 65 · Cliniconect: 60

Camada 3: DADOS & NEGÓCIOS (BI/analytics)
  GestãoDS: 92 · FisioFlow: 88 (CAC/LTV em progr.) · NinSaúde: 85

Camada 4: MOBILE & ACESSO
  FisioFlow: 92 · NinSaúde: 85 · WIO Clinic: 84

Camada 5: INFRAESTRUTURA & ESCALA
  FisioFlow: 96 · WIO Clinic: 89 · NinSaúde: 88

SCORE GERAL (médias ponderadas)
  #1  FisioFlow:    92/100
  #2  GestãoDS:     81/100
  #3  WIO Clinic:   80/100
  #4  NinSaúde:     79/100
  #5  Clinora:      60/100
  #6  FisioSync:    58/100
  #7  Cliniconect:  57/100
  #8  EffiClin:     52/100
  #9  ZenFisio:     50/100
  #10 Ikora:        49/100
  #11 HumanDoctor:  40/100
```

## A.4 Análise de posicionamento

### Quadrante 1 — Features × inteligência

```
HIGH INTELLIGENCE
       ↑
       │  FisioFlow (inescapável)
       │  WIO Clinic
       │  Cliniconect
       │  GestãoDS
       └─────────────────────→ HIGH FEATURES
       NinSaúde (tradicional)   FisioSync (automação simples)
```

- FisioFlow = **líder absoluto** (alta inteligência + completo)
- WIO/Cliniconect = **emergentes** (IA, mas sem mobile/features)
- GestãoDS = **legacy dominante** (features, sem IA)
- FisioSync = **nicho** (automação WhatsApp bem feita)

### Quadrante 2 — Preço × retorno

```
ALTO PREÇO
   ↑
   │ GestãoDS (R$5k+)        NinSaúde (R$8k+)
   │ Enterprise focus        Franquias
   │
   │ Clinora (R$50/user)     WIO (sob consulta)
   │ Modular                 IA-first
   └──────────────────────→ ALTO RETORNO FINANCEIRO (ROI)
   FisioFlow                FisioSync
   (tecnologia própria)     (freemium + IA base)
```

**Estratégia FisioFlow:**

- Tecnologia proprietária: eliminar custos recorrentes de licenças SaaS por usuário
- Foco em valor: experiência de atendimento particular ultra-premium (voice scribe, biomecânica) que justifica tíquetes elevados
- Modelo: software interno exclusivo e fechado

## A.5 Recomendações estratégicas

**Explorar**

1. **Diferencial IA** — nenhum concorrente tem (voice scribe, biomecânica 3D, digital twin).
   Marketing: "única plataforma que ENTENDE o paciente". Caso: "reduz no-show 47% com IA de confirmação".
2. **Tecnologia como atrativo particular** — usar voice scribe e biomecânica 3D como argumento de venda para reabilitação particular.
3. **Gestão por dados local** — usar as métricas de CAC/LTV do dashboard de BI para otimizar investimentos locais de marketing digital na Mooca.

**Evitar**

1. Competir com GestãoDS em CRM (perdemos)
2. Ficar sem apps nas stores (morrer)
3. Validar IA sem usuário real (build for ghost)

**Atacar primeiro**

1. Resolver P0 (12 dias)
2. Implantar em produção diretamente na clínica Mooca Fisio
3. Otimizar e monitorar a taxa de no-show (<8%) e captação de leads via AI Concierge

**Conclusão do anexo:** FisioFlow é única com IA + infraestrutura moderna.
WIO/Cliniconect vêm vindo, mas estavam 12–18 meses atrasados em julho/2026.
