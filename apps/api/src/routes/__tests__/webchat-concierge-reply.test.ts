import { beforeEach, describe, expect, it, vi } from "vitest";

const mockQuery = vi.fn();
const mockAddMessage = vi.fn();
const mockProcessMessage = vi.fn();

vi.mock("../../lib/db", () => ({
	createPool: vi.fn(() => ({ query: mockQuery })),
	runWithOrg: vi.fn((_orgId: string, fn: () => any) => fn()),
}));

vi.mock("../../lib/realtime", () => ({
	broadcastToOrg: vi.fn(),
}));

vi.mock("../../lib/whatsapp-identity", () => ({
	resolveOrCreateContact: vi.fn(async () => ({
		id: "contact-1",
		display_name: "Rafael",
	})),
}));

vi.mock("../../lib/whatsapp-conversations", () => ({
	findOrCreateConversation: vi.fn(async () => ({ id: "conv-1" })),
	addMessage: (...args: unknown[]) => mockAddMessage(...args),
}));

vi.mock("../../lib/analytics", () => ({
	writeEvent: vi.fn(),
}));

vi.mock("../../services/ai-concierge", async (importOriginal) => {
	const original = await importOriginal<typeof import("../../services/ai-concierge")>();
	return {
		...original,
		AIConciergeService: {
			processMessage: (...args: unknown[]) => mockProcessMessage(...args),
		},
	};
});

async function buildApp() {
	const { Hono } = await import("hono");
	const { webchatRoutes } = await import("../webchat");
	const app = new Hono<any>();
	app.route("/api/webchat", webchatRoutes);
	return app;
}

const ENV = { ENVIRONMENT: "development" } as any;
const ORG = "00000000-0000-0000-0000-000000000001";

const GREETING =
	"Boa noite, tudo bem? Sou o assistente virtual da Activity Fisioterapia. Como posso ajudar?";

function post(app: any, body: Record<string, unknown>) {
	return app.request(
		"/api/webchat/message",
		{
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(body),
		},
		ENV,
	);
}

function autoReplies() {
	// addMessage é chamado tanto p/ inbound quanto p/ resposta do concierge;
	// a resposta automática tem direction 'outbound' (5º argumento).
	return mockAddMessage.mock.calls.filter((c) => c[4] === "outbound");
}

beforeEach(() => {
	mockQuery.mockReset();
	mockAddMessage.mockReset().mockResolvedValue({ id: "msg-1" });
	mockProcessMessage.mockReset().mockResolvedValue({
		answerable: true,
		reply: GREETING,
		intent: "greeting",
	});
	mockQuery.mockImplementation(async (sql: string) => {
		if (sql.includes("FROM organizations")) {
			if (sql.includes("concierge"))
				return {
					rows: [{ concierge: { webchatAutoReply: true, webchatReplyDelaySeconds: 0 } }],
				};
			return { rows: [{ "?column?": 1 }] };
		}
		return { rows: [] };
	});
});

describe("POST /api/webchat/message — saudação duplicada", () => {
	it("não aciona o concierge na mensagem de captura de nome (widget já cumprimenta localmente)", async () => {
		const app = await buildApp();
		const res = await post(app, {
			org: ORG,
			visitorId: "v1",
			text: "Rafael",
			name: "Rafael",
		});
		expect(res.status).toBe(200);
		await new Promise((r) => setTimeout(r, 50));
		expect(mockProcessMessage).not.toHaveBeenCalled();
		expect(autoReplies()).toHaveLength(0);
	});

	it("nunca se reapresenta no webchat — remove a apresentação da resposta", async () => {
		mockProcessMessage.mockResolvedValue({
			answerable: true,
			reply: `${GREETING}\nAtendemos na Mooca de segunda a sexta.`,
			intent: "info",
		});
		const app = await buildApp();
		const res = await post(app, {
			org: ORG,
			visitorId: "v1",
			text: "olá, onde vocês atendem?",
		});
		expect(res.status).toBe(200);
		await vi.waitFor(() => expect(autoReplies()).toHaveLength(1));
		const sent = String(autoReplies()[0][8]);
		expect(sent).not.toContain("Sou o assistente virtual da Activity Fisioterapia");
		expect(sent).toContain("Atendemos na Mooca");
	});

	it("mensagem clínica sensível: não envia a resposta do modelo, envia handoff e cria tarefa", async () => {
		mockProcessMessage.mockResolvedValue({
			answerable: true,
			reply: "Tratamos dores no joelho com fisioterapia ortopédica.",
			intent: "information",
		});
		const app = await buildApp();
		await post(app, {
			org: ORG,
			visitorId: "v1",
			text: "Estou com muita dor no joelho depois de uma cirurgia, vocês tratam?",
		});
		await vi.waitFor(() => expect(autoReplies()).toHaveLength(1));
		const sent = String(autoReplies()[0][8]);
		expect(sent).not.toContain("fisioterapia ortopédica");
		expect(sent.length).toBeGreaterThan(10);
		const tarefaInsert = mockQuery.mock.calls.find(([sql]) =>
			String(sql).includes("INSERT INTO tarefas"),
		);
		expect(tarefaInsert).toBeTruthy();
		expect(String(tarefaInsert?.[1]?.[2] ?? "")).toContain(
			"Estou com muita dor no joelho",
		);
	});

	it("pedido explícito de humano: envia ponte, NÃO chama o LLM e cria tarefa", async () => {
		const app = await buildApp();
		await post(app, {
			org: ORG,
			visitorId: "v1",
			text: "quero falar com um atendente",
		});
		await vi.waitFor(() => expect(autoReplies()).toHaveLength(1));
		// Handoff é determinístico: não consulta o modelo.
		expect(mockProcessMessage).not.toHaveBeenCalled();
		const sent = String(autoReplies()[0][8]);
		expect(/equipe|pessoa|algu[eé]m/i.test(sent)).toBe(true);
		expect(
			mockQuery.mock.calls.some(([sql]) => String(sql).includes("concierge_handoff_at")),
		).toBe(true);
		expect(
			mockQuery.mock.calls.some(([sql]) => String(sql).includes("INSERT INTO tarefas")),
		).toBe(true);
	});

	it("pergunta fora do escopo (unanswerable): envia handoff e cria tarefa", async () => {
		mockProcessMessage.mockResolvedValue({
			answerable: false,
			reply: "",
			intent: "other",
		});
		const app = await buildApp();
		await post(app, {
			org: ORG,
			visitorId: "v1",
			text: "Vocês atendem crianças de 8 anos?",
		});
		await vi.waitFor(() => expect(autoReplies()).toHaveLength(1));
		expect(
			mockQuery.mock.calls.some(([sql]) => String(sql).includes("INSERT INTO tarefas")),
		).toBe(true);
	});

	it("não repete o handoff se já enviou um há pouco na mesma conversa", async () => {
		mockProcessMessage.mockResolvedValue({
			answerable: false,
			reply: "",
			intent: "other",
		});
		mockQuery.mockImplementation(async (sql: string) => {
			if (sql.includes("FROM organizations")) {
				if (sql.includes("concierge"))
					return {
						rows: [{ concierge: { webchatAutoReply: true, webchatReplyDelaySeconds: 0 } }],
					};
				return { rows: [{ "?column?": 1 }] };
			}
			if (sql.includes("web_handoff_")) return { rows: [{ "?column?": 1 }] };
			return { rows: [] };
		});
		const app = await buildApp();
		await post(app, { org: ORG, visitorId: "v1", text: "E gestantes, atendem?" });
		await new Promise((r) => setTimeout(r, 80));
		expect(autoReplies()).toHaveLength(0);
	});

	it("bookingRequest: envia confirmação e cria tarefa 'Efetivar reserva'", async () => {
		mockProcessMessage.mockResolvedValue({
			answerable: true,
			reply: "Perfeito! Anotei 10h aqui. Nossa equipe já vai confirmar a reserva.",
			intent: "scheduling",
			bookingRequest: { slotLabel: "10h" },
		});
		const app = await buildApp();
		await post(app, { org: ORG, visitorId: "v1", text: "pode ser amanhã às 10h" });
		await vi.waitFor(() => expect(autoReplies()).toHaveLength(1));
		const insert = mockQuery.mock.calls.find(([sql]) =>
			String(sql).includes("INSERT INTO tarefas"),
		);
		expect(insert).toBeTruthy();
		expect(String(insert?.[1]?.[1])).toContain("Efetivar reserva");
	});

	it("responde normalmente a uma pergunta comum", async () => {
		mockProcessMessage.mockResolvedValue({
			answerable: true,
			reply: "Não, não aceitamos convênios, mas fornecemos nota fiscal.",
			intent: "info",
		});
		const app = await buildApp();
		await post(app, { org: ORG, visitorId: "v1", text: "Aceitam convênio?" });
		await vi.waitFor(() => expect(autoReplies()).toHaveLength(1));
		expect(String(autoReplies()[0][8])).toContain("nota fiscal");
		expect(mockProcessMessage).toHaveBeenCalledWith(
			expect.anything(),
			ORG,
			"Aceitam convênio?",
			expect.anything(),
			"webchat",
		);
	});
});
