import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { boardService, type Board, type BoardDetail, type BoardCard, type BoardColumn } from "@/services/boardService";
import { toast } from "sonner";

export const BOARD_QUERY_KEYS = {
  all: ["boards"] as const,
  lists: () => [...BOARD_QUERY_KEYS.all, "list"] as const,
  list: (archived: boolean) => [...BOARD_QUERY_KEYS.lists(), { archived }] as const,
  details: () => [...BOARD_QUERY_KEYS.all, "detail"] as const,
  detail: (id: string) => [...BOARD_QUERY_KEYS.details(), id] as const,
};

export function useBoards(archived = false) {
  return useQuery({
    queryKey: BOARD_QUERY_KEYS.list(archived),
    queryFn: () => boardService.getBoards(archived),
  });
}

export function useBoardDetail(id?: string) {
  return useQuery({
    queryKey: BOARD_QUERY_KEYS.detail(id || ""),
    queryFn: () => boardService.getBoardById(id!),
    enabled: !!id,
  });
}

export function useCreateBoard() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<Board>) => boardService.createBoard(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: BOARD_QUERY_KEYS.lists() });
      toast.success("Board criado com sucesso!");
    },
    onError: () => {
      toast.error("Erro ao criar board.");
    },
  });
}

export function useUpdateBoard() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Board> }) => boardService.updateBoard(id, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: BOARD_QUERY_KEYS.lists() });
      queryClient.invalidateQueries({ queryKey: BOARD_QUERY_KEYS.detail(id) });
      toast.success("Board atualizado!");
    },
    onError: () => {
      toast.error("Erro ao atualizar board.");
    },
  });
}

export function useCreateColumn(boardId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { name: string; color?: string; icon?: string }) =>
      boardService.createColumn(boardId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: BOARD_QUERY_KEYS.detail(boardId) });
      toast.success("Coluna adicionada!");
    },
    onError: () => {
      toast.error("Erro ao adicionar coluna.");
    },
  });
}

export function useCreateCard(boardId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<BoardCard>) => boardService.createCard(boardId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: BOARD_QUERY_KEYS.detail(boardId) });
      toast.success("Card criado!");
    },
    onError: () => {
      toast.error("Erro ao criar card.");
    },
  });
}

export function useMoveCard(boardId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      cardId,
      columnId,
      targetOrder,
    }: {
      cardId: string;
      columnId: string;
      targetOrder: number;
    }) => boardService.moveCard(boardId, cardId, { column_id: columnId, target_order: targetOrder }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: BOARD_QUERY_KEYS.detail(boardId) });
    },
    onError: () => {
      toast.error("Erro ao mover card.");
      queryClient.invalidateQueries({ queryKey: BOARD_QUERY_KEYS.detail(boardId) });
    },
  });
}
