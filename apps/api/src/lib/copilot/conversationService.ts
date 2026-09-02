export type CopilotConversation = {
  id: string;
  organizationId: string;
  ownerId: string;
  title: string;
  model: string | null;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
};

type ConversationRow = {
  id: string;
  organization_id: string;
  owner_id: string;
  title: string;
  model: string | null;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
};

export type ConversationStore = {
  query: <Row = ConversationRow>(text: string, params?: unknown[]) => Promise<{ rows: Row[] }>;
};

export type PaginationOptions = {
  limit?: number;
  offset?: number;
};

export type PaginatedResult<T> = {
  items: T[];
  hasMore: boolean;
  nextOffset: number | null;
};

function paginateRows<T>(rows: T[], limit: number, offset: number): PaginatedResult<T> {
  const hasMore = rows.length > limit;
  return {
    items: rows.slice(0, limit),
    hasMore,
    nextOffset: hasMore ? offset + limit : null,
  };
}

function normalizePagination(options: PaginationOptions = {}) {
  return {
    limit: Math.min(Math.max(options.limit ?? 20, 1), 100),
    offset: Math.max(options.offset ?? 0, 0),
  };
}

function toConversation(row: ConversationRow): CopilotConversation {
  return {
    id: row.id,
    organizationId: row.organization_id,
    ownerId: row.owner_id,
    title: row.title,
    model: row.model,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    archivedAt: row.archived_at,
  };
}

export async function createCopilotConversation(
  store: ConversationStore,
  input: {
    user: { uid: string; organizationId: string };
    title: string;
    model: string | null;
  }
): Promise<CopilotConversation> {
  const result = await store.query<ConversationRow>(
    `INSERT INTO copilot_conversations (organization_id, owner_id, title, model)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [input.user.organizationId, input.user.uid, input.title, input.model]
  );
  return toConversation(result.rows[0]);
}

export async function listCopilotConversations(
  store: ConversationStore,
  user: { uid: string; organizationId: string },
  options: PaginationOptions = {}
): Promise<PaginatedResult<CopilotConversation>> {
  const { limit, offset } = normalizePagination(options);
  const result = await store.query<ConversationRow>(
    `SELECT *
       FROM copilot_conversations
      WHERE organization_id = $1
        AND owner_id = $2
        AND archived_at IS NULL
      ORDER BY updated_at DESC, id DESC
      LIMIT $3 OFFSET $4`,
    [user.organizationId, user.uid, limit + 1, offset]
  );
  const page = paginateRows(result.rows, limit, offset);
  return { ...page, items: page.items.map(toConversation) };
}

export type CopilotConversationMessage = {
  id: string;
  conversationId: string;
  organizationId: string;
  role: 'user' | 'assistant' | 'tool';
  content: string;
  toolMetadata: Record<string, unknown> | null;
  createdAt: string;
};

type ConversationMessageRow = {
  id: string;
  conversation_id: string;
  organization_id: string;
  role: 'user' | 'assistant' | 'tool';
  content: string;
  tool_metadata: Record<string, unknown> | null;
  created_at: string;
};

function toMessage(row: ConversationMessageRow): CopilotConversationMessage {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    organizationId: row.organization_id,
    role: row.role,
    content: row.content,
    toolMetadata: row.tool_metadata,
    createdAt: row.created_at,
  };
}

export async function appendCopilotMessage(
  store: ConversationStore,
  input: {
    conversationId: string;
    user: { uid: string; organizationId: string };
    role: 'user' | 'assistant' | 'tool';
    content: string;
    toolMetadata?: Record<string, unknown> | null;
  }
): Promise<CopilotConversationMessage> {
  const inserted = await store.query<ConversationMessageRow>(
    `INSERT INTO copilot_messages (conversation_id, organization_id, role, content, tool_metadata)
     SELECT id, organization_id, $4, $5, $6::jsonb
       FROM copilot_conversations
      WHERE id = $1
        AND organization_id = $2
        AND owner_id = $3
        AND archived_at IS NULL
     RETURNING *`,
    [
      input.conversationId,
      input.user.organizationId,
      input.user.uid,
      input.role,
      input.content,
      input.toolMetadata ? JSON.stringify(input.toolMetadata) : null,
    ]
  );
  const row = inserted.rows[0];
  if (!row) throw new Error('CONVERSA_NAO_ENCONTRADA');

  await store.query(
    `UPDATE copilot_conversations
        SET updated_at = now()
      WHERE id = $1 AND organization_id = $2 AND owner_id = $3`,
    [input.conversationId, input.user.organizationId, input.user.uid]
  );
  return toMessage(row);
}

export async function listCopilotConversationMessages(
  store: ConversationStore,
  conversationId: string,
  user: { uid: string; organizationId: string },
  options: PaginationOptions = {}
): Promise<PaginatedResult<CopilotConversationMessage>> {
  const { limit, offset } = normalizePagination(options);
  const result = await store.query<ConversationMessageRow>(
    `SELECT messages.*
       FROM copilot_messages AS messages
       JOIN copilot_conversations AS conversations ON conversations.id = messages.conversation_id
      WHERE messages.conversation_id = $1
        AND messages.organization_id = $2
        AND conversations.owner_id = $3
      ORDER BY messages.created_at ASC, messages.id ASC
      LIMIT $4 OFFSET $5`,
    [conversationId, user.organizationId, user.uid, limit + 1, offset]
  );
  const page = paginateRows(result.rows, limit, offset);
  return { ...page, items: page.items.map(toMessage) };
}
