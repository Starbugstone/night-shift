// REGRESSIONS A3, drawn: every solid prop in every room wears the shared cream rim (2026-11-28 player report on a
// phone: "is it me or does the tutorial level not have the outline for the obstacles". The L1 bedroom drew its
// shelf, bed and nightstand with no rim: the training-room view (src/abduct/draw.ts `AbductView`) drew furniture
// straight from the art, and only the interior view (`BuildingView`) went through the rim).
//
// Every room in ROOMS (training rooms, Birch Lane, deep rooms) and the Field Check is built headless
// (tests/pixi-headless.ts) and run for a second. In the display tree:
// 1. the rimmed pieces are exactly the room's solid furniture: no solid prop without a rim, no decor with one;
// 2. every rim was made by the shared `SolidRims.wrap` (src/abduct/views/solid-rim.ts), not a look-alike;
// 3. every rim reads at 1x phone size: at least 2 CSS px wide on a 375 px phone, at rest at least 30% opaque,
//    and it sits behind its art, which stays at full strength.
import './pixi-headless';
import { Container, Sprite } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { createAbductScene } from '../src/abduct';
import { ROOMS } from '../src/abduct/rooms';
import type { Room, Sprite as RoomSprite } from '../src/abduct/rooms/layout';
import { isSolidFurniture } from '../src/abduct/solid-props';
import { RIM_WIDTH, SOLID_RIM_LABEL, isSolidRim, rimInfo } from '../src/abduct/views/solid-rim';
import type { GameContext, RoomId } from '../src/contracts';
import { FIELD_CHECK_ROOM, FIELD_CHECK_RULES } from '../src/levels/field-check';

const DT = 1 / 60;
const FRAMES = 60;
/** The phone the game is tuned for is 375 CSS px wide; the logical canvas is 540 wide. */
const PHONE_SCALE = 375 / 540;
const MIN_CSS_WIDTH = 2;
const MIN_REST_ALPHA = 0.3;

const raw = import.meta.glob('../src/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

function context(): GameContext {
  return {
    pointer: { x: 270, y: 480, down: false, pressed: false, released: false },
    assets: { get: () => undefined }, audio: { sfx() {}, speak() {}, hush() {} } as never, upgrades: new Set(),
    reducedMotion: false, tutorial: false, time: 0,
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

function check(id: string, room: Room, deep: boolean, rules = { hard: deep, wakeFails: deep }): string[] {
  const ctx = context();
  const scene = createAbductScene(ctx, { levelId: 'level1', roomId: id as RoomId, rules }, () => {}, room);
  for (let f = 0; f < FRAMES; f++) {
    ctx.time += DT;
    scene.update(DT);
  }
  scene.render();
  const bad: string[] = [];
  const rims = rimsIn(scene.view);
  const rimmed = new Set<string>();
  for (const rim of rims) {
    const info = rimInfo(rim);
    if (!isSolidRim(rim) || !info) {
      bad.push(`a rim not made by SolidRims.wrap (${rim.children.length} children)`);
      continue;
    }
    rimmed.add(where(info.sprite));
    if (info.width * PHONE_SCALE < MIN_CSS_WIDTH) bad.push(`${where(info.sprite)}: rim ${info.width} px is under ${MIN_CSS_WIDTH} CSS px on a phone`);
    if (rim.alpha < MIN_REST_ALPHA) bad.push(`${where(info.sprite)}: rim alpha ${rim.alpha.toFixed(2)} at rest`);
    if (!rim.visible || !rim.renderable || rim.children.length === 0) bad.push(`${where(info.sprite)}: rim hidden or empty`);
    const shape = rim.children[0];
    if (shape instanceof Sprite) {
      const pad = (shape.texture.width - info.sprite.w) / 2;
      if (pad < info.width) bad.push(`${where(info.sprite)}: rim texture pads ${pad} px, under its ${info.width} px width`);
    }
    const parent = rim.parent;
    const art = parent?.children[parent.children.indexOf(rim) + 1];
    if (!art) bad.push(`${where(info.sprite)}: rim has no art in front of it`);
    else if (art.alpha < 1 || !art.visible) bad.push(`${where(info.sprite)}: its art is dimmed or hidden`);
  }
  const solid = room.furniture.filter(f => isSolidFurniture(f, room.furniture)).map(f => where(f.sprite));
  for (const s of solid) if (!rimmed.has(s)) bad.push(`${s} is solid but drawn without the rim`);
  const solidSet = new Set(solid);
  for (const s of rimmed) if (!solidSet.has(s)) bad.push(`${s} wears the rim but is not solid furniture`);
  scene.dispose?.();
  return bad;
}

describe('every solid prop wears the shared cream rim', () => {
  it.each(Object.keys(ROOMS).map(id => [id] as const))('room %s', (id) => {
    const room = ROOMS[id as RoomId];
    expect(check(id, room, Boolean(room.interior))).toEqual([]);
  });

  it('the Field Check', () => {
    expect(check('dave_patio', FIELD_CHECK_ROOM, true, FIELD_CHECK_RULES)).toEqual([]);
  });

  it('both room views draw solids through SolidRims, and nothing else paints a rim', () => {
    const source = (p: string): string => raw[`../${p}`] ?? '';
    expect(source('src/abduct/draw.ts')).toMatch(/this\.rims\.wrap\(/);
    expect(source('src/abduct/views/building.ts')).toMatch(/this\.rims\.wrap\(/);
    const others = Object.entries(raw)
      .filter(([p, text]) => !p.endsWith('/solid-rim.ts') && /[`'"]rim\||\bRIM_REST\b/.test(text))
      .map(([p]) => p);
    expect(others).toEqual([]);
  });

  it('reads at 1x phone size', () => {
    expect(RIM_WIDTH * PHONE_SCALE).toBeGreaterThanOrEqual(MIN_CSS_WIDTH);
  });
});
