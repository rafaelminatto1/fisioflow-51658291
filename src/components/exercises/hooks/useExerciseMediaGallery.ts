import { useState, useCallback, useEffect, useRef } from "react";
import type { GalleryState, GalleryConfig, ViewMode, MediaItem, AnnouncementData } from "../../../lib/types/mediaGallery";

const DEFAULT_STATE: GalleryState = {
  viewMode: "grid",
  activeIndex: 0,
  isFullscreen: false,
  selectedItems: [],
  isSelectionMode: false,
  zoomLevel: 1,
};

export function useExerciseMediaGallery(
  mediaItems: MediaItem[],
  config: GalleryConfig = {}
) {
  const {
    initialIndex = 0,
    initialViewMode = "grid",
    enableSelection = false,
    onClose,
    onItemSelect,
  } = config;

  const [state, setState] = useState<GalleryState>({
    ...DEFAULT_STATE,
    viewMode: initialViewMode,
    activeIndex: Math.max(0, Math.min(initialIndex, mediaItems.length - 1)),
    isSelectionMode: enableSelection,
  });

  const [isLoading, setIsLoading] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());

  const announceRef = useRef<((announcement: string) => void) | null>(null);

  const setAnnounce = useCallback((fn: (announcement: string) => void) => {
    announceRef.current = fn;
  }, []);

  const announce = useCallback((data: AnnouncementData) => {
    const { index, total, exerciseName, exerciseCategory, viewMode, zoomLevel, isVideo } = data;
    const parts: string[] = [];

    if (viewMode === "carousel") {
      parts.push(`Slide ${index + 1} de ${total}`);
    } else if (viewMode === "grid") {
      parts.push(`Imagem ${index + 1} de ${total}`);
    }

    if (exerciseName) parts.push(`Exercício: ${exerciseName}`);
    if (exerciseCategory) parts.push(`Categoria: ${exerciseCategory}`);
    if (isVideo) parts.push("Vídeo");
    if (zoomLevel && zoomLevel > 1) parts.push(`Zoom ${Math.round(zoomLevel * 100)}%`);

    announceRef.current?.(parts.join(". "));
  }, []);

  const items = mediaItems;
  const currentIndex = state.activeIndex;
  const viewMode = state.viewMode;
  const hasNext = state.activeIndex < items.length - 1;
  const hasPrev = state.activeIndex > 0;

  const goTo = useCallback((index: number) => {
    if (index < 0 || index >= items.length) return;
    setState((prev) => ({ ...prev, activeIndex: index }));
    const item = items[index];
    announce({
      index,
      total: items.length,
      exerciseName: item.exerciseName,
      exerciseCategory: item.exerciseCategory,
      viewMode: state.viewMode,
      zoomLevel: state.zoomLevel,
      isVideo: item.type === "video" || item.type === "youtube",
    });
  }, [items, state.viewMode, state.zoomLevel, announce]);

  const goToNext = useCallback(() => {
    if (hasNext) {
      goTo(state.activeIndex + 1);
    }
  }, [goTo, hasNext, state.activeIndex]);

  const goToPrev = useCallback(() => {
    if (hasPrev) {
      goTo(state.activeIndex - 1);
    }
  }, [goTo, hasPrev, state.activeIndex]);

  const goToIndex = useCallback((index: number) => {
    goTo(index);
  }, [goTo]);

  const setViewMode = useCallback((mode: ViewMode) => {
    setState((prev) => ({ ...prev, viewMode: mode }));
    announce({
      index: state.activeIndex,
      total: items.length,
      exerciseName: items[state.activeIndex]?.exerciseName,
      exerciseCategory: items[state.activeIndex]?.exerciseCategory,
      viewMode: mode,
      zoomLevel: state.zoomLevel,
      isVideo: items[state.activeIndex]?.type === "video" || items[state.activeIndex]?.type === "youtube",
    });
  }, [state.activeIndex, state.zoomLevel, items, announce]);

  const setZoomLevel = useCallback((level: number) => {
    setState((prev) => ({ ...prev, zoomLevel: level }));
  }, []);

  const toggleSelectionMode = useCallback(() => {
    setState((prev) => ({
      ...prev,
      isSelectionMode: !prev.isSelectionMode,
      selectedItems: !prev.isSelectionMode ? [items[prev.activeIndex].id] : [],
    }));
   }, [state.activeIndex, items]);

  const toggleItemSelection = useCallback((itemId: string) => {
    setState((prev) => {
      const isSelected = prev.selectedItems.includes(itemId);
      return {
        ...prev,
        selectedItems: isSelected
          ? prev.selectedItems.filter((id) => id !== itemId)
          : [...prev.selectedItems, itemId],
      };
    });
  }, []);

  const selectAll = useCallback(() => {
    setState((prev) => ({
      ...prev,
      selectedItems: items.map((item) => item.id),
    }));
  }, [items]);

  const clearSelection = useCallback(() => {
    setState((prev) => ({ ...prev, selectedItems: [] }));
  }, []);

  const close = useCallback(() => {
    onClose?.();
    setState(DEFAULT_STATE);
  }, [onClose]);

  const handleItemClick = useCallback((item: MediaItem, index: number) => {
    if (state.isSelectionMode) {
      toggleItemSelection(item.id);
    } else {
      goTo(index);
      onItemSelect?.(item, index);
    }
  }, [state.isSelectionMode, goTo, onItemSelect, toggleItemSelection]);

  const toggleFavorite = useCallback((itemId: string) => {
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      if (next.has(itemId)) {
        next.delete(itemId);
      } else {
        next.add(itemId);
      }
      return next;
    });
  }, []);

  useEffect(() => {
    if (state.activeIndex >= items.length && items.length > 0) {
      setState((prev) => ({ ...prev, activeIndex: items.length - 1 }));
    }
  }, [items.length, state.activeIndex]);

  return {
    state,
    items,
    currentIndex,
    viewMode,
    hasNext,
    hasPrev,
    isLoading,
    isSelectionMode: state.isSelectionMode,
    selectedItems: new Set(state.selectedItems),
    favoriteIds,
    goTo,
    goToNext,
    goToPrev,
    goToIndex,
    setViewMode,
    setZoomLevel,
    setAnnounce,
    announce,
    toggleSelectionMode,
    startSelectionMode: () => setState((prev) => ({ ...prev, isSelectionMode: true })),
    endSelectionMode: () => setState((prev) => ({ ...prev, isSelectionMode: false })),
    selectItem: toggleItemSelection,
    selectAll,
    clearSelection,
    toggleFavorite,
    close,
    handleItemClick,
  };
}
