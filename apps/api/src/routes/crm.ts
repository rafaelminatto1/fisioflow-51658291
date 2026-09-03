/**
 * Rotas: Domínio CRM (Leads, Histórico, Tarefas)
 *
 * GET/POST/PUT/DELETE /api/crm/leads
 * GET/POST            /api/crm/leads/:id/historico
 * GET/POST/PUT/DELETE /api/crm/tarefas
 * GET/POST            /api/crm/campanhas
 */
import { Hono } from "hono";
import { createPool } from "../lib/db";
import { requireAuth, type AuthVariables } from "../lib/auth";
import { upsertContact, logContactActivity } from "../lib/contacts";
import { summarizeEnvios } from "../lib/campaignMetrics";
import { processCampaignSend } from "../lib/campaignSender";
import { fetchCampaignAudience } from "../lib/campaignAudience";
import { AUTOMATION_TEMPLATES, type AutomationTemplateKey } from "../lib/whatsappAutomationTemplates";
import { processCrmTrigger } from "../services/crm-automation-engine";
import type { Env } from "../types/env";

function stageToLifecycle(
  estagio: string | null | undefined,
): "lead" | "mql" | "sql" | "opportunity" | "customer" | "churned" | undefined {
  switch (estagio) {
    case "aguardando":
      return "lead";
    case "em_contato":
      return "mql";
    case "avaliacao_agendada":
      return "sql";
    case "avaliacao_realizada":
      return "opportunity";
    case "efetivado":
      return "customer";
    case "nao_efetivado":
      return "churned";
    default:
      return undefined;
  }
}

const app = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

// ===== LEADS =====

app.get("/leads", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const { estagio, responsavelId, origem, limit = "500", offset = "0" } = c.req.query();

  const conditions: string[] = ["leads.organization_id = $1"];
  const params: unknown[] = [user.organizationId];

  if (estagio) {
    params.push(estagio);
    conditions.push(`leads.estagio = $${params.length}`);
  }
  if (responsavelId) {
    params.push(responsavelId);
    conditions.push(`leads.responsavel_id = $${params.length}`);
  }
  if (origem) {
    params.push(origem);
    conditions.push(`leads.origem = $${params.length}`);
  }

  // Filtro opcional por temperatura (via JOIN com contacts)
  const { score_temperature } = c.req.query();
  if (score_temperature) {
    params.push(score_temperature);
    conditions.push(
      `EXISTS (SELECT 1 FROM contacts ct WHERE ct.id = leads.contact_id AND ct.score_temperature = $${params.length})`,
    );
  }

  const limitNum = Math.min(1000, Math.max(1, parseInt(String(limit)) || 500));
  const offsetNum = Math.max(0, parseInt(String(offset)) || 0);

  params.push(limitNum, offsetNum);
  const result = await pool.query(
    `SELECT 
        leads.*, 
        ct.score AS contact_score, 
        ct.score_temperature AS contact_score_temperature,
        wc.avatar_url AS avatar_url,
        wc.username AS instagram_username,
        wc.wa_id AS contact_wa_id,
        c.channel AS channel,
        c.status AS conversation_status,
        COALESCE(leads.conversation_id, c.id) AS conversation_id,
        COALESCE(
          (SELECT COUNT(*)::int FROM wa_messages m 
            WHERE m.conversation_id = COALESCE(leads.conversation_id, c.id) 
              AND m.direction = 'inbound' 
              AND (c.last_read_at IS NULL OR m.created_at > c.last_read_at)),
          0
        ) AS unread_count,
        (SELECT m.content FROM wa_messages m 
          WHERE m.conversation_id = COALESCE(leads.conversation_id, c.id) 
            AND m.direction != 'internal' 
          ORDER BY m.created_at DESC LIMIT 1) AS last_message
       FROM leads 
       LEFT JOIN contacts ct ON ct.id = leads.contact_id
       LEFT JOIN wa_conversations c ON c.id = leads.conversation_id
       LEFT JOIN whatsapp_contacts wc ON wc.id = c.contact_id
      WHERE ${conditions.join(" AND ")}
      ORDER BY COALESCE(leads.data_ultimo_contato, leads.updated_at, leads.created_at) DESC
      LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  );
  try {
    return c.json({ data: result.rows || result });
  } catch {
    return c.json({ data: [] });
  }
});

app.post("/leads/sync-inbox", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);

  const convs = await pool.query(
    `SELECT c.id, c.contact_id, c.channel FROM wa_conversations c WHERE c.organization_id = $1`,
    [user.organizationId],
  );

  const { syncConversationToLead } = await import("../lib/whatsapp-conversations");
  let synced = 0;
  for (const conv of convs.rows) {
    await syncConversationToLead(
      pool,
      user.organizationId,
      conv.id,
      conv.contact_id,
      conv.channel || "whatsapp",
    );
    synced++;
  }

  return c.json({ data: { synced, total: convs.rows.length } });
});

app.get("/leads/:id", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const { id } = c.req.param();

  const result = await pool.query(
    `SELECT leads.*, 
            ct.score AS contact_score, 
            ct.score_temperature AS contact_score_temperature,
            wc.avatar_url AS avatar_url,
            wc.username AS instagram_username,
            wc.wa_id AS contact_wa_id,
            c.channel AS channel,
            c.status AS conversation_status,
            COALESCE(leads.conversation_id, c.id) AS conversation_id
       FROM leads
       LEFT JOIN contacts ct ON ct.id = leads.contact_id
       LEFT JOIN wa_conversations c ON c.id = leads.conversation_id
       LEFT JOIN whatsapp_contacts wc ON wc.id = c.contact_id
      WHERE leads.id = $1 AND leads.organization_id = $2`,
    [id, user.organizationId],
  );
  if (!result.rows.length) return c.json({ error: "Lead não encontrado" }, 404);
  return c.json({ data: result.rows[0] });
});

app.post("/leads", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const body = (await c.req.json()) as Record<string, unknown>;

  if (!body.nome) return c.json({ error: "nome é obrigatório" }, 400);

  const nome = String(body.nome);
  const telefone = (body.telefone as string | null) ?? null;
  const email = (body.email as string | null) ?? null;
  const origem = (body.origem as string | null) ?? null;
  const estagio = (body.estagio as string) ?? "aguardando";
  const responsavelId = (body.responsavel_id as string | null) ?? user.uid;
  const valorEstimado = Number(body.valor_estimado) || 0;

  // 1. Upsert do contact (dedup por phone/email/cpf)
  const contact = await upsertContact(pool, {
    organizationId: user.organizationId,
    nome,
    telefone,
    email,
    lifecycleStage: stageToLifecycle(estagio),
    ownerId: responsavelId,
    origem,
    sourceCampaignId: (body.source_campaign_id as string | null) ?? null,
    sourceReferralCode: (body.source_referral_code as string | null) ?? null,
  });

  // 2. Cria o lead com contact_id
  const result = await pool.query(
    `INSERT INTO leads
       (organization_id, nome, telefone, email, origem, estagio, responsavel_id,
        valor_estimado, data_primeiro_contato, data_ultimo_contato, interesse, observacoes,
        motivo_nao_efetivacao, contact_id, created_at, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,NOW(),NOW())
     RETURNING *`,
    [
      user.organizationId,
      nome,
      telefone,
      email,
      origem,
      estagio,
      responsavelId,
      valorEstimado,
      body.data_primeiro_contato ?? new Date().toISOString(),
      body.data_ultimo_contato ?? new Date().toISOString(),
      body.interesse ?? null,
      body.observacoes ?? null,
      body.motivo_nao_efetivacao ?? null,
      contact.id,
    ],
  );

  // 3. Liga primary_lead_id se o contact ainda não tem
  if (!contact.primary_lead_id) {
    await pool.query(`UPDATE contacts SET primary_lead_id = $1, updated_at = NOW() WHERE id = $2`, [
      result.rows[0].id,
      contact.id,
    ]);
  }

  await logContactActivity(pool, {
    organizationId: user.organizationId,
    contactId: contact.id,
    tipo: "lead_created",
    titulo: "Lead criado",
    refLeadId: result.rows[0].id,
    payload: { origem, estagio },
    createdBy: user.uid,
  });

  // Dispara automações (fire-and-forget — falha não bloqueia resposta)
  c.executionCtx?.waitUntil(
    processCrmTrigger(c.env, pool, user.organizationId, "lead_created", contact.id, {
      lead_id: result.rows[0].id,
      origem,
      estagio,
    }).catch((e: unknown) => console.warn("[crm] trigger lead_created:", e)),
  );

  return c.json({ data: { ...result.rows[0], contact_id: contact.id } }, 201);
});

app.put("/leads/:id", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const { id } = c.req.param();
  const body = (await c.req.json()) as Record<string, unknown>;

  const sets: string[] = ["updated_at = NOW()"];
  const params: unknown[] = [];

  if (body.nome !== undefined) {
    params.push(body.nome);
    sets.push(`nome = $${params.length}`);
  }
  if (body.telefone !== undefined) {
    params.push(body.telefone);
    sets.push(`telefone = $${params.length}`);
  }
  if (body.email !== undefined) {
    params.push(body.email);
    sets.push(`email = $${params.length}`);
  }
  if (body.origem !== undefined) {
    params.push(body.origem);
    sets.push(`origem = $${params.length}`);
  }
  if (body.estagio !== undefined) {
    params.push(body.estagio);
    sets.push(`estagio = $${params.length}`);
  }
  if (body.valor_estimado !== undefined) {
    params.push(Number(body.valor_estimado) || 0);
    sets.push(`valor_estimado = $${params.length}`);
  }
  if (body.responsavel_id !== undefined) {
    params.push(body.responsavel_id);
    sets.push(`responsavel_id = $${params.length}`);
  }
  if (body.data_primeiro_contato !== undefined) {
    params.push(body.data_primeiro_contato);
    sets.push(`data_primeiro_contato = $${params.length}`);
  }
  if (body.data_ultimo_contato !== undefined) {
    params.push(body.data_ultimo_contato);
    sets.push(`data_ultimo_contato = $${params.length}`);
  }
  if (body.interesse !== undefined) {
    params.push(body.interesse);
    sets.push(`interesse = $${params.length}`);
  }
  if (body.observacoes !== undefined) {
    params.push(body.observacoes);
    sets.push(`observacoes = $${params.length}`);
  }
  if (body.motivo_nao_efetivacao !== undefined) {
    params.push(body.motivo_nao_efetivacao);
    sets.push(`motivo_nao_efetivacao = $${params.length}`);
  }
  if (body.conversation_id !== undefined) {
    params.push(body.conversation_id);
    sets.push(`conversation_id = $${params.length}`);
  }

  params.push(id, user.organizationId);
  const result = await pool.query(
    `UPDATE leads SET ${sets.join(", ")}
     WHERE id = $${params.length - 1} AND organization_id = $${params.length}
     RETURNING *`,
    params,
  );
  if (!result.rows.length) return c.json({ error: "Lead não encontrado" }, 404);

  const lead = result.rows[0];

  // Sync no contact
  if (lead.contact_id) {
    await pool.query(
      `UPDATE contacts SET
         nome     = COALESCE(NULLIF($2,''), nome),
         telefone = COALESCE(telefone, $3),
         email    = COALESCE(email, $4),
         updated_at = NOW()
       WHERE id = $1`,
      [lead.contact_id, lead.nome, lead.telefone, lead.email],
    );
  }

  // Sincroniza estágio na conversa se houver vínculo
  if (body.estagio !== undefined && lead.conversation_id) {
    await pool.query(
      `UPDATE wa_conversations 
         SET metadata = jsonb_set(COALESCE(metadata, '{}'::jsonb), '{stage}', to_jsonb($2::text)),
             updated_at = NOW()
       WHERE id = $1`,
      [lead.conversation_id, body.estagio],
    ).catch(() => {});
  }

  // Se o estágio mudou, dispara automações stage_changed
  if (body.estagio !== undefined && lead.contact_id) {
    c.executionCtx?.waitUntil(
      processCrmTrigger(c.env, pool, user.organizationId, "stage_changed", lead.contact_id, {
        lead_id: lead.id,
        to: String(body.estagio),
      }).catch((e: unknown) => console.warn("[crm] trigger stage_changed:", e)),
    );
  }

  return c.json({ data: lead });
});

app.delete("/leads/:id", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const { id } = c.req.param();

  const check = await pool.query("SELECT id FROM leads WHERE id = $1 AND organization_id = $2", [
    id,
    user.organizationId,
  ]);
  if (!check.rows.length) return c.json({ error: "Lead não encontrado" }, 404);

  await pool.query("DELETE FROM leads WHERE id = $1", [id]);
  return c.json({ ok: true });
});

// ===== HISTORICO DO LEAD =====

app.get("/leads/:id/historico", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const { id } = c.req.param();

  const leadCheck = await pool.query(
    "SELECT id FROM leads WHERE id = $1 AND organization_id = $2",
    [id, user.organizationId],
  );
  if (!leadCheck.rows.length) return c.json({ error: "Lead não encontrado" }, 404);

  const result = await pool.query(
    "SELECT * FROM lead_historico WHERE lead_id = $1 ORDER BY created_at DESC",
    [id],
  );
  try {
    return c.json({ data: result.rows || result });
  } catch {
    return c.json({ data: [] });
  }
});

app.post("/leads/:id/historico", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const { id: leadId } = c.req.param();
  const body = (await c.req.json()) as Record<string, unknown>;

  const leadCheck = await pool.query(
    "SELECT id FROM leads WHERE id = $1 AND organization_id = $2",
    [leadId, user.organizationId],
  );
  if (!leadCheck.rows.length) return c.json({ error: "Lead não encontrado" }, 404);

  const result = await pool.query(
    `INSERT INTO lead_historico
       (organization_id, lead_id, tipo_contato, descricao, resultado,
        proximo_contato, created_by, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,NOW())
     RETURNING *`,
    [
      user.organizationId,
      leadId,
      body.tipo_contato ?? null,
      body.descricao ?? null,
      body.resultado ?? null,
      body.proximo_contato ?? null,
      user.uid,
    ],
  );
  return c.json({ data: result.rows[0] }, 201);
});

// ===== TAREFAS CRM =====

app.get("/tarefas", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const { status, responsavelId, leadId } = c.req.query();

  const conditions: string[] = ["organization_id = $1"];
  const params: unknown[] = [user.organizationId];

  if (status) {
    params.push(status);
    conditions.push(`status = $${params.length}`);
  }
  if (responsavelId) {
    params.push(responsavelId);
    conditions.push(`responsavel_id = $${params.length}`);
  }
  if (leadId) {
    params.push(leadId);
    conditions.push(`lead_id = $${params.length}`);
  }

  const result = await pool.query(
    `SELECT * FROM crm_tarefas WHERE ${conditions.join(" AND ")}
     ORDER BY due_date ASC NULLS LAST, created_at DESC`,
    params,
  );
  try {
    return c.json({ data: result.rows || result });
  } catch {
    return c.json({ data: [] });
  }
});

app.post("/tarefas", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const body = (await c.req.json()) as Record<string, unknown>;

  if (!body.titulo) return c.json({ error: "titulo é obrigatório" }, 400);

  const result = await pool.query(
    `INSERT INTO crm_tarefas
       (organization_id, titulo, descricao, status, responsavel_id, lead_id, due_date, created_at, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,NOW(),NOW())
     RETURNING *`,
    [
      user.organizationId,
      String(body.titulo),
      body.descricao ?? null,
      body.status ?? "pendente",
      body.responsavel_id ?? user.uid,
      body.lead_id ?? null,
      body.due_date ?? null,
    ],
  );
  return c.json({ data: result.rows[0] }, 201);
});

app.put("/tarefas/:id", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const { id } = c.req.param();
  const body = (await c.req.json()) as Record<string, unknown>;

  const sets: string[] = ["updated_at = NOW()"];
  const params: unknown[] = [];

  if (body.titulo !== undefined) {
    params.push(body.titulo);
    sets.push(`titulo = $${params.length}`);
  }
  if (body.descricao !== undefined) {
    params.push(body.descricao);
    sets.push(`descricao = $${params.length}`);
  }
  if (body.status !== undefined) {
    params.push(body.status);
    sets.push(`status = $${params.length}`);
  }
  if (body.responsavel_id !== undefined) {
    params.push(body.responsavel_id);
    sets.push(`responsavel_id = $${params.length}`);
  }
  if (body.lead_id !== undefined) {
    params.push(body.lead_id);
    sets.push(`lead_id = $${params.length}`);
  }
  if (body.due_date !== undefined) {
    params.push(body.due_date);
    sets.push(`due_date = $${params.length}`);
  }

  params.push(id, user.organizationId);
  const result = await pool.query(
    `UPDATE crm_tarefas SET ${sets.join(", ")}
     WHERE id = $${params.length - 1} AND organization_id = $${params.length}
     RETURNING *`,
    params,
  );
  if (!result.rows.length) return c.json({ error: "Tarefa não encontrada" }, 404);
  return c.json({ data: result.rows[0] });
});

app.delete("/tarefas/:id", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const { id } = c.req.param();

  const check = await pool.query(
    "SELECT id FROM crm_tarefas WHERE id = $1 AND organization_id = $2",
    [id, user.organizationId],
  );
  if (!check.rows.length) return c.json({ error: "Tarefa não encontrada" }, 404);

  await pool.query("DELETE FROM crm_tarefas WHERE id = $1 AND organization_id = $2", [
    id,
    user.organizationId,
  ]);
  return c.json({ ok: true });
});

// ===== CAMPANHAS CRM =====

app.get("/campanhas", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const { status, tipo, limit = "50", offset = "0" } = c.req.query();

  const conditions: string[] = ["organization_id = $1"];
  const params: unknown[] = [user.organizationId];

  if (status) {
    params.push(status);
    conditions.push(`status = $${params.length}`);
  }
  if (tipo) {
    params.push(tipo);
    conditions.push(`tipo = $${params.length}`);
  }

  params.push(Number(limit), Number(offset));
  const result = await pool.query(
    `SELECT * FROM crm_campanhas
     WHERE ${conditions.join(" AND ")}
     ORDER BY created_at DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  );
  try {
    return c.json({ data: result.rows || result });
  } catch {
    return c.json({ data: [] });
  }
});

// Prévia da audiência: quantos contatos (com telefone) receberão, por estágio.
app.post("/campanhas/audience-count", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const body = (await c.req.json().catch(() => ({}))) as {
    filtro_estagios?: unknown;
    only_engaged?: boolean;
  };
  try {
    const { count } = await fetchCampaignAudience(pool, user.organizationId, body.filtro_estagios, {
      countOnly: true,
      onlyEngaged: body.only_engaged === true,
    });
    return c.json({ data: { count } });
  } catch (err) {
    console.error("[CRM] POST /campanhas/audience-count error:", err);
    return c.json({ error: "Failed to count audience" }, 500);
  }
});

app.get("/campanhas/:id/summary", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const { id } = c.req.param();
  try {
    const owns = await pool.query(
      `SELECT id FROM crm_campanhas WHERE id = $1 AND organization_id = $2 LIMIT 1`,
      [id, user.organizationId],
    );
    if (owns.rows.length === 0) return c.json({ error: "Campanha não encontrada" }, 404);
    const envios = await pool.query(
      `SELECT status FROM crm_campanha_envios WHERE campanha_id = $1`,
      [id],
    );
    return c.json({ data: summarizeEnvios(envios.rows) });
  } catch (err) {
    console.error("[CRM] GET /campanhas/:id/summary error:", err);
    return c.json({ error: "Failed to fetch campaign summary" }, 500);
  }
});

app.post("/campanhas", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const body = (await c.req.json()) as Record<string, unknown>;

  if (!body.nome || !body.tipo) {
    return c.json({ error: "nome e tipo são obrigatórios" }, 400);
  }

  const patientIds = Array.isArray(body.patient_ids)
    ? body.patient_ids.map((id) => String(id))
    : [];

  // Disparo real de WhatsApp exige um template APROVADO (template_key). Sem ele, a
  // campanha continua log-only (comportamento antigo).
  const templateKey = typeof body.template_key === "string" ? body.template_key : null;
  if (body.tipo === "whatsapp" && templateKey && !AUTOMATION_TEMPLATES[templateKey as AutomationTemplateKey]) {
    return c.json({ error: "template_key inválido (use um template aprovado)" }, 400);
  }
  const isRealWhatsApp = body.tipo === "whatsapp" && !!templateKey;
  const scheduledAt =
    typeof body.agendada_em === "string" && new Date(body.agendada_em).getTime() > Date.now()
      ? body.agendada_em
      : null;

  // Envio real é orientado a CONTATO: resolve a audiência (leads/contatos com
  // telefone) pelo mesmo filtro de estágio, cobrindo leads que ainda não são
  // pacientes. Campanhas log-only continuam por patient_ids.
  const audience = isRealWhatsApp
    ? (
        await fetchCampaignAudience(pool, user.organizationId, body.filtro_estagios, {
          onlyEngaged: body.only_engaged === true,
        })
      ).rows
    : [];
  const totalDestinatarios = isRealWhatsApp ? audience.length : patientIds.length;

  const status = isRealWhatsApp
    ? scheduledAt
      ? "agendada"
      : "enviando"
    : (body.status ?? "concluida");
  const envioStatus = isRealWhatsApp ? "pendente" : "enviado";

  const result = await pool.query(
    `INSERT INTO crm_campanhas
       (organization_id, created_by, nome, tipo, conteudo, status, total_destinatarios,
        total_enviados, agendada_em, concluida_em, template_key, created_at, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,NOW(),NOW())
     RETURNING *`,
    [
      user.organizationId,
      user.uid,
      String(body.nome),
      String(body.tipo),
      body.conteudo ?? null,
      status,
      totalDestinatarios,
      isRealWhatsApp ? 0 : patientIds.length,
      scheduledAt,
      isRealWhatsApp ? null : (body.concluida_em ?? new Date().toISOString()),
      templateKey,
    ],
  );

  const campaign = result.rows[0] as { id: string };

  if (isRealWhatsApp) {
    for (const r of audience) {
      await pool.query(
        `INSERT INTO crm_campanha_envios
           (campanha_id, contact_id, patient_id, phone, canal, status, created_at)
         VALUES ($1,$2,$3,$4,'whatsapp','pendente',NOW())`,
        [campaign.id, r.contact_id, r.patient_id, r.phone],
      );
    }
  } else {
    for (const patientId of patientIds) {
      await pool.query(
        `INSERT INTO crm_campanha_envios
           (campanha_id, patient_id, canal, status, enviado_em, created_at)
         VALUES ($1,$2,$3,$4,$5,NOW())`,
        [
          campaign.id,
          patientId,
          body.tipo ?? null,
          envioStatus,
          body.concluida_em ?? new Date().toISOString(),
        ],
      );
    }
  }

  // Envio imediato (não agendado) roda em segundo plano.
  if (isRealWhatsApp && !scheduledAt) {
    c.executionCtx.waitUntil(
      processCampaignSend(pool, c.env, campaign.id).catch((e) =>
        console.error("[CRM] processCampaignSend falhou:", e),
      ),
    );
  }

  return c.json({ data: result.rows[0] }, 201);
});

app.put("/campanhas/:id", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const { id } = c.req.param();
  const body = (await c.req.json()) as Record<string, unknown>;

  const sets: string[] = ["updated_at = NOW()"];
  const values: unknown[] = [];
  const assign = (column: string, value: unknown) => {
    values.push(value);
    sets.push(`${column} = $${values.length}`);
  };

  if (body.nome !== undefined) assign("nome", body.nome || null);
  if (body.tipo !== undefined) assign("tipo", body.tipo || null);
  if (body.conteudo !== undefined) assign("conteudo", body.conteudo || null);
  if (body.status !== undefined) assign("status", body.status || null);
  if (body.total_destinatarios !== undefined)
    assign("total_destinatarios", Number(body.total_destinatarios) || 0);
  if (body.total_enviados !== undefined) assign("total_enviados", Number(body.total_enviados) || 0);
  if (body.agendada_em !== undefined) assign("agendada_em", body.agendada_em || null);
  if (body.concluida_em !== undefined) assign("concluida_em", body.concluida_em || null);

  values.push(id, user.organizationId);
  const result = await pool.query(
    `
      UPDATE crm_campanhas
      SET ${sets.join(", ")}
      WHERE id = $${values.length - 1} AND organization_id = $${values.length}
      RETURNING *
    `,
    values,
  );

  if (!result.rows.length) return c.json({ error: "Campanha não encontrada" }, 404);
  return c.json({ data: result.rows[0] });
});

app.delete("/campanhas/:id", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const { id } = c.req.param();
  await pool.query("DELETE FROM crm_campanhas WHERE id = $1 AND organization_id = $2", [
    id,
    user.organizationId,
  ]);
  return c.json({ ok: true });
});

export { app as crmRoutes };
