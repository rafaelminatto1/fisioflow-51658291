import { request } from "@/api/v2/base";

export interface BoardCard {
  id: string;
  board_id: string;
  column_id: string;
  title: string;
  description?: string | null;
  priority?: "low" | "medium" | "high" | "urgent";
  due_date?: string | null;
  labels?: string[] | null;
  order_index: number;
  patient_id?: string | null;
  assigned_user_id?: string | null;
  assignee?: {
    name: string;
    initials: string;
    avatar?: string;
    color?: string;
  } | null;
  custom_fields?: Record<string, unknown> | null;
  created_at?: string;
  updated_at?: string;
}

export interface BoardColumn {
  id: string;
  board_id: string;
  name: string;
  color?: string | null;
  icon?: string | null;
  order_index: number;
  cards?: BoardCard[];
}

export interface Board {
  id: string;
  organization_id: string;
  name: string;
  description?: string | null;
  color?: string | null;
  icon?: string | null;
  is_starred?: boolean;
  is_archived?: boolean;
  task_count?: number;
  columns?: BoardColumn[];
  created_at?: string;
  updated_at?: string;
}

export interface BoardDetail extends Board {
  columns: BoardColumn[];
}

export const boardService = {
  async getBoards(archived = false): Promise<Board[]> {
    const res = await request<{ data: Board[] }>(`/api/boards?archived=${archived}`);
    return res.data || [];
  },

  async getBoardById(id: string): Promise<BoardDetail> {
    const res = await request<{ data: BoardDetail }>(`/api/boards/${id}`);
    return res.data;
  },

  async createBoard(data: Partial<Board>): Promise<Board> {
    const res = await request<{ data: Board }>("/api/boards", {
      method: "POST",
      body: JSON.stringify(data),
    });
    return res.data;
  },

  async updateBoard(id: string, data: Partial<Board>): Promise<Board> {
    const res = await request<{ data: Board }>(`/api/boards/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
    return res.data;
  },

  async deleteBoard(id: string): Promise<void> {
    await request(`/api/boards/${id}`, {
      method: "DELETE",
    });
  },

  async createColumn(boardId: string, data: { name: string; color?: string; icon?: string }): Promise<BoardColumn> {
    const res = await request<{ data: BoardColumn }>(`/api/boards/${boardId}/columns`, {
      method: "POST",
      body: JSON.stringify(data),
    });
    return res.data;
  },

  async updateColumn(boardId: string, colId: string, data: Partial<BoardColumn>): Promise<BoardColumn> {
    const res = await request<{ data: BoardColumn }>(`/api/boards/${boardId}/columns/${colId}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
    return res.data;
  },

  async deleteColumn(boardId: string, colId: string): Promise<void> {
    await request(`/api/boards/${boardId}/columns/${colId}`, {
      method: "DELETE",
    });
  },

  async createCard(boardId: string, data: Partial<BoardCard>): Promise<BoardCard> {
    const res = await request<{ data: BoardCard }>(`/api/boards/${boardId}/cards`, {
      method: "POST",
      body: JSON.stringify(data),
    });
    return res.data;
  },

  async updateCard(boardId: string, cardId: string, data: Partial<BoardCard>): Promise<BoardCard> {
    const res = await request<{ data: BoardCard }>(`/api/boards/${boardId}/cards/${cardId}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
    return res.data;
  },

  async moveCard(
    boardId: string,
    cardId: string,
    data: { column_id: string; target_order: number }
  ): Promise<BoardCard> {
    const res = await request<{ data: BoardCard }>(`/api/boards/${boardId}/cards/${cardId}/move`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
    return res.data;
  },

  async deleteCard(boardId: string, cardId: string): Promise<void> {
    await request(`/api/boards/${boardId}/cards/${cardId}`, {
      method: "DELETE",
    });
  },
};
