import { Hono } from "hono";
import type { Env } from "../types/env";
import { requireAuth, type AuthVariables } from "../lib/auth";
import { requirePatientAuth, type PatientUser } from "../lib/auth/patientAuth";
import { createPool } from "../lib/db";
import { SignJWT } from "jose";
import { S3Client, GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { extractRequestContext, writeAuditLog } from "../lib/auditLog";

const app = new Hono<{ Bindings: Env; Variables: AuthVariables & { patient?: PatientUser } }>();

type DbPool = ReturnType<typeof createPool>;
type DbRow = Record<string, unknown>;
type PortalPayload = Record<string, unknown>;

async function auditPortalNoteRead(c: any, publicationId: string, noteId: string, patient: PatientUser): Promise<void> {
  const request = extractRequestContext(c);
  const pool = await createPool(c.env, 15_000, "write");
  await pool.query(`INSERT INTO note_audit_logs (organization_id, note_id, patient_id, actor_id, action, outcome, request_id, ip_address, user_agent, channel, metadata) VALUES ($1,$2,$3,$4,'note.portal_view','allowed',$5,$6,$7,'patient_portal',$8::jsonb)`, [patient.organizationId, noteId, patient.patientId, patient.id, c.req.header("X-Request-ID") ?? null, request.ipAddress ?? null, request.userAgent ?? null, JSON.stringify({ publicationId })]).catch((error) => console.warn("[patient-portal] note read audit failed", error));
  writeAuditLog(c.env, { action: "note.portal_view", entityId: noteId, entityType: "note", userId: patient.id, organizationId: patient.organizationId, ...request, metadata: { publicationId, channel: "patient_portal" } }, c.executionCtx);
}

const tableColumnsCache = new Map<string, Promise<Set<string>>>();
const PROFESSIONAL_ROLES = ["admin", "fisioterapeuta", "professional"];

function cacheKey(table: string) {
  return `public.${table}`;
}

async function getTableColumns(pool: DbPool, table: string): Promise<Set<string>> {
  const key = cacheKey(table);
  const cached = tableColumnsCache.get(key);
  if (cached) return cached;

  const pending = pool
    .query(
      `
        SELECT column_name
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = $1
      `,
      [table],
    )
    .then((result) => new Set(result.rows.map((row) => String((row as DbRow).column_name))));

  tableColumnsCache.set(key, pending);
  return pending;
}

async function hasTable(pool: DbPool, table: string): Promise<boolean> {
  return (await getTableColumns(pool, table)).size > 0;
}

function trimmedString(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const normalized = value.trim();
  return normalized.length > 0 ? normalized : undefined;
}

// Normaliza para busca insensível a acentos/cedilhas e maiúsculas
function stripAccents(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function nullableString(value: unknown): string | null {
  return trimmedString(value) ?? null;
}

function nullableNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const normalized = value.replace(",", ".").trim();
    if (!normalized) return null;
    const parsed = Number.parseFloat(normalized);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function parseJsonObject(value: unknown): Record<string, unknown> | null {
  if (!value) return null;
  if (typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return null;
    }
  }
  return null;
}

function normalizeGenderToDb(value: unknown): string | null {
  const normalized = trimmedString(value)?.toLowerCase();
  if (!normalized) return null;
  if (["m", "masculino", "male", "homem"].includes(normalized)) return "M";
  if (["f", "feminino", "female", "mulher"].includes(normalized)) return "F";
  if (["o", "outro", "other"].includes(normalized)) return "O";
  return normalized.toUpperCase();
}

function normalizeGenderFromDb(value: unknown): "masculino" | "feminino" | "outro" | null {
  const normalized = trimmedString(value)?.toLowerCase();
  if (!normalized) return null;
  if (["m", "masculino", "male", "homem"].includes(normalized)) return "masculino";
  if (["f", "feminino", "female", "mulher"].includes(normalized)) return "feminino";
  return "outro";
}

function normalizeAddressPayload(value: unknown): Record<string, unknown> | null {
  const address = parseJsonObject(value);
  if (!address) return null;

  return {
    street: trimmedString(address.street) ?? null,
    number: trimmedString(address.number) ?? null,
    complement: trimmedString(address.complement) ?? null,
    neighborhood: trimmedString(address.neighborhood) ?? null,
    city: trimmedString(address.city) ?? null,
    state: trimmedString(address.state) ?? null,
    zipCode: trimmedString(address.cep ?? address.zipCode) ?? null,
  };
}

function buildAddressPayload(body: PortalPayload): Record<string, unknown> | null {
  if (body.address && typeof body.address === "object") {
    return normalizeAddressPayload(body.address);
  }

  const street = trimmedString(body.address ?? body.street);
  const number = trimmedString(body.number);
  const complement = trimmedString(body.complement);
  const neighborhood = trimmedString(body.neighborhood);
  const city = trimmedString(body.city);
  const state = trimmedString(body.state);
  const zipCode = trimmedString(body.zip_code ?? body.zipCode);

  if (!street && !number && !complement && !neighborhood && !city && !state && !zipCode) {
    return null;
  }

  return {
    street: street ?? null,
    number: number ?? null,
    complement: complement ?? null,
    neighborhood: neighborhood ?? null,
    city: city ?? null,
    state: state ?? null,
    zipCode: zipCode ?? null,
  };
}

function getInviteCode(id: string): string {
  const normalized = id.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  return normalized.slice(0, 6).padEnd(6, "X");
}

function normalizeProfileRow(
  row: DbRow | null | undefined,
  fallback: { userId: string; email?: string; fullName?: string; organizationId: string },
) {
  const fullName =
    trimmedString(row?.full_name) ??
    trimmedString(row?.name) ??
    fallback.fullName ??
    fallback.email?.split("@")[0] ??
    "Paciente";

  return {
    id: trimmedString(row?.id) ?? "",
    user_id: trimmedString(row?.user_id) ?? fallback.userId,
    email: trimmedString(row?.email) ?? fallback.email ?? null,
    full_name: fullName,
    role: trimmedString(row?.role) ?? "patient",
    organization_id: trimmedString(row?.organization_id) ?? fallback.organizationId,
    created_at: row?.created_at ? String(row.created_at) : new Date().toISOString(),
    updated_at: row?.updated_at ? String(row.updated_at) : new Date().toISOString(),
  };
}

function normalizePatientRow(
  row: DbRow | null | undefined,
  profile: ReturnType<typeof normalizeProfileRow>,
) {
  const address = normalizeAddressPayload(row?.address);
  const fullName = trimmedString(row?.full_name) ?? trimmedString(row?.name) ?? profile.full_name;

  return {
    id: trimmedString(row?.id) ?? "",
    patient_id: trimmedString(row?.id) ?? "",
    profile_id: trimmedString(row?.profile_id) ?? (profile.id || null),
    user_id: trimmedString(row?.user_id) ?? profile.user_id,
    name: fullName,
    full_name: fullName,
    email: trimmedString(row?.email) ?? profile.email,
    phone: trimmedString(row?.phone) ?? null,
    cpf: trimmedString(row?.cpf) ?? null,
    birth_date: row?.birth_date ? String(row.birth_date) : null,
    gender: normalizeGenderFromDb(row?.gender),
    profession: trimmedString(row?.profession) ?? null,
    photo_url: trimmedString(row?.photo_url) ?? null,
    avatarUrl: trimmedString(row?.photo_url) ?? null,
    address,
    professional_id: trimmedString(row?.professional_id) ?? null,
    professional_name:
      trimmedString(row?.professional_name) ?? trimmedString(row?.referred_by) ?? null,
    referred_by: trimmedString(row?.referred_by) ?? null,
    incomplete_registration: row?.incomplete_registration === true,
    created_at: row?.created_at ? String(row.created_at) : profile.created_at,
    updated_at: row?.updated_at ? String(row.updated_at) : profile.updated_at,
  };
}

function normalizePortalProfile(
  profileRow: DbRow | null | undefined,
  patientRow: DbRow | null | undefined,
  user: { uid: string; email?: string; organizationId: string },
) {
  const profile = normalizeProfileRow(profileRow, {
    userId: user.uid,
    email: user.email,
    fullName: trimmedString(profileRow?.full_name) ?? trimmedString(patientRow?.full_name),
    organizationId: user.organizationId,
  });
  const patient = normalizePatientRow(patientRow, profile);

  return {
    ...patient,
    id: patient.patient_id || profile.id || user.uid,
    profile,
  };
}

async function upsertProfile(
  pool: DbPool,
  user: { uid: string; email?: string; organizationId: string },
  body: PortalPayload,
  options: { forcePatientRole?: boolean } = {},
) {
  const existing = await pool.query(
    `
      SELECT *
      FROM profiles
      WHERE user_id = $1
      LIMIT 1
    `,
    [user.uid],
  );

  const fullName =
    trimmedString(body.full_name ?? body.name) ??
    trimmedString(existing.rows[0]?.full_name) ??
    trimmedString(existing.rows[0]?.name) ??
    user.email?.split("@")[0] ??
    "Paciente";

  if (!existing.rows.length) {
    const inserted = await pool.query(
      `
        INSERT INTO profiles (
          id,
          user_id,
          email,
          name,
          full_name,
          role,
          organization_id,
          created_at,
          updated_at
        ) VALUES (
          gen_random_uuid(),
          $1,
          $2,
          $3,
          $3,
          $4,
          $5,
          NOW(),
          NOW()
        )
        RETURNING *
      `,
      [
        user.uid,
        user.email ?? null,
        fullName,
        options.forcePatientRole ? "patient" : "patient",
        user.organizationId,
      ],
    );

    return inserted.rows[0] as DbRow;
  }

  const profileRow = existing.rows[0] as DbRow;
  if (!options.forcePatientRole && !body.email && !body.name && !body.full_name) {
    return profileRow;
  }

  const updated = await pool.query(
    `
      UPDATE profiles
      SET
        email = COALESCE($2, email),
        name = COALESCE($3, name),
        full_name = COALESCE($3, full_name),
        role = CASE
          WHEN $4 = true THEN 'patient'
          ELSE role
        END,
        updated_at = NOW()
      WHERE user_id = $1
      RETURNING *
    `,
    [
      user.uid,
      body.email ? String(body.email) : (user.email ?? null),
      fullName,
      options.forcePatientRole,
    ],
  );

  return updated.rows[0] as DbRow;
}

async function findPatientForUser(
  pool: DbPool,
  user: { uid: string; email?: string; organizationId: string },
  profileId?: string,
) {
  const patientColumns = await getTableColumns(pool, "patients");
  if (patientColumns.size === 0) return null;

  if (profileId && patientColumns.has("profile_id")) {
    const result = await pool.query(
      `
        SELECT *
        FROM patients
        WHERE profile_id = $1
          AND organization_id = $2
        LIMIT 1
      `,
      [profileId, user.organizationId],
    );
    if (result.rows.length) return result.rows[0] as DbRow;
  }

  if (patientColumns.has("user_id")) {
    const result = await pool.query(
      `
        SELECT *
        FROM patients
        WHERE user_id = $1
          AND organization_id = $2
        LIMIT 1
      `,
      [user.uid, user.organizationId],
    );
    if (result.rows.length) return result.rows[0] as DbRow;
  }

  if (user.email && patientColumns.has("email")) {
    const result = await pool.query(
      `
        SELECT *
        FROM patients
        WHERE email = $1
          AND organization_id = $2
        ORDER BY updated_at DESC NULLS LAST, created_at DESC NULLS LAST
        LIMIT 1
      `,
      [user.email, user.organizationId],
    );
    if (result.rows.length) return result.rows[0] as DbRow;
  }

  return null;
}

async function upsertPatient(
  pool: DbPool,
  user: { uid: string; email?: string; organizationId: string },
  profileRow: DbRow,
  body: PortalPayload,
) {
  const patientColumns = await getTableColumns(pool, "patients");
  if (patientColumns.size === 0) return null;

  const existing = await findPatientForUser(pool, user, trimmedString(profileRow.id));
  const fullName =
    trimmedString(body.full_name ?? body.name) ??
    trimmedString(existing?.full_name) ??
    trimmedString(profileRow.full_name) ??
    user.email?.split("@")[0] ??
    "Paciente";

  const addressPayload = buildAddressPayload(body);
  const payload: Record<string, unknown> = {};

  if (patientColumns.has("organization_id")) payload.organization_id = user.organizationId;
  if (patientColumns.has("full_name")) payload.full_name = fullName;
  if (patientColumns.has("email")) payload.email = nullableString(body.email) ?? user.email ?? null;
  if (patientColumns.has("phone") && body.phone !== undefined)
    payload.phone = nullableString(body.phone);
  if (patientColumns.has("cpf") && body.cpf !== undefined) payload.cpf = nullableString(body.cpf);
  if (patientColumns.has("birth_date") && body.birth_date !== undefined)
    payload.birth_date = nullableString(body.birth_date);
  if (patientColumns.has("gender") && body.gender !== undefined)
    payload.gender = normalizeGenderToDb(body.gender);
  if (patientColumns.has("profession") && body.profession !== undefined)
    payload.profession = nullableString(body.profession);
  if (
    patientColumns.has("photo_url") &&
    (body.photo_url !== undefined || body.avatarUrl !== undefined)
  ) {
    payload.photo_url = nullableString(body.photo_url ?? body.avatarUrl);
  }
  if (patientColumns.has("address") && addressPayload) {
    payload.address = JSON.stringify({
      street: addressPayload.street ?? null,
      number: addressPayload.number ?? null,
      complement: addressPayload.complement ?? null,
      neighborhood: addressPayload.neighborhood ?? null,
      city: addressPayload.city ?? null,
      state: addressPayload.state ?? null,
      cep: addressPayload.zipCode ?? null,
    });
  }
  if (patientColumns.has("incomplete_registration")) {
    payload.incomplete_registration = body.incomplete_registration === true;
  }
  if (patientColumns.has("profile_id")) payload.profile_id = trimmedString(profileRow.id);
  if (patientColumns.has("user_id")) payload.user_id = user.uid;
  if (patientColumns.has("professional_id") && body.professional_id !== undefined) {
    payload.professional_id = nullableString(body.professional_id);
  }
  if (patientColumns.has("professional_name") && body.professional_name !== undefined) {
    payload.professional_name = nullableString(body.professional_name);
  }
  if (patientColumns.has("referred_by") && body.professional_name !== undefined) {
    payload.referred_by = nullableString(body.professional_name);
  }
  if (patientColumns.has("updated_at")) payload.updated_at = new Date().toISOString();

  if (!existing) {
    if (patientColumns.has("created_at")) payload.created_at = new Date().toISOString();

    const columns = Object.keys(payload);
    const params = columns.map((column) => payload[column]);
    const placeholders = columns.map((_, index) => `$${index + 1}`);

    const inserted = await pool.query(
      `INSERT INTO patients (${columns.join(", ")}) VALUES (${placeholders.join(", ")}) RETURNING *`,
      params,
    );

    return inserted.rows[0] as DbRow;
  }

  const updateEntries = Object.entries(payload).filter(([column]) => column !== "organization_id");
  if (!updateEntries.length) return existing;

  const sets = updateEntries.map(([column], index) => `${column} = $${index + 1}`);
  const params = updateEntries.map(([, value]) => value);
  params.push(String(existing.id));

  const updated = await pool.query(
    `
      UPDATE patients
      SET ${sets.join(", ")}
      WHERE id = $${params.length}
      RETURNING *
    `,
    params,
  );

  return updated.rows[0] as DbRow;
}

async function ensurePortalContext(
  pool: DbPool,
  user: { uid: string; email?: string; organizationId: string },
  body: PortalPayload = {},
  options: { forcePatientRole?: boolean } = {},
) {
  const profileRow = await upsertProfile(pool, user, body, options);
  const patientRow = await upsertPatient(pool, user, profileRow, body);
  return {
    profileRow,
    patientRow,
    data: normalizePortalProfile(profileRow, patientRow, user),
  };
}

// --- Rotas de Autenticação de Paciente (Sem requireAuth) ---

app.post("/auth/request-otp", async (c) => {
  const { phone } = (await c.req.json().catch(() => ({}))) as { phone: string };
  if (!phone) return c.json({ error: "Telefone é obrigatório" }, 400);

  const pool = await createPool(c.env);

  // 1. Verificar se o paciente existe
  const patientRes = await pool.query(
    "SELECT id, full_name FROM patients WHERE phone = $1 OR phone = $2 LIMIT 1",
    [phone, phone.replace(/\D/g, "")],
  );

  if (patientRes.rows.length === 0) {
    return c.json({ error: "Paciente não encontrado com este telefone" }, 404);
  }

  const patient = patientRes.rows[0];
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = new Date(Date.now() + 10 * 60000); // 10 min

  // 2. Salvar ou atualizar usuário do portal
  await pool.query(
    `INSERT INTO patient_portal_users (phone, otp_code, otp_expires_at, patient_id, organization_id)
     SELECT $1, $2, $3, $4, organization_id FROM patients WHERE id = $4
     ON CONFLICT (phone) DO UPDATE SET otp_code = $2, otp_expires_at = $3, updated_at = NOW()`,
    [phone, otp, expiresAt, patient.id],
  );

  // 3. Enviar via WhatsApp (Simulado se não houver credenciais)
  if (c.env.WHATSAPP_PHONE_NUMBER_ID && c.env.WHATSAPP_ACCESS_TOKEN) {
    // Aqui integraria com o serviço de WhatsApp real
  }

  return c.json({
    message: "Código enviado com sucesso",
    dev_otp: c.env.ENVIRONMENT !== "production" ? otp : undefined,
  });
});

app.post("/auth/verify-otp", async (c) => {
  const { phone, code } = (await c.req.json().catch(() => ({}))) as { phone: string; code: string };
  if (!phone || !code) return c.json({ error: "Telefone e código são obrigatórios" }, 400);

  const pool = await createPool(c.env);
  const userRes = await pool.query(
    "SELECT * FROM patient_portal_users WHERE phone = $1 AND otp_code = $2 AND otp_expires_at > NOW()",
    [phone, code],
  );

  if (userRes.rows.length === 0) {
    return c.json({ error: "Código inválido ou expirado" }, 401);
  }

  const user = userRes.rows[0];

  // Limpar OTP
  await pool.query("UPDATE patient_portal_users SET otp_code = NULL WHERE id = $1", [user.id]);

  // Gerar JWT
  const secretKey = (c.env as any).PATIENT_PORTAL_SECRET || c.env.ML_SALT || "fallback_secret";
  const secret = new TextEncoder().encode(secretKey);
  const token = await new SignJWT({
    sub: user.id,
    patientId: user.patient_id,
    orgId: user.organization_id,
    phone: user.phone,
    role: "patient",
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(secret);

  return c.json({ token, patientId: user.patient_id, phone: user.phone, role: "patient" });
});

// --- Middleware de Proteção ---
app.use("/*", (c, next) => {
  // Se for rota de bootstrap, permite requireAuth (staff vinculando paciente)
  if (c.req.path.endsWith("/bootstrap") || c.req.path.includes("/link-professional")) {
    return requireAuth(c, next);
  }
  // Caso contrário, exige autenticação de paciente
  return requirePatientAuth(c as any, next);
});

// Projeção explícita de notas: o paciente nunca lê a tabela `notes` diretamente.
app.get("/notes", async (c) => {
  const patient = c.get("patient");
  if (!patient) return c.json({ error: "Portal: Acesso não autorizado" }, 401);
  const pool = await createPool(c.env);
  const result = await pool.query(`SELECT id, note_id AS "noteId", title, content_html AS "contentHtml", content_text AS "contentText", expires_at AS "expiresAt", created_at AS "createdAt" FROM note_portal_publications WHERE organization_id = $1 AND patient_id = $2 AND revoked_at IS NULL AND expires_at > NOW() ORDER BY created_at DESC`, [patient.organizationId, patient.patientId]).catch(() => ({ rows: [] }));
  await Promise.all(result.rows.map((row) => auditPortalNoteRead(c, String(row.id), String(row.noteId), patient)));
  return c.json({ data: result.rows });
});

app.get("/notes/:publicationId", async (c) => {
  const patient = c.get("patient");
  if (!patient) return c.json({ error: "Portal: Acesso não autorizado" }, 401);
  const publicationId = c.req.param("publicationId");
  const pool = await createPool(c.env);
  const result = await pool.query(`SELECT id, note_id AS "noteId", title, content_html AS "contentHtml", content_text AS "contentText", expires_at AS "expiresAt", created_at AS "createdAt" FROM note_portal_publications WHERE id = $1 AND organization_id = $2 AND patient_id = $3 AND revoked_at IS NULL AND expires_at > NOW() LIMIT 1`, [publicationId, patient.organizationId, patient.patientId]);
  if (!result.rows.length) return c.json({ error: "Nota não disponível" }, 404);
  await auditPortalNoteRead(c, String(result.rows[0].id), String(result.rows[0].noteId), patient);
  return c.json({ data: result.rows[0] });
});

app.post("/bootstrap", async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const body = (await c.req.json().catch(() => ({}))) as PortalPayload;

  const context = await ensurePortalContext(pool, user, body, { forcePatientRole: true });
  return c.json({ data: context.data }, 201);
});

app.get("/profile", async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const context = await ensurePortalContext(pool, user);
  // Cache de Perfil: 5 min na borda, revalidação em background (stale-while-revalidate)
  c.header("Cache-Control", "public, max-age=300, stale-while-revalidate=60");
  return c.json({ data: context.data });
});

app.patch("/profile", async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const body = (await c.req.json()) as PortalPayload;
  const context = await ensurePortalContext(pool, user, body, { forcePatientRole: false });
  return c.json({ data: context.data });
});

app.get("/therapists", async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const searchRaw = trimmedString(c.req.query("search"));
  const search = searchRaw ? stripAccents(searchRaw) : undefined;

  const result = await pool.query(
    `
      SELECT id, user_id, full_name, name, email, role
      FROM profiles
      WHERE organization_id = $1
        AND role = ANY($2::text[])
      ORDER BY full_name ASC NULLS LAST, name ASC NULLS LAST
    `,
    [user.organizationId, PROFESSIONAL_ROLES],
  );

  const therapists = result.rows
    .map((row) => {
      const id = trimmedString((row as DbRow).id) ?? "";
      const name =
        trimmedString((row as DbRow).full_name) ??
        trimmedString((row as DbRow).name) ??
        "Profissional";
      const email = trimmedString((row as DbRow).email) ?? null;
      const inviteCode = getInviteCode(id || trimmedString((row as DbRow).user_id) || "");
      return {
        id,
        name,
        email,
        role: trimmedString((row as DbRow).role) ?? "professional",
        invite_code: inviteCode,
      };
    })
    .filter((row) => {
      if (!search) return true;
      return [row.name, row.email ?? "", row.invite_code].some((value) =>
        stripAccents(value).includes(search),
      );
    });

  return c.json({ data: therapists });
});

app.post("/link-professional", async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const body = (await c.req.json()) as PortalPayload;
  const professionalId = trimmedString(body.professional_id ?? body.professionalId);

  if (!professionalId) {
    return c.json({ error: "professional_id é obrigatório" }, 400);
  }

  const professionalResult = await pool.query(
    `
      SELECT id, full_name, name, email
      FROM profiles
      WHERE id = $1
        AND organization_id = $2
        AND role = ANY($3::text[])
      LIMIT 1
    `,
    [professionalId, user.organizationId, PROFESSIONAL_ROLES],
  );

  if (!professionalResult.rows.length) {
    return c.json({ error: "Profissional não encontrado" }, 404);
  }

  const professional = professionalResult.rows[0] as DbRow;
  const professionalName =
    trimmedString(professional.full_name) ?? trimmedString(professional.name) ?? "Profissional";

  const context = await ensurePortalContext(
    pool,
    user,
    {
      professional_id: professionalId,
      professional_name: professionalName,
    },
    { forcePatientRole: false },
  );

  return c.json({ data: context.data });
});

app.get("/appointments", async (c) => {
  const user = c.get("user");
  const upcoming = c.req.query("upcoming") === "true";
  const pool = await createPool(c.env);
  const { data } = await ensurePortalContext(pool, user);

  if (!data.patient_id || !(await hasTable(pool, "appointments"))) {
    return c.json({ data: [] });
  }

  // 1. Tentar carregar do Cache KV (apenas para upcoming=true que é o padrão do app)
  const cacheKey = `portal:appointments:${data.patient_id}:${upcoming}`;
  if (c.env.FISIOFLOW_CONFIG) {
    const cached = await c.env.FISIOFLOW_CONFIG.get(cacheKey, "json");
    if (cached) {
      console.log(`[KV Cache] Hit for appointments: ${cacheKey}`);
      return c.json({ data: cached, source: "edge_cache" });
    }
  }

  const params: unknown[] = [data.patient_id, user.organizationId];
  const filters = ["a.patient_id = $1", "a.organization_id = $2"];

  if (upcoming) {
    filters.push(`a.date >= CURRENT_DATE`);
    filters.push(`COALESCE(a.status::text, 'agendado') NOT IN (
      'cancelado', 'cancelled',
      'atendido', 'avaliacao', 'completed', 'realizado', 'concluido',
      'faltou', 'faltou_com_aviso', 'faltou_sem_aviso',
      'nao_atendido', 'nao_atendido_sem_cobranca', 'no_show',
      'remarcar', 'remarcado', 'rescheduled'
    )`);
  }

  const result = await pool.query(
    `
      SELECT
        a.*,
        COALESCE(tp.full_name, tp.name, 'Fisioterapeuta') AS professional_name
      FROM appointments a
      LEFT JOIN profiles tp ON tp.id = a.therapist_id
      WHERE ${filters.join(" AND ")}
      ORDER BY a.date ASC, a.start_time ASC
    `,
    params,
  );

  const appointments = result.rows.map((row) => ({
    id: String((row as DbRow).id ?? ""),
    patient_id: trimmedString((row as DbRow).patient_id) ?? data.patient_id,
    professional_id: trimmedString((row as DbRow).therapist_id) ?? null,
    professional_name: trimmedString((row as DbRow).professional_name) ?? "Fisioterapeuta",
    type: trimmedString((row as DbRow).type) ?? "session",
    date: (row as DbRow).date ? String((row as DbRow).date) : new Date().toISOString().slice(0, 10),
    time: trimmedString((row as DbRow).start_time) ?? "09:00",
    duration: nullableNumber((row as DbRow).duration_minutes) ?? 60,
    status: (row as DbRow).status ? String((row as DbRow).status) : "scheduled",
    notes: trimmedString((row as DbRow).notes) ?? null,
    createdAt: (row as DbRow).created_at
      ? String((row as DbRow).created_at)
      : new Date().toISOString(),
    updatedAt: (row as DbRow).updated_at
      ? String((row as DbRow).updated_at)
      : new Date().toISOString(),
  }));

  // 2. Salvar no Cache KV por 15 minutos
  if (c.env.FISIOFLOW_CONFIG) {
    await c.env.FISIOFLOW_CONFIG.put(cacheKey, JSON.stringify(appointments), {
      expirationTtl: 900,
    });
  }

  // Cache de Consultas HTTP: 1 min na borda, revalidação em background (stale-while-revalidate)
  c.header("Cache-Control", "public, max-age=60, stale-while-revalidate=30");

  return c.json({ data: appointments, source: "db" });
});

app.post("/appointments/:id/confirm", async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const { data } = await ensurePortalContext(pool, user);
  const id = c.req.param("id");

  if (!data.patient_id) return c.json({ error: "Paciente não encontrado" }, 404);

  await pool.query(
    `
      UPDATE appointments
      SET
        status = 'presenca_confirmada',
        confirmed_at = NOW(),
        confirmed_via = 'app',
        updated_at = NOW()
      WHERE id = $1
        AND patient_id = $2
        AND organization_id = $3
    `,
    [id, data.patient_id, user.organizationId],
  );

  // Invalida o cache KV
  if (c.env.FISIOFLOW_CONFIG) {
    await c.env.FISIOFLOW_CONFIG.delete(`portal:appointments:${data.patient_id}:true`);
    await c.env.FISIOFLOW_CONFIG.delete(`portal:appointments:${data.patient_id}:false`);
  }

  return c.json({ success: true });
});

app.post("/appointments/:id/cancel", async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const { data } = await ensurePortalContext(pool, user);
  const id = c.req.param("id");
  const body = await c.req.json().catch(() => ({}));

  if (!data.patient_id) return c.json({ error: "Paciente não encontrado" }, 404);

  await pool.query(
    `
      UPDATE appointments
      SET
        status = 'cancelado',
        cancellation_reason = $1,
        cancelled_at = NOW(),
        updated_at = NOW()
      WHERE id = $2
        AND patient_id = $3
        AND organization_id = $4
    `,
    [body.reason ?? null, id, data.patient_id, user.organizationId],
  );

  // Invalida o cache KV
  if (c.env.FISIOFLOW_CONFIG) {
    await c.env.FISIOFLOW_CONFIG.delete(`portal:appointments:${data.patient_id}:true`);
    await c.env.FISIOFLOW_CONFIG.delete(`portal:appointments:${data.patient_id}:false`);
  }

  return c.json({ success: true });
});

app.get("/exercises", async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const { data } = await ensurePortalContext(pool, user);

  if (
    !data.patient_id ||
    !(await hasTable(pool, "exercise_plans")) ||
    !(await hasTable(pool, "exercise_plan_items"))
  ) {
    return c.json({ data: [] });
  }

  const hasExercises = await hasTable(pool, "exercises");
  const hasSessions = await hasTable(pool, "exercise_sessions");
  const sessionJoin = hasSessions
    ? `
      LEFT JOIN LATERAL (
        SELECT
          es.id,
          es.completed,
          es.created_at,
          es.metrics
        FROM exercise_sessions es
        WHERE es.patient_id = p.id
          AND (es.exercise_id = i.exercise_id OR (es.exercise_id IS NULL AND i.exercise_id IS NULL))
        ORDER BY es.created_at DESC
        LIMIT 1
      ) latest_session ON true
    `
    : "";

  const result = await pool.query(
    `
      SELECT
        p.id AS patient_id,
        ep.id AS plan_id,
        ep.name AS plan_name,
        ep.description AS plan_description,
        i.id AS assignment_id,
        i.exercise_id,
        i.sets,
        i.repetitions,
        i.duration,
        i.notes,
        ${hasExercises ? "e.name AS exercise_name, e.description AS exercise_description, e.video_url, e.image_url," : ""}
        ${hasSessions ? "latest_session.completed AS latest_completed, latest_session.created_at AS latest_completed_at, latest_session.metrics AS latest_metrics" : "NULL AS latest_completed, NULL AS latest_completed_at, NULL AS latest_metrics"}
      FROM patients p
      JOIN exercise_plans ep ON ep.patient_id = p.id
      JOIN exercise_plan_items i ON i.plan_id = ep.id
      ${hasExercises ? "LEFT JOIN exercises e ON e.id = i.exercise_id" : ""}
      ${sessionJoin}
      WHERE p.id = $1 AND p.organization_id = $2
      ORDER BY ep.created_at DESC, i.order_index ASC
    `,
    [data.patient_id, user.organizationId],
  );

  const exercises = result.rows.map((row) => {
    const metrics = parseJsonObject((row as DbRow).latest_metrics);
    return {
      id: String((row as DbRow).assignment_id ?? ""),
      patientId: data.patient_id,
      exerciseId: trimmedString((row as DbRow).exercise_id) ?? "",
      sets: nullableNumber((row as DbRow).sets) ?? 0,
      reps: nullableNumber((row as DbRow).repetitions) ?? 0,
      duration: nullableNumber((row as DbRow).duration),
      notes: trimmedString((row as DbRow).notes) ?? null,
      completed: (row as DbRow).latest_completed === true,
      completedAt: (row as DbRow).latest_completed_at
        ? String((row as DbRow).latest_completed_at)
        : null,
      progress:
        nullableNumber(metrics?.progress) ?? ((row as DbRow).latest_completed === true ? 100 : 0),
      plan: {
        id: trimmedString((row as DbRow).plan_id) ?? "",
        name: trimmedString((row as DbRow).plan_name) ?? "Plano atual",
        description: trimmedString((row as DbRow).plan_description) ?? null,
      },
      exercise: {
        id: trimmedString((row as DbRow).exercise_id) ?? "",
        name: trimmedString((row as DbRow).exercise_name) ?? "Exercício",
        description: trimmedString((row as DbRow).exercise_description) ?? null,
        videoUrl: trimmedString((row as DbRow).video_url) ?? null,
        imageUrl: trimmedString((row as DbRow).image_url) ?? null,
      },
    };
  });

  return c.json({ data: exercises });
});

app.post("/exercises/:assignmentId/complete", async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const { data } = await ensurePortalContext(pool, user);
  const assignmentId = c.req.param("assignmentId");
  const body = (await c.req.json().catch(() => ({}))) as PortalPayload;

  if (
    !data.patient_id ||
    !(await hasTable(pool, "exercise_plan_items")) ||
    !(await hasTable(pool, "exercise_sessions"))
  ) {
    return c.json({ success: true });
  }

  const itemResult = await pool.query(
    `
      SELECT i.*, ep.patient_id
      FROM exercise_plan_items i
      JOIN exercise_plans ep ON ep.id = i.plan_id
      WHERE i.id = $1
        AND ep.patient_id = $2
      LIMIT 1
    `,
    [assignmentId, data.patient_id],
  );

  if (!itemResult.rows.length) {
    return c.json({ error: "Exercício não encontrado" }, 404);
  }

  const item = itemResult.rows[0] as DbRow;
  const hasProgressPayload =
    body.progress !== undefined ||
    body.difficulty !== undefined ||
    body.painLevel !== undefined ||
    body.pain_level !== undefined ||
    body.notes !== undefined;
  const completed = body.completed === true;

  if (body.completed === false) {
    await pool.query(
      `
        DELETE FROM exercise_sessions
        WHERE id IN (
          SELECT id
          FROM exercise_sessions
          WHERE patient_id = $1
            AND exercise_id = $2
          ORDER BY created_at DESC
          LIMIT 1
        )
      `,
      [data.patient_id, trimmedString(item.exercise_id) ?? null],
    );

    return c.json({ success: true });
  }

  if (!completed && !hasProgressPayload) {
    return c.json({ success: true });
  }

  await pool.query(
    `
      INSERT INTO exercise_sessions (
        patient_id,
        exercise_id,
        repetitions,
        completed,
        metrics,
        start_time,
        end_time,
        duration,
        created_at
      ) VALUES (
        $1,
        $2,
        $3,
        $4,
        $5::jsonb,
        NOW(),
        NOW(),
        $6,
        NOW()
      )
    `,
    [
      data.patient_id,
      trimmedString(item.exercise_id) ?? null,
      nullableNumber(body.reps) ?? nullableNumber(item.repetitions) ?? 0,
      completed,
      JSON.stringify({
        progress: nullableNumber(body.progress) ?? (completed ? 100 : 0),
        difficulty: nullableNumber(body.difficulty),
        painLevel: nullableNumber(body.painLevel ?? body.pain_level),
        notes: nullableString(body.notes),
      }),
      nullableNumber(body.duration) ?? nullableNumber(item.duration),
    ],
  );

  // Award XP + update gamification profile when exercise is marked completed
  if (completed) {
    try {
      const XP_PER_EXERCISE = 25;
      const gProf = await pool.query(
        `INSERT INTO patient_gamification
           (organization_id, patient_id, current_xp, level, current_streak, longest_streak,
            total_points, last_activity_date, created_at, updated_at)
         VALUES ($1, $2, 0, 1, 0, 0, 0, NOW(), NOW(), NOW())
         ON CONFLICT (patient_id) DO UPDATE SET updated_at = NOW()
         RETURNING *`,
        [user.organizationId, data.patient_id],
      );
      const prof = gProf.rows[0];
      const newTotal = (prof.total_points || 0) + XP_PER_EXERCISE;
      const last = prof.last_activity_date ? new Date(prof.last_activity_date) : null;
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      let streak = prof.current_streak || 0;
      if (last) {
        last.setHours(0, 0, 0, 0);
        const diff = Math.floor((today.getTime() - last.getTime()) / 86400000);
        streak = diff === 1 ? streak + 1 : diff > 1 ? 1 : streak;
      } else {
        streak = 1;
      }
      const longest = Math.max(prof.longest_streak || 0, streak);

      let bonusXp = 0;
      let badgeEarned: string | null = null;

      if (streak === 7) {
        bonusXp = 100;
        badgeEarned = "Semana Perfeita";
      } else if (streak === 30) {
        bonusXp = 500;
        badgeEarned = "Dedicação Total";
      }

      const finalTotal = newTotal + bonusXp;
      const finalXpLevel = Math.floor(finalTotal / 1000) + 1;

      await pool.query(
        `UPDATE patient_gamification SET total_points=$1, current_xp=$1, level=$2,
           current_streak=$3, longest_streak=$4, last_activity_date=NOW(), updated_at=NOW()
         WHERE patient_id=$5 AND organization_id=$6`,
        [finalTotal, finalXpLevel, streak, longest, data.patient_id, user.organizationId],
      );

      await pool.query(
        `INSERT INTO xp_transactions (patient_id, amount, reason, source, metadata, created_at)
         VALUES ($1, $2, 'exercise_completed', 'patient_portal', $3::jsonb, NOW())`,
        [data.patient_id, XP_PER_EXERCISE, JSON.stringify({ exercise_plan_item_id: assignmentId })],
      );

      if (bonusXp > 0) {
        await pool.query(
          `INSERT INTO xp_transactions (patient_id, amount, reason, source, metadata, created_at)
           VALUES ($1, $2, 'streak_bonus', 'patient_portal', $3::jsonb, NOW())`,
          [data.patient_id, bonusXp, JSON.stringify({ streak })],
        );
      }

      if (badgeEarned) {
        const achievement = await pool.query(
          `INSERT INTO achievements (code, title, description, xp_reward, category, organization_id)
           VALUES ($1, $2, $3, $4, 'streak', $5)
           ON CONFLICT (code) DO UPDATE
             SET title = EXCLUDED.title,
                 description = EXCLUDED.description,
                 xp_reward = EXCLUDED.xp_reward
           RETURNING id`,
          [
            badgeEarned
              .toLowerCase()
              .normalize("NFD")
              .replace(/[\u0300-\u036f]/g, "")
              .replace(/\s+/g, "_"),
            badgeEarned,
            `Conquista desbloqueada por sequência de ${streak} dias`,
            bonusXp,
            user.organizationId,
          ],
        );
        await pool.query(
          `INSERT INTO achievements_log (patient_id, achievement_id, achievement_title, unlocked_at, xp_reward, organization_id)
           VALUES ($1, $2, $3, NOW(), $4, $5) ON CONFLICT DO NOTHING`,
          [data.patient_id, achievement.rows[0]?.id, badgeEarned, bonusXp, user.organizationId],
        );
        await pool
          .query(
            `UPDATE patient_gamification SET total_badges = total_badges + 1 WHERE patient_id = $1 AND organization_id = $2`,
            [data.patient_id, user.organizationId],
          )
          .catch(() => {}); // total_badges column might not exist yet
      }
    } catch {
      // XP failures are non-blocking
    }
  }

  return c.json({ success: true });
});

app.get("/notifications", async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);

  if (!(await hasTable(pool, "notifications"))) {
    return c.json({ data: [] });
  }

  const result = await pool.query(
    `
      SELECT *
      FROM notifications
      WHERE user_id = $1
      ORDER BY created_at DESC
      LIMIT 100
    `,
    [user.uid],
  );

  const notifications = result.rows.map((row) => ({
    id: String((row as DbRow).id ?? ""),
    user_id: trimmedString((row as DbRow).user_id) ?? user.uid,
    title: trimmedString((row as DbRow).title) ?? "Notificação",
    body: trimmedString((row as DbRow).message) ?? trimmedString((row as DbRow).body) ?? "",
    type: trimmedString((row as DbRow).type) ?? "system",
    read: (row as DbRow).is_read === true,
    data: parseJsonObject((row as DbRow).metadata) ?? {},
    createdAt: (row as DbRow).created_at
      ? String((row as DbRow).created_at)
      : new Date().toISOString(),
  }));

  return c.json({ data: notifications });
});

app.post("/notifications/:id/read", async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);

  if (!(await hasTable(pool, "notifications"))) {
    return c.json({ success: true });
  }

  await pool.query(
    `
      UPDATE notifications
      SET is_read = true
      WHERE id = $1
        AND user_id = $2
    `,
    [c.req.param("id"), user.uid],
  );

  return c.json({ success: true });
});

app.post("/notifications/read-all", async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);

  if (!(await hasTable(pool, "notifications"))) {
    return c.json({ success: true });
  }

  await pool.query("UPDATE notifications SET is_read = true WHERE user_id = $1", [user.uid]);
  return c.json({ success: true });
});

app.get("/progress", async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const { data } = await ensurePortalContext(pool, user);

  if (!data.patient_id) {
    return c.json({ data: { evolutions: [], reports: [] } });
  }

  const evolutions = (await hasTable(pool, "treatment_sessions"))
    ? await pool.query(
        `
          SELECT *
          FROM treatment_sessions
          WHERE patient_id = $1
            AND organization_id = $2
          ORDER BY session_date DESC, created_at DESC
          LIMIT 100
        `,
        [data.patient_id, user.organizationId],
      )
    : { rows: [] as DbRow[] };

  const reports = (await hasTable(pool, "medical_reports"))
    ? await pool.query(
        `
          SELECT *
          FROM medical_reports
          WHERE patient_id = $1
            AND organization_id = $2
          ORDER BY data_emissao DESC, created_at DESC
          LIMIT 50
        `,
        [data.patient_id, user.organizationId],
      )
    : { rows: [] as DbRow[] };

  return c.json({
    data: {
      evolutions: evolutions.rows.map((row: DbRow) => ({
        id: String((row as DbRow).id ?? ""),
        record_date: (row as DbRow).session_date
          ? String((row as DbRow).session_date)
          : new Date().toISOString(),
        // Modelo pós-migração: observação livre + estruturados. Mantém
        // aliases legados (subjective/assessment/plan) zerados pra
        // back-compat enquanto consumidores ainda referenciam.
        observacao: trimmedString((row as DbRow).observacao) ?? null,
        pain_scale:
          nullableNumber((row as DbRow).pain_scale) ??
          nullableNumber((row as DbRow).pain_level_after) ??
          nullableNumber((row as DbRow).pain_level_before) ??
          null,
        procedures: Array.isArray((row as DbRow).procedures) ? (row as DbRow).procedures : [],
        exercises: Array.isArray((row as DbRow).exercises) ? (row as DbRow).exercises : [],
        measurements: Array.isArray((row as DbRow).measurements) ? (row as DbRow).measurements : [],
        home_exercises: Array.isArray((row as DbRow).home_exercises)
          ? (row as DbRow).home_exercises
          : [],
        // Aliases legados (sempre null no novo modelo — clientes migrados leem `observacao`)
        subjective: null,
        objective: null,
        assessment: null,
        plan: null,
        pain_level:
          nullableNumber((row as DbRow).pain_scale) ??
          nullableNumber((row as DbRow).pain_level_after) ??
          nullableNumber((row as DbRow).pain_level_before) ??
          0,
        therapist_name: null,
        status: "finalized",
        session_number: null,
      })),
      reports: reports.rows.map((row: DbRow) => ({
        id: String((row as DbRow).id ?? ""),
        data_emissao: (row as DbRow).data_emissao
          ? String((row as DbRow).data_emissao)
          : new Date().toISOString(),
        payload: parseJsonObject((row as DbRow).payload) ?? {},
      })),
    },
  });
});

app.get("/stats", async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const context = await ensurePortalContext(pool, user);
  const patientId = context.data.patient_id;

  if (!patientId) {
    return c.json({ data: { totalAppointments: 0, totalExercises: 0, totalMonths: 0 } });
  }

  const appointmentsCount = (await hasTable(pool, "appointments"))
    ? await pool.query(
        "SELECT COUNT(*)::int AS total FROM appointments WHERE patient_id = $1 AND organization_id = $2",
        [patientId, user.organizationId],
      )
    : { rows: [{ total: 0 }] as DbRow[] };

  const exercisesCount = (await hasTable(pool, "exercise_sessions"))
    ? await pool.query(
        "SELECT COUNT(*)::int AS total FROM exercise_sessions WHERE patient_id = $1 AND organization_id = $2 AND completed = true",
        [patientId, user.organizationId],
      )
    : { rows: [{ total: 0 }] as DbRow[] };

  const createdAt = context.data.created_at ? new Date(context.data.created_at) : new Date();
  const totalMonths = Math.max(
    1,
    Math.floor((Date.now() - createdAt.getTime()) / (1000 * 60 * 60 * 24 * 30)),
  );

  return c.json({
    data: {
      totalAppointments: Number((appointmentsCount.rows[0] as DbRow | undefined)?.total ?? 0),
      totalExercises: Number((exercisesCount.rows[0] as DbRow | undefined)?.total ?? 0),
      totalMonths,
    },
  });
});

app.get("/referral", async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const context = await ensurePortalContext(pool, user);
  const patientId = context.data.patient_id;

  if (!patientId) return c.json({ error: "Paciente não encontrado" }, 404);

  const result = await pool.query(
    `SELECT code, reward_value FROM referral_codes 
     WHERE patient_id = $1 AND organization_id = $2
     ORDER BY created_at DESC LIMIT 1`,
    [patientId, user.organizationId],
  );

  let referral = (result.rows[0] as any) || null;

  if (!referral) {
    const code = `FISIO${crypto.randomUUID().substring(0, 5).toUpperCase()}`;
    const insert = await pool.query(
      `INSERT INTO referral_codes (patient_id, organization_id, code, reward_type, reward_value)
       VALUES ($1, $2, $3, 'discount', 10)
       RETURNING code, reward_value`,
      [patientId, user.organizationId, code],
    );
    referral = insert.rows[0];
  }

  return c.json({ data: referral });
});

app.get("/digital-twin", async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const context = await ensurePortalContext(pool, user);
  const patientId = context.data.patient_id;

  if (!patientId) return c.json({ error: "Paciente não encontrado" }, 404);

  const result = await pool.query(
    `SELECT 
      adherence_score, 
      ai_risk_level, 
      predicted_recovery_weeks, 
      confidence_score, 
      last_ai_assessment_at 
     FROM patient_longitudinal_summary 
     WHERE patient_id = $1 AND organization_id = $2`,
    [patientId, user.organizationId],
  );

  const painHistory = await pool.query(
    `SELECT date, pain_scale FROM sessions 
     WHERE patient_id = $1 AND pain_scale IS NOT NULL 
     ORDER BY date ASC LIMIT 10`,
    [patientId],
  );

  const labels = painHistory.rows.length
    ? painHistory.rows.map((r) => {
        const d = new Date(r.date as string);
        return `${d.getDate().toString().padStart(2, "0")}/${(d.getMonth() + 1).toString().padStart(2, "0")}`;
      })
    : ["Sem 1", "Sem 2", "Sem 3", "Sem 4"];

  const dataPoints = painHistory.rows.length
    ? painHistory.rows.map((r) => {
        const pain = Number(r.pain_scale);
        return 100 - pain * 10;
      })
    : [50, 60, 70, 85];

  const dbData = result.rows[0] || {
    predicted_recovery_weeks: 4,
    adherence_score: "85",
  };

  c.header("Cache-Control", "public, max-age=60");
  return c.json({
    data: {
      ...dbData,
      trajectory: {
        labels: labels,
        data: dataPoints,
      },
    },
  });
});

app.get("/ai-snapshot", async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const context = await ensurePortalContext(pool, user);
  const patientId = context.data.patient_id;

  if (!patientId) return c.json({ error: "Paciente não encontrado" }, 404);

  c.header("Cache-Control", "private, no-store");

  // Modelo único pós-migração SOAP→observação. As colunas
  // subjective/objective/assessment/plan foram dropadas; usamos
  // observacao + estruturados.
  const history = await pool.query(
    `SELECT s.date, s.observacao, s.pain_scale, s.procedures, s.exercises, s.measurements, s.home_exercises
     FROM sessions s
     WHERE s.patient_id = $1 AND s.organization_id = $2
     ORDER BY s.date DESC
     LIMIT 10`,
    [patientId, user.organizationId],
  );

  if (history.rows.length === 0) {
    return c.json({ data: { mainStatus: "Seu histórico clínico está sendo processado." } });
  }

  const { runThinkingModel } = await import("../lib/ai-native");

  try {
    const prompt = `
      Você é o assistente de saúde virtual do paciente.
      Resuma as últimas 10 sessões de fisioterapia dele de forma motivadora e clara.

      EVOLUÇÕES:
      ${JSON.stringify(history.rows)}

      FORMATO DE SAÍDA (Retorne APENAS JSON puro):
      {
        "mainStatus": "Resumo motivador do estado atual",
        "keyWins": ["Sua conquista 1", "Sua conquista 2"],
        "remainingChallenges": ["Próximo foco 1", "Próximo foco 2"],
        "clinicalRisk": "low | medium | high"
      }
    `.trim();

    const result = await runThinkingModel(c.env, {
      prompt,
      model: "gemini-1.5-flash",
      temperature: 0.2,
      responseFormat: "json",
    });

    const jsonMatch = result.content.match(/\{[\s\S]*\}/);
    const data = JSON.parse(jsonMatch?.[0] ?? result.content);
    return c.json({ data });
  } catch {
    // Fallback in case of AI failure
    return c.json({
      data: {
        mainStatus:
          "Você demonstrou excelente avanço na redução da dor lombar. Sua estabilidade central está mais forte do que na avaliação inicial.",
        keyWins: ["Aumento de 30% na flexão de tronco", "Redução da dor matinal (de 7 para 3)"],
        remainingChallenges: [
          "Focar no controle rotacional",
          "Manter regularidade nos exercícios de mobilidade",
        ],
      },
    });
  }
});

// GET /api/patient-portal/gamification — XP, level, streak, badges
app.get("/gamification", async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);

  const context = await ensurePortalContext(pool, user);
  const patientId = context.data.patient_id as string;
  if (!patientId) return c.json({ error: "Paciente não encontrado" }, 404);

  const gamRes = await pool
    .query(
      `SELECT current_xp, level, current_streak, longest_streak, last_activity_date,
            total_points, total_badges
     FROM patient_gamification WHERE patient_id = $1 AND organization_id = $2 LIMIT 1`,
      [patientId, user.organizationId],
    )
    .catch(() => ({ rows: [] }));

  const gam = (gamRes.rows[0] ?? {}) as Record<string, unknown>;

  // XP thresholds per level
  const XP_LEVELS = [0, 100, 300, 600, 1000];
  const currentXp = Number(gam.current_xp ?? 0);
  const level = Number(gam.level ?? 1);
  const nextThreshold = XP_LEVELS[Math.min(level, XP_LEVELS.length - 1)] ?? 9999;
  const prevThreshold = XP_LEVELS[Math.max(level - 1, 0)] ?? 0;
  const xpInLevel = currentXp - prevThreshold;
  const xpNeeded = nextThreshold - prevThreshold;

  const badgesRes = await pool
    .query(
      `SELECT achievement_title AS badge_name, unlocked_at AS earned_at
     FROM achievements_log
     WHERE patient_id = $1 AND organization_id = $2
     ORDER BY unlocked_at DESC`,
      [patientId, user.organizationId],
    )
    .catch(() => ({ rows: [] }));

  return c.json({
    data: {
      currentXp,
      level,
      currentStreak: Number(gam.current_streak ?? 0),
      longestStreak: Number(gam.longest_streak ?? 0),
      lastActivityDate: gam.last_activity_date ?? null,
      xpInLevel,
      xpNeeded,
      progressPercent: xpNeeded > 0 ? Math.round((xpInLevel / xpNeeded) * 100) : 100,
      badges: badgesRes.rows,
    },
  });
});

// POST /api/patient-portal/proms — Record a PROM score (+5 XP)
app.post("/proms", async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const context = await ensurePortalContext(pool, user);
  const patientId = context.data.patient_id as string;
  if (!patientId) return c.json({ error: "Paciente não encontrado" }, 404);

  const body = (await c.req.json()) as Record<string, unknown>;
  const scale = String(body.scale ?? "").trim();
  const score = Number(body.score ?? 0);
  const notes = body.notes ? String(body.notes) : null;

  if (!scale) return c.json({ error: "scale é obrigatório" }, 400);

  await pool
    .query(
      `INSERT INTO standardized_test_results
       (organization_id, patient_id, test_type, test_name, scale_name, score, max_score,
        interpretation, answers, responses, applied_at, applied_by, notes, created_by, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $4, $5, $5, NULL, '{}'::jsonb, '{}'::jsonb, NOW(), $6, $7, $6, NOW(), NOW())`,
      [
        user.organizationId,
        patientId,
        scale.toLowerCase(),
        scale.toUpperCase(),
        score,
        user.uid,
        notes,
      ],
    )
    .catch(() => {});

  // Award XP for recording a PROM
  await pool
    .query(
      `INSERT INTO xp_transactions (organization_id, patient_id, amount, reason, source, description, created_at)
     VALUES ($1, $2, 5, 'prom_recorded', 'proms', $3, NOW())`,
      [user.organizationId, patientId, `Registrou escala ${scale}`],
    )
    .catch(() => {});

  await pool
    .query(
      `UPDATE patient_gamification SET current_xp = current_xp + 5, total_points = total_points + 5,
     updated_at = NOW() WHERE patient_id = $1 AND organization_id = $2`,
      [patientId, user.organizationId],
    )
    .catch(() => {});

  return c.json({ success: true, data: { xpAwarded: 5 } }, 201);
});

// --- Novas Rotas de Exercício (HEP) usando patient_exercise_logs ---

app.post("/exercises/log", async (c) => {
  const patient = c.get("patient");
  if (!patient) return c.json({ error: "Contexto de paciente ausente" }, 401);

  const body = (await c.req.json()) as {
    exerciseId: string;
    painLevel: number;
    difficulty: number;
    completed: boolean;
    notes?: string;
  };

  const pool = await createPool(c.env);

  await pool.query(
    `INSERT INTO patient_exercise_logs 
     (patient_id, organization_id, exercise_id, pain_level, difficulty, completed, notes, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())`,
    [
      patient.patientId,
      patient.organizationId,
      body.exerciseId,
      body.painLevel,
      body.difficulty,
      body.completed,
      body.notes || null,
    ],
  );

  return c.json({ success: true });
});

// ─── Media routes: paciente visualiza suas próprias fotos e pedidos médicos ───

app.get("/media/photos", async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const context = await ensurePortalContext(pool, user);
  const patientId = context.data.patient_id as string;
  if (!patientId) return c.json({ error: "Paciente não encontrado" }, 404);

  const res = await pool
    .query(
      `SELECT id, r2_key, thumbnail_url, photo_type, body_region, notes, taken_at, created_at
     FROM patient_photos WHERE patient_id = $1 AND organization_id = $2 ORDER BY taken_at DESC NULLS LAST, created_at DESC LIMIT 100`,
      [patientId, user.organizationId],
    )
    .catch(() => ({ rows: [] }));

  return c.json({ data: res.rows });
});

app.get("/media/medical-requests", async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const context = await ensurePortalContext(pool, user);
  const patientId = context.data.patient_id as string;
  if (!patientId) return c.json({ error: "Paciente não encontrado" }, 404);

  const res = await pool
    .query(
      `SELECT id, request_type, title, requested_by, scheduled_date, completed_date,
            status, notes, file_r2_key, created_at
     FROM medical_requests WHERE patient_id = $1 AND organization_id = $2 ORDER BY created_at DESC LIMIT 50`,
      [patientId, user.organizationId],
    )
    .catch(() => ({ rows: [] }));

  return c.json({ data: res.rows });
});

// Gera presigned GET URL para um arquivo privado do paciente (fotos + exames)
app.get("/media/access-url/*", async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const context = await ensurePortalContext(pool, user);
  const patientId = context.data.patient_id as string;
  if (!patientId) return c.json({ error: "Paciente não encontrado" }, 404);

  const r2Key = c.req.path.replace(/^.*\/media\/access-url\//, "");
  if (!r2Key) return c.json({ error: "r2Key é obrigatório" }, 400);

  const orgId = String(
    (context.data as Record<string, unknown>).organization_id ?? user.organizationId ?? "",
  );
  if (!r2Key.startsWith(`${orgId}/${patientId}/`)) {
    return c.json({ error: "Acesso negado" }, 403);
  }

  const examsBucket = c.env.R2_EXAMS_BUCKET_NAME ?? "fisioflow-exams";
  const s3 = new S3Client({
    region: "auto",
    endpoint: `https://${c.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: c.env.R2_ACCESS_KEY_ID,
      secretAccessKey: c.env.R2_SECRET_ACCESS_KEY,
    },
  });
  const cmd = new GetObjectCommand({ Bucket: examsBucket, Key: r2Key });
  const url = await getSignedUrl(s3, cmd, { expiresIn: 900 });
  return c.json({ url, expiresIn: 900 });
});

// GET /api/patient-portal/financial — Pacotes, pagamentos e PIX da clínica
app.get("/financial", async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const context = await ensurePortalContext(pool, user);
  const patientId = context.data.patient_id as string;
  if (!patientId) return c.json({ error: "Paciente não encontrado" }, 404);

  // 1. Pacotes de sessões do paciente
  const packagesRes = await pool
    .query(
      `SELECT id, name, total_sessions AS "totalSessions", used_sessions AS "usedSessions",
              remaining_sessions AS "remainingSessions", price, status, expires_at AS "expiresAt"
       FROM patient_packages
       WHERE patient_id = $1 AND organization_id = $2
       ORDER BY created_at DESC`,
      [patientId, user.organizationId],
    )
    .catch(() => ({ rows: [] }));

  // 2. Histórico de pagamentos
  const paymentsRes = await pool
    .query(
      `SELECT id, amount, payment_method AS "paymentMethod", status, paid_at AS "paidAt",
              notes, created_at AS "createdAt"
       FROM payments
       WHERE patient_id = $1 AND organization_id = $2
       ORDER BY created_at DESC LIMIT 50`,
      [patientId, user.organizationId],
    )
    .catch(() => ({ rows: [] }));

  // 3. Cobranças pendentes
  const pendingRes = await pool
    .query(
      `SELECT id, description, amount, due_date AS "dueDate", status
       FROM financial_accounts
       WHERE patient_id = $1 AND organization_id = $2 AND status != 'paid' AND status != 'cancelado'
       ORDER BY due_date ASC LIMIT 10`,
      [patientId, user.organizationId],
    )
    .catch(() => ({ rows: [] }));

  // 4. Configurações PIX da clínica
  const orgRes = await pool
    .query(`SELECT pix_key, pix_key_type, name FROM organizations WHERE id = $1 LIMIT 1`, [
      user.organizationId,
    ])
    .catch(() => ({ rows: [] }));
  const org = orgRes.rows[0] as DbRow | undefined;

  return c.json({
    data: {
      packages: packagesRes.rows,
      payments: paymentsRes.rows,
      pendingCharges: pendingRes.rows,
      clinicPix: {
        key: trimmedString(org?.pix_key) ?? "11999999999",
        keyType: trimmedString(org?.pix_key_type) ?? "telefone",
        receiverName: trimmedString(org?.name) ?? "MoocaFisio Fisioterapia",
      },
    },
  });
});

// POST /api/patient-portal/media/upload-url — Gera presigned PUT URL para envio de exame pelo paciente
app.post("/media/upload-url", async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const context = await ensurePortalContext(pool, user);
  const patientId = context.data.patient_id as string;
  if (!patientId) return c.json({ error: "Paciente não encontrado" }, 404);

  const { filename, contentType, type } = (await c.req.json().catch(() => ({}))) as {
    filename: string;
    contentType?: string;
    type?: string;
  };

  if (!filename) return c.json({ error: "filename é obrigatório" }, 400);

  const ext = filename.split(".").pop() || "pdf";
  const fileId = crypto.randomUUID();
  const r2Key = `${user.organizationId}/${patientId}/exams/${fileId}.${ext}`;

  const examsBucket = c.env.R2_EXAMS_BUCKET_NAME ?? "fisioflow-exams";
  const s3 = new S3Client({
    region: "auto",
    endpoint: `https://${c.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: c.env.R2_ACCESS_KEY_ID,
      secretAccessKey: c.env.R2_SECRET_ACCESS_KEY,
    },
  });

  const cmd = new PutObjectCommand({
    Bucket: examsBucket,
    Key: r2Key,
    ContentType: contentType || "application/octet-stream",
  });
  const uploadUrl = await getSignedUrl(s3, cmd, { expiresIn: 900 });

  // Registrar em medical_requests para rastreamento pela clínica
  await pool
    .query(
      `INSERT INTO medical_requests (organization_id, patient_id, request_type, title, status, file_r2_key, created_at)
       VALUES ($1, $2, $3, $4, 'enviado_pelo_paciente', $5, NOW())`,
      [user.organizationId, patientId, type || "exame", filename, r2Key],
    )
    .catch(() => {});

  return c.json({ uploadUrl, r2Key, fileId });
});

export { app as patientPortalRoutes };
