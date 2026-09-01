import type { Env } from "../../types/env";

/**
 * ToolPolicy - Define quais ferramentas podem ser usadas por qual papel/contexto
 * Implementa o princípio do menor privilégio
 */
export const toolPolicy = {
  /**
   * Verifica se uma ferramenta requer aprovação humana explícita
   * Apenas ações que modificam dados devem requerer aprovação
   */
  requiresApproval(
    toolName: string,
    params: Record<string, unknown>,
    orgId: string,
    userId: string
  ): boolean {
    // Ferramentas que NUNCA requerem aprovação (apenas leitura)
    const readOnlyTools = new Set([
      "search_evidence",
      "search_clinical_knowledge",
      "search_exercises",
      "get_patient_history",
      "get_daily_appointments",
      "search_patients",
    ]);

    if (readOnlyTools.has(toolName)) {
      return false;
    }

    // Ferramentas que SEMPRE requerem aprovação (modificam dados)
    const writeTools = new Set([
      "schedule_session",
      // Adicionar outras ferramentas de escrita aqui à medida que forem implementadas
      // ex: "create_task", "generate_document", "update_evolution", etc.
    ]);

    if (writeTools.has(toolName)) {
      return true;
    }

    // Por padrão, ferramentas desconhecidas requerem aprovação (princípio de segurança)
    return true;
  },

  /**
   * Retorna a lista de ferramentas disponíveis para um usuário baseado em seu papel
   * Em uma implementação completa, isso viria de um sistema de RBAC mais robusto
   */
  getAvailableTools(
    role: string, // ex: "admin", "therapist", "assistant", "patient"
    orgId: string,
    userId: string
  ): string[] {
    // Todas as ferramentas disponíveis no sistema
    const allTools = [
      "search_evidence",
      "search_clinical_knowledge",
      "search_exercises",
      "get_patient_history",
      "get_daily_appointments",
      "search_patients",
      "schedule_session",
      // Ferramentas futuras
      // "create_task",
      // "generate_document",
      // "update_evolution",
      // "approve_action",
    ];

    // Filtra baseado no papel
    switch (role) {
      case "admin":
        // Admin tem acesso a todas as ferramentas
        return allTools;
      case "therapist":
        // Terapeuta tem acesso a maioria, exceto algumas administrativas
        return allTools.filter(
          (tool) => tool !== "some_admin_only_tool"
        );
      case "assistant":
        // Assistente tem acesso limitado
        return [
          "search_evidence",
          "search_clinical_knowledge",
          "search_exercises",
          "get_patient_history",
          "get_daily_appointments",
          "search_patients",
        ];
      case "patient":
        // Paciente só tem acesso a ferramentas de conhecimento e seu próprio histórico
        return [
          "search_evidence",
          "search_clinical_knowledge",
          "search_exercises",
          "get_patient_history", // Só seu próprio histórico (filtrado por orgId e userId nas policies)
        ];
      default:
        // Papel desconhecido - acesso mínimo por segurança
        return [
          "search_evidence",
          "search_clinical_knowledge",
        ];
    }
  },

  /**
   * Sanitiza parâmetros de ferramenta para prevenir injection
   */
  sanitizeParams(
    toolName: string,
    params: Record<string, unknown>
  ): Record<string, unknown> {
    const sanitized = { ...params };

    // Sanitização específica por tipo de parâmetro
    for (const key in sanitized) {
      const value = sanitized[key];

      if (typeof value === "string") {
        // Remove possíveis tentativas de injection
        sanitized[key] = value
          .replace(/[<>]/g, "") // Remove HTML tags básicas
          .replace(/['";]/g, "") // Remove caracteres de quote que poderiam quebrar queries
          .trim();
      }
    }

    return sanitized;
  },
};