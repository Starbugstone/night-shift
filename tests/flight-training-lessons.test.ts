// Engine merge, unit F4 (docs/ENGINE-MERGE.md): the training shifts' flight lessons, Zib's lines and the lock tick
// are level data that the one engine reads.
//
// - Lessons: the prompt on screen is the same as the tutorial flight's, frame for frame, on every safe approach, on
//   a first play and on a replay, for a steady hand and for the evaluator's human hands. The tutorial flight is gone
//   (F7): its timelines and lock ticks are frozen in tests/fixtures/flight-training-lessons.json, recorded from
//   `FlightScene` at preprod 6ec6954 with the same hands.
// - Zib (Q5): the engine's cadence (one line per cause per flight), in the training wording.
// - The lock tick (Q6): on the training shifts as before, and on every other level (LOCK_TICK_EVERYWHERE, approved 2026-11-29).
// - No level that already flew the deep engine sets any of the new fields, and its lines are worded as before.
import { afterEach, describe, expect, it } from 'vitest';
import type { FlightAutopilotIntent } from '../src/contracts';
import { DeepFlightScene, LOCK_TICK_EVERYWHERE } from '../src/flight/deep-scene';
import { flightLesson, lessonIcon, stepLessons, stepLessonsDone } from '../src/flight/views/progression-hint';
import { LANGS, setLang, tr } from '../src/i18n';
import { FIELD_CHECK } from '../src/levels/field-check';
import { deepZibLine, flightZibLine, hasOwnLine, type DeepZibEvent, type FlightCue, type ZibEvent } from '../src/levels/humor';
import { isTraining, LEVELS } from '../src/levels/levels';
import { DeepRun } from '../src/levels/run';
import type { LevelDef } from '../src/levels/types';
import { PROFILES, humanSteering } from './difficulty/human';
import { DT, TRAINING, beelineHand, flightContext, flyDeep, press, routeTo, waypointHand, type Cockpit, type Flight, type Heard } from './training-flight-harness';
import tutorial from './fixtures/flight-training-lessons.json';

/** The tutorial flight at 6ec6954: each prompt change (`frame:text`) by `room|first or replay|hand|lang`, the lock ticks and lock frame by room. */
const OLD = tutorial as { prompts: Record<string, string[]>; ticks: Record<string, string[]>; locks: Record<string, number> };

afterEach(() => setLang('en'));

/** The game shows first-play lessons on the first level only, until it is delivered (src/core/game.ts). */
const firstPlays = (level: LevelDef): boolean[] => LEVELS.indexOf(level) === 0 ? [true, false] : [false];

/** The evaluator's hand: the waypoint plan through a human's lag, tremor and drift. */
function humanHand(route: ReturnType<typeof routeTo>, profile: keyof typeof PROFILES, seed: number): (c: Cockpit) => FlightAutopilotIntent {
  const plan = waypointHand(route);
  const human = humanSteering(PROFILES[profile], seed);
  let t = 0;
  return (c) => {
    const want = plan.intent(c);
    const out = human(want, t, c.x - c.camX, c.y - c.camY, plan.mode());
    t += DT;
    return out;
  };
}

/** Each change of the text on screen, as `frame:text`. */
function changes(flight: Flight, pick: (f: Flight['frames'][number]) => string): string[] {
  const out: string[] = [];
  let last = '';
  flight.frames.forEach((frame, i) => {
    const text = pick(frame);
    if (text !== last) out.push(`${i}:${text || '-'}`);
    last = text;
  });
  return out;
}

const lines = (flight: Flight): string[] => changes(flight, f => f.zib).map(c => c.slice(c.indexOf(':') + 1)).filter(c => c !== '-');

describe.each(TRAINING)('$id flight lessons as level data', (level) => {
  const hands = [
    { hand: 'a steady hand', key: 'steady', make: (route: ReturnType<typeof routeTo>) => waypointHand(route).intent },
    { hand: 'the skilled model', key: 'skilled', make: (route: ReturnType<typeof routeTo>) => humanHand(route, 'skilled', 3) },
    { hand: 'the casual model', key: 'casual', make: (route: ReturnType<typeof routeTo>) => humanHand(route, 'casual', 5) },
  ];
  const cases = level.map.targets.flatMap((t) => t.entries).flatMap(entry => firstPlays(level).flatMap(firstPlay => hands.map(h => ({ entry, room: entry.roomId, firstPlay, ...h }))));

  it.each(cases)('$room, first play $firstPlay, $hand: the same prompt every frame', ({ entry, firstPlay, make, key }) => {
    for (const lang of LANGS) {
      setLang(lang);
      const old = OLD.prompts[`${entry.roomId}|${firstPlay ? 'first' : 'replay'}|${key}|${lang}`];
      expect(old, 'recorded from the tutorial flight').toBeDefined();
      const deep = flyDeep(level, make(routeTo(entry)), { firstPlay });
      expect(deep.room).toBe(entry.roomId);
      expect(deep.spotted, 'a safe approach').toBe(0);
      expect(changes(deep, f => f.prompt)).toEqual(old);
    }
    setLang('en');
    // the lessons were on screen: an empty timeline on both sides would pass
    const shown = changes(flyDeep(level, make(routeTo(entry)), { firstPlay }), f => f.prompt);
    if (firstPlay || level.map.lessonZones?.some(z => !z.firstPlay)) expect(shown.length).toBeGreaterThan(1);
    else expect(shown).toEqual([]);
  });

  it('shows each lesson with the gesture it asks for', () => {
    const ctx = flightContext(true);
    const run = new DeepRun(level, LEVELS.indexOf(level));
    const scene = new DeepFlightScene({ ctx, level: level, run, onLocked() {}, onSunrise() {}, onQuit() {} });
    const words = tr();
    if (level.flightLessons) {
      expect(lessonIcon(scene, words.flight.tutDrag)).toBe('drag');
      expect(lessonIcon(scene, words.flight.tutRelease)).toBe('release');
      expect(lessonIcon(scene, words.flight.tutHold)).toBe('hold');
    }
    for (const zone of level.map.lessonZones ?? []) expect(lessonIcon(scene, words.lessons[zone.lesson])).toBe('drag');
  });

  it('keeps each area lesson to its zone', () => {
    for (const zone of level.map.lessonZones ?? []) {
      const ctx = flightContext(true);
      const run = new DeepRun(level, LEVELS.indexOf(level));
      const scene = new DeepFlightScene({ ctx, level: level, run, onLocked() {}, onSunrise() {}, onQuit() {} });
      const tip = tr().lessons[zone.lesson];
      const at = (x: number, y: number): string => {
        scene.sim.saucer.x = x;
        scene.sim.saucer.y = y;
        return flightLesson(scene);
      };
      expect(at(zone.x + zone.w / 2, zone.y + zone.h / 2)).toBe(tip);
      expect(at(zone.x + zone.w / 2, zone.y - 1)).not.toBe(tip);
      expect(at(zone.x + zone.w / 2, zone.y + zone.h + 1)).not.toBe(tip);
    }
  });
});

describe('the steering steps', () => {
  const level = { flightLessons: ['drag', 'letGo', 'hold'] } as const;

  it('come one after the other: dragged far enough, let go, lock filling', () => {
    const run = {};
    stepLessons(run, level, 150, false, false, false);
    expect(stepLessonsDone(run)).toBe(0);
    stepLessons(run, level, 60, false, false, false);
    expect(stepLessonsDone(run)).toBe(1);
    // filling the lock early does not skip "let go"
    stepLessons(run, level, 0, false, true, false);
    expect(stepLessonsDone(run)).toBe(1);
    stepLessons(run, level, 0, true, false, false);
    expect(stepLessonsDone(run)).toBe(2);
    stepLessons(run, level, 0, false, true, false);
    expect(stepLessonsDone(run)).toBe(3);
  });

  it('are all learned at the lock, and stay learned for the rest of the shift', () => {
    const run = {};
    stepLessons(run, level, 10, false, false, true);
    expect(stepLessonsDone(run)).toBe(3);
    stepLessons(run, level, 0, false, false, false);
    expect(stepLessonsDone(run)).toBe(3);
    expect(stepLessonsDone({})).toBe(0);
  });

  it('pass two steps in one frame when both are done', () => {
    const run = {};
    stepLessons(run, level, 500, true, false, false);
    expect(stepLessonsDone(run)).toBe(2);
  });

  it('do nothing on a level without them', () => {
    const run = {};
    stepLessons(run, {}, 500, true, true, true);
    expect(stepLessonsDone(run)).toBe(0);
  });
});

describe.each(TRAINING)('$id: Zib in the training wording, at the engine’s cadence', (level) => {
  const pool = (cue: FlightCue): readonly string[] => tr().humor.zib[level.zib![cue]!];
  const own = (): string[] => (Object.keys(level.zib!) as FlightCue[]).flatMap(cue => [...pool(cue)]);

  it('words every cause on its map and the moments of every flight', () => {
    expect(level.zib).toBeDefined();
    for (const cue of ['start', 'highSus', 'nearRing', 'locked', 'respawn'] as const) expect(hasOwnLine(level, cue), cue).toBe(true);
    const causes = new Set<string>(level.map.hazards.map(h => h.type === 'car' ? h.role : h.type === 'wire' ? 'wire' : h.type));
    for (const cause of causes) expect(hasOwnLine(level, cause as FlightCue), cause).toBe(true);
    for (const lang of LANGS) {
      setLang(lang);
      for (const cue of Object.keys(level.zib!) as FlightCue[]) {
        expect(pool(cue).length, `${lang} ${cue}`).toBeGreaterThan(0);
        for (let seed = 0; seed < 4; seed++) expect(pool(cue)).toContain(flightZibLine(level, cue, seed));
      }
    }
  });

  it.each(level.map.targets.flatMap((t) => t.entries).map(entry => ({ entry, room: entry.roomId })))('a safe approach to $room says only training lines, each cause once, the opener at the level\'s openerAt', ({ entry }) => {
    const deep = flyDeep(level, waypointHand(routeTo(entry)).intent);
    const said = lines(deep);
    expect(said.length).toBeGreaterThan(0);
    for (const line of said) expect(own(), line).toContain(line);
    for (const cue of Object.keys(level.zib!) as FlightCue[]) {
      expect(said.filter(line => pool(cue).includes(line)).length, `${cue} said more than once`).toBeLessThanOrEqual(1);
    }
    // F6: the training opener comes at 0.6 s, under the banner, as the tutorial flight said it (`openerAt`)
    const first = changes(deep, f => f.zib)[0]!;
    expect(pool('start')).toContain(said[0]!);
    const at = Number(first.split(':')[0]) * DT;
    expect(at).toBeGreaterThanOrEqual(level.openerAt! - DT);
    expect(at).toBeLessThanOrEqual(level.openerAt! + 2 * DT);
  });

  it('says a respawn line after a sighting, and the high-suspicion line once on the way to it', () => {
    const entry = level.map.targets.flatMap((t) => t.entries)[0]!;
    // a straight hold is caught; the tap sends the saucer back to the launch, and Zib shrugs it off
    const caught = flyDeep(level, beelineHand(entry), { limitSec: 12 });
    expect(caught.spotted).toBeGreaterThan(0);
    const after = caught.frames.findIndex((f, i) => i > 0 && caught.frames[i - 1]!.state === 'spotted' && f.state === 'fly');
    expect(after).toBeGreaterThan(0);
    expect(pool('respawn')).toContain(caught.frames[after]!.zib);
    // caught with the fuse past 70%: the high-suspicion line was said on the way, once
    const said = lines(caught);
    expect(said.filter(line => pool('highSus').includes(line)).length).toBe(1);
  });
});

describe('the lock tick', () => {
  const ticks = (heard: Heard[]): string[] => heard.filter(h => h.name === 'lock_progress').map(h => `${h.frame}@${h.intensity!.toFixed(3)}`);

  it.each(TRAINING.flatMap(level => level.map.targets.flatMap((t) => t.entries).map(entry => ({ level, entry, room: entry.roomId }))))('$room ticks as on the tutorial flight: each quarter, never on the lock frame', ({ level, entry }) => {
    const old = OLD.ticks[entry.roomId]!;
    const deep = flyDeep(level, waypointHand(routeTo(entry)).intent);
    expect(old.length).toBe(3);
    expect(ticks(deep.heard)).toEqual(old);
    expect(deep.lockedAt).toBe(OLD.locks[entry.roomId]);
    expect(deep.heard.filter(h => h.name === 'lock_on').map(h => h.frame)).toEqual([deep.lockedAt]);
    expect(deep.heard.some(h => h.name === 'lock_progress' && h.frame === deep.lockedAt)).toBe(false);
  });

  it('ticks on every other level too (Q6, approved 2026-11-29)', () => {
    expect(LOCK_TICK_EVERYWHERE).toBe(true);
    for (const level of [...LEVELS.filter((l) => !isTraining(l)), FIELD_CHECK]) {
      expect(level.lockTick, level.id).toBeUndefined();
      const heard: Heard[] = [];
      const ctx = flightContext(false, heard);
      const run = new DeepRun(level, Math.max(0, LEVELS.indexOf(level)));
      const scene = new DeepFlightScene({ ctx, level, run, onLocked() {}, onSunrise() {}, onQuit() {} });
      // hover in the first ring under a long shield: only the lock is under test here
      const ring = scene.sim.rings[0]!;
      scene.sim.place(ring.x, ring.y, 30);
      press(ctx.pointer);
      for (let f = 0; f < 90 && scene.state === 'fly'; f++) scene.update(DT);
      const names = new Set(heard.map(h => h.name));
      expect(names.has('lock_on') || scene.sim.justCaught >= 0 || run.specimenCount > 0, `${level.id}: the hover locked`).toBe(true);
      expect(names.has('lock_progress'), `${level.id} ticks`).toBe(true);
    }
  });
});

describe('levels that already flew the deep engine', () => {
  const flown = [...LEVELS.filter((l) => !isTraining(l)), FIELD_CHECK];

  it('set none of the new fields', () => {
    expect(flown.length).toBeGreaterThan(10);
    for (const level of flown) {
      expect(level.flightLessons, `${level.id} flightLessons`).toBeUndefined();
      expect(level.zib, `${level.id} zib`).toBeUndefined();
      expect(level.lockTick, `${level.id} lockTick`).toBeUndefined();
      expect(level.openerAt, `${level.id} openerAt`).toBeUndefined();
      expect(level.map.lessonZones, `${level.id} lessonZones`).toBeUndefined();
      expect(level.map.theme === 'farm' || level.map.theme === 'town', `${level.id} theme`).toBe(false);
      for (const h of level.map.hazards) {
        if (h.type === 'car') expect(h.role === 'driver' || h.turnRate !== undefined || h.noseLen !== undefined || h.turnLead !== undefined, `${level.id} car`).toBe(false);
        if (h.type === 'neon') expect(h.flicker !== undefined || h.letters !== undefined, `${level.id} neon`).toBe(false);
        if (h.type === 'dog') expect([h.dozing, h.barkEvery, h.barkOnEntry], `${level.id} dog`).toEqual([undefined, undefined, undefined]);
      }
    }
  });

  it('are worded as before: every line still comes from the shared pool, with the same pick', () => {
    for (const lang of LANGS) {
      setLang(lang);
      const events = Object.keys(tr().humor.deepZib) as DeepZibEvent[];
      expect(events.length).toBeGreaterThan(40);
      for (const level of flown) for (const evt of events) for (let seed = 0; seed < 5; seed++) {
        expect(flightZibLine(level, evt, seed)).toBe(deepZibLine(evt, seed));
      }
    }
  });

  it('never speak at the two moments only the training shifts word', () => {
    for (const level of flown) for (const cue of ['start', 'highSus', 'neon'] as const) expect(hasOwnLine(level, cue), `${level.id} ${cue}`).toBe(false);
    const pools: ZibEvent[] = ['start', 'highSus'];
    for (const pool of pools) expect(tr().humor.zib[pool].length).toBeGreaterThan(0);
  });
});
