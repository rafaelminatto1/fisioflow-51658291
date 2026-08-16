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
    description: "Calcula e interpreta o escore de questionários validados em fisioterapia (DASH, LEFS, Roland Morris, Oswestry, SPADI, IKDC).",
    parameters: {
      type: "object",
      properties: {
        questionnaire: { type: "string", enum: ["DASH", "LEFS", "RolandMorris", "Oswestry", "SPADI", "IKDC"] },
        answers: { type: "object", description: "Mapeamento item -> resposta pontuada" },
      },
      required: ["questionnaire", "answers"],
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

        let interpretation = "Escore calculado com sucesso.";
        if (questionnaire === "LEFS") {
          const maxScore = 80;
          const percentage = Math.round((sum / maxScore) * 100);
          interpretation = `Pontuação LEFS: ${sum}/80 (${percentage}% de capacidade funcional dos membros inferiores).`;
        } else if (questionnaire === "RolandMorris") {
          interpretation = `Pontuação Roland-Morris: ${sum}/24 pontos de incapacidade lombar (${sum > 14 ? "Incapacidade Severa" : sum > 4 ? "Incapacidade Moderada" : "Incapacidade Leve"}).`;
        } else if (questionnaire === "DASH") {
          const count = values.length;
          const score = count > 0 ? Math.round(((sum / count - 1) * 25) * 10) / 10 : 0;
          interpretation = `Pontuação DASH: ${score}/100 de incapacidade do membro superior.`;
        }

        return c.json({
          result: {
            questionnaire,
            raw_sum: sum,
            interpretation,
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
