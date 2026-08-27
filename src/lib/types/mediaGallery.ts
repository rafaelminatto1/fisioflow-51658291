export interface MediaItem {
  id: string;
  url: string;
  type: "image" | "video" | "youtube";
  thumbnailUrl?: string | null;
  thumbnail?: string | null;
  caption?: string | null;
  captionsUrl?: string | null;
  orderIndex?: number;
  exerciseName?: string;
  exerciseCategory?: string;
  title?: string;
  description?: string;
  date?: string;
  duration?: string;
  tags?: string[];
  width?: number;
  height?: number;
  image_url?: string | null;
  video_url?: string | null;
}

export type MediaType = "image" | "video" | "youtube";

export interface SlideData extends MediaItem {
  pswpType: "image" | "video" | "youtube";
  src: string;
  alt?: string;
  msrc?: string;
  width: number;
  height: number;
}

export type ViewMode = "grid" | "carousel" | "detail";

export interface GalleryState {
  viewMode: ViewMode;
  activeIndex: number;
  isFullscreen: boolean;
  selectedItems: string[];
  isSelectionMode: boolean;
  zoomLevel: number;
}

export interface GalleryConfig {
  initialIndex?: number;
  initialViewMode?: ViewMode;
  enableSelection?: boolean;
  enableComparison?: boolean;
  onClose?: () => void;
  onItemSelect?: (item: MediaItem, index: number) => void;
}

export interface KeyboardNavigationConfig {
  onNavigate: (direction: "prev" | "next") => void;
  onZoom: (action: "in" | "out" | "reset") => void;
  onFullscreen: () => void;
  onClose: () => void;
  onToggleSelection: () => void;
  onSelectAll: () => void;
  onShowHelp: () => void;
}

export interface FocusTrapConfig {
  onFocusTrapActivate: () => void;
  onFocusTrapDeactivate: () => void;
  restoreFocusTarget?: HTMLElement;
}

export interface AnnouncementData {
  index: number;
  total: number;
  exerciseName?: string;
  exerciseCategory?: string;
  viewMode: ViewMode;
  zoomLevel?: number;
  isVideo?: boolean;
}

export interface GridKeyboardConfig {
  columns: number;
  totalItems: number;
  onNavigate: (direction: "left" | "right" | "up" | "down" | "home" | "end" | "pageUp" | "pageDown" | "enter") => void;
}

export interface CarouselKeyboardConfig {
  totalItems: number;
  onNavigate: (direction: "prev" | "next" | "first" | "last") => void;
  onZoom: (action: "in" | "out" | "reset") => void;
  onFullscreen: () => void;
  onClose: () => void;
}

export interface SelectionConfig {
  enabled: boolean;
  selectedItems: Set<string>;
  onToggleSelection: (itemId: string) => void;
  onSelectAll: () => void;
  onClearSelection: () => void;
  maxSelection?: number;
}

export interface ViewModeTransitionConfig {
  fromMode: ViewMode;
  toMode: ViewMode;
  activeIndex: number;
  sharedElementId?: string;
}

export interface MediaLayoutItem {
  id: string;
  width: number;
  height: number;
}

export interface MediaLayoutRow {
  items: MediaLayoutItem[];
  height: number;
  width: number;
}

export interface MediaLayoutResult {
  rows: MediaLayoutRow[];
  totalHeight: number;
}

export interface JustifiedLayoutOptions {
  targetRowHeight: number;
  maxRowHeight: number;
  minRowHeight: number;
  gap: number;
  forceAspectRatio?: boolean;
}