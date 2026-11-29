// The Pixi renderer: one WebGL canvas, letterboxed 540×960 logical root, driven by our own loop
// (no Pixi ticker, no Pixi pointer events: input stays in src/core/input.ts so it is testable and
// the e2e scripts keep working).
import { autoDetectRenderer, Container, Graphics, type Renderer } from 'pixi.js';
// registers renderer.prepare (incremental GPU upload of a new scene's view; see SceneManager)
import 'pixi.js/prepare';
import { VIEW_H, VIEW_W } from '../../contracts';
import { LETTERBOX_COLOR, bitmapScaleOf, type Viewport } from '../viewport';
import { applyPixiFixes, dropStaleTextTextures } from './pixi-fixes';
import { paintedCanvasLost, repaintTextures, setCanvasRestoreListener, setTextureScale } from './textures';
import { runRestorers } from './restore';
import { tickShapeClock } from './shapes';

export interface RenderHost {
  readonly renderer: Renderer;
  readonly canvas: HTMLCanvasElement;
  /** Whole canvas (letterbox included). */
  readonly stage: Container;
  /** The logical 540×960 space, scaled and clipped into the letterbox. Scenes live in here. */
  readonly root: Container;
  /** Re-fit to the viewport (the shared viewport watcher calls this). */
  resize(viewport: Viewport): void;
  render(): void;
  /**
   * Frames so far whose render rebuilt every batch of the root render group (a `visible` flip, an
   * add or a remove anywhere in the tree, a batched Graphics that changed geometry). Flipping
   * `visible` each frame makes this every frame. Counted only in dev and e2e builds (0 elsewhere).
   */
  readonly rebuilds: number;
  /**
   * True while nothing can be drawn: the WebGL context is lost, or a painted canvas waits for its 2D
   * context after a loss. The loop holds the game while this is true (src/core/loop.ts).
   */
  readonly lost: boolean;
  /** Re-make every texture a context loss can blank (see `restoreGraphics`). Runs on its own after a loss. */
  restore(): GraphicsRestore;
  /** Restores run so far (debug and browser checks). */
  readonly restores: number;
  /** What the last restore re-made (null before the first one; browser checks). */
  readonly lastRestore: GraphicsRestore | null;
}

/** What a restore re-made. */
export interface GraphicsRestore {
  /** Textures re-painted from their painters (`textures.ts`). */
  readonly textures: number;
  /** Registered restorers run (`restore.ts`). */
  readonly restorers: number;
  /** Whether Pixi's text pipe was asked to re-rasterise every Text. */
  readonly texts: boolean;
  /**
   * Text textures still cached once every Text was unloaded, dropped so no Text gets one back. Each is
   * a leaked reference (REGRESSIONS E27), so a browser check fails when this is not 0.
   */
  readonly staleTexts: number;
  readonly ms: number;
}

/** Longest wait for painted canvases to get their 2D context back before painting anyway. */
const CANVAS_WAIT_MS = 2000;

interface TextPipeLike {
  /** Pixi 8.22: unloads every managed Text so it is rasterised again on the next render. */
  contextChange?(): void;
}

/**
 * After a context loss, re-make what Pixi cannot. Pixi re-creates buffers, shaders and GL textures
 * from their sources on `webglcontextrestored`, but a source is only as good as its canvas: Android
 * Chrome can also blank the GPU-backed 2D canvases our textures are painted in, and Pixi's text
 * canvases are pooled and reused right after upload. So: reset Pixi's cached GL state, paint every
 * texture again, then make every Text rasterise again, then run the restorers (GPU-only snapshots,
 * which render the two above).
 */
function restoreGraphics(renderer: Renderer): GraphicsRestore {
  const t0 = performance.now();
  // Pixi 8.22's restore rebinds texture units 0–15 only; a batch on a GPU with more units then samples
  // an empty unit (black squares on the report and in rooms). Forget every cached binding first.
  renderer.resetState();
  const textures = repaintTextures();
  const pipe = (renderer.renderPipes as unknown as { text?: TextPipeLike }).text;
  const texts = typeof pipe?.contextChange === 'function';
  if (texts) pipe.contextChange!();
  const staleTexts = texts ? dropStaleTextTextures(renderer) : 0;
  if (staleTexts > 0) console.warn(`[night-shift] ${staleTexts} text textures outlived their Text (REGRESSIONS E27)`);
  const restorers = runRestorers();
  return { textures, restorers, texts, staleTexts, ms: performance.now() - t0 };
}

/** Same gate as the game's test fixtures: production builds don't patch Pixi just to count. */
const COUNT_REBUILDS = import.meta.env.DEV || import.meta.env.MODE === 'e2e';

let active: RenderHost | null = null;

/** The live host, once booted (null in tests). */
export function renderHost(): RenderHost | null {
  return active;
}

export async function createRenderHost(canvas: HTMLCanvasElement, viewport: Viewport): Promise<RenderHost> {
  const renderer = await autoDetectRenderer({
    canvas,
    preference: 'webgl',
    width: viewport.cssW,
    height: viewport.cssH,
    resolution: viewport.dpr,
    autoDensity: false,
    antialias: true,
    background: LETTERBOX_COLOR,
    eventMode: 'none',
    eventFeatures: { move: false, globalMove: false, click: false, wheel: false },
  });
  applyPixiFixes(renderer);
  // our own PointerInput owns the canvas events
  (renderer as { events?: { setTargetElement(el: HTMLElement | null): void } }).events?.setTargetElement(null);
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.touchAction = 'none';

  const stage = new Container();
  stage.eventMode = 'none';
  const root = new Container();
  const clip = new Graphics().rect(0, 0, VIEW_W, VIEW_H).fill(0xffffff);
  root.addChild(clip);
  root.mask = clip;
  stage.addChild(root);

  let rebuilds = 0;
  /** A rebuild was asked for this frame: a `visible` flip before the render, or a renderable inside it. */
  let flagged = false;
  let watched = false;
  /**
   * Pixi also asks for a rebuild during `render()` (a batched Graphics that changed geometry, a
   * texture that left its batch) and clears the flag in the same call, so watch the flag itself.
   */
  const watchRebuilds = (group: { structureDidChange: boolean }): boolean => {
    let value = group.structureDidChange;
    Object.defineProperty(group, 'structureDidChange', {
      configurable: true,
      get: () => value,
      set: (v: boolean) => {
        value = v;
        if (v) flagged = true;
      },
    });
    return true;
  };
  // Context loss (Android backgrounding, a GPU reset). Pixi's own listeners were added first, so on
  // restore it has already re-made its GPU objects when ours runs; ours repaints at the next render.
  const gl = (renderer as unknown as { context?: { readonly isLost?: boolean } }).context;
  let glLost = false;
  let pending = false;
  /** When the pending restore started waiting for painted canvases. */
  let waitFrom = 0;
  let restores = 0;
  let lastRestore: GraphicsRestore | null = null;
  const ask = (): void => {
    if (!pending) waitFrom = performance.now();
    pending = true;
  };
  canvas.addEventListener('webglcontextlost', () => {
    glLost = true;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    glLost = false;
    ask();
  });
  setCanvasRestoreListener(ask);
  // Chrome may blank a background tab's canvases without telling the page: repaint on every return.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) ask();
  });
  /** A restore is due and its painted canvases are back (or waited for long enough). */
  const waiting = (): boolean =>
    pending && paintedCanvasLost() && performance.now() - waitFrom < CANVAS_WAIT_MS;
  const restore = (): GraphicsRestore => {
    pending = false;
    restores++;
    lastRestore = restoreGraphics(renderer);
    return lastRestore;
  };

  const host: RenderHost = {
    renderer,
    canvas,
    stage,
    root,
    resize(v) {
      renderer.resize(v.cssW, v.cssH, v.dpr);
      root.scale.set(v.scale);
      root.position.set(v.offX, v.offY);
      setTextureScale(bitmapScaleOf(v));
    },
    render() {
      if (glLost || gl?.isLost) return;
      if (pending) {
        if (waiting()) return;
        restore();
      }
      tickShapeClock(performance.now());
      flagged = false;
      // the root render group exists from the first render on
      if (COUNT_REBUILDS && stage.renderGroup?.structureDidChange) flagged = true;
      renderer.render(stage);
      if (!watched && COUNT_REBUILDS && stage.renderGroup) watched = watchRebuilds(stage.renderGroup);
      if (flagged) rebuilds++;
    },
    get rebuilds() {
      return rebuilds;
    },
    get lost() {
      return glLost || gl?.isLost === true || waiting();
    },
    restore,
    get restores() {
      return restores;
    },
    get lastRestore() {
      return lastRestore;
    },
  };
  host.resize(viewport);
  active = host;
  return host;
}

/** Data URL of the frame as it is on screen (debug captures; renders first so the buffer is fresh). */
export function captureFrame(): string | null {
  if (!active) return null;
  active.render();
  return active.canvas.toDataURL('image/png');
}

