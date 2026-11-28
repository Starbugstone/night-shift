// Textures whose pixels live only on the GPU (a `generateTexture` snapshot) or that are painted
// outside `textures.ts` register how to make them again here. The host runs these after a context
// loss, once the painted textures are back (`restoreGraphics` in host.ts). Unregister on dispose.
// `tests/shell-gl-restore.test.ts` fails on a texture source outside textures.ts that has no restorer.
import type { FillGradient } from 'pixi.js';

export type Restorer = () => void;

const restorers = new Set<Restorer>();

/** Run `fn` after every context loss and restore. Returns the function that unregisters it. */
export function onGraphicsRestore(fn: Restorer): () => void {
  restorers.add(fn);
  return () => {
    restorers.delete(fn);
  };
}

/** Run every registered restorer (in registration order). Returns how many ran. */
export function runRestorers(): number {
  for (const fn of restorers) {
    try {
      fn();
    } catch (e) {
      console.warn('[night-shift] a graphics restorer failed', e);
    }
  }
  return restorers.size;
}

/**
 * Paint a FillGradient's canvas again: its texture object stays, so the Graphics that fill with it
 * need nothing; its source takes the freshly painted canvas. Register it with
 * `onGraphicsRestore(() => repaintGradient(g))`.
 */
export function repaintGradient(gradient: FillGradient): void {
  const kept = gradient.texture;
  if (!kept || kept.destroyed) return;
  // Pixi 8.22 paints a gradient once, when its texture is missing (`buildGradient`)
  (gradient as { texture: unknown }).texture = null;
  gradient.buildGradient();
  const fresh = gradient.texture;
  gradient.texture = kept;
  kept.source.resource = fresh.source.resource;
  kept.source.update();
  // the canvas now belongs to `kept`
  fresh.destroy(false);
}
