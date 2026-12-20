// The measures behind tests/abduct-sleeper-rest.test.ts (REGRESSIONS A13): how far a settled sleeper is drawn above
// the furniture it lies on, and where the casual hand's plain lift bonks. Import tests/pixi-headless.ts first.
import type { Container } from 'pixi.js';
import { HumanArt } from '../src/abduct/draw';
import { STEP } from '../src/abduct/ragdoll';
import type { Area, Room } from '../src/abduct/rooms/layout';
import { AbductSimulation } from '../src/abduct/simulation';
import type { GameContext } from '../src/contracts';
import { Silhouette, columnBottom, edgeNear, type Matrix, type Segment } from './art-silhouette';
import { PROFILES, plainLift, rng } from './difficulty/human';

/** The furthest (px) the drawn sleeper may hover above the furniture's painted top. */
export const REST_GAP_MAX = 6;
/** How far (px) from the collider's top the drawn seat edge may be. */
const SEAT_BAND = 30;
/** Columns either side of the pelvis that count as where the sleeper lies or sits. */
const PELVIS_SPAN = 40;
/** How far (px) the pelvis may sink into a seat collider and still sit on it. */
const SEAT_SINK = 3;
const SETTLE_S = 2.5;
const LIFT_SEEDS = [1, 2, 3, 4, 5, 6];
/** Where the plain lift stops: from LIFT_MIN to LIFT_MIN + LIFT_RANGE px up, one height per seed. */
const LIFT_MIN = 60;
const LIFT_RANGE = 100;
/** Slack (px) round a collider for a bonk to count as landing on it. */
const BONK_SLACK = 4;

const context = { time: 0, assets: { get: () => undefined }, reducedMotion: false } as unknown as GameContext;

/** Room furniture and specimen parts, the art this guard measures. */
const SVG = import.meta.glob(['../public/art/room/*.svg', '../public/art/human/*.svg'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const silhouettes = new Map<string, Silhouette | null>();
function silhouette(key: string): Silhouette | null {
  if (!silhouettes.has(key)) {
    const svg = SVG[`../public/art/${key}.svg`];
    silhouettes.set(key, svg ? new Silhouette(svg) : null);
  }
  return silhouettes.get(key)!;
}

const multiply = (m: Matrix, n: Matrix): Matrix => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
];
function local(c: Container): Matrix {
  c.updateLocalTransform();
  const t = c.localTransform;
  return [t.a, t.b, t.c, t.d, t.tx, t.ty];
}

interface Settled {
  sim: AbductSimulation;
  /** Furniture (indices into room.furniture) the body touched in the last half second of the settle. */
  touched: Set<number>;
  /** Each collider of the room's furniture: its furniture index and area. */
  colliders: { furniture: number; area: Area }[];
}

function settle(room: Room): Settled {
  const deep = Boolean(room.interior);
  const sim = new AbductSimulation(room, new Set(), { sfx() {} }, () => 0.5, { hard: deep, wakeFails: deep });
  const owner: number[] = [];
  const colliders: Settled['colliders'] = [];
  let index = sim.wallCount + (room.masonry?.length ?? 0);
  room.furniture.forEach((f, i) => {
    for (const area of f.colliders ?? [f.sprite]) {
      owner[index++] = i;
      colliders.push({ furniture: i, area });
    }
  });
  const touched = new Set<number>();
  const steps = Math.round(SETTLE_S / STEP);
  for (let s = 0; s < steps; s++) {
    sim.update(STEP);
    if (s >= steps - Math.round(0.5 / STEP)) sim.body.touched.forEach((hit, i) => { if (hit && owner[i] !== undefined) touched.add(owner[i]!); });
  }
  return { sim, touched, colliders };
}

/** The specimen as drawn: every bone sprite of `HumanArt`, each part's painted outline in room coordinates. */
function drawnBody(room: Room, sim: AbductSimulation): Segment[] {
  const art = new HumanArt(room.human, context);
  art.sync(sim.body, false, 0);
  const out: Segment[] = [];
  for (const bone of art.root.children as Container[]) {
    const part = silhouette(bone.label);
    const image = (bone.children as Container[]).find(c => c.visible);
    if (!part || !image) throw new Error(`${room.human}: no art outline for ${bone.label}`);
    const box = image.getLocalBounds();
    const fit: Matrix = [(box.maxX - box.minX) / part.width, 0, 0, (box.maxY - box.minY) / part.height, box.minX, box.minY];
    out.push(...part.transformed(multiply(multiply(local(bone), local(image)), fit)));
  }
  return out;
}

export interface Rest {
  /** Art key of the furniture under the pelvis. */
  furniture: string;
  /** Smallest gap (px) between the furniture's drawn seat edge and the drawn body over its seat columns; > 0 hovers. */
  gap: number;
  /** Seat columns measured. */
  columns: number;
  /** The drawn seat edge minus the collider's top (px, median over the seat columns): > 0, the collider sits above the art. */
  seatBelowCollider: number;
  /** The collider's top (px). */
  colliderTop: number;
}

/** Where the settled sleeper lies on furniture, and how far above it it is drawn; null for a sleeper with no drawn outline. */
export function restOf(room: Room): Rest | null {
  const { sim, colliders } = settle(room);
  const { body } = sim;
  const pelvis = body.plan.pelvis;
  if (body.plan.kind !== 'human' || pelvis < 0) {
    // only humans have a drawn outline to measure: a non-human sleeper lying on furniture needs this guard extended
    const resting = colliders.some(({ area }) => Array.from({ length: body.joints }, (_, j) => j).some(j =>
      body.x[j]! >= area.x && body.x[j]! <= area.x + area.w && Math.abs(body.y[j]! + body.radii[j]! - area.y) <= 3));
    if (resting) throw new Error(`${room.human}: a ${body.plan.kind} rests on furniture; teach the sleeper-rest guard its outline`);
    return null;
  }
  const px = body.x[pelvis]!;
  const bottom = body.y[pelvis]! + body.radii[pelvis]!;
  // The seat is the furniture collider nearest under the pelvis. A seated pelvis is often held a few px up by its thighs
  // or by its heels on the next piece, or sits past the seat's end, and a sleeper held up that way may touch no seat at
  // all: matching only a pelvis on a collider top skipped ten rooms without a word, Marco drawn 25 px over his crate
  // among them (REGRESSIONS A13, 2026-11-30). A human sleeper over no furniture is an error, never a skip.
  const seats = colliders.filter(({ area }) => px >= area.x - PELVIS_SPAN && px <= area.x + area.w + PELVIS_SPAN
    && area.y >= bottom - SEAT_SINK && area.y - bottom <= SEAT_BAND);
  const under = seats.sort((a, b) => Math.abs(a.area.y - bottom) - Math.abs(b.area.y - bottom))[0];
  if (!under) throw new Error(`${room.human}: no furniture under the pelvis (${Math.round(px)}, ${Math.round(bottom)}); teach the sleeper-rest guard where it sleeps`);
  const sprite = room.furniture[under.furniture]!.sprite;
  const art = silhouette(sprite.key);
  if (!art) throw new Error(`${sprite.key}: no art to rest on`);
  const top = art.transformed([sprite.w / art.width, 0, 0, sprite.h / art.height, sprite.x, sprite.y]);
  const drawn = drawnBody(room, sim);
  const { area } = under;
  let gap = Infinity;
  let columns = 0;
  const offsets: number[] = [];
  for (let x = Math.ceil(Math.max(area.x, px - PELVIS_SPAN)); x <= Math.min(area.x + area.w, px + PELVIS_SPAN); x++) {
    const seat = edgeNear(top, x, x, area.y, SEAT_BAND);
    const low = columnBottom(drawn, x, x);
    if (!Number.isFinite(seat) || !Number.isFinite(low)) continue;
    columns++;
    gap = Math.min(gap, seat - low);
    offsets.push(seat - area.y);
  }
  offsets.sort((a, b) => a - b);
  const seatBelowCollider = Math.round((offsets[offsets.length >> 1] ?? NaN) * 10) / 10;
  return { furniture: sprite.key, gap: Math.round(gap * 10) / 10, columns, seatBelowCollider, colliderTop: area.y };
}

/** Bonks the casual plain lift lands on the furniture the sleeper touched at rest, over LIFT_SEEDS. */
export function liftBonks(room: Room): { x: number; y: number; rise: number }[] {
  const { touched, colliders } = settle(room);
  const near = colliders.filter(c => touched.has(c.furniture)).map(c => c.area);
  const out: { x: number; y: number; rise: number }[] = [];
  for (const seed of LIFT_SEEDS) {
    const rise = Math.round(LIFT_MIN + rng(seed * 31 + 7)() * LIFT_RANGE);
    for (const bonk of plainLift(room, PROFILES.casual, seed, rise)) {
      if (near.some(a => bonk.x >= a.x - BONK_SLACK && bonk.x <= a.x + a.w + BONK_SLACK && bonk.y >= a.y - BONK_SLACK && bonk.y <= a.y + a.h + BONK_SLACK)) {
        out.push({ ...bonk, rise });
      }
    }
  }
  return out;
}
