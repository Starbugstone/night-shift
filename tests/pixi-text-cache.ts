// REGRESSIONS E27 harness: the part of a Pixi 8.22 renderer that owns text textures, headless. Pixi's own text pipe,
// shared text-texture cache (counted per string + style + resolution) and `renderer.prepare` upload step run on a
// renderer stub patched by the game's `applyPixiFixes`; nothing is drawn (tests/pixi-headless.ts makes the canvases).
// `drawThenPrepare` replays what a big screen does in the game: it is drawn while its upload queue still drains (the
// scene manager stops holding the cover after MAX_HOLD), so prepare reaches Texts that already hold a texture.
import './pixi-headless';
import { CanvasTextPipe, CanvasTextSystem, Container, PrepareUpload, Text, type Renderer } from 'pixi.js';
import { applyPixiFixes } from '../src/core/gfx/pixi-fixes';

interface CacheEntry {
  usageCount: number;
}

interface TextPipeInternals {
  _getGpuText(text: Text): { currentKey: string };
  _updateGpuText(text: Text): void;
}

export interface TextCacheRenderer {
  readonly renderer: Renderer;
  /** Draw a Text as the text pipe's `addRenderable` does: take its texture when its key changed. */
  draw(text: Text): void;
  /** What `renderer.prepare` does with a queued Text. */
  prepare(text: Text): void;
  /** Live cache entries and their counts. */
  cache(): Record<string, number>;
}

/** A renderer slice with Pixi's text pipe, text cache and prepare upload, patched like the game's renderer. */
export function textCacheRenderer(): TextCacheRenderer {
  const stub: Record<string, unknown> = {
    uid: 9001,
    resolution: 1,
    runners: { resolutionChange: { add() {} }, contextChange: { add() {} } },
    gc: { now: 0, addResourceHash() {} },
    texture: { initSource() {} },
    renderPipes: {},
  };
  stub.canvasText = new CanvasTextSystem(stub as never);
  const pipe = new CanvasTextPipe(stub as never);
  (stub.renderPipes as Record<string, unknown>).text = pipe;
  const renderer = stub as unknown as Renderer;
  applyPixiFixes(renderer);
  // PrepareUpload is abstract in Pixi's types; its upload step needs nothing but the renderer
  const upload = new (PrepareUpload as unknown as new (r: Renderer) => object)(renderer);
  const internals = pipe as unknown as TextPipeInternals;
  const active = (stub.canvasText as unknown as { _activeTextures: Record<string, CacheEntry | null> })._activeTextures;
  return {
    renderer,
    draw(text) {
      if (internals._getGpuText(text).currentKey !== text.styleKey) internals._updateGpuText(text);
    },
    prepare(text) {
      (upload as unknown as { uploadQueueItem(item: unknown): void }).uploadQueueItem(text);
    },
    cache() {
      const out: Record<string, number> = {};
      for (const key in active) if (active[key]) out[key] = active[key]!.usageCount;
      return out;
    },
  };
}

/** Every Text in the tree (shown or not: prepare queues them all). */
export function textsIn(root: Container): Text[] {
  const out: Text[] = [];
  const walk = (o: Container): void => {
    if (o instanceof Text) out.push(o);
    for (const c of o.children) walk(c as Container);
  };
  walk(root);
  return out;
}

/**
 * Draw every shown Text of a view, let prepare reach every Text, draw again: what a screen whose upload outlasts the
 * hold goes through. Returns the Texts it drew.
 */
export function drawThenPrepare(r: TextCacheRenderer, root: Container): Text[] {
  const all = textsIn(root);
  const shown = all.filter((t) => t.text !== '' && isShown(t));
  for (const t of shown) r.draw(t);
  for (const t of all) r.prepare(t);
  for (const t of shown) r.draw(t);
  return shown;
}

function isShown(o: Container): boolean {
  for (let n: Container | null = o; n; n = n.parent) if (!n.visible || n.alpha === 0) return false;
  return true;
}
