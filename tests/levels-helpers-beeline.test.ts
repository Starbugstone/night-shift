// v0.2 helpers & bay (docs/REGRESSIONS.md L24): what helpers do to the obvious path.
//
// The balanced game has no helpers: every difficulty band, the beeline gate, the every-ring matrix and the entrance
// guards measure it with none (tests/levels-difficulty.p*.test.ts, `npm run difficulty`), so "no straight-line win" holds
// there exactly as before. Helpers are the opt-in easier game, and measured on 2026-11-28 no helper that really
// helps keeps every beeline shut (docs/GDD-15-helpers-and-saucer-bay.md "Helpers and the obvious path"): any fuse
// stretch from ×1.1 up opens straight lines on 10+ levels, and Beam Dampener opens direct drags in two rooms alone.
// So this guard does two things:
//  1. hard: helpers never touch a detector. No hazard, detector, autopilot, route or level code reads an aid; in
//     flight only the fuse's fill rate (suspicionMultiplier) does, so cones, edges and timings never move.
//  2. pinned: with every aid one economy can switch on, the levels whose naive flight or straight holds win and the
//     rooms whose direct drag delivers asleep are exactly HELPERS_ON_OPEN. A change either way fails, so a new level,
//     a retune or a helper change shows what it does to the helpers-on game, and the list is updated on purpose.
import { describe, expect, it } from 'vitest';
import type { AidId, RoomId } from '../src/contracts';
import { ECONOMIES, HELPERS, allAids, type Economy } from '../src/levels/economy';
import { LEVELS, isTraining, levelRooms, roomRulesOf } from '../src/levels/levels';
import { BEELINE_DELAYS, beelineFlight, directApproaches, naiveRoomWins } from './difficulty/beeline';
import { SIM_BUDGET } from './budget';

/**
 * What every aid on opens, by economy and level: `flight` (the naive itinerary or a straight hold from the launch
 * wins at some start time) and `room <id>` (a direct drag delivers asleep). Measured 2026-11-28.
 */
export const HELPERS_ON_OPEN: Readonly<Record<Economy, Readonly<Record<string, readonly string[]>>>> = {
  // the four helpers: Lower Town Detection's ×1.5 fuse opens the straight lines, Beam Dampener + Hush Drive the rooms
  helpers: {
    level1: ['flight'],
    level2: ['room laundry_skylight'],
    birch_bakery: ['flight'],
    birch_neighbours: ['flight', 'room nora_side', 'room len_workshop'],
    level3: ['flight'],
    level4: ['flight'],
    level5: ['flight', 'room pete_gallery'],
    level6: ['flight'],
    level7: ['flight'],
    level8: ['flight', 'room echo_appeal'],
    level9: ['flight', 'room inventor_balcony', 'room band_hatch'],
    level10: ['flight'],
    level11: ['flight'],
    level12: ['flight'],
  },
  // the old Beam Shop's three upgrades (Hush Drive's 1.25 s fuse): what the shop economy sold before 2026-11-28
  shop: {
    level1: ['flight'],
    level2: ['room laundry_skylight'],
    birch_bakery: ['flight'],
    birch_neighbours: ['flight', 'room nora_side', 'room len_workshop'],
    level4: ['flight'],
    level5: ['flight', 'room pete_gallery'],
    level6: ['flight'],
    level7: ['flight'],
    level8: ['flight', 'room echo_appeal'],
    level9: ['flight', 'room inventor_balcony', 'room band_hatch'],
    level10: ['flight'],
    level11: ['flight'],
  },
};

// Both economies enable the same three room helpers. Keep all four start delays, but share the
// deterministic result for identical inputs. The simulation can only query membership, and a
// read of any aid missing from the cache key fails here, including a future flight-only aid.
const roomAids = new Set<AidId>(HELPERS.filter(h => h.where === 'room').map(h => h.id));
const roomWins = new Map<string, number>();
function roomWinsOf(id: RoomId, hard: boolean, aids: readonly AidId[]): number {
  const key = `${id}|${hard}|${aids.filter(a => roomAids.has(a)).sort().join(',')}`;
  const prior = roomWins.get(key);
  if (prior !== undefined) return prior;
  const wins = naiveRoomWins(id, hard, {
    has(aid) {
      if (!roomAids.has(aid)) throw new Error(`${id} reads undeclared room aid ${aid}`);
      return aids.includes(aid);
    },
  });
  roomWins.set(key, wins);
  return wins;
}

function openings(economy: Economy, levelId: string): string[] {
  const level = LEVELS.find((l) => l.id === levelId)!;
  const aids: readonly AidId[] = [...allAids(economy)];
  const out: string[] = [];
  const direct = !isTraining(level) ? directApproaches(level, aids) : [];
  if (direct.some((run) => !run.caught) || beelineFlight(level, direct, aids) !== BEELINE_DELAYS.length) out.push('flight');
  for (const id of levelRooms(level)) if (roomWinsOf(id, roomRulesOf(level).hard, aids) > 0) out.push(`room ${id}`);
  return out;
}

describe('helpers and the obvious path', () => {
  it('each economy turns on something (the pinned table is not vacuous)', () => {
    expect([...allAids('helpers')].sort()).toEqual(['beam_dampener', 'hush_drive', 'low_detection', 'snooze_ray']);
    expect([...allAids('shop')].sort()).toEqual(['beam_dampener', 'hush_drive', 'hush_flight', 'snooze_ray']);
  });

  it('helpers never touch a detector: no hazard, autopilot, route or level code reads an aid', () => {
    const raw = import.meta.glob('../src/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
    const strip = (t: string): string => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
    const AID = /\b(?:beam_dampener|hush_drive|snooze_ray|low_detection|hush_flight)\b|\bctx\.upgrades\b|\bupgrades\.has\(|LOW_DETECTION/;
    // the modules allowed to read an aid, and what each does with it
    const READERS: Readonly<Record<string, string>> = {
      'src/flight/sim.ts': 'suspicionMultiplier: the fuse fill rate only',
      'src/flight/deep-scene.ts': 'hands ctx.upgrades to DeepFlightSim (which calls suspicionMultiplier)',
      'src/abduct/simulation.ts': 'room aids: dampener (ragdoll), hush (wake meters), snooze (the double tap)',
      'src/abduct/index.ts': 'hands ctx.upgrades to AbductSimulation',
      'src/levels/progress.ts': 'meterMultiplier (Hush Drive)',
      'src/levels/economy.ts': 'the economy itself',
      'src/levels/save.ts': 'reads stored ids',
      'src/core/game.ts': 'builds ctx.upgrades from the save',
      'src/contracts.ts': 'its type',
      'src/ui/upgrades.ts': 'the Beam Shop (shop economy)',
      'src/ui/options.ts': 'the helper toggles',
      'src/i18n/en.ts': 'names',
      'src/i18n/fr.ts': 'names',
    };
    const readers = Object.entries(raw)
      .map(([p, text]) => [p.replace(/^\.\.\//, ''), strip(text)] as const)
      .filter(([, text]) => AID.test(text))
      .map(([p]) => p);
    // A deleted reader should also lose its exemption.
    expect(readers.sort()).toEqual(Object.keys(READERS).sort());
  });

  it('the pinned table names only real levels', () => {
    for (const economy of ECONOMIES) for (const id of Object.keys(HELPERS_ON_OPEN[economy])) expect(LEVELS.some((l) => l.id === id), id).toBe(true);
  });

  it.each(ECONOMIES.flatMap((economy) => LEVELS.map((level) => [economy, level.id] as const)))('%s economy, every aid on: %s opens exactly what is pinned', (economy, id) => {
    expect(openings(economy, id)).toEqual(HELPERS_ON_OPEN[economy][id] ?? []);
  }, SIM_BUDGET);
});
