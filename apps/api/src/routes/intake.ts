import { Hono } from "hono";
import { createPool } from "../lib/db";
import { requireAuth, type AuthVariables } from "../lib/auth";
import { isUuid } from "../lib/validators";
import type { Env } from "../types/env";

const app = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

/**
 * POST /api/intake/generate-token
 * Gera token seguro para envio de link de triagem/inscrição via WhatsApp.
 */
app.post("/generate-token", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = createPool(c.env);
  const body = await c.req.json<{
    patient_id?: string;
    lead_id?: string;
    phone?: string;
    patient_name?: string;
  }>();

  const token =
    "tri_" + Math.random().toString(36).substring(2, 10) + Date.now().toString(36);

  const result = await pool.query(
    `INSERT INTO patient_intake_tokens (
        organization_id, token, patient_id, lead_id, phone, patient_name, status
     ) VALUES ($1, $2, $3, $4, $5, $6, 'pending')
     RETURNING *`,
    [
      user.organizationId,
      token,
      body.patient_id && isUuid(body.patient_id) ? body.patient_id : null,
      body.lead_id && isUuid(body.lead_id) ? body.lead_id : null,
      body.phone ?? null,
      body.patient_name ?? null,
    ],
  );

  return c.json({
    data: {
      token,
      url: `/triagem/${token}`,
      record: result.rows[0],
    },
  });
});

/**
 * GET /api/intake/public/:token
 * Rota pública para carregar a tela de triagem/inscrição no celular ou tablet.
 */
app.get("/public/:token", async (c) => {
  const { token } = c.req.param();
  const pool = createPool(c.env);

  const tokenRes = await pool.query(
    `SELECT t.*, o.name AS org_name, p.full_name AS existing_name, p.phone AS existing_phone, p.email AS existing_email
     FROM patient_intake_tokens t
     JOIN organizations o ON o.id = t.organization_id
     LEFT JOIN patients p ON p.id = t.patient_id
     WHERE t.token = $1 AND (t.expires_at > NOW() OR t.status = 'submitted')`,
    [token],
  );

  if (!tokenRes.rows.length) {
    return c.json({ error: "Link de triagem inválido ou expirado" }, 404);
  }

  const tokenData = tokenRes.rows[0];
  return c.json({
    data: {
      token: tokenData.token,
      status: tokenData.status,
      org_name: tokenData.org_name,
      patient_name: tokenData.patient_name || tokenData.existing_name || "",
      phone: tokenData.phone || tokenData.existing_phone || "",
      email: tokenData.existing_email || "",
      form_data: tokenData.form_data || {},
    },
  });
});

/**
 * POST /api/intake/public/:token
 * Rota pública para submissão do formulário de triagem pelo paciente.
 */
app.post("/public/:token", async (c) => {
  const { token } = c.req.param();
  const pool = createPool(c.env);
  const body = await c.req.json<{
    full_name: string;
    phone?: string;
    email?: string;
    cpf?: string;
    birth_date?: string;
    gender?: string;
    patient_type: "recovery" | "reabilitacao" | "ambos";
    sport_activity?: string;
    neighborhood?: string;
    main_complaint?: string;
    previous_surgeries?: string;
    acquisition_channel?: string;
  }>();

  if (!body.full_name || !body.full_name.trim()) {
    return c.json({ error: "Nome completo é obrigatório" }, 400);
  }

  const tokenRes = await pool.query(
    `SELECT * FROM patient_intake_tokens WHERE token = $1 AND expires_at > NOW()`,
    [token],
  );
  if (!tokenRes.rows.length) {
    return c.json({ error: "Link de triagem inválido ou expirado" }, 404);
  }
  const tokenData = tokenRes.rows[0];
  const orgId = tokenData.organization_id;

  let patientId = tokenData.patient_id;

  // 1. Cria ou atualiza o cadastro em `patients`
  if (patientId) {
    await pool.query(
      `UPDATE patients SET
          full_name = COALESCE(NULLIF($1, ''), full_name),
          phone = COALESCE(NULLIF($2, ''), phone),
          email = COALESCE(NULLIF($3, ''), email),
          cpf = COALESCE(NULLIF($4, ''), cpf),
          date_of_birth = COALESCE(NULLIF($5, '')::date, date_of_birth),
          patient_type = $6,
          sport_activity = $7,
          neighborhood = $8,
          main_complaint = $9,
          previous_surgeries = $10,
          acquisition_channel = $11,
          updated_at = NOW()
       WHERE id = $12 AND organization_id = $13`,
      [
        body.full_name.trim(),
        body.phone ?? null,
        body.email ?? null,
        body.cpf ?? null,
        body.birth_date ?? null,
        body.patient_type || "reabilitacao",
        body.sport_activity ?? null,
        body.neighborhood ?? null,
        body.main_complaint ?? null,
        body.previous_surgeries ?? null,
        body.acquisition_channel ?? null,
        patientId,
        orgId,
      ],
    );
  } else {
    // Cria novo paciente
    const insPatient = await pool.query(
      `INSERT INTO patients (
          organization_id, full_name, phone, email, cpf, date_of_birth,
          patient_type, sport_activity, neighborhood, main_complaint, previous_surgeries, acquisition_channel
       ) VALUES ($1, $2, $3, $4, $5, NULLIF($6, '')::date, $7, $8, $9, $10, $11, $12)
       RETURNING id`,
      [
        orgId,
        body.full_name.trim(),
        body.phone ?? null,
        body.email ?? null,
        body.cpf ?? null,
        body.birth_date ?? null,
        body.patient_type || "reabilitacao",
        body.sport_activity ?? null,
        body.neighborhood ?? null,
        body.main_complaint ?? null,
        body.previous_surgeries ?? null,
        body.acquisition_channel ?? null,
      ],
    );
    patientId = insPatient.rows[0]?.id;
  }

  // 2. Atualiza ou cria contato unificado em `contacts`
  const contactRes = await pool.query(
    `SELECT id FROM contacts WHERE organization_id = $1 AND (primary_patient_id = $2 OR (telefone = $3 AND $3 IS NOT NULL)) LIMIT 1`,
    [orgId, patientId, body.phone],
  );

  if (contactRes.rows.length > 0) {
    await pool.query(
      `UPDATE contacts SET
          nome = $1,
          telefone = COALESCE(NULLIF($2, ''), telefone),
          email = COALESCE(NULLIF($3, ''), email),
          cpf = COALESCE(NULLIF($4, ''), cpf),
          primary_patient_id = $5,
          origem_first_touch = COALESCE(origem_first_touch, $6),
          updated_at = NOW()
       WHERE id = $7`,
      [
        body.full_name.trim(),
        body.phone ?? null,
        body.email ?? null,
        body.cpf ?? null,
        patientId,
        body.acquisition_channel ?? "triagem_online",
        contactRes.rows[0].id,
      ],
    );
  } else {
    await pool.query(
      `INSERT INTO contacts (
          organization_id, nome, telefone, email, cpf, primary_patient_id,
          lifecycle_stage, origem_first_touch, created_at, updated_at
       ) VALUES ($1, $2, $3, $4, $5, $6, 'lead', $7, NOW(), NOW())`,
      [
        orgId,
        body.full_name.trim(),
        body.phone ?? null,
        body.email ?? null,
        body.cpf ?? null,
        patientId,
        body.acquisition_channel ?? "triagem_online",
      ],
    );
  }

  // 3. Atualiza token para submitted
  await pool.query(
    `UPDATE patient_intake_tokens 
     SET status = 'submitted', 
         patient_id = $1, 
         form_data = $2::jsonb, 
         submitted_at = NOW() 
     WHERE id = $3`,
    [patientId, JSON.stringify(body), tokenData.id],
  );

  // 4. Se tiver lead associado, atualiza o Lead no CRM com tags
  if (tokenData.lead_id) {
    const tags = [
      body.patient_type === "recovery" ? "Recovery" : "Reabilitação",
      body.sport_activity ? `Esporte: ${body.sport_activity}` : null,
      body.neighborhood ? `Bairro: ${body.neighborhood}` : null,
    ]
      .filter(Boolean)
      .join(" | ");

    await pool.query(
      `UPDATE leads SET
          nome = $1,
          telefone = COALESCE(NULLIF($2, ''), telefone),
          interesse = COALESCE(NULLIF($3, ''), interesse),
          observacoes = COALESCE(observacoes || E'\n' || $4, $4),
          updated_at = NOW()
       WHERE id = $5`,
      [
        body.full_name.trim(),
        body.phone ?? null,
        body.main_complaint ?? (body.patient_type === "recovery" ? "Recovery Esportivo" : "Reabilitação Fisioterapêutica"),
        `[Triagem Respondida]: ${tags}`,
        tokenData.lead_id,
      ],
    );
  }

  return c.json({
    success: true,
    patient_id: patientId,
    message: "Ficha de triagem enviada com sucesso!",
  });
});

export default app;
