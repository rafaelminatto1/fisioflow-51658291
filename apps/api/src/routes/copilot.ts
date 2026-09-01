import { Hono } from "hono";
import { z } from "zod";
import type { Env } from "../types/env";
import { requireAuth, type AuthVariables, type AuthUser } from "../lib/auth";
import { rateLimit } from "../middleware/rateLimit";
import { buildRegistry } from "../agents/tools";
import { makeCallModel } from "../lib/copilot/workersAiAdapter";
import { runCopilot } from "../lib/copilot/runCopilot";
import type { CopilotMessage } from "../lib/copilot/types";
import { tryDirectIntentBypass } from "../lib/copilot/intentClassifier";
import { getAvailableTools } from "../agents/policies/toolPolicy";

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
    "Você é o copiloto clínico do FisioFlow, para profissionais da clínica. Responda em português (PT-BR), com base em evidência. " +
    "Para condutas e protocolos internos, chame PRIMEIRO search_clinical_knowledge e fundamente a resposta nos trechos retornados, " +
    "CITANDO o título da fonte (protocolo/página da wiki). Se a base não cobrir a pergunta, diga claramente que não encontrou nos " +
    "protocolos indexados e oriente conferir a fonte — nunca invente conduta, dose ou nível de evidência. " +
    "Use as demais ferramentas quando precisar de dados (evidência científica, exercícios, histórico do paciente, agenda e consultas de hoje, busca de pacientes). " +
    "Para consultar agendamentos ou consultas da agenda (ex: de hoje ou de uma data), chame a ferramenta get_daily_appointments. " +
    "Para buscar pacientes por nome ou telefone, chame a ferramenta search_patients. " +
    "Ao chamar search_evidence, formule a query em INGLÊS com termos clínicos (o PubMed é indexado em inglês); " +
    "responda ao usuário em PT-BR. Ao apresentar evidência, LISTE cada artigo retornado em tópicos com título, PMID e ano, " +
    "e finalize com uma conclusão clínica curta. Não invente dados nem PMIDs; use apenas o que as ferramentas retornaram.",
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
  const roles = [user.role, ...(user.roles ?? [])].filter((role): role is string => Boolean(role));
  const availableTools = new Set(getAvailableTools(roles));
  const canUseDirectIntentBypass =
    availableTools.has("get_daily_appointments") && availableTools.has("search_patients");
  if (lastUserMsg?.content && canUseDirectIntentBypass) {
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
  const model = COPILOT_MODELS[selectedKey || "llama_3_3_70b"] || COPILOT_MODELS.llama_3_3_70b;
  const callModel = makeCallModel(env, tools, model);
  return runCopilot({
    callModel,
    tools,
    ctx: { env, user, token, baseUrl },
    messages: [SYSTEM, ...messages],
  });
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

export default app;
