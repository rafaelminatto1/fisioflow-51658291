"use client";

import { type MediaItem } from "../../lib/types/mediaGallery";
import { cn } from "@/lib/utils";
import { Download, Share2, Trash2, Star, Copy, CheckCircle2, AlertCircle } from "lucide-react";

export interface MediaActionsProps {
  item: MediaItem | null;
  isSelected: boolean;
  onSelect: () => void;
  onDownload: () => void;
  onShare: () => void;
  onDelete?: () => void;
  isDeleting?: boolean;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  canEdit?: boolean;
  showCopyUrl?: boolean;
  onCopyUrl?: () => void;
}

export function MediaActions({
  item,
  isSelected,
  onSelect,
  onDownload,
  onShare,
  onDelete,
  isDeleting = false,
  isFavorite,
  onToggleFavorite,
  canEdit = true,
  showCopyUrl = false,
  onCopyUrl,
}: MediaActionsProps) {
  const handleSelect = (e: React.MouseEvent) => {
    e.stopPropagation();
    onSelect();
  };

  const handleDownload = (e: React.MouseEvent) => {
    e.stopPropagation();
    onDownload();
  };

  const handleShare = (e: React.MouseEvent) => {
    e.stopPropagation();
    onShare();
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm("Tem certeza que deseja excluir esta mídia?")) {
      onDelete?.();
    }
  };

  const handleToggleFavorite = (e: React.MouseEvent) => {
    e.stopPropagation();
    onToggleFavorite();
  };

  const handleCopyUrl = (e: React.MouseEvent) => {
    e.stopPropagation();
    onCopyUrl?.();
  };

  if (!item) return null;

  return (
    <div
      className={cn(
        "media-actions-bar",
        "flex items-center gap-1.5",
        "bg-white/95 dark:bg-gray-900/95",
        "border-t border-gray-200 dark:border-gray-700",
        "px-2 py-1.5",
      )}
    >
      <button
        type="button"
        onClick={handleSelect}
        aria-label={isSelected ? "Desmarcar mídia" : "Selecionar mídia"}
        className={cn(
          "p-1.5 rounded-lg transition-all duration-150",
          isSelected
            ? "bg-clinical-blue/10 text-clinical-blue"
            : "text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800",
        )}
        title="Selecionar"
      >
        <CheckCircle2
          size={18}
          fill={isSelected ? "currentColor" : "none"}
        />
      </button>

      <button
        type="button"
        onClick={handleToggleFavorite}
        aria-label={isFavorite ? "Desfavoritar" : "Favoritar"}
        className={cn(
          "p-1.5 rounded-lg transition-all duration-150",
          isFavorite
            ? "bg-yellow-50 text-yellow-600"
            : "text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800",
        )}
        title="Favoritar"
      >
        <Star size={18} fill={isFavorite ? "currentColor" : "none"} />
      </button>

      <div className="w-px h-4 bg-gray-300 dark:bg-gray-600 self-center" aria-hidden="true" />

      <button
        type="button"
        onClick={handleDownload}
        aria-label="Baixar mídia"
        className={cn(
          "p-1.5 rounded-lg transition-colors",
          "text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800",
        )}
        title="Baixar (D)"
      >
        <Download size={18} />
      </button>

      <button
        type="button"
        onClick={handleShare}
        aria-label="Compartilhar mídia"
        className={cn(
          "p-1.5 rounded-lg transition-colors",
          "text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800",
        )}
        title="Compartilhar (S)"
      >
        <Share2 size={18} />
      </button>

      {showCopyUrl && onCopyUrl && (
        <button
          type="button"
          onClick={handleCopyUrl}
          aria-label="Copiar URL da mídia"
          className={cn(
            "p-1.5 rounded-lg transition-colors",
            "text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800",
          )}
          title="Copiar URL"
        >
          <Copy size={18} />
        </button>
      )}

      {canEdit && onDelete && (
        <button
          type="button"
          onClick={handleDelete}
          aria-label="Excluir mídia"
          disabled={isDeleting}
          className={cn(
            "p-1.5 rounded-lg transition-colors",
            "text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20",
            isDeleting && "opacity-50 cursor-wait",
          )}
          title="Excluir"
        >
          {isDeleting ? (
            <AlertCircle size={18} />
          ) : (
            <Trash2 size={18} />
          )}
        </button>
      )}
    </div>
  );
}
