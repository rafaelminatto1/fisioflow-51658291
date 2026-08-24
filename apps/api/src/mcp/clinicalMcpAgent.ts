/**
 * FisioFlow MCP Server — Clinical & Activity Intelligence
 * Implementado sobre o Cloudflare Agents SDK / Standard MCP protocol.
 * Fornece ferramentas para agentes, IDEs e assistentes realizarem buscas de evidência,
 * conversão de artigos em protocolos, geração de cartilhas para pacientes e cálculo de PROMs.
 */
import { Hono } from "hono";
import { z } from "zod";
import type { Env } from "../types/env";
import { WORKERS_AI_MODELS } from "../lib/workersAi";
import { createDb } from "../lib/db";
import { sql } from "drizzle-orm";

const mcpRouter = new Hono<{ Bindings: Env }>();

export const CLINICAL_MCP_TOOLS = [
  {
    name: "fisioflow_search_clinical_evidence",
    description: "Busca na base de conhecimento clínico, diretrizes da clínica e literatura biomédica.",
    parameters: {
      type: "object",
      properties: {
        query: { type: "string", description: "Termo de busca clínica (ex: 'reabilitação de manguito rotador')" },
        condition: { type: "string", description: "Patologia ou articulação específica" },
        evidence_level: { type: "string", enum: ["CPG", "SystematicReview", "RCT", "All"], description: "Nível de evidência desejado" },
        limit: { type: "number", default: 5, description: "Número máximo de resultados" },
      },
      required: ["query"],
    },
  },
  {
    name: "fisioflow_translate_evidence_to_protocol",
    description: "Converte achados de um artigo científico em um protocolo clínico estruturado com fases e dosagem de exercícios.",
    parameters: {
      type: "object",
      properties: {
        article_title: { type: "string", description: "Título do artigo científico" },
        abstract: { type: "string", description: "Resumo ou texto das intervenções do artigo" },
        target_population: { type: "string", description: "Público alvo (atleta, idoso, pós-op, dor crônica)" },
      },
      required: ["article_title"],
    },
  },
  {
    name: "fisioflow_generate_patient_education",
    description: "Gera uma cartilha em linguagem acessível e empática (Neurociência da Dor) para envio ao paciente.",
    parameters: {
      type: "object",
      properties: {
        condition_name: { type: "string", description: "Nome da patologia ou queixa do paciente" },
        key_scientific_points: { type: "array", items: { type: "string" }, description: "Pontos científicos principais" },
        tone: { type: "string", enum: ["empático", "didático", "motivacional"], default: "empático" },
      },
      required: ["condition_name"],
    },
  },
  {
    name: "fisioflow_calculate_prom_score",
    description: "Calcula e interpreta o escore de questionários validados em fisioterapia (DASH, LEFS, Roland Morris, Oswestry, SPADI, IKDC, NDI, EVA/VAS, GAS, TUG, 6MWT, 30sCST).",
    parameters: {
      type: "object",
      properties: {
        questionnaire: {
          type: "string",
          enum: ["DASH", "LEFS", "RolandMorris", "Oswestry", "SPADI", "IKDC", "NDI", "EVA", "GAS", "TUG", "6MWT", "30sCST"],
          description: "Questionário ou teste funcional a calcular",
        },
        answers: { type: "object", description: "Mapeamento item -> resposta pontuada (ou valor medido para testes funcionais)" },
        patientAge: { type: "number", description: "Idade do paciente (necessário para benchmarks do 30sCST e 6MWT)" },
        patientSex: { type: "string", enum: ["M", "F"], description: "Sexo do paciente (M/F)" },
      },
      required: ["questionnaire", "answers"],
    },
  },
  {
    name: "fisioflow_analyze_clinic_benchmarks",
    description: "Compara os indicadores operacionais da clínica com benchmarks de mercado (WebPT, Cliniko, COFFITO, PubMed) e retorna gaps e recomendações.",
    parameters: {
      type: "object",
      properties: {
        metrics: {
          type: "object",
          description: "Métricas atuais da clínica: { visitsPerEpisode, rebookingRate, completionRate, productivity, sameDayDocs, noShowRate, avgSessionDuration, revenuePerVisit, hepAdherence, nps }",
        },
      },
      required: ["metrics"],
    },
  },
  {
    name: "fisioflow_generate_ai_clinical_insight",
    description: "Analisa dados clínicos de um paciente (PROMs históricos, frequência, evolução) e gera insights IA para tomada de decisão clínica.",
    parameters: {
      type: "object",
      properties: {
        patientId: { type: "string", description: "UUID do paciente" },
        promHistory: {
          type: "array",
          items: {
            type: "object",
            properties: {
              date: { type: "string" },
              questionnaire: { type: "string" },
              score: { type: "number" },
            },
          },
          description: "Histórico de scores PROMs do paciente ao longo do tempo",
        },
        sessionCount: { type: "number", description: "Total de sessões realizadas" },
        diagnosis: { type: "string", description: "Diagnóstico principal do paciente" },
        currentPhase: { type: "string", description: "Fase atual do tratamento" },
      },
      required: ["patientId"],
    },
  },
];

// Endpoint MCP Manifesto / List Tools
mcpRouter.get("/tools", (c) => {
  return c.json({
    tools: CLINICAL_MCP_TOOLS,
  });
});

// Endpoint MCP Tool Execution
mcpRouter.post("/execute", async (c) => {
  const body = await c.req.json<{ name: string; arguments: Record<string, any> }>();
  const { name, arguments: args } = body;

  try {
    switch (name) {
      case "fisioflow_search_clinical_evidence": {
        const query = String(args.query || "");
        const db = await createDb(c.env);
        
        // Busca na tabela de diretrizes institucionais e artigos da base
        const guidelines = await db.execute(sql`
          SELECT title, condition, evidence_level, practical_takeaways, contraindications
          FROM clinical_consensus_guidelines
          WHERE deleted_at IS NULL AND (
            title ILIKE ${`%${query}%`} OR condition ILIKE ${`%${query}%`}
          )
          LIMIT ${Number(args.limit || 5)}
        `);

        return c.json({
          result: {
            query,
            guidelines,
            source: "fisioflow-knowledge-base",
          },
        });
      }

      case "fisioflow_translate_evidence_to_protocol": {
        const title = String(args.article_title || "");
        const abstract = String(args.abstract || "");
        const target = String(args.target_population || "Geral");

        if (c.env.AI) {
          const aiResponse = (await c.env.AI.run(WORKERS_AI_MODELS.llama_3_3_70b as any, {
            messages: [
              {
                role: "system",
                content:
                  "Você é um fisioterapeuta PhD especialista em prescrição baseada em evidências. " +
                  "Gere uma proposta de protocolo clínico dividida em Fases (Fase 1: Controle de Sintomas, Fase 2: Ganho de Força/Controle Motor, Fase 3: Retorno à Função), " +
                  "com dosagens específicas (séries, repetições, RPE, frequência semanal) e critérios de progressão.",
              },
              {
                role: "user",
                content: `Artigo: ${title}\nResumo/Metodologia: ${abstract}\nPúblico-alvo: ${target}`,
              },
            ],
            temperature: 0.2,
          })) as any;

          return c.json({
            result: {
              protocol: aiResponse?.response || "Protocolo gerado com base nas diretrizes clínicas.",
            },
          });
        }

        return c.json({
          result: {
            protocol: `Protocolo estruturado para ${title} (${target}): Fase 1 (Mobilização e isometria), Fase 2 (Fortalecimento progressivo 3x10), Fase 3 (Treino funcional).`,
          },
        });
      }

      case "fisioflow_generate_patient_education": {
        const condition = String(args.condition_name || "");
        const points = Array.isArray(args.key_scientific_points) ? args.key_scientific_points.join("; ") : "";

        if (c.env.AI) {
          const aiResponse = (await c.env.AI.run(WORKERS_AI_MODELS.llama_3_3_70b as any, {
            messages: [
              {
                role: "system",
                content:
                  "Você é um fisioterapeuta especialista em Educação em Dor e Comunicação Empática em Saúde. " +
                  "Escreva uma cartilha clara, reconfortante e desmistificadora em Português do Brasil para o paciente, " +
                  "sem jargões médicos incompreensíveis, explicando o que a ciência diz e por que o movimento é seguro e curativo.",
              },
              {
                role: "user",
                content: `Condição do Paciente: ${condition}\nPontos Científicos: ${points}`,
              },
            ],
            temperature: 0.3,
          })) as any;

          return c.json({
            result: {
              patient_handout: aiResponse?.response || "Cartilha de educação em saúde gerada.",
            },
          });
        }

        return c.json({
          result: {
            patient_handout: `Entendendo sua recuperação: O movimento gradual é seu maior aliado para a melhora de ${condition}.`,
          },
        });
      }

      case "fisioflow_calculate_prom_score": {
        const questionnaire = String(args.questionnaire || "");
        const answers = args.answers || {};
        const values = Object.values(answers).map(Number).filter((v) => !isNaN(v));
        const sum = values.reduce((a, b) => a + b, 0);
        const age = Number(args.patientAge || 0);

        let interpretation = "Escore calculado com sucesso.";
        let mdc: string | null = null;
        let benchmark: string | null = null;

        if (questionnaire === "LEFS") {
          const maxScore = 80;
          const pct = Math.round((sum / maxScore) * 100);
          interpretation = `LEFS: ${sum}/80 (${pct}% capacidade funcional MMII). ${sum > 71 ? "Sem limitações funcionais." : sum > 50 ? "Limitação leve a moderada." : "Limitação significativa."}`;
          mdc = "9 pontos (MDC95)";
          benchmark = ">71 = sem limitações funcionais";
        } else if (questionnaire === "RolandMorris") {
          interpretation = `Roland-Morris: ${sum}/24 (${sum > 14 ? "Incapacidade Severa" : sum > 4 ? "Incapacidade Moderada" : "Incapacidade Leve"}).`;
          mdc = "5 pontos";
        } else if (questionnaire === "DASH") {
          const count = values.length;
          const score = count > 0 ? Math.round(((sum / count - 1) * 25) * 10) / 10 : 0;
          interpretation = `DASH: ${score}/100 incapacidade MS. ${score < 15 ? "Normal." : score < 40 ? "Incapacidade leve." : "Incapacidade significativa."}`;
          mdc = "10.8 pontos (MCID)";
          benchmark = "<15 = normal";
        } else if (questionnaire === "Oswestry") {
          const pct = values.length > 0 ? Math.round((sum / (values.length * 5)) * 100) : 0;
          interpretation = `Oswestry (ODI): ${pct}% incapacidade lombar. ${pct <= 20 ? "Mínima." : pct <= 40 ? "Moderada." : pct <= 60 ? "Severa." : "Incapacidade total."}`;
          mdc = "6 pontos percentuais";
          benchmark = "0-20% = mínima; >60% = severa";
        } else if (questionnaire === "NDI") {
          const maxNdi = 50;
          const pct = Math.round((sum / maxNdi) * 100);
          interpretation = `NDI: ${sum}/50 (${pct}%). ${sum <= 4 ? "Sem incapacidade." : sum <= 14 ? "Incapacidade leve." : sum <= 24 ? "Incapacidade moderada." : sum <= 34 ? "Incapacidade severa." : "Incapacidade completa."}`;
          mdc = "5.5 pontos (MDC95)";
          benchmark = "0-4 = sem incapacidade; >34 = completa";
        } else if (questionnaire === "EVA") {
          const evaScore = values[0] ?? sum;
          interpretation = `EVA/VAS Dor: ${evaScore}/10. ${evaScore <= 3 ? "Dor leve." : evaScore <= 6 ? "Dor moderada." : "Dor intensa."}`;
          mdc = "2 pontos (MDC)";
          benchmark = "0-3 = leve; 4-6 = moderada; 7-10 = intensa";
        } else if (questionnaire === "GAS") {
          const gasScore = values[0] ?? 0;
          const tScore = 50 + (10 * gasScore);
          interpretation = `GAS (Goal Attainment): Score ${gasScore}, T-score ${tScore}. ${gasScore >= 0 ? "Meta atingida ou superada." : gasScore === -1 ? "Progresso parcial." : "Meta não atingida."}`;
          benchmark = "T=50 = meta exatamente atingida; >50 = superada";
        } else if (questionnaire === "TUG") {
          const seconds = values[0] ?? sum;
          interpretation = `TUG: ${seconds}s. ${seconds < 10 ? "Normal — baixo risco de queda." : seconds <= 13.5 ? "Funcional — monitorar." : "Risco elevado de queda (>13.5s)."}`;
          mdc = "0.81 segundos (MDC)";
          benchmark = "<10s = normal; >13.5s = risco de queda";
        } else if (questionnaire === "6MWT") {
          const meters = values[0] ?? sum;
          interpretation = `6MWT: ${meters}m. ${meters >= 400 ? "Capacidade aeróbica preservada." : meters >= 300 ? "Limitação leve." : "Limitação funcional significativa."}`;
          mdc = "7.32 metros (MDC)";
          benchmark = ">380m = benchmark reab. cardíaca";
        } else if (questionnaire === "30sCST") {
          const reps = values[0] ?? sum;
          interpretation = `30s-CST: ${reps} repetições. ${age > 0 ? `Paciente ${age} anos.` : ""} ${reps >= 12 ? "Força funcional preservada." : reps >= 8 ? "Limitação leve." : "Fraqueza funcional de MMII."}`;
          mdc = "1.63 repetições (MDC)";
          benchmark = "Varia por faixa etária (PubMed ref. Başer Seçer 2026)";
        } else if (questionnaire === "SPADI") {
          const count = values.length;
          const score = count > 0 ? Math.round((sum / (count * 10)) * 100) : 0;
          interpretation = `SPADI: ${score}% incapacidade do ombro. ${score < 20 ? "Leve." : score < 50 ? "Moderada." : "Severa."}`;
          mdc = "13 pontos";
        } else if (questionnaire === "IKDC") {
          const count = values.length;
          const score = count > 0 ? Math.round(((sum / (count * 10)) * 100) * 10) / 10 : 0;
          interpretation = `IKDC: ${score}/100 função do joelho. ${score > 80 ? "Função excelente." : score > 60 ? "Função boa." : "Limitação significativa."}`;
          mdc = "11.5 pontos";
        }

        return c.json({
          result: {
            questionnaire,
            raw_sum: sum,
            interpretation,
            mdc,
            benchmark,
          },
        });
      }

      case "fisioflow_analyze_clinic_benchmarks": {
        const m = args.metrics || {};
        const benchmarks: Record<string, { current: number | null; benchmark: number | string; status: string; gap: string; recommendation: string }> = {};

        const checks: Array<{ key: string; label: string; bv: number; unit: string; higherBetter: boolean; rec: string }> = [
          { key: "visitsPerEpisode", label: "Visitas/Episódio", bv: 7.4, unit: "", higherBetter: false, rec: "Otimizar planos de tratamento para eficiência clínica" },
          { key: "rebookingRate", label: "Taxa de Reagendamento", bv: 0.80, unit: "%", higherBetter: true, rec: "Implementar reagendamento imediato ao final de cada sessão" },
          { key: "completionRate", label: "Taxa de Conclusão", bv: 0.70, unit: "%", higherBetter: true, rec: "Reforçar adesão com educação do paciente e HEP estruturado" },
          { key: "productivity", label: "Produtividade", bv: 0.80, unit: "%", higherBetter: true, rec: "Ajustar agenda para 75-85% (>90% = risco de burnout)" },
          { key: "sameDayDocs", label: "Documentação Same-Day", bv: 0.95, unit: "%", higherBetter: true, rec: "Registrar evolução imediatamente após cada atendimento" },
          { key: "noShowRate", label: "Taxa de No-Show", bv: 0.10, unit: "%", higherBetter: false, rec: "Automatizar confirmação 24h antes via WhatsApp" },
          { key: "hepAdherence", label: "Adesão HEP", bv: 0.68, unit: "%", higherBetter: true, rec: "Enviar lembretes de exercícios e monitorar via app (PubMed: 68% high-persistent, n=14.097)" },
          { key: "nps", label: "NPS", bv: 50, unit: "pts", higherBetter: true, rec: "Identificar detratores e resolver insatisfação proativamente" },
        ];

        for (const check of checks) {
          const val = m[check.key] != null ? Number(m[check.key]) : null;
          const bDisplay = check.unit === "%" ? `${Math.round(check.bv * 100)}%` : String(check.bv);
          if (val == null) {
            benchmarks[check.label] = { current: null, benchmark: bDisplay, status: "sem dados", gap: "N/A", recommendation: check.rec };
            continue;
          }
          const diff = check.higherBetter ? val - check.bv : check.bv - val;
          const status = diff >= 0 ? "acima do benchmark" : Math.abs(diff) < check.bv * 0.1 ? "próximo do benchmark" : "abaixo do benchmark";
          benchmarks[check.label] = {
            current: val,
            benchmark: bDisplay,
            status,
            gap: check.unit === "%" ? `${Math.round(diff * 100)}pp` : String(Math.round(diff * 10) / 10),
            recommendation: diff < 0 ? check.rec : "Manter performance atual",
          };
        }

        return c.json({ result: { benchmarks, source: "WebPT, Cliniko, COFFITO, PubMed 2025-2026" } });
      }

      case "fisioflow_generate_ai_clinical_insight": {
        const patientId = String(args.patientId || "");
        const promHistory = Array.isArray(args.promHistory) ? args.promHistory : [];
        const sessionCount = Number(args.sessionCount || 0);
        const diagnosis = String(args.diagnosis || "não informado");
        const currentPhase = String(args.currentPhase || "não informada");

        const historyText = promHistory.length > 0
          ? promHistory.map((p: any) => `${p.date}: ${p.questionnaire} = ${p.score}`).join("; ")
          : "Sem dados de PROMs registrados";

        if (c.env.AI) {
          const aiResponse = (await c.env.AI.run(WORKERS_AI_MODELS.llama_3_3_70b as any, {
            messages: [
              {
                role: "system",
                content:
                  "Você é um fisioterapeuta PhD com expertise em análise de dados clínicos e tomada de decisão baseada em evidências. " +
                  "Analise os dados do paciente e gere insights clínicos acionáveis em Português do Brasil. " +
                  "Inclua: 1) Análise da tendência dos PROMs, 2) Avaliação do progresso vs. benchmarks, " +
                  "3) Sugestões de ajuste no plano de tratamento, 4) Indicadores de risco de abandono, " +
                  "5) Recomendações baseadas em evidência (cite referências quando possível).",
              },
              {
                role: "user",
                content: `Paciente: ${patientId}\nDiagnóstico: ${diagnosis}\nFase atual: ${currentPhase}\nTotal de sessões: ${sessionCount}\nHistórico PROMs: ${historyText}`,
              },
            ],
            temperature: 0.2,
          })) as any;

          return c.json({
            result: {
              insight: aiResponse?.response || "Análise clínica gerada.",
              patientId,
              dataPoints: promHistory.length,
            },
          });
        }

        return c.json({
          result: {
            insight: `Paciente ${patientId}: ${sessionCount} sessões, diagnóstico ${diagnosis}, fase ${currentPhase}. ${promHistory.length} registros PROMs. Recomenda-se análise detalhada dos scores ao longo do tempo para identificar plateau terapêutico.`,
            patientId,
            dataPoints: promHistory.length,
          },
        });
      }

      default:
        return c.json({ error: `Ferramenta '${name}' não reconhecida.` }, 400);
    }
  } catch (error: any) {
    console.error(`[mcp/execute] Erro ao executar ${name}:`, error);
    return c.json({ error: error?.message || "Falha na execução da ferramenta MCP." }, 500);
  }
});

export { mcpRouter as clinicalMcpRoutes };
