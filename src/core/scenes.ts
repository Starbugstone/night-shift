import { Container, Graphics, Sprite, Texture } from 'pixi.js';
import { VIEW_H, VIEW_W } from '../contracts';
import type { PointerState, Scene } from '../contracts';
import type { ViewUploader } from './gfx/prepare';
import type { AssetLoader } from './assets';
import { dropView } from './gfx/scene';

const FADE = 0.16;
const IRIS_OUT = 0.34;
const IRIS_IN = 0.46;
const FLASH_OUT = 0.14;
const FLASH_IN = 0.34;
const NIGHT = '#0b0820';
const MINT = '#7CFFCB';
const FLASH = '#d9fff0';
const SUNRISE = '#ffd9a0';
const SUNRISE_OUT = 0.5;
const SUNRISE_IN = 0.6;
/** Longest the cover stays closed waiting for a new view's GPU upload (game seconds). */
const MAX_HOLD = 0.6;
/** Far enough to clear every corner from any point on screen. */
const IRIS_MAX = Math.hypot(VIEW_W, VIEW_H);

/**
 * How one scene hands over to the next.
 * - `fade`: quick fade through night-blue (menus).
 * - `iris`: a mint-rimmed iris closes on (x, y), then opens from (toX, toY) — the saucer's view
 *   diving into the room.
 * - `flash`: a pale mint flash (the specimen leaving the room).
 * - `sunrise`: the view whites out to warm daylight (the sun coming up on a deep shift).
 * - `demolition`: night closes in under a stamped bulldozer seal (the 2199 demolition deadline).
 * With reduced motion everything is a plain fade.
 */
export interface Transition {
  style: 'fade' | 'iris' | 'flash' | 'sunrise' | 'demolition';
  x?: number;
  y?: number;
  toX?: number;
  toY?: number;
}

interface Pending {
  name: string;
  make: () => Scene;
}

const PLAIN: Transition = { style: 'fade' };

/** Holds the current scene and swaps scenes with a short transition. */
export class SceneManager {
  name = 'none';
  private current: Scene | null = null;
  /** Live scene, for debug hooks. */
  get active(): Scene | null {
    return this.current;
  }
  private pending: Pending | null = null;
  private phase: 'idle' | 'out' | 'in' = 'idle';
  private t = 0;
  private tr: Transition = PLAIN;

  /** Pixi transition cover, drawn above the scene layer (null in headless tests). */
  private readonly curtain: TransitionCover | null;
  /** False while a new view is still uploading behind the closed cover. */
  private ready = true;
  /** Game seconds spent holding the cover closed for the upload. */
  private holdT = 0;
  /** Ignores a late upload result from a scene that was already replaced. */
  private prepareToken = 0;
  private lateArt: AssetLoader | null = null;
  /** A card over the live scene, which waits frozen under it (the pause card and what it opens). */
  private overlay: Scene | null = null;

  /**
   * @param layer Pixi container the live scene's view is mounted in (absent in headless tests,
   *   where views are never built).
   * @param coverLayer Pixi container above it for the transition cover.
   * @param prepare Uploads a freshly built view to the GPU over the next few frames. Without it,
   *   the first frame that shows a new scene uploads every texture at once (a hitch of a few hundred
   *   ms on entering a room); with it, the reveal waits, cover closed, until the upload is done. A
   *   replaced scene's pending items are cancelled before it is disposed.
   */
  constructor(
    private readonly pointer: PointerState,
    private readonly reducedMotion: () => boolean = () => false,
    private readonly layer: Container | null = null,
    coverLayer: Container | null = null,
    private readonly prepare: ViewUploader | null = null,
  ) {
    this.curtain = coverLayer ? new TransitionCover(coverLayer) : null;
  }

  get transitioning(): boolean {
    return this.phase !== 'idle';
  }

  /** The card over the live scene, for debug hooks. */
  get over(): Scene | null {
    return this.overlay;
  }

  /** Freeze the live scene under `scene` (replacing the card already there), or uncover it with null. */
  cover(scene: Scene | null): void {
    const old = this.overlay;
    if (old && this.layer) this.layer.removeChild(old.view);
    old?.dispose?.();
    this.overlay = scene;
    if (scene && this.layer) this.layer.addChild(scene.view);
  }

  /** Build the live scene's view again (late art, a new language), keeping its pointer, simulation, clock and audio. */
  rebuildView(): void {
    if (!this.current || !this.layer) return;
    const view = this.current.view;
    this.prepare?.cancel(view);
    this.layer.removeChild(view);
    dropView(view);
    this.layer.addChildAt(this.current.view, 0);
  }

  /** Only a stalled preload can leave a view showing temporary art. */
  watchLateArt(assets: AssetLoader): void {
    this.lateArt = assets;
  }

  private get outDur(): number {
    const s = this.tr.style;
    return s === 'demolition' ? 0.85 : s === 'iris' ? IRIS_OUT : s === 'flash' ? FLASH_OUT : s === 'sunrise' ? SUNRISE_OUT : FADE;
  }

  private get inDur(): number {
    const s = this.tr.style;
    return s === 'iris' ? IRIS_IN : s === 'flash' ? FLASH_IN : s === 'sunrise' ? SUNRISE_IN : FADE;
  }

  /** Queue a scene; `make` runs at the transition midpoint. */
  go(name: string, make: () => Scene, instant = false, transition: Transition = PLAIN): void {
    this.tr = this.reducedMotion() ? PLAIN : transition;
    if (instant || !this.current) {
      this.swap({ name, make });
      this.phase = this.current ? 'in' : 'idle';
      this.t = 0;
      return;
    }
    this.pending = { name, make };
    if (this.phase !== 'out') {
      this.phase = 'out';
      this.t = 0;
    }
  }

  private swap(p: Pending): void {
    this.cover(null);
    const old = this.current;
    if (old && this.layer) {
      this.layer.removeChildren();
      // its upload may still be queued: destroyed items in the queue would crash the next upload
      this.prepare?.cancel(old.view);
    }
    old?.dispose?.();
    this.lateArt?.beginView();
    this.current = null;
    this.name = p.name;
    const next = p.make();
    this.current = next;
    if (!this.layer) return;
    this.layer.addChild(next.view);
    if (!this.prepare) return;
    // build the display tree now (one frame, behind the cover), then upload it a few items a
    // frame while the cover stays closed and the layer stays hidden
    next.render();
    this.layer.visible = false;
    this.ready = false;
    this.holdT = 0;
    const token = ++this.prepareToken;
    const done = (): void => {
      if (token === this.prepareToken) this.ready = true;
    };
    this.prepare.upload(next.view).then(done, done);
  }

  update(dt: number): void {
    if (this.phase === 'out') {
      this.t += dt;
      if (this.t >= this.outDur && this.pending) {
        const p = this.pending;
        this.pending = null;
        this.swap(p);
        this.phase = 'in';
        this.t = 0;
      }
      return; // freeze old scene while it is covered
    }
    if (!this.ready) {
      // hold the cover closed (and the new scene frozen) until its view is on the GPU; capped, in
      // case the upload never reports back
      this.holdT += dt;
      this.pointer.pressed = false;
      this.pointer.released = false;
      if (this.holdT < MAX_HOLD) return;
      this.ready = true;
    }
    if (this.layer && !this.layer.visible && this.ready) this.layer.visible = true;
    if (this.phase === 'in') {
      this.t += dt;
      if (this.t >= this.inDur) this.phase = 'idle';
      // swallow taps during the transition so a button press doesn't leak into the new scene
      this.pointer.pressed = false;
      this.pointer.released = false;
    }
    if (this.lateArt && this.phase === 'idle') {
      if (this.current && this.layer && this.lateArt.needsRefresh(dt)) {
        this.lateArt.beginView();
        this.rebuildView();
      }
      if (this.lateArt.done) this.lateArt = null;
    }
    if (this.overlay && this.phase === 'idle') this.overlay.update(dt);
    else this.current?.update(dt);
  }

  /** Sync the live scene's view, then the transition cover on top of it. */
  render(): void {
    this.current?.render();
    this.overlay?.render();
    const cover = this.coverAmount();
    if (!this.curtain) return;
    this.curtain.hide();
    if (cover <= 0) return;
    if (this.tr.style === 'demolition' && this.phase === 'out') {
      this.curtain.demolition(cover);
    } else if (this.tr.style === 'iris') {
      const { x, y, r } = this.irisAt(cover);
      this.curtain.iris(x, y, r);
    } else this.curtain.fill(this.fillColor, this.fillAlpha(cover));
  }

  /** 0 = scene fully visible, 1 = fully hidden. */
  private coverAmount(): number {
    if (this.phase === 'idle') return 0;
    return this.phase === 'out' ? Math.min(1, this.t / this.outDur) : 1 - Math.min(1, this.t / this.inDur);
  }

  private get fillColor(): string {
    return this.tr.style === 'flash' ? FLASH : this.tr.style === 'sunrise' ? SUNRISE : NIGHT;
  }

  private fillAlpha(cover: number): number {
    const bright = this.tr.style === 'flash' || this.tr.style === 'sunrise';
    return bright && this.phase === 'in' ? cover * cover : cover;
  }

  /** Iris centre and radius: closing accelerates into the point; opening bursts out and settles. */
  private irisAt(cover: number): { x: number; y: number; r: number } {
    const out = this.phase === 'out';
    const x = (out ? this.tr.x : this.tr.toX ?? this.tr.x) ?? VIEW_W / 2;
    const y = (out ? this.tr.y : this.tr.toY ?? this.tr.y) ?? VIEW_H / 2;
    const open = 1 - cover;
    const k = out ? open * open : 1 - (1 - open) * (1 - open) * (1 - open);
    IRIS.x = x;
    IRIS.y = y;
    IRIS.r = IRIS_MAX * k;
    return IRIS;
  }
}

/** Reused result of `irisAt` (no allocation per frame). */
const IRIS = { x: 0, y: 0, r: 0 };

/** The Pixi transition cover: a full-view colour sheet, the iris (night with a mint-rimmed hole) or the demolition seal. */
class TransitionCover {
  private readonly sheet = new Sprite(Texture.WHITE);
  /** Rebuilt every frame of an iris: three shapes, only while a transition runs. */
  private readonly ring = new Graphics();

  private readonly seal = new Graphics().circle(0, 0, 115).fill('#342d3f')
    .circle(0, 0, 107).stroke({ color: '#cf785e', width: 6 })
    .circle(0, 0, 96).stroke({ color: '#cf785e', width: 2 })
    .moveTo(-54, -18).lineTo(-39, -45).lineTo(15, -45).lineTo(32, -17).lineTo(32, 20).lineTo(-54, 20).closePath().fill('#cf785e')
    .roundRect(-62, 25, 107, 19, 9).fill('#cf785e')
    .moveTo(35, 7).lineTo(61, 27).lineTo(59, -4).lineTo(69, -8).lineTo(78, 40).lineTo(62, 42).lineTo(31, 19).closePath().fill('#cf785e');

  constructor(layer: Container) {
    this.sheet.width = VIEW_W;
    this.sheet.height = VIEW_H;
    this.seal.position.set(VIEW_W / 2, VIEW_H / 2);
    this.seal.rotation = -0.12;
    layer.addChild(this.sheet, this.ring, this.seal);
    this.hide();
  }

  hide(): void {
    this.sheet.visible = false;
    this.ring.visible = false;
    this.seal.visible = false;
  }

  fill(color: string, alpha: number): void {
    this.sheet.visible = true;
    this.sheet.tint = color;
    this.sheet.alpha = alpha;
  }

  demolition(cover: number): void {
    this.fill(NIGHT, cover * cover);
    this.seal.visible = true;
    this.seal.scale.set(0.7 + 0.45 * Math.min(1, cover * 3));
    this.seal.alpha = Math.min(1, cover * 7, (1 - cover) * 6);
  }

  iris(x: number, y: number, r: number): void {
    const g = this.ring.clear();
    this.ring.visible = true;
    // night everywhere outside radius r: one stroke wide enough to reach every corner (a rect with
    // a cut-out circle breaks once the circle crosses the rect's edge)
    g.circle(x, y, r + IRIS_MAX).stroke({ color: NIGHT, width: IRIS_MAX * 2 });
    if (r > 1) {
      g.circle(x, y, r + 4).stroke({ color: MINT, alpha: 0.28, width: 22 });
      g.circle(x, y, r).stroke({ color: MINT, alpha: 0.95, width: 5 });
    }
  }
}
