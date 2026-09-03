import type { MiddlewareHandler } from "hono";
import type { AuthVariables } from "../lib/auth";
import type { Env } from "../types/env";

export const FINANCIAL_ROLES = [
  "admin",
  "clinic_admin",
  "financial_manager",
  "finance_manager",
  "accountant",
  "proprietario",
  "gestor",
] as const;

export const CLINICAL_ROLES = [
  "admin",
  "clinic_admin",
  "clinical_lead",
  "physiotherapist",
  "fisioterapeuta",
  "intern",
  "estagiario",
] as const;

/**
 * Middleware de RBAC para verificar papéis autorizados.
 * Retorna 403 Forbidden se o usuário não possuir um papel permitido.
 */
export function requireRole(allowedRoles: string[]): MiddlewareHandler<{ Bindings: Env; Variables: AuthVariables }> {
  return async (c, next) => {
    const user = c.get("user");

    if (!user) {
      return c.json(
        {
          type: "https://fisioflow.com/errors/unauthorized",
          title: "Não autenticado",
          status: 401,
          detail: "Autenticação necessária para acessar este recurso.",
          traceId: c.get("requestId") || crypto.randomUUID(),
        },
        401,
      );
    }

    const userRole = (user.role || "").toLowerCase();
    const userRoles = Array.isArray(user.roles) ? user.roles.map((r) => r.toLowerCase()) : [];
    const allUserRoles = [userRole, ...userRoles];

    const isAllowed = allowedRoles.some((role) => allUserRoles.includes(role.toLowerCase()));

    if (!isAllowed) {
      return c.json(
        {
          type: "https://fisioflow.com/errors/forbidden",
          title: "Acesso Proibido",
          status: 403,
          detail: `O perfil '${user.role}' não possui permissão para acessar este recurso.`,
          traceId: c.get("requestId") || crypto.randomUUID(),
        },
        403,
      );
    }

    await next();
  };
}

/**
 * Middleware para bloquear fisioterapeutas, estagiários e pacientes de visualizarem
 * relatórios/painéis financeiros globais (DEC-020).
 */
export const requireFinancialAccess = requireRole([...FINANCIAL_ROLES]);

/**
 * Middleware para garantir que apenas perfis clínicos (admin, fisioterapeuta, estagiário)
 * acessem prontuários e evoluções confidenciais.
 */
export const requireClinicalAccess = requireRole([...CLINICAL_ROLES]);
