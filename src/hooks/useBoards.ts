import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { boardsApi } from "@/api/v2";
import type { Board } from "@/types/boards";
import { useAuth } from "@/hooks/useAuth";
import { boardQueryKeys } from "@/lib/boards/queryKeys";

export function useBoards() {
  const { organizationId } = useAuth();
  return useQuery({
    queryKey: boardQueryKeys.list(organizationId ?? "pending"),
    queryFn: async () => {
      const result = await boardsApi.list(false);
      return (result.data ?? []) as unknown as Board[];
    },
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 30,
    refetchOnWindowFocus: false,
    enabled: Boolean(organizationId),
  });
}

export function useBoard(id: string | undefined) {
  const { organizationId } = useAuth();
  return useQuery({
    queryKey: boardQueryKeys.detail(organizationId ?? "pending", id ?? "pending"),
    queryFn: async () => {
      const result = await boardsApi.get(id!);
      return result.data as unknown as Board;
    },
    enabled: Boolean(id && organizationId),
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 30,
    refetchOnWindowFocus: false,
  });
}

export function useCreateBoard() {
  const queryClient = useQueryClient();
  const { organizationId } = useAuth();
  const listKey = boardQueryKeys.list(organizationId ?? "pending");

  return useMutation({
    mutationFn: async (data: {
      name: string;
      description?: string;
      background_color?: string;
      icon?: string;
    }) => {
      const result = await boardsApi.create(data);
      return result.data as unknown as Board;
    },
    onSuccess: (board) => {
      queryClient.setQueryData(listKey, (old: Board[] | undefined) =>
        old ? [board, ...old] : [board],
      );
      toast.success("Board criado com sucesso!");
    },
    onError: (error: Error) => {
      toast.error("Erro ao criar board: " + error.message);
    },
  });
}

export function useUpdateBoard() {
  const queryClient = useQueryClient();
  const { organizationId } = useAuth();
  const orgId = organizationId ?? "pending";

  return useMutation({
    mutationFn: async ({ id, ...data }: { id: string } & Record<string, unknown>) => {
      const result = await boardsApi.update(id, data);
      return result.data as unknown as Board;
    },
    onSuccess: (board, variables) => {
      queryClient.setQueryData(boardQueryKeys.list(orgId), (old: Board[] | undefined) =>
        old ? old.map((b) => (b.id === board.id ? { ...b, ...board } : b)) : old,
      );
      queryClient.setQueryData(boardQueryKeys.detail(orgId, board.id), (old: Board | undefined) =>
        old ? { ...old, ...board } : board,
      );
      if ("name" in variables) {
        toast.success("Board renomeado.");
      }
    },
    onError: (error: Error) => {
      toast.error("Erro ao atualizar board: " + error.message);
    },
  });
}

export function useDeleteBoard() {
  const queryClient = useQueryClient();
  const { organizationId } = useAuth();
  const orgId = organizationId ?? "pending";

  return useMutation({
    mutationFn: async (id: string) => {
      await boardsApi.delete(id);
      return id;
    },
    onSuccess: (id) => {
      queryClient.setQueryData(boardQueryKeys.list(orgId), (old: Board[] | undefined) =>
        old ? old.filter((b) => b.id !== id) : old,
      );
      toast.success("Board arquivado.");
    },
    onError: (error: Error) => {
      toast.error("Erro ao arquivar board: " + error.message);
    },
  });
}
