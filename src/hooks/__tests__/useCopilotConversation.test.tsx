import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { copilotApi } from '@/api/v2';
import {
  CopilotConversationProvider,
  useCopilotConversation,
} from '@/hooks/useCopilotConversation';

vi.mock('@/api/v2', () => ({
  copilotApi: {
    chat: vi.fn(),
    conversations: {
      list: vi.fn(),
      create: vi.fn(),
      messages: vi.fn(),
    },
    approvals: {
      list: vi.fn(),
      create: vi.fn(),
      approve: vi.fn(),
      reject: vi.fn(),
      execute: vi.fn(),
    },
  },
}));

const conversation = {
  id: 'conversation-1',
  organizationId: 'org-1',
  ownerId: 'user-1',
  title: 'Conversa clínica',
  model: 'llama_3_3_70b',
  createdAt: '2026-09-02T12:00:00.000Z',
  updatedAt: '2026-09-02T12:00:00.000Z',
  archivedAt: null,
};

function wrapper({ children }: { children: ReactNode }) {
  return <CopilotConversationProvider>{children}</CopilotConversationProvider>;
}

describe('useCopilotConversation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(copilotApi.conversations.list).mockResolvedValue({
      conversations: [conversation],
      hasMore: false,
      nextOffset: null,
    });
    vi.mocked(copilotApi.conversations.messages).mockResolvedValue({
      messages: [],
      hasMore: false,
      nextOffset: null,
    });
    vi.mocked(copilotApi.approvals.list).mockResolvedValue({ approvals: [] });
  });

  it('shares one conversation state between page and global widget consumers', async () => {
    vi.mocked(copilotApi.chat).mockResolvedValue({
      answer: 'Resposta compartilhada',
      toolCalls: [],
      pendingApprovals: [],
    });

    const { result } = renderHook(
      () => ({ first: useCopilotConversation(), second: useCopilotConversation() }),
      { wrapper }
    );

    await waitFor(() => expect(result.current.first.conversationId).toBe('conversation-1'));

    await act(() => result.current.first.send('Pergunta clínica', 'llama_3_3_70b'));

    expect(result.current.first.messages.at(-1)?.content).toBe('Resposta compartilhada');
    expect(result.current.second.messages.at(-1)?.content).toBe('Resposta compartilhada');
  });

  it('reuses a deterministic idempotency key when persisting a pending action', async () => {
    vi.mocked(copilotApi.chat).mockResolvedValue({
      answer: 'Ação preparada',
      toolCalls: [],
      pendingApprovals: [
        {
          callId: 'call-1',
          toolName: 'schedule_session',
          arguments: { patientId: 'patient-1' },
        },
      ],
    });
    vi.mocked(copilotApi.approvals.create).mockResolvedValue({
      approval: {
        id: 'approval-1',
        toolName: 'schedule_session',
        arguments: { patientId: 'patient-1' },
        status: 'pending',
        expiresAt: '2026-09-02T12:15:00.000Z',
        requestedBy: 'user-1',
      },
    });

    const { result } = renderHook(() => useCopilotConversation(), { wrapper });
    await waitFor(() => expect(result.current.conversationId).toBe('conversation-1'));

    await act(() => result.current.send('Agende uma sessão', 'llama_3_3_70b'));

    expect(copilotApi.approvals.create).toHaveBeenCalledWith({
      toolName: 'schedule_session',
      arguments: { patientId: 'patient-1' },
      idempotencyKey: 'conversation-1:call-1',
    });
    expect(result.current.approvals).toHaveLength(1);
  });
});
