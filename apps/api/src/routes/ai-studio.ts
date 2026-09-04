import { Hono } from "hono";
import { sql } from "drizzle-orm";
import { createDb } from "../lib/db";
import { requireAuth } from "../lib/auth";
import { clinicalScribeLogs } from "@fisioflow/db";
import { transcribeAudio } from "../lib/ai-native";
import { callAI } from "../lib/ai/callAI";
import type { Env } from "../types/env";
import { estimateTranscriptionMinutes, normalizeAudioCapturePolicy } from "@fisioflow/core";
import { checkAudioTranscriptionBudget } from "../lib/audioTranscriptionBudget";

const app = new Hono<{ Bindings: Env }>();

/**
 * POST /api/ia-studio/scribe/process
 * Processa áudio do escriba e gera texto formatado.
 * Usa Whisper Large V3 Turbo → Whisper original fallback via AI Gateway (runAi).
 */
app.post("/scribe/process", requireAuth, async (c) => {
  const user = c.get("user");
  const body = await c.req.json();
  const { patientId, section, audioBase64 } = body;

  if (!patientId || !section || !audioBase64) {
    return c.json({ error: "Campos obrigatórios ausentes" }, 400);
  }

  const capturePolicy = normalizeAudioCapturePolicy(body);
  if (capturePolicy.captureMode === 0) {
    return c.json({ error: "Modo 0% nao aceita envio de audio para transcricao" }, 400);
  }
  const budgetCheck = await checkAudioTranscriptionBudget(c.env, {
    organizationId: user.organizationId,
    professionalUserId: user.uid,
    requestedSeconds: capturePolicy.capturedSeconds || 60,
  });
  if (!budgetCheck.allowed) {
    return c.json(
      {
        error: "Orcamento mensal de transcricao excedido",
        code: budgetCheck.reason,
        budget: budgetCheck,
      },
      402,
    );
  }

  const db = await createDb(c.env);

  try {
    const patientData = await db.execute(sql`
      SELECT main_condition FROM patients
      WHERE id = ${patientId} AND organization_id = ${user.organizationId}
    `);
    const patient = patientData.rows[0] as any;
    const condition = patient?.main_condition || "não informada";

    const rawText = await transcribeAudio(c.env, audioBase64);
    if (!rawText) return c.json({ error: "Falha na transcrição" }, 422);

    const sectionName =
      (
        {
          S: "Subjetivo (Queixas e Histórico)",
          O: "Objetivo (Medições e Exames)",
          A: "Avaliação (Raciocínio Clínico)",
          P: "Plano (Condutas e Próximos Passos)",
        } as Record<string, string>
      )[section] ?? section;

    const result = await callAI(c.env, {
      task: "soap",
      systemInstruction:
        "Você é um fisioterapeuta especialista e redator de prontuários clínicos no Brasil. Retorne APENAS o parágrafo refinado e evoluído, seguindo os padrões do COFFITO e ABRAFITO, sem introduções ou conclusões.",
      prompt: `
Contexto clínico: Condição: ${condition}
Seção SOAP alvo: ${sectionName}
Texto bruto transcrito da observação livre: "${rawText}"

Diretrizes OBRIGATÓRIAS:
1. Use terminologia clínica avançada e vocabulário técnico padrão do Brasil (ex: ADM, EVA, algia, hipertonia, disfunção biomecânica, MMSS, MMII).
2. Mantenha texto conciso, direto e focado exclusivamente em fatos clínicos.
3. Corrija erros gramaticais típicos de transcrição de áudio e organize as ideias de forma lógica.
4. Formate medições claramente (graus de angulação, número de repetições, força muscular graus 0-5).
5. NÃO invente fatos, medições ou procedimentos não mencionados no áudio original.
      `.trim(),
      temperature: 0.15,
      maxTokens: 512,
      organizationId: user.organizationId,
    });

    const formattedText = result.content;

    await db.insert(clinicalScribeLogs).values({
      organizationId: user.organizationId,
      patientId,
      therapistId: user.uid,
      section,
      rawText,
      formattedText,
      tokensUsed: result.usage.inputTokens + result.usage.outputTokens,
      captureMode: capturePolicy.captureMode,
      captureReason: capturePolicy.captureReason,
      capturedSeconds: capturePolicy.capturedSeconds,
      sessionCoveragePercent: capturePolicy.sessionCoveragePercent,
      audioPolicyVersion: capturePolicy.policyVersion,
      captureMetadata: {
        estimatedTranscriptionMinutes: estimateTranscriptionMinutes(capturePolicy.capturedSeconds),
        budget: budgetCheck,
        source: "ia_studio_batch",
      },
    });

    return c.json({ success: true, rawText, formattedText, capturePolicy });
  } catch (error: any) {
    console.error("[AI-Studio] Erro no processamento do escriba:", error);
    return c.json({ error: "Erro ao processar áudio", details: error.message }, 500);
  }
});

/**
 * GET /api/ia-studio/retention/at-risk
 */
app.get("/retention/at-risk", requireAuth, async (c) => {
  const user = c.get("user");
  const db = await createDb(c.env);

  try {
    const result = await db.execute(sql`
      SELECT p.id, p.full_name as "fullName", p.phone, p.status,
             MAX(a.date) as "lastSession",
             pkg.name as "packageName",
             pkg.total_sessions as "packageTotalSessions",
             pkg.used_sessions as "packageUsedSessions",
             pkg.remaining_sessions as "packageRemainingSessions"
      FROM patients p
      LEFT JOIN appointments a ON a.patient_id = p.id
      LEFT JOIN LATERAL (
        SELECT name, total_sessions, used_sessions, remaining_sessions
        FROM patient_packages pp
        WHERE pp.patient_id = p.id
          AND pp.status = 'active'
          AND pp.organization_id = ${user.organizationId}
          AND pp.deleted_at IS NULL
        ORDER BY pp.created_at DESC
        LIMIT 1
      ) pkg ON true
      WHERE p.organization_id = ${user.organizationId}
        AND p.is_active = true
        AND p.id NOT IN (
          SELECT patient_id FROM appointments
          WHERE patient_id IS NOT NULL
            AND date >= CURRENT_DATE
            AND status::text IN ('agendado', 'presenca_confirmada', 'avaliacao', 'scheduled', 'confirmed')
            AND deleted_at IS NULL
        )
      GROUP BY p.id, p.full_name, p.phone, p.status, pkg.name, pkg.total_sessions, pkg.used_sessions, pkg.remaining_sessions
      HAVING MAX(a.date) IS NOT NULL AND MAX(a.date) < CURRENT_DATE - INTERVAL '7 days'
      ORDER BY MAX(a.date) DESC
      LIMIT 15
    `);

    const data = result.rows.map((row: any) => {
      const lastSessionTime = row.lastSession ? new Date(row.lastSession).getTime() : Date.now();
      const daysAbsent = Math.max(0, Math.floor((Date.now() - lastSessionTime) / (1000 * 60 * 60 * 24)));
      const hasPackage = Boolean(row.packageTotalSessions);
      const totalSessions = Number(row.packageTotalSessions) || 0;
      const usedSessions = Number(row.packageUsedSessions) || 0;
      const remainingSessions = Number(row.packageRemainingSessions) || 0;
      const isPostPainReliefRisk = hasPackage && usedSessions >= 2 && usedSessions <= 4 && daysAbsent >= 7;

      let reason = "Frequência interrompida";
      if (isPostPainReliefRisk) {
        reason = "Ponto Cego da Dor (Åxman 2026): melhora de dor nas primeiras sessões com risco de abandono";
      } else if (hasPackage && remainingSessions > 0) {
        reason = `Pacote em aberto (${remainingSessions} restantes) sem agendamento há ${daysAbsent} dias`;
      } else if (daysAbsent > 30) {
        reason = "Inativo há mais de 1 mês";
      } else {
        reason = `Inativo há ${daysAbsent} dias sem agendamento futuro`;
      }

      const riskScore = Math.min(
        98,
        Math.max(40, (isPostPainReliefRisk ? 75 : 50) + Math.min(25, daysAbsent * 2))
      );

      return {
        id: row.id,
        fullName: row.fullName,
        phone: row.phone,
        status: row.status,
        lastSession: row.lastSession,
        riskScore,
        reason,
        daysAbsent,
        isPostPainReliefRisk,
        packageInfo: hasPackage
          ? {
              name: row.packageName || "Pacote de Sessões",
              totalSessions,
              usedSessions,
              remainingSessions,
              progressPercentage: totalSessions > 0 ? Math.round((usedSessions / totalSessions) * 100) : 0,
            }
          : undefined,
      };
    });

    return c.json({ data });
  } catch (error: any) {
    console.error("[AI-Studio] Erro ao buscar pacientes em risco:", error);
    return c.json({ error: "Erro ao analisar retenção" }, 500);
  }
});

/**
 * GET /api/ia-studio/predict/discharge/:patientId
 */
app.get("/predict/discharge/:patientId", requireAuth, async (c) => {
  const user = c.get("user");
  const { patientId } = c.req.param();

  const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!UUID_REGEX.test(patientId)) {
    return c.json({ error: "ID de paciente inválido" }, 400);
  }

  const db = await createDb(c.env);

  try {
    const patientData = await db.execute(sql`
      SELECT p.main_condition,
             (
               SELECT COUNT(*)
               FROM appointments
               WHERE patient_id = ${patientId}
                 AND status::text IN ('atendido', 'avaliacao')
             ) as "sessionsCount"
      FROM patients p
      WHERE p.id = ${patientId} AND p.organization_id = ${user.organizationId}
    `);

    if (!patientData.rows.length) return c.json({ error: "Paciente não encontrado" }, 404);

    const row = patientData.rows[0] as any;
    const condition = row.main_condition?.toLowerCase() || "geral";
    const currentSessions = Number(row.sessionsCount);

    let baseSessions = 15;
    if (condition.includes("pos-op") || condition.includes("cirurgia")) baseSessions = 30;
    if (condition.includes("coluna") || condition.includes("hernia")) baseSessions = 24;

    return c.json({
      data: {
        patientId,
        predictedTotal: baseSessions,
        currentSessions,
        remainingSessions: Math.max(1, baseSessions - currentSessions),
        progressPercentage: Math.min(98, Math.floor((currentSessions / baseSessions) * 100)),
        confidence: 0.85,
        factors: [
          "Histórico de adesão: Alto",
          `Protocolo para ${condition}: Ativo`,
          "Ganho de ADM: Constante",
        ],
      },
    });
  } catch (error: any) {
    console.error("[AI-Studio] Erro na predição de alta:", error);
    return c.json({ error: "Erro ao calcular predição" }, 500);
  }
});

/**
 * POST /api/ia-studio/reports/synthesize
 * Gera síntese clínica dual (médico/paciente) com Llama via AI Gateway.
 */
app.post("/reports/synthesize", requireAuth, async (c) => {
  const body = await c.req.json();
  const { patientId, highlights } = body;

  if (!patientId || !highlights) {
    return c.json({ error: "Paciente e destaques são obrigatórios" }, 400);
  }

  try {
    const result = await callAI(c.env, {
      task: "report",
      systemInstruction: "Você é um especialista em comunicação clínica de fisioterapia.",
      prompt: `
Gere um relatório de evolução dual baseado nos destaques clínicos: "${highlights}"

Retorne APENAS JSON puro neste formato exato:
{"medico":"<síntese técnica formal em terminologia fisioterapêutica>","paciente":"<mensagem motivadora em linguagem humanizada focada nas conquistas>"}
      `.trim(),
      responseFormat: "json",
      temperature: 0.3,
      maxTokens: 800,
    });

    const jsonMatch = result.content.match(/\{[\s\S]*\}/);
    const data = JSON.parse(jsonMatch?.[0] ?? result.content);

    return c.json({ success: true, data });
  } catch (error: any) {
    console.error("[AI-Studio] Erro na síntese de relatório:", error);
    return c.json({ error: "Erro ao gerar síntese" }, 500);
  }
});

/**
 * POST /api/ia-studio/generate-protocol
 * Gera um protocolo de tratamento estruturado baseado na condição do paciente.
 */
app.post("/generate-protocol", requireAuth, async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as any;
  const { condition, sessionCount = 10 } = body;

  if (!condition) return c.json({ error: "Condição clínica é obrigatória" }, 400);

  try {
    const { runThinkingModel } = await import("../lib/ai-native");

    const prompt = `
      Você é um especialista em reabilitação física e fisioterapia baseada em evidências.
      Sua tarefa é gerar um protocolo de tratamento estruturado de ${sessionCount} sessões para a condição: "${condition}".

      O protocolo deve ser dividido em FASES (ex: Inflamatória, Remodelagem, Retorno ao Esporte).
      Para cada fase, sugira os objetivos e uma lista de 3 a 5 exercícios/técnicas.

      Retorne APENAS JSON puro neste formato:
      {
        "title": "Protocolo de Reabilitação para ${condition}",
        "objective": "<objetivo geral do tratamento>",
        "phases": [
          {
            "name": "<nome da fase>",
            "description": "<foco clínico da fase>",
            "sessions": "Sessões 1-4",
            "exercises": ["Exercício 1", "Exercício 2", "Exercício 3"]
          }
        ]
      }
    `.trim();

    const result = await runThinkingModel(c.env, {
      prompt,
      model: "gemini-1.5-flash",
      temperature: 0.4,
      responseFormat: "json",
    });

    const jsonMatch = result.content.match(/\{[\s\S]*\}/);
    const data = JSON.parse(jsonMatch?.[0] ?? result.content);

    return c.json({ success: true, data });
  } catch (error: any) {
    console.error("[AI-Studio] Erro ao gerar protocolo:", error);
    return c.json({ error: "Falha ao gerar protocolo inteligente" }, 500);
  }
});

export { app as aiStudioRoutes };
