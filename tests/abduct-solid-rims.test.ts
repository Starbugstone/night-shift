// REGRESSIONS A3, drawn: every solid obstacle in every room wears the shared cream rim, still or moving. The L1 bedroom
// once drew its furniture with no rim: the training-room view (src/abduct/draw.ts `AbductView`) drew it straight from
// the art, and only the interior view (`BuildingView`) went through the rim. Then (2026-11-29, phone) the swinging
// "No sleeping on duty" sign in laundry_loading had none: moving obstacles (the single-screen fixtures and the deep
// hazards) had been left out.
//
// Every room in ROOMS (training rooms, Birch Lane, deep rooms) and the Field Check is built headless
// (tests/pixi-headless.ts) and run for a second. In the display tree:
// 1. the rimmed pieces are exactly the room's solid obstacles: its solid furniture, its moving fixtures (cart, cat,
//    fan, sign: all collide) and every hazard the simulation made solid (`HazardState.firstSolid`); no solid without
//    a rim, no decor with one;
// 2. every rim was made by the shared `SolidRims` (src/abduct/views/solid-rim.ts), not a look-alike;
// 3. every rim reads at 1x phone size: at least 2 CSS px wide on a 375 px phone, at rest at least 30% opaque,
//    and it sits behind its art, which stays at full strength;
// 4. a moving rim stays on its obstacle: at several moments (the sign pushed into a swing, the cart rolling, patrols,
//    swings, gates and fans on their own clocks) every active collider of a moving solid lies inside one of its rims,
//    and every shown rim holds one of its colliders.
// The mutation checks at the end break each rule on a real room and expect the guard to say so.
import './pixi-headless';
import { Container, Point, Sprite } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { createAbductScene } from '../src/abduct';
import type { HazardState } from '../src/abduct/interior';
import type { Solid } from '../src/abduct/ragdoll';
import { ROOMS } from '../src/abduct/rooms';
import type { Room, Sprite as RoomSprite } from '../src/abduct/rooms/layout';
import type { AbductSimulation } from '../src/abduct/simulation';
import { isSolidFurniture } from '../src/abduct/solid-props';
import { RIM_WIDTH, SOLID_RIM_LABEL, SolidRims, hazardRimOwner, isSolidRim, rimInfo } from '../src/abduct/views/solid-rim';
import type { GameContext, RoomId } from '../src/contracts';
import { FIELD_CHECK_ROOM, FIELD_CHECK_RULES } from '../src/levels/field-check';
import { SIM_BUDGET } from './budget';

const DT = 1 / 60;
/** Moments (frames) at which moving rims are checked against their colliders. */
const SAMPLES = [1, 37, 83, 170, 290, 430] as const;
/** The phone the game is tuned for is 375 CSS px wide; the logical canvas is 540 wide. */
const PHONE_SCALE = 375 / 540;
const MIN_CSS_WIDTH = 2;
const MIN_REST_ALPHA = 0.3;
/** How far (px) a collider's centre may sit outside its rim's bounds (rounding, stroke alignment). */
const SLACK = 2;

const raw = import.meta.glob('../src/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

function context(): GameContext {
  return {
    pointer: { x: 270, y: 480, down: false, pressed: false, released: false },
    assets: { get: () => undefined }, audio: { sfx() {}, speak() {}, hush() {} } as never, upgrades: new Set(),
    reducedMotion: false, firstPlay: false, time: 0,
  };
}

const where = (s: RoomSprite): string => `${s.key} at ${s.x},${s.y}`;

/** Every container in the tree labelled as a rim. */
function rimsIn(root: Container): Container[] {
  const out: Container[] = [];
  const walk = (o: Container): void => {
    if (o.label === SOLID_RIM_LABEL) out.push(o);
    for (const c of o.children) walk(c as Container);
  };
  walk(root);
  return out;
}

/** False when the container or one of its ancestors is hidden. */
function shown(o: Container): boolean {
  for (let c: Container | null = o; c; c = c.parent) if (!c.visible) return false;
  return true;
}

/**
 * The rim's bounds in room (world) coordinates: its local bounds carried up through each ancestor's own transform to
 * the room's world layer (the render group the camera moves), so nothing depends on a render pass.
 */
function worldBounds(rim: Container): { minX: number; minY: number; maxX: number; maxY: number } {
  const local = rim.getLocalBounds();
  const corners = [new Point(local.minX, local.minY), new Point(local.maxX, local.minY), new Point(local.minX, local.maxY), new Point(local.maxX, local.maxY)];
  for (let c: Container | null = rim; c && !c.isRenderGroup; c = c.parent) {
    c.updateLocalTransform();
    for (const p of corners) c.localTransform.apply(p, p);
  }
  const xs = corners.map(p => p.x);
  const ys = corners.map(p => p.y);
  return { minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) };
}

/** Inset (px) of the points taken inside a collider: its art may round its corners. */
const INSET = 4;

/** Points that outline each live collider: corners (inset), a blade's two ends, a disc's rim; none when retracted. */
function outlinePoints(shapes: readonly Solid[]): { x: number; y: number }[][] {
  const out: { x: number; y: number }[][] = [];
  for (const s of shapes) {
    switch (s.kind) {
      case 'rect': {
        if (s.active === false || s.w < 2 * INSET + 1 || s.h < 2 * INSET + 1) break;
        const [l, t, r, b] = [s.x + INSET, s.y + INSET, s.x + s.w - INSET, s.y + s.h - INSET];
        out.push([{ x: l, y: t }, { x: r, y: t }, { x: l, y: b }, { x: r, y: b }]);
        break;
      }
      case 'swingingRect': {
        const cos = Math.cos(s.angle);
        const sin = Math.sin(s.angle);
        const at = (lx: number, ly: number) => ({ x: s.x + lx * cos - ly * sin, y: s.y + lx * sin + ly * cos });
        const hw = s.w / 2 - INSET;
        out.push([at(-hw, INSET), at(hw, INSET), at(-hw, s.h - INSET), at(hw, s.h - INSET)]);
        break;
      }
      case 'circle': {
        const r = s.r * 0.7;
        out.push([{ x: s.x - r, y: s.y }, { x: s.x + r, y: s.y }, { x: s.x, y: s.y - r }, { x: s.x, y: s.y + r }]);
        break;
      }
      case 'blade': {
        const cos = Math.cos(s.angle);
        const sin = Math.sin(s.angle);
        out.push([{ x: s.x + cos * s.from, y: s.y + sin * s.from }, { x: s.x + cos * s.to, y: s.y + sin * s.to }]);
        break;
      }
    }
  }
  return out;
}

/** Each moving solid of the room, by the owner name its rim carries, with its live colliders. */
function movingSolids(sim: AbductSimulation): Map<string, () => readonly Solid[]> {
  const out = new Map<string, () => readonly Solid[]>();
  const { room } = sim;
  if (sim.cart) out.set('fixture:cart', () => [sim.cart!]);
  if (room.cat) out.set('fixture:cat', () => [{ kind: 'rect', ...room.cat!, vx: 0, vy: 0 }]);
  if (room.fan) {
    const { x, y } = room.fan;
    out.set('fixture:fan', () => [{ kind: 'circle', x, y, r: 24, vx: 0, vy: 0 }, ...sim.fanBlades]);
  }
  if (sim.sign) out.set('fixture:sign', () => [sim.sign!]);
  for (const [i, state] of (sim.interior?.hazards ?? []).entries()) {
    if (state.firstSolid >= 0) out.set(hazardRimOwner(i, state.spec), () => (state as HazardState).shapes);
  }
  return out;
}

interface Built {
  ctx: GameContext;
  scene: ReturnType<typeof createAbductScene>;
  sim: AbductSimulation;
  room: Room;
  /** Frames run so far. */
  frame: number;
}

function build(id: string, room: Room, deep: boolean, rules = { hard: deep, wakeFails: deep }): Built {
  const ctx = context();
  const scene = createAbductScene(ctx, { levelId: 'level1', roomId: id as RoomId, rules }, () => {}, room);
  void scene.view; // the view is built on first use: build it now so every render syncs it
  return { ctx, scene, sim: scene.debug, room, frame: 0 };
}

function runTo(b: Built, frame: number): void {
  for (; b.frame < frame; b.frame++) {
    b.ctx.time += DT;
    b.scene.update(DT);
  }
  b.scene.render();
}

/** Rules 1-3 on the tree as it is now. */
function inspect(b: Built): string[] {
  const { scene, room, sim } = b;
  const bad: string[] = [];
  const rimmed = new Set<string>();
  for (const rim of rimsIn(scene.view)) {
    const info = rimInfo(rim);
    if (!isSolidRim(rim) || !info) {
      bad.push(`a rim not made by SolidRims (${rim.children.length} children)`);
      continue;
    }
    const name = info.owner ?? (info.sprite ? where(info.sprite) : '?');
    rimmed.add(name);
    if (info.width * PHONE_SCALE < MIN_CSS_WIDTH) bad.push(`${name}: rim ${info.width} px is under ${MIN_CSS_WIDTH} CSS px on a phone`);
    if (rim.alpha < MIN_REST_ALPHA) bad.push(`${name}: rim alpha ${rim.alpha.toFixed(2)} at rest`);
    if (rim.children.length === 0) bad.push(`${name}: rim is empty`);
    const shape = rim.children[0];
    if (info.sprite && shape instanceof Sprite) {
      const pad = (shape.texture.width - info.sprite.w) / 2;
      if (pad < info.width) bad.push(`${name}: rim texture pads ${pad} px, under its ${info.width} px width`);
    }
    const parent = rim.parent;
    const art = parent?.children[parent.children.indexOf(rim) + 1];
    if (!art) bad.push(`${name}: rim has no art in front of it`);
    else {
      if (art.alpha < 1) bad.push(`${name}: its art is dimmed`);
      // a rim hides only with its obstacle (a retracted gate)
      if (!rim.visible && art.visible) bad.push(`${name}: rim hidden while its art shows`);
      if (rim.visible && !art.visible) bad.push(`${name}: rim shows while its art is hidden`);
    }
  }
  const expected = new Set<string>();
  for (const f of room.furniture) if (isSolidFurniture(f, room.furniture)) expected.add(where(f.sprite));
  for (const owner of movingSolids(sim).keys()) expected.add(owner);
  for (const s of expected) if (!rimmed.has(s)) bad.push(`${s} is solid but drawn without the rim`);
  for (const s of rimmed) if (!expected.has(s)) bad.push(`${s} wears the rim but is not a solid obstacle`);
  return bad;
}

/**
 * Rule 4 on the tree as it is now: each point outlining a moving solid's live colliders lies inside one of its shown
 * rims, and each shown rim holds at least one of them.
 */
/** Every moving solid whose rim the guard saw on screen and checked. */
const tracked = new Set<string>();

function tracking(b: Built, only?: string): string[] {
  const bad: string[] = [];
  const byOwner = new Map<string, Container[]>();
  for (const rim of rimsIn(b.scene.view)) {
    const owner = rimInfo(rim)?.owner;
    if (!owner) continue;
    byOwner.set(owner, [...byOwner.get(owner) ?? [], rim]);
  }
  type Box = ReturnType<typeof worldBounds>;
  const inside = (p: { x: number; y: number }, r: Box): boolean =>
    p.x >= r.minX - SLACK && p.x <= r.maxX + SLACK && p.y >= r.minY - SLACK && p.y <= r.maxY + SLACK;
  for (const [owner, colliders] of movingSolids(b.sim)) {
    if (only && owner !== only) continue;
    // off camera, a deep hazard hides its whole view and skips its sync: nothing on screen to check
    const rims = (byOwner.get(owner) ?? []).filter(shown).map(worldBounds);
    if (rims.length === 0) continue;
    const shapes = outlinePoints(colliders());
    if (shapes.length > 0) tracked.add(`${b.room.human}|${owner}`);
    for (const points of shapes) {
      for (const p of points) {
        if (!rims.some(r => inside(p, r))) {
          bad.push(`${owner} at frame ${b.frame}: collider point ${p.x.toFixed(0)},${p.y.toFixed(0)} is outside its rim`);
        }
      }
    }
    for (const r of rims) {
      if (shapes.length > 0 && !shapes.some(points => points.some(p => inside(p, r)))) {
        bad.push(`${owner} at frame ${b.frame}: a rim at ${r.minX.toFixed(0)},${r.minY.toFixed(0)} holds none of its colliders`);
      }
    }
  }
  return bad;
}

/** Push the sign (when the room has one) so it swings: at rest it would not show a rim that stays behind. */
function push(b: Built, angle: number): void {
  if (b.sim.sign) b.sim.sign.angle = angle;
}

function check(id: string, room: Room, deep: boolean, rules?: { hard: boolean; wakeFails: boolean }): string[] {
  const b = build(id, room, deep, rules);
  const bad: string[] = [];
  for (const [i, frame] of SAMPLES.entries()) {
    runTo(b, frame);
    push(b, [0.45, -0.6, 0.3, -0.2, 0.5, 0][i]!);
    b.scene.render();
    if (i === SAMPLES.length - 1) bad.push(...inspect(b));
    bad.push(...tracking(b));
    if (!b.sim.interior) continue;
    // the camera follows the specimen: point it at each moving solid in turn so its rim is on screen
    const { x: cx, y: cy } = b.sim.camera;
    for (const [owner, colliders] of movingSolids(b.sim)) {
      const first = outlinePoints(colliders())[0];
      if (!first) continue;
      b.sim.camera.x = first.reduce((sum, p) => sum + p.x, 0) / first.length - 270;
      b.sim.camera.y = first.reduce((sum, p) => sum + p.y, 0) / first.length - 470;
      b.scene.render();
      bad.push(...tracking(b, owner));
    }
    b.sim.camera.x = cx;
    b.sim.camera.y = cy;
  }
  b.scene.dispose?.();
  return [...new Set(bad)];
}

describe('every solid obstacle wears the shared cream rim, still or moving', () => {
  it.each(Object.keys(ROOMS).map(id => [id] as const))('room %s', (id) => {
    const room = ROOMS[id as RoomId];
    expect(check(id, room, Boolean(room.interior))).toEqual([]);
  }, SIM_BUDGET);

  it('the Field Check', () => {
    expect(check('dave_patio', FIELD_CHECK_ROOM, true, FIELD_CHECK_RULES)).toEqual([]);
  });

  it('checks every moving solid of every room on screen', () => {
    const owners = new Set<string>();
    for (const [id, room] of Object.entries(ROOMS)) {
      for (const owner of movingSolids(build(id, room, Boolean(room.interior)).sim).keys()) owners.add(`${room.human}|${owner}`);
    }
    for (const [id, room] of Object.entries(ROOMS)) check(id, room, Boolean(room.interior));
    expect([...owners].filter(o => o.includes('fixture:'))).toHaveLength(4);
    expect(owners.size).toBeGreaterThan(80);
    expect([...owners].filter(o => !tracked.has(o))).toEqual([]);
  }, SIM_BUDGET);

  it('both room stages and the hazards draw solids through SolidRims, and nothing else paints a rim', () => {
    const source = (p: string): string => raw[`../${p}`] ?? '';
    expect(source('src/abduct/views/single-screen.ts')).toMatch(/this\.rims\.wrap\(/);
    expect(source('src/abduct/views/single-screen.ts')).toMatch(/rims\.wrap\(art\(ctx, key, -w \/ 2/);
    expect(source('src/abduct/views/building.ts')).toMatch(/this\.rims\.wrap\(/);
    expect(source('src/abduct/views/hazards.ts')).toMatch(/rims\.(wrap|outline|frame)\(/);
    const others = Object.entries(raw)
      .filter(([p, text]) => !p.endsWith('/solid-rim.ts') && /[`'"]rim\||\bRIM_REST\b|\bRIM\b.*#fff0d2/.test(text))
      .map(([p]) => p);
    expect(others).toEqual([]);
  });

  it('reads at 1x phone size', () => {
    expect(RIM_WIDTH * PHONE_SCALE).toBeGreaterThanOrEqual(MIN_CSS_WIDTH);
  });
});

describe('the rim guard catches each break (mutation checks)', () => {
  function rimOf(b: Built, owner: string): Container {
    const rim = rimsIn(b.scene.view).find(r => rimInfo(r)?.owner === owner);
    if (!rim) throw new Error(`no rim for ${owner}`);
    return rim;
  }

  it('a moving obstacle drawn without its rim (the reported sign)', () => {
    const b = build('laundry_loading', ROOMS.laundry_loading, false);
    runTo(b, 10);
    rimOf(b, 'fixture:sign').removeFromParent();
    expect(inspect(b)).toContain('fixture:sign is solid but drawn without the rim');
  });

  it('a deep hazard drawn without its rim', () => {
    const b = build('dave_roof', ROOMS.dave_roof, true);
    runTo(b, 10);
    const hazards = b.sim.interior!.hazards;
    const i = hazards.findIndex(h => h.spec.kind === 'patrol');
    const owner = hazardRimOwner(i, hazards[i]!.spec);
    rimOf(b, owner).removeFromParent();
    expect(inspect(b)).toContain(`${owner} is solid but drawn without the rim`);
  });

  it('a rim left behind at the rest pose while the sign swings', () => {
    const b = build('laundry_loading', ROOMS.laundry_loading, false);
    runTo(b, 10);
    expect(tracking(b)).toEqual([]);
    // the bug shape: the rim drawn once in room space at the rest pose, not inside the container that swings the sign
    const rim = rimOf(b, 'fixture:sign');
    const sign = b.room.sign!;
    const still = new Container();
    still.position.set(sign.x + sign.w / 2, sign.y);
    rim.parent!.parent!.parent!.addChild(still);
    still.addChild(rim);
    push(b, 0.6);
    b.scene.render();
    expect(tracking(b).join('\n')).toMatch(/fixture:sign at frame 10: collider point .* is outside its rim/);
  });

  it('a rim that does not follow a sliding gate', () => {
    const b = build('dave_roof', ROOMS.dave_roof, true);
    const hazards = b.sim.interior!.hazards;
    const i = hazards.findIndex(h => h.spec.kind === 'gate' && !h.spec.hinged);
    const gate = hazards[i]!;
    const area = gate.spec.kind === 'gate' ? gate.spec.area : undefined!;
    const owner = hazardRimOwner(i, gate.spec);
    let clean = 0;
    let caught = '';
    for (let f = 10; f < 900 && !caught; f += 15) {
      runTo(b, f);
      // look at the gate (the camera follows the specimen, who stays in bed)
      b.sim.camera.x = area.x + area.w / 2 - 270;
      b.sim.camera.y = area.y + area.h / 2 - 470;
      b.scene.render();
      const rim = rimOf(b, owner);
      if (!shown(rim)) continue;
      if (tracking(b).some(line => line.startsWith(owner))) throw new Error('the gate rim is off before the mutation');
      clean++;
      // the bug shape: a rim one span beside the panel (left at the gate's open position)
      rim.x = area.w + 40;
      caught = tracking(b).find(line => line.startsWith(owner)) ?? '';
      rim.x = 0;
    }
    expect(clean).toBeGreaterThan(0);
    expect(caught).toMatch(/outside its rim|holds none of its colliders/);
  });

  it('decor that wears a rim', () => {
    const b = build('mabel_stockroom', ROOMS.mabel_stockroom, true);
    runTo(b, 10);
    const decor = b.room.interior!.building.rooms.flatMap(r => r.decor)[0]!;
    b.scene.view.addChild(new SolidRims().wrap(new Container(), decor, [decor]));
    expect(inspect(b)).toContain(`${where(decor)} wears the rim but is not a solid obstacle`);
  });

  it('a rim that is not the shared one', () => {
    const b = build('farm_window', ROOMS.farm_window, false);
    runTo(b, 10);
    const fake = new Container();
    fake.label = SOLID_RIM_LABEL;
    b.scene.view.addChild(fake);
    expect(inspect(b).join('\n')).toMatch(/a rim not made by SolidRims/);
  });
});
