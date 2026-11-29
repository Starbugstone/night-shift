// REGRESSIONS E27: a text texture never outlives its Texts. Pixi 8.22's `renderer.prepare` re-initialised Texts that
// were already drawn, which leaked their shared text texture; after a context loss the next Text with the same string
// and style got that texture back from a cleared canvas and drew nothing (blank back button, "WORK ORDERS" title and
// "Saucer Bay" label on Android). Pixi's own text pipe, text cache and prepare step run here on a renderer patched by
// `applyPixiFixes`; tests/shell-gl-restore-scenes.test.ts and tests/ui-back-buttons.test.ts walk the game's screens.
import { describe, expect, it } from 'vitest';
import { Text, TextStyle } from 'pixi.js';
import { dropStaleTextTextures, TEXT_PIPES } from '../src/core/gfx/pixi-fixes';
import { textCacheRenderer } from './pixi-text-cache';

describe('text textures and renderer.prepare', () => {
  it('a drawn Text that prepare reaches keeps one reference, freed with the Text', () => {
    const r = textCacheRenderer();
    const t = new Text({ text: '‹' });
    r.draw(t);
    r.prepare(t);
    r.draw(t);
    expect(Object.values(r.cache())).toEqual([1]);
    t.destroy();
    expect(r.cache()).toEqual({});
  });

  it('Texts sharing a string and style share one texture, counted once each, through prepare', () => {
    const r = textCacheRenderer();
    // the game shares one TextStyle per look (src/core/gfx/text.ts `textStyle`)
    const style = new TextStyle({ fontSize: 13 });
    const texts = [0, 1, 2].map(() => new Text({ text: 'Not yet attempted', style }));
    for (const t of texts) r.draw(t);
    for (const t of texts) r.prepare(t);
    for (const t of texts) r.draw(t);
    expect(Object.values(r.cache())).toEqual([3]);
    for (const t of texts) t.destroy();
    expect(r.cache()).toEqual({});
  });

  it('prepare before the first draw still works (the normal order)', () => {
    const r = textCacheRenderer();
    const t = new Text({ text: 'WORK ORDERS' });
    r.prepare(t);
    r.draw(t);
    expect(Object.values(r.cache())).toEqual([1]);
    t.destroy();
    expect(r.cache()).toEqual({});
  });

  it('every text pipe prepare reaches is patched, and the patch keeps a Text that has no record yet', () => {
    const r = textCacheRenderer();
    const pipes = r.renderer.renderPipes as unknown as Record<string, { initGpuText?: unknown }>;
    // the stub has only Pixi's canvas text pipe; the game's renderer has the others too (TEXT_PIPES)
    expect(TEXT_PIPES).toContain('text');
    expect(typeof pipes.text!.initGpuText).toBe('function');
    const t = new Text({ text: 'fresh' });
    r.prepare(t);
    expect(Object.values(t._gpuData).filter(Boolean)).toHaveLength(1);
  });

  it('a restore drops every cache entry a Text no longer holds, and counts them', () => {
    const r = textCacheRenderer();
    const t = new Text({ text: 'Saucer Bay' });
    r.draw(t);
    // a leaked reference, as an unpatched prepare made one
    (r.renderer as unknown as { canvasText: { getManagedTexture(t: Text): unknown } }).canvasText.getManagedTexture(t);
    t.destroy();
    expect(Object.values(r.cache())).toEqual([1]);
    expect(dropStaleTextTextures(r.renderer)).toBe(1);
    expect(r.cache()).toEqual({});
    expect(dropStaleTextTextures(r.renderer)).toBe(0);
  });
});
