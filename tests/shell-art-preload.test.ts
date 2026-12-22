// Boot must make no failing request: every file the asset loader asks for exists in public/art.
// Keys with only a procedural painter (PROCEDURAL_ART) stay out of the preload list; once their SVG
// lands they must go back in. Production showed nine 404s at boot before this guard (v0.2 council).
import './pixi-headless';
import { Container, Sprite } from 'pixi.js';
import { afterEach, assert, beforeEach, describe, expect, it, vi } from 'vitest';
import { ART, PRELOAD_ART, PROCEDURAL_ART } from '../src/art-manifest';
import { createAbductScene } from '../src/abduct';
import { type GameContext, VIEW_H, VIEW_W } from '../src/contracts';
import { P_RING, Particles } from '../src/core/fx';
import { ZibBubble } from '../src/flight/views/overlays';
import pack from 'virtual:night-shift-art';
import { LEVELS } from '../src/levels/levels';
import { LoadingScene } from '../src/ui/loading';
import { ROOM_ENTRIES, placements } from './abduct-guard-helpers';
import { AssetLoader } from '../src/core/assets';
import { ViewSlot } from '../src/core/gfx/scene';
import { SceneManager } from '../src/core/scenes';
import { TABLES } from '../src/i18n';
import { paintRoomFallback } from '../src/abduct/views/building';
import { paintSingleRoomFallback } from '../src/abduct/views/room-art';
import { paintRoom55 } from '../src/abduct/crest-valley-art';
import { SIM_BUDGET } from './budget';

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

function roomContext(assets: GameContext['assets']): GameContext {
  return {
    pointer: { x: 270, y: 480, down: false, pressed: false, released: false },
    assets, audio: { sfx() {} }, upgrades: new Set(), firstPlay: false, reducedMotion: true, time: 0,
  };
}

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

  it('repairs both room views after a stall without restarting the shift or releasing the beam', () => {
    const assets = new AssetLoader('/base/', pack);
    for (const img of images.slice(4)) img.onload!();
    const pointer = { x: 200, y: 120, down: true, pressed: false, released: false };
    const layer = new Container();
    const scenes = new SceneManager(pointer, () => false, layer);
    scenes.watchLateArt(assets);
    const builds: number[] = [];
    const room = new ViewSlot(() => {
      builds.push(PRELOAD_ART.slice(0, 2).filter(key => assets.get(key)).length);
      return { root: new Container(), sync() {} };
    });
    const wrapper = new ViewSlot(() => {
      const root = new Container();
      const inner = root.addChild(room.get().root);
      return { root, sync() {}, dispose() { root.removeChild(inner); } };
    });
    const scene = {
      get view() { return wrapper.get().root; },
      update() {}, render() {}, dispose: vi.fn(),
    };
    scenes.go('abduct', () => scene, true);
    const oldRoom = room.get().root;
    const oldView = scene.view;
    images[2]!.onload!(); // unused by this view
    scenes.update(0.4);
    expect(builds).toEqual([0]);
    images[0]!.onload!();
    scenes.update(0.1);
    images[1]!.onload!();
    scenes.update(0.1);
    expect(builds).toEqual([0]);
    scenes.update(0.2);
    expect(assets.done).toBe(false); // one other image is still stuck
    expect(oldView.destroyed && oldRoom.destroyed).toBe(true);
    expect(scenes.active).toBe(scene);
    expect(scene.dispose).not.toHaveBeenCalled();
    expect(pointer.down).toBe(true);
    expect(layer.children).toEqual([scene.view]);
    images[3]!.onload!();
    scenes.update(0.4);
    expect(builds).toEqual([0, 2]);
    wrapper.destroy();
    room.destroy();
  });

  it.each(ROOM_ENTRIES.filter(([, room]) => !room.interior))('%s replaces the cached backdrop when its art arrives', (roomId, room) => {
    const assets = new AssetLoader('/base/');
    const ctx = roomContext(assets);
    const scenes = new SceneManager(ctx.pointer, () => true, new Container());
    const scene = createAbductScene(ctx, { levelId: 'headless', roomId }, () => {});
    scenes.watchLateArt(assets);
    scenes.go('abduct', () => scene, true);
    const backdrop = () => {
      const sprite = scene.view.children.find(c => c instanceof Sprite && c.width === VIEW_W && c.height === VIEW_H);
      assert.instanceOf(sprite, Sprite);
      return sprite.texture;
    };
    const before = backdrop();
    images[PRELOAD_ART.indexOf(room.backdrop)]!.onload!();
    scenes.update(0.3);
    expect(backdrop()).not.toBe(before);
    scene.dispose?.();
  });

  it('updates both frames of Zib’s speech portrait after a stall', () => {
    const assets = new AssetLoader('/base/');
    const portraits = () => {
      const { root } = new ZibBubble(assets);
      const textures = root.children.filter(c => c instanceof Sprite).map(s => s.texture);
      root.destroy({ children: true });
      return textures;
    };
    const before = portraits();
    expect(before).toHaveLength(2);
    images[PRELOAD_ART.indexOf('ui/zib_portrait')]!.onload!();
    const after = portraits();
    expect(after).toHaveLength(2);
    for (const texture of after) expect(before).not.toContain(texture);
  });

  it('never signals old collisions, pickups or wake events again when a room is rebuilt', () => {
    const spawn = vi.spyOn(Particles.prototype, 'spawn');
    try {
      for (const [roomId] of ROOM_ENTRIES) {
        const ctx = roomContext({ get: () => undefined });
        const scene = createAbductScene(ctx, { levelId: 'headless', roomId }, () => {});
        const sim = scene.debug;
        sim.bonkSeq = sim.wakeSeq = sim.itemSeq = sim.catSeq = 1;
        spawn.mockClear();
        void scene.view;
        scene.render();
        expect(spawn.mock.calls.filter(([kind]) => kind === P_RING), roomId).toHaveLength(0);
        sim.wakeSeq++;
        scene.render();
        expect(spawn.mock.calls.filter(([kind]) => kind === P_RING), roomId).toHaveLength(1);
        scene.dispose?.();
      }
    } finally {
      spawn.mockRestore();
    }
  }, SIM_BUDGET);

  it('never draws filenames as room labels when an illustration is unavailable', () => {
    vi.stubGlobal('Path2D', class {});
    try {
      const printed: string[] = [];
      const g = new Proxy(fakeContext(), {
        get: (target, key) => key === 'fillText' ? (text: string) => printed.push(text) : Reflect.get(target, key),
      });
      for (const { sprite: { key, w, h } } of placements()) {
        printed.length = 0;
        for (const lang of ['fr', 'en'] as const) {
          paintRoomFallback(g, key, w, h, true, lang === 'fr');
          paintSingleRoomFallback(g, key, w, h, TABLES[lang].abduct);
        }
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
