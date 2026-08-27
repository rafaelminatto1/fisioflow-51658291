import type { PhotoSwipeOptions } from "photoswipe";
import type { MediaItem, ViewMode } from "../types/mediaGallery";

let PhotoSwipeModule: typeof import("photoswipe") | null = null;
let PhotoSwipeLightboxModule: typeof import("photoswipe/lightbox") | null = null;

let pswpInstance: InstanceType<import("photoswipe").default> | null = null;
let lightboxInstance: InstanceType<import("photoswipe/lightbox").default> | null = null;

type SlideConstructor = new (...args: unknown[]) => import("photoswipe/slide/slide").default;

const slideRegistry = new Map<string, SlideConstructor>();

export function registerSlide(type: string, SlideClass: SlideConstructor): void {
  slideRegistry.set(type, SlideClass);
}

async function loadPhotoSwipe(): Promise<void> {
  if (PhotoSwipeModule && PhotoSwipeLightboxModule) return;

  [PhotoSwipeModule, PhotoSwipeLightboxModule] = await Promise.all([
    import("photoswipe"),
    import("photoswipe/lightbox"),
  ]);

  registerCustomSlides();
}

function registerCustomSlides(): void {
  if (!PhotoSwipeModule) return;

  slideRegistry.forEach((SlideClass, type) => {
    PhotoSwipeModule!.default.Slide.register(SlideClass, type);
  });
}

interface ViewerOptions {
  mediaItems: MediaItem[];
  initialIndex: number;
  onClose: () => void;
  onChange: (index: number) => void;
  onZoomChange: (zoomLevel: number) => void;
  viewMode: ViewMode;
}

export async function createPhotoSwipeViewer(
  container: HTMLElement,
  options: ViewerOptions
): Promise<{
  destroy: () => void;
  goTo: (index: number) => void;
  next: () => void;
  prev: () => void;
  zoomTo: (level: number, point?: { x: number; y: number }) => void;
  close: () => void;
}> {
  await loadPhotoSwipe();

  const { default: PhotoSwipeLightbox } = PhotoSwipeLightboxModule!;
  const { default: PhotoSwipe } = PhotoSwipeModule!;

  const pswpOptions: PhotoSwipeOptions = {
    dataSource: options.mediaItems.map((item) => ({
      ...item,
      width: item.width ?? 1920,
      height: item.height ?? 1080,
      type: item.type,
    })),
    index: options.initialIndex,
    bgOpacity: 0.95,
    wheelToZoom: true,
    pinchToClose: true,
    closeOnVerticalDrag: options.viewMode === "carousel",
    hideAnimationDuration: 200,
    showAnimationDuration: 300,
    loop: false,
    trapFocus: true,
    returnFocus: true,
    imageClickAction: "zoom",
    doubleTapAction: "zoom",
    maxWidthToAnimate: 4000,
    maxHeightToAnimate: 4000,
    errorMsg: "Não foi possível carregar esta mídia",
    preload: [1, 2],
  };

  const lightbox = new PhotoSwipeLightbox({
    ...pswpOptions,
    module: PhotoSwipeModule!.default,
  });

  lightbox.on("uiRegister", (ui) => {
    ui.registerElement({
      name: "custom-caption",
      order: 9,
      isButton: false,
      html: '<div class="pswp__custom-caption" aria-live="polite"></div>',
    });

    ui.registerElement({
      name: "download",
      order: 10,
      isButton: true,
      title: "Baixar",
      html: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
      onClick: (_event: unknown, _element: unknown, instance: InstanceType<import("photoswipe").default>) => {
        const slide = instance.currSlide;
        if (slide?.data?.url) {
          const a = document.createElement("a");
          a.href = slide.data.url;
          a.download = slide.data.caption || "media";
          a.target = "_blank";
          a.rel = "noopener noreferrer";
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
        }
      },
    });

    ui.registerElement({
      name: "share",
      order: 11,
      isButton: true,
      title: "Compartilhar",
      html: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>',
      onClick: async (_event: unknown, _element: unknown, instance: InstanceType<import("photoswipe").default>) => {
        const slide = instance.currSlide;
        const data = slide?.data;
        if (data && navigator.share) {
          try {
            await navigator.share({
              title: data.exerciseName || "Exercício FisioFlow",
              text: data.caption,
              url: window.location.href,
            });
          } catch {
            // User cancelled
          }
        } else {
          navigator.clipboard.writeText(window.location.href);
        }
      },
    });

    ui.registerElement({
      name: "favorite",
      order: 12,
      isButton: true,
      title: "Favoritar",
      html: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>',
      onClick: (_event: unknown, _element: unknown, instance: InstanceType<import("photoswipe").default>) => {
        const slide = instance.currSlide;
        if (slide?.data?.id) {
          window.dispatchEvent(
            new CustomEvent("exercise-media-favorite", {
              detail: { mediaId: slide.data.id, exerciseName: slide.data.exerciseName },
            })
          );
        }
      },
    });

    ui.registerElement({
      name: "open-in-modal",
      order: 13,
      isButton: true,
      title: "Abrir no visualizador completo",
      html: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>',
      onClick: (_event: unknown, _element: unknown, instance: InstanceType<import("photoswipe").default>) => {
        const slide = instance.currSlide;
        if (slide?.data?.id) {
          window.dispatchEvent(
            new CustomEvent("exercise-media-open-in-modal", {
              detail: { mediaId: slide.data.id, exerciseName: slide.data.exerciseName },
            })
          );
        }
      },
    });
  });

  lightbox.on("change", () => {
    const index = lightbox.pswp?.getCurrentIndex() ?? 0;
    options.onChange(index);
    updateCaption(lightbox.pswp!);
  });

  lightbox.on("zoomPanUpdate", () => {
    const zoomLevel = lightbox.pswp?.currSlide?.currZoomLevel ?? 1;
    options.onZoomChange(zoomLevel);
  });

  lightbox.on("close", () => {
    options.onClose();
  });

  lightbox.init();

  lightboxInstance = lightbox;
  pswpInstance = lightbox.pswp!;

  updateCaption(pswpInstance);

  return {
    destroy: () => {
      lightbox.destroy();
      lightboxInstance = null;
      pswpInstance = null;
    },
    goTo: (index: number) => {
      lightbox.pswp?.goTo(index);
    },
    next: () => {
      lightbox.pswp?.next();
    },
    prev: () => {
      lightbox.pswp?.prev();
    },
    zoomTo: (level: number, point?: { x: number; y: number }) => {
      lightbox.pswp?.zoomTo(level, point);
    },
    close: () => {
      lightbox.pswp?.close();
    },
  };
}

function updateCaption(pswp: InstanceType<import("photoswipe").default>): void {
  const slide = pswp.currSlide;
  if (!slide?.data) return;

  const captionEl = pswp.element?.querySelector(".pswp__custom-caption");
  if (!captionEl) return;

  const { exerciseName, exerciseCategory, caption } = slide.data;
  const parts: string[] = [];
  if (exerciseName) parts.push(exerciseName);
  if (exerciseCategory) parts.push(exerciseCategory);
  if (caption) parts.push(caption);

  captionEl.textContent = parts.join(" · ") || " ";
}

export function getCurrentIndex(): number {
  return pswpInstance?.getCurrentIndex() ?? 0;
}

export function getCurrentZoomLevel(): number {
  return pswpInstance?.currSlide?.currZoomLevel ?? 1;
}

export function isViewerOpen(): boolean {
  return pswpInstance !== null && !pswpInstance.isClosed;
}

export async function openPhotoSwipeGallery(
  mediaItems: MediaItem[],
  initialIndex: number,
  onClose: () => void,
  onChange: (index: number) => void,
  onZoomChange: (zoomLevel: number) => void,
  viewMode: ViewMode
): Promise<{
  destroy: () => void;
  goTo: (index: number) => void;
  next: () => void;
  prev: () => void;
  zoomTo: (level: number, point?: { x: number; y: number }) => void;
  close: () => void;
}> {
  const container = document.createElement("div");
  container.id = "pswp-root";
  container.style.display = "none";
  document.body.appendChild(container);

  return createPhotoSwipeViewer(container, {
    mediaItems,
    initialIndex,
    onClose: () => {
      onClose();
      document.body.removeChild(container);
    },
    onChange,
    onZoomChange,
    viewMode,
  });
}