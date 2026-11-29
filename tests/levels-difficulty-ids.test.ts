// T2a (review/dev-speed-joint.md): the difficulty evaluator and LEVELS name the same levels. A band, a design
// band or a level-id branch in tests/difficulty/ for an id LEVELS no longer has is dead tuning; a LEVELS id with
// no difficulty case or (past training) no band is a level the gate never judges. Both directions fail here.
import { describe, expect, it } from 'vitest';
import { LEVELS, isTraining } from '../src/levels/levels';
import { bandCases } from './difficulty/band-suite';
import { BANDS, DESIGN_BANDS, STAR_FLOORS } from './difficulty/evaluate';

const IDS = new Set<string>(LEVELS.map((level) => level.id));
const sources = import.meta.glob<string>('./difficulty/*.ts', { query: '?raw', import: 'default', eager: true });
/** Quoted strings shaped like a level id (`'level7'`, `'birch_bakery'`) in the evaluator's own files. */
const LEVEL_ID_LITERAL = /['"`](level\d+|birch_[a-z_]+)['"`]/g;

describe('difficulty level ids match LEVELS', () => {
  it('reads the evaluator sources', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(5);
  });

  it('every id the evaluator names is a LEVELS id', () => {
    const named = new Map<string, string>();
    for (const id of Object.keys(BANDS)) named.set(id, 'BANDS');
    for (const id of DESIGN_BANDS) named.set(id, 'DESIGN_BANDS');
    for (const id of Object.keys(STAR_FLOORS)) if (/^(level\d+|birch_[a-z_]+)$/.test(id)) named.set(id, 'STAR_FLOORS');
    for (const [file, text] of Object.entries(sources)) {
      for (const m of text.matchAll(LEVEL_ID_LITERAL)) named.set(m[1]!, file);
    }
    const unknown = [...named].filter(([id]) => !IDS.has(id)).map(([id, where]) => `${id} (${where})`);
    expect(unknown).toEqual([]);
  });

  it('every LEVELS id is a difficulty case, once, in LEVELS order', () => {
    expect(bandCases().map((c) => c.level.id)).toEqual(LEVELS.map((level) => level.id));
  });

  it('every LEVELS level past training has its band', () => {
    const missing = LEVELS.filter((level) => !isTraining(level) && !BANDS[level.id]).map((level) => level.id);
    expect(missing).toEqual([]);
  });
});
