// v0.2 helpers & bay: Saucer Bay prices against what Season 1 really pays (docs/GDD-15-helpers-and-saucer-bay.md).
// A player who plays the season buys a good part of the catalogue, never all of it at once; every price is
// reachable within a few shifts. The season's pay is computed from LEVELS and the pay rules, so a new level or a
// pay change moves it; the casual figure is measured by the evaluator's release sweep (see CASUAL_SEASON).
import { describe, expect, it } from 'vitest';
import { CATALOGUE_TOTAL, COSMETICS, isStock } from '../src/levels/cosmetics';
import { LEVELS, isTraining } from '../src/levels/levels';
import { DEEP_PAY_MULT, DELIVERY_PAY, NEW_STAR_PAY, levelStarCount } from '../src/levels/progress';

const pay = (deep: boolean): number => (deep ? DEEP_PAY_MULT : 1);
/** Every star of every level, earned on its first delivery. */
const SEASON_MAX = LEVELS.reduce((n, l) => n + (DELIVERY_PAY + NEW_STAR_PAY * levelStarCount(l)) * pay(!isTraining(l)), 0);
/** Every level delivered once, with no other star. */
const DELIVERIES_ONLY = LEVELS.reduce((n, l) => n + (DELIVERY_PAY + NEW_STAR_PAY) * pay(!isTraining(l)), 0);
/**
 * Measured 2026-11-28 (20-seed `npm run difficulty:release`, helpers off): the casual model's first pass of every deep
 * shift banks 712 Glorbs from its delivery, Ghost and Night owl rates (no pickups, no replays); the two tutorials add
 * about 60. The Night Owl times of 2026-12-22 cost that hand 0.6 of a star a season, 12 Glorbs (12 of the 100 shifts
 * L3 to L7 in the 20-seed sweep miss it). Re-measure when the pay rules or the season change
 * (docs/guides/economy-switch.md).
 */
const CASUAL_SEASON = 758;

describe('Saucer Bay prices fit the season', () => {
  const priced = COSMETICS.filter((c) => !isStock(c.id));

  it('the season pays what the pay rules say (re-measure CASUAL_SEASON if this moves)', () => {
    expect(SEASON_MAX).toBe(1160);
    expect(DELIVERIES_ONLY).toBe(390);
  });

  it('stock looks are free; everything else costs something, and no single item more than a few shifts', () => {
    for (const c of COSMETICS) {
      if (isStock(c.id)) expect(c.price, c.id).toBe(0);
      else {
        expect(c.price, c.id).toBeGreaterThan(0);
        expect(c.price, c.id).toBeLessThanOrEqual(SEASON_MAX * 0.2);
      }
    }
  });

  it('a season of deliveries alone still buys three looks', () => {
    const cheapest = priced.map((c) => c.price).sort((a, b) => a - b).slice(0, 3);
    expect(cheapest.reduce((n, p) => n + p, 0)).toBeLessThanOrEqual(DELIVERIES_ONLY);
  });

  it('a casual season buys a good part of the catalogue, a perfect first pass not all of it', () => {
    expect(CASUAL_SEASON / CATALOGUE_TOTAL).toBeGreaterThanOrEqual(0.4);
    expect(CASUAL_SEASON / CATALOGUE_TOTAL).toBeLessThanOrEqual(0.75);
    expect(SEASON_MAX).toBeLessThan(CATALOGUE_TOTAL);
    expect(SEASON_MAX / CATALOGUE_TOTAL).toBeGreaterThanOrEqual(0.6);
  });
});
