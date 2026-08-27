import { useRef, useCallback, useEffect, useState } from "react";
import type { MediaItem, ViewMode } from "../../lib/types/mediaGallery";
import { ChevronLeft, ChevronRight } from "lucide-react";

export interface MediaThumbnailStripProps {
  items: MediaItem[];
  currentIndex: number;
  viewMode: ViewMode;
  onItemClick: (item: MediaItem, index: number) => void;
  onPrev: () => void;
  onNext: () => void;
  thumbnailSize?: number;
  gap?: number;
  showArrows?: boolean;
  canScrollNext?: boolean;
  canScrollPrev?: boolean;
  onToggleViewMode: () => void;
}

export function MediaThumbnailStrip({
  items,
  currentIndex,
  viewMode,
  onItemClick,
  onPrev,
  onNext,
  thumbnailSize = 80,
  gap = 8,
  showArrows = true,
  canScrollNext = false,
  canScrollPrev = false,
  onToggleViewMode,
}: MediaThumbnailStripProps) {
  const stripRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Map<number, HTMLDivElement | null>>(new Map());
  const [canScrollNextState, setCanScrollNext] = useState(false);
  const [canScrollPrevState, setCanScrollPrev] = useState(false);

  useEffect(() => {
    if (itemRefs.current.has(currentIndex) && stripRef.current) {
      const element = itemRefs.current.get(currentIndex);
      if (element) {
        element.scrollIntoView({
          behavior: "smooth",
          block: "nearest",
          inline: "center",
        });
      }
    }
  }, [currentIndex]);

  useEffect(() => {
    const updateScrollButtons = () => {
      if (stripRef.current) {
        const { scrollLeft, scrollWidth, clientWidth } = stripRef.current;
        setCanScrollPrev(scrollLeft > 0);
        setCanScrollNext(scrollLeft + clientWidth < scrollWidth - 1);
      }
    };

    updateScrollButtons();
    const currentRef = stripRef.current;
    if (currentRef) {
      currentRef.addEventListener("scroll", updateScrollButtons);
      currentRef.addEventListener("wheel", updateScrollButtons, { passive: true });
    }

    return () => {
      if (currentRef) {
        currentRef.removeEventListener("scroll", updateScrollButtons);
        currentRef.removeEventListener("wheel", updateScrollButtons);
      }
    };
  }, []);

  const handlePrev = useCallback(() => {
    if (stripRef.current) {
      const scrollAmount = Math.min(300, stripRef.current.clientWidth / 2);
      stripRef.current.scrollBy({
        left: -scrollAmount,
        behavior: "smooth",
      });
    }
  }, []);

  const handleNext = useCallback(() => {
    if (stripRef.current) {
      const scrollAmount = Math.min(300, stripRef.current.clientWidth / 2);
      stripRef.current.scrollBy({
        left: scrollAmount,
        behavior: "smooth",
      });
    }
  }, []);

  const handleKeyDown = useCallback((e: React.KeyboardEvent, index: number) => {
    if (e.key === "ArrowLeft") {
      if (index > 0) {
        itemRefs.current.get(index - 1)?.focus();
      } else {
        onPrev();
      }
    } else if (e.key === "ArrowRight") {
      if (index < items.length - 1) {
        itemRefs.current.get(index + 1)?.focus();
      } else {
        onNext();
      }
    } else if (e.key === "Home") {
      itemRefs.current.get(0)?.focus();
    } else if (e.key === "End") {
      itemRefs.current.get(items.length - 1)?.focus();
    }
  }, [items.length, onPrev, onNext]);

  const getViewModeLabel = () => {
    switch (viewMode) {
      case "grid":
        return "Grade";
      case "carousel":
        return "Carrossel";
      case "detail":
        return "Detalhe";
      default:
        return "Grade";
    }
  };

  return (
    <div className="media-thumbnail-strip" data-testid="thumbnail-strip">
      {showArrows && canScrollPrev && (
        <button
          type="button"
          className="media-thumbnail-strip-arrow media-thumbnail-strip-arrow-prev"
          onClick={handlePrev}
          aria-label="Rolar para a esquerda"
          style={{ zIndex: 10 }}
        >
          <ChevronLeft size={20} />
        </button>
      )}

      <div
        ref={stripRef}
        className="media-thumbnail-strip-container"
        data-testid="thumbnail-strip-container"
        style={{
          display: "flex",
          gap: `${gap}px`,
          overflowX: "auto",
          scrollbarWidth: "none",
          msOverflowStyle: "none",
          padding: `${gap}px 0`,
        }}
      >
        {items.map((item, index) => {
          const isActive = index === currentIndex;
          const isVideo = item.type === "video" || item.type === "youtube";

          return (
            <div
              key={item.id}
              ref={(el) => {
                itemRefs.current.set(index, el);
              }}
              className={`media-thumbnail-item ${isActive ? "active" : ""} ${isVideo ? "video" : ""}`}
              style={{
                flex: "0 0 auto",
                width: `${thumbnailSize}px`,
                height: `${thumbnailSize}px`,
                borderRadius: viewMode === "grid" ? `${gap}px` : "50%",
                position: "relative",
                cursor: "pointer",
                border: isActive ? "2px solid #2563EB" : "2px solid transparent",
                overflow: "hidden",
                transition: "all 0.2s ease",
                minWidth: `${thumbnailSize}px`,
              }}
              onClick={() => onItemClick(item, index)}
              onKeyDown={(e) => handleKeyDown(e, index)}
              role="button"
              tabIndex={isActive ? 0 : -1}
              aria-label={`${item.title} (miniatura ${index + 1} de ${items.length})`}
              aria-selected={isActive}
            >
              {item.thumbnail ? (
                <img
                  src={item.thumbnail}
                  alt={item.title}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                  }}
                  loading={index < 20 ? "eager" : "lazy"}
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = "/placeholder-image.svg";
                  }}
                />
              ) : (
                <div className="media-thumbnail-placeholder">
                  <span>Sem miniatura</span>
                </div>
              )}

              {isVideo && (
                <div
                  style={{
                    position: "absolute",
                    bottom: "4px",
                    right: "4px",
                    background: "rgba(0,0,0,0.7)",
                    borderRadius: "50%",
                    padding: "2px",
                  }}
                  aria-hidden="true"
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="white">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                </div>
              )}

              {isActive && (
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    border: "2px solid #2563EB",
                    borderRadius: "inherit",
                    pointerEvents: "none",
                  }}
                  aria-hidden="true"
                />
              )}
            </div>
          );
        })}
      </div>

      {showArrows && canScrollNext && (
        <button
          type="button"
          className="media-thumbnail-strip-arrow media-thumbnail-strip-arrow-next"
          onClick={handleNext}
          aria-label="Rolar para a direita"
        >
          <ChevronRight size={20} />
        </button>
      )}

      <button
        type="button"
        className="media-thumbnail-strip-view-toggle"
        onClick={onToggleViewMode}
        aria-label={`Alternar para modo ${getViewModeLabel()}`}
        title={`Modo atual: ${getViewModeLabel()}. Clique para alternar.`}
      >
        <span className="media-thumbnail-strip-view-label">{getViewModeLabel()}</span>
      </button>
    </div>
  );
}
