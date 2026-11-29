// Headless flights of the two training shifts (L1, L2) on the one engine: their deep form in a `DeepRun` and a
// `DeepFlightScene`, as the game routes them since docs/ENGINE-MERGE.md F6. The tutorial flight it was once compared
// with is gone (F7); tests/flight-tutorial-parity.ts keeps its recorded behaviour as the golden.
import type { FlightAutopilotIntent, GameContext, PointerState, RoomId, SfxName, Vec2 } from '../src/contracts';
import { DeepFlightScene, SPOT_SKIP } from '../src/flight/deep-scene';
import { flightLesson } from '../src/flight/views/progression-hint';
import { LEVELS, isTraining } from '../src/levels/levels';
import { DeepRun } from '../src/levels/run';
import type { DeepMap, EntryDef, LevelDef } from '../src/levels/types';

export const DT = 1 / 60;

/** The training shifts, in `LEVELS` order (found by their data, not a list of ids). */
export const TRAINING: readonly LevelDef[] = LEVELS.filter((l): l is LevelDef => isTraining(l));

/**
 * The safe way to each training ring, as waypoints before the ring: the routes scripts/e2e-playthrough.cjs and the
 * difficulty evaluator fly (scripts/tutorial-approaches.cjs).
 */
export const APPROACHES: Readonly<Partial<Record<RoomId, readonly Vec2[]>>> = {
  farm_chimney: [{ x: 150, y: 1500 }, { x: 150, y: 450 }],
  farm_window: [{ x: 150, y: 1400 }, { x: 150, y: 590 }],
  laundry_skylight: [{ x: 300, y: 1400 }, { x: 300, y: 785 }, { x: 640, y: 785 }],
  laundry_loading: [{ x: 300, y: 1500 }, { x: 300, y: 785 }, { x: 640, y: 785 }, { x: 640, y: 330 }],
};

export interface Heard { name: SfxName; intensity: number | undefined; frame: number }

export function flightContext(firstPlay = false, heard?: Heard[], clock?: { frame: number }): GameContext {
  return {
    pointer: { x: 270, y: 480, down: false, pressed: false, released: false },
    assets: { get: () => undefined },
    audio: { sfx(name: SfxName, intensity?: number) { heard?.push({ name, intensity, frame: clock?.frame ?? 0 }); } },
    upgrades: new Set(),
    firstPlay,
    time: 0,
    reducedMotion: false,
  };
}

export function press(pointer: PointerState, hand?: FlightAutopilotIntent): void {
  const down = hand?.down ?? false;
  pointer.pressed = down && !pointer.down;
  pointer.released = !down && pointer.down;
  pointer.down = down;
  if (hand) {
    pointer.x = hand.x;
    pointer.y = hand.y;
  }
}

/** What both flight scenes show a hand that steers by what is on screen. */
export interface Cockpit {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly camX: number;
  readonly camY: number;
}

/**
 * A steady hand along waypoints, then a hover on the last one: the evaluator's approach hand without lag or
 * tremor. `mode()` names what it is doing ('0', '1'… per waypoint, 'hover'), for a human model to react to.
 */
export function waypointHand(route: readonly Vec2[]): { intent(c: Cockpit): FlightAutopilotIntent; mode(): string; restart(): void } {
  let waypoint = 0;
  let down = true;
  return {
    intent(c) {
      const aim = route[waypoint]!;
      const sx = c.x - c.camX;
      const sy = c.y - c.camY;
      const dx = aim.x - c.x;
      const dy = aim.y - c.y;
      const d = Math.hypot(dx, dy);
      const last = waypoint === route.length - 1;
      const lead = last ? Math.min(170, d * 0.9) : 170;
      const damp = last ? 0.35 : 0.1;
      down = !last || d >= 22;
      const out = { down, x: sx + dx / Math.max(1, d) * lead - c.vx * damp, y: sy + dy / Math.max(1, d) * lead - c.vy * damp };
      if (!last && d < 50) waypoint++;
      return out;
    },
    mode: () => down ? String(waypoint) : 'hover',
    restart() { waypoint = 0; },
  };
}

/** A thumb held straight at one point, as the difficulty beeline holds it (tests/difficulty/beeline.ts). */
export function beelineHand(aim: Vec2): (c: Cockpit) => FlightAutopilotIntent {
  return (c) => {
    const dx = aim.x - c.x;
    const dy = aim.y - c.y;
    const d = Math.hypot(dx, dy);
    const lead = Math.min(180, d * 1.4);
    const damp = d < 130 ? 0.35 : 0.1;
    return {
      down: d > 14 || Math.hypot(c.vx, c.vy) > 65,
      x: c.x - c.camX + dx * lead / Math.max(1, d) - c.vx * damp,
      y: c.y - c.camY + dy * lead / Math.max(1, d) - c.vy * damp,
    };
  };
}

export interface Frame {
  x: number;
  y: number;
  sus: number;
  state: string;
  /** The lesson prompt on screen ('' when none). */
  prompt: string;
  /** Zib's line on screen ('' when none). */
  zib: string;
}

export interface Flight {
  frames: Frame[];
  /** The frame the lock completed (the scene goes to 'locking'), or -1. */
  lockedAt: number;
  /** The room the flight locked onto. */
  room: RoomId | null;
  spotted: number;
  heard: Heard[];
  /** Seconds the shift clock charged the flight. */
  seconds: number;
}

export interface FlyOptions {
  firstPlay?: boolean;
  /** Seconds the saucer idles at the launch before the hand starts. */
  delay?: number;
  limitSec?: number;
  /** Stop at the first sighting instead of tapping the card away. */
  stopOnSpot?: boolean;
}

/** Fly the one engine: the level's deep form in a `DeepRun` and a `DeepFlightScene`, as the game routes it. */
export function flyDeep(level: LevelDef, hand: (c: Cockpit) => FlightAutopilotIntent, opts: FlyOptions = {}): Flight & { run: DeepRun } {
  const heard: Heard[] = [];
  const clock = { frame: 0 };
  const ctx = flightContext(opts.firstPlay, heard, clock);
  const run = new DeepRun(level, LEVELS.indexOf(level));
  const out: Flight & { run: DeepRun } = { frames: [], lockedAt: -1, room: null, spotted: 0, heard, seconds: 0, run };
  let done = false;
  const scene = new DeepFlightScene({
    ctx, level: level, run,
    onLocked: (target, entry) => { done = true; out.room = run.startAbduct(target, entry); },
    onSunrise() { throw new Error('a training shift has no deadline'); },
    onQuit() { throw new Error('the hand quit the flight'); },
  });
  const { sim } = scene;
  const cockpit = { get x() { return sim.saucer.x; }, get y() { return sim.saucer.y; }, get vx() { return sim.saucer.vx; }, get vy() { return sim.saucer.vy; }, get camX() { return sim.camX; }, get camY() { return sim.camY; } };
  const wait = Math.round((opts.delay ?? 0) / DT);
  let prompt = '';
  for (let f = 0; f < (opts.limitSec ?? 90) / DT && !done; f++) {
    clock.frame = f;
    if (scene.state === 'fly') press(ctx.pointer, f < wait ? undefined : hand(cockpit));
    else press(ctx.pointer, scene.state === 'spotted' && scene.st > SPOT_SKIP && !ctx.pointer.down ? { down: true, x: 270, y: 480 } : undefined);
    ctx.time += DT;
    const was = scene.state;
    scene.update(DT);
    if (was !== 'locking' && scene.state === 'locking') out.lockedAt = f;
    prompt = flightLesson(scene, prompt);
    out.frames.push({ x: sim.saucer.x, y: sim.saucer.y, sus: sim.suspicion, state: scene.state, prompt, zib: scene.zibT > 0 ? scene.zibText : '' });
    if (scene.state === 'spotted' && opts.stopOnSpot) break;
  }
  out.spotted = run.spotted;
  out.seconds = run.elapsed;
  return out;
}

/** The waypoints of the safe approach to one ring, ending on the ring. */
export function routeTo(entry: EntryDef): Vec2[] {
  const approach = APPROACHES[entry.roomId];
  if (!approach) throw new Error(`no approach to ${entry.roomId}`);
  return [...approach, { x: entry.x, y: entry.y }];
}

/** A power line's segment (the tutorial flight's `PowerLineDef`). */
export interface Segment { ax: number; ay: number; bx: number; by: number }

/**
 * A training map's parts under the names the tutorial flight gave them (`FlightMap`, gone since G2): the one target's
 * building and rings, and the hazards by kind. For the layout checks written against those names.
 */
export function trainingParts(map: DeepMap) {
  const target = map.targets[0];
  return {
    target: target.building,
    entries: target.entries,
    dogs: map.hazards.flatMap(h => h.type === 'dog' ? [h] : []),
    neons: map.hazards.flatMap(h => h.type === 'neon' ? [h] : []),
    vehicles: map.hazards.flatMap(h => h.type === 'car' ? [h] : []),
    powerLines: map.hazards.flatMap((h): Segment[] => h.type === 'wire' && h.kind === 'power' ? [{ ax: h.ax, ay: h.ay, bx: h.bx, by: h.by }] : []),
  };
}
