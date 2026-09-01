/**
 * WhatsApp Inbound Queue Consumer
 * 
 * Processes messages from the fisioflow-whatsapp-inbound Cloudflare Queue.
 * Provides reliable, retryable processing decoupled from the webhook handler.
 */
import type { Env } from "../types/env";
import type { WhatsAppInboundMessage } from "../lib/whatsapp-queue";
import { createPool, runWithOrg } from "../lib/db";
import { resolveOrCreateContact, linkContactToPatient } from "../lib/whatsapp-identity";
import { findOrCreateConversation, addMessage } from "../lib/whatsapp-conversations";
import { broadcastToOrg } from "../lib/realtime";
import { notifyInboxMessage } from "../lib/whatsapp/inboxPush";
import { writeEvent } from "../lib/analytics";
import {
  AIConciergeService,
  buildConciergeHistory,
  conciergeHandoffMessage,
  conciergeIdentity,
  createConciergeBookingTask,
  createConciergeHandoffTask,
  humanOwnsConversation,
  shouldSkipGreeting,
  stripGreetingIntro,
  wantsHumanAgent,
} from "../services/ai-concierge";
import { WhatsAppService } from "../lib/whatsapp";
import { mirrorWhatsAppMedia } from "../lib/media-mirror";
import { needsHumanApproval } from "../lib/whatsappApproval";
import { sendFlowMessage } from "../lib/whatsapp-interactive";
import {
  createConfirmedAppointmentFromFlow,
  isBookingIntent,
  sendQuickSlotButtonsFallback,
  parseBookListId,
  DEFAULT_BOOKING_FLOW_ID,
  notifyWaitlistPatientForFreedSlot,
  claimWaitlistSlot,
  declineWaitlistSlot,
} from "../lib/flowsBookingCompletion";

/**
 * Resolve organization ID from phone number ID (WhatsApp) or Instagram account ID.
 */
async function resolveOrgId(pool: any, phoneNumberId: string): Promise<string | null> {
  if (!phoneNumberId) return null;
  try {
    // Try WhatsApp phone number ID first
    const waResult = await pool.query(
      `SELECT id FROM organizations WHERE (settings->>'whatsapp_phone_number_id')::text = $1 LIMIT 1`,
      [phoneNumberId],
    );
    if (waResult.rows[0]?.id) return waResult.rows[0].id;

    // Try Instagram business account ID
    const igResult = await pool.query(
      `SELECT id FROM organizations WHERE (settings->>'instagram_business_account_id')::text = $1 LIMIT 1`,
      [phoneNumberId],
    );
    return igResult.rows[0]?.id ?? null;
  } catch {
    return null;
  }
}

/**
 * Main entry point for the Cloudflare Queue consumer.
 * Called by the runtime when messages arrive in the queue.
 */
export async function handleWhatsAppInboundQueue(
  batch: MessageBatch<WhatsAppInboundMessage>,
  env: Env,
): Promise<void> {
  const pool = await createPool(env);

  for (const message of batch.messages) {
    const msg = message.body;

    try {
      // 1. Idempotency check via D1
      if (env.DB) {
        const dup = await env.DB
          .prepare("SELECT 1 FROM wa_idempotency WHERE message_id = ? AND created_at > datetime('now', '-24 hours')")
          .bind(msg.metaMessageId)
          .first();
        if (dup) {
          console.log(`[WA Queue] Duplicate message ${msg.metaMessageId}, acking`);
          message.ack();
          continue;
        }
      }

      // 2. Resolve organization from phone number
      const orgId = await resolveOrgId(pool, msg.phoneNumberId);
      if (!orgId) {
        console.error(`[WA Queue] No org for phone ${msg.phoneNumberId}, retrying`);
        message.retry();
        continue;
      }

      await runWithOrg(orgId, async () => {
        // 3. Resolve or create contact
        const contact = await resolveOrCreateContact(
          pool,
          orgId,
          msg.waId,
          null,
          null,
          null,
          null,
          null,
        );
        if (!contact) {
          console.error(`[WA Queue] Failed to resolve contact ${msg.waId}, retrying`);
          message.retry();
          return;
        }

        // 4. Link to patient if phone matches
        if (!contact.patient_id && msg.from) {
          try {
            const cleanedPhone = msg.from.replace(/\D/g, "");
            const patientResult = await pool.query(
              `SELECT id FROM patients WHERE organization_id = $1 AND REPLACE(REPLACE(REPLACE(phone, '(', ''), ')', ''), '-', '') LIKE '%' || $2 LIMIT 1`,
              [orgId, cleanedPhone.slice(-8)],
            );
            if (patientResult.rows.length > 0) {
              await linkContactToPatient(pool, contact.id, patientResult.rows[0].id);
            }
          } catch {
            // Non-critical, continue
          }
        }

        // 5. Find or create conversation
        const conversation = await findOrCreateConversation(pool, orgId, contact.id, "whatsapp");
        if (!conversation) {
          console.error(`[WA Queue] Failed to create conversation, retrying`);
          message.retry();
          return;
        }

        // 5.1 Auto-infer template/campaign attribution if not set on conversation
        const existingSource =
          (conversation.metadata?.source as string) ||
          (conversation.metadata?.origin as string) ||
          "";
        const needsSourceAttribution =
          !existingSource ||
          existingSource.toLowerCase().trim() === "não informado" ||
          existingSource.toLowerCase().trim() === "nao informado";

        if (needsSourceAttribution) {
          try {
            const rawPhone = (msg.from || msg.waId || "").replace(/\D/g, "");
            let templateNameFound: string | null = null;
            let campaignFound: string | null = null;

            // 1) Busca em crm_campanha_envios (CRM campanhas)
            const campaignEnvio = await pool.query(
              `SELECT c.nome, c.template_key, c.tipo
               FROM crm_campanha_envios e
               JOIN crm_campanhas c ON c.id = e.campanha_id
               WHERE (e.contact_id = $1 OR regexp_replace(COALESCE(e.phone, ''), '[^0-9]', '', 'g') = $2)
               ORDER BY e.created_at DESC LIMIT 1`,
              [contact.id, rawPhone],
            );

            if (campaignEnvio.rows.length > 0) {
              const camp = campaignEnvio.rows[0];
              templateNameFound = camp.template_key || camp.nome;
              campaignFound = camp.nome || camp.template_key;
            } else {
              // 2) Busca em whatsapp_campaign_recipients (WhatsApp campaigns)
              const waCamp = await pool.query(
                `SELECT c.name AS nome, c.template_name AS template_key, c.type AS tipo
                 FROM whatsapp_campaign_recipients r
                 JOIN whatsapp_campaigns c ON c.id = r.campaign_id
                 WHERE (r.phone_e164 LIKE '%' || $2 OR regexp_replace(COALESCE(r.phone_e164, ''), '[^0-9]', '', 'g') = $2)
                 ORDER BY r.created_at DESC LIMIT 1`,
                [contact.id, rawPhone],
              );
              if (waCamp.rows.length > 0) {
                const cRow = waCamp.rows[0];
                templateNameFound = cRow.template_key || cRow.nome;
                campaignFound = cRow.nome || cRow.template_key;
              } else {
                // 3) Busca no histórico de mensagens se houve disparo outbound de template
                const recentTemplateMsg = await pool.query(
                  `SELECT content, metadata
                   FROM wa_messages
                   WHERE conversation_id = $1 AND direction = 'outbound'
                     AND (type = 'template' OR metadata->>'templateName' IS NOT NULL OR metadata->>'template_name' IS NOT NULL)
                   ORDER BY created_at DESC LIMIT 1`,
                  [conversation.id],
                );
                if (recentTemplateMsg.rows.length > 0) {
                  const tm = recentTemplateMsg.rows[0];
                  templateNameFound =
                    (tm.metadata?.templateName as string) ||
                    (tm.metadata?.template_name as string) ||
                    null;
                  campaignFound = templateNameFound;
                }
              }
            }

            if (templateNameFound || campaignFound) {
              const isEvento = Boolean(
                (campaignFound &&
                  /evento|juventus|corrida|torneio|maratona|recovery|reativacao|workshop/i.test(
                    campaignFound,
                  )) ||
                (templateNameFound &&
                  /evento|juventus|corrida|torneio|maratona|recovery|reativacao|workshop/i.test(
                    templateNameFound,
                  )),
              );
              const source = isEvento ? "Template de Evento" : "Template WhatsApp";
              const campaign =
                campaignFound === "juventus_reativacao_recovery"
                  ? "Evento Juventus (Recovery)"
                  : campaignFound === "eventos_realizados_reativacao"
                    ? "Reativação de Eventos"
                    : campaignFound || templateNameFound || "Template";

              await pool.query(
                `UPDATE wa_conversations
                 SET metadata = jsonb_set(
                   jsonb_set(COALESCE(metadata, '{}'::jsonb), '{source}', to_jsonb($2::text), true),
                   '{campaign}', to_jsonb($3::text), true
                 ),
                 updated_at = now()
                 WHERE id = $1`,
                [conversation.id, source, campaign],
              );
              conversation.metadata = {
                ...(conversation.metadata || {}),
                source,
                campaign,
              };
            }
          } catch (autoAttributionErr) {
            console.warn("[WA Queue] Auto-attribution check non-fatal error:", autoAttributionErr);
          }
        }

        // 6. Resolve + mirror inbound media to R2 (URLs da Meta expiram → 403).
        let mediaUrl: string | undefined;
        let mediaType: string | undefined;
        if (msg.mediaId) {
          const mirrored = await mirrorWhatsAppMedia(env, msg.mediaId);
          if (mirrored) {
            mediaUrl = mirrored.url;
            mediaType = msg.messageType;
          }
        }

        // Conteúdo textual: legenda (se houver) ou rótulo amigável p/ mídia sem texto.
        const isMedia = Boolean(msg.mediaId);
        const content = msg.text
          ? msg.text
          : isMedia
            ? `[${msg.messageType}]`
            : JSON.stringify(msg.rawPayload);

        // 7. Save message (this also updates last_message_at on the conversation)
        const savedMsg = await addMessage(
          pool,
          conversation.id,
          orgId,
          contact.id,
          "inbound",
          "contact",
          contact.id,
          msg.messageType,
          content,
          msg.metaMessageId,
          mediaUrl ? { mediaUrl, mediaType } : undefined,
        );

        // 7. Mark as processed in D1 for idempotency
        if (env.DB) {
          await env.DB
            .prepare("INSERT OR REPLACE INTO wa_idempotency (message_id, created_at) VALUES (?, datetime('now'))")
            .bind(msg.metaMessageId)
            .run();
        }

        // 8. Push para o profissional.
        try {
          await notifyInboxMessage(env, pool, {
            organizationId: orgId,
            conversationId: conversation.id,
            contactName: contact.display_name || msg.from,
            preview: content,
            messageType: msg.messageType,
          });
        } catch (pushError) {
          console.error("[WhatsAppInbound] push do inbox falhou:", pushError);
        }

        // 9. Broadcast to frontend via Durable Object
        await broadcastToOrg(env, orgId, {
          type: "whatsapp_new_message",
          conversationId: conversation.id,
          message: {
            id: savedMsg.id,
            content: msg.text || "",
            direction: "inbound",
            messageType: msg.messageType,
            createdAt: savedMsg.created_at,
          },
          contact: {
            id: contact.id,
            name: contact.display_name,
            phone: msg.from,
          },
        });

        // 9. Analytics event
        writeEvent(env, { orgId, event: "whatsapp_message_received" });

        // 9.1. Interceptar respostas de confirmação (Botão ou texto SIM)
        let skipConcierge = false;
        let apptConfirmed = false;
        let targetApptId: string | null = null;

        // Pegar o ID do botão interativo no payload bruto se existir
        const rawPayload = msg.rawPayload as any;
        const buttonId = rawPayload?.entry?.[0]?.changes?.[0]?.value?.messages?.[0]?.interactive?.button_reply?.id
                      || rawPayload?.interactive?.button_reply?.id
                      || rawPayload?.button_reply?.id;

        // 9.1b. Conclusão do agendamento: Flow (nfm_reply) OU lista de fallback (list_reply "book|...").
        const nfmReply = rawPayload?.entry?.[0]?.changes?.[0]?.value?.messages?.[0]?.interactive?.nfm_reply
                      ?? rawPayload?.interactive?.nfm_reply;
        const listReplyId = rawPayload?.entry?.[0]?.changes?.[0]?.value?.messages?.[0]?.interactive?.list_reply?.id
                      ?? rawPayload?.interactive?.list_reply?.id
                      ?? rawPayload?.list_reply?.id;
        let bookingPayload: any = null;
        if (nfmReply?.response_json) {
          try { bookingPayload = JSON.parse(nfmReply.response_json); } catch { /* payload inválido */ }
        } else {
          bookingPayload = parseBookListId(listReplyId) || parseBookListId(buttonId);
        }
        if (bookingPayload?.date && bookingPayload?.slot) {
          if (bookingPayload.slot === "outra_hora") {
            const whatsapp = new WhatsAppService(env);
            const replyText = "Sem problemas! 😊 Qual horário você gostaria de agendar? Pode nos enviar por aqui o dia e horário da sua preferência que vamos verificar para você!";
            await whatsapp.sendTextMessage(msg.from || msg.waId, replyText);
            await addMessage(
              pool, conversation.id, orgId, contact.id, "outbound", "system", contact.id,
              "text", replyText, `flow_outra_hora_${Date.now()}`,
              { status: "sent", metadata: { autoReply: true, flowOutraHora: true } },
            );
            await broadcastToOrg(env, orgId, {
              type: "whatsapp_message",
              conversationId: conversation.id,
              message: { content: replyText, direction: "outbound", messageType: "text", status: "sent" },
            });
            // Não pulamos o Concierge para que a IA possa acompanhar a resposta do paciente
            skipConcierge = false;
          } else {
            skipConcierge = true;
            const whatsapp = new WhatsAppService(env);
            const result = await createConfirmedAppointmentFromFlow(
              pool,
              orgId,
              { id: contact.id, display_name: contact.display_name, patient_id: contact.patient_id },
              msg.from || msg.waId,
              bookingPayload,
            );
            const replyText = result
              ? result.confirmationText
              : "Ops, esse horário acabou de ficar indisponível. 😅 Responda *agendar* para ver os horários novamente.";
            await whatsapp.sendTextMessage(msg.from || msg.waId, replyText);
            await addMessage(
              pool, conversation.id, orgId, contact.id, "outbound", "system", contact.id,
              "text", replyText, `flow_booking_${Date.now()}`,
              { status: "sent", metadata: { autoReply: true, flowBooking: true } },
            );
            await broadcastToOrg(env, orgId, {
              type: "whatsapp_message",
              conversationId: conversation.id,
              message: { content: replyText, direction: "outbound", messageType: "text", status: "sent" },
            });
            if (result) {
              await broadcastToOrg(env, orgId, { type: "appointment_created", appointmentId: result.appointmentId });
              writeEvent(env, { orgId, event: "flow_booking_confirmed" });
            }
          }
        }

        if (buttonId && typeof buttonId === "string") {
          if (buttonId.startsWith("claim_waitlist|")) {
            const waitlistId = buttonId.split("|")[1];
            await claimWaitlistSlot(env, pool, orgId, waitlistId, msg.from || msg.waId);
            skipConcierge = true;
          } else if (buttonId.startsWith("decline_waitlist|")) {
            const waitlistId = buttonId.split("|")[1];
            await declineWaitlistSlot(env, pool, orgId, waitlistId, msg.from || msg.waId);
            skipConcierge = true;
          } else if (buttonId.startsWith("confirm_appt_")) {
            targetApptId = buttonId.replace("confirm_appt_", "");
            apptConfirmed = true;
          } else if (buttonId.startsWith("reschedule_appt_")) {
            targetApptId = buttonId.replace("reschedule_appt_", "");

            // 1. Libera o horário antigo atualizando status para 'rescheduled'
            try {
              const apptQuery = await pool.query(
                `SELECT date, start_time FROM appointments WHERE id = $1 LIMIT 1`,
                [targetApptId]
              );
              if (apptQuery.rows.length > 0) {
                const { date, start_time } = apptQuery.rows[0];
                const isoDate = typeof date === "string" ? date.slice(0, 10) : new Date(date).toISOString().slice(0, 10);
                const slotTime = String(start_time).slice(0, 5);

                await pool.query(
                  `UPDATE appointments SET status = 'rescheduled', updated_at = NOW() WHERE id = $1`,
                  [targetApptId]
                );

                // 2. Dispara aviso automático para o próximo paciente da Fila de Espera desse horário!
                await notifyWaitlistPatientForFreedSlot(env, pool, orgId, isoDate, slotTime);
              }
            } catch (err) {
              console.error("[Reschedule Waitlist Trigger Error]", err);
            }

            const rescheduleAck = "Entendido, você quer remarcar sua sessão. Vou consultar nossa agenda de horários livres para sugerir opções para você...";
            const whatsapp = new WhatsAppService(env);
            await whatsapp.sendTextMessage(msg.from || msg.waId, rescheduleAck);
            
            await addMessage(
              pool,
              conversation.id,
              orgId,
              contact.id,
              "outbound",
              "system",
              contact.id,
              "text",
              rescheduleAck,
              `reschedule_ack_${Date.now()}`,
              { status: "sent", metadata: { autoReply: true } }
            );

            await broadcastToOrg(env, orgId, {
              type: "whatsapp_message",
              conversationId: conversation.id,
              message: {
                content: rescheduleAck,
                direction: "outbound",
                messageType: "text",
                status: "sent",
              },
            });

            // Dispara Modelo B (botões rápidos com 3 horários livres) para remarcação imediata
            const okQuick = await sendQuickSlotButtonsFallback(env, pool, orgId, msg.from || msg.waId, Date.now());
            if (okQuick) {
              skipConcierge = true;
              await addMessage(
                pool, conversation.id, orgId, contact.id, "outbound", "system", contact.id,
                "interactive", "Opções para remarcar", `reschedule_slots_${Date.now()}`,
                { status: "sent", metadata: { autoReply: true, rescheduleSlots: true } },
              );
            }
          }
        }

        // 9.1c. Interceptar clique no botão "Quero agendar!" ou mensagem de interesse de agendamento do evento
        const incomingButtonText =
          rawPayload?.entry?.[0]?.changes?.[0]?.value?.messages?.[0]?.button?.text ||
          rawPayload?.entry?.[0]?.changes?.[0]?.value?.messages?.[0]?.button?.payload ||
          rawPayload?.entry?.[0]?.changes?.[0]?.value?.messages?.[0]?.interactive?.button_reply?.title ||
          rawPayload?.entry?.[0]?.changes?.[0]?.value?.messages?.[0]?.interactive?.button_reply?.id ||
          rawPayload?.button?.text ||
          rawPayload?.button?.payload ||
          "";

        const lowerText = (msg.text || "").trim().toLowerCase();
        const lowerButtonText = String(incomingButtonText).trim().toLowerCase();

        const isQueroAgendar =
          lowerText.includes("quero agendar") ||
          lowerButtonText.includes("quero agendar") ||
          buttonId === "Quero agendar!" ||
          buttonId === "quero_agendar" ||
          lowerText === "quero agendar!" ||
          lowerText === "quero agendar";

        if (isQueroAgendar) {
          const scheduleReply =
            "Para qual horario teria interesse de agendar ?\n" +
            "Atendemos de segunda a sexta das 07h às 21h\n" +
            "Sábado das 07h as 13h";

          const whatsapp = new WhatsAppService(env);
          await whatsapp.sendTextMessage(msg.from || msg.waId, scheduleReply);

          await addMessage(
            pool,
            conversation.id,
            orgId,
            contact.id,
            "outbound",
            "system",
            contact.id,
            "text",
            scheduleReply,
            `schedule_reply_${Date.now()}`,
            { status: "sent", metadata: { autoReply: true, scheduleInterest: true } }
          );

          await broadcastToOrg(env, orgId, {
            type: "whatsapp_message",
            conversationId: conversation.id,
            message: {
              content: scheduleReply,
              direction: "outbound",
              messageType: "text",
              status: "sent",
            },
          });

          skipConcierge = true;
        }

        // Fallback para texto simples (ex: responder "SIM" ou "confirmar")
        if (!skipConcierge && !apptConfirmed && contact.patient_id && ["sim", "confirmar", "confirmado", "quero", "vou"].includes(lowerText)) {
          // Buscar consulta futura nas próximas 48h para este paciente
          const apptResult = await pool.query(
            `SELECT id FROM appointments 
             WHERE patient_id = $1 
               AND date >= CURRENT_DATE - INTERVAL '1 day'
               AND status NOT IN ('cancelled', 'completed', 'realizado')
             ORDER BY date ASC, time ASC LIMIT 1`,
            [contact.patient_id],
          );
          if (apptResult.rows.length > 0) {
            targetApptId = apptResult.rows[0].id;
            apptConfirmed = true;
          }
        }

        if (apptConfirmed && targetApptId) {
          // Atualizar status do agendamento no banco
          await pool.query(
            `UPDATE appointments SET status = 'confirmed', updated_at = NOW() WHERE id = $1`,
            [targetApptId],
          );

          // Notificar o frontend da agenda
          await broadcastToOrg(env, orgId, {
            type: "appointment_confirmed",
            appointmentId: targetApptId,
          });

          // Enviar confirmação via WhatsApp
          const whatsapp = new WhatsAppService(env);
          const confirmMsg = "Obrigado! Sua sessão está confirmada com sucesso. Te esperamos na clínica! 🏥";
          await whatsapp.sendTextMessage(msg.from || msg.waId, confirmMsg);

          // Salvar mensagem automática de confirmação
          await addMessage(
            pool,
            conversation.id,
            orgId,
            contact.id,
            "outbound",
            "system",
            contact.id,
            "text",
            confirmMsg,
            `confirm_ack_${Date.now()}`,
            { status: "sent", metadata: { autoReply: true } }
          );

          // Broadcast de mensagem do sistema
          await broadcastToOrg(env, orgId, {
            type: "whatsapp_message",
            conversationId: conversation.id,
            message: {
              content: confirmMsg,
              direction: "outbound",
              messageType: "text",
              status: "sent",
            },
          });

          skipConcierge = true; // Pular concierge já que o agendamento foi confirmado automaticamente
        }

        // 9.4. Intenção de agendar / consultar horários -> Modelo B (botões rápidos de 1 clique) ou Flow
        if (!skipConcierge && isBookingIntent(msg.text)) {
          const okQuick = await sendQuickSlotButtonsFallback(env, pool, orgId, msg.from || msg.waId, Date.now(), msg.text);
          if (okQuick) {
            skipConcierge = true;
            await addMessage(
              pool, conversation.id, orgId, contact.id, "outbound", "system", contact.id,
              "interactive", "Horários disponíveis para agendamento", `quick_slots_send_${Date.now()}`,
              { status: "sent", metadata: { autoReply: true, quickSlotsSend: true } },
            );
            writeEvent(env, { orgId, event: "quick_slots_sent" });
          } else {
            // Fallback Flow Meta / Lista
            const flowId = env.FLOWS_BOOKING_FLOW_ID || DEFAULT_BOOKING_FLOW_ID;
            const sent = await sendFlowMessage(
              env,
              msg.from || msg.waId,
              flowId,
              "Agendar",
              "Vamos agendar seu atendimento? Toque no botão abaixo para escolher o tipo, data e horário.",
              { flowAction: "data_exchange", flowToken: `book_${conversation.id}_${Date.now()}` },
            );
            if (!(sent as any)?.error) {
              skipConcierge = true;
              await addMessage(
                pool, conversation.id, orgId, contact.id, "outbound", "system", contact.id,
                "interactive", "Vamos agendar seu atendimento?", `flow_send_${Date.now()}`,
                { status: "sent", metadata: { autoReply: true, flowSend: true } },
              );
              writeEvent(env, { orgId, event: "flow_booking_sent" });
            }
          }
        }

        if (!skipConcierge) {
          // 10. Process AI Concierge — awaited so the outbound send is not killed
          // when the consumer returns (fire-and-forget after ack() is unreliable in
          // Workers). The customer just messaged us, so we are within the 24h window.
          await processConciergeAsync(
            env,
            pool,
            orgId,
            conversation.id,
            contact.id,
            msg.from || msg.waId,
            msg.text || "",
          );
        }

        // 11. Acknowledge successful processing
        message.ack();
        console.log(`[WA Queue] Processed message ${msg.metaMessageId} for org ${orgId}`);
      });
    } catch (error) {
      console.error(`[WA Queue] Error processing message ${msg.metaMessageId}:`, error);
      message.retry();
    }
  }
}

/**
 * Process AI Concierge response asynchronously.
 * This does not block the queue processing.
 */
export async function processConciergeAsync(
  env: Env,
  pool: any,
  orgId: string,
  conversationId: string,
  contactId: string,
  recipient: string,
  text: string,
): Promise<void> {
  return await runWithOrg(orgId, async () => {
    try {
      // 1. Check if concierge is enabled for this organization
      const conciergeCfgRes = await pool.query(
        `SELECT settings->'crm_whatsapp'->'concierge' AS concierge
         FROM organizations WHERE id = $1 LIMIT 1`,
        [orgId],
      );
      const raw = conciergeCfgRes.rows[0]?.concierge;
      const cfg = typeof raw === "string" ? JSON.parse(raw) : raw;
      const conciergeEnabled = cfg?.enabled !== false;
      const autoReplyNewLeads = cfg?.autoReplyNewLeads !== false;

      if (!conciergeEnabled || !autoReplyNewLeads) {
        console.log(`[WA Queue] WhatsApp Concierge is disabled for org ${orgId} (enabled=${conciergeEnabled}, autoReplyNewLeads=${autoReplyNewLeads}). Skipping auto-reply.`);
        return;
      }

      // 2. Defer to a human who has taken over the conversation
      const takeover = await pool.query(
        `SELECT
           GREATEST(
             (SELECT MAX(created_at) FROM wa_messages
                WHERE conversation_id = $1::uuid
                  AND direction = 'outbound'
                  AND sender_type = 'agent'),
             (SELECT (metadata->>'concierge_handoff_at')::timestamptz
                FROM wa_conversations WHERE id = $1::uuid)
           ) AS last_agent_at,
           (SELECT status FROM wa_conversations WHERE id = $1::uuid) AS conv_status`,
        [conversationId],
      );

      if (humanOwnsConversation(takeover.rows[0]?.last_agent_at, takeover.rows[0]?.conv_status, cfg)) {
        console.log(`[WA Queue] Human agent owns conversation ${conversationId}. Concierge skipping.`);
        return;
      }

      // 3. Handoff determinístico
      if (wantsHumanAgent(text)) {
        const bridge = conciergeHandoffMessage(cfg);
        const whatsapp = new WhatsAppService(env);
        const sendResult = (await whatsapp.sendTextMessage(recipient, bridge)) as {
          messages?: { id?: string }[];
          error?: unknown;
        };
        const metaMessageId = sendResult?.messages?.[0]?.id ?? null;
        const sendStatus = metaMessageId ? "sent" : "failed";
        await addMessage(
          pool,
          conversationId,
          orgId,
          contactId,
          "outbound",
          "system",
          contactId,
          "text",
          bridge,
          metaMessageId ?? `handoff_${Date.now()}`,
          { status: sendStatus, metadata: { autoReply: true, handoff: true } },
        );
        await pool.query(
          `UPDATE wa_conversations
             SET metadata = jsonb_set(COALESCE(metadata, '{}'::jsonb), '{concierge_handoff_at}', to_jsonb(now()::text)),
                 status = 'pending', updated_at = now()
           WHERE id = $1::uuid`,
          [conversationId],
        );
        await createConciergeHandoffTask(pool, orgId, conversationId, text);
        await broadcastToOrg(env, orgId, {
          type: "whatsapp_message",
          conversationId,
          message: {
            content: bridge,
            direction: "outbound",
            messageType: "text",
            status: sendStatus,
          },
        });
        writeEvent(env, { orgId, event: "whatsapp_concierge_handoff" });
        return;
      }

      // 4. Carrega histórico recente
      let history: ReturnType<typeof buildConciergeHistory> = [];
      try {
        const historyRes = await pool.query(
          `SELECT direction, content FROM wa_messages
           WHERE conversation_id = $1::uuid AND message_type = 'text'
             AND direction IN ('inbound', 'outbound')
           ORDER BY created_at DESC LIMIT 10`,
          [conversationId],
        );
        history = buildConciergeHistory([...historyRes.rows].reverse());
      } catch (histErr) {
        console.warn("[WA Queue] Concierge history load failed:", histErr);
      }

      // 5. Gera a resposta do Concierge via IA
      const concierge = await AIConciergeService.processMessage(
        env,
        orgId,
        text,
        history,
        "whatsapp",
      );

      // Guardrail clínico + escopo
      const needsHuman =
        !concierge.answerable || needsHumanApproval(concierge.intent, text);
      if (needsHuman) {
        writeEvent(env, {
          orgId,
          event: concierge.answerable
            ? "whatsapp_concierge_needs_human"
            : "whatsapp_concierge_unanswerable",
        });
        const bridge = conciergeHandoffMessage(cfg);
        const whatsapp = new WhatsAppService(env);
        const sendResult = (await whatsapp.sendTextMessage(recipient, bridge)) as {
          messages?: { id?: string }[];
          error?: unknown;
        };
        const metaMessageId = sendResult?.messages?.[0]?.id ?? null;
        const sendStatus = metaMessageId ? "sent" : "failed";
        await addMessage(
          pool,
          conversationId,
          orgId,
          contactId,
          "outbound",
          "system",
          contactId,
          "text",
          bridge,
          metaMessageId ?? `handoff_${Date.now()}`,
          { status: sendStatus, metadata: { autoReply: true, handoff: true } },
        );
        await pool.query(
          `UPDATE wa_conversations
             SET metadata = jsonb_set(COALESCE(metadata, '{}'::jsonb), '{concierge_handoff_at}', to_jsonb(now()::text)),
                 status = 'pending', updated_at = now()
           WHERE id = $1::uuid`,
          [conversationId],
        );
        await createConciergeHandoffTask(pool, orgId, conversationId, text);
        await broadcastToOrg(env, orgId, {
          type: "whatsapp_message",
          conversationId,
          message: {
            content: bridge,
            direction: "outbound",
            messageType: "text",
            status: sendStatus,
          },
        });
        writeEvent(env, { orgId, event: "whatsapp_concierge_handoff" });
        return;
      }

      // Não repete a apresentação se já saudamos nesta conversa
      const signature = conciergeIdentity(cfg).signature;
      const reply = shouldSkipGreeting(concierge.reply, history, signature)
        ? stripGreetingIntro(concierge.reply, signature)
        : concierge.reply;

      if (!reply || reply.length < 2) return;

      // 6. Envia a resposta de volta ao lead via WhatsApp
      const whatsapp = new WhatsAppService(env);
      const sendResult = (await whatsapp.sendTextMessage(recipient, reply)) as {
        messages?: { id?: string }[];
        error?: unknown;
      };

      const metaMessageId = sendResult?.messages?.[0]?.id ?? null;
      const sendStatus = metaMessageId ? "sent" : "failed";

      // 7. Salva a mensagem do assistente no banco
      await addMessage(
        pool,
        conversationId,
        orgId,
        contactId,
        "outbound",
        "system",
        contactId,
        "text",
        reply,
        metaMessageId ?? `auto_${Date.now()}`,
        { status: sendStatus, metadata: { autoReply: true } },
      );

      // 8. Broadcast para o frontend
      await broadcastToOrg(env, orgId, {
        type: "whatsapp_message",
        conversationId,
        message: {
          content: reply,
          direction: "outbound",
          messageType: "text",
          status: sendStatus,
        },
      });

      writeEvent(env, {
        orgId,
        event: sendStatus === "failed" ? "whatsapp_concierge_failed" : "whatsapp_concierge_replied",
      });

      // Lead confirmou horário → tarefa p/ a equipe efetivar a reserva.
      if (concierge.bookingRequest && sendStatus === "sent") {
        await createConciergeBookingTask(
          pool,
          orgId,
          conversationId,
          concierge.bookingRequest.slotLabel,
          text,
        );
        writeEvent(env, { orgId, event: "whatsapp_concierge_booking" });
      }
    } catch (error) {
      console.error("[WA Queue] Concierge error:", error);
    }
  });
}
