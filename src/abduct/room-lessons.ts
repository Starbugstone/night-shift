// v0.2 teaching: first-encounter prompts for room hazards that no route label or memo line teaches.
// A prompt shows in every room of the level that introduces its hazard kind (the first level in LEVELS
// order with that kind in one of its rooms), while the chest is near one of those hazards. It is
// worked out from the level and room data, so a moved hazard or a reordered level carries its prompt.
// tests/abduct-room-lessons.test.ts plays each of those rooms on its autopilot route.
// A level's own room tips (`LevelBase.lessons`: point the beam, the souvenir hint) live here too (engine merge A2).
import { tr } from '../i18n';
import { LEVELS, levelRooms } from '../levels/levels';
import type { LessonId } from '../levels/types';
import { ROOMS } from './rooms/index';
import { SOUVENIR_HINT } from './souvenir';
import type { Hazard } from './rooms/interior';
import type { Area, Room } from './rooms/layout';
import { draftWay } from './zone-tells';

/**
 * What a prompt teaches: a hazard kind, or one way a draught pushes. A draught has a prompt per way
 * (REGRESSIONS A12: one "pushes up" prompt once showed in a flue that pushes down), and each way is taught
 * on the first level where it blows.
 */
export type LessonTopic = Exclude<Hazard['kind'], 'draft'> | 'draftUp' | 'draftDown' | 'draftLeft' | 'draftRight';
type Kind = LessonTopic;

const DRAFT_TOPIC = { up: 'draftUp', down: 'draftDown', left: 'draftLeft', right: 'draftRight' } as const;

/** The topic a hazard's prompt belongs to: its kind, or for a draught the way its force pushes. */
export function lessonTopic(h: Hazard): LessonTopic {
  return h.kind === 'draft' ? DRAFT_TOPIC[draftWay(h)] : h.kind;
}

/** The prompt for each taught topic (EN + FR in `lessons`, under the topic's own name). */
export const ROOM_HAZARD_LESSONS: Partial<Record<LessonTopic, () => string>> = {
  patrol: () => tr().lessons.patrol,
  fragile: () => tr().lessons.fragile,
  // zone tells: the prompt says the way the air really pushes, and what to do about it. No room blows left yet:
  // the first one fails tests/abduct-zone-tells.test.ts until `draftLeft` has its prompt here and in EN and FR.
  draftUp: () => tr().lessons.draftUp,
  draftDown: () => tr().lessons.draftDown,
  draftRight: () => tr().lessons.draftRight,
  // zone tells: the sound zones (a floor that creaks under a hurried drag, a speaker that thumps in its ring)
  creak: () => tr().lessons.creak,
  speaker: () => tr().lessons.speaker,
  camera: () => tr().lessons.camera,
  pop: () => tr().lessons.pop,
};

/** The prompt comes up this many px from the hazard's footprint. */
export const ROOM_LESSON_NEAR = 170;
/**
 * A patrol walks towards you, so its prompt comes up further out. At 170 px no L3 autopilot
 * route ever showed it: the closest pass, over the watch dog's beat in Gary's garage, is about 200 px out.
 */
const NEAR_BY_KIND: Partial<Record<Kind, number>> = { patrol: 240 };

/** How far from a hazard of this kind its prompt comes up, px. */
export function lessonNear(kind: Kind): number {
  return NEAR_BY_KIND[kind] ?? ROOM_LESSON_NEAR;
}

function outside(a: Area, x: number, y: number): number {
  return outsideBox(a.x, a.y, a.w, a.h, x, y);
}

/** px from (x, y) to the box (0 inside); takes numbers so a per-frame caller builds no Area (REGRESSIONS E20). */
function outsideBox(ax: number, ay: number, aw: number, ah: number, x: number, y: number): number {
  return Math.hypot(Math.max(ax - x, 0, x - ax - aw), Math.max(ay - y, 0, y - ay - ah));
}

/** px from (x, y) to where the hazard acts: what it sweeps, covers or sees. */
export function hazardReach(h: Hazard, x: number, y: number): number {
  switch (h.kind) {
    case 'patrol': {
      const dx = Math.abs(h.dx);
      const dy = Math.abs(h.dy);
      return outsideBox(h.sprite.x - dx, h.sprite.y - dy, h.sprite.w + dx * 2, h.sprite.h + dy * 2, x, y);
    }
    case 'fragile': return outside(h.sprite, x, y);
    case 'draft':
    case 'creak':
    case 'pop': return outside(h.area, x, y);
    case 'speaker': return Math.max(0, Math.hypot(x - h.sprite.x - h.sprite.w / 2, y - h.sprite.y - h.sprite.h / 2) - h.radius);
    case 'camera': return Math.max(0, Math.hypot(x - h.x, y - h.y) - h.range);
    default: return Infinity;
  }
}

let teaching: Map<Room, ReadonlySet<Kind>> | null = null;

/** The kinds each room teaches: the rooms of each kind's first level. */
export function roomTeaches(room: Room): ReadonlySet<Kind> {
  if (!teaching) {
    teaching = new Map();
    const done = new Set<Kind>();
    for (const level of LEVELS) {
      const fresh = new Set<Kind>();
      for (const id of levelRooms(level)) {
        for (const h of ROOMS[id].interior?.building.hazards ?? []) {
          const topic = lessonTopic(h);
          if (ROOM_HAZARD_LESSONS[topic] && !done.has(topic)) fresh.add(topic);
        }
      }
      for (const id of levelRooms(level)) {
        const kinds = new Set((ROOMS[id].interior?.building.hazards ?? []).map(lessonTopic).filter(k => fresh.has(k)));
        if (kinds.size) teaching.set(ROOMS[id], new Set([...(teaching.get(ROOMS[id]) ?? []), ...kinds]));
      }
      for (const k of fresh) done.add(k);
    }
  }
  return teaching.get(room) ?? EMPTY;
}

const EMPTY: ReadonlySet<Kind> = new Set();

/**
 * The hazard kind whose prompt shows for a chest at (x, y), or null. `pad` widens the zone of the prompt
 * already showing. Among the kinds in range, the nearest one not yet in `shown` wins over a
 * nearer kind already taught, so a patrol beside a fragile vase still gets its turn.
 */
export function roomHazardKind(room: Room, x: number, y: number, pad: number, shown: ReadonlySet<Kind> = EMPTY): Kind | null {
  const kinds = roomTeaches(room);
  if (kinds.size === 0) return null;
  let best: Kind | null = null;
  let bestFresh = false;
  let nearest = Infinity;
  const hazards = room.interior?.building.hazards;
  if (!hazards) return null;
  for (const h of hazards) {
    const topic = lessonTopic(h);
    if (!kinds.has(topic)) continue;
    const reach = hazardReach(h, x, y);
    if (reach >= lessonNear(topic) + pad) continue;
    const fresh = !shown.has(topic);
    if ((fresh && !bestFresh) || (fresh === bestFresh && reach < nearest)) {
      best = topic;
      bestFresh = fresh;
      nearest = reach;
    }
  }
  return best;
}

/** The room prompt for a chest at (x, y), or ''. `pad` widens the zone of the prompt already showing. */
export function roomHazardLesson(room: Room, x: number, y: number, pad: number, shown?: ReadonlySet<Kind>): string {
  const kind = roomHazardKind(room, x, y, pad, shown);
  return kind ? ROOM_HAZARD_LESSONS[kind]!() : '';
}

/**
 * The lessons a level teaches in its rooms (`LevelBase.lessons`), and when each shows. `firstPlay`: only until the
 * level's first delivery. A room tip outranks the turn hint, and a held grip outranks both.
 */
export const LESSONS: Readonly<Record<LessonId, { text: () => string; firstPlay: boolean }>> = {
  // until the first drag moves the beam
  pointBeam: { text: () => tr().abduct.pointBeam, firstPlay: true },
  // the loose item, from SOUVENIR_HINT.delay after the first lift for SOUVENIR_HINT.seconds, or until it is grabbed
  souvenirHint: { text: () => tr().abduct.souvenirHint, firstPlay: false },
};

/** What a room tip reads from the room simulation (`AbductSimulation` has it). */
export interface TipState {
  readonly elapsed: number;
  readonly moved: boolean;
  readonly delivered: boolean;
  readonly failure: unknown;
  readonly item: { readonly captured: boolean };
  readonly body: { readonly gripActive: boolean };
}

/** One room attempt's prompts, remembering which kinds have shown so each gets its turn. */
export class RoomLessons {
  private readonly shown = new Set<Kind>();
  /** The prompt on screen: it stays until the chest leaves its zone, then counts as shown (no one-frame flips). */
  private active: Kind | null = null;
  private readonly pointBeam: boolean;
  private readonly souvenir: boolean;
  private dragged = false;
  /** Room time of the first lift, -1 before it. */
  private liftAt = -1;

  /**
   * @param lessons The level's lessons (`LevelBase.lessons`).
   * @param firstPlay The level has never been delivered.
   */
  constructor(private readonly room: Room, lessons: readonly LessonId[] = [], firstPlay = false) {
    const on = (id: LessonId): boolean => lessons.includes(id) && (firstPlay || !LESSONS[id].firstPlay);
    this.pointBeam = on('pointBeam');
    this.souvenir = on('souvenirHint');
  }

  /** The lessons of the level a room scene plays (`AbductStart`): none for a level id that isn't in LEVELS. */
  static forStart(room: Room, start: { readonly levelId: string; readonly firstPlay?: boolean }): RoomLessons {
    return new RoomLessons(room, LEVELS.find(l => l.id === start.levelId)?.lessons, start.firstPlay);
  }

  /** The scene calls this when a drag first moves the beam. */
  drag(): void {
    this.dragged = true;
  }

  /** The scene calls this after every room step. */
  step(sim: TipState): void {
    if (this.liftAt < 0 && sim.moved) this.liftAt = sim.elapsed;
  }

  /** Seconds the turn hint waits after the first drag: it gets its full time after the souvenir hint. */
  get turnHintWait(): number {
    return this.souvenir ? SOUVENIR_HINT.delay + SOUVENIR_HINT.seconds : 0;
  }

  /** The room tip on screen this frame, or null. */
  roomTip(sim: TipState): LessonId | null {
    if (this.pointBeam && !this.dragged && !sim.delivered) return 'pointBeam';
    return this.souvenirShows(sim) ? 'souvenirHint' : null;
  }

  /** The souvenir hint shows (its marker over the item too). */
  souvenirShows(sim: TipState): boolean {
    if (!this.souvenir || this.liftAt < 0 || sim.item.captured || sim.delivered || sim.failure || sim.body.gripActive) return false;
    const since = sim.elapsed - this.liftAt;
    return since >= SOUVENIR_HINT.delay && since < SOUVENIR_HINT.delay + SOUVENIR_HINT.seconds;
  }

  /** This frame's prompt for a chest at (x, y), or ''. */
  tip(x: number, y: number, pad: number): string {
    if (this.active) {
      if (this.inZone(this.active, x, y, pad)) return ROOM_HAZARD_LESSONS[this.active]!();
      this.shown.add(this.active);
      this.active = null;
    }
    this.active = roomHazardKind(this.room, x, y, 0, this.shown);
    return this.active ? ROOM_HAZARD_LESSONS[this.active]!() : '';
  }

  /** Runs every frame while a prompt shows: a plain loop, no closure or empty array (REGRESSIONS E20). */
  private inZone(kind: Kind, x: number, y: number, pad: number): boolean {
    const hazards = this.room.interior?.building.hazards;
    if (!hazards) return false;
    for (let i = 0; i < hazards.length; i++) {
      const h = hazards[i]!;
      if (lessonTopic(h) === kind && hazardReach(h, x, y) < lessonNear(kind) + pad) return true;
    }
    return false;
  }
}
