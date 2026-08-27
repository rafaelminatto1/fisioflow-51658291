import { describe, it, expect } from "vitest";
import { calculateJustifiedLayout, createLayoutItemsFromMediaItems } from "@/lib/mediaLayout";
import type { LayoutItem } from "../mediaLayout";

describe("mediaLayout", () => {
  describe("calculateJustifiedLayout", () => {
    it("returns empty layout for empty items", () => {
      const result = calculateJustifiedLayout([], 800);
      expect(result.rows).toHaveLength(0);
      expect(result.totalHeight).toBe(0);
    });

    it("creates a single row for small item count", () => {
      const items: LayoutItem[] = [
        { id: "1", width: 400, height: 300 },
        { id: "2", width: 400, height: 300 },
        { id: "3", width: 400, height: 300 },
      ];
      const result = calculateJustifiedLayout(items, 1200, { targetRowHeight: 150, gap: 0 });

      expect(result.rows).toHaveLength(1);
      expect(result.rows[0].items).toHaveLength(3);
      const totalWidth = result.rows[0].items.reduce((sum, item) => sum + item.width, 0);
      expect(totalWidth).toBeCloseTo(1200, 1);
    });

    it("scales items to fit container width", () => {
      const items: LayoutItem[] = [
        { id: "1", width: 400, height: 300 },
        { id: "2", width: 400, height: 300 },
        { id: "3", width: 400, height: 300 },
      ];
      const containerWidth = 1200;
      const result = calculateJustifiedLayout(items, containerWidth, { targetRowHeight: 150, gap: 0 });

      const totalItemWidth = result.rows[0].items.reduce((sum, item) => sum + item.width, 0);
      expect(totalItemWidth).toBeCloseTo(containerWidth, 1);
    });

    it("respects max row height constraint", () => {
      const items: LayoutItem[] = [
        { id: "1", width: 100, height: 100 },
        { id: "2", width: 100, height: 100 },
        { id: "3", width: 100, height: 100 },
      ];
      const result = calculateJustifiedLayout(items, 200, {
        targetRowHeight: 500,
        maxRowHeight: 150,
        minRowHeight: 50,
        gap: 0,
      });

      expect(result.rows[0].height).toBeLessThanOrEqual(150);
    });

    it("enforces minimum row height", () => {
      const items: LayoutItem[] = [
        { id: "1", width: 1000, height: 100 },
      ];
      const result = calculateJustifiedLayout(items, 200, {
        targetRowHeight: 10,
        maxRowHeight: 320,
        minRowHeight: 100,
        gap: 0,
      });

      expect(result.rows[0].height).toBeGreaterThanOrEqual(100);
    });

    it("adds rows when items exceed container width", () => {
      const items: LayoutItem[] = Array.from({ length: 20 }, (_, i) => ({
        id: String(i),
        width: 400,
        height: 300,
      }));
      const result = calculateJustifiedLayout(items, 800, {
        targetRowHeight: 100,
        gap: 4,
      });

      expect(result.rows.length).toBeGreaterThan(1);
    });
  });

  describe("createLayoutItemsFromMediaItems", () => {
    it("creates layout items from media items", () => {
      const mediaItems = [
        { id: "1", width: 400, height: 300 },
        { id: "2", width: 200, height: 150 },
      ];
      const result = createLayoutItemsFromMediaItems(mediaItems);
      expect(result).toHaveLength(2);
      expect(result[0].id).toBe("1");
      expect(result[0].width).toBe(400);
    });

    it("uses default dimensions when missing", () => {
      const mediaItems = [{ id: "1" }];
      const result = createLayoutItemsFromMediaItems(mediaItems, 1280, 720);
      expect(result[0].width).toBe(1280);
      expect(result[0].height).toBe(720);
    });

    it("uses default 1920x1080 when no defaults provided", () => {
      const mediaItems = [{ id: "1" }];
      const result = createLayoutItemsFromMediaItems(mediaItems);
      expect(result[0].width).toBe(1920);
      expect(result[0].height).toBe(1080);
    });
  });
});
