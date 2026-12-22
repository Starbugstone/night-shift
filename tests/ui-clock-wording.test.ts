// C39: one clock, one story. A shift that runs on a wall clock says every time as a time of day (the memo's deadline
// and Night Owl goal, the card, the retry screen, the HUD), never as minutes and seconds that read like one.
import { afterEach, describe, expect, it } from 'vitest';
import { LANGS, setLang } from '../src/i18n';
import { LEVELS, isTraining } from '../src/levels/levels';
import { deepPar, hasWallClock, wallClockAt, type DeepLevelDef } from '../src/levels/types';
import { deadlineLabel, wallClockText } from '../src/ui/deadline';

const deep = LEVELS.filter((l): l is DeepLevelDef => !isTraining(l));
const walls = deep.filter(hasWallClock);

afterEach(() => setLang('en'));

describe('C39 clock wording', () => {
  it('knows which shifts have a wall clock', () => {
    expect(walls.length).toBeGreaterThan(0);
    for (const lv of walls) expect(Number.isFinite(lv.budgetSec), lv.id).toBe(true);
  });

  it('the clock starts and ends at the level’s own hours', () => {
    for (const lv of walls) {
      expect(wallClockAt(lv, 0), lv.id).toMatchObject({ h: lv.hours[0], m: 0 });
      expect(wallClockAt(lv, lv.budgetSec), lv.id).toMatchObject({ h: lv.hours[1], m: 0 });
    }
  });

  it('a delivery in the minute the memo names earns Night Owl, and the next minute does not', () => {
    for (const lv of walls) {
      const par = deepPar(lv);
      const goal = wallClockText(lv, par);
      // the clock turns to the named minute exactly at par, so "before 3:32" is true to the frame
      expect(wallClockText(lv, par - 0.05), `${lv.id}: still the minute before`).not.toBe(goal);
      expect(par, lv.id).toBeLessThan(lv.budgetSec);
    }
  });

  it('no wall-clock label shows minutes and seconds left', () => {
    for (const lang of LANGS) {
      setLang(lang);
      for (const lv of walls) {
        for (const left of [lv.budgetSec, 160, 100, 45]) {
          for (const screen of ['card', 'retry'] as const) {
            const label = deadlineLabel(lv, left, screen);
            const raw = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
            const named = [wallClockText(lv, lv.budgetSec - left), wallClockText(lv, lv.budgetSec)];
            expect(named.reduce((s, t) => s.replaceAll(t, ''), label), `${lang} ${lv.id} ${screen}: "${label}"`).not.toContain(raw);
            expect(label, `${lang} ${lv.id} ${screen}`).not.toMatch(/\{\w+\}/);
          }
        }
      }
    }
  });
});
