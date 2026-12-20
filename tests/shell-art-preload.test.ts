// Boot must make no failing request: every file the asset loader asks for exists in public/art.
// Keys with only a procedural painter (PROCEDURAL_ART) stay out of the preload list; once their SVG
// lands they must go back in. Production showed nine 404s at boot before this guard (v0.2 council).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ART, PRELOAD_ART, PROCEDURAL_ART } from '../src/art-manifest';
import pack from 'virtual:night-shift-art';
import { LEVELS } from '../src/levels/levels';
import { LoadingScene } from '../src/ui/loading';
import { ROOM_ENTRIES, placements } from './abduct-guard-helpers';
import { AssetLoader } from '../src/core/assets';
import { paintRoomFallback } from '../src/abduct/views/building';
import { paintRoom55 } from '../src/abduct/crest-valley-art';

const requested: string[] = [];
const images: FakeImage[] = [];

class FakeImage {
  decoding = '';
  naturalWidth = 100;
  constructor() { images.push(this); }
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  set src(url: string) {
    requested.push(url);
  }
}

/** Art files on disk (paths only, nothing is loaded). */
const FILES = new Set(Object.keys(import.meta.glob('../public/art/**/*.svg')).map((path) => path.replace('../public/art/', '')));
const hasFile = (key: string): boolean => FILES.has(`${key}.svg`);

/** A Canvas 2D stand-in that accepts every call and property write. */
const fakeContext = (): CanvasRenderingContext2D =>
  new Proxy({}, { get: () => () => undefined, set: () => true }) as unknown as CanvasRenderingContext2D;

describe('art preload', () => {
  const realImage = (globalThis as { Image?: unknown }).Image;
  beforeEach(() => {
    requested.length = 0;
    images.length = 0;
    (globalThis as { Image?: unknown }).Image = FakeImage;
  });
  afterEach(() => {
    (globalThis as { Image?: unknown }).Image = realImage;
  });

  it('requests only files that exist in public/art', () => {
    const loader = new AssetLoader('/base/');
    expect(requested.length).toBe(loader.total);
    expect(requested.length).toBeGreaterThan(0);
    const missing = requested
      .map((url) => url.replace(/^\/base\/art\//, '').replace(/\.svg$/, ''))
      .filter((key) => !hasFile(key));
    expect(missing).toEqual([]);
  });

  it('requests every manifest key that has a file', () => {
    new AssetLoader('/base/');
    const asked = new Set(requested);
    const skipped = Object.keys(ART).filter((key) => hasFile(key) && !asked.has(`/base/art/${key}.svg`));
    expect(skipped).toEqual([]);
  });

  it('can boot every level and room without a single standalone image request', () => {
    const loader = new AssetLoader('/base/', pack);
    expect(Object.keys(pack).sort()).toEqual([...PRELOAD_ART].sort());
    expect(requested).toHaveLength(loader.total);
    expect(requested.every(url => url.startsWith('data:image/svg+xml'))).toBe(true);
    for (const img of images) img.onload!();
    for (const { mugshot } of LEVELS) expect(loader.get(mugshot), mugshot).toBeDefined();
    for (const [, { human }] of ROOM_ENTRIES) expect(loader.get('human/' + human + '_head'), human).toBeDefined();
    for (const { sprite: { key } } of placements()) {
      if (ART[key] && !PROCEDURAL_ART.has(key)) expect(loader.get(key), key).toBeDefined();
    }
    expect(loader.loaded).toBe(loader.total);
  });

  it('retries a rejected embedded image only once, then allows a primitive fallback', () => {
    const loader = new AssetLoader('/base/', pack);
    for (const img of images.slice(2)) img.onload!();
    images[0]!.onerror!();
    images[1]!.onerror!();
    expect(loader.done).toBe(false);
    expect(requested.slice(loader.total)).toEqual(PRELOAD_ART.slice(0, 2).map(key => '/base/art/' + key + '.svg'));
    images[0]!.onload!();
    images[1]!.onerror!();
    expect(loader.done).toBe(true);
    expect(loader.loaded).toBe(loader.total - 1);
    expect(requested).toHaveLength(loader.total + 2);
  });

  it('waits past eight seconds while images are arriving, then opens exactly once', () => {
    const loader = new AssetLoader('/base/', pack);
    let opens = 0;
    const scene = new LoadingScene(loader, () => opens++, () => false);
    for (const img of images) {
      scene.update(0.02);
      expect(opens).toBe(0);
      img.onload!();
    }
    expect(scene.t).toBeGreaterThan(8);
    scene.update(0.02);
    scene.update(0.02);
    expect(opens).toBe(1);
  });

  it('still opens if decoding stalls completely', () => {
    const loader = new AssetLoader('/base/', pack);
    let opens = 0;
    const scene = new LoadingScene(loader, () => opens++, () => false);
    for (let i = 0; i < 600; i++) scene.update(1 / 60);
    expect(opens).toBe(1);
  });

  it('never draws filenames as room labels when an illustration is unavailable', () => {
    vi.stubGlobal('Path2D', class {});
    try {
      const printed: string[] = [];
      const g = new Proxy(fakeContext(), {
        get: (target, key) => key === 'fillText' ? (text: string) => printed.push(text) : Reflect.get(target, key),
      });
      for (const { sprite: { key, w, h } } of placements()) {
        printed.length = 0;
        for (const french of [true, false]) paintRoomFallback(g, key, w, h, true, french);
        const name = key.slice(key.indexOf('/') + 1);
        expect(printed, key).not.toContain(name.replaceAll('_', ' '));
        expect(printed, key).not.toContain(key);
      }
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('keeps procedural-only keys in ART, without a file and with a painter', () => {
    for (const key of PROCEDURAL_ART) {
      expect(ART[key], `${key} is not in ART`).toBeDefined();
      expect(hasFile(key), `${key} has an SVG now: take it off PROCEDURAL_ART`).toBe(false);
      const spec = ART[key]!;
      expect(paintRoom55(fakeContext(), key, spec.w, spec.h), `${key} has no procedural painter`).toBe(true);
    }
    expect(PRELOAD_ART.length + PROCEDURAL_ART.size).toBe(Object.keys(ART).length);
  });
});
