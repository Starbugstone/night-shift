// The deep-level runner: one shift, one to three targets, one shared clock.
// DOM-free; src/core/game.ts drives the scenes from it.
//
//   flight ──lock on ring──▶ abduct ──delivered──▶ flight (respawn at that ring = checkpoint)
//     ▲  │                     │ └─quota met──▶ done
//     │  └─spotted: freeze,    └─failed/aborted──▶ choice ──retry──▶ abduct (same route)
//     │    respawn at checkpoint                        └─back──▶ flight (at that ring)
//     └─────────────────────────────────────────────────────────────┘
//   any phase with the clock running ──elapsed ≥ budget──▶ sunrise (level failed)
import type { AbductFailReason, AbductResult, FlightResult, MapCollectibleId, RoomId, Vec2 } from '../contracts';
import { ROOMS } from '../abduct/rooms';
import { MapCollectible } from '../flight/collectible';
import { GrailSpeech } from '../flight/grail';
import { crestValleyClock } from '../flight/time-car';
import { troopTallies, type TroopTally } from '../flight/roam';
import { isDeep, levelRooms, targetCount } from './levels';
import { specimenForTarget, type DeepSummary, type SpecimenFind, type TrophyFind } from './progress';
import type { DeepLevelDef, LevelDef } from './types';


export type RunPhase = 'flight' | 'abduct' | 'choice' | 'done' | 'sunrise';

/** The sky starts warming this many seconds before sunrise. */
export const SUNRISE_WARN = 30;

/** What a shift clock reads: a time of day, a time of day with seconds (storm), a countdown or a stopwatch. */
export type ClockFace = 'time' | 'storm' | 'countdown' | 'stopwatch';

/** The face every screen shows for this level's clock (v0.2 presentation: one source, from the level data). */
export function clockFace(level: DeepLevelDef): ClockFace {
  switch (level.clockMode) {
    case 'elapsed': return 'stopwatch';
    case 'storm': return 'storm';
    case 'countdown': case 'demolition': return 'countdown';
    default: return 'time';
  }
}

/** The shift ends at sunrise: the sun icon, the dawn tint and dawn words belong to it. */
export function endsAtSunrise(level: DeepLevelDef): boolean {
  return level.clockMode === undefined || level.clockMode === 'countdown';
}

/**
 * Whether a deep room still charges the shift clock this frame, asked before the room steps: until
 * the room accepts the specimen. The exit animation after a delivery is free; a failure is charged
 * through its animation, until the room hands over. The game (src/ui/deep-abduct.ts) and the
 * difficulty model (tests/difficulty/human.ts) both count room time with it, so the next flight
 * starts at the same hazard phase in both (v0.2 council round 2, Sol P1).
 */
export function roomChargesShift(room: { readonly delivered?: boolean } | undefined): boolean {
  return !room?.delivered;
}

export interface RunFail {
  target: number;
  entry: number;
  roomId: RoomId;
  /** undefined = the player gave up (aborted). */
  reason?: AbductFailReason;
  by?: string;
}

export interface RunTotals {
  bonks: number;
  snores: number;
  items: string[];
  /** v4 items & recap humour: the route of each delivered specimen, in delivery order. */
  rooms: RoomId[];
  /** Sum of dignity over delivered specimens. */
  dignity: number;
  beamSec: number;
}

/** A finished room: its route and what the room reported. */
export interface RoomAttempt {
  readonly roomId: RoomId;
  readonly result: AbductResult;
}

/**
 * What the report reads from a finished shift (docs/ENGINE-MERGE.md R2): the read-only part of `DeepRun`. The L1/L2
 * scenes, which still fly one attempt outside a `DeepRun` until F6, build one with `recordOfAttempt`.
 */
export interface ShiftRecord {
  readonly level: LevelDef;
  readonly levelIndex: number;
  readonly phase: RunPhase;
  /** Shift seconds used (flight + rooms). */
  readonly elapsed: number;
  /** Of which flying. */
  readonly flightSec: number;
  readonly budget: number;
  readonly remaining: number;
  readonly order: readonly number[];
  readonly deliveredCount: number;
  readonly specimenCount: number;
  readonly spotted: number;
  readonly failedAbductions: number;
  readonly aborts: number;
  readonly totals: Readonly<RunTotals>;
  /** The last room that finished (delivered, failed or abandoned). */
  readonly lastRoom: RoomAttempt | null;
  readonly photo: AbductResult['photo'];
  readonly probeReadings: readonly string[];
  readonly collectible: { readonly collectedId: MapCollectibleId | undefined } | null;
}

/**
 * What the room-choice card reads once a room failed or was abandoned (docs/ENGINE-MERGE.md G1): the read-only part of
 * `DeepRun`. The L1/L2 scenes, which still fly one attempt outside a `DeepRun` until F6, build one with
 * `choiceOfAttempt`.
 */
export interface ChoiceRecord {
  readonly level: LevelDef;
  readonly lastFail: RunFail | null;
  readonly failedAbductions: number;
  readonly delivered: readonly boolean[];
  /** Shift seconds used so far, and the deadline. */
  readonly elapsed: number;
  readonly budget: number;
  readonly remaining: number;
  readonly deadlineWarning: number;
  clockText(locale?: string): string;
}

/** A stopwatch reading, e.g. "1:07". */
export function stopwatchText(seconds: number): string {
  const sec = Math.floor(seconds);
  return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
}

export class DeepRun implements ShiftRecord, ChoiceRecord {
  phase: RunPhase = 'flight';
  /** Shift seconds used (flight + abduction). */
  elapsed = 0;
  /** Of `elapsed`, the seconds charged while flying. */
  flightSec = 0;
  readonly delivered: boolean[];
  /** Order specimens were delivered in. */
  readonly order: number[] = [];
  /** Where a spotted saucer respawns: last successful ring, or the start. */
  checkpoint: Vec2;
  /** Where the next flight leg starts. */
  spawn: Vec2;
  spotted = 0;
  failedAbductions = 0;
  aborts = 0;
  /** Delivered specimens that woke on the way out (the Still asleep star). */
  woke = 0;
  lastRoom: RoomAttempt | null = null;
  /** Abduction in progress or just failed. */
  current: { target: number; entry: number; roomId: RoomId } | null = null;
  lastFail: RunFail | null = null;
  /** v4 trophy room: each souvenir taken home this shift, with the route it came from. */
  readonly trophies: TrophyFind[] = [];
  /** v4 specimens: each specimen delivered this shift, with its route (if abducted indoors). */
  readonly specimens: SpecimenFind[] = [];
  readonly totals: RunTotals = { bonks: 0, snores: 0, items: [], rooms: [], dignity: 0, beamSec: 0 };
  recitalVerse = 0;
  /** Flight legs started (for Zib's lines). */
  legs = 0;
  /** v3 report: ID photo of the last delivered specimen (else the first attempt's). */
  photo: AbductResult['photo'];
  /** v3 report (L6): Form 7-B readings of the delivered specimens. */
  readonly probeReadings: string[] = [];

  readonly grail: GrailSpeech | undefined;
  readonly troops: (TroopTally | undefined)[];
  readonly collectible: MapCollectible | null;

  constructor(
    readonly level: DeepLevelDef,
    readonly levelIndex: number,
  ) {
    if (level.id === 'level10') this.grail = new GrailSpeech();
    this.delivered = level.map.targets.map(() => false);
    this.troops = troopTallies(level.map.targets);
    this.collectible = level.map.collectible ? new MapCollectible(level.map.collectible) : null;
    this.checkpoint = { ...level.map.start };
    this.spawn = { ...level.map.start };
  }

  get budget(): number {
    return this.level.budgetSec;
  }

  get remaining(): number {
    return Math.max(0, this.level.budgetSec - this.elapsed);
  }

  get deliveredCount(): number {
    return this.delivered.filter(Boolean).length;
  }

  /** 0 = night, 1 = sunrise; ramps over the last SUNRISE_WARN seconds. */
  get dawn(): number {
    return endsAtSunrise(this.level) ? this.deadlineWarning : 0;
  }

  get deadlineWarning(): number {
    const r = this.remaining;
    return r >= SUNRISE_WARN ? 0 : 1 - r / SUNRISE_WARN;
  }

  /** Clock face time, e.g. { h: 3, m: 17 } on a 2:00 → 6:00 shift. */
  clock(): { h: number; m: number } {
    if (this.level.clockMode === 'storm') {
      const seconds = crestValleyClock(this.elapsed);
      return { h: Math.floor(seconds / 3600) % 12, m: Math.floor(seconds / 60) % 60 };
    }
    const [h0, h1] = this.level.hours;
    const k = Math.min(1, this.elapsed / this.level.budgetSec);
    const mins = Math.floor((h0 + (h1 - h0) * k) * 60);
    return { h: Math.floor(mins / 60), m: mins % 60 };
  }

  clockText(locale = 'en'): string {
    const face = clockFace(this.level);
    if (face === 'stopwatch') return stopwatchText(this.elapsed);
    if (face === 'storm') {
      const seconds = crestValleyClock(this.elapsed);
      const hour = locale === 'fr' ? 22 : 10;
      const minutes = String(Math.floor(seconds / 60) % 60).padStart(2, '0');
      return `${hour}:${minutes}:${String(seconds % 60).padStart(2, '0')}`;
    }
    if (face === 'countdown') {
      const sec = Math.ceil(this.remaining);
      return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
    }
    const { h, m } = this.clock();
    return `${h}:${m < 10 ? '0' : ''}${m}`;
  }

  /** Charge active flight and room time. Returns true when a deadline expires. */
  tick(dt: number): boolean {
    if (this.phase !== 'flight' && this.phase !== 'abduct') return false;
    if (this.phase === 'flight') this.flightSec += Math.min(dt, this.level.budgetSec - this.elapsed);
    this.elapsed = Math.min(this.level.budgetSec, this.elapsed + dt);
    this.collectible?.timeCar?.advance(this.elapsed);
    if (this.elapsed >= this.level.budgetSec) {
      this.elapsed = this.level.budgetSec;
      this.phase = 'sunrise';
      return true;
    }
    return false;
  }

  /**
   * Spotted in flight: count the sighting and respawn at the checkpoint. Call it when the sighting
   * happens, not on the respawn tap, so a deadline during the Spotted card still reports it.
   */
  onSpotted(): Vec2 {
    this.spotted++;
    this.spawn = { ...this.checkpoint };
    return this.spawn;
  }

  startAbduct(target: number, entry: number): RoomId {
    const roomId = this.level.map.targets[target]!.entries[entry]!.roomId;
    this.current = { target, entry, roomId };
    this.phase = 'abduct';
    return roomId;
  }

  ringPos(target: number, entry: number): Vec2 {
    const e = this.level.map.targets[target]!.entries[entry]!;
    return { x: e.x, y: e.y };
  }

  /** Called once the flight sim has added an outdoor pickup to its target's troop: checkpoint here, deliver a full troop. */
  finishPickup(target: number, pos: Vec2): void {
    if (this.phase !== 'flight') return;
    this.checkpoint = { ...pos };
    this.spawn = { ...pos };
    if (this.troops[target]?.full && !this.delivered[target]) {
      this.delivered[target] = true;
      this.order.push(target);
      const id = specimenForTarget(this.level.map.targets[target]!);
      if (id) this.specimens.push({ id }); // v4 specimens
      if (this.deliveredCount === this.delivered.length) this.phase = 'done';
    }
  }

  get specimenCount(): number {
    return this.delivered.reduce((n, done, i) => n + (this.troops[i]?.caught.size ?? Number(done)), 0);
  }

  /** The abduction ended. Returns the next phase. */
  finishAbduct(res: AbductResult): RunPhase {
    if (this.phase === 'sunrise') return this.phase;
    const cur = this.current;
    if (!cur) return this.phase;
    this.totals.bonks += res.bonks;
    this.totals.snores += res.snores;
    this.totals.beamSec += res.timeSec;
    this.lastRoom = { roomId: cur.roomId, result: res };
    if (res.photo && (res.delivered || !this.photo)) this.photo = res.photo;
    if (res.delivered && !res.aborted) {
      if (res.woke) this.woke++;
      this.delivered[cur.target] = true;
      this.order.push(cur.target);
      this.totals.dignity += res.dignity;
      this.totals.items.push(...res.itemsStolen);
      this.totals.rooms.push(cur.roomId);
      for (const item of res.itemsStolen) this.trophies.push({ item, room: cur.roomId }); // v4 trophy room
      const human = ROOMS[cur.roomId]?.human;
      if (human) this.specimens.push({ id: human, room: cur.roomId }); // v4 specimens
      if (res.probeReadings) this.probeReadings.push(...res.probeReadings);
      this.checkpoint = this.ringPos(cur.target, cur.entry);
      this.spawn = { ...this.checkpoint };
      this.lastFail = null;
      this.current = null;
      this.phase = this.deliveredCount >= this.delivered.length ? 'done' : 'flight';
      if (this.phase === 'flight') this.legs++;
      return this.phase;
    }
    if (res.aborted) this.aborts++;
    else this.failedAbductions++;
    this.lastFail = { target: cur.target, entry: cur.entry, roomId: cur.roomId, reason: res.aborted ? undefined : res.failReason ?? 'woke', by: res.failBy };
    this.phase = 'choice';
    return this.phase;
  }

  /** Choice: retry the same route. */
  retry(): RoomId {
    const f = this.lastFail!;
    return this.startAbduct(f.target, f.entry);
  }

  /** Choice: back to flight, hovering over the building you just failed. */
  backToFlight(): Vec2 {
    const f = this.lastFail;
    this.spawn = f ? this.ringPos(f.target, f.entry) : { ...this.checkpoint };
    this.current = null;
    this.phase = 'flight';
    this.legs++;
    return this.spawn;
  }

  summary(): DeepSummary {
    const mapCollectible = this.collectible?.collectedId;
    return {
      trophies: [...this.trophies],
      specimens: [...this.specimens],
      delivered: this.deliveredCount,
      elapsedSec: this.elapsed,
      spotted: this.spotted,
      failedAbductions: this.failedAbductions,
      woke: this.woke,
      sunrise: this.phase === 'sunrise',
      ...(mapCollectible ? { mapCollectible } : {}),
    };
  }
}

/**
 * One flight and one room (the L1/L2 scenes until docs/ENGINE-MERGE.md F6) as the record a report reads: the
 * level's specimens delivered or not (one on L1/L2), the room's own counts, the flight's sightings and pickup.
 * Agrees with `summaryOfAttempt`.
 */
export function recordOfAttempt(level: LevelDef, levelIndex: number, abduct: AbductResult, flight: FlightResult): ShiftRecord {
  const ok = abduct.delivered && !abduct.aborted;
  const elapsed = flight.timeSec + abduct.timeSec;
  const budget = isDeep(level) ? level.budgetSec : Infinity;
  const delivered = ok ? targetCount(level) : 0;
  return {
    level,
    levelIndex,
    phase: 'done',
    elapsed,
    flightSec: flight.timeSec,
    budget,
    remaining: Math.max(0, budget - elapsed),
    order: Array.from({ length: delivered }, (_, i) => i),
    deliveredCount: delivered,
    specimenCount: delivered,
    spotted: flight.spotted,
    failedAbductions: ok || abduct.aborted ? 0 : 1,
    aborts: abduct.aborted ? 1 : 0,
    totals: {
      bonks: abduct.bonks,
      snores: abduct.snores,
      items: ok ? [...abduct.itemsStolen] : [],
      rooms: ok ? [flight.roomId] : [],
      dignity: ok ? abduct.dignity : 0,
      beamSec: abduct.timeSec,
    },
    lastRoom: { roomId: flight.roomId, result: abduct },
    photo: abduct.photo,
    probeReadings: ok ? abduct.probeReadings ?? [] : [],
    collectible: { collectedId: flight.mapCollectible },
  };
}

/**
 * A failed or abandoned L1/L2 room as the room-choice card reads it (docs/ENGINE-MERGE.md G1, Q4): the specimen still
 * to deliver, the route that failed, and the attempt's flight time on a stopwatch with no deadline. The abandoned room's
 * own time is not charged, as before: the attempt's time is its flight plus the room that delivers.
 */
export function choiceOfAttempt(level: LevelDef, abduct: AbductResult, flight: FlightResult): ChoiceRecord {
  const entry = Math.max(0, levelRooms(level).indexOf(flight.roomId));
  const elapsed = flight.timeSec;
  return {
    level,
    lastFail: {
      target: 0,
      entry,
      roomId: flight.roomId,
      reason: abduct.aborted ? undefined : abduct.failReason ?? 'woke',
      by: abduct.failBy,
    },
    failedAbductions: abduct.aborted ? 0 : 1,
    delivered: Array.from({ length: targetCount(level) }, () => false),
    elapsed,
    budget: Infinity,
    remaining: Infinity,
    deadlineWarning: 0,
    clockText: () => stopwatchText(elapsed),
  };
}
