// Headless flights of the two training shifts (L1, L2) through both flight engines, with the same hand:
// the tutorial `FlightScene` they still play on, and the `DeepFlightScene` they move to at the switch
// (docs/ENGINE-MERGE.md F6). The parity tests of units F1–F5 are built on it; F7 deletes the tutorial half.
import type { FlightAutopilotIntent, GameContext, PointerState, RoomId, SfxName, Vec2 } from '../src/contracts';
import { DeepFlightScene, SPOT_SKIP } from '../src/flight/deep-scene';
import { FlightScene } from '../src/flight/scene';
import { flightLesson } from '../src/flight/views/progression-hint';
import { tr } from '../src/i18n';
import { LEVELS } from '../src/levels/levels';
import { DeepRun } from '../src/levels/run';
import type { EntryDef, TutorialLevelDef } from '../src/levels/types';

export const DT = 1 / 60;

/** The training shifts, in `LEVELS` order (found by their data, not a list of ids). */
export const TRAINING: readonly TutorialLevelDef[] = LEVELS.filter((l): l is TutorialLevelDef => l.kind === 'tutorial');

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
    tutorial: firstPlay,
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
  /** Seconds the engine charges the flight: the tutorial's attempt clock, or the shift clock. */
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

/** The lesson prompt of the tutorial view, as `TutorialFlightView.sync` picks it (the view itself needs a canvas). */
function tutorialPrompt(s: FlightScene): string {
  if (s.state !== 'fly') return '';
  const tutorial = s.ctx.tutorial && s.tutStep < 3;
  const crossing = s.level.id === 'level2' ? s.saucer.y > 940 && s.saucer.y < 1280 : s.ctx.tutorial && s.saucer.y > 1240 && s.saucer.y < 1450;
  if (!tutorial && !crossing) return '';
  const w = tr().flight;
  return crossing ? s.level.id === 'level2' ? tr().lessons.wireGap : tr().lessons.farmVerge
    : s.tutStep === 0 ? w.tutDrag : s.tutStep === 1 ? w.tutRelease : w.tutHold;
}

/** Fly the tutorial engine: `hand` steers while flying; a sighting is tapped away as soon as the card allows. */
export function flyTutorial(level: TutorialLevelDef, hand: (c: Cockpit) => FlightAutopilotIntent, opts: FlyOptions = {}): Flight {
  const heard: Heard[] = [];
  const clock = { frame: 0 };
  const ctx = flightContext(opts.firstPlay, heard, clock);
  const out: Flight = { frames: [], lockedAt: -1, room: null, spotted: 0, heard, seconds: 0 };
  let done = false;
  const scene = new FlightScene({
    ctx, level, spotted: 0,
    onLocked: (r) => { done = true; out.room = r.roomId; out.seconds = r.timeSec; },
    onQuit() { throw new Error('the hand quit the flight'); },
  });
  const cockpit = { get x() { return scene.saucer.x; }, get y() { return scene.saucer.y; }, get vx() { return scene.saucer.vx; }, get vy() { return scene.saucer.vy; }, get camX() { return scene.camX; }, get camY() { return scene.camY; } };
  const wait = Math.round((opts.delay ?? 0) / DT);
  for (let f = 0; f < (opts.limitSec ?? 90) / DT && !done; f++) {
    clock.frame = f;
    if (scene.state === 'fly') press(ctx.pointer, f < wait ? undefined : hand(cockpit));
    else press(ctx.pointer, scene.state === 'spotted' && scene.st > 0.9 && !ctx.pointer.down ? { down: true, x: 270, y: 480 } : undefined);
    ctx.time += DT;
    const was = scene.state;
    scene.update(DT);
    if (was !== 'locking' && scene.state === 'locking') out.lockedAt = f;
    out.frames.push({ x: scene.saucer.x, y: scene.saucer.y, sus: scene.suspicion, state: scene.state, prompt: tutorialPrompt(scene), zib: scene.zibT > 0 ? scene.zibText : '' });
    if (scene.state === 'spotted' && opts.stopOnSpot) break;
  }
  out.spotted = scene.spotted + (scene.state === 'spotted' ? 1 : 0);
  if (!done) out.seconds = scene.time;
  return out;
}

/** Fly the one engine: the level's deep form in a `DeepRun` and a `DeepFlightScene`, as F6 will route it. */
export function flyDeep(level: TutorialLevelDef, hand: (c: Cockpit) => FlightAutopilotIntent, opts: FlyOptions = {}): Flight & { run: DeepRun } {
  const heard: Heard[] = [];
  const clock = { frame: 0 };
  const ctx = flightContext(opts.firstPlay, heard, clock);
  const run = new DeepRun(level.shift, LEVELS.indexOf(level));
  const out: Flight & { run: DeepRun } = { frames: [], lockedAt: -1, room: null, spotted: 0, heard, seconds: 0, run };
  let done = false;
  const scene = new DeepFlightScene({
    ctx, level: level.shift, run,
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
