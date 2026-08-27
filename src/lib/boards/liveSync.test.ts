import { afterEach, describe, expect, it } from "vitest";

import {
  BOARD_POLL_INTERVAL_MS,
  beginBoardInteraction,
  boardRefetchInterval,
  endBoardInteraction,
  isBoardInteracting,
} from "./liveSync";

afterEach(() => {
  // O contador é módulo-global: zera para não vazar entre os testes.
  while (isBoardInteracting()) endBoardInteraction();
});

describe("boardRefetchInterval", () => {
  it("faz polling quando não há arraste em andamento", () => {
    expect(boardRefetchInterval()).toBe(BOARD_POLL_INTERVAL_MS);
  });

  it("pausa o polling durante um arraste", () => {
    beginBoardInteraction();
    expect(boardRefetchInterval()).toBe(false);
    endBoardInteraction();
    expect(boardRefetchInterval()).toBe(BOARD_POLL_INTERVAL_MS);
  });

  it("só retoma o polling quando o último arraste aninhado termina", () => {
    beginBoardInteraction();
    beginBoardInteraction();
    endBoardInteraction();
    expect(boardRefetchInterval()).toBe(false);
    endBoardInteraction();
    expect(boardRefetchInterval()).toBe(BOARD_POLL_INTERVAL_MS);
  });

  it("não deixa o contador ficar negativo com um end sem begin", () => {
    endBoardInteraction();
    endBoardInteraction();
    beginBoardInteraction();
    // Se o contador tivesse ido para -2, este begin deixaria em -1 e o polling
    // continuaria ativo durante o arraste.
    expect(boardRefetchInterval()).toBe(false);
  });
});
