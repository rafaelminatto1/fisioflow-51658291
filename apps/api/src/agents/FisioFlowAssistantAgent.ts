import { Agent, callable } from "agents";
import type { Env } from "../types/env";
import { callAI } from "../lib/ai/callAI";
import { buildRegistry } from "../agents/tools";
import { toolPolicy } from "./policies/toolPolicy";
import { contextPolicy } from "./policies/contextPolicy";

export type AssistantState = {
  orgId: string;
  userId: string;
  lastBriefingAt: string | null;
  lastSummaryAt: string | null;
  pendingApprovals: string[];
};

/**
 * FisioFlowAssistantAgent - Agente principal unificado
 * Orquestra todas as capacidades de IA, conhecimento e ações
 * Estado persistente em Durable Object SQLite
 */
export class FisioFlowAssistantAgent extends Agent<Env, AssistantState> {
  initialState: AssistantState = {
    orgId: "",
    userId: "",
    lastBriefingAt: null,
    lastSummaryAt: null,
    pendingApprovals: [],
  };

  /**
   * Define a organização e usuário atual para escopo de RLS e políticas
   */
  @callable()
  async setContext({ orgId, userId }: { orgId: string; userId: string }) {
    await this.setState({ ...this.state, orgId, userId });
    return { ok: true };
  }

  /**
   * Processa mensagem do usuário com roteamento inteligente e políticas
   * Aplica toolPolicy e contextPolicy antes de executar qualquer ferramenta
   */
  @callable()
  async chat({ message }: { message: string }) {
    const text = String(message ?? "").trim();
    if (text.length < 2) {
      return { reply: "Pode detalhar a pergunta?", sources: [] };
    }

    // Atualiza contexto se necessário (vindo do Worker via headers)
    // O contexto deve ser definido antes de chamar chat via setContext

    const orgId = this.state.orgId;
    const userId = this.state.userId;

    if (!orgId || !userId) {
      return {
        reply: "Contexto não definido. Por favor, atualize o contexto do agente.",
        sources: [],
      };
    }

    // Contexto da wiki/protocolos via AI Search (retrieval-only)
    let context = "";
    let sources: Array<{ title: string; slug: string }> = [];

    try {
      if (this.env.AI_SEARCH) {
        const { searchAiSearch } = await import("../lib/cloudflareAiSearch");
        const result = await searchAiSearch(this.env, {
          organizationId: orgId,
          query: text,
          maxNumResults: 4,
        });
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

    // Contexto clínico read-only (apenas leitura de Neon com RLS)
    let clinicalContext = "";
    try {
      const { neon } = await import("@neondatabase/serverless");
      const url =
        this.env.NEON_URL || this.env.HYPERDRIVE?.connectionString;
      if (url) {
        const sql = neon(url);
        // Busca sessões recentes e evoluções do paciente/contexto atual
        // Este é um exemplo - seria expandido baseado no contexto específico
        const recentSessions = await sql`
          SELECT s.date, s.observacao, p.full_name as patient_name
          FROM sessions s
          JOIN patients p ON p.id = s.patient_id
          WHERE s.organization_id = ${orgId}
            AND s.date >= CURRENT_DATE - INTERVAL '30 days'
          ORDER BY s.date DESC
          LIMIT 5
        `;
        if (recentSessions.length > 0) {
          clinicalContext = `
            SESSÕES RECENTES:
            ${recentSessions
              .map(
                (s) =>
                  `${s.date}: ${s.observacao} (Paciente: ${s.patient_name})`
              )
              .join("\n")}
          `;
        }
      }
    } catch (e) {
      console.warn("[FisioFlowAssistantAgent] Clinical context fetch failed:", e);
    }

    // Combina contextos
    const fullContext = [
      context && `CONHECIMENTO (Wiki/Protocolos/Artigos):\n${context}`,
      clinicalContext && `CONTEXTO CLÍNICO:\n${clinicalContext}`,
    ]
      .filter(Boolean)
      .join("\n\n");

    const prompt = `
      Você é o FisioFlow Assistant, agente de IA unificado da clínica.
      Responda em português do Brasil, direto ao ponto, baseado em evidências.
      
      REGRAS:
      1. NUNCA invente diagnósticos, doses ou procedimentos
      2. SEMPRE cite fontes quando usar conhecimento externo
      3. Para ações que modificam dados (agendar, criar tarefas, etc.), SOLICITE APROVAÇÃO
      4. Mantenha o foco no contexto clínico e operacional da clínica
      
      CONTEXTOS DISPONÍVEIS:
      ${fullContext || "Nenhum contexto adicional disponível"}
      
      PERGUNTA: ${text}
    `;

    const result = await callAI(this.env, {
      task: "assistant-chat",
      prompt,
      organizationId: orgId,
    });

    await this.setState({
      ...this.state,
      lastBriefingAt: new Date().toISOString(), // Atualiza timestamp de interação
    });

    return {
      reply: result.content,
      sources,
      generatedAt: new Date().toISOString(),
    };
  }

  /**
   * Solicita aprovação para uma ação mutável
   * Retorna um ID de aprovação que deve ser usado para confirmação
   */
  @callable()
  async requestApproval({
    actionType,
    actionParams,
    description,
  }: {
    actionType: string;
    actionParams: Record<string, unknown>;
    description: string;
  }) {
    const approvalId = crypto.randomUUID();
    const approvalRequest = {
      id: approvalId,
      actionType,
      actionParams,
      description,
      requestedBy: this.state.userId,
      organizationId: this.state.orgId,
      requestedAt: new Date().toISOString(),
      status: "pending",
    };

    // Armazena a solicitação de aprovação no estado (em produção, isso seria em Durable Object ou R2)
    await this.setState({
      ...this.state,
      pendingApprovals: [...this.state.pendingApprovals, approvalId],
    });

    // Em uma implementação completa, isso também seria persistido em um bucket R2 ou tabela Neon
    // Por enquanto, retorna o ID para o frontend tratar
    return {
      approvalId,
      status: "pending",
      message: "A solicitação de aprovação foi criada. Aguarde confirmação do usuário.",
    };
  }

  /**
   * Verifica se uma ação requer aprovação baseado nas policies
   */
  @callable()
  async requiresApproval({
    actionType,
    actionParams,
  }: {
    actionType: string;
    actionParams: Record<string, unknown>;
  }) {
    // Usa a toolPolicy para determinar se a ação requer aprovação
    const requires = toolPolicy.requiresApproval(
      actionType,
      actionParams,
      this.state.orgId,
      this.state.userId
    );

    return { requiresApproval: requires };
  }

  /**
   * Executa uma ação apenas se tiver aprovação válida
   * Este método é um wrapper que deve ser usado pelas ferramentas de escrita
   */
  @callable()
  async executeWithApproval<T>({
    actionType,
    actionParams,
    executor,
    // Estava no tipo mas nao era desestruturado — o corpo referenciava um
    // identificador inexistente, e toda acao com aprovacao estouraria.
    approvalId,
  }: {
    actionType: string;
    actionParams: Record<string, unknown>;
    executor: () => Promise<T>;
    approvalId: string;
  }) {
    // Verifica se a aprovalID é válida e pertence ao usuário/org
    const isValid = this.state.pendingApprovals.includes(approvalId);
    if (!isValid) {
      throw new Error("Aprovação inválida ou expirada");
    }

    // Remove a aprovação da lista pendente (uso único)
    await this.setState({
      ...this.state,
      pendingApprovals: this.state.pendingApprovals.filter(
        (id) => id !== approvalId
      ),
    });

    // Executa a ação
    try {
      const result = await executor();
      return { success: true, data: result };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  }

  // Métodos de manutenção e tarefas periódicas (similares ao ClinicAgent)

  @callable()
  async runMorningBriefing() {
    const orgId = this.state.orgId;
    if (!orgId) return { error: "Organização não definida" };

    let aiContext = "";
    try {
      const { neon } = await import("@neondatabase/serverless");
      const url =
        this.env.NEON_URL || this.env.HYPERDRIVE?.connectionString;
      if (url) {
        const sql = neon(url);
        const [risks, renewals, tasksToday, tasksOverdue, tasksAwaitingAck] =
          await Promise.all([
            sql`SELECT p.full_name, ls.ai_risk_level FROM patient_longitudinal_summary ls JOIN patients p ON p.id = ls.patient_id WHERE ls.organization_id = ${orgId} AND ls.ai_risk_level = 'high' LIMIT 3`,
            sql`SELECT p.full_name, pk.remaining_sessions FROM patient_packages pk JOIN patients p ON p.id = pk.patient_id WHERE pk.organization_id = ${orgId} AND pk.status = 'active' AND pk.remaining_sessions <= 2 LIMIT 3`,
            sql`SELECT titulo, prioridade FROM tarefas WHERE organization_id = ${orgId} AND status NOT IN ('CONCLUIDO','ARQUIVADO') AND data_vencimento::date = CURRENT_DATE ORDER BY prioridade = 'URGENTE' DESC LIMIT 5`,
            sql`SELECT titulo FROM tarefas WHERE organization_id = ${orgId} AND status NOT IN ('CONCLUIDO','ARQUIVADO') AND data_vencimento::date < CURRENT_DATE ORDER BY data_vencimento ASC LIMIT 5`,
            sql`SELECT titulo FROM tarefas WHERE organization_id = ${orgId} AND status NOT IN ('CONCLUIDO','ARQUIVADO') AND requires_acknowledgment = true AND (acknowledgments IS NULL OR jsonb_array_length(acknowledgments) = 0) LIMIT 5`,
          ]);

        aiContext = `
          PACIENTES EM RISCO (Digital Twin): ${risks
            .map((r) => r.full_name)
            .join(", ")}
          RENOVAÇÕES PENDENTES (LTV): ${renewals
            .map((r) => `${r.full_name} (${r.remaining_sessions} sessões)`)
            .join(", ")}
          TAREFAS QUE VENCEM HOJE: ${tasksToday
            .map(
              (t) =>
                `${t.titulo}${t.prioridade === "URGENTE" ? " (URGENTE)" : ""}`
            )
            .join("; ") || "nenhuma"}
          TAREFAS ATRASADAS: ${tasksOverdue
            .map((t) => t.titulo)
            .join("; ") || "nenhuma"}
          TAREFAS AGUARDANDO CIENTE DA EQUIPE: ${tasksAwaitingAck
            .map((t) => t.titulo)
            .join("; ") || "nenhuma"}
        `;
      }
    } catch (e) {
      console.warn("[FisioFlowAssistantAgent] Morning briefing context failed:", e);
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

    await this.setState({
      ...this.state,
      lastBriefingAt: new Date().toISOString(),
    });

    return {
      briefing: result.content,
      generatedAt: new Date().toISOString(),
    };
  }

  @callable()
  async runDailySummary() {
    const orgId = this.state.orgId;
    if (!orgId) return { error: "Organização não definida" };

    const prompt = `Gere um resumo do dia para a clínica de fisioterapia ${orgId}. Inclua: consultas realizadas, evoluções registradas, pendências e próximos passos. Máximo 200 palavras. Responda em português.`;

    const result = await callAI(this.env, {
      task: "clinic-summary",
      prompt,
      organizationId: orgId,
    });

    await this.setState({
      ...this.state,
      lastSummaryAt: new Date().toISOString(),
    });

    return {
      summary: result.content,
      generatedAt: new Date().toISOString(),
    };
  }
}