export interface LayoutItem {
  id: string;
  width: number;
  height: number;
}

export interface RowLayout {
  items: LayoutItem[];
  height: number;
  width: number;
}

export interface JustifiedLayoutOptions {
  targetRowHeight: number;
  maxRowHeight: number;
  minRowHeight: number;
  gap: number;
  forceAspectRatio?: boolean;
}

export interface JustifiedLayoutResult {
  rows: RowLayout[];
  totalHeight: number;
}

const DEFAULT_OPTIONS: JustifiedLayoutOptions = {
  targetRowHeight: 200,
  maxRowHeight: 320,
  minRowHeight: 120,
  gap: 4,
  forceAspectRatio: false,
};

export function calculateJustifiedLayout(
  items: LayoutItem[],
  containerWidth: number,
  options: Partial<JustifiedLayoutOptions> = {}
): JustifiedLayoutResult {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const rows: RowLayout[] = [];
  let currentRow: LayoutItem[] = [];
  let currentRowWidth = 0;
  let totalHeight = 0;

  if (items.length === 0) {
    return { rows: [], totalHeight: 0 };
  }

  for (const item of items) {
    const aspectRatio = item.width / item.height;
    const itemHeight = Math.min(opts.targetRowHeight, opts.maxRowHeight);
    const itemWidth = itemHeight * aspectRatio;

    const gapWidth = currentRow.length > 0 ? opts.gap : 0;
    const newRowWidth = currentRowWidth + gapWidth + itemWidth;

    if (currentRow.length > 0 && newRowWidth > containerWidth) {
      const scale = containerWidth / currentRowWidth;
      const rowHeight = Math.max(opts.minRowHeight, Math.min(opts.maxRowHeight, opts.targetRowHeight * scale));

      const finalItems = currentRow.map((rowItem) => {
        const rowAspectRatio = rowItem.width / rowItem.height;
        return {
          ...rowItem,
          width: rowHeight * rowAspectRatio,
          height: rowHeight,
        };
      });

      rows.push({
        items: finalItems,
        height: rowHeight,
        width: containerWidth,
      });
      totalHeight += rowHeight + opts.gap;

      currentRow = [item];
      currentRowWidth = itemWidth;
    } else {
      currentRow.push(item);
      currentRowWidth = newRowWidth;
    }
  }

  if (currentRow.length > 0) {
    const scale = containerWidth / currentRowWidth;
    const rowHeight = Math.max(opts.minRowHeight, Math.min(opts.maxRowHeight, opts.targetRowHeight * scale));

    const finalItems = currentRow.map((rowItem) => {
      const rowAspectRatio = rowItem.width / rowItem.height;
      return {
        ...rowItem,
        width: rowHeight * rowAspectRatio,
        height: rowHeight,
      };
    });

    rows.push({
      items: finalItems,
      height: rowHeight,
      width: containerWidth,
    });
    totalHeight += rowHeight;
  }

  if (rows.length > 0) {
    totalHeight -= opts.gap;
  }

  return { rows, totalHeight };
}

export function createLayoutItemsFromMediaItems(
  mediaItems: Array<{ id: string; width?: number; height?: number }>,
  defaultWidth = 1920,
  defaultHeight = 1080
): LayoutItem[] {
  return mediaItems.map((item) => ({
    id: item.id,
    width: item.width ?? defaultWidth,
    height: item.height ?? defaultHeight,
  }));
}