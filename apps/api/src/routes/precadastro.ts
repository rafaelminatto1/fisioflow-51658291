import { Hono } from "hono";
import { createPool, createPoolForOrg } from "../lib/db";
import { requireAuth, type AuthVariables } from "../lib/auth";
import type { Env } from "../types/env";
import {
  getActiveConsentTerms,
  isCaptureContext,
  validateSubmittedConsents,
  type CaptureContext,
} from "../lib/clinical/consentTerms";

const app = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

async function hasTable(pool: ReturnType<typeof createPool>, tableName: string): Promise<boolean> {
  const result = await pool.query(`SELECT to_regclass($1)::text AS table_name`, [
    `public.${tableName}`,
  ]);
  return Boolean(result.rows[0]?.table_name);
}

function normalizeFields(value: unknown, fallback: string[]): string[] {
  if (Array.isArray(value)) return value.map(String).filter(Boolean);
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed.map(String).filter(Boolean);
    } catch {
      return fallback;
    }
  }
  return fallback;
}

type NormalizedToken = {
  id: string;
  organization_id: string;
  name: string;
  description: string | null;
  token?: string;
  is_active: boolean;
  max_uses: number | null;
  current_uses: number;
  expires_at: string | null;
  required_fields: string[];
  optional_fields: string[];
  ui_style: Record<string, unknown>;
  created_at?: string;
  updated_at?: string;
};

function normalizeToken(row: Record<string, unknown>): NormalizedToken {
  return {
    id: String(row.id ?? ""),
    organization_id: String(row.organization_id ?? ""),
    name: String(row.name ?? row.nome ?? ""),
    description:
      (row.description ?? row.descricao) == null ? null : String(row.description ?? row.descricao),
    token: row.token == null ? undefined : String(row.token),
    is_active: (row.is_active ?? row.ativo) !== false,
    max_uses: (row.max_uses ?? row.max_usos) == null ? null : Number(row.max_uses ?? row.max_usos),
    current_uses: Number(row.current_uses ?? row.usos_atuais ?? 0),
    expires_at: row.expires_at == null ? null : String(row.expires_at),
    required_fields: normalizeFields(row.required_fields ?? row.campos_obrigatorios, [
      "name",
      "email",
    ]),
    optional_fields: normalizeFields(row.optional_fields ?? row.campos_opcionais, ["phone"]),
    ui_style: (typeof row.ui_style === "string" ? JSON.parse(row.ui_style) : row.ui_style) || {},
    created_at: row.created_at == null ? undefined : String(row.created_at),
    updated_at: row.updated_at == null ? undefined : String(row.updated_at),
  };
}

function normalizePrecadastro(row: Record<string, unknown>) {
  const additionalData =
    (row.additional_data ?? row.dados_adicionais) &&
    typeof (row.additional_data ?? row.dados_adicionais) === "string"
      ? JSON.parse(String(row.additional_data ?? row.dados_adicionais))
      : (row.additional_data ?? row.dados_adicionais);

  const typed = (
    additionalData && typeof additionalData === "object" ? additionalData : {}
  ) as Record<string, unknown>;

  return {
    ...row,
    additional_data: typed,
    cpf: typeof typed.cpf === "string" ? typed.cpf : undefined,
    health_insurance:
      typeof (typed.health_insurance ?? typed.convenio) === "string"
        ? (typed.health_insurance ?? typed.convenio)
        : undefined,
    main_complaint:
      typeof (typed.main_complaint ?? typed.queixa_principal) === "string"
        ? (typed.main_complaint ?? typed.queixa_principal)
        : undefined,
  };
}

/**
 * Resolve o token do link público.
 *
 * O `set_config` e o `SELECT` vão na MESMA transação porque a policy
 * `anon_token_lookup_pre_registration_tokens` (migration 0207) só libera a
 * linha cujo token está em `app.precadastro_token`. Escopo de transação
 * (terceiro argumento `true`) e não de sessão: com pool de conexões, um setting
 * de sessão vazaria para a requisição seguinte.
 */
async function buscarTokenPublico(
  pool: ReturnType<typeof createPool>,
  token: string,
): Promise<Record<string, unknown> | undefined> {
  const [, tokenRes] = await pool.transaction([
    { text: `SELECT set_config('app.precadastro_token', $1, true)`, values: [token] },
    {
      text: `
        SELECT id, organization_id, name, description, is_active, max_uses, current_uses,
               expires_at, required_fields, optional_fields, ui_style, created_at, updated_at
        FROM pre_registration_tokens
        WHERE token = $1 AND is_active = true
        LIMIT 1
      `,
      values: [token],
    },
  ]);
  return tokenRes?.rows?.[0] as Record<string, unknown> | undefined;
}

app.get("/public/:token", async (c) => {
  const pool = await createPool(c.env);
  const { token } = c.req.param();

  if (!(await hasTable(pool, "pre_registration_tokens"))) {
    return c.json({ error: "Pré-cadastro não disponível" }, 501);
  }

  const row = await buscarTokenPublico(pool, token);
  if (!row) return c.json({ error: "Link expirado ou inválido" }, 404);

  const normalized = normalizeToken(row);
  if (normalized.max_uses != null && normalized.current_uses >= normalized.max_uses) {
    return c.json({ error: "Este link atingiu o limite máximo de usos" }, 400);
  }

  if (normalized.expires_at && new Date(String(normalized.expires_at)) < new Date()) {
    return c.json({ error: "Este link expirou" }, 400);
  }

  // Os termos vão junto para o formulário renderizar exatamente o texto que
  // será congelado no registro — o que a pessoa lê e o que fica gravado têm de
  // ser a mesma coisa.
  return c.json({ data: { ...normalized, consent_terms: getActiveConsentTerms() } });
});

app.post("/public/:token/submissions", async (c) => {
  const pool = await createPool(c.env);
  const { token } = c.req.param();
  const body = (await c.req.json()) as Record<string, unknown>;

  if (
    !(await hasTable(pool, "pre_registration_tokens")) ||
    !(await hasTable(pool, "pre_registrations"))
  ) {
    return c.json({ error: "Pré-cadastro não disponível" }, 501);
  }

  const tokenRow = await buscarTokenPublico(pool, token);
  if (!tokenRow) return c.json({ error: "Link expirado ou inválido" }, 404);

  const normalizedToken = normalizeToken(tokenRow);
  if (
    normalizedToken.max_uses != null &&
    normalizedToken.current_uses >= normalizedToken.max_uses
  ) {
    return c.json({ error: "Este link atingiu o limite máximo de usos" }, 400);
  }

  if (normalizedToken.expires_at && new Date(String(normalizedToken.expires_at)) < new Date()) {
    return c.json({ error: "Este link expirou" }, 400);
  }

  const requiredFields = normalizedToken.required_fields ?? ["name", "email"];
  for (const field of requiredFields) {
    const value = body[field] ?? body[field === "name" ? "nome" : field];
    if (value == null || String(value).trim() === "") {
      return c.json({ error: `O campo ${field} é obrigatório` }, 400);
    }
  }

  // Consentimento é pré-requisito do cadastro, não um detalhe do formulário:
  // valida ANTES de gravar qualquer dado pessoal.
  const consents = validateSubmittedConsents(body.consents);
  if (!consents.ok) {
    return c.json(
      {
        error:
          "É necessário aceitar o tratamento dos dados pessoais e de saúde para concluir o cadastro",
        missing: consents.missing,
      },
      400,
    );
  }

  const captureContext: CaptureContext = isCaptureContext(body.capture_context)
    ? body.capture_context
    : "link_paciente";

  // `witnessed_by` só faz sentido no atendimento presencial. Num link aberto na
  // internet o campo é auto-declarado e não vale como testemunha.
  const witnessedBy =
    captureContext !== "link_paciente" && typeof body.witnessed_by === "string"
      ? body.witnessed_by.slice(0, 200)
      : null;

  const ipAddress =
    c.req.header("CF-Connecting-IP") ??
    c.req.header("X-Forwarded-For")?.split(",")[0]?.trim() ??
    null;
  const userAgent = c.req.header("User-Agent")?.slice(0, 500) ?? null;

  const additionalData: Record<string, unknown> = {};
  if (body.cpf) additionalData.cpf = body.cpf;
  if (body.health_insurance ?? body.convenio)
    additionalData.health_insurance = body.health_insurance ?? body.convenio;
  if (body.main_complaint ?? body.queixa_principal)
    additionalData.main_complaint = body.main_complaint ?? body.queixa_principal;

  // A partir daqui é escrita. O pool anônimo (`pool`) só consegue LER o token,
  // porque a policy de leitura anônima exige `app.org_id` vazio. Para gravar é
  // preciso abrir um pool COM o org resolvido — senão a policy de isolamento
  // avalia falso e o INSERT é silenciosamente barrado.
  // Ver migration 0206 para o diagnóstico completo.
  const orgPool = await createPoolForOrg(c.env, normalizedToken.organization_id);

  await orgPool.query("BEGIN");
  try {
    const insertResult = await orgPool.query(
      `
        INSERT INTO pre_registrations (
          token_id, organization_id, name, email, phone, birth_date, address,
          notes, status, additional_data, created_at, updated_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'pendente',$9,NOW(),NOW())
        RETURNING *
      `,
      [
        normalizedToken.id,
        normalizedToken.organization_id,
        String(body.name ?? body.nome ?? ""),
        body.email ? String(body.email) : null,
        (body.phone ?? body.telefone) ? String(body.phone ?? body.telefone) : null,
        (body.birth_date ?? body.data_nascimento)
          ? String(body.birth_date ?? body.data_nascimento)
          : null,
        (body.address ?? body.endereco) ? String(body.address ?? body.endereco) : null,
        (body.notes ?? body.observacoes) ? String(body.notes ?? body.observacoes) : null,
        Object.keys(additionalData).length > 0 ? JSON.stringify(additionalData) : null,
      ],
    );

    // Uma linha por consentimento, dentro da MESMA transação do cadastro: ou
    // existem os dois, ou não existe nenhum. Cadastro sem prova do aceite é
    // exatamente o problema que esta mudança veio corrigir.
    const preRegistrationId = (insertResult.rows[0] as Record<string, unknown>).id;
    for (const consent of consents.resolved) {
      await orgPool.query(
        `
          INSERT INTO consent_records (
            organization_id, pre_registration_id, consent_type, granted,
            terms_version, terms_text, ip_address, user_agent,
            capture_context, witnessed_by
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
        `,
        [
          normalizedToken.organization_id,
          preRegistrationId,
          consent.type,
          consent.granted,
          consent.version,
          consent.text,
          ipAddress,
          userAgent,
          captureContext,
          witnessedBy,
        ],
      );
    }

    await orgPool.query(
      `
        UPDATE pre_registration_tokens
        SET current_uses = current_uses + 1, updated_at = NOW()
        WHERE id = $1
      `,
      [normalizedToken.id],
    );

    await orgPool.query("COMMIT");
    return c.json(
      { data: normalizePrecadastro(insertResult.rows[0] as Record<string, unknown>) },
      201,
    );
  } catch (error) {
    await orgPool.query("ROLLBACK");
    throw error;
  }
});

app.get("/tokens", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);

  if (!(await hasTable(pool, "pre_registration_tokens"))) {
    return c.json({ data: [] });
  }

  const result = await pool.query(
    `
      SELECT *
      FROM pre_registration_tokens
      WHERE organization_id = $1
      ORDER BY created_at DESC
    `,
    [user.organizationId],
  );

  return c.json({ data: result.rows.map((row) => normalizeToken(row as Record<string, unknown>)) });
});

app.post("/tokens", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const body = (await c.req.json()) as Record<string, unknown>;

  if (!(await hasTable(pool, "pre_registration_tokens"))) {
    return c.json({ error: "Pré-cadastro não disponível" }, 501);
  }

  const name = String(body.name ?? body.nome ?? "").trim() || "Link de Pré-cadastro";
  const token = String(body.token ?? crypto.randomUUID().replace(/-/g, "").slice(0, 12));
  const requiredFields = normalizeFields(body.required_fields ?? body.campos_obrigatorios, [
    "name",
    "email",
    "phone",
  ]);
  const optionalFields = normalizeFields(body.optional_fields ?? body.campos_opcionais, []);
  const maxUses =
    (body.max_uses ?? body.max_usos) == null || (body.max_uses ?? body.max_usos) === ""
      ? null
      : Number(body.max_uses ?? body.max_usos);

  const result = await pool.query(
    `
      INSERT INTO pre_registration_tokens (
        organization_id, name, description, token, is_active, max_uses, current_uses,
        expires_at, required_fields, optional_fields, ui_style, created_at, updated_at
      ) VALUES ($1,$2,$3,$4,$5,$6,0,$7,$8::text[],$9::text[],$10,NOW(),NOW())
      RETURNING *
    `,
    [
      user.organizationId,
      name,
      (body.description ?? body.descricao) ? String(body.description ?? body.descricao) : null,
      token,
      (body.is_active ?? body.ativo) !== false,
      Number.isFinite(maxUses) ? maxUses : null,
      body.expires_at ? String(body.expires_at) : null,
      requiredFields,
      optionalFields,
      body.ui_style
        ? typeof body.ui_style === "object"
          ? JSON.stringify(body.ui_style)
          : String(body.ui_style)
        : "{}",
    ],
  );

  return c.json({ data: normalizeToken(result.rows[0] as Record<string, unknown>) }, 201);
});

app.put("/tokens/:id", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const { id } = c.req.param();
  const body = (await c.req.json()) as Record<string, unknown>;

  if (!(await hasTable(pool, "pre_registration_tokens"))) {
    return c.json({ error: "Pré-cadastro não disponível" }, 501);
  }

  const sets: string[] = ["updated_at = NOW()"];
  const params: unknown[] = [];

  if (body.name !== undefined || body.nome !== undefined) {
    params.push(String(body.name ?? body.nome));
    sets.push(`name = $${params.length}`);
  }
  if (body.description !== undefined || body.descricao !== undefined) {
    params.push(
      (body.description ?? body.descricao) ? String(body.description ?? body.descricao) : null,
    );
    sets.push(`description = $${params.length}`);
  }
  if (body.is_active !== undefined || body.ativo !== undefined) {
    params.push(Boolean(body.is_active ?? body.ativo));
    sets.push(`is_active = $${params.length}`);
  }
  if (body.max_uses !== undefined || body.max_usos !== undefined) {
    params.push(
      (body.max_uses ?? body.max_usos) == null || (body.max_uses ?? body.max_usos) === ""
        ? null
        : Number(body.max_uses ?? body.max_usos),
    );
    sets.push(`max_uses = $${params.length}`);
  }
  if (body.expires_at !== undefined) {
    params.push(body.expires_at ? String(body.expires_at) : null);
    sets.push(`expires_at = $${params.length}`);
  }
  if (body.required_fields !== undefined || body.campos_obrigatorios !== undefined) {
    params.push(
      normalizeFields(body.required_fields ?? body.campos_obrigatorios, ["name", "email"]),
    );
    sets.push(`required_fields = $${params.length}::text[]`);
  }
  if (body.optional_fields !== undefined || body.campos_opcionais !== undefined) {
    params.push(normalizeFields(body.optional_fields ?? body.campos_opcionais, []));
    sets.push(`optional_fields = $${params.length}::text[]`);
  }
  if (body.ui_style !== undefined) {
    params.push(
      body.ui_style
        ? typeof body.ui_style === "object"
          ? JSON.stringify(body.ui_style)
          : String(body.ui_style)
        : "{}",
    );
    sets.push(`ui_style = $${params.length}`);
  }

  params.push(id, user.organizationId);
  const result = await pool.query(
    `
      UPDATE pre_registration_tokens
      SET ${sets.join(", ")}
      WHERE id = $${params.length - 1} AND organization_id = $${params.length}
      RETURNING *
    `,
    params,
  );

  if (!result.rows.length) return c.json({ error: "Link não encontrado" }, 404);
  return c.json({ data: normalizeToken(result.rows[0] as Record<string, unknown>) });
});

app.get("/submissions", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);

  if (!(await hasTable(pool, "pre_registrations"))) {
    return c.json({ data: [] });
  }

  const result = await pool.query(
    `
      SELECT
        p.*,
        t.name AS token_name
      FROM pre_registrations p
      LEFT JOIN pre_registration_tokens t ON t.id = p.token_id
      WHERE p.organization_id = $1
      ORDER BY p.created_at DESC
    `,
    [user.organizationId],
  );

  return c.json({
    data: result.rows.map((row) => normalizePrecadastro(row as Record<string, unknown>)),
  });
});

app.put("/submissions/:id", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const { id } = c.req.param();
  const body = (await c.req.json()) as Record<string, unknown>;

  if (!(await hasTable(pool, "pre_registrations"))) {
    return c.json({ error: "Pré-cadastro não disponível" }, 501);
  }

  const sets: string[] = ["updated_at = NOW()"];
  const params: unknown[] = [];

  if (body.status !== undefined) {
    params.push(String(body.status));
    sets.push(`status = $${params.length}`);
  }
  if (body.converted_at !== undefined) {
    params.push(body.converted_at ? String(body.converted_at) : null);
    sets.push(`converted_at = $${params.length}`);
  }
  if (body.patient_id !== undefined) {
    params.push(body.patient_id ? String(body.patient_id) : null);
    sets.push(`patient_id = $${params.length}`);
  }

  params.push(id, user.organizationId);
  const result = await pool.query(
    `
      UPDATE pre_registrations
      SET ${sets.join(", ")}
      WHERE id = $${params.length - 1} AND organization_id = $${params.length}
      RETURNING *
    `,
    params,
  );

  if (!result.rows.length) return c.json({ error: "Pré-cadastro não encontrado" }, 404);
  return c.json({ data: normalizePrecadastro(result.rows[0] as Record<string, unknown>) });
});

/**
 * Converte um pré-cadastro em paciente.
 *
 * A lista já mostrava o status "Convertido", mas nada no sistema o produzia —
 * não existia rota de conversão. Além de criar o paciente, esta rota transfere
 * os consentimentos para ele: a evidência foi coletada quando ainda não havia
 * `patient_id`, e sem essa transferência a prova ficaria órfã.
 */
app.post("/submissions/:id/convert", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const { id } = c.req.param();

  if (!(await hasTable(pool, "pre_registrations"))) {
    return c.json({ error: "Pré-cadastro não disponível" }, 501);
  }

  const found = await pool.query(
    `SELECT * FROM pre_registrations WHERE id = $1 AND organization_id = $2 LIMIT 1`,
    [id, user.organizationId],
  );
  const pre = found.rows[0] as Record<string, unknown> | undefined;
  if (!pre) return c.json({ error: "Pré-cadastro não encontrado" }, 404);

  if (pre.patient_id) {
    return c.json({ error: "Este pré-cadastro já foi convertido", patientId: pre.patient_id }, 409);
  }

  const additional = (pre.additional_data ?? {}) as Record<string, unknown>;

  // `health_insurance` não é coluna: o convênio mora no JSONB `insurance`
  // (a listagem lê `insurance->>'provider'`).
  const convenio = additional.health_insurance
    ? JSON.stringify({ provider: String(additional.health_insurance) })
    : null;

  await pool.query("BEGIN");
  try {
    // Marcado como cadastro incompleto de propósito: o pré-cadastro traz o
    // essencial, e a recepção completa o resto na primeira visita.
    const patientResult = await pool.query(
      `
        INSERT INTO patients (
          organization_id, full_name, email, phone, cpf,
          insurance, observations, origin, incomplete_registration,
          is_active, created_at, updated_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,'pre_cadastro',true,true,NOW(),NOW())
        RETURNING id
      `,
      [
        user.organizationId,
        String(pre.name ?? ""),
        pre.email ?? null,
        pre.phone ?? null,
        additional.cpf ?? null,
        convenio,
        pre.notes ?? null,
      ],
    );
    const patientId = (patientResult.rows[0] as Record<string, unknown>).id as string;

    // A evidência do aceite passa a apontar para o paciente. Sem UPDATE em
    // granted/terms/accepted_at — só a amarração do titular.
    await pool.query(
      `UPDATE consent_records
          SET patient_id = $1
        WHERE pre_registration_id = $2 AND organization_id = $3`,
      [patientId, id, user.organizationId],
    );

    // Espelha o aceite de imagem em marketing_consents para as telas que já
    // existem continuarem lendo do lugar de sempre. consent_records segue
    // sendo a fonte de verdade do ato de consentir.
    const imagem = await pool.query(
      `SELECT granted, accepted_at, ip_address
         FROM consent_records
        WHERE pre_registration_id = $1
          AND organization_id = $2
          AND consent_type = 'uso_imagem'
        ORDER BY accepted_at DESC
        LIMIT 1`,
      [id, user.organizationId],
    );
    const imagemRow = imagem.rows[0] as Record<string, unknown> | undefined;
    if (imagemRow?.granted === true) {
      await pool.query(
        `
          INSERT INTO marketing_consents (
            patient_id, organization_id, social_media, educational_material, website,
            signed_at, signed_by, signature_ip, is_active
          ) VALUES ($1,$2,true,true,true,$3,$4,$5,true)
          ON CONFLICT (patient_id) DO UPDATE SET
            social_media = true, educational_material = true, website = true,
            signed_at = EXCLUDED.signed_at, signed_by = EXCLUDED.signed_by,
            signature_ip = EXCLUDED.signature_ip, is_active = true,
            revoked_at = NULL, updated_at = NOW()
        `,
        [
          patientId,
          user.organizationId,
          imagemRow.accepted_at,
          String(pre.name ?? ""),
          imagemRow.ip_address ?? null,
        ],
      );
    }

    const updated = await pool.query(
      `UPDATE pre_registrations
          SET patient_id = $1, status = 'convertido', converted_at = NOW(), updated_at = NOW()
        WHERE id = $2 AND organization_id = $3
        RETURNING *`,
      [patientId, id, user.organizationId],
    );

    await pool.query("COMMIT");
    return c.json({
      data: normalizePrecadastro(updated.rows[0] as Record<string, unknown>),
      patientId,
    });
  } catch (error) {
    await pool.query("ROLLBACK");
    throw error;
  }
});

export const precadastroRoutes = app;
