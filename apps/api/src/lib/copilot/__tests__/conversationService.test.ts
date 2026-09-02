import { describe, expect, it, vi } from 'vitest';
import {
  appendCopilotMessage,
  createCopilotConversation,
  listCopilotConversationMessages,
  listCopilotConversations,
  type ConversationStore,
} from '../conversationService';

const user = { uid: 'user-1', organizationId: 'org-1' };

const conversationRow = {
  id: 'conversation-1',
  organization_id: 'org-1',
  owner_id: 'user-1',
  title: 'Reabilitação do LCA',
  model: 'llama_3_3_70b',
  created_at: '2030-01-01T00:00:00.000Z',
  updated_at: '2030-01-01T00:00:00.000Z',
  archived_at: null,
};

describe('conversationService', () => {
  it('creates a conversation owned by the authenticated user in their organization', async () => {
    const query = vi.fn().mockResolvedValueOnce({ rows: [conversationRow] });
    const store: ConversationStore = { query };

    const conversation = await createCopilotConversation(store, {
      user,
      title: 'Reabilitação do LCA',
      model: 'llama_3_3_70b',
    });

    expect(conversation).toMatchObject({
      id: 'conversation-1',
      organizationId: 'org-1',
      ownerId: 'user-1',
      title: 'Reabilitação do LCA',
    });
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO copilot_conversations'),
      ['org-1', 'user-1', 'Reabilitação do LCA', 'llama_3_3_70b']
    );
  });

  it('stores messages under an owned conversation and lists them in chronological order', async () => {
    const messageRow = {
      id: 'message-1',
      conversation_id: 'conversation-1',
      organization_id: 'org-1',
      role: 'user',
      content: 'Como está o joelho?',
      tool_metadata: null,
      created_at: '2030-01-01T00:01:00.000Z',
    };
    const query = vi
      .fn()
      .mockResolvedValueOnce({ rows: [messageRow] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [messageRow] });
    const store: ConversationStore = { query };

    const message = await appendCopilotMessage(store, {
      conversationId: 'conversation-1',
      user,
      role: 'user',
      content: 'Como está o joelho?',
    });
    const page = await listCopilotConversationMessages(store, 'conversation-1', user, {
      limit: 20,
      offset: 0,
    });

    expect(message).toMatchObject({ id: 'message-1', role: 'user' });
    expect(page.items).toHaveLength(1);
    expect(page).toMatchObject({ hasMore: false, nextOffset: null });
    expect(query).toHaveBeenCalledWith(expect.stringContaining('conversation_id = $1'), [
      'conversation-1',
      'org-1',
      'user-1',
      21,
      0,
    ]);
  });

  it('paginates only conversations owned by the authenticated user and organization', async () => {
    const query = vi.fn().mockResolvedValueOnce({
      rows: [conversationRow, { ...conversationRow, id: 'conversation-2' }],
    });
    const store: ConversationStore = { query };

    const page = await listCopilotConversations(store, user, { limit: 1, offset: 10 });

    expect(page.items).toHaveLength(1);
    expect(page).toMatchObject({ hasMore: true, nextOffset: 11 });
    expect(query).toHaveBeenCalledWith(expect.stringContaining('AND owner_id = $2'), [
      'org-1',
      'user-1',
      2,
      10,
    ]);
  });
});
