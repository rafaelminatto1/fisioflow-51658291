import Slide from "photoswipe/slide/slide";

export class YouTubeSlide extends Slide {
  iframeElement: HTMLIFrameElement | null = null;
  thumbnailElement: HTMLImageElement | null = null;
  private isLoaded = false;

  load(): Promise<void> {
    return new Promise((resolve) => {
      const { data, pswp } = this;

      if (!data.url) {
        resolve();
        return;
      }

      const videoId = this.extractVideoId(data.url);
      if (!videoId) {
        resolve();
        return;
      }

      const container = document.createElement("div");
      container.className = "pswp__youtube-container";
      container.style.cssText = `
        width: 100%;
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        background: #000;
        position: relative;
      `;

      this.thumbnailElement = document.createElement("img");
      this.thumbnailElement.src = `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`;
      this.thumbnailElement.alt = data.caption || "YouTube video thumbnail";
      this.thumbnailElement.style.cssText = `
        max-width: 100%;
        max-height: 100%;
        object-fit: contain;
        cursor: pointer;
        transition: opacity 0.3s ease;
      `;

      const playButton = document.createElement("button");
      playButton.innerHTML = `
        <svg width="80" height="80" viewBox="0 0 24 24" fill="currentColor" style="filter: drop-shadow(0 4px 8px rgba(0,0,0,0.3));">
          <path d="M8 5v14l11-7z"/>
        </svg>
      `;
      playButton.style.cssText = `
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        background: transparent;
        border: none;
        cursor: pointer;
        padding: 0;
        color: white;
        z-index: 10;
        transition: transform 0.2s ease;
      `;
      playButton.addEventListener("mouseenter", () => {
        playButton.style.transform = "translate(-50%, -50%) scale(1.1)";
      });
      playButton.addEventListener("mouseleave", () => {
        playButton.style.transform = "translate(-50%, -50%) scale(1)";
      });

      const fallbackLink = document.createElement("a");
      fallbackLink.href = `https://www.youtube.com/watch?v=${videoId}`;
      fallbackLink.target = "_blank";
      fallbackLink.rel = "noopener noreferrer";
      fallbackLink.textContent = "Abrir no YouTube";
      fallbackLink.style.cssText = `
        position: absolute;
        bottom: 16px;
        left: 50%;
        transform: translateX(-50%);
        color: #60A5FA;
        text-decoration: underline;
        font-size: 14px;
        display: none;
        z-index: 10;
      `;

      const loadIframe = () => {
        if (this.isLoaded) return;
        this.isLoaded = true;

        if (this.thumbnailElement) {
          this.thumbnailElement.style.opacity = "0";
        }
        playButton.style.display = "none";

        this.iframeElement = document.createElement("iframe");
        this.iframeElement.src = `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0&modestbranding=1&playsinline=1`;
        this.iframeElement.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
        this.iframeElement.allowFullscreen = true;
        this.iframeElement.style.cssText = `
          width: 100%;
          height: 100%;
          border: none;
          background: #000;
        `;
        this.iframeElement.title = data.caption || "YouTube video";

        this.iframeElement.addEventListener("load", () => {
          fallbackLink.style.display = "block";
        });

        this.iframeElement.addEventListener("error", () => {
          fallbackLink.style.display = "block";
          if (this.iframeElement) {
            this.iframeElement.style.display = "none";
          }
        });

        container.appendChild(this.iframeElement);
      };

      playButton.addEventListener("click", loadIframe);
      this.thumbnailElement.addEventListener("click", loadIframe);
      this.thumbnailElement.addEventListener("error", () => {
        if (this.thumbnailElement) {
          this.thumbnailElement.src = `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
        }
      });

      container.appendChild(this.thumbnailElement);
      container.appendChild(playButton);
      container.appendChild(fallbackLink);
      this.container = container;
      resolve();
    });
  }

  private extractVideoId(url: string): string | null {
    const patterns = [
      /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/v\/|youtube\.com\/shorts\/)([^&\n?#]+)/,
      /^([a-zA-Z0-9_-]{11})$/,
    ];

    for (const pattern of patterns) {
      const match = url.match(pattern);
      if (match) return match[1];
    }
    return null;
  }

  destroy(): void {
    if (this.iframeElement) {
      this.iframeElement.src = "";
      this.iframeElement = null;
    }
    this.thumbnailElement = null;
    this.isLoaded = false;
    super.destroy();
  }

  append(): void {
    super.append();
  }
}