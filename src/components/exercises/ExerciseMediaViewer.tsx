"use client";

import { useRef, useEffect, useCallback, useState } from "react";
import type { MediaItem, ViewMode, MediaType } from "../../lib/types/mediaGallery";
import { isYouTubeUrl, getYouTubeId, getBestImageUrl } from "@/lib/imageUtils";
import { cn } from "@/lib/utils";
import { ChevronLeft, ChevronRight, Play, Pause, Volume2, VolumeX, Maximize2, X, Download, Share2, Heart } from "lucide-react";

export interface ExerciseMediaViewerProps {
  items: MediaItem[];
  currentIndex: number;
  viewMode: ViewMode;
  onIndexChange: (index: number) => void;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onToggleViewMode: () => void;
  autoplay?: boolean;
  showCaptions?: boolean;
  captionLanguage?: string;
  isSelectionMode?: boolean;
  selectedItems?: Set<string>;
  onSelectItem?: (id: string, range: boolean, metaKey: boolean) => void;
  loop?: boolean;
}

export function ExerciseMediaViewer({
  items,
  currentIndex,
  viewMode,
  onIndexChange,
  onClose,
  onPrev,
  onNext,
  onToggleViewMode,
  autoplay = false,
  showCaptions = false,
  captionLanguage = "pt-BR",
  isSelectionMode = false,
  selectedItems = new Set(),
  onSelectItem,
  loop = true,
}: ExerciseMediaViewerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isPlaying, setIsPlaying] = useState(autoplay);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageError, setImageError] = useState(false);

  const currentItem = items[currentIndex];

  const isVideo = currentItem?.type === "video";
  const isYouTube = currentItem?.type === "youtube";
  const isImage = currentItem?.type === "image";

  useEffect(() => {
    setIsPlaying(false);
    setIsLoaded(false);
    setImageLoaded(false);
    setImageError(false);
    setIsMuted(false);

    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
    }
  }, [currentIndex]);

  useEffect(() => {
    if (isPlaying && videoRef.current) {
      videoRef.current.play().catch(() => {});
    } else if (!isPlaying && videoRef.current) {
      videoRef.current.pause();
    }
  }, [isPlaying]);

  useEffect(() => {
    if (isYouTube && iframeRef.current) {
      iframeRef.current.src = `https://www.youtube.com/embed/${getYouTubeId(currentItem.url)}?autoplay=${isPlaying ? 1 : 0}&rel=0&modestbranding=1&playsinline=1`;
    }
  }, [isPlaying, isYouTube, currentItem?.url]);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  const handleTogglePlay = useCallback(() => {
    if (isVideo || isYouTube) {
      setIsPlaying(!isPlaying);
    }
  }, [isPlaying, isVideo, isYouTube]);

  const handleToggleMute = useCallback(() => {
    setIsMuted(!isMuted);
    if (videoRef.current) {
      videoRef.current.muted = isMuted;
    }
  }, [isMuted]);

  const handleToggleFullscreen = useCallback(async () => {
    if (!containerRef.current) return;

    if (isFullscreen) {
      await document.exitFullscreen();
    } else {
      await containerRef.current.requestFullscreen();
    }
  }, [isFullscreen]);

  const handleVideoLoaded = useCallback(() => {
    setIsLoaded(true);
    if (isPlaying && videoRef.current) {
      videoRef.current.play().catch(() => {});
    }
  }, [isPlaying]);

  const handleVideoError = useCallback(() => {
    setImageError(true);
  }, []);

  const handleImageError = useCallback(() => {
    setImageError(true);
  }, []);

  const handleDownload = useCallback(() => {
    if (currentItem?.url) {
      const a = document.createElement("a");
      a.href = currentItem.url;
      a.download = currentItem.title || "media";
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  }, [currentItem]);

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
      void navigator.clipboard.writeText(currentItem.url);
    }
  }, [currentItem]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.target === containerRef.current || e.target === document.body) {
        switch (e.key) {
          case "ArrowLeft":
            e.preventDefault();
            onPrev();
            break;
          case "ArrowRight":
            e.preventDefault();
            onNext();
            break;
          case " ":
          case "Enter":
            e.preventDefault();
            handleTogglePlay();
            break;
          case "f":
            e.preventDefault();
            handleToggleFullscreen();
            break;
          case "m":
            e.preventDefault();
            handleToggleMute();
            break;
          case "Escape":
          case "x":
            e.preventDefault();
            onClose();
            break;
          case "g":
            e.preventDefault();
            onToggleViewMode();
            break;
        }
      }
    },
    [onPrev, onNext, onClose, onToggleViewMode, isPlaying, isVideo, isYouTube]
  );

  const getMediaContent = () => {
    if (!currentItem) {
      return (
        <div className="detail-view-empty">
          <p>Nenhuma mídia selecionada</p>
        </div>
      );
    }

    const commonImgProps = {
      src: isYouTube
        ? `https://img.youtube.com/vi/${getYouTubeId(currentItem.url)}/maxresdefault.jpg`
        : getBestImageUrl(currentItem) || currentItem.thumbnail || "/placeholder-image.svg",
      alt: currentItem.title || "Mídia do exercício",
      className: "detail-view-image",
      loading: "eager" as const,
      onLoad: () => setImageLoaded(true),
      onError: handleImageError,
    };

    if (isVideo) {
      return (
        <div className="detail-view-video-wrapper" ref={containerRef}>
          {!isLoaded && (
            <div className="detail-view-video-poster" style={{ display: isLoaded ? "none" : "block" }}>
              <img {...commonImgProps} style={{ width: "100%", height: "100%", objectFit: "contain" }} />
            </div>
          )}
          <video
            ref={videoRef}
            src={currentItem.url}
            onLoadedData={handleVideoLoaded}
            onError={handleVideoError}
            muted={isMuted}
            preload="metadata"
            playsInline
            aria-label={currentItem.title}
            style={{ display: isLoaded ? "block" : "none", maxWidth: "100%", maxHeight: "100%" }}
          >
            {showCaptions && currentItem.captionsUrl && (
              <track
                kind="captions"
                srcLang={captionLanguage}
                label="Legendas"
                src={currentItem.captionsUrl}
                default
              />
            )}
          </video>
        </div>
      );
    }

    if (isYouTube) {
      const videoId = getYouTubeId(currentItem.url);
      if (!videoId) {
        setImageError(true);
      }

      return (
        <div className="detail-view-video-wrapper" ref={containerRef}>
          <iframe
            ref={iframeRef}
            title={currentItem.title || "YouTube video"}
            src={`https://www.youtube.com/embed/${videoId}?rel=0&modestbranding=1&playsinline=1`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
            allowFullScreen
            onLoad={() => setIsLoaded(true)}
            className="detail-view-iframe"
          />
        </div>
      );
    }

    if (imageError) {
      return (
        <div className="detail-view-error">
          <p>Erro ao carregar a imagem</p>
        </div>
      );
    }

    return (
      <div className="detail-view-image-wrapper" ref={containerRef}>
        <img
          {...commonImgProps}
          style={{
            opacity: imageLoaded ? 1 : 0,
            maxWidth: "100%",
            maxHeight: "100%",
            transition: "opacity 0.3s ease",
          }}
        />
        {!imageLoaded && !imageError && (
          <div className="detail-view-image-skeleton">
            <div className="animate-pulse bg-gray-300 rounded-lg w-full h-full" />
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className="detail-view-container"
      data-testid="media-viewer"
      onKeyDown={handleKeyDown}
      tabIndex={-1}
      aria-label="Visualizador de mídia"
    >
      <div className="detail-view-media">
        {getMediaContent()}
      </div>

      <div className="detail-view-overlay-bottom">
        <div className="detail-view-info">
          <h3 className="detail-view-title">{currentItem?.title || "Mídia sem título"}</h3>
          {currentItem?.description && (
            <p className="detail-view-description">{currentItem.description}</p>
          )}
        </div>

        <div className="detail-view-actions">
          {(isVideo || isYouTube) && (
            <>
              <button
                type="button"
                className="detail-view-action-btn"
                onClick={handleTogglePlay}
                aria-label={isPlaying ? "Pausar" : "Reproduzir"}
                title={isPlaying ? "Pausar (Space)" : "Reproduzir (Space)"}
              >
                {isPlaying ? <Pause size={24} /> : <Play size={24} />}
              </button>
              <button
                type="button"
                className="detail-view-action-btn"
                onClick={handleToggleMute}
                aria-label={isMuted ? "Ativar som" : "Mutar"}
                title={isMuted ? "Ativar som (M)" : "Mutar (M)"}
              >
                {isMuted ? <VolumeX size={20} /> : <Volume2 size={20} />}
              </button>
            </>
          )}

          {!isImage && showCaptions && currentItem?.captionsUrl && (
            <button
              type="button"
              className="detail-view-action-btn"
              aria-label="Legendas ativadas"
              title="Legendas ativadas"
            >
              <span className="text-xs">CC</span>
            </button>
          )}

          <button
            type="button"
            className="detail-view-action-btn"
            onClick={handleDownload}
            aria-label="Baixar"
            title="Baixar (D)"
            disabled={!currentItem?.url}
          >
            <Download size={20} />
          </button>

          <button
            type="button"
            className="detail-view-action-btn"
            onClick={handleShare}
            aria-label="Compartilhar"
            title="Compartilhar (S)"
          >
            <Share2 size={20} />
          </button>

          <button
            type="button"
            className="detail-view-action-btn"
            onClick={() => onToggleViewMode()}
            aria-label="Alternar visualização"
            title={`Modo atual: ${viewMode === "detail" ? "Detalhe" : viewMode === "grid" ? "Grade" : "Carrossel"}. Clique para alternar`}
          >
            <Maximize2 size={20} />
          </button>

          <button
            type="button"
            className="detail-view-action-btn detail-view-action-btn-close"
            onClick={onClose}
            aria-label="Fechar"
            title="Fechar (Esc)"
          >
            <X size={20} />
          </button>
        </div>
      </div>

      {items.length > 1 && (
        <>
          <button
            type="button"
            className="detail-view-nav-btn detail-view-nav-btn-prev"
            onClick={onPrev}
            aria-label="Anterior"
            title="Anterior (←)"
          >
            <ChevronLeft size={28} />
          </button>

          <button
            type="button"
            className="detail-view-nav-btn detail-view-nav-btn-next"
            onClick={onNext}
            aria-label="Próximo"
            title="Próximo (→)"
          >
            <ChevronRight size={28} />
          </button>
        </>
      )}

      {items.length > 1 && (
        <div
          className="detail-view-indicators"
          role="tablist"
          aria-label="Navegação por mídia"
        >
          {items.map((_, index) => (
            <button
              key={`indicator-${index}`}
              type="button"
              className={cn(
                "detail-view-indicator",
                index === currentIndex ? "active" : "",
              )}
              onClick={() => onIndexChange(index)}
              aria-label={`Ir para mídia ${index + 1} de ${items.length}`}
              aria-selected={index === currentIndex}
              role="tab"
            />
          ))}
        </div>
      )}
    </div>
  );
}
