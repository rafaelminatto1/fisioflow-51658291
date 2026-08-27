import { sql } from "drizzle-orm";

const LOOKUP = `
  SELECT id
  FROM profiles
  WHERE id = $1::uuid
    AND organization_id = $2::uuid
    AND (is_active IS NULL OR is_active = true)
    AND (role = 'fisioterapeuta' OR ('fisioterapeuta' = ANY(roles) AND roles IS NOT NULL))
  LIMIT 1
`;

/**
 * Resolve o `therapist_id` recebido do cliente.
 *
 * O POST de agendamentos ignorava o campo e gravava sempre o perfil de quem
 * estava logado — a recepcionista escolhia a fisioterapeuta no modal, salvava,
 * e o atendimento nascia no nome dela. Só a edição respeitava a escolha.
 *
 * A mesma regra de `/profile/therapists`: perfil da org, ativo e com o papel
 * `fisioterapeuta` (na coluna `role` ou no array `roles`). Assim um UUID
 * qualquer no payload não vira responsável — nem o perfil de outra clínica.
 *
 * Aceita cliente Drizzle (`.execute`) ou `Pool` do `pg` (`.query`).
 *
 * Retorna `{ value: null }` quando o cliente mandou vazio (cai no fallback de
 * quem chamou) e `{ error }` quando mandou algo que não é fisioterapeuta ativo.
 */
export async function resolveTherapistId(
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
                AND (role = 'fisioterapeuta' OR ('fisioterapeuta' = ANY(roles) AND roles IS NOT NULL))
              LIMIT 1
            `)
          ).rows
        : (await db.query(LOOKUP, [candidate, organizationId])).rows;

    if (rows?.[0]?.id) return { value: String(rows[0].id) };
  } catch (error) {
    // UUID malformado cai aqui (22P02) — tratado como profissional inválido.
    console.error("[resolveTherapistId] error:", error);
  }

  return { error: "therapist_id não corresponde a um fisioterapeuta ativo desta clínica" };
}
