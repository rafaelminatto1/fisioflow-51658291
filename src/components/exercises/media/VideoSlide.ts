import Slide from "photoswipe/slide/slide";

export class VideoSlide extends Slide {
  videoElement: HTMLVideoElement | null = null;

  load(): Promise<void> {
    return new Promise((resolve) => {
      const { data, pswp } = this;

      if (!data.url) {
        resolve();
        return;
      }

      const container = document.createElement("div");
      container.className = "pswp__video-container";
      container.style.cssText = `
        width: 100%;
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        background: #000;
      `;

      this.videoElement = document.createElement("video");
      this.videoElement.src = data.url;
      this.videoElement.controls = true;
      this.videoElement.playsInline = true;
      this.videoElement.setAttribute("webkit-playsinline", "true");
      this.videoElement.style.cssText = `
        max-width: 100%;
        max-height: 100%;
        cursor: pointer;
      `;
      this.videoElement.muted = true;

      if (data.caption) {
        const track = document.createElement("track");
        track.kind = "captions";
        track.label = "Legendas";
        track.srclang = "pt";
        track.default = true;
        this.videoElement.appendChild(track);
      }

      this.videoElement.addEventListener("loadeddata", () => {
        resolve();
      });

      this.videoElement.addEventListener("error", () => {
        container.innerHTML = `
          <div style="
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            height: 100%;
            color: #fff;
            padding: 24px;
            text-align: center;
          ">
            <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="margin-bottom: 16px;">
              <polygon points="23 7 16 12 23 17 23 7"></polygon>
              <rect x="1" y="5" width="15" height="14" rx="2" ry="2"></rect>
            </svg>
            <p style="font-size: 16px; margin-bottom: 8px;">Não foi possível carregar o vídeo</p>
            <a href="${data.url}" target="_blank" rel="noopener noreferrer" style="color: #60A5FA; text-decoration: underline;">
              Abrir vídeo original
            </a>
          </div>
        `;
        resolve();
      });

      let tapTimeout: ReturnType<typeof setTimeout> | null = null;
      const seekAmount = 10;

      const handleTap = (e: MouseEvent | TouchEvent) => {
        const now = Date.now();
        const isDoubleTap = now - (this.videoElement?.dataset.lastTap ?? "0").length > 0 
          ? now - parseInt(this.videoElement?.dataset.lastTap ?? "0") < 300 
          : false;
        this.videoElement!.dataset.lastTap = String(now);

        if (!this.videoElement) return;

        const rect = this.videoElement.getBoundingClientRect();
        const clientX = "touches" in e ? e.touches[0].clientX : e.clientX;
        const relativeX = clientX - rect.left;
        const third = rect.width / 3;

        if (isDoubleTap) {
          this.videoElement.playbackRate = this.videoElement.playbackRate === 1 ? 2 : 4;
          if (tapTimeout) clearTimeout(tapTimeout);
          tapTimeout = window.setTimeout(() => {
            if (this.videoElement) this.videoElement.playbackRate = 1;
          }, 2000);
          return;
        }

        if (relativeX < third) {
          this.videoElement.currentTime = Math.max(0, this.videoElement.currentTime - seekAmount);
        } else if (relativeX > rect.width - third) {
          this.videoElement.currentTime = Math.min(
            this.videoElement.duration,
            this.videoElement.currentTime + seekAmount
          );
        } else {
          if (this.videoElement.paused) {
            this.videoElement.play();
          } else {
            this.videoElement.pause();
          }
        }
      };

      this.videoElement.addEventListener("click", handleTap);
      this.videoElement.addEventListener("touchstart", handleTap, { passive: true });

      container.appendChild(this.videoElement);
      this.container = container;
    });
  }

  destroy(): void {
    if (this.videoElement) {
      this.videoElement.pause();
      this.videoElement.src = "";
      this.videoElement.load();
      this.videoElement = null;
    }
    super.destroy();
  }

  append(): void {
    super.append();
    if (this.videoElement && this.videoElement.muted) {
      this.videoElement.play().catch(() => {
        // Autoplay blocked, user will need to click play
      });
    }
  }
}