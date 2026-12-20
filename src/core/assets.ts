import type { Assets } from '../contracts';
import { PRELOAD_ART } from '../art-manifest';

/** Preloads every manifest key that has a file (PRELOAD_ART); a file that fails still stays undefined. */
export class AssetLoader implements Assets {
  private readonly images = new Map<string, HTMLImageElement>();
  private readonly missing = new Set<string>();
  private quietTime = -1;
  private settled = 0;
  private loadedCount = 0;
  readonly total: number;

  constructor(base: string = import.meta.env.BASE_URL, pack: Readonly<Record<string, string>> = {}) {
    const keys = PRELOAD_ART;
    this.total = keys.length;
    for (const key of keys) {
      const img = new Image();
      img.decoding = 'async';
      const url = `${base}art/${key}.svg`;
      const svg = pack[key];
      let packed = !!svg;
      const retryOrFinish = () => {
        if (packed) {
          // A browser that rejects the embedded SVG gets one try at the standalone file.
          packed = false;
          img.src = url;
        } else {
          this.settled++;
        }
      };
      img.onerror = retryOrFinish;
      img.onload = () => {
        if (!(img.naturalWidth > 0 || img.width > 0)) return retryOrFinish();
        this.images.set(key, img);
        if (this.missing.delete(key)) this.quietTime = 0;
        this.loadedCount++;
        this.settled++;
      };
      img.src = svg ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) : url;
    }
  }

  get(key: string): HTMLImageElement | undefined {
    const img = this.images.get(key);
    if (!img && !this.done) this.missing.add(key);
    return img;
  }

  /** Forget fallbacks from a view that is leaving the screen. */
  beginView(): void {
    this.missing.clear();
    this.quietTime = -1;
  }

  /** Coalesce late decodes. A different image may stay stuck forever. */
  needsRefresh(dt: number): boolean {
    if (this.quietTime < 0) return false;
    this.quietTime += dt;
    return this.done || this.quietTime >= 0.25;
  }

  /** 0..1 of files finished (loaded or failed). */
  get progress(): number {
    return this.total === 0 ? 1 : this.settled / this.total;
  }

  get done(): boolean {
    return this.settled >= this.total;
  }

  get loaded(): number {
    return this.loadedCount;
  }
}
