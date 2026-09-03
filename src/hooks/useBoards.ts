import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { boardsApi } from "@/api/v2";
import type { Board } from "@/types/boards";
import { useAuth } from "@/hooks/useAuth";
import { boardQueryKeys } from "@/lib/boards/queryKeys";
import { boardRefetchInterval } from "@/lib/boards/liveSync";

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
    staleTime: 1000 * 30,
    gcTime: 1000 * 60 * 30,
    refetchOnWindowFocus: true,
    refetchInterval: boardRefetchInterval,
    refetchIntervalInBackground: false,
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

export function useArchivedBoards(enabled = true) {
  const { organizationId } = useAuth();
  return useQuery({
    queryKey: boardQueryKeys.list(organizationId ?? "pending", true),
    queryFn: async () => {
      const result = await boardsApi.list(true);
      return (result.data ?? []) as unknown as Board[];
    },
    staleTime: 1000 * 60,
    enabled: Boolean(organizationId) && enabled,
  });
}

export function useRestoreBoard() {
  const queryClient = useQueryClient();
  const { organizationId } = useAuth();
  const orgId = organizationId ?? "pending";

  return useMutation({
    mutationFn: async (id: string) => {
      const result = await boardsApi.update(id, { is_archived: false });
      return result.data as unknown as Board;
    },
    onSuccess: (board) => {
      queryClient.setQueryData(boardQueryKeys.list(orgId, true), (old: Board[] | undefined) =>
        old ? old.filter((b) => b.id !== board.id) : old,
      );
      queryClient.setQueryData(boardQueryKeys.list(orgId), (old: Board[] | undefined) =>
        old ? [board, ...old.filter((b) => b.id !== board.id)] : [board],
      );
      toast.success(`Board "${board.name}" restaurado.`);
    },
    onError: (error: Error) => {
      toast.error("Erro ao restaurar board: " + error.message);
    },
  });
}

export function useCreateBoardFromTemplate() {
  const queryClient = useQueryClient();
  const { organizationId } = useAuth();
  const listKey = boardQueryKeys.list(organizationId ?? "pending");

  return useMutation({
    mutationFn: async (template: "financial" | "goals") => {
      const result = await boardsApi.createFromTemplate(template);
      return result.data as unknown as Board;
    },
    onSuccess: (board) => {
      queryClient.setQueryData(listKey, (old: Board[] | undefined) =>
        old ? [board, ...old] : [board],
      );
      toast.success("Board criado a partir do modelo!");
    },
    onError: (error: Error) => {
      toast.error("Erro ao criar board pelo modelo: " + error.message);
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
      // A lista de arquivados precisa ser refeita para o board aparecer la e
      // poder ser restaurado.
      queryClient.invalidateQueries({ queryKey: boardQueryKeys.list(orgId, true) });
      toast.success("Board arquivado.");
    },
    onError: (error: Error) => {
      toast.error("Erro ao arquivar board: " + error.message);
    },
  });
}
