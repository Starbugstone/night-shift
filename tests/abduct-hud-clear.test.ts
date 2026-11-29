// REGRESSIONS A11: no HUD box covers the saucer, its beam emitter or the exit, in any room. After the engine merge
// (F6) the training rooms ran inside the shift wrapper (src/ui/deep-abduct.ts), whose clock sat on row two
// (`DEEP_HUD_SUNRISE_SLOT`, y 86): in a single-screen room that is where the saucer parks, so TIME covered the saucer
// and the top of the beam (2026-11-29 phone report, laundry_loading). Before the merge TIME sat in the HUD row between
// WAKE and RESTART.
//
// Every room in ROOMS is built the way the game shows it: inside the shift wrapper for every level and entry that
// plays it (`DeepAbductScene` over a `DeepRun` at that entry), the Field Check inside its own wrapper, and any room no
// level plays on its own. It runs for a second, then the shown HUD boxes (the HUD kit: panels, meters, timers,
// buttons, prompts, fuses, clocks; anything in the room's world layer, such as the exit tag, is not HUD) must not
// overlap:
// - in a single-screen room: the parked saucer, the beam emitter under it and the exit (its art and its zone);
// - in a building: the exit (art and zone) framed as the camera frames it when the specimen arrives there (the
//   camera follows the chest; the beam comes in from above the screen, with no saucer or emitter on screen).
// The mutation check puts TIME back on row two in laundry_loading and expects the guard to catch it.
import './pixi-headless';
import { Container, Point } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { createAbductScene } from '../src/abduct';
import { DEEP_HUD_SUNRISE_SLOT } from '../src/abduct/deep-view';
import { ROOMS } from '../src/abduct/rooms';
import { CEILING, type Area } from '../src/abduct/rooms/layout';
import type { AbductSimulation } from '../src/abduct/simulation';
import { ROOM_SAUCER_LABEL } from '../src/abduct/views/single-screen';
import { VIEW_H, VIEW_W, type GameContext, type RoomId, type Scene } from '../src/contracts';
import { FIELD_CHECK_ROOM, FIELD_CHECK_RULES } from '../src/levels/field-check';
import { LEVELS, roomRulesOf } from '../src/levels/levels';
import { DeepRun } from '../src/levels/run';
import { DeepAbductScene } from '../src/ui/deep-abduct';
import { FieldCheckAbduction } from '../src/ui/field-check';
import { SIM_BUDGET } from './budget';
import { HudButton, HudFuse, HudMeter, HudPanel, HudPrompt, HudSunClock, HudTimer } from '../src/ui/views/hud';
import { HUD_ROW } from '../src/ui/hud';
import { RESTART } from '../src/abduct/draw';

const DT = 1 / 60;
const FRAMES = 60;
/** The beam leaves the saucer through a nozzle about this wide (src/abduct/views/single-screen.ts `EmitterBeam`). */
const EMITTER = { halfW: 30, above: 8, below: 24 } as const;
const HUD_KINDS = [HudPanel, HudMeter, HudTimer, HudButton, HudPrompt, HudFuse, HudSunClock] as const;

type Box = { name: string; minX: number; minY: number; maxX: number; maxY: number };

function context(): GameContext {
  return {
    pointer: { x: 270, y: 480, down: false, pressed: false, released: false, kind: 'touch' },
    assets: { get: () => undefined }, audio: { sfx() {}, speak() {}, hush() {} } as never, upgrades: new Set(),
    reducedMotion: false, firstPlay: false, time: 0,
  };
}

function shown(o: Container): boolean {
  for (let c: Container | null = o; c; c = c.parent) if (!c.visible || c.alpha <= 0) return false;
  return true;
}

/** A container's bounds carried up through each ancestor's own transform to `top` (no render pass needed). */
function boundsIn(o: Container, top: Container | null, name: string): Box {
  const local = o.getLocalBounds();
  const corners = [new Point(local.minX, local.minY), new Point(local.maxX, local.minY), new Point(local.minX, local.maxY), new Point(local.maxX, local.maxY)];
  for (let c: Container | null = o; c && c !== top; c = c.parent) {
    c.updateLocalTransform();
    for (const p of corners) c.localTransform.apply(p, p);
  }
  const xs = corners.map(p => p.x);
  const ys = corners.map(p => p.y);
  return { name, minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) };
}

/** The room's world layer: the render group the camera moves. */
function worldOf(root: Container): Container | undefined {
  let found: Container | undefined;
  const walk = (o: Container): void => {
    if (found) return;
    if (o !== root && o.isRenderGroup) found = o;
    else for (const c of o.children) walk(c as Container);
  };
  walk(root);
  return found;
}

/** The shown HUD boxes on screen: the outermost HUD-kit piece of each branch, outside the world layer. */
function hudBoxes(root: Container, world: Container | undefined): Box[] {
  const out: Box[] = [];
  const walk = (o: Container): void => {
    if (o === world || !o.visible) return;
    const kind = HUD_KINDS.find(k => o instanceof k);
    if (kind) {
      if (shown(o) && o.children.length > 0) {
        const b = boundsIn(o, null, kind.name);
        if (b.maxX - b.minX > 12 && b.maxY - b.minY > 12) out.push(b);
      }
      return;
    }
    for (const c of o.children) walk(c as Container);
  };
  walk(root);
  return out;
}

function find(root: Container, label: string): Container | undefined {
  if (root.label === label) return root;
  for (const c of root.children) {
    const hit = find(c as Container, label);
    if (hit) return hit;
  }
  return undefined;
}

const box = (name: string, a: Area, dx = 0, dy = 0): Box => ({ name, minX: a.x - dx, minY: a.y - dy, maxX: a.x + a.w - dx, maxY: a.y + a.h - dy });
const overlaps = (a: Box, b: Box): boolean => a.minX < b.maxX && a.maxX > b.minX && a.minY < b.maxY && a.maxY > b.minY;
const fmt = (b: Box): string => `${b.name} ${b.minX.toFixed(0)},${b.minY.toFixed(0)}-${b.maxX.toFixed(0)},${b.maxY.toFixed(0)}`;

/** What the HUD must leave clear, in screen px. */
function keepClear(scene: Scene & { view: Container }, sim: AbductSimulation, world: Container | undefined): Box[] {
  const { room } = sim;
  if (!room.interior) {
    const saucer = find(scene.view, ROOM_SAUCER_LABEL);
    if (!saucer) throw new Error('a single-screen room with no saucer');
    return [
      boundsIn(saucer, world ?? null, 'saucer'),
      { name: 'beam emitter', minX: sim.emitterX - EMITTER.halfW, minY: CEILING - EMITTER.above, maxX: sim.emitterX + EMITTER.halfW, maxY: CEILING + EMITTER.below },
      box('exit art', room.exit),
      box('exit zone', room.exitZone),
    ];
  }
  // the camera as it frames the specimen settled in the exit (simulation.ts: chest at 0.5 x 0.49 of the screen)
  const cx = sim.exitX - VIEW_W * 0.5;
  const cy = sim.exitY - VIEW_H * 0.49;
  return [box('exit art at arrival', room.exit, cx, cy), box('exit zone at arrival', room.exitZone, cx, cy)];
}

interface Case {
  name: string;
  roomId: RoomId;
  make(ctx: GameContext): { scene: Scene & { view: Container; render(): void }; sim: AbductSimulation };
}

/** Every way the game shows each room. */
function cases(): Case[] {
  const out: Case[] = [];
  const played = new Set<string>();
  for (const level of LEVELS) {
    level.map.targets.forEach((target, t) => {
      if (target.troop) return;
      target.entries.forEach((entry, e) => {
        const roomId = entry.roomId as RoomId;
        played.add(roomId);
        out.push({
          name: `${level.id} ${roomId}`, roomId,
          make(ctx) {
            const run = new DeepRun(level, LEVELS.indexOf(level));
            run.startAbduct(t, e);
            const inner = createAbductScene(ctx, { levelId: level.id, roomId, rules: roomRulesOf(level) }, () => {});
            return { scene: new DeepAbductScene(inner, run, ctx.assets, () => false, () => {}), sim: inner.debug };
          },
        });
      });
    });
  }
  out.push({
    name: 'field check dave_patio', roomId: 'dave_patio',
    make(ctx) {
      const inner = createAbductScene(ctx, { levelId: 'birch_bakery', roomId: 'dave_patio', rules: FIELD_CHECK_RULES }, () => {}, FIELD_CHECK_ROOM);
      return { scene: new FieldCheckAbduction(inner, ctx), sim: inner.debug };
    },
  });
  for (const roomId of Object.keys(ROOMS) as RoomId[]) {
    if (played.has(roomId)) continue;
    out.push({
      name: `${roomId} on its own`, roomId,
      make(ctx) {
        const inner = createAbductScene(ctx, { levelId: 'level1', roomId, rules: { hard: true, wakeFails: true } }, () => {});
        return { scene: inner, sim: inner.debug };
      },
    });
  }
  return out;
}

function play(c: Case, before?: (scene: Scene & { view: Container }) => void): string[] {
  const ctx = context();
  const { scene, sim } = c.make(ctx);
  void scene.view; // the views are built on first use
  for (let f = 0; f < FRAMES; f++) {
    ctx.time += DT;
    scene.update(DT);
  }
  before?.(scene);
  scene.render();
  const world = worldOf(scene.view);
  const hud = hudBoxes(scene.view, world);
  const bad: string[] = [];
  if (hud.length < 2) bad.push(`only ${hud.length} HUD boxes found`);
  for (const target of keepClear(scene, sim, world)) {
    for (const b of hud) if (overlaps(b, target)) bad.push(`${fmt(b)} covers the ${fmt(target)}`);
  }
  scene.dispose?.();
  return bad;
}

const ALL = cases();

describe('no HUD box covers the saucer, the beam emitter or the exit (REGRESSIONS A11)', () => {
  it('walks every room in ROOMS, in every way the game shows it', () => {
    const covered = new Set(ALL.map(c => c.roomId));
    expect(Object.keys(ROOMS).filter(id => !covered.has(id as RoomId))).toEqual([]);
    expect(ALL.some(c => !ROOMS[c.roomId].interior && c.name.startsWith('level'))).toBe(true);
  });

  it.each(ALL.map(c => [c.name, c] as const))('%s', (_name, c) => {
    expect(play(c)).toEqual([]);
  }, SIM_BUDGET);

  it('a single-screen room shows its shift clock in the HUD row, clear of the saucer', () => {
    const c = ALL.find(x => x.name.endsWith(' laundry_loading') && x.name.startsWith('level'))!;
    const ctx = context();
    const { scene } = c.make(ctx);
    void scene.view;
    scene.update(DT);
    scene.render();
    // one clock (the shift's), in the HUD row between WAKE and RESTART as before the merge
    const timers = hudBoxes(scene.view, worldOf(scene.view)).filter(b => b.name === 'HudTimer');
    expect(timers).toHaveLength(1);
    expect(timers[0]!.minY).toBeGreaterThanOrEqual(HUD_ROW.y - 3); // the panel stroke
    expect(timers[0]!.maxY).toBeLessThanOrEqual(HUD_ROW.y + HUD_ROW.h + 6); // and its drop shadow
    expect(timers[0]!.minX).toBeGreaterThan(310);
    expect(timers[0]!.maxX).toBeLessThan(RESTART.x);
  });
});

describe('the HUD guard catches TIME on the saucer (mutation check)', () => {
  it('TIME back on row two in laundry_loading', () => {
    const c = ALL.find(x => x.name.endsWith(' laundry_loading') && x.name.startsWith('level'))!;
    const bad = play(c, (scene) => {
      // the regression: the shift clock at the building rooms' row-two slot
      const look = (scene as unknown as { look: { get(): { slot: unknown } } }).look.get();
      look.slot = DEEP_HUD_SUNRISE_SLOT;
    });
    expect(bad.join('\n')).toMatch(/HudTimer .* covers the saucer/);
    expect(bad.join('\n')).toMatch(/HudTimer .* covers the beam emitter/);
  });
});
