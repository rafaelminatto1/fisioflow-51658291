import { useState, useCallback, useMemo } from "react";
import type { SelectionConfig } from "../../../lib/types/mediaGallery";

export function useGallerySelection({
  enabled = false,
  initialSelected = [],
  maxSelection,
}: SelectionConfig = {}) {
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set(initialSelected));

  const toggleSelection = useCallback((itemId: string) => {
    if (!enabled) return;
    setSelectedItems((prev) => {
      const next = new Set(prev);
      if (next.has(itemId)) {
        next.delete(itemId);
      } else if (!maxSelection || next.size < maxSelection) {
        next.add(itemId);
      }
      return next;
    });
  }, [enabled, maxSelection]);

  const selectAll = useCallback((itemIds: string[]) => {
    if (!enabled) return;
    setSelectedItems((prev) => {
      const next = new Set(prev);
      const itemsToAdd = maxSelection
        ? itemIds.slice(0, maxSelection - next.size)
        : itemIds;
      itemsToAdd.forEach((id) => {
        next.add(id);
      });
      return next;
    });
  }, [enabled, maxSelection]);

  const clearSelection = useCallback(() => {
    setSelectedItems(new Set());
  }, []);

  const isSelected = useCallback(
    (itemId: string) => selectedItems.has(itemId),
    [selectedItems]
  );

  const selectedCount = selectedItems.size;
  const isMaxReached = maxSelection ? selectedCount >= maxSelection : false;

  const selectionState = useMemo(
    () => ({
      enabled,
      selectedItems,
      selectedCount,
      isMaxReached,
      maxSelection,
    }),
    [enabled, selectedItems, selectedCount, isMaxReached, maxSelection]
  );

  return {
    ...selectionState,
    toggleSelection,
    selectAll,
    clearSelection,
    isSelected,
  };
}