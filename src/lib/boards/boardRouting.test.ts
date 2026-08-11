import { describe, expect, it } from "vitest";

import { selectDefaultBoard } from "./boardRouting";
import type { Board } from "@/types/boards";

const board = (id: string, is_starred = false) => ({ id, is_starred }) as Board;

describe("selectDefaultBoard", () => {
  it("prioritizes the first starred board", () => {
    expect(selectDefaultBoard([board("first"), board("favorite", true)])?.id).toBe("favorite");
  });

  it("falls back to the first board and supports an empty collection", () => {
    expect(selectDefaultBoard([board("first"), board("second")])?.id).toBe("first");
    expect(selectDefaultBoard([])).toBeUndefined();
  });
});
