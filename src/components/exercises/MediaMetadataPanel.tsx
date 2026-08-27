"use client";

import { type MediaItem } from "../../lib/types/mediaGallery";
import { cn } from "@/lib/utils";
import { Calendar, Clock, FileText, Tag, Download, Share2 } from "lucide-react";

export interface MediaMetadataPanelProps {
  item: MediaItem | null;
  mediaCount: number;
  currentIndex: number;
  onDownload: () => void;
  onShare: () => void;
  compact?: boolean;
}

export function MediaMetadataPanel({
  item,
  mediaCount,
  currentIndex,
  onDownload,
  onShare,
  compact = false,
}: MediaMetadataPanelProps) {
  if (!item) return null;

  const formatDate = (dateString?: string) => {
    if (!dateString) return "Data desconhecida";
    const date = new Date(dateString);
    return date.toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  };

  const getFileTypeLabel = () => {
    switch (item.type) {
      case "image":
        return "Imagem";
      case "video":
        return "Vídeo";
      case "youtube":
        return "YouTube";
      default:
        return "Mídia";
    }
  };

  const getMediaTypeIcon = () => {
    switch (item.type) {
      case "image":
        return "🖼️";
      case "video":
        return "🎥";
      case "youtube":
        return "📺";
      default:
        return "📎";
    }
  };

  return (
    <div
      className={cn(
        "metadata-panel",
        "bg-white/95 dark:bg-gray-900/95",
        "border-t",
        compact ? "py-2 px-3" : "py-3 px-4",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-lg" aria-hidden="true">
              {getMediaTypeIcon()}
            </span>
            <h3
              className={cn(
                "font-semibold text-gray-900 dark:text-gray-100 truncate",
                compact ? "text-sm" : "text-base",
              )}
              title={item.title}
            >
              {item.title || "Sem título"}
            </h3>
            <span
              className={cn(
                "text-xs px-2 py-0.5 rounded-full",
                "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400",
              )}
            >
              {getFileTypeLabel()}
            </span>
          </div>

          {!compact && item.description && (
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1 line-clamp-2">
              {item.description}
            </p>
          )}

          <div className="flex items-center gap-4 mt-2 text-xs text-gray-500 dark:text-gray-500">
            <span className="flex items-center gap-1">
              <Calendar size={12} />
              <span>{item.date ? formatDate(item.date) : "Data desconhecida"}</span>
            </span>

            {item.duration && (
              <span className="flex items-center gap-1">
                <Clock size={12} />
                <span>{item.duration}</span>
              </span>
            )}

            {item.tags && item.tags.length > 0 && (
              <span className="flex items-center gap-1">
                <Tag size={12} />
                <span>{item.tags.join(", ")}</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 mt-1 text-xs text-gray-500">
            <FileText size={12} />
            <span>
              Mídia {currentIndex + 1} de {mediaCount}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onDownload}
            className={cn(
              "p-1.5 rounded-lg transition-colors",
              "hover:bg-gray-100 dark:hover:bg-gray-800",
              "text-gray-600 dark:text-gray-300",
            )}
            aria-label="Baixar mídia"
            title="Baixar (D)"
          >
            <Download size={compact ? 14 : 16} />
          </button>
          <button
            type="button"
            onClick={onShare}
            className={cn(
              "p-1.5 rounded-lg transition-colors",
              "hover:bg-gray-100 dark:hover:bg-gray-800",
              "text-gray-600 dark:text-gray-300",
            )}
            aria-label="Compartilhar mídia"
            title="Compartilhar (S)"
          >
            <Share2 size={compact ? 14 : 16} />
          </button>
        </div>
      </div>
    </div>
  );
}
