import { Hono } from "hono";
import { createPool, runWithOrg } from "../lib/db";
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
		attribution?: {
			pageUrl?: string;
			pageTitle?: string;
			referrer?: string;
			utm?: {
				source?: string;
				medium?: string;
				campaign?: string;
				term?: string;
				content?: string;
			};
		};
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

	return await runWithOrg(orgId, async () => {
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
						`UPDATE whatsapp_contacts SET phone_e164 = $2 WHERE id = $1`,
						[contact.id, detectedPhone],
					)
					.catch(() => {});

				// Cria tarefa de alta prioridade no CRM quando o lead deixa seu número no chat do site
				try {
					const dupPhoneTask = await pool.query(
						`SELECT 1 FROM tarefas
	           WHERE organization_id = $1 AND linked_entity_id = $2
	             AND titulo ILIKE '%lead do site%'
	             AND created_at > now() - interval '1 day'
	           LIMIT 1`,
						[orgId, contact.id],
					);
					if (dupPhoneTask.rows.length === 0) {
						const pageOrigin = body.attribution?.pageTitle || body.attribution?.pageUrl || "Site Oficial";
						const utmCampaign = body.attribution?.utm?.campaign ? ` (Campanha: ${body.attribution.utm.campaign})` : "";
						await pool.query(
							`INSERT INTO tarefas (organization_id, created_by, titulo, descricao, status, prioridade, tipo,
	               order_index, tags, label_ids, checklists, attachments, task_references, dependencies,
	               requires_acknowledgment, acknowledgments, linked_entity_type, linked_entity_id)
	             VALUES ($1, 'system', $2, $3, 'A_FAZER', 'ALTA', 'TAREFA',
	               0, '{"Origem: Site", "Lead Quente"}', '{}', '[]', '[]', '[]', '[]', false, '[]', 'contact', $4)`,
							[
								orgId,
								`⚡ Lead Quente do Site — WhatsApp: ${detectedPhone}${utmCampaign}`,
								`Novo lead capturado no chat do site!\n\nNome: ${contact.display_name || providedName || "Não informado"}\nWhatsApp: ${detectedPhone}\nPágina de Origem: ${pageOrigin}\nPrimeira mensagem: "${text}"\n\n👉 Chame no WhatsApp para agendar a primeira avaliação!`,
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

		// Grava dados de atribuição de marketing no metadata da conversa se presentes
		if (body.attribution && typeof body.attribution === "object") {
			await pool
				.query(
					`UPDATE wa_conversations
					 SET metadata = jsonb_set(
						 COALESCE(metadata, '{}'::jsonb),
						 '{attribution}',
						 $2::jsonb
					 ),
					 updated_at = now()
					 WHERE id = $1::uuid`,
					[conversation.id, JSON.stringify(body.attribution)],
				)
				.catch(() => {});
		}

		if (detectedPhone && detectedPhone.length >= 10) {
			await pool
				.query(
					`UPDATE wa_conversations
					 SET metadata = jsonb_set(COALESCE(metadata, '{}'::jsonb), '{lead_phone}', to_jsonb($2::text)),
					     updated_at = now()
					 WHERE id = $1::uuid`,
					[conversation.id, detectedPhone],
				)
				.catch(() => {});
		}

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
			contact: {
				id: contact.id,
				visitorId,
				name: contact.display_name || providedName,
				phone: detectedPhone || contact.phone_e164,
			},
			attribution: body.attribution,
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
				// Re-check: um humano assumiu a conversa?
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
});

// Polling: respostas do atendente desde `after`.
app.get("/poll", pollRateLimit, async (c) => {
	const orgId = (c.req.query("org") ?? "").trim();
	const visitorId = (c.req.query("visitorId") ?? "").trim();
	const after = c.req.query("after") ?? "1970-01-01T00:00:00Z";
	if (!orgId || !visitorId) return c.json({ messages: [] });

	const pool = await createPool(c.env);
	return await runWithOrg(orgId, async () => {
		try {
			const conv = await pool.query(
				`SELECT c.id FROM wa_conversations c
	       JOIN whatsapp_contacts wc ON wc.id = c.contact_id
	       WHERE c.organization_id = $1 AND c.channel = 'webchat' AND wc.wa_id = $2
	       ORDER BY c.updated_at DESC LIMIT 1`,
				[orgId, `web:${visitorId}`],
			);
			if (conv.rows.length === 0) return c.json({ messages: [] });

			// `at` precisa sair com precisão de MICROSSEGUNDOS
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
});

// Widget embarcável (vanilla JS com alta conversão, sem dependências).
app.get("/widget.js", (_c) => {
	const js = `(function(){
  var s=document.currentScript||document.querySelector('script[data-org]');
  var ORG=(s&&s.getAttribute('data-org'))||window.FISIOFLOW_WEBCHAT_ORG;
  var API=(s&&s.getAttribute('data-api'))||'https://api-pro.moocafisio.com.br';
  var TITLE=(s&&s.getAttribute('data-title'))||'Activity Fisioterapia';
  var SUBTITLE=(s&&s.getAttribute('data-subtitle'))||'🟢 Online agora • Atendimento rápido';
  var WA_PHONE=(s&&s.getAttribute('data-phone'))||'5511934335858';
  if(!ORG){console.warn('[FisioFlow webchat] data-org ausente');return;}
  var POS=(s&&s.getAttribute('data-position'))==='left'?'left:20px':'right:20px';
  var BOT=(s&&s.getAttribute('data-bottom'))||'20';
  var VID=localStorage.getItem('ff_webchat_vid')||(crypto.randomUUID?crypto.randomUUID():String(Date.now()));
  localStorage.setItem('ff_webchat_vid',VID);
  var last='1970-01-01T00:00:00Z',open=false,timer=null,seenIds=new Set();
  var NAME=localStorage.getItem('ff_webchat_name')||'';
  var PHONE=localStorage.getItem('ff_webchat_phone')||'';

  // Coleta de parâmetros UTM e Atribuição
  function getAttribution(){
    var u={};
    try {
      var sp=new URLSearchParams(window.location.search);
      ['source','medium','campaign','term','content'].forEach(function(k){
        var v=sp.get('utm_'+k);
        if(v) u[k]=v.slice(0,100);
      });
    } catch(e){}
    return {
      pageUrl: window.location.href.slice(0, 300),
      pageTitle: (document.title || '').slice(0, 150),
      referrer: (document.referrer || '').slice(0, 300),
      utm: Object.keys(u).length ? u : undefined
    };
  }

  function greet(){
    var h;
    try{
      h=parseInt(new Intl.DateTimeFormat('pt-BR',{hour:'numeric',hour12:false,timeZone:'America/Sao_Paulo'}).format(new Date()),10);
    }catch(e){
      h=(new Date().getUTCHours()-3+24)%24;
    }
    var s=h>=5&&h<12?'Bom dia':h<18?'Boa tarde':'Boa noite';
    return s+', tudo bem?\\nSou o assistente virtual da Activity Fisioterapia.\\nComo podemos te ajudar hoje?';
  }

  var side=(s&&s.getAttribute('data-position'))==='left'?'left:0':'right:0';

  // Injeção de Estilos
  var style=document.createElement('style');
  style.textContent=''+
  '#fisioflow-webchat *{box-sizing:border-box;margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;}'+
  '#ff-teaser{position:absolute;bottom:70px;'+side+';background:#1e293b;color:#fff;padding:10px 14px;border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,0.22);font-size:13px;line-height:1.4;width:240px;cursor:pointer;animation:ff-fade-in 0.3s ease-out;display:flex;align-items:center;gap:8px;z-index:99998;}'+
  '#ff-teaser:hover{background:#0f172a;}'+
  '#ff-teaser-close{font-size:14px;color:#94a3b8;cursor:pointer;padding:2px 4px;margin-left:auto;}'+
  '#ff-teaser-close:hover{color:#fff;}'+
  '#ff-chips{display:flex;gap:6px;overflow-x:auto;padding:8px 12px;background:#f8fafc;border-top:1px solid #e2e8f0;scrollbar-width:none;}'+
  '#ff-chips::-webkit-scrollbar{display:none;}'+
  '.ff-chip{white-space:nowrap;background:#ffffff;border:1px solid #cbd5e1;color:#1e293b;border-radius:16px;padding:5px 11px;font-size:12px;font-weight:600;cursor:pointer;transition:all 0.15s ease;display:inline-flex;align-items:center;gap:4px;}'+
  '.ff-chip:hover{background:#1f7aec;color:#ffffff;border-color:#1f7aec;transform:translateY(-1px);box-shadow:0 2px 6px rgba(31,122,236,0.25);}'+
  '.ff-chip.wa{border-color:#25D366;color:#166534;background:#f0fdf4;}'+
  '.ff-chip.wa:hover{background:#25D366;color:#ffffff;border-color:#25D366;}'+
  '.ff-dots{display:inline-flex;align-items:center;gap:4px;padding:6px 10px;}'+
  '.ff-dots span{width:6px;height:6px;background:#94a3b8;border-radius:50%;animation:ff-blink 1.4s infinite both;}'+
  '.ff-dots span:nth-child(2){animation-delay:0.2s;}'+
  '.ff-dots span:nth-child(3){animation-delay:0.4s;}'+
  '@keyframes ff-blink{0%,80%,100%{opacity:0.2;transform:scale(0.8);}40%{opacity:1;transform:scale(1.1);}}'+
  '@keyframes ff-fade-in{from{opacity:0;transform:translateY(10px);}to{opacity:1;transform:translateY(0);}}'+
  '@keyframes ff-pulse{0%{box-shadow:0 0 0 0 rgba(31,122,236,0.5);}70%{box-shadow:0 0 0 12px rgba(31,122,236,0);}}';
  document.head.appendChild(style);

  var c=document.createElement('div');
  c.id='fisioflow-webchat';
  c.style.cssText='position:fixed;'+POS+';bottom:'+BOT+'px;z-index:99999;';

  c.innerHTML=''+
  '<div id="ff-teaser" style="display:none">'+
  '  <span>👋 Olá! Precisa de ajuda com horários ou tratamentos?</span>'+
  '  <span id="ff-teaser-close">✕</span>'+
  '</div>'+
  '<button id="ffb" aria-label="Abrir chat de atendimento" style="width:58px;height:58px;border:none;border-radius:50%;background:#1f7aec;color:#fff;font-size:24px;cursor:pointer;box-shadow:0 8px 24px rgba(31,122,236,0.35);display:flex;align-items:center;justify-content:center;transition:transform 0.2s ease, background 0.2s;animation:ff-pulse 2.5s infinite;">💬</button>'+
  '<div id="ffp" style="position:absolute;bottom:72px;'+side+';display:none;flex-direction:column;width:340px;height:480px;max-width:calc(100vw - 32px);background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 16px 48px rgba(15,23,42,0.22);border:1px solid #e2e8f0;">'+
  '  <div style="background:#1f7aec;color:#fff;padding:12px 14px;display:flex;justify-content:space-between;align-items:center;">'+
  '    <div style="display:flex;flex-direction:column;gap:2px">'+
  '      <span style="font-weight:700;font-size:14px;letter-spacing:-0.2px">'+TITLE+'</span>'+
  '      <span style="font-size:11px;opacity:0.9;font-weight:500">'+SUBTITLE+'</span>'+
  '    </div>'+
  '    <span id="ffc" style="cursor:pointer;font-size:18px;opacity:0.85;padding:4px">✕</span>'+
  '  </div>'+
  '  <div id="ffm" style="flex:1;overflow-y:auto;padding:12px;background:#f8fafc;font-size:13.5px;display:flex;flex-direction:column;gap:8px"></div>'+
  '  <div id="ff-chips">'+
  '    <button type="button" class="ff-chip" data-msg="Gostaria de agendar uma avaliação">📅 Agendar</button>'+
  '    <button type="button" class="ff-chip" data-msg="Quais são os valores e convênios atendidos?">💰 Valores</button>'+
  '    <button type="button" class="ff-chip" data-msg="Qual é o endereço da clínica?">📍 Onde Fica</button>'+
  '    <button type="button" class="ff-chip wa" data-action="whatsapp">💬 WhatsApp</button>'+
  '  </div>'+
  '  <div style="display:flex;gap:6px;padding:10px 12px;border-top:1px solid #e2e8f0;background:#fff">'+
  '    <input id="ffi" placeholder="Escreva sua dúvida aqui..." style="flex:1;border:1px solid #cbd5e1;border-radius:10px;padding:9px 12px;font-size:13.5px;outline:none;background:#f8fafc;color:#0f172a;">'+
  '    <button id="ffs" aria-label="Enviar" style="border:none;background:#1f7aec;color:#fff;border-radius:10px;padding:0 14px;cursor:pointer;font-size:15px;display:flex;align-items:center;justify-content:center;transition:background 0.15s">➤</button>'+
  '  </div>'+
  '</div>';

  document.body.appendChild(c);

  var p=c.querySelector('#ffp'),
      m=c.querySelector('#ffm'),
      i=c.querySelector('#ffi'),
      ffc=c.querySelector('#ffc'),
      teaser=c.querySelector('#ff-teaser'),
      teaserClose=c.querySelector('#ff-teaser-close');

  // Exibir teaser proativo após 6 segundos se o chat não foi aberto
  var teaserTimer=setTimeout(function(){
    if(!open && !sessionStorage.getItem('ff_teaser_dismissed')){
      teaser.style.display='flex';
    }
  }, 6000);

  if(teaserClose){
    teaserClose.onclick=function(e){
      e.stopPropagation();
      teaser.style.display='none';
      sessionStorage.setItem('ff_teaser_dismissed','1');
    };
  }

  if(teaser){
    teaser.onclick=function(){
      teaser.style.display='none';
      sessionStorage.setItem('ff_teaser_dismissed','1');
      toggleChat(true);
    };
  }

  function fmt(t){
    if(!t)return'';
    var reLink=new RegExp('\\[([^\\]]+)\\]\\((https?:\\/\\/[^\\s)]+)\\)','g');
    var res=t.replace(reLink,function(_,lbl,url){
      return '___WA_BTN_START___'+url+'___WA_BTN_MID___'+lbl+'___WA_BTN_END___';
    });
    var esc=res.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
    esc=esc.replace(/___WA_BTN_START___(.*?)___WA_BTN_MID___(.*?)___WA_BTN_END___/g, function(_,url,lbl){
      var displayLbl = lbl.trim().indexOf('💬') === 0 ? lbl : '💬 ' + lbl;
      return '<a href="'+url+'" target="_blank" rel="noopener" style="display:block;margin:8px 0 4px;padding:9px 14px;background:#25D366;color:#fff;font-weight:700;text-align:center;border-radius:12px;text-decoration:none;box-shadow:0 3px 10px rgba(37,211,102,0.3);font-size:12.5px">'+displayLbl+'</a>';
    });
    var reWa=new RegExp('(^|[\\s\\n])((https?:\\/\\/wa\\.me\\/[^\\s<]+))','g');
    esc=esc.replace(reWa,function(_,prefix,url){
      return prefix+'<a href="'+url+'" target="_blank" rel="noopener" style="display:block;margin:8px 0 4px;padding:9px 14px;background:#25D366;color:#fff;font-weight:700;text-align:center;border-radius:12px;text-decoration:none;box-shadow:0 3px 10px rgba(37,211,102,0.3);font-size:12.5px">💬 Falar no WhatsApp Oficial</a>';
    });
    return esc;
  }

  function add(t,mine){
    var d=document.createElement('div');
    d.style.cssText='margin:2px 0;display:flex;'+(mine?'justify-content:flex-end':'justify-content:flex-start');
    var b=document.createElement('div');
    if(mine){
      b.textContent=t;
      b.style.cssText='max-width:85%;padding:8px 12px;border-radius:14px 14px 2px 14px;background:#1f7aec;color:#ffffff;font-weight:500;box-shadow:0 1px 3px rgba(0,0,0,0.08);';
    }else{
      b.innerHTML=fmt(t);
      b.style.cssText='max-width:85%;padding:8px 12px;border-radius:14px 14px 14px 2px;background:#ffffff;color:#0f172a;border:1px solid #e2e8f0;box-shadow:0 1px 3px rgba(0,0,0,0.04);line-height:1.4;';
    }
    d.appendChild(b);
    m.appendChild(d);
    m.scrollTop=m.scrollHeight;
  }

  var typingEl=null;
  function showTyping(show){
    if(show && !typingEl){
      typingEl=document.createElement('div');
      typingEl.style.cssText='margin:2px 0;display:flex;justify-content:flex-start;';
      var b=document.createElement('div');
      b.className='ff-dots';
      b.style.cssText='background:#ffffff;border:1px solid #e2e8f0;border-radius:14px;padding:8px 12px;box-shadow:0 1px 3px rgba(0,0,0,0.04);';
      b.innerHTML='<span></span><span></span><span></span>';
      typingEl.appendChild(b);
      m.appendChild(typingEl);
      m.scrollTop=m.scrollHeight;
    }else if(!show && typingEl){
      if(typingEl.parentNode) typingEl.parentNode.removeChild(typingEl);
      typingEl=null;
    }
  }

  function poll(){
    fetch(API+'/api/webchat/poll?org='+encodeURIComponent(ORG)+'&visitorId='+encodeURIComponent(VID)+'&after='+encodeURIComponent(last))
      .then(function(r){return r.json()})
      .then(function(d){
        (d.messages||[]).forEach(function(x){
          if(!seenIds.has(x.id)){
            seenIds.add(x.id);
            add(x.text,false);
            last=x.at;
          }
        });
      })
      .catch(function(){});
  }

  function send(customText){
    var t=(typeof customText==='string'?customText:i.value).trim();
    if(!t)return;
    if(typeof customText!=='string') i.value='';
    add(t,true);

    var firstName=!NAME;
    var payload={
      org: ORG,
      visitorId: VID,
      text: t,
      attribution: getAttribution()
    };

    // Detecção se o texto contém número de telefone
    var phoneMatch=t.match(/(?:(?:\\+|00)?(55)\\s?)?(?:\\(?([1-9]{2})\\)?\\s?)?(?:(9\\d{4})[-\\s]?(\\d{4}))/);
    if(phoneMatch){
      PHONE='55'+(phoneMatch[2]||'11')+phoneMatch[3]+phoneMatch[4];
      localStorage.setItem('ff_webchat_phone',PHONE);
      payload.phone=PHONE;
    }else if(PHONE){
      payload.phone=PHONE;
    }

    if(firstName){
      NAME=t.slice(0,80);
      localStorage.setItem('ff_webchat_name',NAME);
      payload.name=NAME;
    }

    showTyping(true);

    fetch(API+'/api/webchat/message',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify(payload)
    })
    .then(function(r){return r.json()})
    .then(function(d){
      showTyping(false);
      if(firstName){
        setTimeout(function(){
          add(greet(),false);
          if(d&&d.reply){
            setTimeout(function(){
              add(d.reply,false);
            },400);
          }
        },300);
      }else if(d&&d.reply){
        add(d.reply,false);
      }
    })
    .catch(function(){
      showTyping(false);
    });
  }

  // Ações das Pílulas Rápidas
  var chips=c.querySelectorAll('.ff-chip');
  for(var idx=0;idx<chips.length;idx++){
    (function(chip){
      chip.onclick=function(){
        var action=chip.getAttribute('data-action');
        var msg=chip.getAttribute('data-msg');
        if(action==='whatsapp'){
          var waUrl='https://wa.me/'+WA_PHONE+'?text='+encodeURIComponent('Olá! Vim pelo site da Activity Fisioterapia e gostaria de tirar uma dúvida.');
          window.open(waUrl,'_blank');
        }else if(msg){
          send(msg);
        }
      };
    })(chips[idx]);
  }

  function toggleChat(forceOpen){
    open=typeof forceOpen==='boolean'?forceOpen:!open;
    p.style.display=open?'flex':'none';
    if(teaser) teaser.style.display='none';
    if(open){
      if(!m.childNodes.length){
        add(NAME?('Olá '+NAME+'! 😊 Como podemos te ajudar hoje?'):'Olá! 😊 Para começarmos, qual é o seu nome?',false);
      }
      poll();
      if(!timer)timer=setInterval(poll,4000);
      setTimeout(function(){ i.focus(); }, 150);
    }
  }

  c.querySelector('#ffb').onclick=function(){ toggleChat(); };
  if(ffc) ffc.onclick=function(){ toggleChat(false); };
  c.querySelector('#ffs').onclick=function(){ send(); };
  i.addEventListener('keydown',function(e){if(e.key==='Enter')send();});
})();`;
	return new Response(js, {
		headers: {
			"Content-Type": "application/javascript; charset=utf-8",
			"Cache-Control": "no-cache, no-store, must-revalidate",
		},
	});
});

export { app as webchatRoutes };
