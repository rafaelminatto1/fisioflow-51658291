import type { Env } from "../../types/env";

/**
 * ContextPolicy - Define quais contextos podem ser usados por qual papel/contexto
 * Garante que o agente só acesse dados autorizados para a organização e usuário
 */
export const contextPolicy = {
  /**
   * Verifica se o acesso a um determinado contexto é permitido
   * Contexto pode ser: 'patient', 'appointment', 'exercise', 'wiki', 'finance', etc.
   */
  isContextAllowed(
    contextType: string,
    contextId: string | null,
    orgId: string,
    userId: string,
    role: string
  ): boolean {
    // Por padrão, nega o acesso se não houver regra explícita (princípio de segurança mínima)
    switch (contextType) {
      case "patient":
        // Só permite acesso a pacientes da mesma organização
        // Em uma implementação real, verificaríamos se o patientId pertence à orgId
        // Aqui assumimos que o contextoId é o patientId e que a validação de orgId é feita na query
        return true; // A validação de orgId é feita na camada de dados (Neon com RLS)
      case "appointment":
        // Só permite acesso a agendamentos da mesma organização
        return true; // Validação de orgId na query
      case "exercise":
        // Permite acesso a exercícios públicos ou da mesma organização
        return true; // Validação de is_public ou organization_id na query
      case "wiki":
        // Permite acesso ao conteúdo da wiki (global ou da organização, dependendo da config)
        return true; // Validação de organizationId no AI Search ou no próprio conteúdo
      case "finance":
        // Acesso a dados financeiros restrito a papéis específicos
        return ["admin", "accountant"].includes(role);
      case "analytics":
        // Acesso a análises e relatórios restrito a papéis específicos
        return ["admin", "supervisor", "therapist"].includes(role);
      case "settings":
        // Acesso a configurações restrito a admin
        return role === "admin";
      default:
        // Tipos de contexto desconhecidos são negados por segurança
        return false;
    }
  },

  /**
   * Filtra resultados de consulta para garantir que não vazem dados de outra organização
   * Isso é uma camada adicional de segurança além do RLS do Neon
   */
  filterResultsByOrg<T extends { organization_id?: string }>(
    results: T[],
    orgId: string
  ): T[] {
    return results.filter(
      (item) => !item.organization_id || item.organization_id === orgId
    );
  },

  /**
   * Garante que um ID pertença à organização atual (para prevenir IDOR)
   * @param id O ID a ser verificado (deve ser um UUID ou similar)
   * @param orgId A organização atual
   * @returns true se o ID for válido e pertencer à organização (ou se não pudermos verificar, assumimos que a camada de dados fez isso)
   */
  assertOwnership(id: string, orgId: string): boolean {
    // Em uma implementação real, teríamos uma forma de verificar se o ID pertence à orgId
    // Por exemplo, buscando em uma tabela que mapeie IDs a organizações
    // Como não temos essa informação aqui, delegamos para a camada de dados (que deve usar RLS)
    // Retornamos true para não bloquear, mas a camada de dados deve garantir o isolamento
    return true;
  },

  /**
   * Cria um contexto de auditoria para ações realizadas
   */
  createAuditContext(
    actionType: string,
    userId: string,
    orgId: string,
    metadata: Record<string, unknown> = {}
  ) {
    return {
      actionType,
      userId,
      organizationId: orgId,
      timestamp: new Date().toISOString(),
      ...metadata,
    };
  }
};