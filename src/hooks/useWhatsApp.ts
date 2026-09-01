import { useState, useEffect, useCallback } from "react";
import { useQuery, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import {
  fetchConversations,
  fetchConversation,
  sendMessage as apiSendMessage,
  sendInteractiveMessage as apiSendInteractive,
  updateMessage as apiUpdateMessage,
  deleteMessage as apiDeleteMessage,
  addNote as apiAddNote,
  assignConversation as apiAssign,
  transferConversation as apiTransfer,
  updateConversation as apiUpdateConversation,
  deleteConversation as apiDeleteConversation,
  updateStatus as apiUpdateStatus,
  type Conversation,
  type ConversationFilters,
  type Message,
} from "@/services/whatsapp-api";

function getConversationSortTime(conversation: Conversation) {
  const primaryTimestamp = conversation.lastMessageAt ?? conversation.createdAt;
  const primaryTime = primaryTimestamp ? new Date(primaryTimestamp).getTime() : 0;

  if (Number.isFinite(primaryTime) && primaryTime > 0) {
    return primaryTime;
  }

  const fallbackTime = conversation.createdAt ? new Date(conversation.createdAt).getTime() : 0;
  return Number.isFinite(fallbackTime) ? fallbackTime : 0;
}

function sortConversationsByInteraction(conversations: Conversation[]) {
  return [...conversations].sort((a, b) => {
    const timeDiff = getConversationSortTime(b) - getConversationSortTime(a);
    if (timeDiff !== 0) return timeDiff;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export function useWhatsAppInbox(filters?: ConversationFilters) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 50,
    total: 0,
    totalPages: 0,
  });
  const [newMessageIds, setNewMessageIds] = useState<Set<string>>(new Set());
  const queryClient = useQueryClient();

  // Callers frequently pass an inline `filters` object, which has a new identity
  // on every render. Depending on the object reference would recreate `refetch`
  // each render and retrigger the fetch effect in an infinite loop
  // (ERR_INSUFFICIENT_RESOURCES). Depend on the serialized content instead so
  // equal filters collapse to a single, stable fetch.
  const filtersKey = JSON.stringify(filters ?? {});

  const refetch = useCallback(async () => {
    setLoading(true);
    try {
      const parsedFilters = JSON.parse(filtersKey) as ConversationFilters;
      const result = await fetchConversations(parsedFilters);
      setConversations(sortConversationsByInteraction(result.data));
      setPagination(result.pagination);
      setError(null);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to load conversations";
      const isAuthError =
        errorMessage.includes("401") ||
        errorMessage.includes("token") ||
        errorMessage.includes("authorized") ||
        errorMessage.includes("sessao");
      if (!isAuthError) {
        setError(errorMessage);
      }
    } finally {
      setLoading(false);
    }
  }, [filtersKey]);

  // Fetch on mount and when filters change
  useEffect(() => {
    void refetch();
  }, [refetch]);

  // Poll como fallback do WebSocket — só quando a aba está visível (evita
  // refetch desnecessário em segundo plano). Atualiza ao reabrir a aba.
  useEffect(() => {
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      void refetch();
    }, 20_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void refetch();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refetch]);

  // Zera o badge de não lidas da conversa imediatamente (WhatsApp Web-like):
  // ao abrir a conversa o backend marca last_read_at, mas a lista só refletiria
  // isso no próximo poll. Atualiza o estado local e o cache na hora.
  const clearUnreadBadge = useCallback(
    (conversationId: string) => {
      setConversations((prev) =>
        prev.map((conv) =>
          conv.id === conversationId && (conv.unreadCount || 0) > 0
            ? { ...conv, unreadCount: 0 }
            : conv,
        ),
      );

      queryClient.setQueryData(["whatsapp", "inbox"], (old: any) => {
        if (!old?.data) return old;
        return {
          ...old,
          data: old.data.map((conv: any) =>
            conv.id === conversationId ? { ...conv, unreadCount: 0 } : conv,
          ),
        };
      });

      queryClient.invalidateQueries({ queryKey: ["whatsapp", "unread-count"] });
    },
    [queryClient],
  );

  // Espelha a leitura feita em outra aba/dispositivo (broadcast `whatsapp_read`).
  useEffect(() => {
    const handleRead = (event: Event) => {
      const data = (event as CustomEvent).detail;
      if (!data || data.type !== "whatsapp_read" || !data.conversationId) return;
      clearUnreadBadge(data.conversationId);
    };

    window.addEventListener("websocket_message", handleRead);
    return () => window.removeEventListener("websocket_message", handleRead);
  }, [clearUnreadBadge]);

  // Listen for real-time WhatsApp new messages via WebSocket
  useEffect(() => {
    const handleNewMessage = (event: Event) => {
      const data = (event as CustomEvent).detail;
      if (!data || data.type !== "whatsapp_new_message" || !data.conversationId) {
        return;
      }

      // Track new message for animation
      setNewMessageIds((prev) => new Set(prev).add(data.conversationId));

      // Remove "new" status after 5 seconds
      setTimeout(() => {
        setNewMessageIds((prev) => {
          const next = new Set(prev);
          next.delete(data.conversationId);
          return next;
        });
      }, 5000);

      // Update conversation in local state immediately
      setConversations((prev) => {
        const updated = prev.map((conv) => {
          if (conv.id === data.conversationId) {
            return {
              ...conv,
              lastMessage: data.message?.content || conv.lastMessage,
              lastMessageAt: data.message?.createdAt || new Date().toISOString(),
              unreadCount: (conv.unreadCount || 0) + 1,
            };
          }
          return conv;
        });

        return sortConversationsByInteraction(updated);
      });

      // Also update React Query cache
      queryClient.setQueryData(["whatsapp", "inbox"], (old: any) => {
        if (!old?.data) return old;
        const updatedData = old.data.map((conv: any) => {
          if (conv.id === data.conversationId) {
            return {
              ...conv,
              lastMessage: data.message?.content || conv.lastMessage,
              lastMessageAt: data.message?.createdAt || new Date().toISOString(),
              unreadCount: (conv.unreadCount || 0) + 1,
            };
          }
          return conv;
        });
        const sorted = sortConversationsByInteraction(updatedData);
        return { ...old, data: sorted };
      });

      // Invalidate unread count
      queryClient.invalidateQueries({ queryKey: ["whatsapp", "unread-count"] });
    };

    // Listen on window for WebSocket messages from RealtimeContext
    window.addEventListener("websocket_message", handleNewMessage);
    
    return () => {
      window.removeEventListener("websocket_message", handleNewMessage);
    };
  }, [queryClient]);

  return { 
    conversations, 
    loading, 
    error, 
    refetch,
    pagination,
    clearUnreadBadge,
    newMessageIds,
    hasNewMessages: newMessageIds.size > 0,
  };
}

type ConversationResult = {
  conversation: Conversation;
  messages: Message[];
};

export function useWhatsAppConversation(id: string | null) {
  const queryClient = useQueryClient();

  const { data, isLoading, isFetching, error } = useQuery<ConversationResult>({
    queryKey: ["whatsapp", "conversation", id],
    queryFn: () =>
      fetchConversation(id!, { includeMessages: true, messageLimit: 100 }),
    enabled: Boolean(id),
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });

  // Invalidate unread badge when conversation loads.
  useEffect(() => {
    if (data?.conversation) {
      queryClient.invalidateQueries({ queryKey: ["whatsapp", "unread-count"] });
    }
  }, [data?.conversation?.id, queryClient]);

  // Real-time listener para status (1 check -> 2 checks -> check azul) e novas mensagens na conversa aberta
  useEffect(() => {
    if (!id) return;

    const handleRealtimeUpdate = (event: Event) => {
      const data = (event as CustomEvent).detail;
      if (!data) return;

      // Atualização de status da mensagem (sent -> delivered -> read -> failed)
      if (data.type === "whatsapp_status" && data.metaMessageId) {
        queryClient.setQueryData<ConversationResult>(
          ["whatsapp", "conversation", id],
          (old) => {
            if (!old) return old;
            return {
              ...old,
              messages: old.messages.map((m) =>
                m.metaMessageId === data.metaMessageId || (data.messageId && m.id === data.messageId)
                  ? { ...m, status: data.status }
                  : m,
              ),
            };
          },
        );
        return;
      }

      // Mensagem editada / atualizada na conversa aberta
      if (data.type === "whatsapp_message_updated" && data.conversationId === id) {
        queryClient.setQueryData<ConversationResult>(
          ["whatsapp", "conversation", id],
          (old) => {
            if (!old) return old;
            return {
              ...old,
              messages: old.messages.map((m) =>
                m.id === data.messageId
                  ? data.message
                    ? { ...m, ...data.message }
                    : { ...m, content: data.content ?? m.content, editedAt: data.editedAt ?? new Date().toISOString() }
                  : m,
              ),
            };
          },
        );
        return;
      }

      // Mensagem apagada (para mim ou para todos) na conversa aberta
      if (
        (data.type === "whatsapp_message_deleted" ||
          data.type === "whatsapp_message_deleted_for_everyone") &&
        data.conversationId === id
      ) {
        queryClient.setQueryData<ConversationResult>(
          ["whatsapp", "conversation", id],
          (old) => {
            if (!old) return old;
            return {
              ...old,
              messages: old.messages.map((m) =>
                m.id === data.messageId
                  ? data.message
                    ? { ...m, ...data.message }
                    : {
                        ...m,
                        status: "deleted",
                        deleteScope:
                          data.scope ??
                          (data.type.includes("everyone") ? "everyone" : "local"),
                        deletedAt: new Date().toISOString(),
                      }
                  : m,
              ),
            };
          },
        );
        return;
      }

      // Nova mensagem inbound/outbound na conversa aberta
      if (
        (data.type === "whatsapp_new_message" ||
          data.type === "whatsapp_message" ||
          data.type === "instagram_message") &&
        data.conversationId === id &&
        data.message
      ) {
        queryClient.setQueryData<ConversationResult>(
          ["whatsapp", "conversation", id],
          (old) => {
            if (!old) return old;
            const exists = old.messages.some(
              (m) =>
                m.id === data.message.id ||
                (data.message.metaMessageId && m.metaMessageId === data.message.metaMessageId),
            );
            if (exists) {
              return {
                ...old,
                messages: old.messages.map((m) =>
                  m.id === data.message.id ? { ...m, ...data.message } : m,
                ),
              };
            }
            return { ...old, messages: [...old.messages, data.message] };
          },
        );
      }
    };

    window.addEventListener("websocket_message", handleRealtimeUpdate);
    return () => window.removeEventListener("websocket_message", handleRealtimeUpdate);
  }, [id, queryClient]);

  const conversation = data?.conversation ?? null;
  const messages = data?.messages ?? [];
  // Only show loading when there's no cached data at all.
  const loading = isLoading && !data;

  const sendMessage = useCallback(
    async (
      content: string,
      options?: {
        type?: string;
        attachmentUrl?: string;
        templateName?: string;
        templateLanguage?: string;
      },
    ) => {
      if (!id) return;
      const msg = await apiSendMessage(id, content, options);
      queryClient.setQueryData<ConversationResult>(
        ["whatsapp", "conversation", id],
        (old) =>
          old ? { ...old, messages: [...old.messages, msg] } : old,
      );
      return msg;
    },
    [id, queryClient],
  );

  const sendInteractive = useCallback(
    async (type: string, data: Record<string, unknown>) => {
      if (!id) return;
      const msg = await apiSendInteractive(id, type, data);
      queryClient.setQueryData<ConversationResult>(
        ["whatsapp", "conversation", id],
        (old) =>
          old ? { ...old, messages: [...old.messages, msg] } : old,
      );
      return msg;
    },
    [id, queryClient],
  );

  const addNote = useCallback(
    async (content: string) => {
      if (!id) return;
      const msg = await apiAddNote(id, content);
      queryClient.setQueryData<ConversationResult>(
        ["whatsapp", "conversation", id],
        (old) =>
          old ? { ...old, messages: [...old.messages, msg] } : old,
      );
      return msg;
    },
    [id, queryClient],
  );

  const updateMessage = useCallback(
    async (messageId: string, content: string | Record<string, unknown>) => {
      if (!id) return;
      const updated = await apiUpdateMessage(id, messageId, content);
      queryClient.setQueryData<ConversationResult>(
        ["whatsapp", "conversation", id],
        (old) =>
          old
            ? {
                ...old,
                messages: old.messages.map((m) =>
                  m.id === messageId ? updated : m,
                ),
              }
            : old,
      );
      return updated;
    },
    [id, queryClient],
  );

  const deleteMessage = useCallback(
    async (
      messageId: string,
      options?: { scope?: "local" | "everyone"; reason?: string },
    ) => {
      if (!id) return;
      const updated = await apiDeleteMessage(id, messageId, options);
      queryClient.setQueryData<ConversationResult>(
        ["whatsapp", "conversation", id],
        (old) =>
          old
            ? {
                ...old,
                messages: old.messages.map((m) =>
                  m.id === messageId ? updated : m,
                ),
              }
            : old,
      );
      return updated;
    },
    [id, queryClient],
  );

  const assign = useCallback(
    async (assignedTo: string, team?: string, reason?: string) => {
      if (!id) return;
      const updated = await apiAssign(id, assignedTo, team, reason);
      queryClient.setQueryData<ConversationResult>(
        ["whatsapp", "conversation", id],
        (old) => (old ? { ...old, conversation: updated } : old),
      );
      return updated;
    },
    [id, queryClient],
  );

  const transfer = useCallback(
    async (newAssignee: string, team?: string, reason?: string) => {
      if (!id) return;
      const updated = await apiTransfer(id, newAssignee, team, reason);
      queryClient.setQueryData<ConversationResult>(
        ["whatsapp", "conversation", id],
        (old) => (old ? { ...old, conversation: updated } : old),
      );
      return updated;
    },
    [id, queryClient],
  );

  const updateStatus = useCallback(
    async (status: string) => {
      if (!id) return;
      const updated = await apiUpdateStatus(id, status);
      queryClient.setQueryData<ConversationResult>(
        ["whatsapp", "conversation", id],
        (old) => (old ? { ...old, conversation: updated } : old),
      );
      return updated;
    },
    [id, queryClient],
  );

  const updateConversation = useCallback(
    async (data: Partial<Conversation>) => {
      if (!id) return;
      const updated = await apiUpdateConversation(id, data);
      queryClient.setQueryData<ConversationResult>(
        ["whatsapp", "conversation", id],
        (old) => (old ? { ...old, conversation: updated } : old),
      );
      return updated;
    },
    [id, queryClient],
  );

  const deleteConversation = useCallback(
    async (reason?: string) => {
      if (!id) return;
      const deleted = await apiDeleteConversation(id, reason);
      queryClient.removeQueries({ queryKey: ["whatsapp", "conversation", id] });
      return deleted;
    },
    [id, queryClient],
  );

  const refetch = useCallback(() => {
    if (!id) return Promise.resolve();
    return queryClient.invalidateQueries({
      queryKey: ["whatsapp", "conversation", id],
    });
  }, [id, queryClient]);

  return {
    conversation,
    messages,
    loading,
    isFetching,
    error: error instanceof Error ? error.message : null,
    sendMessage,
    sendInteractive,
    updateMessage,
    deleteMessage,
    addNote,
    assign,
    transfer,
    updateStatus,
    updateConversation,
    deleteConversation,
    refetch,
  };
}
