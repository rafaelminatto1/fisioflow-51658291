import { Hono } from "hono";
import { createPool, runWithOrg } from "../lib/db";
import { broadcastToOrg } from "../lib/realtime";
import { resolveOrCreateContact } from "../lib/whatsapp-identity";
import { findOrCreateConversation, addMessage } from "../lib/whatsapp-conversations";
import { fetchInstagramProfile, formatInstagramDisplayName, IG_GRAPH } from "../lib/instagram-profile";
import { verifyMetaSignature } from "./whatsapp";
import { writeEvent } from "../lib/analytics";
import { mirrorToR2 } from "../lib/media-mirror";
import type { Env } from "../types/env";

/**
 * Webhook do Instagram Direct (Instagram Messaging API com Instagram Login).
 * Mesmo Meta App do WhatsApp; assina o objeto `instagram`, campo `messages`.
 *
 * Pré-requisitos (config, não código):
 *  - Conta IG Business vinculada a uma Página do Facebook.
 *  - Produto Instagram adicionado ao Meta App + App Review de `instagram_business_manage_messages`.
 *  - Secrets: IG_ACCESS_TOKEN, IG_VERIFY_TOKEN (App Secret reutiliza WHATSAPP_APP_SECRET).
 *  - organizations.settings->>'instagram_business_account_id' = IG_ID da clínica.
 */
const app = new Hono<{ Bindings: Env }>();

/**
 * Mapeia o `attachment.type` do webhook do IG → rótulo PT-BR + tipo interno + mediaType.
 * `mediaType` só é definido quando há mídia recuperável (a URL é espelhada no R2).
 * Mídia efêmera (view-once) NÃO vem com URL no webhook — só pode ser vista no app do
 * Instagram —, por isso fica sem `mediaType`.
 */
const IG_ATTACHMENT_KINDS: Record<
  string,
  { text: string; messageType: string; mediaType?: string }
> = {
  story_mention: {
    text: "📲 Mencionou a Activity Fisioterapia nos Stories do Instagram.",
    messageType: "story_mention",
  },
  image: { text: "", messageType: "image", mediaType: "image" },
  share: { text: "📎 Compartilhou uma publicação do Instagram.", messageType: "attachment" },
  ig_reel: { text: "📎 Compartilhou uma publicação do Instagram.", messageType: "attachment" },
  ephemeral: {
    text: "📸 Enviou uma foto de visualização única (só pode ser vista no app do Instagram).",
    messageType: "ephemeral",
  },
  video: { text: "🎥 Enviou um vídeo.", messageType: "video", mediaType: "video" },
  audio: { text: "🎧 Enviou um áudio.", messageType: "audio", mediaType: "audio" },
  file: { text: "📄 Enviou um arquivo.", messageType: "file", mediaType: "file" },
};

app.get("/", (c) => {
  const mode = c.req.query("hub.mode");
  const token = c.req.query("hub.verify_token");
  const challenge = c.req.query("hub.challenge");
  const verifyToken = c.env.IG_VERIFY_TOKEN ?? c.env.WHATSAPP_VERIFY_TOKEN ?? "fisioflow_ig_token";
  if (mode === "subscribe" && token === verifyToken) {
    return new Response(challenge, { status: 200 });
  }
  return c.json({ error: "Token de verificação inválido" }, 403);
});

app.post("/", async (c) => {
  const rawBody = await c.req.text();
  const signature = c.req.header("x-hub-signature-256");
  const candidateSecrets = [c.env.IG_APP_SECRET, c.env.WHATSAPP_APP_SECRET].filter(
    (s): s is string => typeof s === "string" && s.length > 0,
  );
  if (candidateSecrets.length > 0) {
    let valid = false;
    for (const secret of candidateSecrets) {
      if (await verifyMetaSignature(secret, rawBody, signature)) {
        valid = true;
        break;
      }
    }
    if (!valid) return c.json({ error: "Assinatura inválida" }, 401);
  }

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return c.json({ error: "Payload inválido" }, 400);
  }

  if (body.object !== "instagram") return c.json({ status: "ignored" });

  // Instagram Direct (Instagram API w/ Instagram Login) delivers DMs in
  // entry[].messaging[] — NOT the WhatsApp changes[].value.messages shape.
  // processInstagram() reads the correct shape, fetches the sender profile and
  // persists the message as an "instagram" conversation. Run it inline (not via
  // the WhatsApp queue, which hardcodes channel="whatsapp").
  const work = processInstagram(body, c.env);
  if (c.executionCtx?.waitUntil) {
    c.executionCtx.waitUntil(work);
  } else {
    await work;
  }

  return c.json({ status: "ok" });
});

async function resolveOrgIdByIg(pool: any, igAccountId: string): Promise<string | null> {
  try {
    const res = await pool.query(
      `SELECT id FROM organizations WHERE (settings->>'instagram_business_account_id')::text = $1 LIMIT 1`,
      [igAccountId],
    );
    return res.rows[0]?.id ?? null;
  } catch {
    return null;
  }
}

async function processInstagram(body: Record<string, unknown>, env: Env): Promise<void> {
  try {
    const pool = await createPool(env);
    const entries = (body.entry as any[]) ?? [];

    for (const entry of entries) {
      const igAccountId = String(entry.id ?? "");
      const orgId = await resolveOrgIdByIg(pool, igAccountId);
      if (!orgId) {
        console.warn("[IG Webhook] Nenhuma org para instagram_business_account_id:", igAccountId);
        continue;
      }

      // Token da org (renovável em settings) para consultar o perfil do remetente.
      await runWithOrg(orgId, async () => {
        const tokRes = await pool.query(
          `SELECT settings->>'instagram_access_token' AS t FROM organizations WHERE id = $1`,
          [orgId],
        );
        const igToken: string | undefined = tokRes.rows[0]?.t || env.IG_ACCESS_TOKEN || undefined;
        const profileCache = new Map<
          string,
          { username: string | null; name: string | null; profilePic: string | null } | null
        >();

        const events = (entry.messaging as any[]) ?? [];
        for (const ev of events) {
          // ─── Recibos de Entrega do Instagram (✓✓ cinza) ───
          if (ev.delivery) {
            const mids: string[] = Array.isArray(ev.delivery.mids) ? ev.delivery.mids.map(String) : [];
            if (mids.length > 0) {
              for (const mid of mids) {
                await pool.query(
                  `UPDATE wa_messages SET status = 'delivered' WHERE organization_id = $1 AND meta_message_id = $2 AND status = 'sent'`,
                  [orgId, mid],
                );
                await broadcastToOrg(env, orgId, {
                  type: "whatsapp_status",
                  metaMessageId: mid,
                  status: "delivered",
                  channel: "instagram",
                });
              }
            }
            continue;
          }

          // ─── Recibos de Leitura do Instagram (✓✓ azul) ───
          if (ev.read) {
            const readMid = ev.read.mid ? String(ev.read.mid) : null;
            const watermark = typeof ev.read.watermark === "number" ? ev.read.watermark : null;
            const senderIgsid = String(ev.sender?.id ?? "");

            if (readMid) {
              await pool.query(
                `UPDATE wa_messages SET status = 'read' WHERE organization_id = $1 AND meta_message_id = $2`,
                [orgId, readMid],
              );
              await broadcastToOrg(env, orgId, {
                type: "whatsapp_status",
                metaMessageId: readMid,
                status: "read",
                channel: "instagram",
              });
            } else if (watermark && senderIgsid) {
              const contactRes = await pool.query(
                `SELECT id FROM whatsapp_contacts WHERE organization_id = $1 AND wa_id = $2 LIMIT 1`,
                [orgId, senderIgsid],
              );
              const contactId = contactRes.rows[0]?.id;
              if (contactId) {
                const convRes = await pool.query(
                  `SELECT id FROM wa_conversations WHERE organization_id = $1 AND contact_id = $2 AND channel = 'instagram' LIMIT 1`,
                  [orgId, contactId],
                );
                const conversationId = convRes.rows[0]?.id;
                if (conversationId) {
                  const watermarkDate = new Date(watermark);
                  const updatedMsgs = await pool.query(
                    `UPDATE wa_messages
                     SET status = 'read'
                     WHERE conversation_id = $1
                       AND organization_id = $2
                       AND direction = 'outbound'
                       AND status IN ('sent', 'delivered')
                       AND created_at <= $3
                     RETURNING meta_message_id, id`,
                    [conversationId, orgId, watermarkDate],
                  );
                  for (const row of updatedMsgs.rows) {
                    if (row.meta_message_id) {
                      await broadcastToOrg(env, orgId, {
                        type: "whatsapp_status",
                        metaMessageId: row.meta_message_id,
                        status: "read",
                        channel: "instagram",
                      });
                    }
                  }
                }
              }
            }
            continue;
          }

          const message = ev.message;
          if (!message) continue;

          // Echo = mensagem SAÍDA da conta (respondida pelo app nativo do IG no
          // celular OU eco da mensagem que o próprio CRM enviou via API). Nesse
          // caso o contato é o DESTINATÁRIO (recipient), não o remetente.
          const isEcho = Boolean(message.is_echo);
          const contactIgsid = isEcho
            ? String(ev.recipient?.id ?? "")
            : String(ev.sender?.id ?? "");
          if (!contactIgsid) continue;
          // Eco cujo destinatário é a própria conta (auto-mensagem) — ignora.
          if (isEcho && contactIgsid === igAccountId) continue;

          // Texto da mensagem; menção em Stories ganha rótulo amigável.
          const att = Array.isArray(message.attachments) ? message.attachments[0] : null;
          const attType: string | undefined = att?.type || (message.reply_to?.story ? "story_share" : undefined);
          const replyToObj = message.reply_to;
          const referralObj = message.referral;

          const rawMediaUrl: string | undefined =
            typeof att?.payload?.url === "string" && att.payload.url.length
              ? att.payload.url
              : typeof replyToObj?.story?.url === "string"
                ? replyToObj.story.url
                : undefined;

          // Espelha no R2 (URLs do CDN do IG expiram → 403).
          const mediaUrl = await mirrorToR2(env, rawMediaUrl, "crm/instagram/media");
          let text: string;
          let messageType: string;
          let mediaType: string | undefined;
          if (typeof message.text === "string" && message.text.length) {
            text = message.text;
            messageType = "text";
          } else if (attType && IG_ATTACHMENT_KINDS[attType]) {
            const kind = IG_ATTACHMENT_KINDS[attType];
            text = kind.text;
            messageType = kind.messageType;
            mediaType = kind.mediaType;
          } else if (attType) {
            text = `[${attType}]`;
            messageType = "attachment";
          } else {
            text = "";
            messageType = "attachment";
          }

          // Busca o perfil (@username + nome) do contato — uma vez por IGSID.
          let prof = profileCache.get(contactIgsid);
          if (prof === undefined) {
            prof = await fetchInstagramProfile(contactIgsid, igToken);
            profileCache.set(contactIgsid, prof);
          }
          const username = prof?.username ?? null;
          const avatarUrl = (await mirrorToR2(env, prof?.profilePic ?? undefined, "crm/instagram/avatars")) ?? null;
          const displayName = formatInstagramDisplayName({
            name: prof?.name ?? null,
            username,
          });

          const contact = await resolveOrCreateContact(
            pool,
            orgId,
            contactIgsid, // IGSID como identificador do contato
            null,
            null,
            username,
            displayName,
            avatarUrl,
          );
          if (!contact) continue;

          const conversation = await findOrCreateConversation(pool, orgId, contact.id, "instagram");
          if (!conversation) continue;

          const mid = message.mid ? String(message.mid) : undefined;

          if (isEcho) {
            // Dedup: o eco de uma mensagem que o CRM já enviou via API chega com o
            // MESMO id (meta_message_id). Se já gravamos, não duplica.
            if (mid) {
              const dup = await pool.query(
                `SELECT 1 FROM wa_messages WHERE organization_id = $1 AND meta_message_id = $2 LIMIT 1`,
                [orgId, mid],
              );
              if (dup.rows.length > 0) continue;
            }

            const savedEcho = await addMessage(
              pool,
              conversation.id,
              orgId,
              contact.id,
              "outbound",
              "agent",
              igAccountId, // marcador: enviado pela conta (app nativo do IG)
              messageType,
              text,
              mid,
              {
                mediaUrl,
                mediaType,
                status: "sent",
                metadata: {
                  source: "instagram_app_echo",
                  ...(attType ? { attachmentType: attType, mediaUrl } : {}),
                },
              },
            );

            await broadcastToOrg(env, orgId, {
              type: "instagram_message",
              conversationId: conversation.id,
              message: savedEcho,
              contact: { id: contact.id, igsid: contactIgsid },
            });

            writeEvent(env, { orgId, event: "instagram_echo", route: `type:${messageType}` });
            continue;
          }

          const attPayload = att?.payload && typeof att.payload === "object" ? att.payload : {};

          const savedMsg = await addMessage(
            pool,
            conversation.id,
            orgId,
            contact.id,
            "inbound",
            "contact",
            contact.id,
            messageType,
            text,
            mid,
            {
              mediaUrl,
              mediaType,
              metadata: {
                ...(attType ? { attachmentType: attType } : {}),
                mediaUrl,
                ...attPayload,
                ...(att?.title ? { title: att.title } : {}),
                ...(att?.url ? { url: att.url } : {}),
                ...(replyToObj ? { replyTo: replyToObj } : {}),
                ...(referralObj ? { referral: referralObj } : {}),
              },
            },
          );

          await broadcastToOrg(env, orgId, {
            type: "instagram_message",
            conversationId: conversation.id,
            message: savedMsg,
            contact: { id: contact.id, igsid: contactIgsid },
          });

          writeEvent(env, { orgId, event: "instagram_received", route: `type:${messageType}` });
        }
      });
    }
  } catch (err) {
    console.error("[IG Webhook] processInstagram error:", err);
  }
}

export type InstagramSendApiError = {
  message?: string;
  type?: string;
  code?: number;
  error_subcode?: number;
  error_user_title?: string;
  error_user_msg?: string;
  fbtrace_id?: string;
};

export type InstagramSendResponse = {
  recipient_id?: string;
  message_id?: string;
  error?: InstagramSendApiError | string;
  status?: number;
};

export type InstagramAttachmentType = "image" | "audio" | "video" | "file";

type InstagramSendMessageInput =
  | {
      recipientIgsid: string;
      text: string;
      attachmentUrl?: undefined;
      attachmentType?: undefined;
    }
  | {
      recipientIgsid: string;
      text?: string;
      attachmentUrl: string;
      attachmentType: InstagramAttachmentType;
    };

export function getInstagramSendError(response: unknown): InstagramSendApiError | undefined {
  if (!response || typeof response !== "object") return undefined;
  const error = (response as { error?: unknown }).error;
  if (!error || typeof error !== "object") return undefined;
  return error as InstagramSendApiError;
}

export function isInstagramOutsideWindowError(error: unknown): boolean {
  const metaError =
    error && typeof error === "object" && !Array.isArray(error)
      ? (error as InstagramSendApiError)
      : undefined;
  const message = String(metaError?.message ?? error ?? "").toLowerCase();
  return (
    metaError?.error_subcode === 2534022 ||
    message.includes("outside the allowed window") ||
    message.includes("outside of allowed window") ||
    message.includes("outside the 24 hour") ||
    message.includes("outside the 24-hour")
  );
}

export async function sendInstagramMessage(
  env: Env,
  igAccountId: string,
  input: InstagramSendMessageInput,
  tokenOverride?: string,
  options?: { humanAgentTag?: boolean },
): Promise<InstagramSendResponse> {
  // Prefere o token renovável (settings) passado pelo chamador; senão o secret do env.
  const token = tokenOverride || env.IG_ACCESS_TOKEN;
  if (!token) return { error: "IG_ACCESS_TOKEN ausente", status: 500 };

  const message: Record<string, unknown> = {};

  if (input.attachmentUrl) {
    if (input.attachmentType === "image") {
      message.attachments = {
        type: "image",
        payload: { url: input.attachmentUrl },
      };
    } else {
      message.attachment = {
        type: input.attachmentType,
        payload: { url: input.attachmentUrl },
      };
    }
  } else {
    message.text = input.text;
  }

  const payload: Record<string, unknown> = {
    recipient: { id: input.recipientIgsid },
    message,
  };

  if (options?.humanAgentTag) {
    payload.messaging_type = "MESSAGE_TAG";
    payload.tag = "HUMAN_AGENT";
  }

  const res = await fetch(`${IG_GRAPH}/${igAccountId}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({ error: res.statusText }))) as InstagramSendResponse;
  return { ...data, status: res.status };
}

/** Envia uma mensagem de texto via Instagram Direct (janela de 24h). */
export async function sendInstagramText(
  env: Env,
  igAccountId: string,
  recipientIgsid: string,
  text: string,
  tokenOverride?: string,
  options?: { humanAgentTag?: boolean },
): Promise<InstagramSendResponse> {
  return sendInstagramMessage(
    env,
    igAccountId,
    { recipientIgsid, text },
    tokenOverride,
    options,
  );
}

export { app as instagramWebhookRoutes };
