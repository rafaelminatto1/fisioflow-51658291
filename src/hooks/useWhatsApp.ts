import { useState, useEffect, useCallback, useMemo, useRef } from "react";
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
import {
  getCachedConversations,
  saveCachedConversations,
  getLastSyncTime,
  saveLastSyncTime,
  mergeConversations,
  getCachedMessages,
  getCachedMessagesSync,
  setCachedMessagesSync,
  saveCachedMessages,
} from "@/features/whatsapp/whatsappInboxCache";

export interface WhatsAppSyncStatus {
  isSyncing: boolean;
  progress: number;
  statusText?: string;
  newCount: number;
  isOffline: boolean;
}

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
  const [newMessageIds, setNewMessageIds] = useState<Set<string>>(new Set());
  const [syncStatus, setSyncStatus] = useState<WhatsAppSyncStatus>({
    isSyncing: false,
    progress: 0,
    statusText: "",
    newCount: 0,
    isOffline: false,
  });

  const queryClient = useQueryClient();
  const queryClientRef = useRef(queryClient);
  queryClientRef.current = queryClient;
  const filtersKey = JSON.stringify(filters ?? {});

  // 1. Carrega dados instantâneos do IndexedDB ao abrir a tela (< 50ms)
  useEffect(() => {
    let isMounted = true;
    getCachedConversations().then((cached) => {
      if (!isMounted || !cached || cached.length === 0) return;
      queryClientRef.current.setQueryData(["whatsapp", "inbox", filtersKey], (old: any) => {
        if (old?.data && old.data.length > 0) return old;
        return {
          data: cached,
          pagination: {
            page: 1,
            limit: cached.length,
            total: cached.length,
            totalPages: 1,
          },
        };
      });
    }).catch(() => {});
    return () => {
      isMounted = false;
    };
  }, [filtersKey]);

  // Sincronização inteligente incremental com indicador de progresso estilo WhatsApp
  const syncConversations = useCallback(async () => {
    const parsedFilters = JSON.parse(filtersKey) as ConversationFilters;
    const isSearching = Boolean(parsedFilters.search && parsedFilters.search.trim().length > 0);
    const lastSync = await getLastSyncTime();
    const canUseIncremental = !isSearching && Boolean(lastSync);

    setSyncStatus({
      isSyncing: true,
      progress: 20,
      statusText: canUseIncremental ? "Verificando mensagens novas..." : "Conectando...",
      newCount: 0,
      isOffline: false,
    });

    try {
      const progressTimer = setTimeout(() => {
        setSyncStatus((prev) =>
          prev.isSyncing
            ? { ...prev, progress: 60, statusText: "Baixando mensagens..." }
            : prev,
        );
      }, 250);

      const filtersToUse: ConversationFilters = {
        ...parsedFilters,
        ...(canUseIncremental ? { since: lastSync! } : {}),
      };

      const response = await fetchConversations(filtersToUse);
      clearTimeout(progressTimer);
      const incoming = response?.data ?? [];

      setSyncStatus((prev) => ({
        ...prev,
        progress: 85,
        statusText: "Atualizando conversas...",
      }));

      let finalConversations: Conversation[] = incoming;

      if (canUseIncremental) {
        const currentData =
          (queryClientRef.current.getQueryData(["whatsapp", "inbox", filtersKey]) as any)?.data ??
          (await getCachedConversations()) ??
          [];
        finalConversations = mergeConversations(currentData, incoming);
      }

      // Atualiza cache de memória do React Query
      queryClientRef.current.setQueryData(["whatsapp", "inbox", filtersKey], {
        data: finalConversations,
        pagination: response?.pagination ?? {
          page: 1,
          limit: finalConversations.length,
          total: finalConversations.length,
          totalPages: 1,
        },
      });

      // Salva no IndexedDB
      if (!isSearching) {
        await saveCachedConversations(finalConversations);
        await saveLastSyncTime(new Date().toISOString());
      }

      // Conclui 100%
      const newItemsCount = canUseIncremental ? incoming.length : 0;
      setSyncStatus({
        isSyncing: false,
        progress: 100,
        statusText:
          newItemsCount > 0
            ? `${newItemsCount} nova${newItemsCount > 1 ? "s" : ""} mensagem${newItemsCount > 1 ? "s" : ""} baixada${newItemsCount > 1 ? "s" : ""}`
            : "Mensagens sincronizadas",
        newCount: newItemsCount,
        isOffline: false,
      });

      // Suavemente oculta a barra após 1.2s
      setTimeout(() => {
        setSyncStatus((prev) => (prev.progress >= 100 ? { ...prev, progress: 0 } : prev));
      }, 1200);

      return finalConversations;
    } catch (err) {
      console.warn("[useWhatsAppInbox] Sync error:", err);
      const hasLocal =
        ((queryClientRef.current.getQueryData(["whatsapp", "inbox", filtersKey]) as any)?.data?.length ?? 0) > 0;
      setSyncStatus({
        isSyncing: false,
        progress: 0,
        statusText: "Modo offline",
        newCount: 0,
        isOffline: hasLocal,
      });
    }
  }, [filtersKey]);

  // Inicia sync ao montar ou alterar filtros
  useEffect(() => {
    syncConversations();
  }, [syncConversations]);

  // Polling em background a cada 25 segundos se aba visível
  useEffect(() => {
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      syncConversations();
    }, 25_000);
    return () => clearInterval(interval);
  }, [syncConversations]);

  // Consulta do React Query como fallback
  const {
    data: result,
    isLoading: isQueryLoading,
    error: queryError,
    refetch: _refetch,
  } = useQuery({
    queryKey: ["whatsapp", "inbox", filtersKey],
    queryFn: async () => {
      const parsedFilters = JSON.parse(filtersKey) as ConversationFilters;
      return fetchConversations(parsedFilters);
    },
    staleTime: 60_000,
    enabled: false, // Gerenciado pelo syncConversations incremental
  });

  const conversations = useMemo(
    () => sortConversationsByInteraction(result?.data ?? []),
    [result?.data],
  );

  const pagination = result?.pagination ?? {
    page: 1,
    limit: 50,
    total: 0,
    totalPages: 0,
  };

  // Loading só é verdadeiro se NÃO houver nenhum dado na tela (nem do IndexedDB nem de requisição)
  const loading = isQueryLoading && conversations.length === 0;
  const error = queryError instanceof Error ? queryError.message : null;

  // Zera o badge de não lidas da conversa imediatamente (WhatsApp Web-like)
  const clearUnreadBadge = useCallback(
    (conversationId: string) => {
      queryClient.setQueryData(["whatsapp", "inbox", filtersKey], (old: any) => {
        if (!old?.data) return old;
        const updated = {
          ...old,
          data: old.data.map((conv: any) =>
            conv.id === conversationId ? { ...conv, unreadCount: 0 } : conv,
          ),
        };
        saveCachedConversations(updated.data).catch(() => {});
        return updated;
      });

      queryClient.invalidateQueries({ queryKey: ["whatsapp", "unread-count"] });
    },
    [queryClient, filtersKey],
  );

  // Espelha a leitura feita em outra aba/dispositivo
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

      setNewMessageIds((prev) => new Set(prev).add(data.conversationId));

      setTimeout(() => {
        setNewMessageIds((prev) => {
          const next = new Set(prev);
          next.delete(data.conversationId);
          return next;
        });
      }, 5000);

      queryClient.setQueryData(["whatsapp", "inbox", filtersKey], (old: any) => {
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
        saveCachedConversations(sorted).catch(() => {});
        return { ...old, data: sorted };
      });

      queryClient.invalidateQueries({ queryKey: ["whatsapp", "unread-count"] });
    };

    window.addEventListener("websocket_message", handleNewMessage);
    return () => {
      window.removeEventListener("websocket_message", handleNewMessage);
    };
  }, [queryClient, filtersKey]);

  return {
    conversations,
    loading,
    error,
    refetch: syncConversations,
    pagination,
    clearUnreadBadge,
    newMessageIds,
    hasNewMessages: newMessageIds.size > 0,
    syncStatus,
    syncNow: syncConversations,
  };
}

type ConversationResult = {
  conversation: Conversation;
  messages: Message[];
};

export function useWhatsAppConversation(id: string | null) {
  const queryClient = useQueryClient();

  // Carrega mensagens do cache local (IndexedDB) instantaneamente ao selecionar conversa
  useEffect(() => {
    if (!id) return;
    const existing = queryClient.getQueryData<ConversationResult>([
      "whatsapp",
      "conversation",
      id,
    ]);
    if (!existing || existing.messages.length === 0) {
      getCachedMessages(id)
        .then((cachedMsgs) => {
          if (cachedMsgs && cachedMsgs.length > 0) {
            queryClient.setQueryData<ConversationResult>(
              ["whatsapp", "conversation", id],
              (old) => {
                if (old && old.messages.length > 0) return old;
                return {
                  conversation:
                    old?.conversation ??
                    ({
                      id,
                      contactId: "",
                      contactName: "",
                      contactPhone: "",
                      status: "open",
                      unreadCount: 0,
                      tags: [],
                      createdAt: "",
                      updatedAt: "",
                    } as Conversation),
                  messages: cachedMsgs,
                };
              },
            );
          }
        })
        .catch(() => {});
    }
  }, [id, queryClient]);

  const { data, isLoading, isFetching, error } = useQuery<ConversationResult>({
    queryKey: ["whatsapp", "conversation", id],
    queryFn: async () => {
      const res = await fetchConversation(id!, {
        includeMessages: true,
        messageLimit: 100,
      });
      if (res?.messages && id) {
        saveCachedMessages(id, res.messages).catch(() => {});
      }
      return res;
    },
    enabled: Boolean(id),
    staleTime: 30_000,
    initialData: () => {
      if (!id) return undefined;
      const syncMsgs = getCachedMessagesSync(id);
      if (syncMsgs && syncMsgs.length > 0) {
        return {
          conversation: {
            id,
            contactId: "",
            contactName: "",
            contactPhone: "",
            status: "open",
            unreadCount: 0,
            tags: [],
            createdAt: "",
            updatedAt: "",
          } as Conversation,
          messages: syncMsgs,
        };
      }
      return undefined;
    },
  });

  // Invalidate unread badge when conversation loads.
  useEffect(() => {
    if (data?.conversation) {
      queryClient.invalidateQueries({ queryKey: ["whatsapp", "unread-count"] });
    }
  }, [data?.conversation?.id, queryClient]);

  // Background polling only when data is stale.
  useEffect(() => {
    if (!id) return;
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      const cached = queryClient.getQueryState<ConversationResult>([
        "whatsapp",
        "conversation",
        id,
      ]);
      const updatedAt = cached?.dataUpdatedAt ?? 0;
      if (Date.now() - updatedAt > 30_000) {
        queryClient.invalidateQueries({ queryKey: ["whatsapp", "conversation", id] });
      }
    }, 20_000);
    return () => clearInterval(interval);
  }, [id, queryClient]);

  const conversation = data?.conversation ?? null;
  const messages = data?.messages ?? [];
  // Mostra loading/esqueleto imediatamente se não houver mensagens prontas para este ID específico
  const loading = (!messages || messages.length === 0) && (isLoading || isFetching);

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
      const tempId = `temp-${Date.now()}`;
      const optimisticMsg: Message = {
        id: tempId,
        conversationId: id,
        direction: "outbound",
        type: (options?.type as any) ?? "text",
        content,
        timestamp: new Date().toISOString(),
        status: "pending" as any,
        mediaUrl: options?.attachmentUrl,
      };

      // 1. Adiciona a mensagem no chat imediatamente (0ms de latência percebida)
      queryClient.setQueryData<ConversationResult>(
        ["whatsapp", "conversation", id],
        (old) =>
          old ? { ...old, messages: [...old.messages, optimisticMsg] } : old,
      );

      try {
        const msg = await apiSendMessage(id, content, options);
        // 2. Substitui com a mensagem confirmada pelo servidor
        queryClient.setQueryData<ConversationResult>(
          ["whatsapp", "conversation", id],
          (old) => {
            if (!old) return old;
            const updated = old.messages.map((m) =>
              m.id === tempId ? msg : m,
            );
            saveCachedMessages(id, updated).catch(() => {});
            return { ...old, messages: updated };
          },
        );
        return msg;
      } catch (err) {
        // Marca como falha visual caso ocorra erro
        queryClient.setQueryData<ConversationResult>(
          ["whatsapp", "conversation", id],
          (old) =>
            old
              ? {
                  ...old,
                  messages: old.messages.map((m) =>
                    m.id === tempId ? { ...m, status: "failed" } : m,
                  ),
                }
              : old,
        );
        throw err;
      }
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
