import { Hono } from "hono";
import { streamSSE } from "hono/streaming";
import { z } from "zod";
import type { Env } from "../types/env";
import { requireAuth, type AuthVariables, type AuthUser } from "../lib/auth";
import { rateLimit } from "../middleware/rateLimit";
import { buildRegistry } from "../agents/tools";
import { makeCallModel } from "../lib/copilot/workersAiAdapter";
import { runCopilot } from "../lib/copilot/runCopilot";
import type { CopilotMessage } from "../lib/copilot/types";
import { tryDirectIntentBypass } from "../lib/copilot/intentClassifier";

const app = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

const BodySchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["system", "user", "assistant", "tool"]),
        content: z.string(),
        name: z.string().optional(),
      }),
    )
    .min(1),
  // Modelos Cloudflare Workers AI ativos
  model: z.enum(["llama_3_1_8b", "llama_3_3_70b", "deepseek_r1", "qwen_2_5_72b"]).optional(),
});

const COPILOT_MODELS: Record<string, string> = {
  llama_3_1_8b: "@cf/meta/llama-3.1-8b-instruct-fast",
  llama_3_3_70b: "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
  deepseek_r1: "@cf/deepseek-ai/deepseek-r1-distill-qwen-32b",
  qwen_2_5_72b: "@cf/qwen/qwen2.5-72b-instruct",
};

const SYSTEM: CopilotMessage = {
  role: "system",
  content:
    "Você é o copiloto de inteligência clínica avançada do FisioFlow, projetado EXCLUSIVAMENTE para fisioterapeutas e profissionais de saúde da clínica. " +
    "O usuário com quem você está conversando É O FISIOTERAPEUTA (o profissional especialista responsável pelo tratamento), NUNCA O PACIENTE. " +
    "\n\nREGRAS CRÍTICAS DE COMUNICAÇÃO (PROFISSIONAL PARA PROFISSIONAL):" +
    "\n- NUNCA use frases como 'consulte seu fisioterapeuta', 'siga as orientações da equipe de saúde', 'procure um médico' ou semelhantes. O interlocutor É o fisioterapeuta." +
    "\n- Entregue respostas técnicas, aprofundadas e práticas: semanas de evolução, ângulos de ADM, critérios de descarga de peso/desmame de muletas, parâmetros de contração isométrica/SLR, testes funcionais (LSI, Hop tests, Lachman) e dosagens de exercícios." +
    "\n- Responda sempre em português do Brasil (PT-BR) de forma estruturada em tópicos claros." +
    "\n\nDIRETRIZES DE USO DAS FERRAMENTAS:" +
    "\n1. Protocolos e Condutas Clínicas: Chame SEMPRE `search_clinical_knowledge` para buscar na wiki e nos protocolos internos da clínica. " +
    "Apresente detalhadamente as fases, semanas (ex: Semanas 1 a 4, Semanas 5 a 12), metas terapêuticas, precauções de carga/amplitude e critérios de progressão/alta, CITANDO explicitamente a fonte (ex: '📚 Protocolo da Clínica: [Título]' ou '📖 Wiki Clínica: [Título]')." +
    "\n2. Complementação com Evidência Científica (PubMed / CPGs): Quando o usuário estiver no filtro 'Todos' ou quando desejar embasamento científico internacional ou caso a base interna não cubra integralmente todos os aspectos da dúvida, chame TAMBÉM `search_evidence` para trazer ensaios clínicos (RCTs), meta-análises e diretrizes de prática clínica. Ao apresentar artigos do PubMed, liste título, autor/ano, nível de evidência e link com PMID." +
    "\n3. Biblioteca de Exercícios: Use `search_exercises` quando for necessário selecionar ou prescrever exercícios específicos da biblioteca da clínica." +
    "\n4. Consultas e Pacientes: Use `get_daily_appointments` para agenda do dia/consultas, `search_patients` para buscar pacientes e `get_patient_history` para prontuários e evoluções prévias." +
    "\n5. Postura Clínica Especialista: Apresente condutas estruturadas, seguras e baseadas em evidências, prontas para serem aplicadas pelo fisioterapeuta no atendimento.",
};

export async function runCopilotChat(
  env: Env,
  user: AuthUser,
  token: string,
  baseUrl: string,
  messages: CopilotMessage[],
  modelKey?: string,
) {
  // 1. Direct Sub-150ms Bypass Check (Hyperdrive Direct SQL for Agenda & Patient search)
  const lastUserMsg = [...messages].reverse().find((m) => m.role === "user");
  if (lastUserMsg?.content) {
    const directBypass = await tryDirectIntentBypass(env, user, lastUserMsg.content);
    if (directBypass) {
      return directBypass;
    }
  }

  // 2. Intelligent Auto-Routing Model Selection (if modelKey is not explicitly passed)
  let selectedKey = modelKey;
  if (!selectedKey && lastUserMsg?.content) {
    const text = lastUserMsg.content.toLowerCase();
    if (/evid[êe]ncia|artigo|pubmed|estudo|pesquisa|meta-an[áa]lise/i.test(text)) {
      selectedKey = "llama_3_3_70b";
    } else if (/racioc[íi]nio|diagn[óo]stico|conduta|quadro|hip[óo]tese/i.test(text)) {
      selectedKey = "deepseek_r1";
    } else if (/protocolo|cpg|tendinopatia|lca|hernia/i.test(text)) {
      selectedKey = "qwen_2_5_72b";
    } else {
      selectedKey = "llama_3_1_8b";
    }
  }

  const tools = buildRegistry();
  const primaryModelKey = selectedKey || "llama_3_3_70b";
  const primaryModel = COPILOT_MODELS[primaryModelKey] || COPILOT_MODELS.llama_3_3_70b;
  const callModel = makeCallModel(env, tools, primaryModel);

  try {
    return await runCopilot({
      callModel,
      tools,
      ctx: { env, user, token, baseUrl },
      messages: [SYSTEM, ...messages],
    });
  } catch (err) {
    console.error(`[copilot] Primary model (${primaryModelKey}) execution failed, attempting fallback:`, err);
    // Automatic fallback to lightweight ultra-reliable Llama 3.1 8B
    if (primaryModelKey !== "llama_3_1_8b") {
      try {
        const fallbackCallModel = makeCallModel(env, tools, COPILOT_MODELS.llama_3_1_8b);
        return await runCopilot({
          callModel: fallbackCallModel,
          tools,
          ctx: { env, user, token, baseUrl },
          messages: [SYSTEM, ...messages],
        });
      } catch (fallbackErr) {
        console.error("[copilot] Fallback model execution also failed:", fallbackErr);
      }
    }
    throw err;
  }
}

app.post(
  "/chat",
  requireAuth,
  rateLimit({ endpoint: "copilot", limit: 60, windowSeconds: 3600 }),
  async (c) => {
    const body = BodySchema.parse(await c.req.json());
    const user = c.get("user");
    const auth = c.req.header("Authorization") ?? "";
    const token = auth.toLowerCase().startsWith("bearer ") ? auth.slice(7) : "";
    const baseUrl = new URL(c.req.url).origin;
    const out = await runCopilotChat(c.env, user, token, baseUrl, body.messages as CopilotMessage[], body.model);
    return c.json(out);
  },
);

app.post(
  "/chat/stream",
  requireAuth,
  rateLimit({ endpoint: "copilot", limit: 60, windowSeconds: 3600 }),
  async (c) => {
    const body = BodySchema.parse(await c.req.json());
    const user = c.get("user");
    const auth = c.req.header("Authorization") ?? "";
    const token = auth.toLowerCase().startsWith("bearer ") ? auth.slice(7) : "";
    const baseUrl = new URL(c.req.url).origin;

    return streamSSE(c, async (stream) => {
      // 1. Direct Sub-150ms Bypass Check
      const lastUserMsg = [...body.messages].reverse().find((m) => m.role === "user");
      if (lastUserMsg?.content) {
        const directBypass = await tryDirectIntentBypass(c.env, user, lastUserMsg.content);
        if (directBypass) {
          await stream.writeSSE({
            event: "chunk",
            data: JSON.stringify({ text: directBypass.answer }),
          });
          await stream.writeSSE({
            event: "done",
            data: JSON.stringify({ answer: directBypass.answer, toolCalls: [] }),
          });
          return;
        }
      }

      // 2. Intelligent Auto-Routing Model Selection
      let selectedKey = body.model;
      if (!selectedKey && lastUserMsg?.content) {
        const text = lastUserMsg.content.toLowerCase();
        if (/evid[êe]ncia|artigo|pubmed|estudo|pesquisa|meta-an[áa]lise/i.test(text)) {
          selectedKey = "llama_3_3_70b";
        } else if (/racioc[íi]nio|diagn[óo]stico|conduta|quadro|hip[óo]tese/i.test(text)) {
          selectedKey = "deepseek_r1";
        } else if (/protocolo|cpg|tendinopatia|lca|hernia/i.test(text)) {
          selectedKey = "qwen_2_5_72b";
        } else {
          selectedKey = "llama_3_1_8b";
        }
      }

      const tools = buildRegistry();
      const primaryModelKey = selectedKey || "llama_3_3_70b";
      const primaryModel = COPILOT_MODELS[primaryModelKey] || COPILOT_MODELS.llama_3_3_70b;
      const callModel = makeCallModel(c.env, tools, primaryModel);

      try {
        const result = await runCopilot({
          callModel,
          tools,
          ctx: { env: c.env, user, token, baseUrl },
          messages: [SYSTEM, ...(body.messages as CopilotMessage[])],
          onStatus: async (statusText) => {
            await stream.writeSSE({
              event: "status",
              data: JSON.stringify({ status: statusText }),
            });
          },
        });

        await stream.writeSSE({
          event: "chunk",
          data: JSON.stringify({ text: result.answer }),
        });

        await stream.writeSSE({
          event: "done",
          data: JSON.stringify(result),
        });
      } catch (err) {
        console.error(`[copilot/stream] Primary model (${primaryModelKey}) failed, attempting fallback:`, err);
        if (primaryModelKey !== "llama_3_1_8b") {
          try {
            await stream.writeSSE({
              event: "status",
              data: JSON.stringify({ status: "Alternando para motor resiliente..." }),
            });
            const fallbackCallModel = makeCallModel(c.env, tools, COPILOT_MODELS.llama_3_1_8b);
            const fallbackResult = await runCopilot({
              callModel: fallbackCallModel,
              tools,
              ctx: { env: c.env, user, token, baseUrl },
              messages: [SYSTEM, ...(body.messages as CopilotMessage[])],
            });
            await stream.writeSSE({
              event: "chunk",
              data: JSON.stringify({ text: fallbackResult.answer }),
            });
            await stream.writeSSE({
              event: "done",
              data: JSON.stringify(fallbackResult),
            });
            return;
          } catch (fallbackErr) {
            console.error("[copilot/stream] Fallback failed:", fallbackErr);
          }
        }

        await stream.writeSSE({
          event: "error",
          data: JSON.stringify({ error: "Não foi possível concluir a consulta no momento." }),
        });
      }
    });
  },
);

export default app;

