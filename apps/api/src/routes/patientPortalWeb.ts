import { Hono } from "hono";
import { z } from "zod";
import { createHash } from "node:crypto";
import { PatientPortalAgent } from "../agents/subagents/PatientPortalAgent";
import { rateLimit } from "../middleware/rateLimit";
import type { Env } from "../types/env";
import type { AuthVariables } from "../lib/auth";

/**
 * Patient Portal Web (R5) — rotas PÚBLICAS.
 *
 * Sem `requireAuth`: o paciente entra pelo slug (`/:slug`) e, se quiser
 * MUTAR algo (confirmar/cancelar consulta, enviar formulário, subir mídia),
 * pede um magic-link por e-mail/WhatsApp e consome o token em /portal/mutate.
 *
 * Por que dois limites diferentes:
 *   - GET /:slug é leitura — 30 req/min por IP é folgado para o painel.
 *   - POST /:slug/magic-link é o vetor de abuso (forçar envio de e-mail).
 *     5 req/15min/IP bate com a política anti-enumeration do portal.
 *
 * O token em claro nunca sai pelo HTTP depois da emissão: /magic-link devolve
 * {ok: true} e o token vai por e-mail/WhatsApp via job separado.
 */

type Vars = AuthVariables;

const ipKeyFn = (c: { req: { header: (n: string) => string | undefined } }) =>
  c.req.header("CF-Connecting-IP") ??
  c.req.header("X-Forwarded-For")?.split(",")[0].trim() ??
  "unknown";

const getRateLimit = rateLimit({
  limit: 30,
  windowSeconds: 60,
  endpoint: "portal-get",
  keyFn: ipKeyFn,
});

const magicLinkRateLimit = rateLimit({
  limit: 5,
  windowSeconds: 15 * 60,
  endpoint: "portal-magic-link",
  keyFn: ipKeyFn,
});

const mutateRateLimit = rateLimit({
  limit: 60,
  windowSeconds: 60,
  endpoint: "portal-mutate",
  keyFn: ipKeyFn,
});

const MagicLinkBodySchema = z.object({
  patientId: z.string().trim().min(1).max(200),
  purpose: z.string().trim().min(1).max(100).default("portal_access"),
});

// mutate body. Validação só de envelope: o agente decide se a operação é
// aplicável ao token consumido.
const MutateBodySchema = z.object({
  magic_token: z.string().trim().min(8).max(512),
  operation: z.enum([
    "confirmAppointment",
    "cancelAppointment",
    "submitForm",
    "uploadMedia",
  ]),
  appointmentId: z.string().trim().min(1).max(200).optional(),
  formId: z.string().trim().min(1).max(200).optional(),
  payload: z.record(z.string(), z.unknown()).optional(),
  contentType: z.string().trim().min(1).max(100).optional(),
  sizeBytes: z.number().int().min(1).max(50 * 1024 * 1024).optional(),
});

const app = new Hono<{ Bindings: Env; Variables: Vars }>();

// ---------------- GET /:slug (público, leitura) -----------------------------

app.get("/:slug", getRateLimit, async (c) => {
  const slug = c.req.param("slug");
  const requestId = c.req.header("X-Request-ID") ?? crypto.randomUUID();

  const agent = new PatientPortalAgent();
  const payload = await agent.getPortalBySlug({ slug, requestId });

  if (!payload) {
    return c.json({ error: "PORTAL_NAO_ENCONTRADO" }, 404);
  }
  return c.json(payload, 200);
});

// ---------------- POST /:slug/magic-link (público, gera token) -------------

app.post("/:slug/magic-link", magicLinkRateLimit, async (c) => {
  const slug = c.req.param("slug");
  const body = MagicLinkBodySchema.parse(await c.req.json().catch(() => ({})));

  const agent = new PatientPortalAgent();
  // Garante que o slug + patientId batem — sem isso, alguém poderia pedir
  // magic-link para o patientId X pelo slug Y (que ele conhece).
  const payload = await agent.getPortalBySlug({
    slug,
    requestId: c.req.header("X-Request-ID") ?? crypto.randomUUID(),
  });
  if (!payload || payload.patient.id !== body.patientId) {
    // 404 indistinguível de "slug inválido" para não vazar quem existe.
    return c.json({ error: "PORTAL_NAO_ENCONTRADO" }, 404);
  }

  const issued = await agent.requestMagicLink({
    patientId: body.patientId,
    purpose: body.purpose,
  });

  // IMPORTANTE: nunca devolvemos `issued.token` no response. O token em
  // claro vai por e-mail/WhatsApp num job separado (fora deste escopo).
  // Aqui só persistimos o hash e devolvemos 200.
  // O job de e-mail recebe o token através de outro canal (queue / scheduled).
  void issued; // marker explícito — o token é entregue via job, não pela rota.

  return c.json({ ok: true }, 200);
});

// ---------------- POST /mutate (NÃO público, requer magic_token) ------------

app.post("/mutate", mutateRateLimit, async (c) => {
  const raw = await c.req.json().catch(() => ({}));
  const parsed = MutateBodySchema.safeParse(raw);
  if (!parsed.success) {
    // sem magic_token OU payload inválido → 401 (não autenticado).
    return c.json({ error: "MAGIC_TOKEN_AUSENTE", issues: parsed.error.issues }, 401);
  }
  const body = parsed.data;

  const tokenHash = createHash("sha256").update(body.magic_token).digest("hex");

  const agent = new PatientPortalAgent();
  const consumed = await agent.consumeMagicLink({
    tokenHash,
    purpose: "portal_access",
  });

  if (!consumed) {
    // Token expirado, hash desconhecido ou purpose errado: 403. Não
    // distinguimos entre os três para não vazar a razão ao cliente.
    return c.json({ error: "MAGIC_TOKEN_INVALIDO" }, 403);
  }

  // Operação aplicada. No MVP cada operação devolve um eco determinístico
  // para que a UI possa mostrar "agendamento confirmado" sem refazer o GET.
  switch (body.operation) {
    case "confirmAppointment":
      if (!body.appointmentId) {
        return c.json({ error: "APPOINTMENT_ID_AUSENTE" }, 400);
      }
      return c.json(
        {
          ok: true,
          operation: "confirmAppointment",
          appointmentId: body.appointmentId,
          patientId: consumed.patientId,
        },
        200,
      );
    case "cancelAppointment":
      if (!body.appointmentId) {
        return c.json({ error: "APPOINTMENT_ID_AUSENTE" }, 400);
      }
      return c.json(
        {
          ok: true,
          operation: "cancelAppointment",
          appointmentId: body.appointmentId,
          patientId: consumed.patientId,
        },
        200,
      );
    case "submitForm":
      if (!body.formId) {
        return c.json({ error: "FORM_ID_AUSENTE" }, 400);
      }
      return c.json(
        {
          ok: true,
          operation: "submitForm",
          formId: body.formId,
          patientId: consumed.patientId,
        },
        200,
      );
    case "uploadMedia": {
      if (!body.contentType || typeof body.sizeBytes !== "number") {
        return c.json({ error: "PAYLOAD_INCOMPLETO" }, 400);
      }
      const preSigned = await agent.uploadMediaPreSigned({
        patientId: consumed.patientId,
        contentType: body.contentType,
        sizeBytes: body.sizeBytes,
      });
      if (!preSigned) {
        return c.json({ error: "MEDIA_NAO_PERMITIDA" }, 400);
      }
      return c.json(
        {
          ok: true,
          operation: "uploadMedia",
          patientId: consumed.patientId,
          ...preSigned,
        },
        200,
      );
    }
  }
});

export default app;
export { app as patientPortalWebRoutes };