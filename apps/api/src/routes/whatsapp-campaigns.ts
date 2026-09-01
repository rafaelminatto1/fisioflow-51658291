import { Hono } from "hono";
import { createPool } from "../lib/db";
import { requireAuth, type AuthUser } from "../lib/auth";
import type { Env } from "../types/env";
import { writeEvent } from "../lib/analytics";
import { broadcastToOrg } from "../lib/realtime";
import { resolveOrCreateContact } from "../lib/whatsapp-identity";
import { findOrCreateConversation, addMessage } from "../lib/whatsapp-conversations";
import { mapMessageRow } from "./whatsapp-inbox";
import { DEFAULT_TEMPLATES } from "./whatsapp";

interface CampaignStatus {
  id: string;
  name: string;
  description: string | null;
  template_key: string;
  template_name: string;
  template_variables: Record<string, unknown>;
  source_type: "csv" | "filtered" | "manual";
  source_config: Record<string, unknown>;
  status: "draft" | "queued" | "processing" | "completed" | "failed" | "paused" | "cancelled";
  total_recipients: number;
  sent_count: number;
  failed_count: number;
  pending_count: number;
  rate_limit_per_second: number;
  batch_size: number;
  scheduled_at: string | null;
  started_at: string | null;
  completed_at: string | null;
  paused_at: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

type CampaignRecipient = {
  id: string;
  campaign_id: string;
  organization_id: string;
  patient_id: string | null;
  phone_e164: string;
  variables: Record<string, unknown>;
  status: "pending" | "queued" | "sent" | "delivered" | "read" | "failed" | "skipped_opt_out";
  meta_message_id: string | null;
  meta_status_code: number | null;
  error_message: string | null;
  queued_at: string | null;
  sent_at: string | null;
  delivered_at: string | null;
  read_at: string | null;
  failed_at: string | null;
  batch_index: number;
  retry_count: number;
};

const app = new Hono<{ Bindings: Env; Variables: { user: AuthUser } }>();

const MAX_CSV_ROWS = 10_000;
const DEFAULT_RATE_LIMIT = 80;
const DEFAULT_BATCH_SIZE = 50;
const MAX_BATCH_SIZE = 200;
const RETRY_MAX_ATTEMPTS = 3;

export function normalizePhoneE164(raw: string, defaultDdi = "55"): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("00")) return "+" + digits.slice(2);
  if (digits.length >= 12 && digits.startsWith("55")) return "+" + digits;
  return "+" + defaultDdi + digits;
}

export function validateCampaignName(name: string): { valid: boolean; error?: string } {
  if (!name || name.trim().length === 0) {
    return { valid: false, error: "Nome da campanha é obrigatório" };
  }
  if (name.trim().length < 2) {
    return { valid: false, error: "Nome da campanha deve ter pelo menos 2 caracteres" };
  }
  if (name.length > 100) {
    return { valid: false, error: "Nome da campanha deve ter no máximo 100 caracteres" };
  }
  return { valid: true };
}

const getStoredTemplates = (settings: Record<string, unknown>) => {
  const rawTemplates = settings.whatsapp_templates;
  if (Array.isArray(rawTemplates) && rawTemplates.length > 0) {
    return [...(rawTemplates as Array<Record<string, unknown>>)];
  }
  return DEFAULT_TEMPLATES.map((template) => ({ ...template }));
};

app.get("/", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);

  const statusFilter = c.req.query("status");
  const conditions = ["organization_id = $1"];
  const params: unknown[] = [user.organizationId];

  if (statusFilter) {
    params.push(statusFilter);
    conditions.push(`status = $${params.length}`);
  }

  const result = await pool.query(
    `SELECT * FROM whatsapp_campaigns
     WHERE ${conditions.join(" AND ")}
     ORDER BY created_at DESC`,
    params,
  );

  const campaigns: CampaignStatus[] = result.rows;

  return c.json({ data: campaigns });
});

app.post("/", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);

  const body = (await c.req.json()) as {
    name: string;
    description?: string;
    template_key: string;
    template_variables?: Record<string, unknown>;
    source_type: "csv" | "filtered" | "manual";
    source_config: Record<string, unknown>;
    rate_limit_per_second?: number;
    batch_size?: number;
    scheduled_at?: string;
  };

  const {
    name,
    description,
    template_key,
    template_variables = {},
    source_type,
    source_config,
    rate_limit_per_second = DEFAULT_RATE_LIMIT,
    batch_size = DEFAULT_BATCH_SIZE,
    scheduled_at,
  } = body;

  if (!name || !template_key || !source_type) {
    return c.json({ error: "name, template_key e source_type são obrigatórios" }, 400);
  }

  if (source_type !== "csv" && source_type !== "filtered" && source_type !== "manual") {
    return c.json({ error: "source_type inválido" }, 400);
  }

  const result = await pool.query(
    `INSERT INTO whatsapp_campaigns (
       organization_id, name, description, template_key, template_variables,
       source_type, source_config, rate_limit_per_second, batch_size,
       scheduled_at, created_by, created_at, updated_at
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW(), NOW())
     RETURNING *`,
    [
      user.organizationId,
      name,
      description ?? null,
      template_key,
      JSON.stringify(template_variables),
      source_type,
      JSON.stringify(source_config || {}),
      rate_limit_per_second,
      batch_size,
      scheduled_at ? new Date(scheduled_at).toISOString() : null,
      user.uid,
    ],
  );

  const campaign = result.rows[0];

  writeEvent(c.env, {
    orgId: user.organizationId,
    event: "whatsapp_campaign_created",
    route: "whatsapp-campaigns",
    method: "POST",
  });

  return c.json({ data: campaign }, 201);
});

app.get("/:id", requireAuth, async (c) => {
  const user = c.get("user");
  const { id } = c.req.param();
  const pool = await createPool(c.env);

  const result = await pool.query(
    `SELECT * FROM whatsapp_campaigns
     WHERE id = $1::uuid AND organization_id = $2`,
    [id, user.organizationId],
  );

  if (result.rows.length === 0) {
    return c.json({ error: "Campanha não encontrada" }, 404);
  }

  const campaign = result.rows[0];

  const recipientsResult = await pool.query(
    `SELECT
       status,
       COUNT(*) as count
     FROM whatsapp_campaign_recipients
     WHERE campaign_id = $1
     GROUP BY status`,
    [campaign.id],
  );

  const statusCounts: Record<string, number> = {};
  for (const row of recipientsResult.rows) {
    statusCounts[row.status] = Number(row.count);
  }

  const errorSamples = await pool.query(
    `SELECT id, phone_e164, status, error_message, failed_at
     FROM whatsapp_campaign_recipients
     WHERE campaign_id = $1 AND status IN ('failed', 'skipped_opt_out')
     ORDER BY failed_at DESC
     LIMIT 10`,
    [campaign.id],
  );

   return c.json({
    data: {
      ...campaign,
      status_counts: statusCounts,
      error_samples: errorSamples.rows,
    },
  });
});

app.patch("/:id", requireAuth, async (c) => {
  const user = c.get("user");
  const { id } = c.req.param();
  const pool = await createPool(c.env);

  const body = (await c.req.json()) as Partial<{
    name: string;
    description: string;
    status: string;
    scheduled_at: string | null;
    rate_limit_per_second: number;
    batch_size: number;
  }>;

  const validStatuses = ["draft", "queued", "processing", "completed", "failed", "paused", "cancelled"];
  if (body.status && !validStatuses.includes(body.status)) {
    return c.json({ error: "status inválido" }, 400);
  }

  const sets: string[] = [];
  const params: unknown[] = [id, user.organizationId];
  let idx = 3;

  if (body.name !== undefined) {
    sets.push(`name = $${idx++}`);
    params.push(body.name);
  }
  if (body.description !== undefined) {
    sets.push(`description = $${idx++}`);
    params.push(body.description ?? null);
  }
  if (body.status !== undefined) {
    sets.push(`status = $${idx++}`);
    params.push(body.status);
  }
  if (body.scheduled_at !== undefined) {
    sets.push(`scheduled_at = $${idx++}`);
    params.push(body.scheduled_at ? new Date(body.scheduled_at).toISOString() : null);
  }
  if (body.rate_limit_per_second !== undefined) {
    sets.push(`rate_limit_per_second = $${idx++}`);
    params.push(body.rate_limit_per_second);
  }
  if (body.batch_size !== undefined) {
    sets.push(`batch_size = $${idx++}`);
    params.push(body.batch_size);
  }

  sets.push(`updated_at = NOW()`);

  if (sets.length === 1) {
    return c.json({ error: "Nenhum campo para atualizar" }, 400);
  }

  const result = await pool.query(
    `UPDATE whatsapp_campaigns
     SET ${sets.join(", ")}
     WHERE id = $1::uuid AND organization_id = $2
     RETURNING *`,
    params,
  );

  if (result.rows.length === 0) {
    return c.json({ error: "Campanha não encontrada" }, 404);
  }

  return c.json({ data: result.rows[0] });
});

app.delete("/:id", requireAuth, async (c) => {
  const user = c.get("user");
  const { id } = c.req.param();
  const pool = await createPool(c.env);

  const result = await pool.query(
    `DELETE FROM whatsapp_campaigns
     WHERE id = $1::uuid AND organization_id = $2 AND status IN ('draft', 'paused')
     RETURNING id, status`,
    [id, user.organizationId],
  );

  if (result.rows.length === 0) {
    return c.json(
      { error: "Campanha não encontrada ou não pode ser deletada (deve ser draft ou paused)" },
      404,
    );
  }

  writeEvent(c.env, {
    orgId: user.organizationId,
    event: "whatsapp_campaign_deleted",
    route: "whatsapp-campaigns",
    method: "DELETE",
  });

  return c.json({ data: { ok: true } });
});

app.post("/:id/send", requireAuth, async (c) => {
  const user = c.get("user");
  const { id } = c.req.param();
  const pool = await createPool(c.env);

  const campaignResult = await pool.query(
    `SELECT * FROM whatsapp_campaigns WHERE id = $1::uuid AND organization_id = $2`,
    [id, user.organizationId],
  );

  if (campaignResult.rows.length === 0) {
    return c.json({ error: "Campanha não encontrada" }, 404);
  }

  const campaign = campaignResult.rows[0];

  if (campaign.status !== "draft" && campaign.status !== "paused") {
    return c.json(
      { error: `Campanha não pode ser iniciada (status: ${campaign.status})` },
      409,
    );
  }

  // Validar template
  const settings = await (async () => {
    const res = await pool.query(`SELECT settings FROM organizations WHERE id = $1 LIMIT 1`, [
      user.organizationId,
    ]);
    return (res.rows[0]?.settings as Record<string, unknown>) ?? {};
  })();

  const templates = getStoredTemplates(settings);

  const template =
    typeof campaign.template_key === "string" && campaign.template_key.startsWith("local_")
      ? { status: "ACTIVE", name: campaign.template_key }
      : templates.find((t: Record<string, unknown>) => {
          const tk = String(t.template_key ?? t.id ?? "");
          return tk === campaign.template_key;
        });

  if (!template) {
    return c.json({ error: "Template não encontrado" }, 404);
  }

  const t = template as Record<string, unknown>;
  const templateStatus = String(t.status || t.state || "ACTIVE").toUpperCase();

  if (templateStatus === "DRAFT") {
    return c.json(
      { error: "Template em status DRAFT não pode ser usado. Aprove em Meta Business Manager." },
      409,
    );
  }

  // Verificar se há destinatários
  const countResult = await pool.query(
    `SELECT COUNT(*) as total FROM whatsapp_campaign_recipients WHERE campaign_id = $1`,
    [campaign.id],
  );
  const total = Number(countResult.rows[0]?.total ?? 0);

  if (total === 0) {
    return c.json({ error: "Campanha não possui destinatários" }, 400);
  }

  // Atualizar status
  const nextState = campaign.scheduled_at && new Date(campaign.scheduled_at) > new Date()
    ? "queued"
    : "processing";

  await pool.query(
    `UPDATE whatsapp_campaigns
     SET status = $1, started_at = NOW(), updated_at = NOW()
     WHERE id = $2::uuid AND organization_id = $3`,
    [nextState, campaign.id, user.organizationId],
  );

  // Enfileirar processamento
  await c.env.BACKGROUND_QUEUE.send(
    {
      type: "SEND_WHATSAPP_CAMPAIGN",
      payload: {
        campaignId: campaign.id,
        organizationId: user.organizationId,
      },
    },
    {
      delaySeconds: 1,
    },
  );

  writeEvent(c.env, {
    orgId: user.organizationId,
    event: "whatsapp_campaign_started",
    route: `whatsapp-campaigns/${campaign.id}/send`,
    method: "POST",
  });

  return c.json({
    data: {
      ...campaign,
      status: nextState,
      total_recipients: total,
    },
  });
});

app.post("/:id/validate", requireAuth, async (c) => {
  const user = c.get("user");
  const { id } = c.req.param();
  const pool = await createPool(c.env);

  const templateResult = await pool.query(
    `SELECT template_key, template_variables, source_type, source_config
     FROM whatsapp_campaigns
     WHERE id = $1::uuid AND organization_id = $2`,
    [id, user.organizationId],
  );

  if (templateResult.rows.length === 0) {
    return c.json({ error: "Campanha não encontrada" }, 404);
  }

  const campaign = templateResult.rows[0];
  const templateVariables: string[] = Array.isArray(campaign.template_variables)
    ? campaign.template_variables as string[]
    : [];

  // Verificar opt-out para cada telefone
  const optOutResult = await pool.query(
    `SELECT DISTINCT wcr.phone_e164
     FROM whatsapp_campaign_recipients wcr
     LEFT JOIN wa_opt_in_out o ON o.org_id = wcr.organization_id AND o.contact_id = wcr.patient_id
     WHERE wcr.campaign_id = $1::uuid AND o.type = 'opt_out'`,
    [campaign.id],
  );

  const optedOutPhones = optOutResult.rows.map((r) => r.phone_e164);

  // Verificar variáveis faltando
  const missingVarsResult = await pool.query(
    `SELECT id, phone_e164, variables
     FROM whatsapp_campaign_recipients
     WHERE campaign_id = $1::uuid
       AND (
         variables IS NULL OR
         ${templateVariables.length > 0
           ? templateVariables.map((v) => `variables->>'${v}' IS NULL`).join(" OR ")
           : "FALSE"}
       )`,
    [campaign.id],
  );

  return c.json({
    data: {
      valid: optedOutPhones.length === 0 && missingVarsResult.rows.length === 0,
      opted_out_count: optedOutPhones.length,
      missing_variables_count: missingVarsResult.rows.length,
      missing_variables_sample: missingVarsResult.rows.slice(0, 5).map((r) => ({
        id: r.id,
        phone_e164: r.phone_e164,
        variables: r.variables,
      })),
    },
  });
});

app.get("/:id/recipients", requireAuth, async (c) => {
  const user = c.get("user");
  const { id } = c.req.param();
  const pool = await createPool(c.env);

  // Verificar que a campanha pertence à org
  const campaignCheck = await pool.query(
    `SELECT id FROM whatsapp_campaigns WHERE id = $1::uuid AND organization_id = $2`,
    [id, user.organizationId],
  );

  if (campaignCheck.rows.length === 0) {
    return c.json({ error: "Campanha não encontrada" }, 404);
  }

  const { status, limit = "100", offset = "0" } = c.req.query();

  const conditions = ["campaign_id = $1"];
  const params: unknown[] = [id];

  if (status) {
    params.push(status);
    conditions.push(`status = $${params.length}`);
  }

  params.push(Number(limit), Number(offset));

  const result = await pool.query(
    `SELECT * FROM whatsapp_campaign_recipients
     WHERE ${conditions.join(" AND ")}
     ORDER BY batch_index ASC, created_at ASC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  );

  const campaignRecipients: CampaignRecipient[] = result.rows;

  return c.json({ data: campaignRecipients });
});

app.post("/:id/recipients/retry-failed", requireAuth, async (c) => {
  const user = c.get("user");
  const { id } = c.req.param();
  const pool = await createPool(c.env);

  const campaignCheck = await pool.query(
    `SELECT id, status FROM whatsapp_campaigns WHERE id = $1::uuid AND organization_id = $2`,
    [id, user.organizationId],
  );

  if (campaignCheck.rows.length === 0) {
    return c.json({ error: "Campanha não encontrada" }, 404);
  }

  const campaign = campaignCheck.rows[0];

  if (!["processing", "paused", "failed"].includes(campaign.status)) {
    return c.json(
      { error: `Não é possível reenviar falhas (status: ${campaign.status})` },
      409,
    );
  }

  // Reset failed recipients to pending
  const result = await pool.query(
    `UPDATE whatsapp_campaign_recipients
     SET status = 'pending', error_message = NULL, sent_at = NULL, failed_at = NULL,
         retry_count = 0
     WHERE campaign_id = $1::uuid
       AND status IN ('failed', 'skipped_opt_out')
       AND retry_count < $2
     RETURNING id`,
    [campaign.id, RETRY_MAX_ATTEMPTS],
  );

  const retriedCount = Number(result.rowCount ?? 0);

  if (retriedCount > 0) {
    // Re-enqueue
    await c.env.BACKGROUND_QUEUE.send(
      {
        type: "SEND_WHATSAPP_CAMPAIGN_BATCH",
        payload: {
          campaignId: campaign.id,
          organizationId: user.organizationId,
          retryFailed: true,
        },
      },
      { delaySeconds: 1 },
    );
  }

  writeEvent(c.env, {
    orgId: user.organizationId,
    event: "whatsapp_campaign_retry_failed",
    route: `whatsapp-campaigns/${id}/recipients/retry-failed`,
    method: "POST",
  });

  return c.json({
    data: {
      retried: retriedCount,
      campaign_status: campaign.status,
    },
  });
});

app.get("/:id/analytics", requireAuth, async (c) => {
  const user = c.get("user");
  const { id } = c.req.param();
  const pool = await createPool(c.env);

  const campaignCheck = await pool.query(
    `SELECT id FROM whatsapp_campaigns WHERE id = $1::uuid AND organization_id = $2`,
    [id, user.organizationId],
  );

  if (campaignCheck.rows.length === 0) {
    return c.json({ error: "Campanha não encontrada" }, 404);
  }

  const statsResult = await pool.query(
    `SELECT
       COUNT(*) as total,
       COUNT(*) FILTER (WHERE status IN ('sent', 'delivered', 'read', 'queued')) as sent,
       COUNT(*) FILTER (WHERE status = 'delivered') as delivered,
       COUNT(*) FILTER (WHERE status = 'read') as read_count,
       COUNT(*) FILTER (WHERE status = 'failed') as failed,
       COUNT(*) FILTER (WHERE status = 'skipped_opt_out') as skipped,
       COUNT(*) FILTER (WHERE status = 'pending') as pending,
       AVG(EXTRACT(EPOCH FROM (sent_at - queued_at))) as avg_send_delay_seconds,
       AVG(EXTRACT(EPOCH FROM (delivered_at - sent_at))) as avg_delivery_seconds
     FROM whatsapp_campaign_recipients
     WHERE campaign_id = $1::uuid`,
    [id],
  );

  const stats = statsResult.rows[0];

  return c.json({
    data: {
      total: Number(stats.total),
      sent: Number(stats.sent),
      delivered: Number(stats.delivered),
      read: Number(stats.read_count),
      failed: Number(stats.failed),
      skipped: Number(stats.skipped),
      pending: Number(stats.pending),
      avg_send_delay_seconds: stats.avg_send_delay_seconds,
      avg_delivery_seconds: stats.avg_delivery_seconds,
    },
  });
});

// ===== Otimização C: Preview Streaming - Endpoint rápido de estatísticas =====
app.get("/:id/preview/stats", requireAuth, async (c) => {
  const user = c.get("user");
  const { id } = c.req.param();
  const pool = await createPool(c.env);

  const campaignCheck = await pool.query(
    `SELECT id, rate_limit_per_second FROM whatsapp_campaigns WHERE id = $1::uuid AND organization_id = $2`,
    [id, user.organizationId],
  );

  if (campaignCheck.rows.length === 0) {
    return c.json({ error: "Campanha não encontrada" }, 404);
  }

  const campaign = campaignCheck.rows[0];
  const rateLimit = Number(campaign.rate_limit_per_second ?? 80);

  // Contar apenas válidos sem trazer dados completos
  const countResult = await pool.query(
    `SELECT status, COUNT(*) as count
     FROM whatsapp_campaign_recipients
     WHERE campaign_id = $1::uuid
     GROUP BY status`,
    [id],
  );

  const statusCounts: Record<string, number> = {};
  for (const row of countResult.rows) {
    statusCounts[row.status] = Number(row.count);
  }

  const total = Object.values(statusCounts).reduce((a, b) => a + b, 0);
  const valid = statusCounts.valid ?? 0;
  const estimatedCost = valid * 0.01; // R$ 0,01/msg
  const estimatedTime = Math.ceil((valid / rateLimit) / 60); // minutos a rateLimit msg/s

  return c.json({
    data: {
      valid,
      total,
      estimatedCost,
      estimatedTimeMinutes: estimatedTime,
      completionPercent: total > 0 ? Math.round((valid / total) * 100) : 0,
      statusCounts,
    },
  });
});

app.get("/templates", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);

  const settings = await (async () => {
    const res = await pool.query(`SELECT settings FROM organizations WHERE id = $1 LIMIT 1`, [
      user.organizationId,
    ]);
    return (res.rows[0]?.settings as Record<string, unknown>) ?? {};
  })();

  const templates = getStoredTemplates(settings).map((template: Record<string, unknown>) => ({
    id: template.id ?? template.template_key ?? template.name,
    name: template.name ?? template.template_key ?? "Template sem nome",
    template_key: template.template_key ?? template.id,
    content: (template.body ?? template.content ?? "") as string,
    variables: Array.isArray(template.variables)
      ? (template.variables as string[])
      : Array.from(
          (String(template.body ?? template.content ?? "").matchAll(/\{\{([^}]+)\}\}/g))
        ).map((m: RegExpMatchArray) => m[1]?.trim()).filter(Boolean),
    category: (template.category ?? "general") as string,
    status: (template.status ?? template.state ?? "ativo") as string,
    language: (template.language ?? "pt_BR") as string,
  }));

  return c.json({ data: templates });
});

app.get("/templates/live", requireAuth, async (c) => {
  if (!c.env.WHATSAPP_BUSINESS_ACCOUNT_ID || !c.env.WHATSAPP_ACCESS_TOKEN) {
    return c.json({ data: [] });
  }

  try {
    const metaRes = await fetch(
      `https://graph.facebook.com/v25.0/${c.env.WHATSAPP_BUSINESS_ACCOUNT_ID}/message_templates?access_token=${c.env.WHATSAPP_ACCESS_TOKEN}`,
    );

    const metaData = (await metaRes.json()) as {
      data?: Array<{
        id: string;
        name: string;
        status: string;
        category: string;
        language: string;
        components?: Array<{ type: string; format?: string; text?: string; example?: { body_text?: string[][] } }>;
      }>;
    };

    const templates = (metaData.data ?? []).map((t) => {
      const bodyComponent = t.components?.find((c) => c.type === "BODY");
      const content = bodyComponent?.text ?? "";
      const variables = content
        ? Array.from(content.matchAll(/\{\{(\d+)\}\}/g))
            .map((m) => `var${m[1]}`)
            .filter((v, i, arr) => arr.indexOf(v) === i)
        : [];

      return {
        id: t.id,
        name: t.name,
        template_key: t.name,
        content,
        variables,
        category: t.category,
        status: t.status === "APPROVED" ? "ativo" : t.status.toLowerCase(),
        language: t.language,
        is_local: false,
      };
    });

    return c.json({ data: templates });
  } catch (err) {
    console.error("[WhatsApp Campaigns] Error fetching live templates:", err);
    return c.json({ data: [] });
  }
});

app.get("/templates/:id", requireAuth, async (c) => {
  const user = c.get("user");
  const { id } = c.req.param();
  const pool = await createPool(c.env);

  const settings = await (async () => {
    const res = await pool.query(`SELECT settings FROM organizations WHERE id = $1 LIMIT 1`, [
      user.organizationId,
    ]);
    return (res.rows[0]?.settings as Record<string, unknown>) ?? {};
  })();

  const templates = getStoredTemplates(settings);
  const template = templates.find((t: Record<string, unknown>) => {
    const tId = String(t.id ?? t.template_key ?? t.name ?? "");
    return tId === id;
  });

  if (!template) {
    return c.json({ error: "Template não encontrado" }, 404);
  }

  const t = template as Record<string, unknown>;
  const normalized = {
    id: t.id ?? t.template_key ?? t.name ?? "unknown",
    name: t.name ?? t.template_key ?? "Template sem nome",
    template_key: t.template_key ?? t.id,
    content: String(t.body ?? t.content ?? ""),
    variables: Array.isArray(t.variables)
      ? (t.variables as string[])
      : Array.from(
          String(t.body ?? t.content ?? "").matchAll(/\{\{([^}]+)\}\}/g)
        ).map((m: RegExpMatchArray) => m[1]?.trim()).filter(Boolean),
    category: String(t.category ?? "general"),
    status: String(t.status ?? t.state ?? "ativo"),
    language: String(t.language ?? "pt_BR"),
    is_local: Boolean(t.isLocal) || Boolean(t.localOnly),
    created_at: t.created_at ?? t.createdAt,
    updated_at: t.updated_at ?? t.updatedAt,
  };

  return c.json({ data: normalized });
});

app.post("/send-single", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const body = (await c.req.json()) as {
    phone: string;
    template_name: string;
    language?: string;
    variables?: Record<string, string> | string[];
    header_media_id?: string;
    header_media_url?: string;
    header_type?: "video" | "image" | "document";
    name?: string;
    template_text?: string;
    buttons?: Array<{ type?: string; title?: string; text?: string }>;
  };

  if (!body.phone || !body.template_name) {
    return c.json({ error: "phone e template_name são obrigatórios" }, 400);
  }

  const phoneId = c.env.WHATSAPP_PHONE_NUMBER_ID;
  const token = c.env.WHATSAPP_ACCESS_TOKEN;

  if (!phoneId || !token) {
    return c.json({ error: "Credenciais do WhatsApp não configuradas" }, 503);
  }

  const normalizedPhone = normalizePhoneE164(body.phone).replace(/\D/g, "");

  const components: Array<Record<string, unknown>> = [];

  // Header media se houver
  if (body.header_media_id || body.header_media_url) {
    const hType = body.header_type || "video";
    const mediaObj: Record<string, unknown> = body.header_media_id
      ? { id: body.header_media_id }
      : { link: body.header_media_url };
    components.push({
      type: "header",
      parameters: [{ type: hType, [hType]: mediaObj }],
    });
  }

  // Body parameters se houver variáveis
  const varList = body.variables
    ? Array.isArray(body.variables)
      ? body.variables
      : Object.values(body.variables)
    : [];

  if (varList.length > 0) {
    components.push({
      type: "body",
      parameters: varList.map((val) => ({ type: "text", text: String(val) })),
    });
  }

  const payload = {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: normalizedPhone,
    type: "template",
    template: {
      name: body.template_name,
      language: { code: body.language || "pt_BR" },
      ...(components.length > 0 ? { components } : {}),
    },
  };

  try {
    const metaRes = await fetch(`https://graph.facebook.com/v25.0/${phoneId}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const metaData = (await metaRes.json()) as Record<string, unknown>;
    if (!metaRes.ok) {
      return c.json(
        { error: "Erro no envio pelo WhatsApp", details: metaData },
        metaRes.status as 400 | 401 | 403 | 404 | 422 | 500,
      );
    }

    const metaMessageId = ((metaData.messages as Array<Record<string, unknown>>)?.[0]?.id as string) || undefined;

    // Persiste mensagem na conversa no CRM para exibir no histórico
    try {
      const contact = await resolveOrCreateContact(
        pool,
        user.organizationId,
        normalizedPhone,
        null,
        null,
        null,
        body.name || null,
        null,
      );

      if (body.name && (!contact.display_name || contact.display_name === normalizedPhone)) {
        await pool.query(
          `UPDATE whatsapp_contacts SET display_name = $1, updated_at = NOW() WHERE id = $2`,
          [body.name, contact.id],
        );
      }

      const conv = await findOrCreateConversation(pool, user.organizationId, contact.id, "whatsapp");

      // Monta texto com variáveis interpoladas
      let rawContentText = body.template_text || "";
      if (!rawContentText && body.template_name === "juventus_reativacao_recovery") {
        rawContentText = `Olá, {{1}}! 🏃💨 Tudo bem?\nVimos que você participou do evento Corrida Juventus! 🏅\nComo estão as suas pernas e recuperação?\nPreparamos uma sessão exclusiva de Recovery e Avaliação Biomecânica para você voltar aos treinos com o máximo de performance e sem dores.\nClique no botão abaixo para garantir sua vaga com condição especial!`;
      }

      let interpolatedText = rawContentText;
      varList.forEach((val, idx) => {
        interpolatedText = interpolatedText.replace(new RegExp(`\\{\\{${idx + 1}\\}\\}`, "g"), String(val));
      });

      const buttons = body.buttons || (body.template_name === "juventus_reativacao_recovery"
        ? [{ type: "quick_reply", title: "Quero agendar!" }]
        : []);

      const savedMsg = await addMessage(
        pool,
        conv.id,
        user.organizationId,
        contact.id,
        "outbound",
        "system",
        user.uid || "system",
        "template",
        interpolatedText || `[Modelo: ${body.template_name}]`,
        metaMessageId,
        {
          templateName: body.template_name,
          mediaUrl: body.header_media_url || (body.header_media_id ? "https://media.moocafisio.com.br/recovery.mp4" : undefined),
          mediaType: body.header_type || (body.header_media_id ? "video" : undefined),
          status: "sent",
          metadata: {
            template_name: body.template_name,
            language: body.language || "pt_BR",
            variables: body.variables,
            buttons,
            header_type: body.header_type || (body.header_media_id ? "video" : undefined),
            header_media_id: body.header_media_id,
            header_media_url: body.header_media_url,
          },
        },
      );

      const templateName = body.template_name || "";
      const isEvento = Boolean(
        templateName &&
          /evento|juventus|corrida|torneio|maratona|recovery|reativacao|workshop/i.test(
            templateName,
          ),
      );
      const source = isEvento ? "Template de Evento" : "Template WhatsApp";
      const campaignName =
        templateName === "juventus_reativacao_recovery"
          ? "Evento Juventus (Recovery)"
          : templateName === "eventos_realizados_reativacao"
            ? "Reativação de Eventos"
            : templateName;

      await pool.query(
        `UPDATE wa_conversations
         SET metadata = jsonb_set(
           jsonb_set(COALESCE(metadata, '{}'::jsonb), '{source}', to_jsonb($2::text), true),
           '{campaign}', to_jsonb($3::text), true
         ),
         updated_at = NOW()
         WHERE id = $1 AND (metadata->>'source' IS NULL OR metadata->>'source' = '' OR metadata->>'source' = 'Não informado')`,
        [conv.id, source, campaignName],
      );

      await broadcastToOrg(c.env, user.organizationId, {
        type: "whatsapp_message",
        conversationId: conv.id,
        message: mapMessageRow(savedMsg),
      });

      await broadcastToOrg(c.env, user.organizationId, {
        type: "whatsapp_conversation_updated",
        conversationId: conv.id,
      });
    } catch (dbErr) {
      console.warn("[WhatsApp Campaigns] Failed to log template message to wa_messages:", dbErr);
    }

    return c.json({ data: metaData, success: true });
  } catch (err) {
    console.error("[WhatsApp Campaigns] send-single error:", err);
    return c.json({ error: "Falha na comunicação com a Meta" }, 500);
  }
});

app.get("/templates/metrics", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);

  try {
    const result = await pool.query(
      `SELECT
         c.template_name,
         COUNT(r.id) AS total_recipients,
         COUNT(r.id) FILTER (WHERE r.status IN ('sent', 'delivered', 'read')) AS total_sent,
         COUNT(r.id) FILTER (WHERE r.status IN ('delivered', 'read')) AS total_delivered,
         COUNT(r.id) FILTER (WHERE r.status = 'read') AS total_read,
         COUNT(r.id) FILTER (WHERE r.status = 'failed') AS total_failed
       FROM campaign_recipients r
       JOIN campaigns c ON c.id = r.campaign_id
       WHERE c.organization_id = $1
       GROUP BY c.template_name`,
      [user.organizationId],
    );

    const metricsByTemplate: Record<string, unknown> = {};
    for (const row of result.rows) {
      const sent = Number(row.total_sent);
      const delivered = Number(row.total_delivered);
      const read = Number(row.total_read);
      metricsByTemplate[String(row.template_name)] = {
        total_recipients: Number(row.total_recipients),
        total_sent: sent,
        total_delivered: delivered,
        total_read: read,
        total_failed: Number(row.total_failed),
        delivery_rate: sent > 0 ? Math.round((delivered / sent) * 100) : 0,
        read_rate: delivered > 0 ? Math.round((read / delivered) * 100) : 0,
      };
    }

    return c.json({ data: metricsByTemplate });
  } catch (err) {
    console.error("[WhatsApp Campaigns] Error fetching template metrics:", err);
    return c.json({ data: {} });
  }
});

export { app as whatsappCampaignsRoutes };
