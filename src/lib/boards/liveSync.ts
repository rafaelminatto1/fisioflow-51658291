/**
 * Pausa o polling do board enquanto o usuário está interagindo (drag de cards
 * ou colunas). Sem isso um refetch no meio do arraste devolve o card para a
 * posição antiga antes de a mutation terminar.
 */

/**
 * `GET /boards/:id/tarefas` faz `SELECT *` e devolve descricao, checklists,
 * attachments, task_references e dependencies de todas as tarefas do board, sem
 * paginação. Um board grande passa facilmente de 1 MB por resposta, então o
 * intervalo é conservador: a atualização percebida vem de `refetchOnWindowFocus`
 * (barata e no momento em que o usuário volta para a aba), e este intervalo é só
 * a rede de segurança para uma aba deixada aberta ao lado de outra.
 */
export const BOARD_POLL_INTERVAL_MS = 45_000;

let interactionCount = 0;

export function beginBoardInteraction(): void {
  interactionCount += 1;
}

export function endBoardInteraction(): void {
  interactionCount = Math.max(0, interactionCount - 1);
}

export function isBoardInteracting(): boolean {
  return interactionCount > 0;
}

/**
 * `refetchInterval` do TanStack Query: retorna `false` (sem polling) quando a
 * aba está oculta ou há um arraste em andamento.
 */
export function boardRefetchInterval(): number | false {
  if (isBoardInteracting()) return false;
  if (typeof document !== "undefined" && document.visibilityState === "hidden") {
    return false;
  }
  return BOARD_POLL_INTERVAL_MS;
}
