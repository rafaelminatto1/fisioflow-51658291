import { Hono } from "hono";
import { createPool } from "../lib/db";
import { broadcastToOrg } from "../lib/realtime";
import { resolveOrCreateContact } from "../lib/whatsapp-identity";
import {
	findOrCreateConversation,
	addMessage,
} from "../lib/whatsapp-conversations";
import { writeEvent } from "../lib/analytics";
import type { Env } from "../types/env";
import {
	AIConciergeService,
	buildConciergeHistory,
	conciergeHandoffMessage,
	conciergeIdentity,
	createConciergeBookingTask,
	createConciergeHandoffTask,
	humanOwnsConversation,
	resolveWebchatConciergeConfig,
	stripGreetingIntro,
	wantsHumanAgent,
} from "../services/ai-concierge";
import { needsHumanApproval } from "../lib/whatsappApproval";
import { rateLimit } from "../middleware/rateLimit";

/**
 * Chat do site (canal `webchat`) — endpoints públicos para o widget embarcado.
 * O widget posta mensagens; o atendente responde pelo CRM e o widget recebe via polling.
 * CORS: o domínio do site precisa estar em ALLOWED_ORIGINS (ver wrangler.toml).
 * Identidade do visitante: `web:{visitorId}` (uuid gerado no navegador, persistido em localStorage).
 */
const app = new Hono<{ Bindings: Env }>();

const MAX_LEN = 2000;

/**
 * Resposta de handoff quando o concierge não pode responder (fora do escopo
 * ou conteúdo clínico sensível): o visitante não fica no vácuo e o time é
 * acionado via tarefa no CRM.
 */
const HANDOFF_MESSAGE =
	"Boa pergunta! Essa eu vou deixar com a nossa equipe — já avisei aqui e em breve alguém te responde. Se preferir agilizar, chama a gente no WhatsApp: (11) 93433-5858.";

/**
 * Envia a mensagem de handoff (no máx. 1 a cada 30 min por conversa) e cria
 * tarefa p/ o time responder (no máx. 1 por dia por conversa).
 */
async function sendWebchatHandoff(
	env: Env,
	pool: any,
	orgId: string,
	conversationId: string,
	contactId: string,
	visitorId: string,
	visitorQuestion: string,
): Promise<void> {
	const recentHandoff = await pool.query(
		`SELECT 1 FROM wa_messages
     WHERE conversation_id = $1::uuid
       AND meta_message_id LIKE 'web_handoff_%'
       AND created_at > now() - interval '30 minutes'
     LIMIT 1`,
		[conversationId],
	);
	if (recentHandoff.rows.length > 0) return;

	await addMessage(
		pool,
		conversationId,
		orgId,
		contactId,
		"outbound",
		"system",
		contactId,
		"text",
		HANDOFF_MESSAGE,
		`web_handoff_${crypto.randomUUID()}`,
	);
	await broadcastToOrg(env, orgId, {
		type: "webchat_message",
		conversationId,
		message: { content: HANDOFF_MESSAGE, direction: "outbound" },
		contact: { id: contactId, visitorId },
	});
	writeEvent(env, { orgId, event: "webchat_concierge_handoff" });

	try {
		const dupTask = await pool.query(
			`SELECT 1 FROM tarefas
       WHERE organization_id = $1 AND linked_entity_id = $2
         AND titulo ILIKE 'Responder visitante do site%'
         AND created_at > now() - interval '1 day'
       LIMIT 1`,
			[orgId, conversationId],
		);
		if (dupTask.rows.length === 0) {
			await pool.query(
				`INSERT INTO tarefas (organization_id, created_by, titulo, descricao, status, prioridade, tipo,
           order_index, tags, label_ids, checklists, attachments, task_references, dependencies,
           requires_acknowledgment, acknowledgments, linked_entity_type, linked_entity_id)
         VALUES ($1, 'system', $2, $3, 'A_FAZER', 'ALTA', 'TAREFA',
           0, '{}', '{}', '[]', '[]', '[]', '[]', false, '[]', 'conversation', $4)`,
				[
					orgId,
					"Responder visitante do site — pergunta fora do escopo do concierge",
					`O visitante perguntou no chat do site e o concierge não pôde responder automaticamente:\n\n"${visitorQuestion}"\n\nResponder pela conversa de webchat no CRM.`,
					conversationId,
				],
			);
		}
	} catch (taskErr) {
		console.warn("[Webchat] handoff task creation failed:", taskErr);
	}
}

function textOf(content: unknown): string {
	if (typeof content === "string") {
		// jsonb string costuma vir com aspas
		const t = content.trim();
		if (t.startsWith('"') && t.endsWith('"')) {
			try {
				return JSON.parse(t);
			} catch {
				return t;
			}
		}
		return content;
	}
	if (content && typeof content === "object") {
		const r = content as Record<string, unknown>;
		if (typeof r.text === "string") return r.text;
		if (typeof r.body === "string") return r.body;
	}
	return "";
}

async function orgExists(pool: any, orgId: string): Promise<boolean> {
	try {
		const r = await pool.query(
			`SELECT 1 FROM organizations WHERE id = $1 LIMIT 1`,
			[orgId],
		);
		return r.rows.length > 0;
	} catch {
		return false;
	}
}

const webchatIpKey = (c: any) =>
	c.req.header("CF-Connecting-IP") ??
	c.req.header("X-Forwarded-For")?.split(",")[0].trim() ??
	"unknown";

// Endpoint público: cada mensagem grava no banco e pode disparar AI — limita por IP.
const messageRateLimit = rateLimit({
	limit: 30,
	windowSeconds: 600,
	endpoint: "webchat-message",
	keyFn: webchatIpKey,
});

// Polling do widget (1 req/4s por aba) — teto generoso só contra abuso.
const pollRateLimit = rateLimit({
	limit: 600,
	windowSeconds: 600,
	endpoint: "webchat-poll",
	keyFn: webchatIpKey,
});

// Recebe mensagem do visitante.
app.post("/message", messageRateLimit, async (c: any) => {
	let body: {
		org?: string;
		visitorId?: string;
		name?: string;
		phone?: string;
		text?: string;
	};
	try {
		body = await c.req.json();
	} catch {
		return c.json({ error: "Payload inválido" }, 400);
	}

	const orgId = (body.org ?? "").trim();
	const visitorId = (body.visitorId ?? "").trim() || crypto.randomUUID();
	const text = (body.text ?? "").toString().slice(0, MAX_LEN).trim();
	if (!orgId || !text)
		return c.json({ error: "org e text são obrigatórios" }, 400);

	const pool = await createPool(c.env);
	if (!(await orgExists(pool, orgId)))
		return c.json({ error: "Organização inválida" }, 404);

	try {
		const waId = `web:${visitorId}`;
		// Só define o nome quando o visitante informa (1ª resposta). NUNCA sobrescreve
		// um nome já capturado com o default em mensagens seguintes.
		const providedName = body.name?.toString().slice(0, 120).trim() || null;
		const contact = await resolveOrCreateContact(
			pool,
			orgId,
			waId,
			null,
			null,
			null,
			providedName,
		);
		if (!contact) return c.json({ error: "Falha ao criar contato" }, 500);
		// Fallback de exibição apenas se o contato ainda não tem nome.
		if (!contact.display_name) {
			await pool
				.query(
					`UPDATE whatsapp_contacts SET display_name = 'Visitante do site' WHERE id = $1`,
					[contact.id],
				)
				.catch(() => {});
		}

		// Telefone informado pelo visitante via payload ou extraído no próprio texto da mensagem
		let detectedPhone = body.phone ? body.phone.toString().replace(/\D/g, "").slice(0, 15) : "";
		if (!detectedPhone || detectedPhone.length < 10) {
			const phoneMatch = text.match(/(?:\+?55\s?)?(?:\(?([1-9]{2})\)?\s?)?(?:(9\d{4})[-\s]?(\d{4}))/);
			if (phoneMatch) {
				const ddd = phoneMatch[1] || "11";
				detectedPhone = `55${ddd}${phoneMatch[2]}${phoneMatch[3]}`;
			}
		}

		if (detectedPhone && detectedPhone.length >= 10) {
			await pool
				.query(
					`UPDATE whatsapp_contacts SET phone = $2 WHERE id = $1`,
					[contact.id, detectedPhone],
				)
				.catch(() => {});

			// Cria tarefa de alta prioridade no CRM quando o lead deixa seu número no chat do site
			try {
				const dupPhoneTask = await pool.query(
					`SELECT 1 FROM tarefas
           WHERE organization_id = $1 AND linked_entity_id = $2
             AND titulo ILIKE 'Ligar para lead do site%'
             AND created_at > now() - interval '1 day'
           LIMIT 1`,
					[orgId, contact.id],
				);
				if (dupPhoneTask.rows.length === 0) {
					await pool.query(
						`INSERT INTO tarefas (organization_id, created_by, titulo, descricao, status, prioridade, tipo,
               order_index, tags, label_ids, checklists, attachments, task_references, dependencies,
               requires_acknowledgment, acknowledgments, linked_entity_type, linked_entity_id)
             VALUES ($1, 'system', $2, $3, 'A_FAZER', 'ALTA', 'TAREFA',
               0, '{"Origem: Site"}', '{}', '[]', '[]', '[]', '[]', false, '[]', 'contact', $4)`,
						[
							orgId,
							`Ligar para lead do site — WhatsApp: ${detectedPhone}`,
							`O visitante deixou o seu número de WhatsApp no chat do site:\n\nTelefone: ${detectedPhone}\nMensagem: "${text}"\n\nChamar no WhatsApp ou ligar para agendar avaliação.`,
							contact.id,
						],
					);
				}
			} catch (taskErr) {
				console.warn("[Webchat] Task creation for lead phone failed:", taskErr);
			}
		}

		const conversation = await findOrCreateConversation(
			pool,
			orgId,
			contact.id,
			"webchat",
		);
		if (!conversation) return c.json({ error: "Falha ao abrir conversa" }, 500);

		const saved = await addMessage(
			pool,
			conversation.id,
			orgId,
			contact.id,
			"inbound",
			"contact",
			contact.id,
			"text",
			text,
			`web_${crypto.randomUUID()}`,
		);

		await broadcastToOrg(c.env, orgId, {
			type: "webchat_message",
			conversationId: conversation.id,
			message: saved,
			contact: { id: contact.id, visitorId },
		});
		writeEvent(c.env, { orgId, event: "webchat_received" });

		// -- AI Concierge: responde automaticamente --
		// A mensagem de captura de nome (widget manda `name` === texto na 1ª mensagem)
		// não aciona o concierge: o widget já cumprimenta localmente logo em seguida.
		let directReply: string | null = null;
		const isNameCapture = !!providedName && providedName === text;
		try {
			// Carrega config do Concierge da organizacao
			const conciergeCfgRes = await pool.query(
				`SELECT settings->'crm_whatsapp'->'concierge' AS concierge
         FROM organizations WHERE id = $1 LIMIT 1`,
				[orgId],
			);
			const webchatCfg = resolveWebchatConciergeConfig(
				conciergeCfgRes.rows[0]?.concierge,
			);
			const greetingSignature = conciergeIdentity(
				conciergeCfgRes.rows[0]?.concierge,
			).signature;
			const rawConciergeCfg = (() => {
				const raw = conciergeCfgRes.rows[0]?.concierge;
				if (typeof raw === "string") {
					try {
						return JSON.parse(raw);
					} catch {
						return {};
					}
				}
				return raw ?? {};
			})();

			if (webchatCfg.enabled && !isNameCapture) {
				// Re-check: um humano assumiu a conversa? (unificado com
				// WhatsApp/Instagram via humanOwnsConversation + humanReplyPauseHours).
				const takeover = await pool.query(
					`SELECT
             (SELECT MAX(created_at) FROM wa_messages
                WHERE conversation_id = $1::uuid
                  AND direction = 'outbound'
                  AND sender_type = 'agent') AS last_agent_at,
             (SELECT status FROM wa_conversations WHERE id = $1::uuid) AS conv_status`,
					[conversation.id],
				);

				if (
					!humanOwnsConversation(
						takeover.rows[0]?.last_agent_at,
						takeover.rows[0]?.conv_status,
						rawConciergeCfg,
					)
				) {
					// Handoff determinístico (antes do LLM): o visitante pediu um humano.
					if (wantsHumanAgent(text)) {
						const bridge = conciergeHandoffMessage(rawConciergeCfg);
						await addMessage(
							pool,
							conversation.id,
							orgId,
							contact.id,
							"outbound",
							"system",
							contact.id,
							"text",
							bridge,
							`web_handoff_${crypto.randomUUID()}`,
						);
						await pool.query(
							`UPDATE wa_conversations
               SET metadata = jsonb_set(COALESCE(metadata, '{}'::jsonb), '{concierge_handoff_at}', to_jsonb(now()::text)),
                   status = 'pending', updated_at = now()
             WHERE id = $1::uuid`,
							[conversation.id],
						);
						await createConciergeHandoffTask(pool, orgId, conversation.id, text);
						await broadcastToOrg(c.env, orgId, {
							type: "webchat_message",
							conversationId: conversation.id,
							message: { content: bridge, direction: "outbound" },
							contact: { id: contact.id, visitorId },
						});
						writeEvent(c.env, { orgId, event: "webchat_concierge_handoff" });
						directReply = bridge;
					} else {
						// Busca historico recente para contexto (ultimas 10 mensagens)
						let history: ReturnType<typeof buildConciergeHistory> = [];
						try {
							const historyRes = await pool.query(
								`SELECT direction, content FROM wa_messages
                 WHERE conversation_id = $1::uuid AND message_type = 'text'
                   AND direction IN ('inbound', 'outbound')
                 ORDER BY created_at DESC LIMIT 10`,
								[conversation.id],
							);
							history = buildConciergeHistory([...historyRes.rows].reverse());
							// Remove a mensagem atual (já persistida) do fim — ela é passada à parte.
							const last = history[history.length - 1];
							if (last && last.role === "user" && last.content === text)
								history.pop();
						} catch (histErr) {
							console.warn(
								"[Webchat] Concierge history load failed:",
								histErr,
							);
						}

						const concierge = await AIConciergeService.processMessage(
							c.env,
							orgId,
							text,
							history,
							"webchat",
						);

						// Fora do escopo OU conteúdo clínico sensível → humano assume.
						const needsHuman =
							!concierge.answerable || needsHumanApproval(concierge.intent, text);
						if (needsHuman) {
							writeEvent(c.env, {
								orgId,
								event: concierge.answerable
									? "webchat_concierge_needs_human"
									: "webchat_concierge_unanswerable",
							});
							await sendWebchatHandoff(
								c.env,
								pool,
								orgId,
								conversation.id,
								contact.id,
								visitorId,
								text,
							);
							directReply = conciergeHandoffMessage(rawConciergeCfg);
						} else {
							// Remove frase de apresentação duplicada
							const reply = stripGreetingIntro(concierge.reply, greetingSignature);

							if (reply && reply.length >= 2) {
								await addMessage(
									pool,
									conversation.id,
									orgId,
									contact.id,
									"outbound",
									"system",
									contact.id,
									"text",
									reply,
									`web_auto_${crypto.randomUUID()}`,
								);

								// Broadcast para atualizar o CRM em tempo real
								await broadcastToOrg(c.env, orgId, {
									type: "webchat_message",
									conversationId: conversation.id,
									message: { content: reply, direction: "outbound" },
									contact: { id: contact.id, visitorId },
								});

								writeEvent(c.env, {
									orgId,
									event: "webchat_concierge_replied",
								});

								if (concierge.bookingRequest) {
									await createConciergeBookingTask(
										pool,
										orgId,
										conversation.id,
										concierge.bookingRequest.slotLabel,
										text,
									);
									writeEvent(c.env, { orgId, event: "webchat_concierge_booking" });
								}
								directReply = reply;
							}
						}
					}
				}
			}
		} catch (conciergeErr) {
			console.error("[Webchat] Concierge error:", conciergeErr);
		}

		return c.json({ ok: true, visitorId, reply: directReply });
	} catch (err) {
		console.error("[Webchat] POST /message error:", err);
		return c.json({ error: "Erro interno" }, 500);
	}
});

// Polling: respostas do atendente desde `after`.
app.get("/poll", pollRateLimit, async (c) => {
	const orgId = (c.req.query("org") ?? "").trim();
	const visitorId = (c.req.query("visitorId") ?? "").trim();
	const after = c.req.query("after") ?? "1970-01-01T00:00:00Z";
	if (!orgId || !visitorId) return c.json({ messages: [] });

	const pool = await createPool(c.env);
	try {
		const conv = await pool.query(
			`SELECT c.id FROM wa_conversations c
       JOIN whatsapp_contacts wc ON wc.id = c.contact_id
       WHERE c.organization_id = $1 AND c.channel = 'webchat' AND wc.wa_id = $2
       ORDER BY c.updated_at DESC LIMIT 1`,
			[orgId, `web:${visitorId}`],
		);
		if (conv.rows.length === 0) return c.json({ messages: [] });

		// `at` precisa sair com precisão de MICROSSEGUNDOS: o widget ecoa esse valor
		// como `after` e o Postgres compara contra timestamptz(µs). Serializar via JS
		// Date trunca em ms e a última mensagem volta em todo poll (loop no widget).
		const msgs = await pool.query(
			`SELECT id, content,
              to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS at
       FROM wa_messages
       WHERE conversation_id = $1 AND direction = 'outbound' AND created_at > $2
       ORDER BY created_at ASC LIMIT 50`,
			[conv.rows[0].id, after],
		);
		return c.json({
			messages: msgs.rows.map((m: any) => ({
				id: m.id,
				text: textOf(m.content),
				at: m.at,
			})),
		});
	} catch (err) {
		console.error("[Webchat] GET /poll error:", err);
		return c.json({ messages: [] });
	}
});

// Widget embarcável (vanilla JS, sem dependências).
app.get("/widget.js", (_c) => {
	const js = `(function(){
  var s = document.currentScript || document.querySelector('script[data-org]');
  var ORG = (s && s.getAttribute('data-org')) || window.FISIOFLOW_WEBCHAT_ORG;
  var API = (s && s.getAttribute('data-api')) || 'https://api-pro.moocafisio.com.br';
  var TITLE = (s && s.getAttribute('data-title')) || 'Activity Fisioterapia';
  if (!ORG) { console.warn('[FisioFlow webchat] data-org ausente'); return; }
  var isLeft = (s && s.getAttribute('data-position')) === 'left';
  var POS = isLeft ? 'left:20px' : 'right:20px';
  var BOT = (s && s.getAttribute('data-bottom')) || '24';
  var VID = localStorage.getItem('ff_webchat_vid') || (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()));
  localStorage.setItem('ff_webchat_vid', VID);
  var last = '1970-01-01T00:00:00Z', open = false, timer = null, seenIds = new Set();

  function greet() {
    var h;
    try {
      h = parseInt(new Intl.DateTimeFormat('pt-BR', { hour: 'numeric', hour12: false, timeZone: 'America/Sao_Paulo' }).format(new Date()), 10);
    } catch(e) {
      h = (new Date().getUTCHours() - 3 + 24) % 24;
    }
    var saudacao = h >= 5 && h < 12 ? 'bom dia' : h < 18 ? 'boa tarde' : 'boa noite';
    return 'Olá, ' + saudacao + ', tudo bem?\\nSou o Rafael da Activity Fisioterapia\\nComo posso ajudar?';
  }

  var side = isLeft ? 'left:0' : 'right:0';
  var c = document.createElement('div');
  c.id = 'fisioflow-webchat';
  c.style.cssText = 'position:fixed;' + POS + ';bottom:' + BOT + 'px;z-index:99999;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;';

  c.innerHTML = 
    '<button id="ffb" aria-label="Abrir chat" style="width:60px;height:60px;border:none;border-radius:50%;background:linear-gradient(135deg,#0077c8,#00a8ff);color:#fff;font-size:26px;cursor:pointer;box-shadow:0 8px 24px rgba(0,119,200,0.38);display:flex;align-items:center;justify-content:center;transition:transform .2s ease,box-shadow .2s ease;outline:none;">' +
      '<svg id="ffb_icon" viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path>' +
      '</svg>' +
    '</button>' +
    '<div id="ffp" style="position:absolute;bottom:74px;' + side + ';display:none;flex-direction:column;width:360px;height:510px;max-width:calc(100vw - 32px);max-height:calc(100vh - 100px);background:#fff;border-radius:18px;overflow:hidden;box-shadow:0 20px 48px rgba(0,0,0,0.22);border:1px solid rgba(0,0,0,0.06);">' +
      '<div style="background:linear-gradient(135deg,#0077c8 0%,#0095ff 100%);color:#fff;padding:14px 16px;font-weight:600;display:flex;justify-content:space-between;align-items:center;box-shadow:0 2px 10px rgba(0,119,200,0.2);">' +
        '<div style="display:flex;align-items:center;gap:10px;">' +
          '<div style="position:relative;width:38px;height:38px;border-radius:50%;background:#ffffff;display:flex;align-items:center;justify-content:center;color:#0077c8;font-weight:700;font-size:15px;box-shadow:0 2px 6px rgba(0,0,0,0.12);">' +
            'RF' +
            '<span style="position:absolute;bottom:0;right:0;width:10px;height:10px;background:#22c55e;border:2px solid #fff;border-radius:50%;"></span>' +
          '</div>' +
          '<div>' +
            '<div style="font-size:15px;font-weight:700;line-height:1.2;">Rafael • ' + TITLE + '</div>' +
            '<div style="font-size:11.5px;opacity:0.92;font-weight:400;display:flex;align-items:center;gap:4px;margin-top:2px;">' +
              '<span>Online agora • Atendimento imediato</span>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<button id="ffc" aria-label="Fechar chat" style="background:rgba(255,255,255,0.18);border:none;color:#fff;width:28px;height:28px;border-radius:50%;cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:15px;transition:background .2s;">✕</button>' +
      '</div>' +
      '<div id="ffm" style="flex:1;overflow-y:auto;padding:14px;background:#f8fafc;font-size:14px;line-height:1.45;display:flex;flex-direction:column;gap:10px;"></div>' +
      '<div style="display:flex;flex-direction:column;padding:10px 12px;border-top:1px solid #e2e8f0;background:#fff;">' +
        '<div style="display:flex;gap:8px;align-items:flex-end;">' +
          '<textarea id="ffi" rows="1" placeholder="Escreva sua mensagem..." style="flex:1;border:1px solid #cbd5e1;border-radius:12px;padding:9px 12px;font-size:13.5px;font-family:inherit;outline:none;resize:none;max-height:100px;line-height:1.4;box-sizing:border-box;background:#fff;transition:border-color .15s;"></textarea>' +
          '<button id="ffs" aria-label="Enviar" style="width:38px;height:38px;border:none;background:linear-gradient(135deg,#0077c8,#0095ff);color:#fff;border-radius:10px;cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0;box-shadow:0 3px 10px rgba(0,119,200,0.3);transition:transform .15s;">' +
            '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' +
              '<line x1="22" y1="2" x2="11" y2="13"></line>' +
              '<polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>' +
            '</svg>' +
          '</button>' +
        '</div>' +
        '<div style="font-size:10px;color:#94a3b8;margin-top:5px;text-align:center;user-select:none;">Pressione Enter para enviar • Shift + Enter para quebra de linha</div>' +
      '</div>' +
    '</div>';

  document.body.appendChild(c);

  var p = c.querySelector('#ffp');
  var m = c.querySelector('#ffm');
  var i = c.querySelector('#ffi');
  var ffc = c.querySelector('#ffc');
  var ffb = c.querySelector('#ffb');
  var typingElem = null;

  ffb.onmouseover = function() { ffb.style.transform = 'scale(1.06)'; };
  ffb.onmouseout = function() { ffb.style.transform = 'scale(1)'; };

  function fmt(t) {
    if (!t) return '';
    var reLink = new RegExp('\\[([^\\]]+)\\]\\((https?:\\/\\/[^\\s)]+)\\)', 'g');
    var res = t.replace(reLink, function(_, lbl, url) {
      return '___WA_BTN_START___' + url + '___WA_BTN_MID___' + lbl + '___WA_BTN_END___';
    });
    var esc = res.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    esc = esc.replace(/___WA_BTN_START___(.*?)___WA_BTN_MID___(.*?)___WA_BTN_END___/g, function(_, url, lbl) {
      var displayLbl = lbl.trim().indexOf('💬') === 0 ? lbl : '💬 ' + lbl;
      return '<a href="' + url + '" target="_blank" rel="noopener" style="display:flex;align-items:center;justify-content:center;gap:6px;margin:8px 0 4px;padding:10px 14px;background:#25D366;color:#fff;font-weight:700;text-align:center;border-radius:20px;text-decoration:none;box-shadow:0 3px 10px rgba(37,211,102,0.35);font-size:13px;transition:opacity .2s;">' + displayLbl + '</a>';
    });
    var reWa = new RegExp('(^|[\\s\\n])((https?:\\/\\/wa\\.me\\/[^\\s<]+))', 'g');
    esc = esc.replace(reWa, function(_, prefix, url) {
      return prefix + '<a href="' + url + '" target="_blank" rel="noopener" style="display:flex;align-items:center;justify-content:center;gap:6px;margin:8px 0 4px;padding:10px 14px;background:#25D366;color:#fff;font-weight:700;text-align:center;border-radius:20px;text-decoration:none;box-shadow:0 3px 10px rgba(37,211,102,0.35);font-size:13px;">💬 Falar no WhatsApp Oficial</a>';
    });
    return esc;
  }

  function add(t, mine) {
    var d = document.createElement('div');
    d.style.cssText = 'display:flex;flex-direction:column;' + (mine ? 'align-items:flex-end;' : 'align-items:flex-start;');
    var b = document.createElement('div');
    if (mine) {
      b.textContent = t;
      b.style.cssText = 'max-width:82%;padding:9px 13px;border-radius:14px 14px 2px 14px;white-space:pre-wrap;word-break:break-word;overflow-wrap:break-word;background:linear-gradient(135deg,#0077c8,#0095ff);color:#fff;font-size:13.5px;box-shadow:0 2px 8px rgba(0,119,200,0.22);';
    } else {
      b.innerHTML = fmt(t);
      b.style.cssText = 'max-width:85%;padding:10px 14px;border-radius:14px 14px 14px 2px;white-space:pre-wrap;word-break:break-word;overflow-wrap:break-word;background:#fff;color:#1e293b;border:1px solid #e2e8f0;font-size:13.5px;box-shadow:0 2px 6px rgba(0,0,0,0.04);';
    }
    d.appendChild(b);
    m.appendChild(d);
    m.scrollTop = m.scrollHeight;
  }

  function setTyping(loading) {
    if (loading && !typingElem) {
      typingElem = document.createElement('div');
      typingElem.style.cssText = 'display:flex;align-items:center;gap:6px;padding:8px 12px;background:#fff;border:1px solid #e2e8f0;border-radius:12px 12px 12px 2px;width:fit-content;box-shadow:0 2px 6px rgba(0,0,0,0.04);font-size:12px;color:#64748b;';
      typingElem.innerHTML = '<span>Rafael digitando</span><span style="display:inline-flex;gap:3px;"><span style="width:4px;height:4px;background:#0077c8;border-radius:50%;"></span><span style="width:4px;height:4px;background:#0077c8;border-radius:50%;"></span><span style="width:4px;height:4px;background:#0077c8;border-radius:50%;"></span></span>';
      m.appendChild(typingElem);
      m.scrollTop = m.scrollHeight;
    } else if (!loading && typingElem) {
      if (typingElem.parentNode) typingElem.parentNode.removeChild(typingElem);
      typingElem = null;
    }
  }

  function poll() {
    fetch(API + '/api/webchat/poll?org=' + encodeURIComponent(ORG) + '&visitorId=' + encodeURIComponent(VID) + '&after=' + encodeURIComponent(last))
      .then(function(r) { return r.json(); })
      .then(function(d) {
        (d.messages || []).forEach(function(x) {
          if (!seenIds.has(x.id)) {
            seenIds.add(x.id);
            add(x.text, false);
            last = x.at;
          }
        });
      })
      .catch(function() {});
  }

  function send() {
    var t = i.value.trim();
    if (!t) return;
    i.value = '';
    i.style.height = 'auto';
    add(t, true);
    setTyping(true);
    var payload = { org: ORG, visitorId: VID, text: t };
    fetch(API + '/api/webchat/message', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
    .then(function(r) { return r.json(); })
    .then(function(d) {
      setTyping(false);
      if (d && d.reply) {
        add(d.reply, false);
      }
    })
    .catch(function() {
      setTyping(false);
    });
  }

  ffb.onclick = function() {
    open = !open;
    p.style.display = open ? 'flex' : 'none';
    if (open) {
      if (!m.childNodes.length) {
        add(greet(), false);
      }
      setTimeout(function() { i.focus(); }, 100);
      poll();
      if (!timer) timer = setInterval(poll, 4000);
    }
  };

  if (ffc) {
    ffc.onclick = function() {
      open = false;
      p.style.display = 'none';
    };
  }

  c.querySelector('#ffs').onclick = send;

  i.addEventListener('keydown', function(e) {
    if (e.key === 'Enter') {
      if (e.shiftKey) {
        // Shift + Enter: allow newline
        return;
      }
      e.preventDefault();
      send();
    }
  });

  i.addEventListener('input', function() {
    i.style.height = 'auto';
    i.style.height = Math.min(i.scrollHeight, 100) + 'px';
  });

  i.addEventListener('focus', function() {
    i.style.borderColor = '#0077c8';
  });
  i.addEventListener('blur', function() {
    i.style.borderColor = '#cbd5e1';
  });
})();`;
	return new Response(js, {
		headers: {
			"Content-Type": "application/javascript; charset=utf-8",
			"Cache-Control": "no-cache, no-store, must-revalidate",
		},
	});
});

export { app as webchatRoutes };
