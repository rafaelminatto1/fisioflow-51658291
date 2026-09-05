import { describe, it, expect } from "vitest";
import {
  mergeConversations,
} from "../whatsappInboxCache";
import type { Conversation } from "@/services/whatsapp-api";

describe("whatsappInboxCache", () => {
  it("mergeConversations combines cached and incoming conversations correctly", () => {
    const cached: Conversation[] = [
      {
        id: "conv-1",
        contactId: "c1",
        contactName: "Rafael Minatto",
        contactPhone: "+5511993524642",
        status: "open",
        unreadCount: 0,
        tags: [],
        createdAt: "2026-09-01T10:00:00Z",
        updatedAt: "2026-09-01T10:00:00Z",
        lastMessage: "Mensagem antiga",
        lastMessageAt: "2026-09-01T10:00:00Z",
      },
      {
        id: "conv-2",
        contactId: "c2",
        contactName: "Mariana Miranda",
        contactPhone: "+5511988887777",
        status: "open",
        unreadCount: 0,
        tags: [],
        createdAt: "2026-09-01T09:00:00Z",
        updatedAt: "2026-09-01T09:00:00Z",
        lastMessage: "Olá",
        lastMessageAt: "2026-09-01T09:00:00Z",
      },
    ];

    const incoming: Conversation[] = [
      // Update conv-1 with fresh message
      {
        id: "conv-1",
        contactId: "c1",
        contactName: "Rafael Minatto",
        contactPhone: "+5511993524642",
        status: "open",
        unreadCount: 1,
        tags: [],
        createdAt: "2026-09-01T10:00:00Z",
        updatedAt: "2026-09-04T12:00:00Z",
        lastMessage: "Nova mensagem chegou!",
        lastMessageAt: "2026-09-04T12:00:00Z",
      },
      // New conversation conv-3
      {
        id: "conv-3",
        contactId: "c3",
        contactName: "Novo Contato",
        contactPhone: "+5511977776666",
        status: "open",
        unreadCount: 2,
        tags: [],
        createdAt: "2026-09-04T13:00:00Z",
        updatedAt: "2026-09-04T13:00:00Z",
        lastMessage: "Quero agendar uma avaliação",
        lastMessageAt: "2026-09-04T13:00:00Z",
      },
    ];

    const merged = mergeConversations(cached, incoming);

    expect(merged).toHaveLength(3);
    // Highest lastMessageAt first: conv-3 (13:00) -> conv-1 (12:00) -> conv-2 (09:00)
    expect(merged[0].id).toBe("conv-3");
    expect(merged[1].id).toBe("conv-1");
    expect(merged[1].lastMessage).toBe("Nova mensagem chegou!");
    expect(merged[1].unreadCount).toBe(1);
    expect(merged[2].id).toBe("conv-2");
  });

  it("handles empty lists gracefully", () => {
    const cached: Conversation[] = [
      {
        id: "conv-1",
        contactId: "c1",
        contactName: "Rafael",
        contactPhone: "123",
        status: "open",
        unreadCount: 0,
        tags: [],
        createdAt: "2026-09-01T10:00:00Z",
        updatedAt: "2026-09-01T10:00:00Z",
      },
    ];

    expect(mergeConversations(cached, [])).toEqual(cached);
    expect(mergeConversations([], cached)).toEqual(cached);
  });
});
