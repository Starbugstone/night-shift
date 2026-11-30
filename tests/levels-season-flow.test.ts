// Season flow (user, 2026-11-28, hard rule): "We need consistency and a direct continue to the next level as in the
// earlier levels." After the L8 film the game went to Work Orders while every Grimsby shift before it went straight
// to the next memo. Every delivered shift, with or without a story film after it, continues to the next order's memo
// through continueIndex; only the end of the season returns to Work Orders. REGRESSIONS C24.
import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/levels/levels';
import { continueIndex, isLevelUnlocked } from '../src/levels/progress';
import { defaultSave, type SaveData } from '../src/levels/save';

const gameSource = import.meta.glob('../src/core/game.ts', { query: '?raw', import: 'default', eager: true })['../src/core/game.ts'] as string;
const reportSource = import.meta.glob('../src/ui/report.ts', { query: '?raw', import: 'default', eager: true })['../src/ui/report.ts'] as string;

function deliver(save: SaveData, i: number): SaveData {
  const id = LEVELS[i]!.id;
  return { ...save, levels: { ...save.levels, [id]: { ...save.levels[id as keyof SaveData['levels']]!, delivered: true, attempts: 1 } } };
}

/** Plays the season from order 1, picking `pick(i)` wherever the player could choose, and follows Next each time. */
function walk(first: (open: number[]) => number = (open) => open[0]!): { path: number[]; end: number | null } {
  let save = defaultSave();
  let at = 0;
  const path: number[] = [];
  for (let guard = 0; guard < LEVELS.length * 2; guard++) {
    expect(isLevelUnlocked(save, at), `${LEVELS[at]!.id} is open when the season reaches it`).toBe(true);
    path.push(at);
    save = deliver(save, at);
    const next = continueIndex(save, at);
    if (next === null) return { path, end: null };
    // where two orders are open and fresh, the player may take either from Work Orders: try the other one too
    const open = LEVELS.map((_, i) => i).filter((i) => isLevelUnlocked(save, i) && !save.levels[LEVELS[i]!.id as keyof SaveData['levels']]?.delivered);
    at = open.length > 1 && open.includes(next) ? first(open) : next;
  }
  throw new Error('the season never ends');
}

describe('season flow: a delivered shift goes straight on to the next order', () => {
  it('Next walks the whole season in LEVELS order and ends at Work Orders after the finale', () => {
    const { path, end } = walk();
    expect(path).toEqual(LEVELS.map((_, i) => i));
    expect(end).toBeNull();
  });

  it('the eras in the other order still reach every order and the finale', () => {
    const { path, end } = walk((open) => open[open.length - 1]!);
    expect([...path].sort((a, b) => a - b)).toEqual(LEVELS.map((_, i) => i));
    expect(path.at(-1)).toBe(LEVELS.length - 1);
    expect(end).toBeNull();
  });

  it('every order but the last continues somewhere open on a first delivery', () => {
    let save = defaultSave();
    for (let i = 0; i < LEVELS.length; i++) {
      save = deliver(save, i);
      const next = continueIndex(save, i);
      if (i === LEVELS.length - 1) expect(next, LEVELS[i]!.id).toBeNull();
      else {
        expect(next, `${LEVELS[i]!.id} continues`).not.toBeNull();
        expect(isLevelUnlocked(save, next!), `${LEVELS[i]!.id} -> ${LEVELS[next!]!.id} is open`).toBe(true);
      }
    }
  });

  // C28 (council round 8, Fable F2): a veteran save past L3 that never flew Birch Lane delivered the finale, and after
  // its film got Mabel's memo ("first live call is the bakery"). The last order ends the season whatever is left behind.
  it('delivering the last order ends at Work Orders, whatever order is left behind', () => {
    const last = LEVELS.length - 1;
    const all = LEVELS.reduce((save, _, i) => deliver(save, i), defaultSave());
    expect(continueIndex(all, last), 'everything delivered').toBeNull();
    for (let skip = 0; skip < last; skip++) {
      // every order delivered but one (an out-of-order clear from an older build keeps its later orders open)
      const save = LEVELS.reduce((s, _, i) => (i === skip ? s : deliver(s, i)), defaultSave());
      expect(continueIndex(save, last), `finale with ${LEVELS[skip]!.id} left behind`).toBeNull();
    }
    // the reported save: past L3 with both Birch Lane orders never flown
    const birch = LEVELS.map((l, i) => (l.id.startsWith('birch_') ? i : -1)).filter((i) => i >= 0);
    expect(birch.length, 'Birch Lane orders').toBeGreaterThan(0);
    const veteran = LEVELS.reduce((s, _, i) => (birch.includes(i) ? s : deliver(s, i)), { ...defaultSave(), bridgeAccess: true } as SaveData);
    expect(isLevelUnlocked(veteran, birch[0]!), 'the left-behind order is open').toBe(true);
    expect(continueIndex(veteran, last), 'veteran finale').toBeNull();
    // the orders before the finale still pick up the one left behind
    expect(continueIndex(veteran, last - 1), 'a replay before the finale').toBe(birch[0]);
  });

  it('the report and every after-level film continue through the same rule (no film ends on Work Orders)', () => {
    expect(reportSource).toMatch(/continueIndex\(outcome\.save, levelIndex\)/);
    expect(reportSource).toMatch(/if \(this\.nextIndex !== null\) return this\.shell\.toMemo\(this\.nextIndex\);/);
    expect(gameSource).not.toMatch(/playFilm\([^;]*toWorkOrders/);
    expect(gameSource).toMatch(/private continueAfter\(levelIndex: number\): void \{\s*const next = continueIndex\(this\.save, levelIndex\);/);
    // one report route since the engine merge (docs/ENGINE-MERGE.md G2): every film it rolls goes on through continueAfter
    const routes = gameSource.match(/this\.scenes\.go\('report'/g)?.length ?? 0;
    expect(routes, 'report routes').toBeGreaterThanOrEqual(1);
    const filmRoutes = gameSource.match(/this\.filmAfter\(/g)?.length ?? 0;
    expect(filmRoutes, 'report routes that roll an after-level film').toBeGreaterThanOrEqual(1);
    expect(gameSource.match(/this\.continueAfter\(/g)?.length, 'every film route').toBeGreaterThanOrEqual(filmRoutes);
  });
});
