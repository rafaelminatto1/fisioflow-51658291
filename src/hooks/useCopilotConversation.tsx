import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  copilotApi,
  type CopilotApproval,
  type CopilotConversation,
  type CopilotChatMessage,
} from '@/api/v2';

export type CopilotTurn = CopilotChatMessage & {
  id?: string;
  tools?: string[];
  modelUsed?: string;
  createdAt?: string;
};

type ApprovalAction = 'approve' | 'reject' | 'execute';

type CopilotConversationState = {
  conversations: CopilotConversation[];
  conversationId: string | null;
  messages: CopilotTurn[];
  approvals: CopilotApproval[];
  busy: boolean;
  loading: boolean;
  approvalBusy: boolean;
  error: string | null;
  createConversation: (title?: string, model?: string) => Promise<CopilotConversation>;
  selectConversation: (id: string) => Promise<void>;
  send: (text: string, model: string) => Promise<void>;
  refreshApprovals: () => Promise<void>;
  updateApproval: (approval: CopilotApproval, action: ApprovalAction) => Promise<void>;
  clearError: () => void;
};

const CopilotConversationContext = createContext<CopilotConversationState | null>(null);

function toTurn(
  message: Awaited<ReturnType<typeof copilotApi.conversations.messages>>['messages'][number]
): CopilotTurn {
  return {
    id: message.id,
    role: message.role,
    content: message.content,
    tools: message.toolMetadata?.toolNames,
    createdAt: message.createdAt,
  };
}

export function CopilotConversationProvider({ children }: { children: ReactNode }) {
  const [conversations, setConversations] = useState<CopilotConversation[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<CopilotTurn[]>([]);
  const [approvals, setApprovals] = useState<CopilotApproval[]>([]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [approvalBusy, setApprovalBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const selectionSequence = useRef(0);

  const selectConversation = useCallback(async (id: string) => {
    const sequence = ++selectionSequence.current;
    setLoading(true);
    setError(null);
    try {
      const history = await copilotApi.conversations.messages(id);
      if (selectionSequence.current !== sequence) return;
      setConversationId(id);
      setMessages(
        history.messages
          .filter((message) => message.role === 'user' || message.role === 'assistant')
          .map(toTurn)
      );
    } catch (loadError) {
      if (selectionSequence.current === sequence) {
        setError(
          (loadError as Error).message ?? 'Não foi possível carregar o histórico do copiloto'
        );
      }
    } finally {
      if (selectionSequence.current === sequence) setLoading(false);
    }
  }, []);

  const createConversation = useCallback(
    async (title = 'Nova conversa clínica', model = 'llama_3_3_70b') => {
      setError(null);
      const { conversation } = await copilotApi.conversations.create({ title, model });
      setConversations((current) => [conversation, ...current]);
      setConversationId(conversation.id);
      setMessages([]);
      return conversation;
    },
    []
  );

  const refreshApprovals = useCallback(async () => {
    try {
      const response = await copilotApi.approvals.list();
      setApprovals(response.approvals);
    } catch {
      setApprovals([]);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      setLoading(true);
      try {
        const listed = await copilotApi.conversations.list();
        if (cancelled) return;
        let conversation = listed.conversations[0];
        if (!conversation) {
          conversation = (
            await copilotApi.conversations.create({
              title: 'Nova conversa clínica',
              model: 'llama_3_3_70b',
            })
          ).conversation;
        }
        if (cancelled) return;
        setConversations(listed.conversations.length > 0 ? listed.conversations : [conversation]);
        const history = await copilotApi.conversations.messages(conversation.id);
        if (cancelled) return;
        setConversationId(conversation.id);
        setMessages(
          history.messages
            .filter((message) => message.role === 'user' || message.role === 'assistant')
            .map(toTurn)
        );
      } catch (loadError) {
        if (!cancelled) {
          setError(
            (loadError as Error).message ?? 'Não foi possível carregar o histórico do copiloto'
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void Promise.all([hydrate(), refreshApprovals()]);
    return () => {
      cancelled = true;
    };
  }, [refreshApprovals]);

  const send = useCallback(
    async (text: string, model: string) => {
      const content = text.trim();
      if (!content || busy) return;
      if (!conversationId) {
        setError('A conversa ainda está sendo carregada.');
        return;
      }

      setError(null);
      setBusy(true);
      const nextMessages: CopilotTurn[] = [...messages, { role: 'user', content }];
      setMessages(nextMessages);

      try {
        const response = await copilotApi.chat(
          nextMessages.map(({ role, content: turnContent }) => ({ role, content: turnContent })),
          model,
          conversationId
        );
        const createdApprovals = await Promise.all(
          (response.pendingApprovals ?? []).map(async (pending) => {
            const { approval } = await copilotApi.approvals.create({
              toolName: pending.toolName,
              arguments: pending.arguments,
              idempotencyKey: `${conversationId}:${pending.callId}`,
            });
            return approval;
          })
        );
        if (createdApprovals.length > 0) {
          setApprovals((current) => [
            ...createdApprovals,
            ...current.filter(
              (approval) => !createdApprovals.some((created) => created.id === approval.id)
            ),
          ]);
        }
        setMessages((current) => [
          ...current,
          {
            role: 'assistant',
            content: response.answer || '—',
            tools: response.toolCalls.map((tool) => tool.name),
            modelUsed: model,
          },
        ]);
        setConversations((current) =>
          current.map((conversation) =>
            conversation.id === conversationId
              ? { ...conversation, updatedAt: new Date().toISOString() }
              : conversation
          )
        );
      } catch (sendError) {
        setMessages(messages);
        setError((sendError as Error).message ?? 'Falha ao falar com o copiloto');
      } finally {
        setBusy(false);
      }
    },
    [busy, conversationId, messages]
  );

  const updateApproval = useCallback(async (approval: CopilotApproval, action: ApprovalAction) => {
    setApprovalBusy(true);
    setError(null);
    try {
      if (action === 'execute') {
        await copilotApi.approvals.execute(approval.id);
        setApprovals((current) => current.filter((item) => item.id !== approval.id));
        return;
      }
      const response =
        action === 'approve'
          ? await copilotApi.approvals.approve(approval.id)
          : await copilotApi.approvals.reject(approval.id);
      setApprovals((current) =>
        action === 'reject'
          ? current.filter((item) => item.id !== approval.id)
          : current.map((item) => (item.id === approval.id ? response.approval : item))
      );
    } catch (approvalError) {
      setError((approvalError as Error).message ?? 'Não foi possível atualizar a aprovação');
      throw approvalError;
    } finally {
      setApprovalBusy(false);
    }
  }, []);

  const value = useMemo<CopilotConversationState>(
    () => ({
      conversations,
      conversationId,
      messages,
      approvals,
      busy,
      loading,
      approvalBusy,
      error,
      createConversation,
      selectConversation,
      send,
      refreshApprovals,
      updateApproval,
      clearError: () => setError(null),
    }),
    [
      conversations,
      conversationId,
      messages,
      approvals,
      busy,
      loading,
      approvalBusy,
      error,
      createConversation,
      selectConversation,
      send,
      refreshApprovals,
      updateApproval,
    ]
  );

  return (
    <CopilotConversationContext.Provider value={value}>
      {children}
    </CopilotConversationContext.Provider>
  );
}

export function useCopilotConversation(): CopilotConversationState {
  const context = useContext(CopilotConversationContext);
  if (!context) {
    throw new Error('useCopilotConversation deve ser usado dentro de CopilotConversationProvider');
  }
  return context;
}
