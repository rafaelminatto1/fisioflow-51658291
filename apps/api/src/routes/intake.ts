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
    layout?: "focus" | "classic";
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

  const queryParam = body.layout === "focus" ? "?layout=focus" : body.layout === "classic" ? "?layout=classic" : "";
  return c.json({
    data: {
      token,
      url: `/triagem/${token}${queryParam}`,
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
    neighborhood?: string;
    emergency_contact_name?: string;
    emergency_contact_phone?: string;
    patient_type: "recovery" | "reabilitacao" | "ambos";
    sport_activity?: string;
    sport_frequency?: string;
    sport_level?: string;
    target_goal?: string;
    target_goal_date?: string;
    pain_limitation_score?: number;
    pathologies?: string[];
    other_pathology?: string;
    non_orthopedic_conditions?: string[];
    medications_list?: Array<{
      name: string;
      dosage?: string;
      reason?: string;
    }>;
    allergies_list?: string[];
    surgeries_list?: Array<{
      procedure: string;
      laterality: string;
      approximate_date?: string;
    }>;
    previous_surgeries?: string;
    main_complaint?: string;
    pain_points?: Array<{
      id: string;
      view: "front" | "back";
      regionCode: string;
      regionName: string;
      x: number;
      y: number;
      intensity: number;
      painType: string;
      description?: string;
    }>;
    acquisition_channel?: string;
    layout_used?: "focus" | "classic";
    senior_mode_active?: boolean;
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

  // Formatação de cirurgias estruturadas
  let formattedSurgeries = body.previous_surgeries ?? null;
  if (Array.isArray(body.surgeries_list) && body.surgeries_list.length > 0) {
    const listStr = body.surgeries_list
      .map(
        (s) =>
          `${s.procedure} [${s.laterality === "bilateral" ? "Bilateral" : s.laterality === "esquerdo" ? "Esquerdo" : s.laterality === "direito" ? "Direito" : "Central"}]${s.approximate_date ? ` (${s.approximate_date})` : ""}`,
      )
      .join("; ");
    formattedSurgeries = listStr || formattedSurgeries;
  }

  // Formatação de medicamentos estruturados
  const formattedMedications: string[] = Array.isArray(body.medications_list)
    ? body.medications_list
        .map((m) => {
          const parts = [m.name?.trim()];
          if (m.dosage?.trim()) parts.push(`(${m.dosage.trim()})`);
          if (m.reason?.trim()) parts.push(`- ${m.reason.trim()}`);
          return parts.filter(Boolean).join(" ");
        })
        .filter((s) => s.length > 0)
    : [];

  // Formatação de alergias
  const formattedAllergies: string[] = Array.isArray(body.allergies_list)
    ? body.allergies_list.map((a) => a.trim()).filter((a) => a.length > 0)
    : [];

  // Formatação de patologias ativas (ortopédicas + não ortopédicas)
  const allPathologies: string[] = Array.from(
    new Set([
      ...(Array.isArray(body.pathologies) ? body.pathologies : []),
      ...(Array.isArray(body.non_orthopedic_conditions) ? body.non_orthopedic_conditions : []),
    ]),
  ).filter(Boolean);

  // Formatação da queixa principal e histórico clínico consolidado
  const complaintParts: string[] = [];
  if (body.main_complaint?.trim()) complaintParts.push(body.main_complaint.trim());
  if (body.pathologies?.length) complaintParts.push(`Patologias ortopédicas: ${body.pathologies.join(", ")}`);
  if (body.non_orthopedic_conditions?.length) {
    complaintParts.push(`Condições gerais: ${body.non_orthopedic_conditions.join(", ")}`);
  }
  if (formattedMedications.length > 0) {
    complaintParts.push(`Medicamentos: ${formattedMedications.join(", ")}`);
  }
  if (formattedAllergies.length > 0) {
    complaintParts.push(`Alergias: ${formattedAllergies.join(", ")}`);
  }
  if (body.other_pathology?.trim()) complaintParts.push(`Outro laudo: ${body.other_pathology.trim()}`);
  if (body.pain_limitation_score !== undefined) {
    complaintParts.push(`Limitação funcional: ${body.pain_limitation_score}/10`);
  }
  const formattedComplaint = complaintParts.length > 0 ? complaintParts.join(" | ") : null;

  // Formatação de esportes e metas com prazo
  const sportParts: string[] = [];
  if (body.sport_activity?.trim()) sportParts.push(body.sport_activity.trim());
  if (body.sport_frequency?.trim()) sportParts.push(`Freq: ${body.sport_frequency.trim()}`);
  if (body.target_goal?.trim()) {
    sportParts.push(`Meta: ${body.target_goal.trim()}${body.target_goal_date ? ` (Prazo: ${body.target_goal_date})` : ""}`);
  }
  const formattedSport = sportParts.length > 0 ? sportParts.join(" - ") : null;

  const emergencyJson =
    body.emergency_contact_name || body.emergency_contact_phone
      ? JSON.stringify({
          name: body.emergency_contact_name || "",
          phone: body.emergency_contact_phone || "",
        })
      : null;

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
          sport_activity = COALESCE($7, sport_activity),
          neighborhood = COALESCE($8, neighborhood),
          main_complaint = COALESCE($9, main_complaint),
          previous_surgeries = COALESCE($10, previous_surgeries),
          acquisition_channel = COALESCE($11, acquisition_channel),
          emergency_contact = COALESCE($12::jsonb, emergency_contact),
          medications_in_use = CASE WHEN $13::text[] IS NOT NULL AND array_length($13::text[], 1) > 0 THEN $13::text[] ELSE medications_in_use END,
          allergies_general = CASE WHEN $14::text[] IS NOT NULL AND array_length($14::text[], 1) > 0 THEN $14::text[] ELSE allergies_general END,
          pathologies_active = CASE WHEN $15::text[] IS NOT NULL AND array_length($15::text[], 1) > 0 THEN $15::text[] ELSE pathologies_active END,
          updated_at = NOW()
       WHERE id = $16 AND organization_id = $17`,
      [
        body.full_name.trim(),
        body.phone ?? null,
        body.email ?? null,
        body.cpf ?? null,
        body.birth_date ?? null,
        body.patient_type || "reabilitacao",
        formattedSport,
        body.neighborhood ?? null,
        formattedComplaint,
        formattedSurgeries,
        body.acquisition_channel ?? null,
        emergencyJson,
        formattedMedications.length > 0 ? formattedMedications : null,
        formattedAllergies.length > 0 ? formattedAllergies : null,
        allPathologies.length > 0 ? allPathologies : null,
        patientId,
        orgId,
      ],
    );
  } else {
    // Cria novo paciente
    const insPatient = await pool.query(
      `INSERT INTO patients (
          organization_id, full_name, phone, email, cpf, date_of_birth,
          patient_type, sport_activity, neighborhood, main_complaint, previous_surgeries,
          acquisition_channel, emergency_contact, medications_in_use, allergies_general, pathologies_active
       ) VALUES ($1, $2, $3, $4, $5, NULLIF($6, '')::date, $7, $8, $9, $10, $11, $12, $13::jsonb, $14, $15, $16)
       RETURNING id`,
      [
        orgId,
        body.full_name.trim(),
        body.phone ?? null,
        body.email ?? null,
        body.cpf ?? null,
        body.birth_date ?? null,
        body.patient_type || "reabilitacao",
        formattedSport,
        body.neighborhood ?? null,
        formattedComplaint,
        formattedSurgeries,
        body.acquisition_channel ?? null,
        emergencyJson,
        formattedMedications,
        formattedAllergies,
        allPathologies,
      ],
    );
    patientId = insPatient.rows[0]?.id;
  }

  // 1.1 Registra mapa de dor em `pain_maps` e `pain_map_points` se houver pontos
  if (Array.isArray(body.pain_points) && body.pain_points.length > 0 && patientId) {
    try {
      const maxIntensity = Math.max(...body.pain_points.map((p) => p.intensity || 5));
      const mainRegions = Array.from(
        new Set(body.pain_points.map((p) => p.regionName || p.regionCode)),
      ).join(", ");
      const painNotes = body.pain_points
        .map(
          (p) =>
            `${p.regionName} (${p.view === "front" ? "Frente" : "Costas"}): EVA ${p.intensity}/10 - ${p.painType}${p.description ? ` (${p.description})` : ""}`,
        )
        .join(" | ");

      const insMap = await pool.query(
        `INSERT INTO pain_maps (
            organization_id, patient_id, body_region, pain_level, notes, created_at, updated_at
         ) VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
         RETURNING id`,
        [orgId, patientId, mainRegions, maxIntensity, painNotes],
      );
      const painMapId = insMap.rows[0]?.id;

      if (painMapId) {
        for (const pt of body.pain_points) {
          await pool.query(
            `INSERT INTO pain_map_points (
                organization_id, pain_map_id, x_coordinate, y_coordinate, intensity, region, created_at
             ) VALUES ($1, $2, $3, $4, $5, $6, NOW())`,
            [
              orgId,
              painMapId,
              pt.x || 50,
              pt.y || 50,
              pt.intensity || 5,
              `${pt.regionName || pt.regionCode} (${pt.view === "front" ? "Frente" : "Costas"})`,
            ],
          );
        }
      }
    } catch (painErr) {
      console.warn("[Intake] Falha ao persistir mapa de dor relacional:", painErr);
    }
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
