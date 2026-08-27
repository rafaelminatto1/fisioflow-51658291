import { describe, it, expect, vi } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useExerciseMediaGallery } from "../hooks/useExerciseMediaGallery";
import type { MediaItem } from "@/lib/types/mediaGallery";

const mockMediaItems: MediaItem[] = [
  { id: "1", url: "https://example.com/1.jpg", type: "image", title: "Image 1", thumbnail: "https://example.com/1-thumb.jpg" },
  { id: "2", url: "https://example.com/2.jpg", type: "image", title: "Image 2", thumbnail: "https://example.com/2-thumb.jpg" },
  { id: "3", url: "https://youtube.com/watch?v=dQw4w9WgXcQ", type: "youtube", title: "Video 1", thumbnail: "https://example.com/3-thumb.jpg" },
];

describe("useExerciseMediaGallery", () => {
  it("initializes with provided items and config", () => {
    const { result } = renderHook(() =>
      useExerciseMediaGallery(mockMediaItems, { initialIndex: 1, initialViewMode: "detail" })
    );

    expect(result.current.items).toHaveLength(3);
    expect(result.current.currentIndex).toBe(1);
    expect(result.current.viewMode).toBe("detail");
  });

  it("initializes with defaults when no config provided", () => {
    const { result } = renderHook(() => useExerciseMediaGallery(mockMediaItems, {}));

    expect(result.current.currentIndex).toBe(0);
    expect(result.current.viewMode).toBe("grid");
  });

  it("navigates to next item", () => {
    const { result } = renderHook(() => useExerciseMediaGallery(mockMediaItems, { initialIndex: 0 }));

    expect(result.current.currentIndex).toBe(0);
    expect(result.current.hasNext).toBe(true);

    act(() => result.current.goToNext());
    expect(result.current.currentIndex).toBe(1);
  });

  it("prevents going to next when at last item", () => {
    const { result } = renderHook(() => useExerciseMediaGallery(mockMediaItems, { initialIndex: 2 }));

    expect(result.current.hasNext).toBe(false);
    act(() => result.current.goToNext());
    expect(result.current.currentIndex).toBe(2);
  });

  it("navigates to previous item", () => {
    const { result } = renderHook(() => useExerciseMediaGallery(mockMediaItems, { initialIndex: 1 }));

    expect(result.current.hasPrev).toBe(true);

    act(() => result.current.goToPrev());
    expect(result.current.currentIndex).toBe(0);
  });

  it("prevents going to previous when at first item", () => {
    const { result } = renderHook(() => useExerciseMediaGallery(mockMediaItems, { initialIndex: 0 }));

    expect(result.current.hasPrev).toBe(false);
    act(() => result.current.goToPrev());
    expect(result.current.currentIndex).toBe(0);
  });

  it("goes to specific index", () => {
    const { result } = renderHook(() => useExerciseMediaGallery(mockMediaItems, {}));

    act(() => result.current.goTo(2));
    expect(result.current.currentIndex).toBe(2);
  });

  it("does not go out of bounds", () => {
    const { result } = renderHook(() => useExerciseMediaGallery(mockMediaItems, {}));

    act(() => result.current.goTo(-1));
    expect(result.current.currentIndex).toBe(0);

    act(() => result.current.goTo(100));
    expect(result.current.currentIndex).toBe(0);
  });

  it("sets view mode", () => {
    const { result } = renderHook(() => useExerciseMediaGallery(mockMediaItems, {}));

    act(() => result.current.setViewMode("detail"));
    expect(result.current.viewMode).toBe("detail");

    act(() => result.current.setViewMode("carousel"));
    expect(result.current.viewMode).toBe("carousel");

    act(() => result.current.setViewMode("grid"));
    expect(result.current.viewMode).toBe("grid");
  });

  it("manages selection", () => {
    const { result } = renderHook(() => useExerciseMediaGallery(mockMediaItems, { enableSelection: true }));

    expect(result.current.isSelectionMode).toBe(true);

    act(() => result.current.endSelectionMode());
    expect(result.current.isSelectionMode).toBe(false);
  });

  it("toggles item selection", () => {
    const { result } = renderHook(() => useExerciseMediaGallery(mockMediaItems, {}));

    act(() => result.current.selectItem("1", false, false));
    expect(result.current.selectedItems.has("1")).toBe(true);

    act(() => result.current.selectItem("1", false, false));
    expect(result.current.selectedItems.has("1")).toBe(false);
  });

  it("selects all items", () => {
    const { result } = renderHook(() => useExerciseMediaGallery(mockMediaItems, {}));

    act(() => result.current.selectAll());
    expect(result.current.selectedItems.size).toBe(3);
  });

  it("toggles favorite status", () => {
    const { result } = renderHook(() => useExerciseMediaGallery(mockMediaItems, {}));

    expect(result.current.favoriteIds.has("1")).toBe(false);

    act(() => result.current.toggleFavorite("1"));
    expect(result.current.favoriteIds.has("1")).toBe(true);

    act(() => result.current.toggleFavorite("1"));
    expect(result.current.favoriteIds.has("1")).toBe(false);
  });

  it("announces navigation events", () => {
    const mockAnnounce = vi.fn();
    const { result } = renderHook(() => useExerciseMediaGallery(mockMediaItems, {}));

    act(() => {
      result.current.setAnnounce(mockAnnounce);
    });

    act(() => result.current.goTo(1));
    expect(mockAnnounce).toHaveBeenCalled();
  });

  it("handles empty media items", () => {
    const { result } = renderHook(() => useExerciseMediaGallery([], {}));

    expect(result.current.items).toHaveLength(0);
    expect(result.current.hasNext).toBe(false);
    expect(result.current.hasPrev).toBe(false);
  });

  it("resets state on close", () => {
    const { result } = renderHook(() => useExerciseMediaGallery(mockMediaItems, {}));

    act(() => result.current.goTo(2));
    expect(result.current.currentIndex).toBe(2);

    act(() => result.current.close());
    expect(result.current.currentIndex).toBe(0);
  });
});
