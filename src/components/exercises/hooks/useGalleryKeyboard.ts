import { useEffect, useCallback, useRef } from "react";
import type { ViewMode } from "../../../lib/types/mediaGallery";

interface UseGalleryKeyboardOptions {
  viewMode: ViewMode;
  totalItems: number;
  columns?: number;
  isActive?: boolean;
  currentIndex?: number;
  onNavigate: (direction: "prev" | "next" | "first" | "last" | "left" | "right" | "up" | "down" | "home" | "end" | "pageUp" | "pageDown" | "enter") => void;
  onZoom: (action: "in" | "out" | "reset") => void;
  onFullscreen: () => void;
  onClose: () => void;
  onToggleSelection: () => void;
  onSelectAll: () => void;
  onShowHelp: () => void;
  isSelectionMode: boolean;
  reducedMotion?: boolean;
}

export function useGalleryKeyboard({
  viewMode,
  totalItems,
  columns = 4,
  onNavigate,
  onZoom,
  onFullscreen,
  onClose,
  onToggleSelection,
  onSelectAll,
  onShowHelp,
  isSelectionMode,
  reducedMotion = false,
}: UseGalleryKeyboardOptions) {
  const helpOverlayRef = useRef<HTMLDivElement | null>(null);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (reducedMotion && (event.key === "ArrowLeft" || event.key === "ArrowRight" || event.key === "ArrowUp" || event.key === "ArrowDown")) {
        return;
      }

      const { key, shiftKey, ctrlKey, metaKey, altKey } = event;

      if (viewMode === "grid") {
        switch (key) {
          case "ArrowLeft":
            event.preventDefault();
            onNavigate("left");
            break;
          case "ArrowRight":
            event.preventDefault();
            onNavigate("right");
            break;
          case "ArrowUp":
            event.preventDefault();
            onNavigate("up");
            break;
          case "ArrowDown":
            event.preventDefault();
            onNavigate("down");
            break;
          case "Home":
            event.preventDefault();
            onNavigate("home");
            break;
          case "End":
            event.preventDefault();
            onNavigate("end");
            break;
          case "PageUp":
            event.preventDefault();
            onNavigate("pageUp");
            break;
          case "PageDown":
            event.preventDefault();
            onNavigate("pageDown");
            break;
          case "Enter":
          case " ":
            event.preventDefault();
            onNavigate("enter");
            break;
        }
      }

      if (viewMode === "carousel") {
        switch (key) {
          case "ArrowLeft":
            event.preventDefault();
            onNavigate("prev");
            break;
          case "ArrowRight":
            event.preventDefault();
            onNavigate("next");
            break;
          case "Home":
            event.preventDefault();
            onNavigate("first");
            break;
          case "End":
            event.preventDefault();
            onNavigate("last");
            break;
          case "+":
          case "=":
            event.preventDefault();
            onZoom("in");
            break;
          case "-":
          case "_":
            event.preventDefault();
            onZoom("out");
            break;
          case "0":
            event.preventDefault();
            onZoom("reset");
            break;
          case "f":
          case "F":
            event.preventDefault();
            onFullscreen();
            break;
        }
      }

      switch (key) {
        case "Escape":
          event.preventDefault();
          if (isSelectionMode) {
            onToggleSelection();
          } else {
            onClose();
          }
          break;
        case "a":
        case "A":
          if (ctrlKey || metaKey) {
            event.preventDefault();
            onSelectAll();
          }
          break;
        case "?":
          event.preventDefault();
          onShowHelp();
          break;
      }
    },
    [
      viewMode,
      onNavigate,
      onZoom,
      onFullscreen,
      onClose,
      onToggleSelection,
      onSelectAll,
      onShowHelp,
      isSelectionMode,
      reducedMotion,
    ]
  );

  const showHelpOverlay = useCallback(() => {
    if (helpOverlayRef.current) return;

    const overlay = document.createElement("div");
    overlay.className = "gallery-keyboard-help-overlay";
    overlay.style.cssText = `
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.9);
      z-index: 10000;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      animation: fadeIn 200ms ease-out;
    `;

    const isGrid = viewMode === "grid";

    overlay.innerHTML = `
      <div style="
        max-width: 600px;
        width: 100%;
        background: #0F172A;
        border: 1px solid #1E293B;
        border-radius: 12px;
        padding: 32px;
        color: #F8FAFC;
      ">
        <h2 style="margin: 0 0 24px; font-size: 24px; font-weight: 600;">Atalhos de Teclado</h2>
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px;">
          <div>
            <h3 style="font-size: 14px; font-weight: 600; color: #64748B; margin-bottom: 12px; text-transform: uppercase; letter-spacing: 0.05em;">
              ${isGrid ? "Modo Grade (2D)" : "Modo Carrossel (1D)"}
            </h3>
            <ul style="margin: 0; padding-left: 20px; display: grid; gap: 8px;">
              ${isGrid ? `
                <li><kbd style="background: #1E293B; padding: 2px 8px; border-radius: 4px; font-family: monospace;">← → ↑ ↓</kbd> Navegar na grade</li>
                <li><kbd style="background: #1E293B; padding: 2px 8px; border-radius: 4px; font-family: monospace;">Home / End</kbd> Primeiro / Último item</li>
                <li><kbd style="background: #1E293B; padding: 2px 8px; border-radius: 4px; font-family: monospace;">PageUp / PageDown</kbd> Pular página</li>
                <li><kbd style="background: #1E293B; padding: 2px 8px; border-radius: 4px; font-family: monospace;">Enter / Espaço</kbd> Abrir no carrossel</li>
              ` : `
                <li><kbd style="background: #1E293B; padding: 2px 8px; border-radius: 4px; font-family: monospace;">← →</kbd> Anterior / Próximo</li>
                <li><kbd style="background: #1E293B; padding: 2px 8px; border-radius: 4px; font-family: monospace;">Home / End</kbd> Primeiro / Último slide</li>
                <li><kbd style="background: #1E293B; padding: 2px 8px; border-radius: 4px; font-family: monospace;">+ / -</kbd> Zoom in / out</li>
                <li><kbd style="background: #1E293B; padding: 2px 8px; border-radius: 4px; font-family: monospace;">0</kbd> Resetar zoom</li>
                <li><kbd style="background: #1E293B; padding: 2px 8px; border-radius: 4px; font-family: monospace;">F</kbd> Tela cheia</li>
                <li><kbd style="background: #1E293B; padding: 2px 8px; border-radius: 4px; font-family: monospace;">Espaço</kbd> Play / Pause (vídeo)</li>
                <li><kbd style="background: #1E293B; padding: 2px 8px; border-radius: 4px; font-family: monospace;">M</kbd> Mudo (vídeo)</li>
              `}
            </ul>
          </div>
          <div>
            <h3 style="font-size: 14px; font-weight: 600; color: #64748B; margin-bottom: 12px; text-transform: uppercase; letter-spacing: 0.05em;">
              Comum a todos os modos
            </h3>
            <ul style="margin: 0; padding-left: 20px; display: grid; gap: 8px;">
              <li><kbd style="background: #1E293B; padding: 2px 8px; border-radius: 4px; font-family: monospace;">Esc</kbd> Fechar / Sair seleção</li>
              <li><kbd style="background: #1E293B; padding: 2px 8px; border-radius: 4px; font-family: monospace;">Ctrl + A</kbd> Selecionar todos</li>
              <li><kbd style="background: #1E293B; padding: 2px 8px; border-radius: 4px; font-family: monospace;">?</kbd> Mostrar esta ajuda</li>
            </ul>
          </div>
        </div>
        <button style="
          margin-top: 24px;
          width: 100%;
          padding: 12px;
          background: #2563EB;
          color: white;
          border: none;
          border-radius: 8px;
          font-size: 15px;
          font-weight: 500;
          cursor: pointer;
        ">Fechar</button>
      </div>
    `;

    const closeBtn = overlay.querySelector("button");
    const close = () => {
      overlay.style.animation = "fadeOut 150ms ease-in";
      setTimeout(() => overlay.remove(), 150);
      helpOverlayRef.current = null;
    };

    closeBtn?.addEventListener("click", close);
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) close();
    });

    document.body.appendChild(overlay);
    helpOverlayRef.current = overlay;

    const style = document.createElement("style");
    style.textContent = `
      @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
      @keyframes fadeOut { from { opacity: 1; } to { opacity: 0; } }
      .gallery-keyboard-help-overlay kbd {
        font-family: inherit;
      }
    `;
    document.head.appendChild(style);
  }, [viewMode]);

  useEffect(() => {
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      if (helpOverlayRef.current) {
        helpOverlayRef.current.remove();
        helpOverlayRef.current = null;
      }
    };
  }, [handleKeyDown]);

  return { showHelpOverlay };
}