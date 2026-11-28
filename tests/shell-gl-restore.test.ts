// Guards REGRESSIONS E-row "graphics come back after a context loss" (user, 2026-11-28: "when I leave chrome app and
// then come back, I'm missing graphics and have to reload the page"). Android Chrome can drop the GPU of a tab
// in the background: the WebGL context is lost and the GPU-backed 2D canvases our textures are painted in come
// back blank, so Pixi's own restore re-uploads empty pictures. The host listens for the loss, holds the game,
// and on restore re-paints every texture, re-rasterises every Text and runs the registered restorers.
// `scripts/pixi/gl-restore.mjs` checks the result in a browser.
import './pixi-headless';
import { describe, expect, it, vi } from 'vitest';
import { CanvasTextPipe, FillGradient, type Texture } from 'pixi.js';
import * as textures from '../src/core/gfx/textures';
import { onGraphicsRestore, repaintGradient, runRestorers } from '../src/core/gfx/restore';
import { startLoop } from '../src/core/loop';

const raw = import.meta.glob('../src/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const files = Object.entries(raw).map(([p, text]) => ({ path: p.replace(/^\.\.\//, ''), text }));
const source = (path: string): string => files.find((f) => f.path === path)?.text ?? '';

const img = { complete: true, naturalWidth: 40, width: 40, height: 20 } as unknown as HTMLImageElement;
let painted = 0;
const painter = (): void => {
  painted++;
};

/**
 * How to call each texture factory exported by textures.ts. A new factory fails 'knows every export' until it is
 * listed here, and then 'repaints every factory' checks that a restore paints it again.
 */
const FACTORIES: Record<string, () => Texture | null> = {
  artTexture: () => textures.artTexture(img, 20, 10),
  paintedTexture: () => textures.paintedTexture('gl-restore-test', 8, 8, painter),
  ownedTexture: () => textures.ownedTexture(8, 8, painter, 1),
  silhouetteTexture: () => textures.silhouetteTexture(img, 20, 10),
};
/** Exports that make no texture. */
const NOT_FACTORIES = new Set([
  'SHADOW_PAD', 'textureScale', 'setTextureScale', 'repaintTextures', 'paintedCanvasLost', 'setCanvasRestoreListener',
  'isPaintedSource',
]);

/**
 * Texture sources made outside textures.ts. Each file that makes one registers a restorer (`onGraphicsRestore`), or
 * is listed here with the reason Pixi's own restore is enough.
 */
const TEXTURE_SOURCE = /\bgenerateTexture\(|\bRenderTexture\b|new CanvasSource\(|new ImageSource\(|Texture\.from\(|new FillGradient\(|new FillPattern\(|cacheAsTexture|new Texture\(/;
const RESTORED_BY_PIXI: Record<string, string> = {
  'src/ui/film.ts': 'ImageSource over a decoded <img>: an image keeps its pixels, and Pixi re-uploads it on restore',
};

describe('graphics come back after a context loss', () => {
  it('knows every export of textures.ts', () => {
    const unknown = Object.keys(textures).filter((k) => !(k in FACTORIES) && !NOT_FACTORIES.has(k));
    expect(unknown, 'a new texture factory: register its restore (go through create()) and list it in FACTORIES').toEqual([]);
  });

  it('repaints every texture factory on restore', () => {
    for (const [name, make] of Object.entries(FACTORIES)) {
      const tex = make();
      expect(tex, name).not.toBeNull();
      let uploads = 0;
      tex!.source.on('update', () => uploads++);
      const before = painted;
      textures.repaintTextures();
      expect(uploads, `${name} is re-painted and re-uploaded by repaintTextures()`).toBeGreaterThan(0);
      if (name === 'paintedTexture' || name === 'ownedTexture') expect(painted, `${name} runs its painter again`).toBeGreaterThan(before);
    }
  });

  it('forgets a texture once it is destroyed', () => {
    let runs = 0;
    const tex = textures.ownedTexture(4, 4, () => runs++, 1);
    tex.destroy(true);
    const before = runs;
    textures.repaintTextures();
    expect(runs).toBe(before);
  });

  it('wires the host: loss and restore listeners, a held loop, and the restore order', () => {
    const host = source('src/core/gfx/host.ts');
    expect(host).toMatch(/addEventListener\(\s*'webglcontextlost'/);
    expect(host).toMatch(/addEventListener\(\s*'webglcontextrestored'/);
    expect(host).toMatch(/setCanvasRestoreListener\(/);
    expect(host).toMatch(/addEventListener\(\s*'visibilitychange'/);
    // nothing renders on a lost context
    expect(host).toMatch(/render\(\) \{\s*if \(glLost \|\| gl\?\.isLost\) return;/);
    // GL state reset (Pixi rebinds 16 units only), textures, then texts, then the restorers (a snapshot renders both)
    const order = ['renderer.resetState()', 'repaintTextures()', 'contextChange!()', 'runRestorers()'].map((s) => host.indexOf(s));
    expect(order.every((i) => i > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(source('src/core/game.ts')).toMatch(/startLoop\([\s\S]*?\(\) => this\.gfx\.lost,\s*\);/);
    // textures.ts registers each texture it creates for the repaint
    expect(source('src/core/gfx/textures.ts')).toMatch(/function create\([\s\S]*?live\.add\(p\);[\s\S]*?'contextrestored'/);
  });

  it('gives every texture source outside textures.ts a restore path', () => {
    const missing = files
      .filter((f) => f.path !== 'src/core/gfx/textures.ts' && f.path !== 'src/core/gfx/restore.ts')
      .filter((f) => TEXTURE_SOURCE.test(f.text))
      .filter((f) => !(f.path in RESTORED_BY_PIXI) && !/\bonGraphicsRestore\(/.test(f.text))
      .map((f) => f.path);
    expect(missing, 'register an onGraphicsRestore() that makes the texture again (and unregister it on dispose)').toEqual([]);
    for (const path of Object.keys(RESTORED_BY_PIXI)) expect(TEXTURE_SOURCE.test(source(path)), `${path} still makes a texture`).toBe(true);
  });

  it('relies only on Pixi 8.22 hooks that exist', () => {
    // the host asks the text pipe to re-rasterise every Text; repaintGradient rebuilds a gradient's canvas
    expect(typeof (CanvasTextPipe.prototype as unknown as { contextChange?: unknown }).contextChange).toBe('function');
    expect(typeof FillGradient.prototype.buildGradient).toBe('function');
  });

  it('repaints a FillGradient in place and runs restorers until unregistered', () => {
    const gradient = new FillGradient({ start: { x: 0, y: 0 }, end: { x: 0, y: 1 }, colorStops: [{ offset: 0, color: 'red' }, { offset: 1, color: 'blue' }] });
    gradient.buildGradient();
    const kept = gradient.texture;
    let uploads = 0;
    kept.source.on('update', () => uploads++);
    let runs = 0;
    const off = onGraphicsRestore(() => {
      runs++;
      repaintGradient(gradient);
    });
    runRestorers();
    expect(runs).toBe(1);
    expect(gradient.texture).toBe(kept);
    expect(uploads).toBeGreaterThan(0);
    off();
    runRestorers();
    expect(runs).toBe(1);
  });

  it('holds the loop while the context is lost, without a dt spike after', () => {
    const queue: FrameRequestCallback[] = [];
    vi.stubGlobal('document', { hidden: false, addEventListener: () => undefined });
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => queue.push(cb));
    vi.stubGlobal('cancelAnimationFrame', () => undefined);
    const dts: number[] = [];
    let lost = false;
    startLoop((dt) => dts.push(dt), undefined, () => lost);
    let now = 0;
    const tick = (ms: number): void => {
      now += ms;
      queue.shift()!(now);
    };
    tick(16);
    tick(16);
    lost = true;
    for (let i = 0; i < 30; i++) tick(100);
    expect(dts.length).toBe(2);
    lost = false;
    tick(5000);
    expect(dts.length).toBe(3);
    expect(dts[2]).toBeLessThanOrEqual(1 / 60 + 1e-9);
    vi.unstubAllGlobals();
  });
});
