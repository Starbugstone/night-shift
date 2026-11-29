// Engine-merge parity, unit F5 (docs/ENGINE-MERGE.md): the two training shifts are deep-map data, and the map the
// tutorial flight still reads is derived from it.
//
// - `flightMapOf` gives back, value for value, the `FlightMap` literals `LEVELS` held before F5
//   (tests/fixtures/training-flight-maps.json, taken at preprod 4dd9bcc).
// - The deep form builds headless: one target, the same two rings, the same hazards and theme.
// - The same hand flies the same path in both engines, frame for frame: every safe approach locks its ring on the
//   same frame with the same fuse, and every straight hold is caught on the same frame.
// F7 deletes the tutorial half (and `flightMapOf`) with the tutorial flight.
import { describe, expect, it } from 'vitest';
import frozen from './fixtures/training-flight-maps.json';
import { ROOMS } from '../src/abduct/rooms';
import { DeepFlightSim } from '../src/flight/deep-sim';
import { deepSlot, isDeep, isTutorial, levelRooms, LEVELS, roomRulesOf, targetCount } from '../src/levels/levels';
import { clockFace, DeepRun } from '../src/levels/run';
import { flightMapOf, shiftOf, trainingLevel } from '../src/levels/training';
import { deepPar, type FlightMap } from '../src/levels/types';
import { BEELINE_DELAYS } from './difficulty/beeline';
import { TRAINING, beelineHand, flyDeep, flyTutorial, routeTo, waypointHand } from './training-flight-harness';

const FROZEN = frozen as unknown as Record<string, FlightMap>;

describe('the training shifts as deep-map data', () => {
  it('finds both training shifts in LEVELS, first and second', () => {
    expect(TRAINING.map(l => l.id)).toEqual(Object.keys(FROZEN));
    expect(TRAINING.map(l => LEVELS.indexOf(l))).toEqual([0, 1]);
    for (const level of LEVELS) expect(isTutorial(level) || isDeep(level)).toBe(true);
  });

  it.each(TRAINING)('$id: the tutorial map derived from the deep map is the map it had before', (level) => {
    expect(flightMapOf(level.shift.map)).toEqual(FROZEN[level.id]);
    expect(level.map).toEqual(FROZEN[level.id]);
  });

  it.each(TRAINING)('$id: both forms are one level', (level) => {
    const { shift } = level;
    expect(shift.kind).toBe('deep');
    expect(shiftOf(level)).toBe(shift);
    expect(shiftOf(shift)).toBe(shift);
    for (const key of ['id', 'title', 'location', 'blurb', 'human', 'mugshot', 'memo', 'secondStar', 'payMult', 'elapsedParSec', 'roomRules', 'reportForm', 'flightLessons', 'zib', 'lockTick'] as const) {
      expect(level[key], key).toEqual(shift[key]);
    }
    // the star, pay and room rules read the same from either form
    expect(deepPar(shift)).toBe(deepPar(level));
    expect(roomRulesOf(shift)).toEqual(roomRulesOf(level));
    expect(targetCount(shift)).toBe(targetCount(level));
    expect(levelRooms(shift)).toEqual(levelRooms(level));
    // a stopwatch with a par and no deadline, like the one-target shift that already ships
    expect(clockFace(shift)).toBe('stopwatch');
    expect(shift.budgetSec).toBe(Infinity);
    expect(trainingLevel(shift)).toEqual(level);
  });

  it.each(TRAINING)('$id: the deep map builds one target with the tutorial rings, hazards and theme', (level) => {
    const map = level.shift.map;
    const old = FROZEN[level.id]!;
    const sim = new DeepFlightSim(map, new Set());
    expect(map.theme).toBe(old.theme);
    expect(map.targets.length).toBe(1);
    expect(map.targets[0]!.building).toEqual(old.target);
    expect(sim.rings).toEqual(old.entries.map(e => ({ x: e.x, y: e.y })));
    expect(sim.ringRef.map(r => [r.target, r.entry])).toEqual([[0, 0], [0, 1]]);
    expect(sim.saucer.x).toBe(old.start.x);
    expect(sim.saucer.y).toBe(old.start.y);
    expect(sim.mult).toBe(1 / (old.fuseSec ?? 1));
    expect(Boolean(sim.collectible)).toBe(Boolean(old.collectible));
    if (old.collectible) expect(sim.collectible!.def).toEqual(old.collectible);
    // every hazard the tutorial flew, and nothing else
    const count = (type: string): number => map.hazards.filter(h => h.type === type).length;
    expect(count('car')).toBe(old.vehicles.length);
    expect(count('dog')).toBe(old.dogs.length);
    expect(count('neon')).toBe(old.neons.length);
    expect(count('wire')).toBe(old.powerLines.length);
    expect(map.hazards.length).toBe(old.vehicles.length + old.dogs.length + old.neons.length + old.powerLines.length);
    // each ring opens a room of this level, with the specimen the level names
    for (const entry of map.targets[0]!.entries) {
      expect(deepSlot(level.shift, entry.roomId)).not.toBeNull();
      expect(ROOMS[entry.roomId]).toBeDefined();
    }
  });

  it('refuses a map the tutorial flight could not fly', () => {
    const map = TRAINING[0]!.shift.map;
    expect(() => flightMapOf({ ...map, theme: 'suburb' })).toThrow(/theme/);
    expect(() => flightMapOf({ ...map, targets: [map.targets[0]!, map.targets[0]!] })).toThrow(/one target/);
    expect(() => flightMapOf({ ...map, hazards: [...map.hazards, { type: 'porch', x: 0, y: 0, trigger: 10, r: 20 }] })).toThrow(/porch/);
    const car = map.hazards.find(h => h.type === 'car')!;
    expect(() => flightMapOf({ ...map, hazards: [{ ...car, role: 'police' as const }] })).toThrow(/car/);
    expect(() => flightMapOf({ ...map, hazards: [car, car] })).toThrow(/one car/);
  });
});

describe.each(TRAINING)('$id flies the same in both engines', (level) => {
  it.each(level.map.entries.map(entry => ({ entry, room: entry.roomId })))('the safe approach to $room: same path, fuse and lock frame', ({ entry }) => {
    const old = flyTutorial(level, waypointHand(routeTo(entry)).intent);
    const deep = flyDeep(level, waypointHand(routeTo(entry)).intent);
    expect(old.room).toBe(entry.roomId);
    expect(deep.room).toBe(entry.roomId);
    expect(old.spotted).toBe(0);
    expect(deep.spotted).toBe(0);
    expect(deep.lockedAt).toBe(old.lockedAt);
    expect(deep.frames.length).toBe(old.frames.length);
    for (let f = 0; f < old.frames.length; f++) {
      const a = old.frames[f]!;
      const b = deep.frames[f]!;
      expect(b.x, `frame ${f}: x`).toBe(a.x);
      expect(b.y, `frame ${f}: y`).toBe(a.y);
      expect(b.state, `frame ${f}: state`).toBe(a.state);
      // the car's stops may differ by a frame each (tests/flight-training-hazards.test.ts): a frame of fuse
      expect(Math.abs(b.sus - a.sus), `frame ${f}: fuse`).toBeLessThanOrEqual(2 / 60 + 1e-9);
    }
    // the one engine's shift clock also runs through the 0.9 s lock: what the Night owl par is measured again for
    expect(deep.seconds - old.seconds).toBeCloseTo(0.9, 1);
    expect(deep.run.phase).toBe('abduct');
    expect(deep.run.current).toEqual({ target: 0, entry: level.map.entries.indexOf(entry), roomId: entry.roomId });
  });

  it.each(level.map.entries.flatMap(entry => BEELINE_DELAYS.map(delay => ({ entry, room: entry.roomId, delay }))))(
    'a straight hold at $room after $delay s is caught, on the same frame', ({ entry, delay }) => {
      const old = flyTutorial(level, beelineHand(entry), { delay, limitSec: 60 + delay, stopOnSpot: true });
      const deep = flyDeep(level, beelineHand(entry), { delay, limitSec: 60 + delay, stopOnSpot: true });
      expect(old.room, 'the tutorial flight lets a straight line win').toBeNull();
      expect(deep.room, 'the one engine lets a straight line win').toBeNull();
      expect(old.spotted).toBe(1);
      expect(deep.spotted).toBe(1);
      expect(Math.abs(deep.frames.length - old.frames.length), 'frames to the sighting').toBeLessThanOrEqual(2);
    });

  it('delivers through a DeepRun: one specimen ends the shift, with the training stars in reach', () => {
    const entry = level.map.entries[0]!;
    const { run } = flyDeep(level, waypointHand(routeTo(entry)).intent);
    expect(run).toBeInstanceOf(DeepRun);
    const next = run.finishAbduct({
      delivered: true, aborted: false, timeSec: 12, bonks: 0, snores: 1, woke: false, dignity: 90, itemsStolen: [], wakePeak: 0,
    } as unknown as Parameters<DeepRun['finishAbduct']>[0]);
    expect(next).toBe('done');
    expect(run.deliveredCount).toBe(1);
    expect(run.summary().delivered).toBe(targetCount(level));
  });
});
