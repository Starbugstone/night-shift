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
import { ARROW_REACH, DEEP_HUD_SUNRISE_SLOT, directionSpot, exitTagTop, navigation } from '../src/abduct/deep-view';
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
import { HUD_FIT_FLOOR, HudButton, HudFuse, HudMeter, HudPanel, HudPrompt, HudSunClock, HudTimer } from '../src/ui/views/hud';
import { HUD_ROW } from '../src/ui/hud';
import { RESTART } from '../src/abduct/draw';
import { EXIT_TAG, exitTagBox } from '../src/abduct/exit-tag';
import { Label, measure } from '../src/core/gfx/text';
import { gt, setLang, type Lang } from '../src/i18n';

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
  // A14: the HUD row has no hole between WAKE and RESTART (the room timer, or the shift clock that stands in for it)
  const slot = hud.filter(b => b.minY < HUD_ROW.y + HUD_ROW.h && b.minX > 300 && b.maxX < RESTART.x);
  if (slot.length !== 1) bad.push(`${slot.length} HUD boxes in the HUD row between WAKE and RESTART: ${slot.map(fmt).join(', ')}`);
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

// REGRESSIONS A14 (council round 8, Fable F6): in a building, the room's exit tag (a label in the world) slides along
// the top of the view under the HUD row while the exit shows, so it ran under a HUD box on row two: in the French 1955
// clock tower "BALCON DE L'HORLOGE" started under the shift clock. For every room shown in a building, in EN and FR,
// with the specimen anywhere in the building (the camera frames its chest), the exit tag never overlaps a HUD box.
/** Generous width for the bold caps of an exit tag in the system sans (as tests/abduct-exit-tag.test.ts). */
function generous(s: string, size: number): number {
  let w = 0;
  for (const ch of s) {
    const caps = (ch >= 'A' && ch <= 'Z') || 'ÀÂÉÈÊÎÔÛÇ'.includes(ch);
    w += size * (ch === ' ' ? 0.28 : caps ? 0.7 : "il.,:;'’!|".includes(ch) ? 0.3 : 0.56);
  }
  return w * 1.08;
}

/** The HUD boxes over a building case after a second, and where its exit tag lands with the chest anywhere inside. */
function tagUnderHud(c: Case, lang: Lang): string[] {
  setLang(lang);
  const ctx = context();
  const { scene, sim } = c.make(ctx);
  void scene.view;
  for (let f = 0; f < FRAMES; f++) {
    ctx.time += DT;
    scene.update(DT);
  }
  scene.render();
  const hud = hudBoxes(scene.view, worldOf(scene.view));
  scene.dispose?.();
  const { room } = sim;
  const title = gt(room.interior!.exitName);
  const textW = Math.max(measure(title, EXIT_TAG.size, EXIT_TAG.weight), generous(title, EXIT_TAG.size));
  const tag = { x: 0, y: 0, w: 0, h: 0 };
  for (const r of room.interior!.building.rooms) {
    for (let x = r.x; x <= r.x + r.w; x += 12) {
      for (let y = r.y; y <= r.y + r.h; y += 12) {
        // the camera as the room frames the chest (simulation.ts: 0.5 × 0.49 of the screen)
        const cx = x - VIEW_W * 0.5;
        const cy = y - VIEW_H * 0.49;
        const e = room.exit;
        // the exit view shows only while the exit is within 18 px of the view (DeepExit.sync)
        if (!(e.x < cx + VIEW_W + 18 && e.x + e.w > cx - 18 && e.y < cy + VIEW_H + 18 && e.y + e.h > cy - 18)) continue;
        exitTagBox(room, sim.exitX, textW, cx, cy, tag, exitTagTop(sim));
        const b: Box = { name: `"${title}"`, minX: tag.x - cx, minY: tag.y - cy, maxX: tag.x + tag.w - cx, maxY: tag.y + tag.h - cy };
        const hit = hud.find(h => overlaps(h, b));
        if (hit) return [`${lang}: ${fmt(b)} under ${fmt(hit)} with the chest at ${x.toFixed(0)},${y.toFixed(0)}`];
      }
    }
  }
  return [];
}

describe('no exit tag runs under a HUD box (REGRESSIONS A14)', () => {
  const buildings = ALL.filter(c => ROOMS[c.roomId].interior);
  it('walks every building room', () => {
    expect(buildings.length).toBeGreaterThan(20);
  });
  it.each(buildings.map(c => [c.name, c] as const))('%s', (_name, c) => {
    expect([...tagUnderHud(c, 'en'), ...tagUnderHud(c, 'fr')]).toEqual([]);
    setLang('en');
  }, SIM_BUDGET);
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

// Council R9 (Fable): in the Birch Lane neighbours rooms the shift clock sat with its dial in the 96 px room-timer slot,
// leaving 28 px of text: "SUNRISE!" was squeezed to 0.43×, "2:03" to 0.51×. Like C30 for the trophy shelves: no label in
// a HUD-kit box on the two HUD rows is squeezed below HUD_FIT_FLOOR of its size, in any room, in every way the game shows
// it, EN and FR, at the start of the room and with the deadline warning up. docs/REGRESSIONS.md A15.
/** The HUD rows: row one (`HUD_ROW`) and row two (`DEEP_HUD_SUNRISE_SLOT`, the specimen and sleeper chips). */
const HUD_ROWS_BOTTOM = DEEP_HUD_SUNRISE_SLOT.y + DEEP_HUD_SUNRISE_SLOT.h + 10;

/** Every shown label inside a HUD-kit box on the HUD rows squeezed below the floor, with its squeeze (the Label's scale.x). */
function hudSqueezes(root: Container, world: Container | undefined): string[] {
  const out: string[] = [];
  const walk = (o: Container, inHud: boolean): void => {
    if (o === world || !o.visible) return;
    const hud = inHud || HUD_KINDS.some(k => o instanceof k);
    if (hud && o instanceof Label && shown(o) && o.text.trim() && o.scale.x < HUD_FIT_FLOOR) {
      const y = boundsIn(o, null, '').minY;
      if (y < HUD_ROWS_BOTTOM) out.push(`"${o.text}" ${o.scale.x.toFixed(2)}× at y ${y.toFixed(0)}`);
    }
    for (const c of o.children) walk(c as Container, hud);
  };
  walk(root, false);
  return out;
}

function squeezed(c: Case, lang: Lang, dawn: boolean): string[] {
  setLang(lang);
  const ctx = context();
  const { scene } = c.make(ctx);
  void scene.view;
  for (let f = 0; f < FRAMES; f++) {
    ctx.time += DT;
    scene.update(DT);
  }
  const run = (scene as unknown as { run?: DeepRun }).run;
  if (dawn) {
    if (!run || !Number.isFinite(run.budget)) { scene.dispose?.(); return []; }
    run.tick(run.remaining - 1.5);
    scene.update(DT);
  }
  scene.render();
  const bad = hudSqueezes(scene.view, worldOf(scene.view)).map(s => `${lang}${dawn ? ' (deadline)' : ''}: ${s}`);
  scene.dispose?.();
  return bad;
}

describe('no HUD label squeezed below the floor (council R9, A15)', () => {
  it.each(ALL.map(c => [c.name, c] as const))('%s', (_name, c) => {
    try {
      expect(['en', 'fr'].flatMap(l => [false, true].flatMap(d => squeezed(c, l as Lang, d)))).toEqual([]);
    } finally {
      setLang('en');
    }
  }, SIM_BUDGET);

});

// Council R9 (Fable): at the spawn in mabel_vent the direction arrow, clamped to y 168, sat on the exit tag (its band
// starts at y 154) and the tag read "Roo▶nt". For every building room in every way the game shows it, EN and FR, with
// the chest anywhere inside (the camera frames it as the room does), the arrow placed by `directionSpot` toward the
// room's next opening or the exit never overlaps the exit tag while it shows. docs/REGRESSIONS.md A14.
function arrowOnTag(c: Case, lang: Lang, place: typeof directionSpot = directionSpot): string[] {
  setLang(lang);
  const ctx = context();
  const { scene, sim } = c.make(ctx);
  scene.dispose?.();
  const { room } = sim;
  const building = room.interior!.building;
  const nav = navigation(building, sim.exitX, sim.exitY);
  const title = gt(room.interior!.exitName);
  const textW = measure(title, EXIT_TAG.size, EXIT_TAG.weight);
  const tag = { x: 0, y: 0, w: 0, h: 0 };
  const at = { x: 0, y: 0 };
  const e = room.exit;
  let met = 0;
  for (const r of building.rooms) {
    const entry = nav.get(r);
    if (!entry) continue;
    const gap = entry.opening;
    const center = gap ? (gap.from + gap.to) / 2 : 0;
    const tx = gap ? gap.axis === 'vertical' ? gap.at : center : sim.exitX;
    const ty = gap ? gap.axis === 'vertical' ? center : gap.at : sim.exitY;
    for (let x = r.x; x <= r.x + r.w; x += 12) {
      for (let y = r.y; y <= r.y + r.h; y += 12) {
        const cx = x - VIEW_W * 0.5;
        const cy = y - VIEW_H * 0.49;
        // the tag shows only while the exit is within 18 px of the view (DeepExit.sync)
        const tagShown = e.x < cx + VIEW_W + 18 && e.x + e.w > cx - 18 && e.y < cy + VIEW_H + 18 && e.y + e.h > cy - 18;
        if (!tagShown) continue;
        exitTagBox(room, sim.exitX, textW, cx, cy, tag, exitTagTop(sim));
        const screen = { x: tag.x - cx, y: tag.y - cy, w: tag.w, h: tag.h };
        if (!place(tx - cx, ty - cy, !gap, screen, at)) continue;
        met++;
        const R = ARROW_REACH;
        if (at.x + R > screen.x && at.x - R < screen.x + screen.w && at.y + R > screen.y && at.y - R < screen.y + screen.h) {
          return [`${lang}: the arrow at ${at.x.toFixed(0)},${at.y.toFixed(0)} covers "${title}" ${screen.x.toFixed(0)},${screen.y.toFixed(0)}-${(screen.x + screen.w).toFixed(0)},${(screen.y + screen.h).toFixed(0)} with the chest at ${x},${y}`];
        }
      }
    }
  }
  return met > 0 ? [] : [`${lang}: the arrow never showed beside the tag (the walk is broken)`];
}

describe('the direction arrow never covers the exit tag (council R9, A14)', () => {
  const buildings = ALL.filter(c => ROOMS[c.roomId].interior);
  it.each(buildings.map(c => [c.name, c] as const))('%s', (_name, c) => {
    try {
      expect([...arrowOnTag(c, 'en'), ...arrowOnTag(c, 'fr')]).toEqual([]);
    } finally {
      setLang('en');
    }
  }, SIM_BUDGET);

  it('catches the arrow clamped onto the tag in mabel_vent (mutation check)', () => {
    const c = ALL.find(x => x.name.endsWith(' mabel_vent'))!;
    expect(c, 'mabel_vent is played').toBeDefined();
    // the regression: the arrow placed with no tag to keep clear of
    const old: typeof directionSpot = (x, y, atExit, _tag, out) => directionSpot(x, y, atExit, null, out);
    try {
      expect(arrowOnTag(c, 'en', old).join('\n')).toMatch(/the arrow at .* covers/);
    } finally {
      setLang('en');
    }
  });
});
