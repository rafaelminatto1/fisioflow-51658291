import type { Env } from "../../types/env";
import type { AuthUser } from "../auth";
import { getRawSql } from "../db";

const AGENDA_TODAY_REGEX = /(quantas? consultas|quantos atendimentos|agenda (de )?hoje|atendimentos? (de )?hoje|consultas (agendadas )?(de )?hoje|resumo (do dia|das consultas))/i;
const PATIENT_SEARCH_REGEX = /(buscar paciente|prontu[áa]rio (de )?@?)([\w\s]+)/i;

export async function tryDirectIntentBypass(
  env: Env,
  user: AuthUser,
  rawQuery: string,
): Promise<{ answer: string; toolCalls: [] } | null> {
  const query = rawQuery.trim();
  if (!query || !user?.organizationId) return null;

  // 1. Direct Agenda Query (Sub-150ms Hyperdrive SQL)
  if (AGENDA_TODAY_REGEX.test(query)) {
    try {
      const sql = getRawSql(env, "read");
      const res = await sql(
        `SELECT a.id,
                substr(a.start_time::text, 1, 5) AS start_time,
                substr(a.end_time::text, 1, 5) AS end_time,
                a.status,
                a.notes,
                p.full_name AS patient_name
           FROM appointments a
           LEFT JOIN patients p ON p.id = a.patient_id
          WHERE a.organization_id = $1
            AND a.deleted_at IS NULL
            AND a.date = (CURRENT_DATE AT TIME ZONE 'America/Sao_Paulo')
          ORDER BY a.start_time ASC NULLS LAST`,
        [user.organizationId],
      );

      const rows: Array<{
        id: string;
        start_time: string | null;
        end_time: string | null;
        status: string;
        notes: string | null;
        patient_name: string | null;
      }> = res.rows ?? [];

      const todayStr = new Date().toLocaleDateString("pt-BR", {
        timeZone: "America/Sao_Paulo",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });

      if (rows.length === 0) {
        return {
          answer: `📅 **Agenda de Hoje (${todayStr})**\n\nNão há consultas ou atendimentos agendados para hoje na sua clínica.`,
          toolCalls: [],
        };
      }

      const listStr = rows
        .map((r, i) => {
          const time = r.start_time ? `🕒 ${r.start_time}` : "🕒 --:--";
          const patient = r.patient_name ? `**${r.patient_name}**` : "Paciente sem nome";
          const status = r.status ? `(${r.status})` : "";
          const note = r.notes ? ` — *${r.notes}*` : "";
          return `${i + 1}. ${time} — ${patient} ${status}${note}`;
        })
        .join("\n");

      return {
        answer: `📅 **Agenda de Hoje (${todayStr})**\n\nVocê possui **${rows.length} atendimento(s)** agendado(s) para hoje:\n\n${listStr}`,
        toolCalls: [],
      };
    } catch (e) {
      console.error("[intentClassifier] Direct agenda SQL query failed:", e);
      return null;
    }
  }

  // 2. Direct Patient Search Query (Sub-150ms Hyperdrive SQL)
  const patientMatch = query.match(PATIENT_SEARCH_REGEX);
  if (patientMatch) {
    const searchTerm = patientMatch[3]?.trim();
    if (searchTerm && searchTerm.length >= 2) {
      try {
        const sql = getRawSql(env, "read");
        const res = await sql(
          `SELECT id, full_name, phone, main_condition, status
             FROM patients
            WHERE organization_id = $1
              AND (full_name ILIKE $2 OR phone ILIKE $2)
            LIMIT 5`,
          [user.organizationId, `%${searchTerm}%`],
        );

        const patients: Array<{
          id: string;
          full_name: string;
          phone: string | null;
          main_condition: string | null;
          status: string | null;
        }> = res.rows ?? [];

        if (patients.length === 0) {
          return {
            answer: `👤 **Busca de Paciente**\n\nNenhum paciente cadastrado encontrado com o termo **"${searchTerm}"**.`,
            toolCalls: [],
          };
        }

        const listStr = patients
          .map((p, i) => {
            const phone = p.phone ? ` • 📞 ${p.phone}` : "";
            const cond = p.main_condition ? ` • 🦴 ${p.main_condition}` : "";
            const status = p.status ? ` [${p.status}]` : "";
            return `${i + 1}. **${p.full_name}**${phone}${cond}${status}`;
          })
          .join("\n");

        return {
          answer: `👤 **Resultado da Busca por "${searchTerm}"**:\n\n${listStr}\n\n*Para ver o histórico detalhado do paciente, mencione o nome do paciente no chat.*`,
          toolCalls: [],
        };
      } catch (e) {
        console.error("[intentClassifier] Direct patient search SQL failed:", e);
        return null;
      }
    }
  }

  return null;
}
