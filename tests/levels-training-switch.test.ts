// Engine merge, units F3 and F6 (docs/ENGINE-MERGE.md, Q2): the training shifts scored on the one engine.
//
// The tutorial flight counts an attempt's flying time only, and a sighting restarts it from zero. The one engine's
// shift clock runs through the lock (0.9 s), through a sighting and through the room's opening wait, so the same
// play reads a little longer against the Night owl par. This file flies the evaluator's own attempts (same hands,
// same seeds, same rooms) on both engines and holds the one engine to the training floors (`STAR_FLOORS.tutorial`):
// what `npm run difficulty:release` will judge once F6 points `evaluateStars` at `trainingShiftAttempt`.
//
// 6 seeds here (a sanity run, as `npm test` does for the levels); VITE_TRAINING_SEEDS=20 gives the release count and
// prints the table the unit's report quotes.
import { describe, expect, it } from 'vitest';
import { deepPar } from '../src/levels/types';
import { STAR_FLOORS } from './difficulty/evaluate';
import { PROFILES } from './difficulty/human';
import { trainingShiftAttempt, tutorialFlightAttempt, type StarRun } from './difficulty/stars';
import { TRAINING } from './training-flight-harness';

const SEEDS = Number(import.meta.env.VITE_TRAINING_SEEDS ?? 6);

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length ? sorted[Math.floor(sorted.length / 2)]! : NaN;
}

describe.each(TRAINING)('$id scored on the one engine', (level) => {
  const par = deepPar(level);
  const rows = (['skilled', 'casual'] as const).map((name) => {
    const old: StarRun[] = [];
    const now: StarRun[] = [];
    for (let seed = 1; seed <= SEEDS; seed++) for (const entry of level.map.entries) {
      old.push(tutorialFlightAttempt(level, entry, PROFILES[name], seed));
      now.push(trainingShiftAttempt(level, entry, PROFILES[name], seed));
    }
    return { name, old, now };
  });

  it('keeps every star inside the training floors', () => {
    for (const { name, old, now } of rows) {
      const count = (runs: StarRun[], i: number): number => runs.filter(r => r.stars[i]).length;
      const spots = (runs: StarRun[]): number => runs.filter(r => (r.tutorialSpots ?? 0) > 0).length;
      console.log(`[training switch] ${level.id} ${name} (${now.length} attempts, par ${par} s): ` +
        `delivered ${count(old, 0)} → ${count(now, 0)}, still asleep ${count(old, 1)} → ${count(now, 1)}, night owl ${count(old, 2)} → ${count(now, 2)} ` +
        `(${now.filter(r => r.stars[0] && r.seconds <= par + 1).length} with one more second of par), ` +
        `spotted attempts ${spots(old)} → ${spots(now)}, median s ${median(old.map(r => r.seconds)).toFixed(1)} → ${median(now.map(r => r.seconds)).toFixed(1)}, ` +
        `slowest s ${Math.max(...old.map(r => r.seconds)).toFixed(1)} → ${Math.max(...now.map(r => r.seconds)).toFixed(1)}, ` +
        `median par used ${(100 * median(old.filter(r => r.stars[0]).map(r => r.seconds / par))).toFixed(0)}% → ${(100 * median(now.filter(r => r.stars[0]).map(r => r.seconds / par))).toFixed(0)}%`);
      for (const [i, floor] of STAR_FLOORS.tutorial[name].entries()) {
        expect(count(now, i) / now.length, `${level.id} ${name} star ${i + 1}: ${count(now, i)}/${now.length} on the one engine`).toBeGreaterThanOrEqual(floor);
      }
    }
  });

  it('flies the same rooms and meets the same obstacles as on the tutorial flight', () => {
    for (const { old, now } of rows) {
      expect(now.map(r => r.rooms)).toEqual(old.map(r => r.rooms));
      expect(now.map(r => r.tutorialObstacle)).toEqual(old.map(r => r.tutorialObstacle));
      expect(now.map(r => r.stars[1])).toEqual(old.map(r => r.stars[1]));
    }
  });

  it('charges only what the one engine adds: the lock and the room’s opening wait', () => {
    for (const { old, now } of rows) {
      for (const [k, run] of now.entries()) {
        if ((run.tutorialSpots ?? 0) > 0 || (old[k]!.tutorialSpots ?? 0) > 0) continue;
        const extra = run.seconds - old[k]!.seconds;
        expect(extra, `seed ${run.seed} ${run.rooms[0]}`).toBeGreaterThanOrEqual(0.9 - 1e-6);
        expect(extra, `seed ${run.seed} ${run.rooms[0]}`).toBeLessThan(4);
      }
    }
  });
});
