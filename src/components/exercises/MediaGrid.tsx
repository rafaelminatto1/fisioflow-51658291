import { useMemo, useCallback, useRef, useEffect, useState } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import type { MediaItem, ViewMode } from "../../lib/types/mediaGallery";
import { calculateJustifiedLayout, createLayoutItemsFromMediaItems } from "../../lib/mediaLayout";

export interface MediaGridProps {
  items: MediaItem[];
  selectedItems: Set<string>;
  viewMode: ViewMode;
  onSelect: (id: string, range: boolean, metaKey: boolean) => void;
  onSelectAll: (items: MediaItem[]) => void;
  onItemClick: (item: MediaItem, index: number) => void;
  containerWidth: number;
  targetRowHeight?: number;
  gap?: number;
  isSelectionMode: boolean;
  isLoading: boolean;
}

export function MediaGrid({
  items,
  selectedItems,
  viewMode,
  onSelect,
  onSelectAll,
  onItemClick,
  containerWidth,
  targetRowHeight = 200,
  gap = 4,
  isSelectionMode = false,
  isLoading = false,
}: MediaGridProps) {
  const parentRef = useRef<HTMLDivElement>( null);
  const [isSelecting, setIsSelecting] = useState(false);
  const [selectionStart, setSelectionStart] = useState<{ index: number; shiftKey: boolean } | null>(null);

  const layoutItems = useMemo(
    () => createLayoutItemsFromMediaItems(items.map((i) => ({ id: i.id, width: i.width, height: i.height }))),
    [items]
  );

  const { rows, totalHeight } = useMemo(
    () => calculateJustifiedLayout(layoutItems, containerWidth, { targetRowHeight, gap, maxRowHeight: 320, minRowHeight: 120 }),
    [layoutItems, containerWidth, targetRowHeight, gap]
  );

  const allPositionedItems = useMemo(() => {
    const result: Array<{ item: MediaItem; rowHeight: number; x: number; y: number; width: number; height: number; index: number }> = [];
    let yOffset = 0;

    rows.forEach((row) => {
      let xOffset = 0;
      row.items.forEach((layoutItem, idx) => {
        const mediaItem = items.find((i) => i.id === layoutItem.id);
        if (mediaItem) {
          result.push({
            item: mediaItem,
            rowHeight: row.height,
            x: xOffset,
            y: yOffset,
            width: layoutItem.width,
            height: layoutItem.height,
            index: result.length,
          });
        }
        xOffset += layoutItem.width + gap;
      });
      yOffset += row.height + gap;
    });

    return result;
  }, [rows, items, gap]);

  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: useCallback(
      (index: number) => (rows[index]?.height ?? targetRowHeight) + gap,
      [rows, targetRowHeight, gap]
    ),
    overscan: 5,
    gap: gap,
  });

  const itemRefs = useRef<Map<string, HTMLDivElement | null>>(new Map());

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent, item: MediaItem, itemIndex: number) => {
      if (isSelectionMode) {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          onSelect(item.id, e.shiftKey, e.metaKey || e.ctrlKey);
        }
      }
    },
    [isSelectionMode, onSelect]
  );

  const handleMouseClick = useCallback(
    (e: React.MouseEvent, item: MediaItem, itemIndex: number) => {
      e.preventDefault();
      e.stopPropagation();

      if (isSelectionMode) {
        onSelect(item.id, e.shiftKey, e.metaKey || e.ctrlKey);
      } else {
        onItemClick(item, itemIndex);
      }
    },
    [isSelectionMode, onSelect, onItemClick]
  );

  const handleMouseDown = useCallback(
    (e: React.MouseEvent, item: MediaItem, itemIndex: number) => {
      if (e.shiftKey && isSelectionMode) {
        e.preventDefault();
        setIsSelecting(true);
        setSelectionStart({ index: itemIndex, shiftKey: true });
      } else if (e.metaKey || e.ctrlKey) {
        e.preventDefault();
        setIsSelecting(true);
        setSelectionStart({ index: itemIndex, shiftKey: false });
      }
    },
    [isSelectionMode]
  );

  const handleMouseUp = useCallback(() => {
    if (isSelecting && selectionStart) {
      setIsSelecting(false);
      setSelectionStart(null);
    }
  }, [isSelecting, selectionStart]);

  const handleSelectAll = useCallback(() => {
    onSelectAll(items);
  }, [onSelectAll, items]);

  const rowPositions = rowVirtualizer.getVirtualItems();

  if (isLoading) {
    return (
      <div ref={parentRef} className="media-grid-container">
        <div className="media-grid-loading">
          <div className="media-grid-loading-skeleton" />
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div ref={parentRef} className="media-grid-container">
        <div className="media-grid-empty">
          <p>Nenhuma mídia encontrada.</p>
        </div>
      </div>
    );
  }

  const getGridClassName = () => {
    if (isSelectionMode) return "media-grid selection-mode";
    return "media-grid";
  };

  return (
    <div ref={parentRef} className={getGridClassName()} onMouseUp={handleMouseUp}>
      <div
        style={{
          height: `${totalHeight}px`,
          width: "100%",
          position: "relative",
        }}
      >
        {rowPositions.map((virtualRow) => {
          const row = rows[virtualRow.index];
          if (!row) return null;

          const rowItems: MediaItem[] = [];
          let xOffset = 0;

          row.items.forEach((layoutItem) => {
            const mediaItem = items.find((i) => i.id === layoutItem.id);
            if (mediaItem) {
              rowItems.push(mediaItem);
            }
            xOffset += layoutItem.width + gap;
          });

          const rowStartIndex = allPositionedItems.findIndex((i) => i.item.id === row.items[0]?.id);

          return (
            <div
              key={`row-${virtualRow.index}`}
              className="media-grid-row"
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                width: "100%",
                height: `${row.height}px`,
                transform: `translateY(${virtualRow.start}px)`,
              }}
            >
              {rowItems.map((item, idx) => {
                const layoutItem = row.items[idx];
                if (!layoutItem) return null;

                const isChecked = selectedItems.has(item.id);
                const itemIndex = rowStartIndex + idx;

                return (
                  <div
                    key={item.id}
                    ref={(el) => {
                      itemRefs.current.set(item.id, el);
                    }}
                    className={`media-grid-item ${isChecked ? "selected" : ""} ${isSelectionMode ? "selection-item" : ""}`}
                    style={{
                      position: "absolute",
                      left: `${layoutItem.width > 0 ? (idx === 0 ? 0 : row.items.slice(0, idx).reduce((acc, li) => acc + li.width + gap, 0)) : 0}px`,
                      top: 0,
                      width: `${layoutItem.width}px`,
                      height: `${layoutItem.height}px`,
                    }}
                    onClick={(e) => handleMouseClick(e, item, itemIndex)}
                    onMouseDown={(e) => handleMouseDown(e, item, itemIndex)}
                    onKeyDown={(e) => handleKeyDown(e, item, itemIndex)}
                    role="button"
                    tabIndex={isSelectionMode ? 0 : -1}
                    aria-label={item.title}
                  >
                    {item.type === "image" ? (
                      <img
                          src={item.thumbnail || item.thumbnailUrl || undefined}
                          alt={item.title}
                        className="media-grid-item-image"
                        loading="lazy"
                      />
                    ) : (
                      <div className="media-grid-item-video">
                        <img
                        src={item.thumbnail || item.thumbnailUrl || undefined}
                          alt={item.title}
                          className="media-grid-item-image"
                          loading="lazy"
                        />
                        <div className="media-grid-item-overlay">
                          <svg
                            width="24"
                            height="24"
                            viewBox="0 0 24 24"
                            fill="white"
                            aria-hidden="true"
                          >
                            <path d="M8 5v14l11-7z" />
                          </svg>
                        </div>
                      </div>
                    )}

                    {isSelectionMode && (
                      <div className="media-grid-item-checkbox">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          readOnly
                          onChange={() => {}}
                          aria-label={`Selecionar ${item.title}`}
                        />
                      </div>
                    )}

                    {isSelectionMode && (
                      <div
                        className="media-grid-item-overlay-selection"
                        style={{ opacity: isChecked ? 1 : 0 }}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      {items.length > 1 && (
        <button
          type="button"
          className="media-grid-select-all"
          onClick={handleSelectAll}
          aria-label="Selecionar todas as mídias"
        >
          Selecionar todas
        </button>
      )}
    </div>
  );
}
