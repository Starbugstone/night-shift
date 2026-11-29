// Engine-merge parity, unit F5 (docs/ENGINE-MERGE.md): the two training shifts are deep-map data, and the map the
// tutorial flight still reads is derived from it.
//
// - The level data gives back, value for value, the `FlightMap` literals `LEVELS` held before F5
//   (tests/fixtures/training-flight-maps.json, taken at preprod 4dd9bcc), but for the one F6 change named below.
// - The deep form builds headless: one target, the same two rings, the same hazards and theme.
// - The game flies it on the one engine (F6); tests/flight-tutorial-parity.test.ts compares it with the tutorial
//   flight's recorded behaviour, which F7 deleted. G2 made the training shifts plain level data.
import { describe, expect, it } from 'vitest';
import frozen from './fixtures/training-flight-maps.json';
import { ROOMS } from '../src/abduct/rooms';
import { DeepFlightSim } from '../src/flight/deep-sim';
import { deepSlot, isTraining, levelRooms, LEVELS, roomRulesOf, targetCount } from '../src/levels/levels';
import { clockFace, DeepRun } from '../src/levels/run';
import { deepPar, type DeepMap } from '../src/levels/types';
import { TRAINING, flyDeep, routeTo, waypointHand } from './training-flight-harness';

/** The `FlightMap` a training level had before F5 (tests/fixtures/training-flight-maps.json), the shape the tutorial flight read. */
interface OldMap {
  theme: string; collectible?: { id: string; x: number; y: number }; fuseSec?: number; w: number; h: number; start: { x: number; y: number };
  roads: unknown[]; groundProps: unknown[]; props: unknown[]; target: unknown; entries: { roomId: string; x: number; y: number }[];
  vehicles: { dwell: number }[]; dogs: unknown[]; neons: unknown[]; powerLines: unknown[]; lamps: unknown[];
}
const FROZEN = frozen as unknown as Record<string, OldMap>;

/** The level's map in the tutorial flight's terms (what `flightMapOf` gave until G2 deleted it). */
function asTutorialMap(map: DeepMap): unknown {
  const target = map.targets[0]!;
  const vehicleKind = { 'flight/pickup_top': 'pickup', 'flight/van_top': 'van' } as Record<string, string>;
  return {
    theme: map.theme,
    ...(map.collectible ? { collectible: map.collectible } : {}),
    ...(map.fuseSec !== undefined ? { fuseSec: map.fuseSec } : {}),
    w: map.w, h: map.h, start: map.start, roads: map.roads, groundProps: map.groundProps, props: map.props,
    target: target.building, entries: target.entries,
    vehicles: map.hazards.flatMap(h => h.type === 'car' ? [{
      key: h.key, kind: vehicleKind[h.key], path: h.path, speed: h.speed, dwell: h.dwell,
      coneRange: h.coneRange, coneHalf: h.coneHalf, sweepAmp: h.sweepAmp, sweepRate: h.sweepRate,
    }] : []),
    dogs: map.hazards.flatMap(h => h.type === 'dog' ? [{ x: h.x, y: h.y, rMin: h.rMin, rMax: h.rMax, period: h.period }] : []),
    neons: map.hazards.flatMap(h => h.type === 'neon' ? [{ x: h.x, y: h.y, r: h.r, text: h.text }] : []),
    powerLines: map.hazards.flatMap(h => h.type === 'wire' ? [{ ax: h.ax, ay: h.ay, bx: h.bx, by: h.by }] : []),
    lamps: map.lamps,
  };
}

describe('the training shifts as deep-map data', () => {
  it('finds both training shifts in LEVELS, first and second', () => {
    expect(TRAINING.map(l => l.id)).toEqual(Object.keys(FROZEN));
    expect(TRAINING.map(l => LEVELS.indexOf(l))).toEqual([0, 1]);
    expect(LEVELS.filter(isTraining)).toEqual(TRAINING);
  });

  it.each(TRAINING)('$id: the level data is the tutorial map it had before', (level) => {
    // F6 changed one number on purpose: L1's pickup waits 97/60 s at each end (the 97 frames the tutorial car
    // really waited at 60 fps), so the one engine's car keeps the recorded timing (tests/flight-tutorial-parity)
    const before = JSON.parse(JSON.stringify(FROZEN[level.id])) as OldMap;
    if (level.id === 'level1') {
      expect(before.vehicles[0]!.dwell).toBe(1.6);
      before.vehicles[0]!.dwell = 97 / 60;
    }
    expect(asTutorialMap(level.map)).toEqual(before);
  });

  it.each(TRAINING)('$id: a stopwatch with a par and no deadline, like the one-target shift that already ships', (level) => {
    expect(clockFace(level)).toBe('stopwatch');
    expect(level.budgetSec).toBe(Infinity);
    expect(deepPar(level)).toBe(level.elapsedParSec);
    expect(roomRulesOf(level)).toEqual({ wakeFails: false, hard: false });
    expect(targetCount(level)).toBe(1);
    expect(levelRooms(level)).toEqual(level.map.targets[0]!.entries.map(e => e.roomId));
  });

  it.each(TRAINING)('$id: the deep map builds one target with the tutorial rings, hazards and theme', (level) => {
    const map = level.map;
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
      expect(deepSlot(level, entry.roomId)).not.toBeNull();
      expect(ROOMS[entry.roomId]).toBeDefined();
    }
  });

});

// The flight itself (same path, fuse and lock frame on every safe approach; every straight hold caught on the same
// frame) was compared with the tutorial flight here until F7 deleted it; tests/flight-tutorial-parity.test.ts holds the
// one engine to the tutorial flight's recorded golden for the same routes and holds.
describe.each(TRAINING)('$id flies the one engine', (level) => {
  it('delivers through a DeepRun: one specimen ends the shift, with the training stars in reach', () => {
    const entry = level.map.targets.flatMap((t) => t.entries)[0]!;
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
