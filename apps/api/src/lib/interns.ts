import { sql } from "drizzle-orm";

const LOOKUP = `
  SELECT id
  FROM profiles
  WHERE id = $1::uuid
    AND organization_id = $2::uuid
    AND (is_active IS NULL OR is_active = true)
    AND (role = 'estagiario' OR ('estagiario' = ANY(roles) AND roles IS NOT NULL))
  LIMIT 1
`;

/**
 * Resolve o `intern_id` recebido do cliente.
 *
 * Sem isso qualquer UUID no payload virava "estagiário do atendimento" —
 * inclusive o id de um perfil de outra organização, o que vazaria o nome dessa
 * pessoa em toda tela que resolve o estagiário. A checagem confirma, na mesma
 * query, que o perfil existe, é da org do usuário, está ativo e tem o papel
 * `estagiario` (na coluna `role` ou no array `roles`).
 *
 * Aceita tanto um cliente Drizzle (`.execute`) quanto um `Pool` do `pg`
 * (`.query`) — as rotas de agenda/evolução usam os dois.
 *
 * Retorna `null` quando o cliente mandou vazio/null (limpar a designação) e
 * `{ error }` quando mandou algo que não é um estagiário válido.
 */
export async function resolveInternId(
  db: any,
  organizationId: string,
  raw: unknown,
): Promise<{ value: string | null } | { error: string }> {
  if (raw === null || raw === undefined || String(raw).trim() === "") {
    return { value: null };
  }

  const candidate = String(raw).trim();

  try {
    const rows =
      typeof db?.execute === "function"
        ? (
            await db.execute(sql`
              SELECT id
              FROM profiles
              WHERE id = ${candidate}::uuid
                AND organization_id = ${organizationId}::uuid
                AND (is_active IS NULL OR is_active = true)
                AND (role = 'estagiario' OR ('estagiario' = ANY(roles) AND roles IS NOT NULL))
              LIMIT 1
            `)
          ).rows
        : (await db.query(LOOKUP, [candidate, organizationId])).rows;

    if (rows?.[0]?.id) return { value: String(rows[0].id) };
  } catch (error) {
    // UUID malformado cai aqui (22P02) — tratado como estagiário inválido.
    console.error("[resolveInternId] error:", error);
  }

  return { error: "intern_id não corresponde a um estagiário ativo desta clínica" };
}
