"use client";

import React, { useState, useRef, useEffect } from "react";
import { ExternalLink, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OptimizedImage } from "@/components/ui/OptimizedImage";
import { cn } from "@/lib/utils";

interface YouTubeIframeProps {
  videoId: string;
  title?: string;
  thumbnailUrl?: string;
  className?: string;
  allowFullScreen?: boolean;
  startSeconds?: number;
}

export function YouTubeIframe({
  videoId,
  title = "YouTube video",
  thumbnailUrl,
  className = "w-full h-full border-none",
  allowFullScreen = true,
  startSeconds = 0,
}: YouTubeIframeProps) {
  const [showFallback, setShowFallback] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;

    const handleLoad = () => {
      setHasLoaded(true);
    };

    const handleError = () => {
      setShowFallback(true);
    };

    iframe.addEventListener("load", handleLoad);
    iframe.addEventListener("error", handleError);

    return () => {
      iframe.removeEventListener("load", handleLoad);
      iframe.removeEventListener("error", handleError);
    };
  }, []);

  const embedUrl = `https://www.youtube.com/embed/${videoId}?autoplay=0&rel=0&modestbranding=1&playsinline=1${startSeconds > 0 ? `&start=${startSeconds}` : ""}`;

  if (showFallback) {
    return (
      <div className={cn("flex flex-col items-center justify-center h-full p-4 bg-slate-50 dark:bg-slate-900", className)}>
        {thumbnailUrl && (
          <OptimizedImage
            src={thumbnailUrl}
            alt={title}
            className="max-w-full max-h-[60vh] object-contain mb-4 rounded-lg"
          />
        )}
        <p className="text-slate-600 dark:text-slate-400 mb-4 text-center">
          Vídeo não disponível para reprodução incorporada
        </p>
        <a
          href={`https://www.youtube.com/watch?v=${videoId}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 transition-colors"
        >
          <ExternalLink className="h-4 w-4" />
          Assistir no YouTube
        </a>
      </div>
    );
  }

  return (
    <iframe
      ref={iframeRef}
      src={embedUrl}
      className={cn(className, !hasLoaded && "invisible")}
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
      allowFullScreen={allowFullScreen}
      title={title}
      onLoad={() => setHasLoaded(true)}
    />
  );
}

export function getYouTubeId(url: string): string | null {
  const match = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
  );
  return match ? match[1] : null;
}

export function isYouTubeUrl(url: string): boolean {
  return /(?:youtube\.com|youtu\.be)/.test(url);
}