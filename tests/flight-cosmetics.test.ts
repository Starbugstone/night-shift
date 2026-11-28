// v0.2 helpers & bay (docs/REGRESSIONS.md G2: "a cosmetic that changes gameplay"). Saucer Bay looks are visual only:
//  1. every level in LEVELS flown with the same thumb, drawn every frame, gives the same saucer path, fuse and phase
//     in every cosmetic (each one worn at least once) as in the stock look;
//  2. no sim, autopilot, room or level-run module can see a cosmetic: `saucerLook` and src/levels/cosmetics.ts are
//     read only by the game shell, views and menus;
//  3. a cosmetic never makes a tell: no paint or trail colour is a saturated red or amber, nothing a look adds glows,
//     and the saucer keeps the same glows (mint aura, rim lamps, shield) in every look.
import './pixi-headless';
import { Container, Sprite } from 'pixi.js';
import { afterEach, describe, expect, it } from 'vitest';
import type { GameContext, SaucerLook } from '../src/contracts';
import { DeepFlightScene } from '../src/flight/deep-scene';
import { FlightScene } from '../src/flight/scene';
import { SaucerView } from '../src/flight/views/craft';
import { COSMETICS, STOCK_LOOK, cosmeticColors, type CosmeticSlot } from '../src/levels/cosmetics';
import { LEVELS, isDeep, workOrderNumber } from '../src/levels/levels';
import { DeepRun } from '../src/levels/run';
import type { LevelDef } from '../src/levels/types';

const DT = 1 / 60;
const FRAMES = 420;
const realRandom = Math.random;
afterEach(() => { Math.random = realRandom; });

const of = (slot: CosmeticSlot) => COSMETICS.filter((c) => c.slot === slot);

/** Looks that, between them, wear every catalogue item at least once. */
export function coveringLooks(): SaucerLook[] {
  const paints = of('paint');
  const ornaments = of('ornament');
  const trails = of('trail');
  const n = Math.max(paints.length, ornaments.length + 1, trails.length);
  return Array.from({ length: n }, (_, i) => ({
    paint: paints[i % paints.length]!.id,
    ornament: i === 0 ? null : ornaments[(i - 1) % ornaments.length]!.id,
    trail: trails[i % trails.length]!.id,
  }));
}

function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fly a level for FRAMES with a scripted thumb, rendering each frame; the trace is the sim's state. */
function fly(level: LevelDef, look: SaucerLook): string {
  Math.random = seeded(7);
  const ctx: GameContext = {
    pointer: { x: 270, y: 480, down: false, pressed: false, released: false },
    assets: { get: () => undefined }, audio: { sfx() {}, speak() {}, hush() {} } as never, upgrades: new Set(),
    reducedMotion: false, tutorial: false, time: 0, saucerLook: look,
  };
  const deep = isDeep(level);
  const scene = deep
    ? new DeepFlightScene({ ctx, level, run: new DeepRun(level, workOrderNumber(level.id) - 1), onLocked() {}, onSunrise() {}, onQuotaMet() {}, onQuit() {} })
    : new FlightScene({ ctx, level, spotted: 0, onLocked() {}, onQuit() {} });
  void scene.view;
  const trace: string[] = [];
  for (let f = 0; f < FRAMES; f++) {
    const t = f * DT;
    const p = ctx.pointer;
    const down = f > 30 && f % 150 < 120;
    p.pressed = down && !p.down;
    p.released = !down && p.down;
    p.down = down;
    p.x = 270 + Math.cos(t * 0.9) * 150;
    p.y = 420 + Math.sin(t * 0.6) * 200;
    ctx.time += DT;
    scene.update(DT);
    scene.render();
    if (f % 15 === 0) {
      const s = deep ? (scene as DeepFlightScene).sim.saucer : (scene as FlightScene).saucer;
      const sus = deep ? (scene as DeepFlightScene).sim.suspicion : (scene as FlightScene).suspicion;
      const phase = deep ? (scene as DeepFlightScene).sim.phase : (scene as FlightScene).state;
      trace.push(`${s.x.toFixed(3)},${s.y.toFixed(3)},${sus.toFixed(4)},${phase}`);
    }
  }
  scene.dispose();
  return trace.join(' ');
}

describe('cosmetics never change the game', () => {
  const looks = coveringLooks();

  it('the covering looks wear every catalogue item', () => {
    const worn = new Set(looks.flatMap((l) => [l.paint, l.ornament, l.trail]));
    for (const c of COSMETICS) expect(worn.has(c.id), c.id).toBe(true);
  });

  it.each(LEVELS.map((l) => [l.id, l] as const))('%s flies the same in every look', (_, level) => {
    const stock = fly(level, STOCK_LOOK);
    expect(stock.length).toBeGreaterThan(100);
    for (const look of looks) expect(fly(level, look), JSON.stringify(look)).toBe(stock);
  }, 120_000);

  it('only the shell, views and menus can see a cosmetic', () => {
    const raw = import.meta.glob('../src/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
    const allowed = /^src\/(core\/game\.ts|contracts\.ts|flight\/views\/|ui\/|levels\/(cosmetics|economy|save)\.ts$)/;
    const readers = Object.entries(raw)
      .map(([path, text]) => [path.replace(/^\.\.\//, ''), text] as const)
      .filter(([, text]) => /saucerLook|from '[./]*\/?(levels\/)?cosmetics'|from '\.\/cosmetics'/.test(text))
      .map(([path]) => path);
    expect(readers.length).toBeGreaterThan(3);
    expect(readers.filter((p) => !allowed.test(p))).toEqual([]);
  });
});

/** Hue in degrees and saturation 0..1 of a #rrggbb colour (HSL). */
function hueSat(hex: string): { h: number; s: number } {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0 };
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s };
}

/** Red (it has you) and amber (about to happen) are the tells: a saturated colour between 330° and 60° reads as one. */
export function readsAsTell(hex: string): boolean {
  const { h, s } = hueSat(hex);
  return s > 0.45 && (h >= 330 || h <= 60);
}

describe('cosmetics are tell-safe', () => {
  it('the rule catches the tell colours (mutation check)', () => {
    for (const tell of ['#FF5D73', '#FFB347', '#FFD27A', '#ff3b30']) expect(readsAsTell(tell), tell).toBe(true);
    for (const ok of ['#7CFFCB', '#aebcd8', '#a57ae6', '#ffffff', '#c8a4ff']) expect(readsAsTell(ok), ok).toBe(false);
  });

  it('no paint or trail colour reads as red or amber', () => {
    const bad = COSMETICS.flatMap((c) => cosmeticColors(c).filter(readsAsTell).map((col) => `${c.id} ${col}`));
    expect(bad).toEqual([]);
  });

  /** Every additive (glowing) object in a saucer, as texture label + count. */
  function glows(root: Container): string[] {
    const out: string[] = [];
    const walk = (o: Container): void => {
      if (o.blendMode === 'add' && o.visible) out.push(o instanceof Sprite ? o.texture.source.uid.toString() : o.constructor.name);
      for (const c of o.children) walk(c as Container);
    };
    walk(root);
    return out.sort();
  }

  it('every look keeps exactly the stock glows (mint aura, rim lamps, shield) and adds none', () => {
    const assets = { get: () => undefined };
    const stock = new SaucerView(assets, STOCK_LOOK);
    const want = glows(stock.root);
    expect(want.length).toBeGreaterThan(10);
    for (const look of coveringLooks()) {
      const view = new SaucerView(assets, look);
      expect(glows(view.root), JSON.stringify(look)).toEqual(want);
      // and swapping looks in place (the Saucer Bay preview) keeps them too
      stock.wear(look);
      expect(glows(stock.root), `wear ${JSON.stringify(look)}`).toEqual(want);
    }
  });

  it('a cosmetic never draws additively', () => {
    const raw = import.meta.glob('../src/flight/views/saucer-paint.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
    const src = Object.values(raw)[0]!;
    expect(src).not.toMatch(/blendMode|'lighter'|globalCompositeOperation/);
  });
});
