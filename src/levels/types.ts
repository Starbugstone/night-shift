import type { AbductRules, RoomId, Vec2 } from '../contracts';
import type { MapCollectibleDef } from '../flight/collectible';
import type { HazardDef } from '../flight/hazards';
import type { RoamingTroop } from '../flight/roam';
import type { GroundPatch } from '../flight/pier-ground'; // L5 pier code
import type { LevelId } from './save';
import type { FlightCue, ZibEvent } from './humor'; // engine merge (F4)

/** What to draw when a sprite is missing. */
export type PropKind =
  | 'farmhouse'
  | 'barn'
  | 'field'
  | 'tractor'
  | 'tree'
  | 'haybale'
  | 'laundromat'
  | 'diner'
  | 'house'
  | 'streetlight'
  // v2
  | 'suburb_house'
  | 'highrise'
  | 'civic'
  | 'pool'
  | 'trampoline'
  | 'hedge'
  | 'park'
  | 'crop_field'
  // L5 pier code: every seaside prop (fallback drawn by key in src/flight/pier-ground.ts)
  | 'pier' | 'terrace'
  // v4 easter eggs: decor only (src/flight/easter-eggs.ts), never a detector or a collider
  | 'timecar' | 'iceberg'
  // v4 L9 1955
  | 'sedan55'
  // v4 1953
  | 'coop53' | 'coopBlock53' | 'footprint53';

/** A sprite placed by its centre. Size defaults to the manifest size. */
export interface PropDef {
  key: string;
  kind: PropKind;
  x: number;
  y: number;
  w?: number;
  h?: number;
  /** Radians, clockwise. */
  rot?: number;
  /** Fallback roof colour (v2 primitives). */
  tint?: string;
}

/** Horizontal road: centre line y = at, from x = from..to. Vertical: x = at, y = from..to. */
export interface RoadDef {
  dir: 'h' | 'v';
  at: number;
  from: number;
  to: number;
}

export interface EntryDef {
  roomId: RoomId;
  /** e.g. "Window" */
  route: string;
  /** e.g. "easy" */
  difficulty: string;
  recommended?: boolean;
  x: number;
  y: number;
  /** Where the label pill sits relative to the ring. */
  labelSide: 'above' | 'below';
}

export interface VehicleDef {
  key: 'flight/pickup_top' | 'flight/van_top';
  kind: 'pickup' | 'van';
  /** Polyline driven back and forth. */
  path: Vec2[];
  speed: number;
  /** Seconds paused (turning round, headlights sweeping) at each end. */
  dwell: number;
  coneRange: number;
  /** Half-angle of the headlight cone, radians. */
  coneHalf: number;
  /** Extra side-to-side sweep, radians. */
  sweepAmp: number;
  sweepRate: number;
}

export interface DogDef {
  x: number;
  y: number;
  rMin: number;
  rMax: number;
  /** Seconds per pulse. */
  period: number;
}

export interface NeonDef {
  x: number;
  y: number;
  r: number;
  text: string;
}

export interface PowerLineDef {
  ax: number;
  ay: number;
  bx: number;
  by: number;
}

export interface FlightMap {
  theme: 'farm' | 'town';
  collectible?: MapCollectibleDef;
  fuseSec?: number;
  w: number;
  h: number;
  start: Vec2;
  roads: RoadDef[];
  /** Drawn first (fields, ground-level stuff). */
  groundProps: PropDef[];
  props: PropDef[];
  target: PropDef;
  entries: [EntryDef, EntryDef];
  vehicles: VehicleDef[];
  dogs: DogDef[];
  neons: NeonDef[];
  powerLines: PowerLineDef[];
  /** Warm light pools (decor). */
  lamps: Vec2[];
}

interface LevelBase {
  id: LevelId;
  /** All listed orders must be delivered. Omit to use the preceding order. */
  requires?: readonly (LevelId | 'level10' | 'level11')[];
  title: string;
  location: string;
  /** Card blurb on Work Orders. */
  blurb: string;
  human: string;
  /** Head sprite for the Work Orders mugshot. */
  mugshot: string;
  memo: { re: string; body: string; joke: string };
  // One engine (docs/ENGINE-MERGE.md): each field switches on one behaviour of the one engine for any level.
  // Omitted, a level plays the deep way.
  /** Star 2: 'ghost' (never spotted, no failed room) or 'asleep' (no delivered specimen woke). Default 'ghost'. */
  secondStar?: 'ghost' | 'asleep';
  /** Glorbs multiplier on this level's pay. Default DEEP_PAY_MULT. */
  payMult?: number;
  /** Night owl: delivered within this many seconds of play. Omitted: finish `parMarginSec` before the deadline. */
  elapsedParSec?: number;
  /** Room rules for this level's routes. Default DEEP_RULES (`roomRulesOf` in src/levels/levels.ts). */
  roomRules?: AbductRules;
  /**
   * The report form: 'shift' (shift time, delivered n/total, failed abductions, average dignity) or 'single'
   * (one specimen: route subtitle, total time split fly · beam, snores, a `failed` stamp, Vrell's room comment).
   * Default 'shift'.
   */
  reportForm?: 'shift' | 'single';
  // engine merge (F4): flight teaching and voice
  /**
   * Flight lessons shown on this level's first play, besides its hazard lesson: the steering steps ('drag', then
   * 'letGo', then 'hold' over a ring). Area lessons are map data (`DeepMap.lessonZones`).
   */
  flightLessons?: readonly FlightStepLesson[];
  /**
   * Zib's flight lines this level words its own way: the moment, and the pool in `humor.zib` that says it. A moment
   * that only some levels speak at ('start', 'highSus', 'neon') is spoken only where it is listed. The cadence is the
   * engine's: one line per cause per flight.
   */
  zib?: Readonly<Partial<Record<FlightCue, ZibEvent>>>;
  /** The lock ticks as it fills (`lock_progress`, once per quarter). Default: `LOCK_TICK_EVERYWHERE` in src/flight/deep-scene.ts. */
  lockTick?: boolean;
  /**
   * Practice the report's Next offers after this level's first delivery, before the season flow goes on (the L2 →
   * Field Check hand-off). Played or skipped once (`fieldCheckSeen`).
   */
  practiceAfter?: 'fieldCheck';
  /** Lessons this level teaches (`LESSONS` in src/abduct/room-lessons.ts says when each one shows). Default none. */
  lessons?: readonly LessonId[];
}

/** The steering steps a first shift teaches, in order. */
export type FlightStepLesson = 'drag' | 'letGo' | 'hold';
/** Lessons about a place on a map (`tr().lessons`). */
export type FlightAreaLesson = 'farmVerge' | 'wireGap';

/** A rectangle of a map where an area lesson shows while the saucer flies in it. */
export interface LessonZone {
  lesson: FlightAreaLesson;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Only on the level's first play. Default: every time. */
  firstPlay?: boolean;
}

/**
 * A lesson a level can teach: 'pointBeam' (the room's first drag, on the level's first play) and 'souvenirHint'
 * (the loose item, just after the first lift).
 */
export type LessonId = 'pointBeam' | 'souvenirHint';

/** L1, L2: one target, one flight, one room. */
export interface TutorialLevelDef extends LevelBase {
  kind: 'tutorial';
  elapsedParSec: number;
  /** Derived from `shift.map` (`flightMapOf`, src/levels/training.ts) for the tutorial flight, until docs/ENGINE-MERGE.md F7. */
  map: FlightMap;
  /** Engine merge (F5): this level as the one engine flies it, and the one source of its map data. */
  shift: DeepLevelDef;
}

/** One specimen's building in a deep level. */
export interface DeepTarget<Entries extends EntryDef[] = [EntryDef, EntryDef]> {
  /** Full name for the HUD list, e.g. "Dentist Dave". */
  human: string;
  /** Short name, e.g. "Dave". */
  short: string;
  building: PropDef;
  /** Portrait art key when it is not `human/<short>_head` (the Captain's art is `sterling`). */
  head?: string;
  /** Outdoor troops are collected directly at moving hover rings. */
  troop?: RoamingTroop;
  entries: Entries;
}

type MapTarget = DeepTarget<EntryDef[]>;

export interface DeepMap {
  /** v3 (docs/GDD-3-new-shifts.md): pier = L5 seaside, clinic = L6 hospital campus, ship = L7 cruise ship at sea. */
  theme: 'suburb' | 'city' | 'pier' | 'clinic' | 'ship' | 'badlands' | 'storm55' | 'grail' | 'grimsby2199' | 'invasion53'
    // engine merge (F2): the two training maps
    | 'farm' | 'town';
  collectible?: MapCollectibleDef;
  w: number;
  h: number;
  start: Vec2;
  roads: RoadDef[];
  groundProps: PropDef[];
  props: PropDef[];
  targets: [MapTarget] | [MapTarget, MapTarget] | [MapTarget, MapTarget, MapTarget];
  hazards: HazardDef[];
  /** Warm light pools (decor). */
  lamps: Vec2[];
  /** Seconds of continuous exposure that fill the Suspicion fuse (before Hush Drive). Default 1. */
  fuseSec?: number;
  /** L5 pier code: sand and boardwalk patches over the sea (theme 'pier'). */
  ground?: readonly GroundPatch[];
  /** Engine merge (F4): where an area lesson shows (the L1 road verge, the L2 wire gap). */
  lessonZones?: readonly LessonZone[];
}

/** A live shift with one to three targets and an elapsed or deadline clock. */
export interface DeepLevelDef extends LevelBase {
  kind: 'deep';
  /**
   * What the shift clock shows and what ends the shift (v0.2 presentation). Omitted: a time-of-day clock
   * that runs from hours[0] to sunrise at hours[1].
   * - 'elapsed': a stopwatch with a par and no deadline.
   * - 'countdown': the deadline is still sunrise, but every clock counts down the time left (time trial).
   * - 'storm': a time-of-day clock with seconds; the shift ends when the storm passes, not at sunrise.
   * - 'demolition': a countdown to the demolition; no sunrise.
   */
  clockMode?: 'elapsed' | 'countdown' | 'storm' | 'demolition';
  /** Real seconds from the start of the shift to sunrise. */
  budgetSec: number;
  /** Night owl star: finish with at least this many seconds left. */
  parMarginSec: number;
  /** Clock face hours: shift start .. sunrise, e.g. [2, 6]. */
  hours: [number, number];
  map: DeepMap;
}

/** The Night owl time: the elapsed par, or the deadline less its margin. */
export function deepPar(level: LevelDef): number {
  return level.kind === 'tutorial' ? level.elapsedParSec : level.elapsedParSec ?? level.budgetSec - level.parMarginSec;
}

export type LevelDef = TutorialLevelDef | DeepLevelDef;
