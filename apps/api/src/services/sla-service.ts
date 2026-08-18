/**
 * SLA de atendimento do WhatsApp: prazos de primeira resposta, resposta
 * seguinte e resolução por conversa.
 *
 * Este arquivo foi escrito contra um schema que nunca existiu (`org_id`,
 * `priority`, `started_at`, `breach_notified_*`, `active`, `resolution_minutes`,
 * `business_start_hour`...). Nenhuma query rodaria. Como nada o importava, o
 * defeito nunca apareceu. Agora ele corresponde às tabelas reais
 * `wa_sla_config` e `wa_sla_tracking`.
 *
 * Continua sem estar ligado a nenhuma rota ou cron — ver
 * specs/financeiro-agendamento/plan.md antes de acioná-lo.
 */
import { createPool } from "../lib/db";
import { broadcastToOrg } from "../lib/realtime";
import type { Env } from "../types/env";

type Pool = ReturnType<typeof createPool>;

/** Formato de `wa_sla_config.business_hours` (jsonb). */
interface BusinessHours {
  start?: number;
  end?: number;
  days?: number[];
}

const PADRAO_INICIO = 8;
const PADRAO_FIM = 18;
const PADRAO_DIAS = [1, 2, 3, 4, 5];

export async function startSlaTracking(
  pool: Pool,
  conversationId: string,
  organizationId: string,
  priority: string = "normal",
): Promise<void> {
  try {
    const configResult = await pool.query(
      `SELECT id, first_response_minutes, next_response_minutes, resolution_hours, business_hours
         FROM wa_sla_config
        WHERE organization_id = $1 AND priority = $2 AND is_active = true
        LIMIT 1`,
      [organizationId, priority],
    );

    if (configResult.rows.length === 0) return;

    const config = configResult.rows[0];
    const expediente: BusinessHours = config.business_hours ?? {};
    const inicio = expediente.start ?? PADRAO_INICIO;
    const fim = expediente.end ?? PADRAO_FIM;
    const dias = expediente.days ?? PADRAO_DIAS;

    // A tabela guarda o prazo de resolução em HORAS, não em minutos.
    const primeiraResposta = config.first_response_minutes ?? 60;
    const proximaResposta = config.next_response_minutes ?? 30;
    const resolucao = (config.resolution_hours ?? 24) * 60;

    const agora = new Date();
    const alvo = (minutos: number) => calculateBusinessTarget(agora, minutos, inicio, fim, dias);

    await pool.query(
      `INSERT INTO wa_sla_tracking (
         conversation_id, organization_id, sla_config_id,
         first_response_target_at, next_response_target_at, resolution_target_at
       ) VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (conversation_id) DO UPDATE SET
         organization_id = $2,
         sla_config_id = $3,
         first_response_target_at = $4,
         next_response_target_at = $5,
         resolution_target_at = $6,
         first_response_at = NULL,
         next_response_at = NULL,
         resolved_at = NULL,
         first_response_breached = false,
         next_response_breached = false,
         resolution_breached = false`,
      [
        conversationId,
        organizationId,
        config.id,
        alvo(primeiraResposta),
        alvo(proximaResposta),
        alvo(resolucao),
      ],
    );
  } catch (error) {
    console.error("[sla-service] startSlaTracking error:", error);
  }
}

/**
 * Marca e anuncia os SLAs estourados. As colunas `*_breached` fazem as vezes do
 * "já notifiquei": só entram na varredura os registros ainda não marcados,
 * então rodar de novo não duplica aviso.
 */
export async function checkSlaBreaches(pool: Pool, env: Env): Promise<number> {
  const tipos = [
    {
      slaType: "first_response" as const,
      coluna: "first_response_breached",
      alvo: "first_response_target_at",
      condicao: "st.first_response_at IS NULL",
    },
    {
      slaType: "next_response" as const,
      coluna: "next_response_breached",
      alvo: "next_response_target_at",
      condicao: "st.first_response_at IS NOT NULL AND st.next_response_at IS NULL",
    },
    {
      slaType: "resolution" as const,
      coluna: "resolution_breached",
      alvo: "resolution_target_at",
      condicao: "st.resolved_at IS NULL",
    },
  ];

  let total = 0;

  for (const tipo of tipos) {
    try {
      const estourados = await pool.query(
        `SELECT st.conversation_id, st.organization_id, st.${tipo.alvo} AS target_at
           FROM wa_sla_tracking st
          WHERE ${tipo.condicao}
            AND st.${tipo.alvo} < now()
            AND COALESCE(st.${tipo.coluna}, false) = false
          ORDER BY st.${tipo.alvo} ASC`,
      );

      for (const linha of estourados.rows) {
        await pool.query(
          `UPDATE wa_sla_tracking SET ${tipo.coluna} = true WHERE conversation_id = $1`,
          [linha.conversation_id],
        );
        await broadcastToOrg(env, linha.organization_id, {
          type: "whatsapp_sla_breach",
          slaType: tipo.slaType,
          conversationId: linha.conversation_id,
          targetAt: linha.target_at,
          timestamp: new Date().toISOString(),
        });
        total++;
      }
    } catch (error) {
      console.error(`[sla-service] checkSlaBreaches (${tipo.slaType}) error:`, error);
    }
  }

  return total;
}

export async function markFirstResponse(pool: Pool, conversationId: string): Promise<void> {
  try {
    await pool.query(
      `UPDATE wa_sla_tracking SET first_response_at = now() WHERE conversation_id = $1`,
      [conversationId],
    );
  } catch (error) {
    console.error("[sla-service] markFirstResponse error:", error);
  }
}

export async function markNextResponse(pool: Pool, conversationId: string): Promise<void> {
  try {
    await pool.query(
      `UPDATE wa_sla_tracking SET next_response_at = now() WHERE conversation_id = $1`,
      [conversationId],
    );
  } catch (error) {
    console.error("[sla-service] markNextResponse error:", error);
  }
}

export async function markResolved(pool: Pool, conversationId: string): Promise<void> {
  try {
    await pool.query(`UPDATE wa_sla_tracking SET resolved_at = now() WHERE conversation_id = $1`, [
      conversationId,
    ]);
  } catch (error) {
    console.error("[sla-service] markResolved error:", error);
  }
}

/**
 * Soma `minutes` de expediente a partir de `start`, pulando dias não úteis e
 * horas fora do turno. Domingo é 7 (não 0), para casar com a convenção de
 * `business_hours.days`.
 *
 * Atenção: usa o fuso do runtime (UTC no Worker). Antes de ligar o SLA de
 * verdade, o horário comercial precisa ser resolvido no fuso da clínica.
 */
export function calculateBusinessTarget(
  start: Date,
  minutes: number,
  businessStart: number,
  businessEnd: number,
  businessDays: number[],
): Date {
  let remaining = minutes;
  const current = new Date(start);

  // Cada volta consome no máximo um dia de expediente; o teto evita laço
  // infinito se businessDays vier vazio ou o turno tiver duração zero.
  for (let voltas = 0; remaining > 0 && voltas < 3650; voltas++) {
    const dayOfWeek = current.getDay() === 0 ? 7 : current.getDay();
    if (!businessDays.includes(dayOfWeek)) {
      current.setDate(current.getDate() + 1);
      current.setHours(businessStart, 0, 0, 0);
      continue;
    }

    const hour = current.getHours();
    if (hour < businessStart) {
      current.setHours(businessStart, 0, 0, 0);
    } else if (hour >= businessEnd) {
      current.setDate(current.getDate() + 1);
      current.setHours(businessStart, 0, 0, 0);
      continue;
    }

    const endOfDay = new Date(current);
    endOfDay.setHours(businessEnd, 0, 0, 0);
    const availableMinutes = (endOfDay.getTime() - current.getTime()) / 60000;

    if (availableMinutes <= 0) {
      current.setDate(current.getDate() + 1);
      current.setHours(businessStart, 0, 0, 0);
      continue;
    }

    if (remaining <= availableMinutes) {
      return new Date(current.getTime() + remaining * 60000);
    }

    remaining -= availableMinutes;
    current.setDate(current.getDate() + 1);
    current.setHours(businessStart, 0, 0, 0);
  }

  return current;
}
