import { Agent, callable } from "agents";
import type { Env } from "../types/env";
import { callAI } from "../lib/ai/callAI";

type ClinicState = {
  orgId: string;
  lastBriefingAt: string | null;
  lastSummaryAt: string | null;
  pendingAlerts: string[];
};

/**
 * ClinicAgent — Agente autônomo da clínica
 * Crons: briefing manhã 07h30, resumo dia 18h30, alerta pacientes sumidos segunda 09h
 * Skills: reagendamento automático via WhatsApp, resumo clínico diário
 */
export class ClinicAgent extends Agent<Env, ClinicState> {
  initialState: ClinicState = {
    orgId: "",
    pendingAlerts: [],
    lastBriefingAt: null,
    lastSummaryAt: null,
  };

  @callable()
  async setOrgId({ orgId }: { orgId: string }) {
    await this.setState({ ...this.state, orgId });
    return { ok: true };
  }

  @callable()
  async runMorningBriefing() {
    const orgId = this.state.orgId;

    // 1. Buscar dados de risco (Digital Twin) e renovação (LTV)
    let aiContext = "";
    try {
      const { neon } = await import("@neondatabase/serverless");
      const url = this.env.NEON_URL || this.env.HYPERDRIVE?.connectionString;
      if (url) {
        const sql = neon(url);
        const [risks, renewals, tasksToday, tasksOverdue, tasksAwaitingAck] = await Promise.all([
          sql`SELECT p.full_name, ls.ai_risk_level FROM patient_longitudinal_summary ls JOIN patients p ON p.id = ls.patient_id WHERE ls.organization_id = ${orgId} AND ls.ai_risk_level = 'high' LIMIT 3`,
          sql`SELECT p.full_name, pk.remaining_sessions FROM patient_packages pk JOIN patients p ON p.id = pk.patient_id WHERE pk.organization_id = ${orgId} AND pk.status = 'active' AND pk.remaining_sessions <= 2 LIMIT 3`,
          sql`SELECT titulo, prioridade FROM tarefas WHERE organization_id = ${orgId} AND status NOT IN ('CONCLUIDO','ARQUIVADO') AND data_vencimento::date = CURRENT_DATE ORDER BY prioridade = 'URGENTE' DESC LIMIT 5`,
          sql`SELECT titulo FROM tarefas WHERE organization_id = ${orgId} AND status NOT IN ('CONCLUIDO','ARQUIVADO') AND data_vencimento::date < CURRENT_DATE ORDER BY data_vencimento ASC LIMIT 5`,
          sql`SELECT titulo FROM tarefas WHERE organization_id = ${orgId} AND status NOT IN ('CONCLUIDO','ARQUIVADO') AND requires_acknowledgment = true AND (acknowledgments IS NULL OR jsonb_array_length(acknowledgments) = 0) LIMIT 5`,
        ]);

        aiContext = `
          PACIENTES EM RISCO (Digital Twin): ${risks.map((r) => r.full_name).join(", ")}
          RENOVAÇÕES PENDENTES (LTV): ${renewals.map((r) => `${r.full_name} (${r.remaining_sessions} sessões)`).join(", ")}
          TAREFAS QUE VENCEM HOJE: ${tasksToday.map((t) => `${t.titulo}${t.prioridade === "URGENTE" ? " (URGENTE)" : ""}`).join("; ") || "nenhuma"}
          TAREFAS ATRASADAS: ${tasksOverdue.map((t) => t.titulo).join("; ") || "nenhuma"}
          TAREFAS AGUARDANDO CIENTE DA EQUIPE: ${tasksAwaitingAck.map((t) => t.titulo).join("; ") || "nenhuma"}
        `;
      }
    } catch (e) {
      console.warn("[ClinicAgent] Context fetch failed:", e);
    }

    const prompt = `
      Você é o Gerente de Operações da clínica de fisioterapia. 
      Gere um briefing matinal conciso para a equipe.
      
      CONTEXTO IA:
      ${aiContext}

      Inclua: prioridades de reativação de pacientes em risco, lembrete de renovação de pacotes,
      tarefas do dia (destaque as URGENTES/atrasadas/aguardando ciente) e motivação para o dia.
      Máximo 180 palavras. Responda em português.
    `;

    const result = await callAI(this.env, {
      task: "clinic-briefing",
      prompt,
      organizationId: orgId,
    });

    await this.setState({ ...this.state, lastBriefingAt: new Date().toISOString() });

    return { briefing: result.content, generatedAt: new Date().toISOString() };
  }

  @callable()
  async chat({ message }: { message: string }) {
    const text = String(message ?? "").trim();
    if (text.length < 2) return { reply: "Pode detalhar a pergunta?", sources: [] };

    // Contexto da wiki/protocolos via AI Search (retrieval-only)
    let context = "";
    let sources: Array<{ title: string; slug: string }> = [];
    try {
      if (this.env.AI_SEARCH) {
        const { searchAiSearch } = await import("../lib/cloudflareAiSearch");
        const result = await searchAiSearch(this.env, { organizationId: this.state.orgId, query: text, maxNumResults: 4 });
        context = result.sources
          .map((s) => s.content)
          .join("\n\n")
          .slice(0, 6000);
        sources = result.sources.map((s) => ({
          title: String(s.metadata?.title ?? s.filename),
          slug: String(s.metadata?.slug ?? ""),
        }));
      }
    } catch {
      // contexto é opcional
    }

    const result = await callAI(this.env, {
      task: "chat",
      prompt: `Você é o assistente operacional da clínica FisioFlow. Responda em português do Brasil, direto ao ponto.
${context ? `\nCONTEXTO DA BASE CLÍNICA:\n${context}\n` : ""}
PERGUNTA: ${text}`,
      organizationId: this.state.orgId,
    });

    return { reply: result.content, sources, generatedAt: new Date().toISOString() };
  }

  @callable()
  async runDailySummary() {
    const orgId = this.state.orgId;
    const prompt = `Gere um resumo do dia para a clínica de fisioterapia ${orgId || "atual"}. Inclua: consultas realizadas, evoluções registradas, pendências e próximos passos. Máximo 200 palavras. Responda em português.`;

    const result = await callAI(this.env, {
      task: "clinic-summary",
      prompt,
      organizationId: orgId,
    });

    await this.setState({ ...this.state, lastSummaryAt: new Date().toISOString() });

    return { summary: result.content, generatedAt: new Date().toISOString() };
  }

  @callable()
  async checkMissingPatients() {
    const orgId = this.state.orgId;

    // Query patients who missed appointments in the last 30 days via Neon
    let missingPatients: Array<{ name: string; last_appointment: string }> = [];
    try {
      const { neon } = await import("@neondatabase/serverless");
      const url = this.env.NEON_URL || this.env.HYPERDRIVE?.connectionString;
      if (url) {
        const sql = neon(url);
        const rows = await sql`
          SELECT p.full_name AS name, MAX(a.appointment_date::text) AS last_appointment
          FROM patients p
          LEFT JOIN appointments a ON a.patient_id = p.id
            AND a.org_id = ${orgId}
            AND a.status = 'realizada'
          WHERE p.org_id = ${orgId}
          GROUP BY p.id, p.full_name
          HAVING MAX(a.appointment_date) < NOW() - INTERVAL '30 days'
            OR MAX(a.appointment_date) IS NULL
          LIMIT 10
        `;
        missingPatients = rows as any;
      }
    } catch {
      // non-critical
    }

    const alerts = missingPatients.map(
      (p) => `${p.name} (última consulta: ${p.last_appointment || "nunca"})`,
    );

    await this.setState({ ...this.state, pendingAlerts: alerts });

    return { missingPatients: alerts, count: alerts.length };
  }

  @callable()
  async handleWhatsAppReschedule({
    patientName,
    requestedDate,
  }: {
    patientName: string;
    requestedDate: string;
  }) {
    const prompt = `Um paciente chamado "${patientName}" solicitou reagendamento via WhatsApp para "${requestedDate}". Gere uma resposta amigável confirmando que a equipe vai verificar a disponibilidade e entrar em contato em breve. Máximo 80 palavras. Em português, tom cordial.`;

    const result = await callAI(this.env, {
      task: "whatsapp-reschedule",
      prompt,
      organizationId: this.state.orgId,
    });

    return { response: result.content };
  }
}
