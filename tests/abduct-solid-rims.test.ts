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
// Rules 8 to 10 (the room's own walls, floors and ceilings, and clear openings: REGRESSIONS A16) sit above `walls`.
// Rules 5 to 7 (decor that looks like a rim: Mabel's flour print) and their mutation checks follow those.
import './pixi-headless';
import { Container, Graphics, Point, Sprite } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { createAbductScene } from '../src/abduct';
import type { HazardState } from '../src/abduct/interior';
import type { Rect, Solid } from '../src/abduct/ragdoll';
import { ROOMS } from '../src/abduct/rooms';
import { SCREEN_SPACE, type Area, type Room, type Sprite as RoomSprite } from '../src/abduct/rooms/layout';
import type { AbductSimulation } from '../src/abduct/simulation';
import { isSolidFurniture } from '../src/abduct/solid-props';
import { FLOUR_PRINT_LABEL } from '../src/abduct/views/birch';
import { WALL_PAINT_LABEL } from '../src/abduct/views/building';
import { RIM_WIDTH, SOLID_RIM_LABEL, SolidRims, hazardRimOwner, isSolidRim, rimInfo, wallRimOwner } from '../src/abduct/views/solid-rim';
import type { GameContext, RoomId } from '../src/contracts';
import { PARTICLE_COLORS, PC } from '../src/core/fx';
import { ParticleView } from '../src/core/gfx/particles';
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
    if (info.owner?.startsWith('wall:')) continue; // laid over the wall paint, not behind a piece of art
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
  for (const owner of rimmed) if (owner.startsWith('wall:')) expected.add(owner); // rules 8-10 (`walls`) check these
  for (const s of expected) if (!rimmed.has(s)) bad.push(`${s} is solid but drawn without the rim`);
  for (const s of rimmed) if (!expected.has(s)) bad.push(`${s} wears the rim but is not a solid obstacle`);
  return bad;
}

/** Where a body can be in the room: the rooms of a building, or the single screen. */
function spaces(room: Room): readonly Area[] {
  return room.interior?.building.rooms ?? [SCREEN_SPACE];
}

/**
 * Rules 8-10, the room's own walls, floors and ceilings (REGRESSIONS A16), read off the solids the simulation really
 * collides with, not off the data the view drew from:
 * 8. every solid is a wall, a piece of furniture or a moving solid: a new kind of solid cannot slip past this guard;
 * 9. every point of a wall face that a body can touch lies on a shown rim, right on the collision edge;
 * 10. no rim and no wall paint lies in open space: an opening is the clear gap between two rimmed ends.
 */
function walls(b: Built): string[] {
  const { sim, room } = b;
  const bad: string[] = [];
  const count = sim.wallCount + (room.masonry?.length ?? 0);
  const furniture = room.furniture.reduce((sum, f) => sum + (f.colliders?.length ?? 1), 0);
  const moving = [...movingSolids(sim).values()].reduce((sum, colliders) => sum + colliders().length, 0);
  if (sim.solids.length !== count + furniture + moving) {
    bad.push(`${sim.solids.length} solids, but ${count} walls + ${furniture} furniture + ${moving} moving: some solid has no rim rule`);
  }
  const solid = sim.solids.slice(0, count) as Rect[];
  const inAny = (areas: readonly Area[], x: number, y: number): boolean => areas.some(a => x > a.x && x < a.x + a.w && y > a.y && y < a.y + a.h);
  const open = (x: number, y: number): boolean => inAny(spaces(room), x, y) && !inAny(solid, x, y);
  const strips: Area[] = [];
  for (const rim of rimsIn(b.scene.view)) {
    if (!rimInfo(rim)?.owner?.startsWith('wall:') || !shown(rim)) continue;
    for (const edge of rim.children) {
      const { minX, minY, maxX, maxY } = worldBounds(edge as Container);
      strips.push({ x: minX, y: minY, w: maxX - minX, h: maxY - minY });
    }
  }
  const missing = new Set<string>();
  let faces = 0;
  solid.forEach((a, i) => {
    const look = (side: string, x: number, y: number, dx: number, dy: number): void => {
      if (!open(x + dx * 8, y + dy * 8)) return;
      faces++;
      // 1 px inside the wall, so the line's outer edge is the edge the body hits
      if (!inAny(strips, x - dx, y - dy)) missing.add(`wall ${i} (${a.x},${a.y} ${a.w}x${a.h}): no rim on its ${side}`);
    };
    for (let x = a.x + 0.5; x < a.x + a.w; x += 4) {
      look('top', x, a.y, 0, -1);
      look('bottom', x, a.y + a.h, 0, 1);
    }
    for (let y = a.y + 0.5; y < a.y + a.h; y += 4) {
      look('left', a.x, y, -1, 0);
      look('right', a.x + a.w, y, 1, 0);
    }
  });
  bad.push(...missing);
  if (faces === 0) bad.push('no wall face to touch: the guard saw nothing');
  for (const s of strips) {
    for (let k = 0.02; k < 1; k += 0.04) {
      const [x, y] = [s.x + s.w * (s.w > s.h ? k : 0.5), s.y + s.h * (s.w > s.h ? 0.5 : k)];
      // the seam where two walls meet belongs to both: look half a pixel to each side of the point
      if (open(x - 0.5, y - 0.5) && open(x + 0.5, y + 0.5)) {
        bad.push(`a wall rim hangs in open space at ${x.toFixed(0)},${y.toFixed(0)}`);
        break;
      }
    }
  }
  const paint = find(b.scene.view, o => o.label === WALL_PAINT_LABEL) as Graphics | undefined;
  if (room.interior && !paint) bad.push('the wall paint has lost its label');
  for (const gap of room.interior?.building.openings ?? []) {
    for (let k = 0.02; k < 1; k += 0.02) {
      for (const off of [-12, -7, -3, -1, 1, 3, 7, 12]) {
        const along = gap.from + (gap.to - gap.from) * k;
        const [x, y] = gap.axis === 'vertical' ? [gap.at + off, along] : [along, gap.at + off];
        if (open(x, y) && paint?.containsPoint(new Point(x, y))) bad.push(`wall paint across the ${gap.trim} opening at ${gap.at}`);
      }
    }
  }
  return [...new Set(bad)];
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
    if (i === SAMPLES.length - 1) bad.push(...inspect(b), ...walls(b));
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

  it('a floor beside an opening drawn without its rim (the reported galley hood)', () => {
    const b = build('marco_skylight', ROOMS.marco_skylight, true);
    runTo(b, 10);
    expect(walls(b)).toEqual([]);
    const i = b.sim.solids.findIndex(s => s.kind === 'rect' && s.y === -1114 && s.x < 584);
    rimOf(b, wallRimOwner(i)).removeFromParent();
    expect(walls(b).join('\n')).toMatch(new RegExp(`wall ${i} .*: no rim on its (top|bottom)`));
  });

  it('a line or paint across an opening, and a chimney wall without its rim', () => {
    const b = build('marco_skylight', ROOMS.marco_skylight, true);
    runTo(b, 10);
    const gap = b.room.interior!.building.openings.find(o => o.at === -1100)!;
    b.scene.view.addChild(new SolidRims().walls([{ x: gap.from, y: gap.at - 4, w: gap.to - gap.from, h: 8 }], spaces(b.room)));
    expect(walls(b).join('\n')).toMatch(/hangs in open space/);
    (find(b.scene.view, o => o.label === WALL_PAINT_LABEL) as Graphics).rect(gap.from, gap.at - 4, gap.to - gap.from, 8).fill('#987ab9');
    b.scene.view.children.at(-1)!.removeFromParent();
    expect(walls(b).join('\n')).toMatch(/wall paint across the vent opening/);
    const farm = build('farm_chimney', ROOMS.farm_chimney, false);
    runTo(farm, 10);
    expect(walls(farm)).toEqual([]);
    rimOf(farm, wallRimOwner(farm.sim.wallCount)).removeFromParent();
    expect(walls(farm).join('\n')).toMatch(/no rim on its left/);
  });

  it('a new kind of solid that no rule knows', () => {
    const b = build('farm_window', ROOMS.farm_window, false);
    runTo(b, 10);
    (b.sim.solids as Solid[]).push({ kind: 'rect', x: 200, y: 400, w: 40, h: 40, vx: 0, vy: 0 });
    expect(walls(b).join('\n')).toMatch(/some solid has no rim rule/);
  });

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

// --- Decor that looks like a rim (REGRESSIONS A3, 2026-11-29 phone report) -------------------------------------
// Mabel's flour print on the bakery bench was drawn as a pale chalk line round a body shape: "what is the white
// outline on the bed?". A pale line round a shape is how solid obstacles are marked, so decor that draws one lies
// about what is solid. Only `SolidRims` may draw that line:
// 5. no room art file draws its own: a closed shape, about the size of the prop, stroked at line weight in a colour
//    close to the rim's (solid props get their rim from `SolidRims`, so a baked-in one would be wrong there too);
// 6. nothing in a room's world layer strokes a closed shape in a rim-like colour outside a `SolidRims` rim (the
//    primitive fallbacks and the decor drawn in code; an open line, like the shine on the soup, is no outline);
// 7. the flour print itself has no line at all, every flour shape is feathered, it stays hidden while Mabel sleeps,
//    and it shows with a puff of flour as she leaves the bench (still, with no puff, under reduced motion).

const ROOM_ART = import.meta.glob('../public/art/room/*.svg', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const RIM_RGB = [0xff, 0xf0, 0xd2] as const;
/**
 * How close (RGB distance) a colour must be to the rim's to pass for it. In an art file: the creams, the warm whites
 * and white. In code only the creams and warm whites: a Graphics stroked pure white is a shape made to be tinted
 * (the mint reticle, a HUD panel), so its stroke colour is not the colour it shows.
 */
const RIM_LIKE_ART = 50;
const RIM_LIKE_CODE = 40;
/** Line weights (logical px) a rim could be mistaken at: thinner is a hair, wider is a body (a lifebuoy's ring). */
const LINE_MIN = 1.5;
const LINE_MAX = 8;
/** A line fainter than this is not a tell. */
const LINE_ALPHA = 0.3;
/** An outline spans at least this share of the art's longer side (lettering and small highlights do not). */
const OUTLINE_SPAN = 0.4;

function rgbOfHex(color: string): [number, number, number] | null {
  let c = color.trim().toLowerCase();
  if (c === 'white') c = '#ffffff';
  if (/^#[0-9a-f]{3}$/.test(c)) c = '#' + [...c.slice(1)].map(x => x + x).join('');
  if (!/^#[0-9a-f]{6}$/.test(c)) return null;
  return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
}

const rimLike = (rgb: readonly number[], within: number): boolean =>
  Math.hypot(rgb[0]! - RIM_RGB[0], rgb[1]! - RIM_RGB[1], rgb[2]! - RIM_RGB[2]) <= within;

/** Width and height of a path's end points (control points left out), and whether every sub-path is closed. */
function pathBox(d: string): { w: number; h: number; closed: boolean } {
  const tokens = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) ?? [];
  const ARGS: Record<string, number> = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 };
  let [x, y, sx, sy] = [0, 0, 0, 0];
  let [minX, minY, maxX, maxY] = [Infinity, Infinity, -Infinity, -Infinity];
  let subs = 0;
  let closes = 0;
  let cmd = '';
  let i = 0;
  const see = (): void => {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  };
  while (i < tokens.length) {
    if (/[a-zA-Z]/.test(tokens[i]!)) cmd = tokens[i++]!;
    const lower = cmd.toLowerCase();
    const n = ARGS[lower];
    if (n === undefined) break;
    if (lower === 'z') {
      closes++;
      x = sx;
      y = sy;
      continue;
    }
    const a = tokens.slice(i, i + n).map(Number);
    if (a.length < n || a.some(Number.isNaN)) break;
    i += n;
    const rel = cmd === lower;
    if (lower === 'h') x = rel ? x + a[0]! : a[0]!;
    else if (lower === 'v') y = rel ? y + a[0]! : a[0]!;
    else {
      x = rel ? x + a[n - 2]! : a[n - 2]!;
      y = rel ? y + a[n - 1]! : a[n - 1]!;
    }
    if (lower === 'm') {
      subs++;
      sx = x;
      sy = y;
      cmd = rel ? 'l' : 'L';
    }
    see();
  }
  return { w: maxX - minX, h: maxY - minY, closed: subs > 0 && closes >= subs };
}

/**
 * Every closed, prop-sized shape in an SVG that is stroked at line weight in a rim-like colour (rule 5). Strokes,
 * widths, opacity and scale are inherited through `<g>`; `defs` (masks, gradients) paint nothing by themselves.
 */
function rimLikeOutlines(svg: string): string[] {
  const view = svg.match(/viewBox="([^"]+)"/)?.[1]?.split(/[\s,]+/).map(Number);
  const longer = view ? Math.max(view[2]!, view[3]!) : 0;
  const bad: string[] = [];
  interface Inherited { stroke?: string; width: number; alpha: number; sx: number; sy: number }
  const stack: Inherited[] = [{ width: 1, alpha: 1, sx: 1, sy: 1 }];
  const attr = (a: string, name: string): string | undefined => a.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`))?.[1];
  for (const tag of svg.replace(/<defs>[\s\S]*?<\/defs>/g, '').matchAll(/<(\/?)([a-zA-Z]+)\b([^>]*?)(\/?)>/g)) {
    const [, end, name, a, selfClosing] = tag as unknown as [string, string, string, string, string];
    if (name !== 'g' && !['path', 'rect', 'ellipse', 'circle', 'polygon'].includes(name)) continue;
    if (end) {
      if (name === 'g' && stack.length > 1) stack.pop();
      continue;
    }
    const up = stack[stack.length - 1]!;
    const scale = attr(a, 'transform')?.match(/scale\(\s*(-?[\d.]+)(?:[\s,]+(-?[\d.]+))?/);
    const own: Inherited = {
      stroke: attr(a, 'stroke') ?? up.stroke,
      width: Number(attr(a, 'stroke-width') ?? up.width),
      alpha: up.alpha * Number(attr(a, 'opacity') ?? 1),
      sx: up.sx * Math.abs(Number(scale?.[1] ?? 1)),
      sy: up.sy * Math.abs(Number(scale?.[2] ?? scale?.[1] ?? 1)),
    };
    if (name === 'g') {
      if (!selfClosing) stack.push(own);
      continue;
    }
    const rgb = own.stroke ? rgbOfHex(own.stroke) : null;
    if (!rgb || !rimLike(rgb, RIM_LIKE_ART)) continue;
    const fixed = attr(a, 'vector-effect') === 'non-scaling-stroke';
    const weight = own.width * (fixed ? 1 : Math.min(own.sx, own.sy));
    const alpha = own.alpha * Number(attr(a, 'stroke-opacity') ?? 1);
    if (weight < LINE_MIN || weight > LINE_MAX || alpha < LINE_ALPHA) continue;
    const num = (n: string): number => Number(attr(a, n) ?? 0);
    const box = name === 'path' ? pathBox(attr(a, 'd') ?? '')
      : name === 'rect' ? { w: num('width'), h: num('height'), closed: true }
        : name === 'polygon' ? { ...pathBox('M' + (attr(a, 'points') ?? '')), closed: true }
          : { w: 2 * num(name === 'circle' ? 'r' : 'rx'), h: 2 * num(name === 'circle' ? 'r' : 'ry'), closed: true };
    if (!box.closed || Math.max(box.w * own.sx, box.h * own.sy) < OUTLINE_SPAN * longer) continue;
    bad.push(`a closed ${name} ${Math.round(box.w * own.sx)}x${Math.round(box.h * own.sy)} stroked ${own.stroke} at ${weight} px`);
  }
  return bad;
}

interface StrokeStyle { color: number; width: number; alpha: number; closed: boolean }

/** Path steps that draw a closed shape. */
const CLOSED_STEPS = new Set(['rect', 'roundRect', 'circle', 'ellipse', 'regularPoly', 'roundPoly', 'roundShape', 'filletRect', 'chamferRect', 'closePath']);

/** The strokes a Graphics draws, with their style and whether the stroked path holds a closed shape. */
function strokesOf(g: Graphics): StrokeStyle[] {
  return g.context.instructions.filter(ins => ins.action === 'stroke').map((ins) => {
    const { style, path } = ins.data as { style: Omit<StrokeStyle, 'closed'>; path: { instructions: { action: string; data: unknown[] }[] } };
    const closed = path.instructions.some(step => CLOSED_STEPS.has(step.action) || (step.action === 'poly' && step.data[1] !== false));
    return { color: style.color, width: style.width, alpha: style.alpha, closed };
  });
}

/** A closed cream line smaller than this (px) is a detail, not the outline of a prop. */
const OUTLINE_MIN = 24;

/** Rule 6: every Graphics in the room's world layer, outside the shared rims, that strokes in a rim-like colour. */
function rimLookalikes(b: Built): string[] {
  const bad: string[] = [];
  const walk = (o: Container, path: string, world: boolean): void => {
    if (o.label === SOLID_RIM_LABEL && isSolidRim(o)) return;
    const here = `${path}/${o.label || o.constructor.name}`;
    if (world && o instanceof Graphics) {
      for (const s of strokesOf(o)) {
        const rgb = [s.color >> 16, (s.color >> 8) & 255, s.color & 255];
        const size = o.getLocalBounds();
        if (s.closed && rimLike(rgb, RIM_LIKE_CODE) && s.width >= LINE_MIN && s.width <= LINE_MAX && s.alpha * o.alpha >= LINE_ALPHA
          && Math.max(size.width, size.height) >= OUTLINE_MIN) {
          bad.push(`${here} strokes #${s.color.toString(16)} at ${s.width} px: only SolidRims draws a cream line round a shape`);
        }
      }
    }
    for (const c of o.children) walk(c as Container, here, world || o.isRenderGroup);
  };
  walk(b.scene.view, '', false);
  return [...new Set(bad)];
}

function find(root: Container, test: (o: Container) => boolean): Container | undefined {
  if (test(root)) return root;
  for (const c of root.children) {
    const hit = find(c as Container, test);
    if (hit) return hit;
  }
  return undefined;
}

const flourPrint = (b: Built): Container => {
  const print = find(b.scene.view, o => o.label === FLOUR_PRINT_LABEL);
  if (!print) throw new Error('no flour print in this room');
  return print;
};

/** Every stroke drawn inside the flour print. */
function printStrokes(print: Container): StrokeStyle[] {
  const out: StrokeStyle[] = [];
  const walk = (o: Container): void => {
    if (o instanceof Graphics) out.push(...strokesOf(o));
    for (const c of o.children) walk(c as Container);
  };
  walk(print);
  return out;
}

/** Flour puffs on screen now: the room's particles in the flour's colour (a bump's stars and dust are others). */
function flourPuffs(b: Built): number {
  const view = find(b.scene.view, o => o instanceof ParticleView);
  const flour = parseInt(PARTICLE_COLORS[PC.paper].slice(1), 16);
  // an empty pool hides the whole view and leaves its sprites as they were
  return view?.visible ? view.children.filter(s => s.alpha > 0 && s.tint === flour).length : 0;
}

/** Play `frames` frames, drawing each one: the view's own clock (particles, fades) only runs on drawn frames. */
function play(b: Built, frames: number): void {
  for (let i = 0; i < frames; i++) runTo(b, b.frame + 1);
}

/** Press on Mabel's chest and draw the beam straight up for `frames` frames, as a thumb would. */
function liftMabel(b: Built, frames: number): void {
  const { pointer } = b.ctx;
  const { body, screenOrigin } = b.sim;
  pointer.x = body.chestX - screenOrigin.x;
  pointer.y = body.chestY - screenOrigin.y;
  pointer.down = true;
  pointer.pressed = true;
  runTo(b, b.frame + 1);
  pointer.pressed = false;
  for (let i = 0; i < frames; i++) {
    pointer.y = Math.max(140, pointer.y - 2);
    runTo(b, b.frame + 1);
  }
}

/** The chalk outline the player reported (public/art/room/bakery_flour_imprint.svg before 2026-11-29), kept as a mutant. */
const CHALK_OUTLINE = '<svg xmlns="http://www.w3.org/2000/svg" width="190" height="64" viewBox="0 0 190 64"><g transform="translate(2 32) scale(1 .5)">'
  + '<path d="M37-9 52-25 42-41 28-52 22-59 13-53 31-33 58-19 102-23 114-23 150-39 172-46 179-33 157-24 127-4 158 12 179 19 176 33 148 29 112 25 60 21 71 39 83 49 74 59 55 45 47 26 37 9A17.5 17.5 0 1 1 37-9Z" '
  + 'fill="#fff4e2" fill-opacity=".28" stroke="#fff7ea" stroke-width="4.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></g></svg>';

const MABEL_ROOMS = Object.keys(ROOMS).filter(id => ROOMS[id as RoomId].human === 'mabel');

describe('decor never looks rimmed: only SolidRims draws a cream line round a shape', () => {
  it('no room art file draws its own rim', () => {
    expect(Object.keys(ROOM_ART).length).toBeGreaterThan(300);
    const bad = Object.entries(ROOM_ART).flatMap(([path, svg]) => rimLikeOutlines(svg).map(line => `${path.replace('../public/art/', '')}: ${line}`));
    expect(bad).toEqual([]);
  });

  it.each(Object.keys(ROOMS).map(id => [id] as const))('room %s strokes nothing in a rim-like colour outside its rims', (id) => {
    const room = ROOMS[id as RoomId];
    const b = build(id, room, Boolean(room.interior));
    runTo(b, 30);
    expect(rimLookalikes(b)).toEqual([]);
    b.scene.dispose?.();
  }, SIM_BUDGET);

  it('the Field Check strokes nothing in a rim-like colour outside its rims', () => {
    const b = build('dave_patio', FIELD_CHECK_ROOM, true, FIELD_CHECK_RULES);
    runTo(b, 30);
    expect(rimLookalikes(b)).toEqual([]);
  });

  it('the flour print art has no line, and every flour shape in it is feathered', () => {
    const svg = ROOM_ART['../public/art/room/bakery_flour_imprint.svg']!;
    expect(svg).toMatch(/viewBox="0 0 190 64"/);
    expect([...svg.matchAll(/\sstroke="([^"]*)"/g)].map(m => m[1]).filter(s => s !== 'none')).toEqual([]);
    expect(svg).toMatch(/<feGaussianBlur /);
    // outside the feathered groups only loose grains are left: under 2 px across each way
    let depth = 0;
    const crisp: string[] = [];
    for (const tag of svg.replace(/<defs>[\s\S]*?<\/defs>/, '').matchAll(/<(\/?)(g|ellipse|circle|rect|path|polygon)\b([^>]*?)\/?>/g)) {
      const [whole, end, name, a] = tag as unknown as [string, string, string, string];
      if (name === 'g') {
        if (end) depth = Math.max(0, depth - 1);
        else if (depth > 0 || /\s(filter|mask)="/.test(a)) depth++;
        continue;
      }
      if (depth > 0) continue;
      const r = Math.max(Number(a.match(/\srx="([^"]+)"/)?.[1] ?? Infinity), Number(a.match(/\sry="([^"]+)"/)?.[1] ?? Infinity));
      if (!(r < 2)) crisp.push(whole);
    }
    expect(crisp).toEqual([]);
  });

  it.each(MABEL_ROOMS.map(id => [id] as const))('%s: the flour print stays hidden while Mabel sleeps and has no line', (id) => {
    const b = build(id, ROOMS[id as RoomId], true);
    const print = flourPrint(b);
    for (const frame of [1, 60, 300, 600]) {
      runTo(b, frame);
      expect(print.visible, `frame ${frame}`).toBe(false);
    }
    expect(flourPuffs(b)).toBe(0);
    expect(printStrokes(print)).toEqual([]);
  }, SIM_BUDGET);

  it.each(MABEL_ROOMS.map(id => [id] as const))('%s: lifting her off the bench puffs flour and shows the print', (id) => {
    const b = build(id, ROOMS[id as RoomId], true);
    const print = flourPrint(b);
    runTo(b, 30);
    liftMabel(b, 45);
    expect(print.visible).toBe(true);
    expect(flourPuffs(b)).toBeGreaterThanOrEqual(8);
    expect(print.alpha).toBeLessThan(1); // it shows through the puff
    play(b, 60);
    b.ctx.pointer.down = false;
    expect(print.alpha).toBe(1);
    // decor: it stays where it lies and is no rim
    expect(rimsIn(print)).toEqual([]);
    expect(rimLookalikes(b)).toEqual([]);
    // the puff is short
    play(b, 60);
    expect(flourPuffs(b)).toBe(0);
    expect(print.visible).toBe(true);
  }, SIM_BUDGET);

  it.each(MABEL_ROOMS.map(id => [id] as const))('%s: reduced motion shows the print at once, with no puff', (id) => {
    const b = build(id, ROOMS[id as RoomId], true);
    b.ctx.reducedMotion = true;
    const print = flourPrint(b);
    runTo(b, 30);
    const { pointer } = b.ctx;
    pointer.x = b.sim.body.chestX - b.sim.screenOrigin.x;
    pointer.y = b.sim.body.chestY - b.sim.screenOrigin.y;
    pointer.down = true;
    pointer.pressed = true;
    runTo(b, b.frame + 1);
    pointer.pressed = false;
    let puffs = 0;
    let shownAt = -1;
    for (let i = 0; i < 45; i++) {
      pointer.y = Math.max(140, pointer.y - 2);
      runTo(b, b.frame + 1);
      puffs = Math.max(puffs, flourPuffs(b));
      if (print.visible && shownAt < 0) {
        shownAt = b.frame;
        // still: there at once, at full strength
        expect(print.alpha).toBe(1);
      }
    }
    expect(shownAt).toBeGreaterThan(0);
    expect(puffs).toBe(0);
  }, SIM_BUDGET);
});

describe('the decor-rim guard catches each break (mutation checks)', () => {
  it('the reported chalk outline', () => {
    expect(rimLikeOutlines(CHALK_OUTLINE).join('\n')).toMatch(/a closed path .* stroked #fff7ea at 4\.5 px/);
  });

  it('a cream line round any decor art, whatever the tag or the group it inherits from', () => {
    const art = (inner: string): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 60">${inner}</svg>`;
    expect(rimLikeOutlines(art('<rect x="4" y="4" width="70" height="50" fill="none" stroke="#fff0d2" stroke-width="3"/>'))).toHaveLength(1);
    expect(rimLikeOutlines(art('<g stroke="#ffedc9" stroke-width="2.5"><ellipse cx="40" cy="30" rx="30" ry="20" fill="#735"/></g>'))).toHaveLength(1);
    expect(rimLikeOutlines(art('<path d="M5 5h60v40h-60z" fill="#234" stroke="#FFF" stroke-width="2"/>'))).toHaveLength(1);
  });

  it('but not a highlight, a letter, a body or an ink outline', () => {
    const art = (inner: string): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 60">${inner}</svg>`;
    // an open highlight stroke
    expect(rimLikeOutlines(art('<path d="M5 5h60" fill="none" stroke="#fff0d2" stroke-width="3"/>'))).toEqual([]);
    // a small closed glyph (lettering on a pennant)
    expect(rimLikeOutlines(art('<ellipse cx="20" cy="20" rx="5" ry="6" fill="none" stroke="#ffedc9" stroke-width="2.6"/>'))).toEqual([]);
    // a thick cream body with its ink line round it (the lifebuoy's ring)
    expect(rimLikeOutlines(art('<ellipse cx="40" cy="30" rx="21" ry="21" fill="none" stroke="#ffedc9" stroke-width="12"/>'))).toEqual([]);
    // the house ink outline
    expect(rimLikeOutlines(art('<rect x="4" y="4" width="70" height="50" fill="#ffedc9" stroke="#1b1433" stroke-width="3"/>'))).toEqual([]);
    // a mask in defs paints nothing
    expect(rimLikeOutlines(art('<defs><mask id="m"><rect width="80" height="60" fill="none" stroke="#fff" stroke-width="3"/></mask></defs>'))).toEqual([]);
  });

  it('decor drawn in code with a cream line round it', () => {
    const b = build('mabel_stockroom', ROOMS.mabel_stockroom, true);
    runTo(b, 10);
    expect(rimLookalikes(b)).toEqual([]);
    const print = flourPrint(b);
    print.parent!.addChild(new Graphics().ellipse(148, 572, 90, 30).stroke({ color: '#fff7ea', width: 4.5 }));
    expect(rimLookalikes(b).join('\n')).toMatch(/strokes #fff7ea at 4\.5 px/);
  });

  it('a line drawn in the flour print fallback', () => {
    const b = build('mabel_stockroom', ROOMS.mabel_stockroom, true);
    runTo(b, 10);
    const print = flourPrint(b);
    expect(printStrokes(print)).toEqual([]);
    print.addChild(new Graphics().circle(0, 0, 20).stroke({ color: '#3a2a3c', width: 2 }));
    expect(printStrokes(print)).toHaveLength(1);
  });

  it('a print that shows with no lift (the hidden check is live)', () => {
    const b = build('mabel_stockroom', ROOMS.mabel_stockroom, true);
    const print = flourPrint(b);
    runTo(b, 2);
    expect(print.visible).toBe(false);
    // the bug shape: lift-off judged from a place the sleeping body is not at
    const { body } = b.sim;
    for (let i = 0; i < body.y.length; i++) body.y[i] = body.y[i]! - 40;
    b.scene.render();
    expect(print.visible).toBe(true);
  });
});
