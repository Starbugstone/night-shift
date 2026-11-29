import { describe, expect, it } from 'vitest';
import type { AbductResult, FlightResult } from '../src/contracts';
import { LEVELS, isTraining } from '../src/levels/levels';
import {
  DELIVERY_PAY,
  NEW_STAR_PAY,
  REPEAT_STAR_PAY,
  applyDeepRun,
  buyUpgrade,
  canBuy,
  computeStars,
  isLevelUnlocked,
  meterMultiplier,
  nextRank,
  nextDispatchIndex,
  rankFor,
  runReward,
  totalStars,
} from '../src/levels/progress';
import { defaultSave } from '../src/levels/save';
import { runOfAttempt } from '../src/levels/run';
import { commentKey, itemsPhrase, vrellComment, VRELL_COMMENTS } from '../src/levels/humor';
import { applyAttempt } from './levels-attempt-harness';

const abduct = (o: Partial<AbductResult> = {}): AbductResult => ({
  delivered: true,
  woke: false,
  timeSec: 20,
  bonks: 1,
  dignity: 80,
  snores: 4,
  itemsStolen: [],
  aborted: false,
  ...o,
});
const flight = (o: Partial<FlightResult> = {}): FlightResult => ({ roomId: 'farm_window', timeSec: 15, spotted: 0, ...o });

describe('stars', () => {
  it('awards delivered / asleep / night owl', () => {
    // L1 (secondStar 'asleep') with its elapsed par set to `par`, scoring one attempt
    const stars = (par: number, a: AbductResult, f: FlightResult) => {
      const level = { ...LEVELS[0]!, elapsedParSec: par };
      return computeStars(level, runOfAttempt(level, 0, a, f).summary());
    };
    expect(stars(50, abduct(), flight())).toEqual([true, true, true, false]);
    expect(stars(30, abduct(), flight())).toEqual([true, true, false, false]);
    expect(stars(50, abduct({ woke: true }), flight())).toEqual([true, false, true, false]);
    expect(stars(50, abduct({ delivered: false }), flight())).toEqual([false, false, false, false]);
    expect(stars(35, abduct(), flight())).toEqual([true, true, true, false]); // exactly par counts
  });
});

describe('glorbs and ranks', () => {
  it('pays new stars more than repeats', () => {
    expect(runReward([false, false, false, false], [true, true, false, false])).toEqual({ glorbs: DELIVERY_PAY + 2 * NEW_STAR_PAY, newStars: 2 });
    expect(runReward([true, true, false, false], [true, true, true, false])).toEqual({
      glorbs: DELIVERY_PAY + 2 * REPEAT_STAR_PAY + NEW_STAR_PAY,
      newStars: 1,
    });
    expect(runReward([true, true, true, false], [false, false, false, false])).toEqual({ glorbs: 0, newStars: 0 });
  });

  it('ranks follow total stars', () => {
    expect(rankFor(0).title).toBe('Intern');
    expect(rankFor(2).title).toBe('Intern');
    expect(rankFor(3).title).toBe('Probationary Abductor');
    // v0.2: the ladder is spread over the 55 stars (tests/levels-progress-ranks.test.ts walks the journeys)
    expect(rankFor(6).title).toBe('Probationary Abductor');
    expect(rankFor(7).title).toBe('Abductor');
    expect(rankFor(11).title).toBe('Abductor');
    expect(rankFor(12).title).toBe('Senior Abductor');
    expect(rankFor(18).title).toBe('Abduction Lead');
    expect(rankFor(24).title).toBe('Abduction Lead');
    expect(nextRank(3)?.title).toBe('Abductor');
    expect(nextRank(12)?.title).toBe('Abduction Lead');
    expect(rankFor(25).title).toBe('Head of Internal Affairs');
    expect(rankFor(32).title).toBe('Fleet Admiral of Naps');
    expect(rankFor(41).title).toBe('Chief Paradox Officer');
    expect(rankFor(50).title).toBe('Employee of the Millennium');
    expect(rankFor(55).title).toBe('Employee of the Millennium');
    expect(nextRank(18)?.title).toBe('Head of Internal Affairs');
    expect(nextRank(49)?.title).toBe('Employee of the Millennium');
    expect(nextRank(50)).toBeNull();
  });

  it('an L1 attempt merges best stars, pays, and never mutates the input', () => {
    const s0 = defaultSave();
    const r1 = applyAttempt(s0, 'level1', abduct({ woke: true }), flight());
    expect(s0.glorbs).toBe(0);
    expect(r1.save.levels.level1.stars).toEqual([true, false, true, false]);
    expect(r1.glorbs).toBe(DELIVERY_PAY + 2 * NEW_STAR_PAY);
    expect(r1.unlockedNext).toBe(true);
    const r2 = applyAttempt(r1.save, 'level1', abduct(), flight({ timeSec: 500 }));
    expect(r2.save.levels.level1.stars).toEqual([true, true, true, false]);
    expect(r2.newStarFlags).toEqual([false, true, false, false]);
    expect(totalStars(r2.save)).toBe(3);
    expect(r2.rankBefore.title).toBe('Intern');
    expect(r2.rankAfter.title).toBe('Probationary Abductor');
    expect(r2.save.levels.level1.bestTimeSec).toBe(35);
    expect(r2.save.reports).toBe(2);
  });
});

describe('unlocks', () => {
  it('opens each sequential district on its predecessor’s delivery star alone', () => {
    let save = defaultSave();
    for (const [index, level] of LEVELS.entries()) {
      if (level.requires) continue;
      expect(nextDispatchIndex(save)).toBe(index);
      expect(LEVELS.map((_, i) => isLevelUnlocked(save, i))).toEqual(LEVELS.map((lv, i) => lv.requires ? lv.requires.every(id => save.levels[id]?.delivered) : i <= index));
      const outcome = isTraining(level)
        ? applyAttempt(save, level.id, abduct({ woke: true, timeSec: 999 }), flight())
        : applyDeepRun(save, level.id, { delivered: 3, spotted: 1, failedAbductions: 1, elapsedSec: level.budgetSec - 1, sunrise: false });
      expect(outcome.stars).toEqual([true, false, false, false]);
      expect(outcome.unlockedNext).toBe(LEVELS.some((_, i) => !isLevelUnlocked(save, i) && isLevelUnlocked(outcome.save, i)));
      save = outcome.save;
    }
    expect(LEVELS.filter(l => !l.requires).every(l => save.levels[l.id].delivered)).toBe(true);
  });

  it('level 2 unlocks only after level 1 is delivered', () => {
    const s = defaultSave();
    expect(isLevelUnlocked(s, 0)).toBe(true);
    expect(isLevelUnlocked(s, 1)).toBe(false);
    const failed = applyAttempt(s, 'level1', abduct({ delivered: false }), flight()).save;
    expect(isLevelUnlocked(failed, 1)).toBe(false);
    const ok = applyAttempt(s, 'level1', abduct({ woke: true, timeSec: 999 }), flight()).save;
    expect(isLevelUnlocked(ok, 1)).toBe(true);
    expect(isLevelUnlocked(ok, LEVELS.length)).toBe(false);
    expect(isLevelUnlocked({ ...s, allUnlocked: true }, 1)).toBe(true);
  });
});

describe('upgrades', () => {
  // v0.2 helpers & bay: the Beam Shop sells only in the shop economy (src/levels/economy.ts)
  it('buys when affordable, once (shop economy)', () => {
    const s = { ...defaultSave(), glorbs: 30 };
    expect(canBuy(s, 'hush_drive', 'shop')).toBe(false);
    const after = buyUpgrade(s, 'beam_dampener', 'shop');
    expect(after?.glorbs).toBe(5);
    expect(after?.upgrades).toEqual(['beam_dampener']);
    expect(buyUpgrade(after!, 'beam_dampener', 'shop')).toBeNull();
    expect(meterMultiplier(new Set(['hush_drive']))).toBe(0.75);
    expect(meterMultiplier(new Set())).toBe(1);
  });
});

describe('Vrell comments', () => {
  it('has at least 12 lines and picks by outcome', () => {
    const n = Object.values(VRELL_COMMENTS).reduce((a, l) => a + l.length, 0);
    expect(n).toBeGreaterThanOrEqual(12);
    const base = { flight: flight(), parSec: 50, stars: 2 };
    expect(commentKey({ ...base, abduct: abduct({ delivered: false }) })).toBe('rejected');
    expect(commentKey({ ...base, abduct: abduct({ woke: true }) })).toBe('woke');
    expect(commentKey({ ...base, stars: 3, abduct: abduct() })).toBe('perfect');
    expect(commentKey({ ...base, flight: flight({ spotted: 3 }), abduct: abduct() })).toBe('spotted');
    expect(commentKey({ ...base, abduct: abduct({ bonks: 6 }) })).toBe('bonks');
    expect(commentKey({ ...base, abduct: abduct({ itemsStolen: ['mug'] }) })).toBe('stole');
    expect(commentKey({ ...base, abduct: abduct({ bonks: 0, timeSec: 10 }) })).toBe('clean');
    const line = vrellComment({ ...base, abduct: abduct({ bonks: 6 }) }, 0);
    expect(line).toContain('6');
    expect(itemsPhrase(['mug', 'slipper', 'slipper'])).toBe('1 mug, 2 slippers');
  });
});
