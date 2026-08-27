import { Hono } from "hono";
import type { AuthVariables } from "../../lib/auth";
import type { Env } from "../../types/env";

import { callGemini, streamGeminiChat } from "../../lib/ai-gemini";
import { smartChat, smartStructured } from "../../lib/ai/smartAI";
import { unifiedThinking, unifiedStructured } from "../../lib/ai/unifiedAI";
import { runAi, summarizeClinicalNote } from "../../lib/ai-native";
import { logEvent } from "../../lib/logger";
import { searchAiSearch } from "../../lib/cloudflareAiSearch";
import { createPool } from "../../lib/db";
import { isUuid } from "../../lib/validators";
import { filterContraindicatedExercises } from "../../services/ai/ExerciseSafetyValidator";
import {
  ClinicalReportSchema,
  ExerciseSuggestionSchema,
  FastProcessingSchema,
  FormSuggestionSchema,
  TreatmentAdherenceSchema,
  EvolutionObservacaoSchema,
} from "../../schemas/ai-schemas";
import {
  safeText,
  inferRiskLevel,
  buildClinicalReport,
  buildFormSuggestions,
  buildExecutiveSummary,
  buildEvolutionFromText,
} from "./ai-helpers";

const app = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

app.post("/service", async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const action = String(body.action ?? "");
  const data =
    body.data && typeof body.data === "object" ? (body.data as Record<string, unknown>) : body;

  switch (action) {
    case "clinicalChat": {
      const message = safeText(data.message);
      const context =
        data.context && typeof data.context === "object"
          ? (data.context as Record<string, unknown>)
          : {};

      const prompt = `Você é um assistente especializado em fisioterapia.
      Contexto do paciente: ${JSON.stringify(context)}
      Pergunta do profissional: ${message}`;

      const systemInstruction =
        "Responda de forma técnica, concisa e baseada em evidências clínicas. Use o raciocínio clínico profundo para oferecer a melhor orientação.";

      const start = performance.now();
      try {
        const result = await smartChat(c.env, {
          task: "chat",
          prompt,
          thinkingLevel: "MEDIUM",
          systemInstruction,
          temperature: 0.4,
        });
        const duration = performance.now() - start;

        c.executionCtx.waitUntil(
          logEvent(c.env, c.executionCtx, {
            level: "info",
            type: "ai_inference_latency",
            message: "smartChat clinicalChat completed",
            metadata: {
              action: "clinicalChat",
              durationMs: duration,
            },
          }),
        );

        return c.json({ data: { response: result.text, thoughts: result.thoughts } });
      } catch (error) {
        console.error("clinicalChat failed:", error);
        const response = await callGemini(
          c.env.GOOGLE_AI_API_KEY,
          prompt,
          "gemini-1.5-flash",
          c.env.FISIOFLOW_AI_GATEWAY_URL,
        );
        return c.json({ data: { response } });
      }
    }
    case "exerciseSuggestion": {
      const user = c.get("user");
      const goals = Array.isArray(data.goals) ? data.goals.map((goal) => String(goal)) : [];
      const message = safeText(data.message) || `Sugira exercícios para: ${goals.join(", ") || "melhora funcional geral"}.`;
      const requestedPatientId = safeText(data.patientId);
      if (!isUuid(requestedPatientId)) return c.json({ error: "patientId inválido", code: "PATIENT_REQUIRED" }, 400);

      const pool = createPool(c.env);
      const patientResult = await pool.query<{
        full_name: string;
        main_condition: string | null;
        diagnosis: string | null;
      }>(
        `SELECT full_name, main_condition, diagnosis
           FROM patients
          WHERE id = $1::uuid AND organization_id = $2::uuid
          LIMIT 1`,
        [requestedPatientId, user.organizationId],
      );
      const patientRecord = patientResult.rows[0];
      if (!patientRecord) return c.json({ error: "Paciente não encontrado", code: "PATIENT_NOT_FOUND" }, 404);

      const context = {
        ...(data.context && typeof data.context === "object" ? data.context : {}),
        patientName: patientRecord.full_name,
        condition: patientRecord.main_condition || patientRecord.diagnosis || "não informado",
      };

      const systemInstruction =
        "Você é o assistente clínico de prescrição da FisioFlow. Responda em português brasileiro. Use somente os exercícios e documentos recuperados abaixo. Nunca invente exerciseId, nome, dose ou contraindicação. Se não houver base suficiente, retorne exercises vazio e explique em answer. A IA sugere; o fisioterapeuta sempre revisa e confirma.";

      try {
        const retrieval = c.env.AI_SEARCH
          ? await searchAiSearch(c.env, {
            organizationId: c.get("user").organizationId,
              query: `${message}\nContexto clínico: ${JSON.stringify(context)}`.slice(0, 6000),
              maxNumResults: 8,
              matchThreshold: 0.2,
              contextExpansion: 1,
            })
          : { sources: [] };
        const sources = retrieval.sources
          .filter((source) => {
            const scope = String(source.metadata?.scope ?? "");
            const organizationId = String(source.metadata?.organizationId ?? "");
            const visibility = String(source.metadata?.visibility ?? "");
            return (
              (scope === "global" && !organizationId) ||
              (scope === "organization" && organizationId === user.organizationId)
            ) && ["public", "clinical_internal"].includes(visibility);
          })
          .slice(0, 8)
          .map((source) => ({
            id: String(source.metadata?.id ?? ""),
            type: String(source.metadata?.source ?? source.metadata?.type ?? "wiki"),
            title: String(source.metadata?.title ?? source.filename),
            score: source.score,
            content: source.content.slice(0, 1800),
          }));
        const candidateIds = sources
          .filter((source) => /^(exercise|exercises)$/i.test(source.type) && source.id)
          .map((source) => source.id);
        const validCandidateIds = candidateIds.filter(isUuid);
        const validExercises = validCandidateIds.length
          ? await pool.query<{
              id: string;
              pathologies_contraindicated: string[] | null;
              icd10_codes: string[] | null;
            }>(
              `SELECT id, pathologies_contraindicated, icd10_codes
                 FROM exercises
                WHERE id = ANY($1::uuid[])
                  AND is_active = true
                  AND (organization_id IS NULL OR organization_id = $2::uuid)`,
              [validCandidateIds, user.organizationId],
            )
          : { rows: [] as Array<{ id: string; pathologies_contraindicated: string[] | null; icd10_codes: string[] | null }> };
        const safety = filterContraindicatedExercises(
          validExercises.rows,
          [context.condition ? String(context.condition) : ""],
        );
        const allowedExerciseIds = safety.allowed.map((row) => row.id);
        const prompt = `Pergunta do profissional: ${message}
Contexto do paciente (não invente dados ausentes): ${JSON.stringify(context)}

Exercícios/documentos recuperados da base clínica:
${JSON.stringify(sources)}

IDs de exercícios permitidos: ${JSON.stringify(allowedExerciseIds)}

Retorne um objeto estruturado. Recomende somente IDs desta lista. Inclua answer, programRationale, expectedOutcomes, progressionCriteria e redFlags quando aplicável.`;

        const { data: parsed } = await smartStructured(c.env, {
          task: "exercise",
          schema: ExerciseSuggestionSchema,
          prompt,
          thinkingLevel: "LOW",
          systemInstruction,
          temperature: 0.6,
        });
        const allowed = new Set(allowedExerciseIds);
        const safeParsed = {
          ...parsed,
          exercises: parsed.exercises.filter(
            (exercise) => Boolean(exercise.exerciseId && allowed.has(exercise.exerciseId)),
          ),
          sources: sources.map(({ content: _content, ...source }) => source),
          redFlags: [
            ...(parsed.redFlags ?? []),
            ...(safety.blockedIds.length
              ? [`${safety.blockedIds.length} exercício(s) foram bloqueados por contraindicação estruturada.`]
              : []),
          ],
        };
        return c.json({ data: { success: true, data: safeParsed } });
      } catch (error) {
        c.executionCtx.waitUntil(
          logEvent(c.env, c.executionCtx, {
            level: "error",
            type: "ai_inference_error",
            message: "exerciseSuggestion failed",
            metadata: {
              action: "exerciseSuggestion",
              error: error instanceof Error ? error.message : String(error),
            },
          }),
        );
        return c.json(
          {
            error: "Não foi possível gerar recomendações clínicas agora.",
            code: "EXERCISE_ASSISTANT_UNAVAILABLE",
          },
          502,
        );
      }
    }
    case "eventPlanning": {
      const category = safeText(data.category);
      const participants = safeText(data.participants);
      const prompt = `
        Aja como um gestor de eventos de fisioterapia experiente.
        Planeje o kit clínico e logístico necessário para um evento do tipo: ${category} com aproximadamente ${participants} participantes.

        Sugira detalhadamente:
        1. Dimensionamento de Equipe: Quantidade ideal de fisioterapeutas, estagiários e pessoal de apoio.
        2. Materiais Críticos: Lista de insumos (fitas, gel, agulhas, etc) e equipamentos (macas, aparelhos).
        3. Dica de Ouro: Uma sugestão estratégica para garantir o sucesso deste tipo específico de evento.
        4. Biossegurança: Cuidados essenciais para este volume de pessoas.

        Retorne em Markdown elegante, usando tabelas se necessário. Responda em Português Brasileiro.
      `;

      const systemInstruction =
        "Você é um consultor sênior em logística de saúde e eventos esportivos.";

      const result = await smartChat(c.env, {
        task: "event-planning",
        prompt,
        thinkingLevel: "MEDIUM",
        systemInstruction,
        temperature: 0.6,
      });

      return c.json({ data: { response: result.text, thoughts: result.thoughts } });
    }
    // ... other cases can be migrated similarly
    default:
      return c.json({ error: "Ação de IA não suportada" }, 400);
  }
});

app.post("/chat", async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as any;
  const messages = Array.isArray(body.messages) ? body.messages : [];

  if (messages.length === 0) {
    return c.json({ error: "Mensagens são obrigatórias" }, 400);
  }

  if (!c.env.GOOGLE_AI_API_KEY) {
    console.error("GOOGLE_AI_API_KEY is missing");
    return c.json({ error: "Configuração de IA ausente" }, 500);
  }

  console.log(`Starting chat stream with ${messages.length} messages`);

  const stream = await streamGeminiChat(
    c.env.GOOGLE_AI_API_KEY,
    messages,
    "gemini-1.5-flash-latest",
    c.env.FISIOFLOW_AI_GATEWAY_URL,
    c.env.FISIOFLOW_AI_GATEWAY_TOKEN,
  ).catch((e) => {
    console.error("streamGeminiChat error:", e);
    return null;
  });

  if (!stream) {
    return c.json({ error: "Falha ao iniciar stream de IA" }, 500);
  }

  const { readable, writable } = new TransformStream();
  const writer = writable.getWriter();
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  // Processar o stream de forma assíncrona
  (async () => {
    try {
      const reader = stream.getReader();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (trimmed.startsWith("data: ")) {
            try {
              const jsonString = trimmed.slice(6).trim();
              if (jsonString === "[DONE]") break;

              const json = JSON.parse(jsonString);
              const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
              if (text) {
                const payload = JSON.stringify({
                  choices: [{ delta: { content: text } }],
                });
                await writer.write(encoder.encode(`data: ${payload}\n\n`));
              }
            } catch {
              // Ignore parsing errors
            }
          }
        }
      }
    } catch (e) {
      console.error("Stream transformation error:", e);
    } finally {
      try {
        await writer.write(encoder.encode("data: [DONE]\n\n"));
      } catch {}
      await writer.close();
    }
  })();

  return c.body(readable, 200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });
});

app.post("/fast-processing", async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const text = safeText(body.text);
  const mode = safeText(body.mode) || "fix_grammar";

  const prompt =
    mode === "fix_grammar"
      ? `Corrija a gramática e melhore a clareza técnica deste registro de fisioterapia, mantendo o tom profissional: "${text}".`
      : `Resuma este registro clínico de forma concisa: "${text}".`;

  const systemInstruction = "Você é um assistente de redação clínica de alta precisão.";

  try {
    const parsed = await unifiedStructured(c.env, {
      schema: FastProcessingSchema,
      prompt,
      model: "gemini-3-flash-preview",
      systemInstruction,
      temperature: 0.2,
    });
    return c.json({ data: { result: parsed.result } });
  } catch {
    // Basic fallback
    const result = await callGemini(
      c.env.GOOGLE_AI_API_KEY,
      `${prompt} Retorne apenas o texto final.`,
      "gemini-1.5-flash-latest",
      c.env.FISIOFLOW_AI_GATEWAY_URL,
    );
    return c.json({ data: { result } });
  }
});

app.post("/treatment-assistant", async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const action = safeText(body.action);
  const context = safeText(body.context);
  const patientId = safeText(body.patientId);

  if (action !== "predict_adherence") {
    const isReport = action === "generate_report";
    const isTreatmentSuggestion = action === "suggest_treatment";
    if (isReport || isTreatmentSuggestion) {
      const prompt = `Paciente ID: ${patientId || "N/A"}
Contexto clínico/histórico da sessão:
${context || "Sem contexto adicional fornecido."}

Tarefa:
${
  isReport
    ? "Gerar um relatório clínico profissional e objetivo para evolução fisioterapêutica."
    : "Sugerir conduta fisioterapêutica para a próxima intervenção."
}

Formato obrigatório em markdown:
## Síntese clínica
- 2 a 4 bullets com o entendimento do quadro.

## Conduta recomendada
- 3 a 6 ações específicas, progressivas e mensuráveis.

## Critérios de monitoramento
- sinais, testes, escalas ou medidas que devem ser acompanhados.

## Cautelas
- contraindicações, red flags ou limites da sugestão.

## Próximo passo
- uma ação prática para a próxima sessão.

Regras:
- Não invente diagnóstico, exame ou dado ausente.
- Se o contexto for insuficiente, declare quais dados faltam e proponha uma conduta conservadora.
- Use português brasileiro, tom clínico e direto.
- Não substitui julgamento profissional.`;

      const systemInstruction =
        "Você é um fisioterapeuta sênior apoiando documentação e decisão clínica. Seja específico, seguro, baseado em evidências e evite respostas genéricas.";

      const start = performance.now();
      try {
        const result = await unifiedThinking(c.env, {
          prompt,
          model: "gemini-3.1-pro-preview",
          thinkingLevel: isReport ? "MEDIUM" : "HIGH",
          systemInstruction,
          temperature: 0.25,
          maxOutputTokens: isReport ? 1800 : 1400,
        });
        const duration = performance.now() - start;

        c.executionCtx.waitUntil(
          logEvent(c.env, c.executionCtx, {
            level: "info",
            type: "ai_inference_latency",
            message: "Treatment assistant completed",
            metadata: {
              action,
              durationMs: duration,
              model: "gemini-3.1-pro-preview",
              contextLength: context.length,
            },
          }),
        );

        return c.json({ data: { suggestion: result.text } });
      } catch (error) {
        c.executionCtx.waitUntil(
          logEvent(c.env, c.executionCtx, {
            level: "error",
            type: "ai_inference_error",
            message: "Treatment assistant failed, using heuristic",
            metadata: {
              action,
              error: error instanceof Error ? error.message : String(error),
            },
          }),
        );
      }
    }

    const fallbackRisk = inferRiskLevel(`${patientId} ${context}`);
    const suggestion =
      action === "generate_report"
        ? `## Síntese clínica
- Evolução clínica em acompanhamento.
- Contexto disponível limitado; revisar achados objetivos antes de concluir.

## Conduta recomendada
- Manter registro de dor, função e resposta aos exercícios.
- Comparar medidas funcionais nas próximas sessões.

## Cautelas
- Validar achados com exame físico e evolução do paciente.`
        : `## Síntese clínica
- Contexto insuficiente para uma sugestão altamente específica.
- Risco inferido: ${fallbackRisk}.

## Conduta recomendada
- Revisar metas ativas e resposta funcional.
- Ajustar progressão terapêutica conforme dor, fadiga e tolerância.
- Reforçar educação do paciente e plano domiciliar.

## Próximo passo
- Registrar medida objetiva ou escala funcional na próxima sessão.`;
    return c.json({ data: { suggestion } });
  }

  const prompt = `Paciente ID: ${patientId || "N/A"}
Contexto clínico/histórico:
${context || "Sem contexto adicional fornecido."}

Analise o risco de não-aderência ao tratamento fisioterapêutico, identifique os fatores principais e recomende ações concretas.`;

  const systemInstruction =
    "Você é um fisioterapeuta experiente em gestão de aderência terapêutica. Baseie seu raciocínio em evidências clínicas e comportamentais.";

  const start = performance.now();
  try {
    const adherence = await unifiedStructured(c.env, {
      schema: TreatmentAdherenceSchema,
      prompt,
      model: "gemini-3.1-pro-preview",
      thinkingLevel: "HIGH",
      systemInstruction,
      temperature: 0.3,
      maxOutputTokens: 2048,
    });
    const duration = performance.now() - start;

    c.executionCtx.waitUntil(
      logEvent(c.env, c.executionCtx, {
        level: "info",
        type: "ai_inference_latency",
        message: "Treatment adherence prediction completed",
        metadata: {
          action: "predict_adherence",
          durationMs: duration,
          model: "gemini-3.1-pro-preview",
          riskLevel: adherence.riskLevel,
        },
      }),
    );

    return c.json({
      data: {
        suggestion: adherence.suggestion,
        riskLevel: adherence.riskLevel,
        confidenceScore: adherence.confidenceScore,
        primaryFactors: adherence.primaryFactors,
        nextActions: adherence.nextActions,
      },
    });
  } catch (error) {
    c.executionCtx.waitUntil(
      logEvent(c.env, c.executionCtx, {
        level: "error",
        type: "ai_inference_error",
        message: "Treatment adherence prediction failed, using heuristic",
        metadata: {
          action: "predict_adherence",
          error: error instanceof Error ? error.message : String(error),
        },
      }),
    );
    const fallbackRisk = inferRiskLevel(`${patientId} ${context}`);
    return c.json({
      data: {
        suggestion: `Risco de aderência: ${fallbackRisk}. Fatores principais: frequência irregular, dor percebida e necessidade de reforço do plano domiciliar.`,
        riskLevel:
          fallbackRisk === "negative" ? "high" : fallbackRisk === "positive" ? "low" : "medium",
      },
    });
  }
});

app.post("/analysis", async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const metrics = (body.metrics as Record<string, unknown>) ?? {};
  const history = (body.history as Record<string, unknown>) ?? undefined;

  const prompt = `Métricas clínicas do paciente:
${JSON.stringify(metrics, null, 2)}
${history ? `\nHistórico anterior:\n${JSON.stringify(history, null, 2)}` : ""}

Gere uma análise clínica estruturada em português brasileiro com resumo executivo, tendência evolutiva, achados-chave, raciocínio clínico, fatores de risco e recomendações objetivas.`;

  const systemInstruction =
    "Você é um fisioterapeuta sênior elaborando análise clínica para um prontuário. Seja objetivo, embasado em evidências e evite frases genéricas.";

  const start = performance.now();
  try {
    const report = await unifiedStructured(c.env, {
      schema: ClinicalReportSchema,
      prompt,
      model: "gemini-3.1-pro-preview",
      thinkingLevel: "HIGH",
      systemInstruction,
      temperature: 0.3,
      maxOutputTokens: 3072,
    });
    const duration = performance.now() - start;

    c.executionCtx.waitUntil(
      logEvent(c.env, c.executionCtx, {
        level: "info",
        type: "ai_inference_latency",
        message: "Clinical analysis completed",
        metadata: {
          action: "analysis",
          durationMs: duration,
          model: "gemini-3.1-pro-preview",
          trend: report.trend,
        },
      }),
    );

    return c.json({
      data: {
        ...report,
        metrics,
        history: history ?? null,
        generatedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    c.executionCtx.waitUntil(
      logEvent(c.env, c.executionCtx, {
        level: "error",
        type: "ai_inference_error",
        message: "Clinical analysis failed, using heuristic",
        metadata: {
          action: "analysis",
          error: error instanceof Error ? error.message : String(error),
        },
      }),
    );
    return c.json({ data: buildClinicalReport(metrics, history) });
  }
});

app.post("/form-suggestions", async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const context = safeText(body.context);

  const prompt = `Com base no contexto clínico fornecido, sugira campos, testes ou escalas relevantes para complementar a avaliação do paciente.
  Contexto: ${context}`;

  const systemInstruction =
    "Você é um fisioterapeuta especialista em triagem e avaliação funcional. Retorne sugestões pertinentes ao quadro clínico apresentado.";

  try {
    const parsed = await unifiedStructured(c.env, {
      schema: FormSuggestionSchema,
      prompt,
      model: "gemini-3-flash-preview",
      thinkingLevel: "LOW",
      systemInstruction,
      temperature: 0.5,
    });
    return c.json({ data: { suggestions: parsed.suggestions } });
  } catch {
    return c.json({
      data: {
        suggestions: buildFormSuggestions(context).map((s) => ({
          label: s,
          reason: "Sugestão padrão baseada em palavras-chave.",
          category: "outro" as const,
        })),
      },
    });
  }
});

app.post("/suggest-reply", async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const patientName = safeText(body.patientName) || "Paciente";
  const context = safeText(body.context) || "Acompanhamento de rotina";

  const prompt = `Você é um assistente administrativo e clínico de uma clínica de fisioterapia premium.
  Sua tarefa é redigir uma mensagem de WhatsApp para o paciente: ${patientName}.
  Contexto atual: ${context}`;

  const systemInstruction =
    "Tom profissional, acolhedor e empático. Seja conciso. Use no máximo 2 emojis. Inclua um Call to Action.";

  try {
    const result = await unifiedThinking(c.env, {
      prompt,
      model: "gemini-3-flash-preview",
      thinkingLevel: "LOW",
      systemInstruction,
      temperature: 0.7,
    });
    return c.json({ data: { suggestion: result.text, thoughts: result.thoughts } });
  } catch (error: any) {
    console.error("[AI/SuggestReply] Error:", error);
    return c.json({ error: "Erro ao gerar sugestão de IA" }, 500);
  }
});

app.post("/executive-summary", async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  return c.json({ data: buildExecutiveSummary(body) });
});

/**
 * Gera uma sugestão de observação clínica a partir do contexto que o app
 * profissional já preencheu (texto parcial, procedimentos já anotados, EVA).
 *
 * Substitui o antigo `/soap-suggestions` semântico: o nome do path é mantido
 * por compatibilidade com clientes existentes (mobile pro), mas a resposta
 * vem no novo shape `{ observacao, painScale }` — sem campos S/O/A/P.
 */
app.post("/soap-suggestions", async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const context =
    body.context && typeof body.context === "object"
      ? (body.context as Record<string, unknown>)
      : {};

  const partial = safeText(context.observacao);
  const proceduresArr = Array.isArray(context.procedures) ? (context.procedures as any[]) : [];
  const proceduresLine = proceduresArr
    .map((p) => (typeof p === "string" ? p : p?.name))
    .filter(Boolean)
    .join(", ");
  const painLevel = typeof body.painLevel === "number" ? body.painLevel : undefined;

  const prompt = `Você recebe o esboço de uma evolução fisioterápica e precisa devolver UMA
observação clínica narrativa pronta para colar no prontuário (português
brasileiro). Integre relato, achados, análise e conduta em prosa concisa, sem
cabeçalhos S/O/A/P.

Esboço parcial do fisio: "${partial || "(vazio)"}"
${proceduresLine ? `Procedimentos realizados nesta sessão: ${proceduresLine}` : ""}
${painLevel != null ? `EVA registrada: ${painLevel}/10` : ""}`;

  const systemInstruction =
    "Retorne JSON com `observacao` (texto narrativo único) e `painScale` (EVA 0–10 ou null). " +
    "Use terminologia técnica fisioterápica em português brasileiro. Sem S/O/A/P.";

  try {
    const { data: evolution } = await smartStructured(c.env, {
      task: "soap",
      schema: EvolutionObservacaoSchema,
      prompt,
      systemInstruction,
      thinkingLevel: "MEDIUM",
      temperature: 0.4,
    });
    return c.json({
      observacao: evolution.observacao,
      painScale: evolution.painScale ?? painLevel ?? null,
    });
  } catch (error) {
    const fallback = buildEvolutionFromText(partial);
    return c.json({
      observacao: fallback.observacao,
      painScale: fallback.painScale ?? painLevel ?? null,
      fallback: true,
      error: error instanceof Error ? error.message : String(error),
    });
  }
});

/**
 * Endpoints nativos de IA (Workers AI)
 */
app.post("/native/summarize", async (c) => {
  const { text } = await c.req.json();
  if (!text) return c.json({ error: "Texto é obrigatório" }, 400);

  const summary = await summarizeClinicalNote(c.env, text);
  return c.json({ data: { summary } });
});

app.post("/native/translate", async (c) => {
  const { text, target } = await c.req.json();
  // Tradução m2m100 é determinística (mesmo texto → mesma saída), então cacheia
  // por 7 dias no AI Gateway em vez do default de 1h — corta custo/latência de
  // traduções repetidas (ex.: PT→EN de queries recorrentes p/ PubMed).
  const response = await runAi(
    c.env,
    "@cf/meta/m2m100-1.2b",
    {
      text,
      target_lang: target || "english",
    },
    { cache: true, cacheTtl: 604800 },
  );
  return c.json({ data: { translated: (response as any).translated_text } });
});

/**
 * Busca Vetorial (RAG) - Conhecimento Clínico
 */
app.post("/vector-search", async (c) => {
  const { query, filter } = await c.req.json();

  if (!query) return c.json({ error: "Query is required" }, 400);

  try {
    // Tenta usar o AI Search (RAG gerenciado)
    if (c.env.AI_SEARCH) {
      const searchRes = await searchAiSearch(c.env, {
        organizationId: c.get("user").organizationId,
        messages: [
          { role: "system", content: "You are a physiotherapy knowledge assistant." },
          { role: "user", content: query },
        ],
        maxNumResults: 5,
        ...(filter ? { filters: filter } : {}),
      });

      const matches = searchRes.sources.map((s) => ({
        id: s.id,
        score: s.score ?? 1,
        metadata: {
          ...s.metadata,
          text: s.content,
          title: s.filename,
        },
      }));

      return c.json({ data: matches });
    }

    return c.json({ data: [], message: "AI Search index not initialized" });
  } catch (error: any) {
    return c.json({ error: "Vector search failed", details: error.message }, 500);
  }
});

/**
 * Ingestão de Conhecimento (Wiki -> AI Search)
 */
app.post("/ingest", async (c) => {
  const { text, metadata } = await c.req.json();

  if (!text) return c.json({ error: "Text is required" }, 400);

  try {
    if (c.env.AI_SEARCH) {
      const filename = `wiki_${Date.now()}.md`;
      const uploadRes = await c.env.AI_SEARCH.items.upload(filename, text, {
        metadata: metadata || {},
      });
      return c.json({ success: true, id: uploadRes.id });
    }

    return c.json({ error: "AI Search index not initialized" }, 500);
  } catch (error: any) {
    return c.json({ error: "Ingestion failed", details: error.message }, 500);
  }
});

export { app as aiChatRoutes };
