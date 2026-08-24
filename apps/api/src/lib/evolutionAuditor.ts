import type { Env } from "../types/env";
import { createPoolForOrg, getRawSql, runWithOrg } from "./db";
import { WORKERS_AI_MODELS } from "./workersAi";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { sessions } from "@fisioflow/db";
import { sessionAiInsights } from "@fisioflow/db";

export async function auditEvolution(payload: { sessionId: string; organizationId: string }, env: Env) {
  const { sessionId, organizationId } = payload;
  
  // 1. Conecta ao banco de dados usando o pool da org
  const pool = await createPoolForOrg(env, organizationId);
  const sql = getRawSql(env, "read");
  
  // 2. Busca a sessão e seus dados
  const sessionResult = await pool.query(
    `SELECT observacao, procedures, pain_scale, status, date
     FROM sessions WHERE id = $1 AND organization_id = $2`,
    [sessionId, organizationId]
  );
  
  const session = sessionResult.rows[0];
  if (!session || !session.observacao) {
    return; // Nada para auditar
  }

  // Se a observação tiver menos que 15 caracteres, não tem sustância para auditar
  if (session.observacao.length < 15) return;

  // 3. Realiza a auditoria pela IA usando o modelo mais parrudo
  // Extrai apenas texto limpo da observacao (que está em HTML)
  const plainTextObservacao = session.observacao.replace(/<[^>]*>?/gm, '');

  const prompt = `
Você é um auditor clínico sênior especialista em fisioterapia e ortopedia.
Sua missão é analisar a evolução clínica abaixo e sugerir possíveis pontos de atenção (warnings) ou sugestões de protocolo.

Evolução:
"${plainTextObservacao}"
Dor (EVA): ${session.pain_scale ?? 'N/A'}
Procedimentos: ${JSON.stringify(session.procedures ?? [])}

Regras:
1. Retorne as informações estruturadas em JSON.
2. Cada insight deve ter:
- type: "warning", "suggestion" ou "praise"
- message: A mensagem do insight (seja direto, não seja engraçadinho)
- reference_title: (Opcional) Referência bibliográfica ou de protocolo

Não retorne markdown fora do JSON. Apenas o JSON válido.
Exemplo de formato:
{
  "insights": [
    { "type": "warning", "message": "Paciente relatando dor lombar persistente acima de 7, reavaliar Red Flags.", "reference_title": "Diretrizes de Lombalgia" }
  ]
}
`;

  try {
    const aiResponse = await env.AI.run(WORKERS_AI_MODELS.llama_3_3_70b, {
      prompt,
      messages: [{ role: "system", content: prompt }]
    });

    let jsonStr = "";
    if (typeof aiResponse === "object" && aiResponse !== null && "response" in aiResponse) {
      jsonStr = (aiResponse as { response: string }).response;
    } else if (typeof aiResponse === "string") {
      jsonStr = aiResponse;
    }
    
    // Limpar delimitadores de JSON do markdown
    jsonStr = jsonStr.replace(/^```json/m, "").replace(/```$/m, "").trim();

    const parsed = JSON.parse(jsonStr) as { insights: Array<{ type: "warning" | "suggestion" | "praise", message: string, reference_title?: string }> };

    if (!parsed || !parsed.insights || parsed.insights.length === 0) {
      return;
    }

    // 4. Salva os insights no banco
    const insertValues = parsed.insights.map(insight => `(
      gen_random_uuid(), 
      '${organizationId}', 
      '${sessionId}', 
      '${insight.type}', 
      '${insight.message.replace(/'/g, "''")}', 
      ${insight.reference_title ? `'${insight.reference_title.replace(/'/g, "''")}'` : 'NULL'}
    )`).join(', ');

    if (insertValues) {
      const sqlWrite = getRawSql(env, "write");
      await sqlWrite(
        `INSERT INTO session_ai_insights (id, organization_id, session_id, type, message, reference_title) VALUES ${insertValues}`,
        []
      );
    }
  } catch (err) {
    console.error("[evolutionAuditor] Falha ao processar a auditoria:", err);
  }
}
