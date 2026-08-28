"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { useExerciseMediaGallery } from "./hooks/useExerciseMediaGallery";
import { useGalleryKeyboard } from "./hooks/useGalleryKeyboard";
import { useGalleryFocusTrap } from "./hooks/useGalleryFocusTrap";
import { MediaGrid } from "./MediaGrid";
import { MediaThumbnailStrip } from "./MediaThumbnailStrip";
import { ExerciseMediaViewer } from "./ExerciseMediaViewer";
import { MediaMetadataPanel } from "./MediaMetadataPanel";
import { MediaActions } from "./MediaActions";
import { ComparisonSliderModal } from "./ComparisonSliderModal";
import { CustomModal, CustomModalBody, CustomModalHeader, CustomModalTitle } from "@/components/ui/custom-modal";
import { cn } from "@/lib/utils";
import {
  X, Grid3X3, LayoutPanelLeft, GripVertical, Maximize2,
  Download, Share2
} from "lucide-react";
import "@/styles/bundles/exercise-media-gallery.css";

export interface ExerciseMediaGalleryModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  exerciseId?: string;
  initialMedia: Array<{
    id: string;
    url: string;
    type: "image" | "video" | "youtube";
    thumbnailUrl?: string | null;
    title?: string;
    description?: string;
    orderIndex?: number;
    width?: number;
    height?: number;
    date?: string;
    duration?: string;
    captionsUrl?: string;
    tags?: string[];
  }>;
  initialIndex?: number;
  allowDownload?: boolean;
  allowShare?: boolean;
  allowDelete?: boolean;
  enableComparison?: boolean;
  enableFullscreen?: boolean;
  onMediaSelect?: (media: { id: string; url: string; type: "image" | "video" | "youtube" }) => void;
  onMediaDownload?: (url: string, filename: string) => void;
}

export function ExerciseMediaGalleryModal({
  open,
  onOpenChange,
  exerciseId,
  initialMedia = [],
  initialIndex = 0,
  allowDownload = true,
  allowShare = true,
  allowDelete = false,
  enableComparison = false,
  enableFullscreen = true,
  onMediaSelect,
  onMediaDownload,
}: ExerciseMediaGalleryModalProps) {
  console.log('[ExerciseMediaGalleryModal] Render called:', { open, initialMediaLength: initialMedia?.length });
  const [containerWidth, setContainerWidth] = useState(800);
  const containerRef = useRef<HTMLDivElement>(null);
  const announcementRef = useRef<HTMLDivElement>(null);
  const [showComparison, setShowComparison] = useState(false);

  const {
    items,
    currentIndex,
    viewMode,
    setViewMode: setGalleryViewMode,
    hasNext,
    hasPrev,
    goTo,
    goToNext,
    goToPrev,
    isLoading,
    goToIndex,
    favoriteIds,
    toggleFavorite,
    isSelectionMode,
    selectedItems,
    startSelectionMode,
    endSelectionMode,
    selectItem,
    selectAll,
  } = useExerciseMediaGallery(initialMedia, {
    initialIndex,
    initialViewMode: "grid",
    enableSelection: true,
  });

  const toggleViewMode = useCallback(() => {
    const nextMode = viewMode === "grid" ? "detail" : viewMode === "detail" ? "carousel" : "grid";
    setGalleryViewMode(nextMode);
  }, [viewMode, setGalleryViewMode]);

  const isDetailView = viewMode === "detail";

  useGalleryKeyboard({
    isActive: open && !isSelectionMode,
    currentIndex,
    totalCount: items.length,
    onPrev: goToPrev,
    onNext: goToNext,
    onToggleViewMode: toggleViewMode,
    onClose: () => onOpenChange(false),
    viewMode,
  });

  const { announceMessage } = useGalleryFocusTrap({
    isActive: open,
    onActivate: () => {
      if (isSelectionMode) endSelectionMode();
    },
    onDeactivate: () => {
      announceMessage("Visualização de galeria fechada");
    },
    announce: (message) => {
      if (announcementRef.current) {
        announcementRef.current.textContent = message;
        setTimeout(() => {
          if (announcementRef.current) {
            announcementRef.current.textContent = "";
          }
        }, 1000);
      }
    },
  });

  useEffect(() => {
    const updateWidth = () => {
      if (containerRef.current) {
        setContainerWidth(containerRef.current.offsetWidth);
      }
    };

    updateWidth();
    window.addEventListener("resize", updateWidth);
    return () => window.removeEventListener("resize", updateWidth);
  }, []);

  const currentItem = items[currentIndex];
  const isCurrentFavorite = favoriteIds.has(currentItem?.id || "");

  const handleDownload = useCallback(() => {
    if (currentItem?.url) {
      onMediaDownload?.(currentItem.url, `${currentItem.id}-${currentItem.title || "media"}`);
    }
  }, [currentItem, onMediaDownload]);

  const handleShare = useCallback(async () => {
    if (currentItem?.url && navigator.share) {
      try {
        await navigator.share({
          title: currentItem.title,
          url: currentItem.url,
        });
      } catch {
        void 0;
      }
    } else if (currentItem?.url) {
      await navigator.clipboard.writeText(currentItem.url);
      announceMessage("URL copiada para a área de transferência");
    }
  }, [currentItem, announceMessage]);

  const handlePrev = useCallback(() => {
    goToPrev();
    announceMessage(`Mídia anterior: ${items[currentIndex - 1]?.title || ""}`);
  }, [goToPrev, items, currentIndex, announceMessage]);

  const handleNext = useCallback(() => {
    goToNext();
    announceMessage(`Próxima mídia: ${items[currentIndex + 1]?.title || ""}`);
  }, [goToNext, items, currentIndex, announceMessage]);

  const handleClose = useCallback(() => {
    onOpenChange(false);
  }, [onOpenChange]);

  const toggleFullScreen = useCallback(async () => {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
    } else {
      await document.exitFullscreen();
    }
  }, []);

  const renderViewContent = () => {
    switch (viewMode) {
      case "detail":
        return (
          <ExerciseMediaViewer
            items={items}
            currentIndex={currentIndex}
            viewMode={viewMode}
            onIndexChange={goTo}
            onClose={handleClose}
            onPrev={handlePrev}
            onNext={handleNext}
            onToggleViewMode={toggleViewMode}
            autoplay={false}
            showCaptions={true}
            isSelectionMode={isSelectionMode}
            selectedItems={selectedItems}
            onSelectItem={(id) => selectItem(id)}
          />
        );

      case "carousel":
        return (
          <div className="carousel-view" ref={containerRef}>
            <div className="carousel-view-main">
              {currentItem && (
                <ExerciseMediaViewer
                  items={items}
                  currentIndex={currentIndex}
                  viewMode={viewMode}
                  onIndexChange={goTo}
                  onClose={handleClose}
                  onPrev={handlePrev}
                  onNext={handleNext}
                  onToggleViewMode={toggleViewMode}
                  autoplay={false}
                  showCaptions={true}
                />
              )}
            </div>
            <MediaThumbnailStrip
              items={items}
              currentIndex={currentIndex}
              viewMode={viewMode}
              onItemClick={(item, idx) => goTo(idx)}
              onPrev={handlePrev}
              onNext={handleNext}
              onToggleViewMode={toggleViewMode}
              thumbnailSize={100}
            />
          </div>
        );

      case "grid":
      default:
        return (
          <MediaGrid
            items={items}
            selectedItems={selectedItems}
            viewMode={viewMode}
            onSelect={(id) => selectItem(id)}
            onSelectAll={selectAll}
            onItemClick={(item, idx) => onMediaSelect?.({ id: item.id, url: item.url, type: item.type })}
            containerWidth={containerWidth}
            targetRowHeight={180}
            isSelectionMode={isSelectionMode}
            isLoading={isLoading}
          />
        );
    }
  };

  const getViewModeIcon = () => {
    switch (viewMode) {
      case "grid":
        return <Grid3X3 size={18} />;
      case "carousel":
        return <LayoutPanelLeft size={18} />;
      case "detail":
        return <Maximize2 size={18} />;
      default:
        return <Grid3X3 size={18} />;
    }
  };

  if (!open) {
    console.log('[ExerciseMediaGalleryModal] Returning null because open is false');
    return null;
  }

  console.log('[ExerciseMediaGalleryModal] Rendering modal with open=true');

  return (
    <>
      <CustomModal open={open} onOpenChange={handleClose} className="exercise-media-gallery-modal" contentClassName="exercise-media-gallery-modal-content">
        <CustomModalBody
          className="exercise-media-gallery-modal p-0"
        >
          <CustomModalHeader className="exercise-media-gallery-header">
            <div className="flex items-center justify-between">
              <CustomModalTitle>
                Galeria de Mídia do Exercício
              </CustomModalTitle>
              <div className="flex items-center gap-2">
                {!isSelectionMode && viewMode === "detail" && currentItem && (
                  <MediaMetadataPanel
                    item={currentItem}
                    mediaCount={items.length}
                    currentIndex={currentIndex}
                    onDownload={handleDownload}
                    onShare={handleShare}
                    compact
                  />
                )}

                <button
                  type="button"
                  onClick={toggleViewMode}
                  aria-label={`Alternar para ${viewMode === "grid" ? "detalhe" : viewMode === "detail" ? "grade" : "carrossel"}`}
                  title={`Modo: ${viewMode === "grid" ? "Grade" : viewMode === "detail" ? "Detalhe" : "Carrossel"}. Clique para alternar`}
                  className={cn(
                    "p-2 rounded-lg transition-colors",
                    "hover:bg-gray-100 dark:hover:bg-gray-800",
                    "text-gray-600 dark:text-gray-300",
                  )}
                >
                  {getViewModeIcon()}
                </button>

                 {enableComparison && viewMode === "detail" && items.length >= 2 && currentIndex < items.length - 1 && currentItem && (
                   <button
                     type="button"
                     onClick={() => setShowComparison(true)}
                     aria-label="Comparar com próxima mídia"
                     title="Comparar (C)"
                     className={cn(
                       "p-2 rounded-lg transition-colors",
                       "hover:bg-gray-100 dark:hover:bg-gray-800",
                       "text-gray-600 dark:text-gray-300",
                     )}
                   >
                     <GripVertical size={18} />
                   </button>
                 )}

                 {enableFullscreen && viewMode === "detail" && (
                  <button
                    type="button"
                    onClick={toggleFullScreen}
                    aria-label="Tela cheia"
                    title="Tela cheia (F)"
                    className={cn(
                      "p-2 rounded-lg transition-colors",
                      "hover:bg-gray-100 dark:hover:bg-gray-800",
                      "text-gray-600 dark:text-gray-300",
                    )}
                  >
                    <Maximize2 size={18} />
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleClose}
                  aria-label="Fechar galeria"
                  title="Fechar (Esc)"
                  className={cn(
                    "p-2 rounded-lg transition-colors",
                    "hover:bg-gray-100 dark:hover:bg-gray-800",
                    "text-gray-600 dark:text-gray-300",
                  )}
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            <div
              ref={announcementRef}
              aria-live="polite"
              aria-atomic="true"
              className="sr-only"
            />
          </CustomModalHeader>

          <div className="exercise-media-gallery-content">
            {isLoading && items.length === 0 ? (
              <div className="exercise-media-gallery-loading">
                <div className="animate-pulse space-y-4">
                  <div className="h-4 bg-gray-300 rounded w-3/4" />
                  <div className="h-4 bg-gray-300 rounded w-1/2" />
                </div>
              </div>
            ) : (
              <div className="exercise-media-gallery-viewport">{renderViewContent()}</div>
            )}
          </div>

          {!isSelectionMode && viewMode === "detail" && currentItem && (
            <div className="exercise-media-gallery-footer">
              <MediaActions
                item={currentItem}
                isSelected={selectedItems.has(currentItem.id)}
                onSelect={() => selectItem(currentItem.id)}
                onDownload={handleDownload}
                onShare={handleShare}
                isFavorite={isCurrentFavorite}
                onToggleFavorite={() => toggleFavorite(currentItem.id)}
              />
            </div>
          )}
        </CustomModalBody>
      </CustomModal>

      {isSelectionMode && items.length > 0 && (
        <div
          className="selection-toolbar fixed top-0 left-0 right-0 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 px-4 py-3 flex items-center justify-between z-50"
          role="toolbar"
          aria-label="Ferramentas de seleção"
        >
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
            {selectedItems.size} {selectedItems.size === 1 ? "mídia selecionada" : "mídias selecionadas"}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                selectedItems.forEach((id) => {
                  const item = items.find((i) => i.id === id);
                  if (item) onMediaDownload?.(item.url, `${item.id}-${item.title || "media"}`);
                });
              }}
              className="px-3 py-1 bg-clinical-blue text-white rounded-lg hover:bg-clinical-blue-hover transition-colors text-sm"
            >
              <Download size={16} className="inline mr-1" />
              Baixar
            </button>
            <button
              type="button"
              onClick={endSelectionMode}
              className="px-3 py-1 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors text-sm"
            >
              <X size={16} className="inline mr-1" />
              Concluir
            </button>
          </div>
        </div>
      )}

      {enableComparison && viewMode === "detail" && items.length >= 2 && currentIndex < items.length - 1 && currentItem && (
        <ComparisonSliderModal
          isOpen={showComparison}
          onClose={() => setShowComparison(false)}
          before={currentItem}
          after={items[currentIndex + 1]}
        />
      )}
    </>
  );
}
