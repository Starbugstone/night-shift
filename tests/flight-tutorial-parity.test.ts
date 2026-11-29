// F6 parity (docs/ENGINE-MERGE.md, "How to run the F6 parity check"): the L1/L2 flight must keep doing what it did at
// preprod 4dd9bcc, except for the user's Q2-Q8 picks listed in ALLOWED_DIFFS. The golden was recorded from the
// tutorial `FlightScene`; `PARITY_ENGINE` flies the one engine through the same scripts. F7 deleted `FlightScene`, so
// the golden cannot be recorded again: it is the reference for good.
import './pixi-headless';
import { describe, expect, it } from 'vitest';
import {
  ALLOWED_DIFFS, diffParity, gameRecord, PARITY_ENGINE, PARITY_LEVELS, recordParity,
  type ParityRecord, type RunRecord,
} from './flight-tutorial-parity';

// node modules by name: the project has no node types (tests/levels-difficulty.test.ts does the same)
type Bytes = { toString(enc: 'utf8'): string };
const nodeFs = 'node:fs';
const nodeZlib = 'node:zlib';
const { readFileSync } = await import(/* @vite-ignore */ nodeFs) as { readFileSync(p: URL): Bytes };
const { gunzipSync } = await import(/* @vite-ignore */ nodeZlib) as { gunzipSync(b: Bytes): Bytes };
const FIXTURE = new URL('./fixtures/flight-tutorial-parity.json.gz', import.meta.url);
const load = (): ParityRecord => JSON.parse(gunzipSync(readFileSync(FIXTURE)).toString('utf8')) as ParityRecord;
/** A copy of the record as the old game could show it (`gameRecord`): what a matching engine records. */
const copy = (r: ParityRecord): ParityRecord => JSON.parse(JSON.stringify(gameRecord(r))) as ParityRecord;

describe('F6 parity: the tutorial flight', () => {
  const golden = load();
  const actual = recordParity(PARITY_ENGINE);

  it('flies every script the golden has, on both levels', () => {
    for (const id of PARITY_LEVELS) {
      expect(Object.keys(actual.levels[id].runs).sort()).toEqual(Object.keys(golden.levels[id].runs).sort());
    }
  });

  it('matches the golden except for the allowed differences', () => {
    expect(diffParity(golden, actual)).toEqual([]);
  });

  it('the golden is a real flight: every route locks its ring, the straight lines are caught or blocked', () => {
    for (const id of PARITY_LEVELS) {
      const { runs, rings } = golden.levels[id];
      for (const r of rings) {
        expect(runs[`route:${r.roomId}`]?.locked?.roomId, `${id} route:${r.roomId}`).toBe(r.roomId);
        for (const name of Object.keys(runs).filter(n => n.startsWith(`beeline:${r.roomId}@`))) {
          expect(runs[name]!.end, `${id} ${name}`).not.toBe('locked');
        }
      }
      expect(runs.spotted!.sightings.length, `${id} spotted`).toBeGreaterThan(0);
      expect(runs.spotted!.end, `${id} spotted`).toBe('locked');
      expect(runs['quit-locking']!.end, `${id} quit-locking`).toBe('quit');
    }
    // the first L1 play teaches the three steps (the hold step shows only when the finger lifts outside a ring:
    // one frame on the chimney route); a repeat play does not
    const lessons = (run: RunRecord): Set<string> => new Set(run.text.map(t => t[1]).filter(Boolean));
    const first = new Set(['farm_window', 'farm_chimney'].flatMap(r => [...lessons(golden.levels.level1.runs[`route-first:${r}`]!)]));
    expect([...first]).toEqual(expect.arrayContaining(['flight.tutDrag', 'flight.tutRelease', 'flight.tutHold', 'lessons.farmVerge']));
    expect([...lessons(golden.levels.level1.runs['route:farm_window']!)]).toEqual([]);
    expect([...lessons(golden.levels.level2.runs['route:laundry_skylight']!)]).toContain('lessons.wireGap');
    expect(golden.levels.level2.runs.pickup!.collected?.[0]).toBe('slipper_flyer');
    expect(golden.levels.level2.runs['beeline:laundry_skylight@0']!.bumps.length).toBeGreaterThan(0);
  });

  it('reads every lesson and Zib line in French by its key, the same lessons as in English', () => {
    for (const id of PARITY_LEVELS) {
      for (const [name, text] of Object.entries(golden.french![id])) {
        expect(text.some(t => t[1].startsWith('?:') || t[2].startsWith('?:')), `${id} ${name}: text without a key`).toBe(false);
        const lessons = (runs: readonly (readonly [number, string, string])[]): string[] => runs.map(t => t[1]).filter((k, i, all) => k !== all[i - 1]);
        expect(lessons(text), `${id} ${name}`).toEqual(lessons(golden.levels[id].runs[name]!.text));
      }
    }
  });

  describe('it catches a change', () => {
    it('a ring nudged by 10 px', () => {
      const moved = copy(golden);
      moved.levels.level1.rings[0]!.x += 10;
      expect(diffParity(golden, moved).join('\n')).toMatch(/level1 ring 0/);
    });

    it('a car a frame late, a dog a little bigger, a neon that stays on', () => {
      const late = copy(golden);
      late.levels.level2.hazards = late.levels.level2.hazards.map((h, i, all) => all[Math.max(0, i - 1)] ?? h);
      expect(diffParity(golden, late).join('\n')).toMatch(/level2 hazards at .* car 0/);
      const dog = copy(golden);
      dog.levels.level1.hazards[10]!.dogs[0]! += 1;
      expect(diffParity(golden, dog).join('\n')).toMatch(/dog 0 radius/);
      const neon = copy(golden);
      for (const h of neon.levels.level2.hazards) h.neons[0] = 1;
      expect(diffParity(golden, neon).join('\n')).toMatch(/neon 0 off → on/);
    });

    it('a straight line that is no longer caught, a sighting moved, a lock a frame slower', () => {
      const open = copy(golden);
      const beeline = open.levels.level1.runs['beeline:farm_window@0']!;
      beeline.end = 'locked';
      beeline.sightings = [];
      expect(diffParity(golden, open).join('\n')).toMatch(/beeline:farm_window@0: ended/);
      const moved = copy(golden);
      moved.levels.level1.runs.spotted!.sightings[0]![1] += 5;
      expect(diffParity(golden, moved).join('\n')).toMatch(/spotted: first sighting/);
      const slow = copy(golden);
      const lock = slow.levels.level2.runs['route:laundry_skylight']!.lock!;
      lock.full += 3;
      expect(diffParity(golden, slow).join('\n')).toMatch(/lock over\/full/);
    });

    it('a lesson dropped, a new lesson, Zib wording from the deep pool', () => {
      const run = (r: ParityRecord): RunRecord => r.levels.level1.runs['route-first:farm_window']!;
      const dropped = copy(golden);
      run(dropped).text = run(dropped).text.map(t => [t[0], t[1] === 'flight.tutRelease' ? '' : t[1], t[2]]);
      expect(diffParity(golden, dropped).join('\n')).toMatch(/lesson at frame/);
      const deep = copy(golden);
      run(deep).text = run(deep).text.map(t => [t[0], t[1], t[2] ? 'humor.deepZib.dog.0' : '']);
      expect(diffParity(golden, deep).join('\n')).toMatch(/not a tutorial line/);
    });

    it('a new Zib event that is no first encounter (F6: this check had compared event names with keys and never fired)', () => {
      const chatty = copy(golden);
      const r = chatty.levels.level1.runs['route:farm_window']!;
      r.text = [...r.text, [r.endFrame - 5, '', 'humor.zib.respawn.0']];
      expect(diffParity(golden, chatty).join('\n')).toMatch(/Zib voices 'respawn' \(golden does not\)/);
      const encounter = copy(golden);
      const e = encounter.levels.level1.runs['route:farm_window']!;
      e.text = [...e.text, [e.endFrame - 5, '', 'humor.zib.cone.0']];
      expect(diffParity(golden, encounter)).toEqual([]);
    });

    it('a training level whose first play never taught the steering steps does not start teaching them', () => {
      // the golden's L2 first play was flown with the old flag that only L1 ever had in the game (OLD_FIRST_PLAY)
      const taught = copy(golden);
      taught.levels.level2.runs['route-first:laundry_skylight'] = golden.levels.level2.runs['route-first:laundry_skylight']!;
      expect(diffParity(golden, taught).join('\n')).toMatch(/level2 route-first:laundry_skylight: lesson at frame \d+: '' → 'flight.tutDrag'/);
      // L1's first play still has to teach them
      const silent = copy(golden);
      silent.levels.level1.runs['route-first:farm_window'] = golden.levels.level1.runs['route:farm_window']!;
      expect(diffParity(golden, silent).join('\n')).toMatch(/level1 route-first:farm_window: lesson at frame/);
    });

    it('a sound dropped or added before the first sighting', () => {
      const quiet = copy(golden);
      const r = quiet.levels.level1.runs['beeline:farm_window@0']!;
      r.sfx = r.sfx.filter(([, n]) => n !== 'bark');
      expect(diffParity(golden, quiet).join('\n')).toMatch(/sound bark at frame \d+ is missing/);
      const loud = copy(golden);
      loud.levels.level2.runs['route:laundry_loading']!.sfx.push([30, 'siren' as never]);
      expect(diffParity(golden, loud).join('\n')).toMatch(/new sounds/);
    });
  });

  describe('it allows exactly the picks', () => {
    it('Q2: anything after the first sighting, but the run still locks its ring', () => {
      const respawn = copy(golden);
      const r = respawn.levels.level1.runs.spotted!;
      const cut = r.sightings[0]![0];
      r.trace = r.trace.map(p => (p[0] > cut + 1 ? [p[0], p[1] + 40, p[2] - 30, 0] : p));
      r.sightings = r.sightings.slice(0, 1);
      r.lock = { over: r.lock!.over + 90, full: r.lock!.full + 90, done: r.lock!.done + 90 };
      expect(diffParity(golden, respawn)).toEqual([]);
      expect(diffParity(golden, respawn, { allow: [] }).length).toBeGreaterThan(0);
      r.end = 'timeout';
      delete r.locked;
      expect(diffParity(golden, respawn).join('\n')).toMatch(/spotted: ended locked → timeout/);
    });

    it('Q2: a clean run may report up to the lock animation more flight time', () => {
      const clock = copy(golden);
      const r = clock.levels.level1.runs['route:farm_window']!;
      r.locked!.timeSec += 0.9;
      expect(diffParity(golden, clock)).toEqual([]);
      r.locked!.timeSec += 0.2;
      expect(diffParity(golden, clock).join('\n')).toMatch(/flight time/);
    });

    it('Q5: Zib may say a line at another moment, never a new event', () => {
      const cadence = copy(golden);
      const r = cadence.levels.level1.runs['route-first:farm_window']!;
      r.text = r.text.map(t => [t[0] + 20, t[1], t[2].replace(/\.\d+$/, '.0')]);
      r.text[0] = [1, '', ''];
      const lessonsOnly = diffParity(golden, cadence).filter(v => !/lesson at frame/.test(v));
      expect(lessonsOnly).toEqual([]);
    });

    it('Q6: the lock tick may change but not vanish', () => {
      const tick = copy(golden);
      const r = tick.levels.level2.runs['route:laundry_skylight']!;
      const ticks = r.sfx.filter(([, n]) => n === 'lock_progress');
      r.sfx = [...r.sfx.filter(([, n]) => n !== 'lock_progress'), [ticks[0]![0] + 7, 'lock_progress']];
      expect(diffParity(golden, tick)).toEqual([]);
      r.sfx = r.sfx.filter(([, n]) => n !== 'lock_progress');
      expect(diffParity(golden, tick).join('\n')).toMatch(/never ticks/);
    });

    it('Q8: 0.9 s lock under reduced motion, and no quit while locking', () => {
      const deep = copy(golden);
      const r = deep.levels.level1.runs['route-reduced:farm_window']!;
      const done = r.lock!.full + 54;
      r.endFrame = done;
      r.lock!.done = done;
      const q = deep.levels.level1.runs['quit-locking']!;
      q.end = 'locked';
      q.locked = { roomId: 'farm_window', timeSec: golden.levels.level1.runs['route:farm_window']!.locked!.timeSec };
      expect(diffParity(golden, deep)).toEqual([]);
      const full = copy(golden);
      const n = full.levels.level1.runs['route:farm_window']!;
      n.lock!.done = n.lock!.full + 30;
      expect(diffParity(golden, full).join('\n')).toMatch(/lock animation 54 → 30/);
    });

    it('lists one reason per pick', () => {
      expect(ALLOWED_DIFFS.map(d => d.pick)).toEqual(['Q2', 'Q2', 'Q3', 'Q5', 'Q6', 'Q7', 'Q8', 'Q8']);
      for (const d of ALLOWED_DIFFS) expect(d.reason.length, d.id).toBeGreaterThan(20);
    });
  });
});
