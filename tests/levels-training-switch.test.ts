// Engine merge, units F3, F6 and F7 (docs/ENGINE-MERGE.md, Q2): the training shifts scored on the one engine.
//
// The tutorial flight counted an attempt's flying time only, and a sighting restarted it from zero. The one engine's
// shift clock runs through the lock (0.9 s), through a sighting and through the room's opening wait, so the same play
// reads a little longer: the pars gained a second each at F6 (43 s, 49 s; the user's call, 2026-11-29). This file
// flies the evaluator's own attempts (same hands, same seeds, same rooms) on the one engine and compares them with the
// tutorial flight's, frozen in tests/fixtures/training-switch.json (recorded at preprod 6ec6954, before F7 deleted
// that flight), and holds the one engine to the training floors (`STAR_FLOORS.tutorial`).
//
// 6 seeds here (a sanity run, as `npm test` does for the levels); VITE_TRAINING_SEEDS=20 gives the release count and
// prints the table the F6 report quotes.
import { describe, expect, it } from 'vitest';
import { deepPar } from '../src/levels/types';
import { STAR_FLOORS } from './difficulty/evaluate';
import { PROFILES } from './difficulty/human';
import { trainingShiftAttempt, type StarRun } from './difficulty/stars';
import frozen from './fixtures/training-switch.json';
import { TRAINING } from './training-flight-harness';

const SEEDS = Number(import.meta.env.VITE_TRAINING_SEEDS ?? 6);

/** One recorded tutorial-flight attempt (its stars against the old pars, 42 s and 48 s). */
interface OldRun { seed: number; room: string; stars: boolean[]; seconds: number; rooms: string[]; spots: number; obstacle: boolean | null }
const OLD = frozen as unknown as { seeds: number; runs: Record<string, OldRun[]> };

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length ? sorted[Math.floor(sorted.length / 2)]! : NaN;
}

describe.each(TRAINING)('$id scored on the one engine', (level) => {
  const par = deepPar(level);
  const rows = (['skilled', 'casual'] as const).map((name) => {
    const old = OLD.runs[`${level.id}|${name}`]!.filter(r => r.seed <= SEEDS);
    const now: StarRun[] = [];
    for (let seed = 1; seed <= SEEDS; seed++) for (const entry of level.map.targets.flatMap((t) => t.entries)) now.push(trainingShiftAttempt(level, entry, PROFILES[name], seed));
    return { name, old, now };
  });

  it('has the tutorial flight recorded for every attempt it flies', () => {
    expect(OLD.seeds).toBeGreaterThanOrEqual(SEEDS);
    for (const { old, now } of rows) {
      expect(old.length).toBe(now.length);
      expect(old.map(r => `${r.seed}:${r.room}`)).toEqual(now.map(r => `${r.seed}:${r.rooms[0] ?? '?'}`));
    }
  });

  it('keeps every star inside the training floors', () => {
    for (const { name, old, now } of rows) {
      const count = (runs: StarRun[], i: number): number => runs.filter(r => r.stars[i]).length;
      const oldCount = (i: number): number => old.filter(r => r.stars[i]).length;
      const spots = (runs: StarRun[]): number => runs.filter(r => (r.tutorialSpots ?? 0) > 0).length;
      console.log(`[training switch] ${level.id} ${name} (${now.length} attempts, par ${par} s): ` +
        `delivered ${oldCount(0)} → ${count(now, 0)}, still asleep ${oldCount(1)} → ${count(now, 1)}, night owl ${oldCount(2)} → ${count(now, 2)} ` +
        `(old par ${par - 1} s), spotted attempts ${old.filter(r => r.spots > 0).length} → ${spots(now)}, ` +
        `median s ${median(old.map(r => r.seconds)).toFixed(1)} → ${median(now.map(r => r.seconds)).toFixed(1)}, ` +
        `slowest s ${Math.max(...old.map(r => r.seconds)).toFixed(1)} → ${Math.max(...now.map(r => r.seconds)).toFixed(1)}, ` +
        `median par used ${(100 * median(old.filter(r => r.stars[0]).map(r => r.seconds / (par - 1)))).toFixed(0)}% → ${(100 * median(now.filter(r => r.stars[0]).map(r => r.seconds / par))).toFixed(0)}%`);
      for (const [i, floor] of STAR_FLOORS.tutorial[name].entries()) {
        expect(count(now, i) / now.length, `${level.id} ${name} star ${i + 1}: ${count(now, i)}/${now.length} on the one engine`).toBeGreaterThanOrEqual(floor);
      }
      // one more second of par: the same play earns the same Night owl
      expect(count(now, 2), `${level.id} ${name}: Night owl with the new par`).toBe(oldCount(2));
    }
  });

  it('flies the same rooms and meets the same obstacles as on the tutorial flight', () => {
    for (const { old, now } of rows) {
      expect(now.map(r => r.rooms)).toEqual(old.map(r => r.rooms));
      expect(now.map(r => r.tutorialObstacle ?? null)).toEqual(old.map(r => r.obstacle));
      expect(now.map(r => r.stars[1])).toEqual(old.map(r => r.stars[1]));
    }
  });

  it('charges only what the one engine adds: the lock and the room’s opening wait', () => {
    for (const { old, now } of rows) {
      for (const [k, run] of now.entries()) {
        if ((run.tutorialSpots ?? 0) > 0 || old[k]!.spots > 0) continue;
        const extra = run.seconds - old[k]!.seconds;
        expect(extra, `seed ${run.seed} ${run.rooms[0]}`).toBeGreaterThanOrEqual(0.9 - 1e-3);
        expect(extra, `seed ${run.seed} ${run.rooms[0]}`).toBeLessThan(4);
      }
    }
  });
});
