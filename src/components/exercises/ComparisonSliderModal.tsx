"use client";

import { type MediaItem } from "../../lib/types/mediaGallery";
import { ComparisonSlider } from "./ComparisonSlider";
import { cn } from "@/lib/utils";
import { X } from "lucide-react";

export interface ComparisonSliderModalProps {
  isOpen: boolean;
  onClose: () => void;
  before: MediaItem;
  after: MediaItem;
  beforeLabel?: string;
  afterLabel?: string;
  height?: number;
}

export function ComparisonSliderModal({
  isOpen,
  onClose,
  before,
  after,
  beforeLabel = "Antes",
  afterLabel = "Depois",
  height = 500,
}: ComparisonSliderModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className={cn(
        "fixed inset-0 z-50 flex items-center justify-center",
        "bg-black/80 backdrop-blur-sm",
      )}
      role="dialog"
      aria-modal="true"
      aria-label="Comparação de mídia antes e depois"
    >
      <div
        className={cn(
          "relative bg-gray-900 rounded-lg",
          "w-full max-w-4xl mx-4",
        )}
      >
        <div className="p-4">
          <ComparisonSlider
            before={before}
            after={after}
            beforeLabel={beforeLabel}
            afterLabel={afterLabel}
            height={height}
          />
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar comparação"
          className={cn(
            "absolute top-3 right-3",
            "p-1.5 rounded-lg transition-colors",
            "hover:bg-gray-700 text-gray-300 hover:text-white",
          )}
        >
          <X size={20} />
        </button>
      </div>
    </div>
  );
}
