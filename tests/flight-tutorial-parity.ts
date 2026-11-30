// The F6 parity harness (docs/ENGINE-MERGE.md, "F6. The switch"): what the L1 and L2 flights do today, recorded
// through a small engine adapter so the same scripts can fly the deep engine after the switch.
//
// `recordParity(engine)` flies fixed pointer scripts on both tutorial levels and returns a record: the rings and
// hunt marks, the hazards over time, and for each script the saucer trace, the fuse, sightings, bumps and their
// sparks, the pickup, the lock timing, the sounds and the screen text (lesson prompt and Zib's bubble, read from
// the real view, as keys into the i18n tables). `diffParity(golden, actual)` compares two records and allows only
// the differences in ALLOWED_DIFFS, the user's Q2-Q8 picks; everything else is a violation.
//
// The golden (tests/fixtures/flight-tutorial-parity.json.gz) was recorded from the tutorial `FlightScene` at preprod
// 4dd9bcc. Since F6 `PARITY_ENGINE` flies the one engine (`DEEP_ENGINE`: `DeepRun` + `DeepFlightScene`); F7 deleted the
// tutorial flight, so the golden can no longer be recorded again and stays the reference.
// Import tests/pixi-headless.ts before this module (the screen reader builds the real view).
import type { Container, ContainerChild } from 'pixi.js';
import { ROOMS } from '../src/abduct/rooms';
import type { GameContext, PointerState, RoomId, SfxName, Vec2 } from '../src/contracts';
import { P_STAR, type Particles } from '../src/core/fx';
import { Paragraph } from '../src/core/gfx/text';
import type { HuntTarget } from '../src/flight/hunt';
import { DeepFlightScene } from '../src/flight/deep-scene';
import type { CarHazard } from '../src/flight/hazards';
import { ZIB_BUBBLE } from '../src/flight/views/overlays';
import { en } from '../src/i18n/en';
import { fr } from '../src/i18n/fr';
import { setLang, type Lang } from '../src/i18n';
import { LEVELS, isTraining } from '../src/levels/levels';
import { DeepRun } from '../src/levels/run';
import type { LevelDef } from '../src/levels/types';
import { HUD_ROW } from '../src/ui/hud';
import { HudPrompt } from '../src/ui/views/hud';

export const DT = 1 / 60;
/** Frames: every saucer trace sample, every hazard sample. */
const TRACE_EVERY = 15;
const HAZARD_EVERY = 15;
const HAZARD_SECONDS = 60;
const MAX_SECONDS = 120;
/** The SPOTTED card waits for a tap; the scripts tap 3.4 s in, as the difficulty evaluator does. */
const TAP_AFTER = 3.4;
const RETRY_TAP = { x: 270, y: 480 };
const QUIT = { x: 14 + 32, y: HUD_ROW.y + HUD_ROW.h / 2 };

export const PARITY_LEVELS = ['level1', 'level2'] as const;
export type ParityLevelId = (typeof PARITY_LEVELS)[number];

// ------------------------------------------------------------------------------------------- the adapter

export type ParityPhase = 'fly' | 'spotted' | 'locking';

/** One car's state: position, heading, cone origin, cone angle, half-angle and range. */
export type CarSample = [x: number, y: number, heading: number, ox: number, oy: number, cone: number, half: number, range: number];

export interface HazardSample {
  cars: CarSample[];
  /** Each dog's bark radius. */
  dogs: number[];
  /** Each neon sign: 1 while it scrambles steering. */
  neons: number[];
}

/** What a flight engine shows the parity scripts. One per engine; nothing here names a scene class. */
export interface ParityFlight {
  update(dt: number): void;
  readonly phase: ParityPhase;
  readonly saucer: { x: number; y: number; vx: number; vy: number };
  readonly camX: number;
  readonly camY: number;
  /** The fuse, 0..1. */
  readonly suspicion: number;
  /** Ring being locked (-1: none) and its fill, 0..1. */
  readonly lockRing: number;
  readonly lockFraction: number;
  rings(): { roomId: RoomId; x: number; y: number }[];
  hazards(): HazardSample;
  /** Where the hunt marker points (a ring or the pickup), and what it shows. */
  huntPosition(): Vec2 | undefined;
  huntMark(): unknown;
  /** The town pickup's id once caught. */
  collected(): string | undefined;
  /** World particle pool the bump sparks go to. */
  readonly fx: Particles;
  /** The view's display tree, synced by render(): the screen reader walks it. */
  readonly view: Container;
  render(): void;
  dispose(): void;
}

export interface ParityHooks {
  onLocked(result: { roomId: RoomId; timeSec: number }): void;
  onQuit(): void;
}

export type ParityEngine = (level: LevelDef, ctx: GameContext, hooks: ParityHooks) => ParityFlight;

/**
 * The one engine (F6): the level's deep form in a `DeepRun` and a `DeepFlightScene`, as `Game.toFlight` routes it.
 * The hazards are read from the `HazardField` the detectors use, not recomputed.
 */
export const DEEP_ENGINE: ParityEngine = (level, ctx, hooks) => {
  const shift = level;
  const run = new DeepRun(shift, LEVELS.indexOf(level));
  const scene = new DeepFlightScene({
    ctx, level: shift, run,
    onLocked: (target, entry) => hooks.onLocked({ roomId: shift.map.targets[target]!.entries[entry]!.roomId, timeSec: run.elapsed }),
    onSunrise() { throw new Error(`${level.id}: a training shift has no deadline`); },
    onQuit: () => hooks.onQuit(),
  });
  const { sim } = scene;
  const field = sim.field;
  const index = (type: string): number[] => field.defs.flatMap((d, i) => (d.type === type ? [i] : []));
  const cars = index('car');
  const dogs = index('dog');
  const neons = index('neon');
  return {
    update: (dt) => scene.update(dt),
    get phase() { return scene.state; },
    get saucer() { return sim.saucer; },
    get camX() { return sim.camX; },
    get camY() { return sim.camY; },
    get suspicion() { return sim.suspicion; },
    get lockRing() { return sim.lock.ring; },
    get lockFraction() { return sim.lock.fraction; },
    rings: () => sim.rings.map((r, i) => {
      const ref = sim.ringRef[i]!;
      return { roomId: shift.map.targets[ref.target]!.entries[ref.entry]!.roomId, x: r.x, y: r.y };
    }),
    hazards: () => ({
      cars: cars.map(i => {
        const c = field.cars[i]![0]!;
        const d = field.defs[i] as CarHazard;
        return [c.x, c.y, c.heading, c.ox, c.oy, c.cone, d.coneHalf, d.coneRange];
      }),
      dogs: dogs.map(i => field.a[i]!),
      neons: neons.map(i => field.on[i]!),
    }),
    huntPosition: () => scene.huntPosition,
    huntMark: () => scene.huntMark,
    collected: () => sim.collectible?.collectedId,
    fx: scene.fx,
    get view() { return scene.view; },
    render: () => scene.render(),
    dispose: () => scene.dispose(),
  };
};

/** The engine the parity test flies: the one engine since F6. */
export const PARITY_ENGINE: ParityEngine = DEEP_ENGINE;

// ------------------------------------------------------------------------------------------- the screen reader

type Table = Record<string, unknown>;

/**
 * Every string leaf of the sections the flight shows, keyed by its text with spaces removed (wrapping adds breaks).
 * The first path wins, so a tutorial line that the deep pool repeats word for word reads as the tutorial line.
 */
function textKeys(): Map<string, string> {
  const out = new Map<string, string>();
  const walk = (node: unknown, path: string): void => {
    if (typeof node === 'string') {
      const k = squeeze(node);
      if (!out.has(k)) out.set(k, path);
    } else if (node && typeof node === 'object') for (const [k, v] of Object.entries(node as Table)) walk(v, `${path}.${k}`);
  };
  for (const strings of [en, fr] as unknown as Table[]) {
    const humor = strings.humor as Table;
    walk(strings.lessons, 'lessons');
    walk(strings.flight, 'flight');
    walk(humor.zib, 'humor.zib');
    walk(strings.easterEggs, 'easterEggs');
    walk(humor, 'humor');
  }
  return out;
}

/** The text with spaces dropped and curly quotes made straight (the labels set French typography). */
const squeeze = (s: string): string => s.replace(/\s+/g, '').replace(/[\u2018\u2019]/g, "'");

let KEYS: Map<string, string> | undefined;
function keyOfText(text: string): string {
  KEYS ??= textKeys();
  return KEYS.get(squeeze(text)) ?? `?:${text.replace(/\s+/g, ' ')}`;
}

const shown = (o: ContainerChild): boolean => {
  for (let c: Container | null = o as Container; c; c = c.parent) if (!c.visible) return false;
  return true;
};

/** The lesson prompt and Zib's line on screen, as i18n keys ('' when none shows). */
function readScreen(root: Container): { lesson: string; zib: string } {
  let lesson = '';
  let zib = '';
  const walk = (o: ContainerChild, inZib: boolean): void => {
    if (!o.visible) return;
    if (o instanceof HudPrompt) {
      const caption = (o as unknown as { caption: { text: string } }).caption.text;
      if (caption && shown(o)) lesson ||= keyOfText(caption);
      return;
    }
    const zibHere = inZib || o.label === ZIB_BUBBLE;
    if (zibHere && o instanceof Paragraph && o.text && shown(o)) zib ||= keyOfText(o.text);
    for (const c of (o as Container).children ?? []) walk(c, zibHere);
  };
  walk(root, false);
  return { lesson, zib };
}

// ------------------------------------------------------------------------------------------- the record

/** [frame, x, y, fuse]: every TRACE_EVERY frames while the engine runs. */
export type TracePoint = [frame: number, x: number, y: number, fuse: number];
/** [frame, x, y, spark x, spark y]: a bump into a power line, with the centre of the fresh bump stars. */
export type Bump = [frame: number, x: number, y: number, sx: number, sy: number];
/** [from frame, lesson key, Zib key]: a run of frames that show the same text. */
export type TextRun = [from: number, lesson: string, zib: string];

export interface RunRecord {
  end: 'locked' | 'spotted' | 'quit' | 'timeout';
  /** Frame the run ended. */
  endFrame: number;
  locked?: { roomId: RoomId; timeSec: number };
  /** First frame over a ring, the frame the lock filled (phase → locking), the frame onLocked fired. */
  lock?: { over: number; full: number; done: number };
  /** [frame, x, y] of each sighting. */
  sightings: [number, number, number][];
  bumps: Bump[];
  collected?: [id: string, frame: number];
  /** Highest fuse before the first sighting (1 when spotted). */
  peak: number;
  trace: TracePoint[];
  /** [frame, name] of each sound. */
  sfx: [number, SfxName][];
  text: TextRun[];
}

export interface LevelRecord {
  start: Vec2;
  rings: { roomId: RoomId; x: number; y: number }[];
  collectible: { id: string; x: number; y: number } | null;
  /** Hunt marker per hunted thing: `souvenir:<room>` or `town:<id>`. */
  hunts: Record<string, { at: Vec2 | null; mark: unknown }>;
  /** Hazards from a cold start with no input, every HAZARD_EVERY frames for HAZARD_SECONDS. */
  hazards: HazardSample[];
  runs: Record<string, RunRecord>;
}

export interface ParityRecord {
  /** Where the golden was recorded. */
  recordedAt: string;
  lang: Lang;
  levels: Record<ParityLevelId, LevelRecord>;
  /** The same text scripts in French: Zib's lines hold for the reading time of their own language. */
  french?: Record<ParityLevelId, Record<string, TextRun[]>>;
}

const r1 = (v: number): number => Math.round(v * 10) / 10;
const r2 = (v: number): number => Math.round(v * 100) / 100;
const r3 = (v: number): number => Math.round(v * 1000) / 1000;

function context(firstPlay: boolean, reducedMotion: boolean, sfx: [number, SfxName][], frame: () => number, hunt?: HuntTarget): GameContext {
  return {
    pointer: { x: 270, y: 480, down: false, pressed: false, released: false },
    assets: { get: () => undefined },
    audio: { sfx: (name) => { sfx.push([frame(), name]); }, speak() {}, hush() {} },
    upgrades: new Set(),
    firstPlay,
    time: 0,
    reducedMotion,
    ...(hunt ? { hunt } : {}),
  };
}

function press(p: PointerState, down: boolean, x = p.x, y = p.y): void {
  p.pressed = down && !p.down;
  p.released = !down && p.down;
  p.down = down;
  p.x = x;
  p.y = y;
}

/** A pointer script: where the finger is this frame (null: lifted). */
type Driver = (f: ParityFlight, frame: number, run: DriverState) => { x: number; y: number } | null;
interface DriverState {
  /** Frames since the SPOTTED card opened (-1: flying). */
  spottedFor: number;
  sightings: number;
  collected: boolean;
}

interface Waypoint { x: number; y: number; hover?: 'pickup' | 'spot' }

/** The e2e approach steering (scripts/e2e-playthrough.cjs `fly`), per frame and with a perfect hand. */
function routeDriver(route: readonly Waypoint[]): Driver {
  let wp = 0;
  return (f, _frame, run) => {
    if (f.phase === 'spotted') {
      wp = 0;
      return run.spottedFor >= TAP_AFTER / DT ? RETRY_TAP : null;
    }
    // after a sighting, the route starts again without its spotting detour
    while (wp < route.length - 1 && route[wp]!.hover === 'spot' && run.sightings > 0) wp++;
    while (wp < route.length - 1 && route[wp]!.hover === 'pickup' && run.collected) wp++;
    const s = f.saucer;
    const aim = route[wp]!;
    const dx = aim.x - s.x;
    const dy = aim.y - s.y;
    const d = Math.hypot(dx, dy);
    const hover = wp === route.length - 1 || aim.hover !== undefined;
    if (!hover && d < 50) wp++;
    if (hover && d < 22) return null;
    const lead = hover ? Math.min(170, d * 0.9) : 170;
    const damp = hover ? 0.35 : 0.1;
    return {
      x: s.x - f.camX + (dx / Math.max(1, d)) * lead - s.vx * damp,
      y: s.y - f.camY + (dy / Math.max(1, d)) * lead - s.vy * damp,
    };
  };
}

/** The difficulty evaluator's straight hold at a ring (tests/difficulty/beeline.ts), after `delay` s of no input. */
function beelineDriver(ring: Vec2, delay: number): Driver {
  return (f, frame) => {
    if (frame < delay / DT || f.phase !== 'fly') return null;
    const { x, y, vx, vy } = f.saucer;
    const dx = ring.x - x;
    const dy = ring.y - y;
    const d = Math.hypot(dx, dy);
    if (!(d > 14 || Math.hypot(vx, vy) > 65)) return null;
    const lead = Math.min(180, d * 1.4);
    return {
      x: x - f.camX + (dx * lead) / Math.max(1, d) - vx * (d < 130 ? 0.35 : 0.1),
      y: y - f.camY + (dy * lead) / Math.max(1, d) - vy * (d < 130 ? 0.35 : 0.1),
    };
  };
}

/** A thumb held at a fixed offset from the saucer: a straight line until something stops it. */
function straightDriver(dx: number, dy: number): Driver {
  return (f) => (f.phase === 'fly' ? { x: f.saucer.x - f.camX + dx, y: f.saucer.y - f.camY + dy } : null);
}

interface Script {
  driver: () => Driver;
  firstPlay?: boolean;
  reducedMotion?: boolean;
  hunt?: HuntTarget;
  /** Stop at the first sighting (the straight lines): what follows is the restart rule, Q2. */
  stopAtSighting?: boolean;
  /** Tap the quit button as the lock fills. */
  quitWhileLocking?: boolean;
  /** Read the screen text (the view is built and synced every frame). */
  text?: boolean;
  seconds?: number;
}

function fly(engine: ParityEngine, level: LevelDef, script: Script): RunRecord {
  let frame = 0;
  const sfx: [number, SfxName][] = [];
  const ctx = context(script.firstPlay ?? false, script.reducedMotion ?? false, sfx, () => frame, script.hunt);
  let locked: RunRecord['locked'];
  let quit = false;
  const f = engine(level, ctx, {
    onLocked: (r) => { locked ??= { roomId: r.roomId, timeSec: r3(r.timeSec) }; },
    onQuit: () => { quit = true; },
  });
  const driver = script.driver();
  const run: DriverState = { spottedFor: -1, sightings: 0, collected: false };
  const out: RunRecord = { end: 'timeout', endFrame: 0, sightings: [], bumps: [], peak: 0, trace: [], sfx, text: [] };
  const lock: Partial<NonNullable<RunRecord['lock']>> = {};
  let quitStep = -1;
  const limit = (script.seconds ?? MAX_SECONDS) / DT;
  try {
    for (frame = 1; frame <= limit; frame++) {
      const before = f.phase;
      let hand = driver(f, frame, run);
      // quit as the lock fills: lift the finger, press the quit button, let go on it
      if (script.quitWhileLocking && before === 'locking') hand = ++quitStep === 1 ? QUIT : null;
      if (quitStep === 2) press(ctx.pointer, false, QUIT.x, QUIT.y);
      else press(ctx.pointer, hand !== null, hand?.x, hand?.y);
      const bonks = sfx.length;
      ctx.time += DT;
      f.update(DT);
      const s = f.saucer;
      if (sfx.slice(bonks).some(([, n]) => n === 'bonk')) {
        let sx = 0, sy = 0, n = 0;
        const fx = f.fx;
        for (let i = 0; i < fx.cap; i++) {
          if (fx.kind[i] === P_STAR && fx.life[i]! > 0 && fx.life[i] === fx.span[i]) { sx += fx.x[i]!; sy += fx.y[i]!; n++; }
        }
        out.bumps.push([frame, r1(s.x), r1(s.y), n ? r1(sx / n) : NaN, n ? r1(sy / n) : NaN]);
      }
      if (f.phase === 'spotted' && before !== 'spotted') {
        out.sightings.push([frame, r1(s.x), r1(s.y)]);
        run.sightings++;
        run.spottedFor = 0;
      } else if (f.phase === 'spotted') run.spottedFor++;
      else run.spottedFor = -1;
      if (!run.sightings) out.peak = Math.max(out.peak, r3(f.suspicion));
      if (f.lockRing >= 0 && f.lockFraction > 0 && lock.over === undefined) lock.over = frame;
      if (f.lockRing < 0) delete lock.over;
      if (f.phase === 'locking' && before !== 'locking') lock.full = frame;
      const got = f.collected();
      if (got && !out.collected) { out.collected = [got, frame]; run.collected = true; }
      if (frame % TRACE_EVERY === 0) out.trace.push([frame, r1(s.x), r1(s.y), r3(f.suspicion)]);
      if (script.text) {
        f.render();
        const { lesson, zib } = readScreen(f.view);
        const last = out.text[out.text.length - 1];
        if (!last || last[1] !== lesson || last[2] !== zib) out.text.push([frame, lesson, zib]);
      }
      if (locked) { out.end = 'locked'; out.locked = locked; lock.done = frame; break; }
      if (quit) { out.end = 'quit'; break; }
      if (script.stopAtSighting && run.sightings) { out.end = 'spotted'; break; }
    }
  } finally {
    f.dispose();
  }
  out.endFrame = Math.min(frame, limit);
  if (lock.over !== undefined && lock.full !== undefined) out.lock = { over: lock.over, full: lock.full, done: lock.done ?? -1 };
  if (!out.collected) delete out.collected;
  return out;
}

const tutorial = (id: ParityLevelId): LevelDef => {
  const level = LEVELS.find(l => l.id === id);
  if (!level || !isTraining(level)) throw new Error(`${id} is not a tutorial level`);
  return level;
};

/** The e2e approaches (scripts/tutorial-approaches.cjs, tests/difficulty/stars.ts APPROACHES). */
const APPROACHES: Record<string, Waypoint[]> = {
  farm_chimney: [{ x: 150, y: 1500 }, { x: 150, y: 450 }],
  farm_window: [{ x: 150, y: 1400 }, { x: 150, y: 590 }],
  laundry_skylight: [{ x: 300, y: 1400 }, { x: 300, y: 785 }, { x: 640, y: 785 }],
  laundry_loading: [{ x: 300, y: 1500 }, { x: 300, y: 785 }, { x: 640, y: 785 }, { x: 640, y: 330 }],
};

export const BEELINE_DELAYS = [0, 2.5, 5, 8] as const;

/** Every script flown on one level, by name. */
function scripts(level: LevelDef): Record<string, Script> {
  const out: Record<string, Script> = {};
  const entries = level.map.targets.flatMap((t) => t.entries);
  const route = (room: RoomId): Waypoint[] => [...APPROACHES[room]!, entries.find(e => e.roomId === room)!];
  const recommended = entries.find(e => e.recommended) ?? entries[0]!;
  for (const e of entries) {
    for (const delay of BEELINE_DELAYS) out[`beeline:${e.roomId}@${delay}`] = { driver: () => beelineDriver(e, delay), stopAtSighting: true, text: true, seconds: 60 };
    out[`route:${e.roomId}`] = { driver: () => routeDriver(route(e.roomId)), text: true };
    out[`route-first:${e.roomId}`] = { driver: () => routeDriver(route(e.roomId)), firstPlay: true, text: true };
    out[`route-reduced:${e.roomId}`] = { driver: () => routeDriver(route(e.roomId)), reducedMotion: true };
  }
  out['straight:north'] = { driver: () => straightDriver(0, -170), stopAtSighting: true, text: true, seconds: 30 };
  out['straight:northwest'] = { driver: () => straightDriver(-120, -120), stopAtSighting: true, text: true, seconds: 30 };
  out['straight:northeast'] = { driver: () => straightDriver(120, -120), stopAtSighting: true, text: true, seconds: 30 };
  // fly onto the dog and sit there until spotted, take the card, then fly the recommended route
  const dog = level.map.hazards.find(h => h.type === 'dog')!;
  out['spotted'] = { driver: () => routeDriver([{ x: dog.x, y: dog.y, hover: 'spot' }, ...route(recommended.roomId)]), firstPlay: level.id === 'level1', text: true };
  out['quit-locking'] = { driver: () => routeDriver(route(recommended.roomId)), quitWhileLocking: true };
  const pickup = level.map.collectible;
  if (pickup) {
    const way = APPROACHES[recommended.roomId]!;
    out['pickup'] = { driver: () => routeDriver([...way, { x: pickup.x, y: pickup.y, hover: 'pickup' }, recommended]), text: true };
    out['hunt:town'] = { driver: () => routeDriver([...way, { x: pickup.x, y: pickup.y, hover: 'pickup' }, recommended]), hunt: { kind: 'town', id: pickup.id } };
  }
  for (const e of entries) {
    out[`hunt:${e.roomId}`] = { driver: () => routeDriver(route(e.roomId)), hunt: { kind: 'souvenir', room: e.roomId, itemId: ROOMS[e.roomId].item.name } };
  }
  return out;
}

function hazardsFromColdStart(engine: ParityEngine, level: LevelDef): HazardSample[] {
  const ctx = context(false, false, [], () => 0);
  const f = engine(level, ctx, { onLocked() {}, onQuit() {} });
  const out: HazardSample[] = [];
  try {
    for (let frame = 0; frame <= HAZARD_SECONDS / DT; frame++) {
      if (frame > 0) f.update(DT);
      if (f.phase !== 'fly') throw new Error(`${level.id}: the parked saucer left 'fly' at frame ${frame}`);
      if (frame % HAZARD_EVERY) continue;
      const h = f.hazards();
      out.push({
        cars: h.cars.map(c => c.map((v, i) => (i === 2 || i === 5 || i === 6 ? r3(v) : r2(v))) as CarSample),
        dogs: h.dogs.map(r2),
        neons: h.neons,
      });
    }
  } finally {
    f.dispose();
  }
  return out;
}

function hunts(engine: ParityEngine, level: LevelDef): LevelRecord['hunts'] {
  const out: LevelRecord['hunts'] = {};
  const targets: [string, HuntTarget][] = level.map.targets.flatMap((t) => t.entries).map(e => [`souvenir:${e.roomId}`, { kind: 'souvenir', room: e.roomId, itemId: ROOMS[e.roomId].item.name }]);
  if (level.map.collectible) targets.push([`town:${level.map.collectible.id}`, { kind: 'town', id: level.map.collectible.id }]);
  for (const [key, hunt] of targets) {
    const f = engine(level, context(false, false, [], () => 0, hunt), { onLocked() {}, onQuit() {} });
    f.update(DT);
    const at = f.huntPosition();
    out[key] = { at: at ? { x: r2(at.x), y: r2(at.y) } : null, mark: JSON.parse(JSON.stringify(f.huntMark())) };
    f.dispose();
  }
  return out;
}

/** Only the named scripts (tests and quick checks); all of them when omitted. */
export interface RecordOptions {
  lang?: Lang;
  only?: (level: ParityLevelId, script: string) => boolean;
  /** Also fly the text scripts in French (default true for an English record). */
  french?: boolean;
}

export function recordParity(engine: ParityEngine = PARITY_ENGINE, opts: RecordOptions = {}): ParityRecord {
  const lang = opts.lang ?? 'en';
  setLang(lang);
  try {
    const levels = {} as Record<ParityLevelId, LevelRecord>;
    for (const id of PARITY_LEVELS) {
      const level = tutorial(id);
      const probe = engine(level, context(false, false, [], () => 0), { onLocked() {}, onQuit() {} });
      const rings = probe.rings();
      probe.dispose();
      const runs: Record<string, RunRecord> = {};
      for (const [name, script] of Object.entries(scripts(level))) {
        if (opts.only && !opts.only(id, name)) continue;
        runs[name] = fly(engine, level, script);
      }
      const c = level.map.collectible;
      levels[id] = {
        start: { ...level.map.start },
        rings,
        collectible: c ? { id: c.id, x: c.x, y: c.y } : null,
        hunts: hunts(engine, level),
        hazards: hazardsFromColdStart(engine, level),
        runs,
      };
    }
    const record: ParityRecord = { recordedAt: 'preprod 4dd9bcc (FlightScene)', lang, levels };
    if (lang === 'en' && opts.french !== false) {
      setLang('fr');
      const french = {} as NonNullable<ParityRecord['french']>;
      for (const id of PARITY_LEVELS) {
        const level = tutorial(id);
        french[id] = {};
        for (const [name, script] of Object.entries(scripts(level))) {
          if (!script.text || (opts.only && !opts.only(id, name))) continue;
          french[id][name] = fly(engine, level, script).text;
        }
      }
      record.french = french;
    }
    return record;
  } finally {
    setLang('en');
  }
}

// ------------------------------------------------------------------------------------------- allowed differences

/**
 * The differences F6 may bring, one per product pick (docs/ENGINE-MERGE.md, Q2-Q8, "go with your picks",
 * 2026-11-28). `diffParity` applies exactly these; anything else it finds is a violation. Adding an entry needs
 * the user's OK, like narrowing a guard (docs/REGRESSIONS.md P1).
 */
export const ALLOWED_DIFFS = [
  {
    id: 'Q2-after-sighting',
    pick: 'Q2',
    covers: 'every recorded item of a run from the frame after its first sighting: trace, fuse, lock, sounds, text, pickup, later sightings',
    rule: 'the sighting itself (frame, position, the spotted sound) must match; a run that locked a ring must still lock that ring',
    reason: 'the deep respawn: the launch is the checkpoint, a 1.6 s shield, and the world (cars, dog, neon) and the clock keep running instead of a full restart',
  },
  {
    id: 'Q2-attempt-clock',
    pick: 'Q2',
    covers: 'locked.timeSec of a run with no sighting',
    rule: 'it may grow by up to the lock animation (LOCK_ANIM 0.9 s) plus 2 frames, never shrink',
    reason: 'the deep run clock (DeepRun.elapsed) keeps counting through the lock animation; the tutorial attempt clock stops when the lock fills',
  },
  {
    id: 'Q3-spotted-card',
    pick: 'Q3',
    covers: 'what the SPOTTED card shows (witness, caption, shout); the scripts tap at 3.4 s, after both cards accept a tap',
    rule: 'not compared: the card text is random today and every frame after the sighting falls under Q2-after-sighting',
    reason: 'the deep photo card with cause captions and a farm-driver witness replaces the pyjama card',
  },
  {
    id: 'Q5-zib-cadence',
    pick: 'Q5',
    covers: "Zib's line timeline before the first sighting: when each line shows, how long, and which line of an event's pool",
    rule: "every line shown must be a tutorial line (humor.zib.<event>.<n>) or a scenery line (easterEggs.zib.*); every event the golden voices before the first sighting must be voiced, and a new one may only be a detector's first encounter (FIRST_ENCOUNTER), which the deep cadence always voices where the tutorial's cooldown could swallow it",
    reason: 'the deep cadence (one line per cause per scene) with the tutorial wording on those causes',
  },
  {
    id: 'Q6-lock-tick',
    pick: 'Q6',
    covers: "the 'lock_progress' sounds",
    rule: 'their timing and count are free; a run that fills a lock must still tick at least once',
    reason: 'the lock tick moves to every level, re-cut after the mp3 preview',
  },
  {
    id: 'Q7-deep-hud',
    pick: 'Q7',
    covers: 'the HUD, banner, minimap, target chip, ambient decor and animals',
    rule: "not recorded: the screen reader reads only the lesson prompt and Zib's bubble, and ambient decor plays no sound. A new lesson prompt or a new sound is still a violation",
    reason: 'the deep HUD as Birch Bakery ships it for one target and an elapsed clock, with decor and animals',
  },
  {
    id: 'Q8-reduced-lock',
    pick: 'Q8',
    covers: 'lock.done − lock.full on the route-reduced runs (the lock animation under reduced motion)',
    rule: 'may be 30 frames (0.5 s, today) or 54 (0.9 s, deep); with full motion it must stay 54',
    reason: 'the deep lock animation is always 0.9 s',
  },
  {
    id: 'Q8-quit-while-locking',
    pick: 'Q8',
    covers: "the quit-locking runs' end",
    rule: "'quit' (today) or 'locked' on the same ring (deep: quit is disabled while locking)",
    reason: 'the deep flight disables quit while the lock animation plays',
  },
] as const;

export type AllowedDiffId = (typeof ALLOWED_DIFFS)[number]['id'];

/** Numeric noise allowed everywhere (not a behaviour change): rounding and one frame of update order. */
export const TOLERANCE = { px: 0.5, fuse: 0.01, angle: 0.003, radius: 0.05, frames: 1 } as const;

/** Zib events of a detector's first encounter: the deep cadence voices each one, panicked, the first time (Q5). */
export const FIRST_ENCOUNTER: ReadonlySet<string> = new Set(['cone', 'bark', 'powerline']);

/**
 * The levels whose first play the old game could fly: it set `ctx.firstPlay` only on the first order
 * (src/core/game.ts at 4dd9bcc: `ctx.firstPlay = i === 0 && !level1.delivered`). The golden's `route-first` runs on
 * the other levels were flown with that flag set anyway, a state no player reached: the old flight showed the
 * steering steps there because it read the flag alone. In the game their first play was the repeat play, so they
 * are compared with the golden `route:` run, which has the same trace, fuse, lock, sounds and Zib (only the steps
 * differ). tests/flight-training-lessons.test.ts flew first plays on L1 only for the same reason.
 */
export const OLD_FIRST_PLAY: readonly ParityLevelId[] = ['level1'];

/** The record as the old game could show it: each `route-first` run of a level outside OLD_FIRST_PLAY is its `route:` run. */
export function gameRecord(r: ParityRecord): ParityRecord {
  const levels = { ...r.levels };
  const french = r.french ? { ...r.french } : undefined;
  for (const id of PARITY_LEVELS) {
    if (OLD_FIRST_PLAY.includes(id)) continue;
    const runs = { ...levels[id].runs };
    const text = french ? { ...french[id] } : undefined;
    for (const name of Object.keys(runs)) {
      if (!name.startsWith('route-first:')) continue;
      const repeat = name.replace('route-first:', 'route:');
      runs[name] = runs[repeat]!;
      if (text?.[repeat]) text[name] = text[repeat];
    }
    levels[id] = { ...levels[id], runs };
    if (french && text) french[id] = text;
  }
  return { ...r, levels, ...(french ? { french } : {}) };
}

const LOCK_ANIM_FRAMES = 54;
const REDUCED_LOCK_FRAMES = 30;

// ------------------------------------------------------------------------------------------- the comparison

export interface ParityOptions {
  /** Allowed differences to apply; default all of ALLOWED_DIFFS. The self-test passes [] to see the raw diff. */
  allow?: readonly AllowedDiffId[];
}

const close = (a: number, b: number, tol: number): boolean => (Number.isNaN(a) && Number.isNaN(b)) || Math.abs(a - b) <= tol + 1e-9;

export function diffParity(recorded: ParityRecord, actual: ParityRecord, opts: ParityOptions = {}): string[] {
  const golden = gameRecord(recorded);
  const allow = new Set<AllowedDiffId>(opts.allow ?? ALLOWED_DIFFS.map(d => d.id));
  const out: string[] = [];
  const T = TOLERANCE;
  for (const id of PARITY_LEVELS) {
    const g = golden.levels[id];
    const a = actual.levels[id];
    if (!a) { out.push(`${id}: not recorded`); continue; }
    const at = (what: string): string => `${id} ${what}`;
    if (!close(g.start.x, a.start.x, T.px) || !close(g.start.y, a.start.y, T.px)) out.push(at(`launch moved: ${JSON.stringify(g.start)} → ${JSON.stringify(a.start)}`));
    if (g.rings.length !== a.rings.length) out.push(at(`ring count ${g.rings.length} → ${a.rings.length}`));
    g.rings.forEach((r, i) => {
      const b = a.rings[i];
      if (!b || b.roomId !== r.roomId || !close(r.x, b.x, T.px) || !close(r.y, b.y, T.px)) out.push(at(`ring ${i} ${JSON.stringify(r)} → ${JSON.stringify(b)}`));
    });
    if (JSON.stringify(g.collectible) !== JSON.stringify(a.collectible)) out.push(at(`pickup ${JSON.stringify(g.collectible)} → ${JSON.stringify(a.collectible)}`));
    for (const [key, h] of Object.entries(g.hunts)) {
      const b = a.hunts[key];
      if (JSON.stringify(h) !== JSON.stringify(b)) out.push(at(`hunt ${key}: ${JSON.stringify(h)} → ${JSON.stringify(b)}`));
    }
    diffHazards(g.hazards, a.hazards, at, out);
    for (const name of Object.keys(g.runs)) {
      const b = a.runs[name];
      if (!b) { out.push(at(`${name}: not flown`)); continue; }
      const gr = g.runs[name]!;
      diffRun(gr, b, (what) => at(`${name}: ${what}`), name, id, allow, out);
      const gf = golden.french?.[id]?.[name];
      if (gf) {
        const af = actual.french?.[id]?.[name];
        if (!af) out.push(at(`${name}: not flown in French`));
        else diffText({ ...gr, text: gf }, { ...b, text: af }, cutOf(gr, allow), (what) => at(`${name} (fr): ${what}`), id, allow.has('Q5-zib-cadence'), out);
      }
    }
    for (const name of Object.keys(a.runs)) if (!g.runs[name]) out.push(at(`${name}: not in the golden (record it again)`));
  }
  return out;
}

function diffHazards(g: HazardSample[], a: HazardSample[], at: (w: string) => string, out: string[]): void {
  const T = TOLERANCE;
  if (g.length !== a.length) out.push(at(`hazard samples ${g.length} → ${a.length}`));
  for (let k = 0; k < Math.min(g.length, a.length); k++) {
    const s = `hazards at ${(k * HAZARD_EVERY * DT).toFixed(2)} s`;
    const G = g[k]!, A = a[k]!;
    if (G.cars.length !== A.cars.length || G.dogs.length !== A.dogs.length || G.neons.length !== A.neons.length) { out.push(at(`${s}: hazard count changed`)); return; }
    G.cars.forEach((c, i) => {
      const b = A.cars[i]!;
      const bad = c.some((v, j) => !close(v, b[j]!, j === 2 || j === 5 || j === 6 ? T.angle : T.px));
      if (bad) out.push(at(`${s}: car ${i} ${JSON.stringify(c)} → ${JSON.stringify(b)}`));
    });
    G.dogs.forEach((r, i) => { if (!close(r, A.dogs[i]!, T.radius)) out.push(at(`${s}: dog ${i} radius ${r} → ${A.dogs[i]}`)); });
    G.neons.forEach((n, i) => { if (n !== A.neons[i]) out.push(at(`${s}: neon ${i} ${n ? 'on' : 'off'} → ${A.neons[i] ? 'on' : 'off'}`)); });
    if (out.length > 200) return;
  }
}

/** The event of a Zib key (`humor.zib.cone.1` → `cone`, scenery lines → `egg`), or null for any other text. */
function zibEvent(key: string, level: ParityLevelId): string | null {
  const p = key.split('.');
  // Larry's own opening text still plays at the tutorial's existing start event.
  if (level === 'level2' && /^humor\.zib\.start2\.\d+$/.test(key)) return 'start';
  if (p[0] === 'humor' && p[1] === 'zib' && p.length === 4) return p[2]!;
  if (p[0] === 'easterEggs' && p[1] === 'zib') return 'egg';
  return null;
}

/** Last strictly compared frame of a run: its first sighting (Q2-after-sighting), or all of it. */
function cutOf(g: RunRecord, allow: Set<AllowedDiffId>): number {
  const sighted = g.sightings[0];
  return allow.has('Q2-after-sighting') && sighted ? sighted[0] + TOLERANCE.frames : Infinity;
}

function diffRun(g: RunRecord, a: RunRecord, at: (w: string) => string, name: string, level: ParityLevelId, allow: Set<AllowedDiffId>, out: string[]): void {
  const T = TOLERANCE;
  const near = (x: number, y: number): boolean => Math.abs(x - y) <= T.frames;
  const sighted = g.sightings[0];
  const afterSighting = allow.has('Q2-after-sighting') && sighted !== undefined;
  // frames up to and including the first sighting are strict; later ones fall under Q2
  const cut = cutOf(g, allow);
  const a0 = a.sightings[0];
  if (sighted && (!a0 || !near(sighted[0], a0[0]) || !close(sighted[1], a0[1], T.px) || !close(sighted[2], a0[2], T.px))) out.push(at(`first sighting ${JSON.stringify(sighted)} → ${JSON.stringify(a0 ?? null)}`));
  if (!sighted && a0) out.push(at(`spotted at ${JSON.stringify(a0)}, the golden is never spotted`));
  if (!afterSighting && g.sightings.length !== a.sightings.length) out.push(at(`${g.sightings.length} sightings → ${a.sightings.length}`));

  // the end
  if (name === 'quit-locking' && allow.has('Q8-quit-while-locking') && g.end === 'quit' && a.end === 'locked') {
    // the deep flight finishes the lock instead; it must be the ring today's lock was filling
    if (a.lock?.full === undefined || !near(a.lock.full, g.lock?.full ?? -99)) out.push(at(`locked instead of quitting, but the lock filled at ${a.lock?.full} (golden ${g.lock?.full})`));
  } else if (g.end !== a.end) out.push(at(`ended ${g.end} → ${a.end}`));
  else if (g.end !== 'locked' && !afterSighting && !near(g.endFrame, a.endFrame)) out.push(at(`ended at frame ${g.endFrame} → ${a.endFrame}`));
  if (g.locked && a.locked && g.locked.roomId !== a.locked.roomId) out.push(at(`locked ${g.locked.roomId} → ${a.locked.roomId}`));
  if (g.locked && a.locked && !afterSighting) {
    const d = a.locked.timeSec - g.locked.timeSec;
    const ok = allow.has('Q2-attempt-clock') ? d >= -DT - 1e-6 && d <= 0.9 + 2 * DT + 1e-6 : Math.abs(d) <= DT + 1e-6;
    if (!ok) out.push(at(`flight time ${g.locked.timeSec} s → ${a.locked.timeSec} s`));
  }

  // lock timing
  if (g.lock && !afterSighting) {
    const b = a.lock;
    if (!b) out.push(at(`no lock (golden ${JSON.stringify(g.lock)})`));
    else {
      if (!near(g.lock.over, b.over) || !near(g.lock.full, b.full)) out.push(at(`lock over/full ${g.lock.over}/${g.lock.full} → ${b.over}/${b.full}`));
      if (g.lock.done >= 0 && b.done >= 0 && g.end === 'locked') {
        const anim = b.done - b.full;
        const was = g.lock.done - g.lock.full;
        const reduced = name.startsWith('route-reduced:');
        const ok = reduced && allow.has('Q8-reduced-lock') && near(was, REDUCED_LOCK_FRAMES) ? near(anim, REDUCED_LOCK_FRAMES) || near(anim, LOCK_ANIM_FRAMES) : near(anim, was);
        if (!ok) out.push(at(`lock animation ${was} → ${anim} frames`));
      }
    }
  } else if (g.lock && afterSighting && g.end === 'locked' && !a.lock) out.push(at('never locked after the sighting'));

  // fuse and position trace
  if (g.peak !== a.peak && !close(g.peak, a.peak, T.fuse)) out.push(at(`peak fuse ${g.peak} → ${a.peak}`));
  const trace = new Map(a.trace.map(p => [p[0], p]));
  for (const p of g.trace) {
    if (p[0] > cut) break;
    const b = trace.get(p[0]);
    if (g.end === 'locked' && g.lock && p[0] >= g.lock.full) continue; // the lock glide: covered by the lock timing
    if (!b) { if (p[0] <= Math.min(g.endFrame, a.endFrame)) out.push(at(`no trace at frame ${p[0]}`)); continue; }
    if (!close(p[1], b[1], T.px) || !close(p[2], b[2], T.px) || !close(p[3], b[3], T.fuse)) { out.push(at(`trace at frame ${p[0]}: ${JSON.stringify(p)} → ${JSON.stringify(b)}`)); break; }
  }

  // bumps and their sparks
  const gb = g.bumps.filter(b => b[0] <= cut);
  const ab = a.bumps.filter(b => b[0] <= cut);
  if (gb.length !== ab.length) out.push(at(`${gb.length} bumps → ${ab.length}`));
  else gb.forEach((b, i) => {
    const c = ab[i]!;
    if (!near(b[0], c[0]) || b.slice(1).some((v, j) => !close(v, c[j + 1]!, T.px))) out.push(at(`bump ${JSON.stringify(b)} → ${JSON.stringify(c)}`));
  });

  // the pickup
  if (!afterSighting || (g.collected && g.collected[1] <= cut)) {
    if (!!g.collected !== !!a.collected || (g.collected && a.collected && (g.collected[0] !== a.collected[0] || !near(g.collected[1], a.collected[1])))) out.push(at(`pickup ${JSON.stringify(g.collected ?? null)} → ${JSON.stringify(a.collected ?? null)}`));
  }

  // sounds
  const tick = allow.has('Q6-lock-tick');
  const strict = (list: [number, SfxName][]): [number, SfxName][] => list.filter(([f, n]) => f <= cut && !(tick && n === 'lock_progress'));
  const gs = strict(g.sfx);
  const as = strict(a.sfx);
  diffSounds(gs, as, at, out);
  if (tick && g.sfx.some(([, n]) => n === 'lock_progress') && !a.sfx.some(([, n]) => n === 'lock_progress')) out.push(at('the lock never ticks (lock_progress)'));

  // screen text
  diffText(g, a, cut, at, level, allow.has('Q5-zib-cadence'), out);
}

function diffSounds(g: [number, SfxName][], a: [number, SfxName][], at: (w: string) => string, out: string[]): void {
  const left = [...a];
  for (const [f, n] of g) {
    const i = left.findIndex(([af, an]) => an === n && Math.abs(af - f) <= TOLERANCE.frames);
    if (i < 0) { out.push(at(`sound ${n} at frame ${f} is missing`)); return; }
    left.splice(i, 1);
  }
  const end = g.length ? g[g.length - 1]![0] + TOLERANCE.frames : Infinity;
  const extra = left.filter(([f]) => f <= end || !g.length);
  if (extra.length) out.push(at(`new sounds ${JSON.stringify(extra.slice(0, 4))}`));
}

/** Expand a run-length text record into one entry per frame, up to `last`. */
function perFrame(runs: TextRun[], last: number, col: 1 | 2): string[] {
  const out: string[] = [];
  let k = 0;
  for (let f = 1; f <= last; f++) {
    while (k + 1 < runs.length && runs[k + 1]![0] <= f) k++;
    out.push(runs[k] && runs[k]![0] <= f ? runs[k]![col] : '');
  }
  return out;
}

function diffText(g: RunRecord, a: RunRecord, cut: number, at: (w: string) => string, level: ParityLevelId, cadence: boolean, out: string[]): void {
  if (!g.text.length) return;
  const last = Math.min(cut === Infinity ? g.endFrame : cut, g.endFrame, a.endFrame);
  // lessons: frame for frame, one frame of slack at each change
  const gl = perFrame(g.text, last, 1);
  const al = perFrame(a.text, last, 1);
  for (let f = 0; f < last; f++) {
    if (gl[f] === al[f] || gl[f - 1] === al[f] || gl[f + 1] === al[f]) continue;
    out.push(at(`lesson at frame ${f + 1}: '${gl[f]}' → '${al[f]}'`));
    break;
  }
  const gz = perFrame(g.text, last, 2);
  const az = perFrame(a.text, last, 2);
  if (!cadence) {
    for (let f = 0; f < last; f++) {
      if (gz[f] === az[f] || gz[f - 1] === az[f] || gz[f + 1] === az[f]) continue;
      out.push(at(`Zib at frame ${f + 1}: '${gz[f]}' → '${az[f]}'`));
      break;
    }
    return;
  }
  const events = (list: string[]): Set<string> => new Set(list.filter(Boolean).map(k => zibEvent(k, level) ?? k));
  for (const k of new Set(az)) if (k && zibEvent(k, level) === null) out.push(at(`Zib says '${k}', not a tutorial line`));
  const ge = events(gz);
  const ae = events(az);
  for (const e of ge) if (!ae.has(e)) out.push(at(`Zib never voices '${e}' (golden does)`));
  for (const e of ae) if (!ge.has(e) && !FIRST_ENCOUNTER.has(e)) out.push(at(`Zib voices '${e}' (golden does not)`));
}
