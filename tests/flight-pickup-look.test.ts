// docs/REGRESSIONS.md F18: one pickup presentation for everything picked up straight from a flight map.
//
// The user (2026-11-28, L8 on a phone): "what is this hovering slide up? It doesn't do that with objects. Probably an
// old implementation. We need to have consistency on the town pickups, be it apes, humans or objects." L8's apes had
// their own path (a plain ring, then a 0.9 s frozen lock while the ape art slid up 30 px and shrank into a faded,
// rising saucer); L9's time car had a third one (a beam pulled it up 75 px and shrank it after the catch).
//
// Rule: every map pickup kind (town pickups, objects and people, the roaming apes, the time car) is drawn by the
// shared `PickupLook` (`src/flight/views/pickup-look.ts`) and caught with `pickupCaught` (`src/flight/pickup-look.ts`):
// the segmented mint lock ring fills while the saucer hovers, and the pickup is gone on the frame it is caught, with
// the `pickup` cue. No lock pause, no lift, no slide, no shrink, no `beam_on`.
//
// This test walks every level in `LEVELS`: it builds the real flight view headless (tests/pixi-headless.ts), finds
// one `PickupLook` per pickup the level's data defines (its town pickup and every roaming ape), then flies a real
// catch of each one and checks every rendered frame. Mutation checks put an ape lift back, delay a vanish, hide
// a kind from the shared look and put back the 56 px ring that hid under the saucer; each must fail. A static check keeps any new hover-to-catch logic in src/flight to
// the files that are registered here.
import './pixi-headless';
import { Container, type ContainerChild } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import type { GameContext, PointerState, Vec2 } from '../src/contracts';
import { DeepFlightScene } from '../src/flight/deep-scene';
import { FlightScene } from '../src/flight/scene';
import { RoamView } from '../src/flight/roam-view';
import { PICKUP_LOOK } from '../src/flight/pickup-look';
import { PICKUP_LOOK_LABEL, PickupLook } from '../src/flight/views/pickup-look';
import { FLIGHT_HUD, LOCK } from '../src/flight/sim';
import { TIME_CAR } from '../src/flight/time-car';
import { LEVELS, workOrderNumber } from '../src/levels/levels';
import { DeepRun } from '../src/levels/run';
import type { DeepLevelDef, LevelDef, TutorialLevelDef } from '../src/levels/types';

const DT = 1 / 60;
/** A pickup body may bob or turn in place (an ape bolting, a person yawning), never travel this far. */
const DRIFT_PX = 8;
/** Nor shrink below this share of its idle size. */
const MIN_SIZE = 0.85;

type Kind = 'town' | 'ape' | 'time_car';
interface Pickup { kind: Kind; label: string; at: () => Vec2; caught: () => boolean; progress: () => number }

/** Every map pickup a level's data defines: its town pickup (or the time car) and every roaming ape. */
function expectedPickups(level: LevelDef): { kind: Kind; label: string }[] {
  const out: { kind: Kind; label: string }[] = [];
  const c = level.map.collectible;
  if (c) out.push({ kind: c.id === 'time_car' ? 'time_car' : 'town', label: c.id });
  if (level.kind === 'deep') {
    level.map.targets.forEach((tg, ti) => tg.troop?.trails.forEach((_, e) => out.push({ kind: 'ape', label: `ape ${ti}:${e}` })));
  }
  return out;
}

/** The lock ring must show outside the hovering saucer's hull (it hid under it at 56 px on an ape). */
function ringHidden(level: LevelDef, view: Container): string[] {
  const clear = FLIGHT_HUD.saucer / 2 + PICKUP_LOOK.slotWidth / 2;
  return looks(view).flatMap((l) => {
    const b = (l.children[2] as Container).getLocalBounds();
    const r = Math.min(b.width, b.height) / 2;
    return r < clear ? [`${level.id}: a lock ring of ${r.toFixed(0)} px hides under the ${FLIGHT_HUD.saucer / 2} px saucer`] : [];
  });
}

function looks(root: Container): Container[] {
  const out: Container[] = [];
  const walk = (c: ContainerChild): void => {
    if (c.label === PICKUP_LOOK_LABEL) out.push(c as Container);
    for (const k of (c as Container).children ?? []) walk(k);
  };
  walk(root);
  return out;
}

function context(sounds: string[]): GameContext {
  return {
    pointer: { x: 270, y: 480, down: false, pressed: false, released: false },
    assets: { get: () => undefined },
    audio: { sfx: (name: string) => { sounds.push(name); }, speak() {}, hush() {} } as never,
    upgrades: new Set(), reducedMotion: false, tutorial: false, time: 0,
  };
}

function steer(p: PointerState, it: { down: boolean; x: number; y: number }): void {
  p.pressed = it.down && !p.down;
  p.released = !it.down && p.down;
  p.down = it.down;
  p.x = it.x;
  p.y = it.y;
}

/** Size and centre of a pickup's body in its look's own space (the kind's art, with every inner transform). */
function bodyBox(look: Container): { cx: number; cy: number; size: number; plain: boolean } {
  const body = look.children[0] as Container;
  const b = body.getLocalBounds();
  const plain = body.x === 0 && body.y === 0 && body.scale.x === 1 && body.scale.y === 1 && body.alpha === 1 && body.rotation === 0;
  return { cx: b.x + b.width / 2, cy: b.y + b.height / 2, size: Math.max(b.width, b.height), plain };
}

interface Scene { view: Container; render(): void; update(dt: number): void; readonly state: string }

/**
 * Flies one catch and checks every rendered frame. `hold` puts the saucer over the pickup (or steers it there);
 * it runs before each update. Returns the problems found.
 */
function flyCatch(level: LevelDef, scene: Scene, ctx: GameContext, sounds: string[], p: Pickup, hold: () => void, limitSec: number): string[] {
  const where = `${level.id} ${p.kind} ${p.label}`;
  const bad: string[] = [];
  void scene.view;
  scene.render();
  let look: Container | null = null;
  let idle: ReturnType<typeof bodyBox> | null = null;
  let caughtAt = -1;
  let hovered = 0;
  for (let f = 0; f < limitSec / DT; f++) {
    ctx.time += DT;
    hold();
    sounds.length = 0;
    const wasCaught = p.caught();
    scene.update(DT);
    scene.render();
    if (scene.state === 'locking') {
      bad.push(`${where}: the scene paused in a lock while catching a map pickup`);
      break;
    }
    if (!wasCaught && p.caught()) {
      caughtAt = f;
      if (sounds.filter((s) => s === 'pickup').length !== 1) bad.push(`${where}: the catch played ${JSON.stringify(sounds)}, not the pickup cue once`);
      if (sounds.includes('beam_on') || sounds.includes('lock_on')) bad.push(`${where}: the catch played a beam or lock cue`);
      if (look?.visible) bad.push(`${where}: still drawn on the frame it was caught (slide or lift?)`);
      continue;
    }
    if (caughtAt >= 0) {
      if (look?.visible) bad.push(`${where}: drawn again ${f - caughtAt} frames after the catch`);
      if (f - caughtAt > 40) break;
      continue;
    }
    const at = p.at();
    look ??= looks(scene.view).find((l) => l.visible && Math.hypot(l.x - at.x, l.y - at.y) < 1) ?? null;
    if (!look) continue;
    if (!look.visible || Math.hypot(look.x - at.x, look.y - at.y) > 1) {
      bad.push(`${where}: its look left the pickup before the catch (frame ${f})`);
      break;
    }
    const box = bodyBox(look);
    idle ??= box;
    if (!box.plain) bad.push(`${where}: the shared body was moved, scaled or faded by the kind (frame ${f})`);
    if (Math.hypot(box.cx - idle.cx, box.cy - idle.cy) > DRIFT_PX || box.size < idle.size * MIN_SIZE) {
      bad.push(`${where}: the body slid or shrank while hovered (${(box.cy - idle.cy).toFixed(1)} px, ×${(box.size / idle.size).toFixed(2)}) at frame ${f}`);
      break;
    }
    if (p.progress() > 0) {
      hovered++;
      const ring = look.children[2] as Container;
      if (!(ring.alpha > 0)) bad.push(`${where}: no lock ring while hovered (frame ${f})`);
    }
  }
  if (!look) bad.push(`${where}: no PickupLook drew it`);
  else if (caughtAt < 0) bad.push(`${where}: never caught in ${limitSec} s (hovered ${hovered} frames)`);
  else if (hovered === 0) bad.push(`${where}: caught without a hover`);
  return [...new Set(bad)];
}

function deepScene(level: DeepLevelDef, ctx: GameContext): DeepFlightScene {
  const run = new DeepRun(level, workOrderNumber(level.id) - 1);
  return new DeepFlightScene({ ctx, level, run, onLocked() {}, onSunrise() {}, onQuotaMet() {}, onQuit() {} });
}

/** Problems of every map pickup on `level`; `tamper` changes the built scene (mutation checks). */
function checkLevel(level: LevelDef, tamper?: (view: Container) => void): string[] {
  const bad: string[] = [];
  const expected = expectedPickups(level);
  const sounds: string[] = [];
  if (level.kind === 'tutorial') {
    if (!expected.length) return bad;
    const make = (): { scene: FlightScene; ctx: GameContext } => {
      const ctx = context(sounds);
      const scene = new FlightScene({ ctx, level: level as TutorialLevelDef, spotted: 0, onLocked() {}, onQuit() {} });
      tamper?.(scene.view);
      return { scene, ctx };
    };
    const first = make();
    const found = looks(first.scene.view).length;
    if (found !== expected.length) bad.push(`${level.id}: ${found} PickupLook for ${expected.length} map pickups`);
    bad.push(...ringHidden(level, first.scene.view));
    const { scene, ctx } = make();
    const c = scene.collectible!;
    const pickup: Pickup = { kind: 'town', label: c.def.id, at: () => c.position, caught: () => c.collected, progress: () => c.progress };
    bad.push(...flyCatch(level, scene, ctx, sounds, pickup, () => {
      const s = scene.saucer;
      s.x = c.position.x;
      s.y = c.position.y;
      s.vx = s.vy = 0;
      scene.sus.value = 0;
    }, 4));
    return bad;
  }
  const deep = level as DeepLevelDef;
  {
    const ctx = context(sounds);
    const scene = deepScene(deep, ctx);
    tamper?.(scene.view);
    const found = looks(scene.view).length;
    if (found !== expected.length) bad.push(`${level.id}: ${found} PickupLook for ${expected.length} map pickups (${expected.map((e) => e.kind).join(', ')})`);
    bad.push(...ringHidden(level, scene.view));
  }
  const c0 = deep.map.collectible;
  if (c0) {
    const ctx = context(sounds);
    const scene = deepScene(deep, ctx);
    tamper?.(scene.view);
    const sim = scene.sim;
    const c = sim.collectible!;
    const pickup: Pickup = { kind: c.timeCar ? 'time_car' : 'town', label: c.def.id, at: () => c.position, caught: () => c.collected, progress: () => c.progress };
    if (c.timeCar) {
      // the time car is caught by matching its speed in its window: the game's own time-car pilot flies it
      sim.place(deep.map.start.x, deep.map.start.y, 60);
      bad.push(...flyCatch(level, scene, ctx, sounds, pickup, () => {
        sim.st.safe = 60;
        steer(ctx.pointer, scene.debug.timeCarAutopilot());
      }, TIME_CAR.strike + 2));
    } else {
      sim.place(c.position.x, c.position.y, 60);
      bad.push(...flyCatch(level, scene, ctx, sounds, pickup, () => {
        const s = sim.saucer;
        s.x = c.position.x;
        s.y = c.position.y;
        s.vx = s.vy = 0;
      }, 4));
    }
  }
  for (let ring = 0; ring < deep.map.targets.length * 8; ring++) {
    const ctx = context(sounds);
    const scene = deepScene(deep, ctx);
    const sim = scene.sim;
    const ref = sim.ringRef[ring];
    if (!ref) break;
    if (!ref.ape) continue;
    tamper?.(scene.view);
    const tally = sim.troops[ref.target]!;
    const pickup: Pickup = {
      kind: 'ape', label: `ape ${ref.target}:${ref.entry}`,
      at: () => sim.rings[ring]!, caught: () => tally.caught.has(ref.entry),
      progress: () => (sim.lock.ring === ring ? sim.lock.fraction : 0),
    };
    const ape = ref.ape;
    sim.place(ape.x, ape.y, 60);
    bad.push(...flyCatch(level, scene, ctx, sounds, pickup, () => {
      // the saucer keeps over the ape (it bolts from the shadow and walks its trail)
      const s = sim.saucer;
      s.x = ape.x;
      s.y = ape.y;
      s.vx = s.vy = 0;
      sim.st.safe = 60;
    }, 4));
  }
  return bad;
}

describe('one pickup presentation for every map pickup (docs/REGRESSIONS.md F18)', () => {
  it('every level in LEVELS draws each map pickup with PickupLook and catches it the same way', () => {
    const bad = LEVELS.flatMap((level) => checkLevel(level));
    const kinds = new Set(LEVELS.flatMap((level) => expectedPickups(level).map((p) => p.kind)));
    expect(bad).toEqual([]);
    // the walk met every kind there is
    expect([...kinds].sort()).toEqual(['ape', 'time_car', 'town']);
  }, 240_000);

  it('the hold times are the gameplay locks (a ring fill is the shared presentation, the hold is not)', () => {
    expect(LOCK.time).toBe(1);
    expect(TIME_CAR.hold).toBe(0.75);
    expect(PICKUP_LOOK.segments).toBe(12);
  });

  // mutation checks: each old divergence, put back, must fail the walk
  const LEVEL8 = LEVELS.find((l) => l.kind === 'deep' && l.map.targets.some((t) => t.troop))!;
  const TOWN = LEVELS.find((l) => l.map.collectible && l.map.collectible.id !== 'time_car')!;

  it('mutation: an ape that slides up and shrinks while it is hovered fails', () => {
    const sync = RoamView.prototype.sync;
    RoamView.prototype.sync = function (this: RoamView, shown, t, rm, progress, sx, sy, camX) {
      sync.call(this, shown, t, rm, progress, sx, sy, camX);
      const pose = this.look.body.children[0] as Container;
      pose.y -= progress * 30;
      pose.scale.set(1 - progress * 0.65);
    };
    try {
      const bad = checkLevel(LEVEL8);
      expect(bad.some((b) => / ape .*slid or shrank/.test(b))).toBe(true);
    } finally {
      RoamView.prototype.sync = sync;
    }
  });

  it('mutation: a pickup still drawn after its catch (a lift or slide-out) fails', () => {
    const sync = PickupLook.prototype.sync;
    PickupLook.prototype.sync = function (this: PickupLook, shown, x, y, ...rest) {
      const self = this as unknown as { lastX?: number; lastY?: number; seen?: boolean };
      if (shown) Object.assign(self, { lastX: x, lastY: y, seen: true });
      sync.call(this, shown || !!self.seen, self.lastX ?? x, self.lastY ?? y, ...rest);
    };
    try {
      expect(checkLevel(TOWN).some((b) => /after the catch|on the frame it was caught/.test(b))).toBe(true);
      expect(checkLevel(LEVEL8).some((b) => /ape .*(after the catch|on the frame it was caught)/.test(b))).toBe(true);
    } finally {
      PickupLook.prototype.sync = sync;
    }
  });

  it('mutation: a pickup kind drawn outside PickupLook fails', () => {
    const hide = (view: Container): void => {
      for (const l of looks(view)) if ((l.children[0] as Container).children[0] instanceof Container) l.label = '';
    };
    expect(checkLevel(LEVEL8, hide).some((b) => /PickupLook for/.test(b))).toBe(true);
  });

  it('mutation: the old 56 px ring minimum (hidden under the saucer on an ape) fails', () => {
    const look = PICKUP_LOOK as { minRingR: number };
    const keep = look.minRingR;
    look.minRingR = 56;
    try {
      expect(checkLevel(LEVEL8).some((b) => /hides under the/.test(b))).toBe(true);
    } finally {
      look.minRingR = keep;
    }
  });

  it('hover-to-catch logic in src/flight lives only in registered files', () => {
    const files = import.meta.glob('../src/flight/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
    // each file that holds a hover lock, and what it catches: an entry ring (to a room) or a map pickup kind, whose
    // view must be a PickupLook (checked above for every level)
    const REGISTERED: Record<string, string> = {
      '../src/flight/sim.ts': 'the lock itself (LockOn, ringUnder)',
      '../src/flight/scene.ts': 'tutorial entry rings',
      '../src/flight/deep-sim.ts': 'deep entry rings and roaming apes (ape)',
      '../src/flight/collectible.ts': 'town pickups (town)',
      '../src/flight/time-car.ts': 'the time car (time_car)',
    };
    const holders = Object.entries(files)
      .filter(([, src]) => /new LockOn\(|ringUnder\(/.test(src))
      .map(([path]) => path);
    for (const path of holders) {
      expect(REGISTERED[path], `${path} catches something by hovering: if it is a map pickup, draw it with PickupLook, catch it with pickupCaught, add its kind to expectedPickups here and register it`).toBeDefined();
    }
  });
});
