import type { Board } from "@/types/boards";

export function selectDefaultBoard(boards: Board[]): Board | undefined {
  return boards.find((board) => board.is_starred) ?? boards[0];
}
