import { LEVEL8 } from '../src/levels/deep-monolith';
// v3 report additions: Bureau ID photo capture, Vrell's cover story, the tabloid headline, the
// Form 7-B readings, and a layout that still fits the 540×960 card in English and French.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AbductResult, FlightResult } from '../src/contracts';
import { VIEW_H, VIEW_W } from '../src/contracts';
import { PHOTO_DELAY, PhotoCapture } from '../src/abduct/photo';
import { ROOMS } from '../src/abduct/rooms';
import { AbductSimulation } from '../src/abduct/simulation';
import { STEP } from '../src/abduct/ragdoll';
import { setLang, TABLES, tr, type Lang } from '../src/i18n';
import { LEVELS, isTraining } from '../src/levels/levels';
import { DeepRun } from '../src/levels/run';
import { defaultSave } from '../src/levels/save';
import type { RunOutcome } from '../src/levels/progress';
import { RANKS, computeStars } from '../src/levels/progress';
import { coverStory, tabloidHeadline } from '../src/ui/report-extras';
import { BAND_BOTTOM, BAND_TOP, CW, CX, CY, STAR_Y, layoutReport, type Box, type Measure } from '../src/ui/report-layout';
import { fitPhoto, WINDOW } from '../src/ui/report-photo';
import { reportContent } from '../src/ui/report-content';
import { deepReport } from '../src/ui/report';
import { attemptReport } from './levels-attempt-harness';

const LANGS: Lang[] = ['en', 'fr'];
const LEVEL_IDS = ['level1', 'level2', 'level3', 'level4', 'level5', 'level6', 'level7'];

afterEach(() => setLang('en'));

/** Generous width estimate for the system sans (bold caps are the widest). */
const measure: Measure = (s, size, weight) => {
  let w = 0;
  for (const ch of s) {
    const caps = ch >= 'A' && ch <= 'Z' || 'ÀÂÉÈÊÎÔÛÇ'.includes(ch);
    w += size * (ch === ' ' ? 0.28 : caps ? 0.7 : 'il.,:;\'’!|'.includes(ch) ? 0.3 : 0.56);
  }
  return w * (weight >= 800 ? 1.08 : 1);
};

function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

describe('Bureau ID photo capture', () => {
  const body = (n: number) => ({ x: new Float64Array(n), y: new Float64Array(n), chestX: 0, chestY: 0 });

  it('keeps the wildest pose after the first second, relative to the chest', () => {
    const b = body(11);
    const cap = new PhotoCapture(11);
    let t = 0;
    const step = (wild: number, tag: number) => {
      t += STEP;
      b.chestX += 5; // the beam drags the whole body: not "wild" on its own
      for (let i = 0; i < 11; i++) {
        b.x[i] = b.chestX + tag + Math.sin(t * 50 + i) * wild;
        b.y[i] = b.chestY + i;
      }
      cap.sample(b, t);
    };
    // a huge flail before the first second never counts
    for (let i = 0; i < 100; i++) step(90, 1);
    expect(t).toBeLessThan(PHOTO_DELAY);
    for (let i = 0; i < 60; i++) step(2, 2);
    for (let i = 0; i < 30; i++) step(40, 3);
    for (let i = 0; i < 60; i++) step(4, 4);
    expect(cap.bestAt).toBeGreaterThan(PHOTO_DELAY + 0.33);
    expect(cap.bestAt).toBeLessThan(PHOTO_DELAY + 0.75 + 1e-9);
    const photo = cap.result('dave')!;
    expect(photo.human).toBe('dave');
    expect(photo.x.length).toBe(11);
    // relative to the chest: the tag-3 offset, not the world position
    expect(Math.abs(photo.x[0]! - 3)).toBeLessThanOrEqual(40);
  });

  it('works for any joint count and falls back to the last pose on a short attempt', () => {
    const b = body(7);
    const cap = new PhotoCapture(7);
    expect(cap.result('bubbles')).toBeUndefined();
    for (let i = 0; i < 7; i++) b.x[i] = i * 10;
    cap.sample(b, 0.1);
    const photo = cap.result('bubbles')!;
    expect(photo.x).toEqual([0, 10, 20, 30, 40, 50, 60]);
  });

  it('a real abduction fills AbductResult.photo with finite joints', () => {
    for (const id of ['farm_window', 'dave_roof'] as const) {
      const sim = new AbductSimulation(ROOMS[id], new Set(), { sfx: vi.fn() }, () => 0.5);
      sim.moveBeam(sim.body.beamX, sim.body.beamY - 40);
      for (let i = 0; i < 240; i++) {
        sim.moveBeam(sim.body.beamX + Math.sin(i / 8) * 30, sim.body.beamY);
        sim.update(1 / 60);
      }
      const r = sim.result();
      expect(r.photo, id).toBeDefined();
      expect(r.photo!.x.length).toBe(sim.body.x.length);
      expect(r.photo!.x.every(Number.isFinite) && r.photo!.y.every(Number.isFinite)).toBe(true);
      expect(sim.photo.bestAt).toBeGreaterThanOrEqual(PHOTO_DELAY);
      const fit = fitPhoto(r.photo!, WINDOW.w, WINDOW.h);
      expect(fit.scale).toBeGreaterThan(0.1);
    }
  });
});

describe('cover story and tabloid', () => {
  it('has a cover story for every level, souvenir and sighting case, in both languages', () => {
    for (const lang of LANGS) {
      setLang(lang);
      for (const levelId of [...LEVEL_IDS, 'level99']) {
        for (const items of [[], ['slipper'], ['municipal mug', 'mystery thing']]) {
          for (const spotted of [0, 1, 2, 5]) {
            for (const sunrise of [false, true]) {
              for (let seed = 0; seed < 7; seed++) {
                const line = coverStory({ levelId, items, spotted, sunrise, seed });
                expect(line, `${lang} ${levelId}`).not.toMatch(/[{}]/);
                expect(line.length).toBeGreaterThan(10);
              }
            }
          }
        }
      }
    }
    setLang('en');
    expect(coverStory({ levelId: 'level1', items: ['slipper'], spotted: 0, sunrise: false, seed: 0 })).toBe('Filed as: swamp gas off one disputed slipper.');
    setLang('fr');
    expect(coverStory({ levelId: 'level1', items: ['slipper'], spotted: 0, sunrise: false, seed: 0 })).toContain('chausson');
  });

  it('runs a headline only from two sightings, with per-level and generic headlines', () => {
    expect(tabloidHeadline('level6', 1, 0)).toBeNull();
    expect(tabloidHeadline('level6', 2, 0)).toBe('LOCAL MAN PROBED WITH GOOSE FEATHER, RATES EXPERIENCE 4/5');
    expect(tabloidHeadline('level5', 3, 0)).toBe('FLYING HUBCAP STEALS DOLPHIN, LEAVES POLITE NOTE');
    expect(tabloidHeadline('level99', 2, 0)).toBeTruthy();
    for (const lang of LANGS) {
      const h = TABLES[lang].reportExtras.headlines;
      const all = Object.values(h).flat();
      expect(all.length).toBeGreaterThanOrEqual(8);
      for (const id of LEVEL_IDS) expect(h[id]?.length, `${lang} ${id}`).toBeGreaterThan(0);
      for (const line of all) expect(line, line).toBe(line.toUpperCase());
    }
    // the generic ones come round too
    const seen = new Set<string>();
    for (let s = 0; s < 12; s++) seen.add(tabloidHeadline('level1', 2, s)!);
    expect([...seen].some((x) => TABLES.en.reportExtras.headlines.generic!.includes(x))).toBe(true);
  });

  // v0.2 copy (council, Neon 10): L10 and L1 both ran « LES VACHES NIENT TOUT EN BLOC » in French
  it('never prints the same headline or cover cause for two levels, in EN or FR', () => {
    for (const lang of LANGS) {
      const x = TABLES[lang].reportExtras;
      for (const table of ['headlines', 'causes'] as const) {
        const owner = new Map<string, string>();
        for (const l of LEVELS) {
          for (const line of x[table][l.id] ?? []) {
            const key = line.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
            expect(owner.get(key) ?? l.id, `${lang} ${table}: "${line}" on ${owner.get(key)} and ${l.id}`).toBe(l.id);
            owner.set(key, l.id);
          }
        }
      }
    }
  });
});

describe('report layout', () => {
  const longest = (xs: readonly string[]) => xs.reduce((a, b) => (b.length > a.length ? b : a), '');
  const READINGS = {
    en: ['Temperature: lukewarm ✓', 'Reflexes: brisk ✓', 'Ticklishness: extreme ✓', 'Temperature: suspicious ✓', 'Reflexes: decorative ✓', 'Ticklishness: 4/5 ✓'],
    fr: ['Température : tiédasse ✓', 'Réflexes : vifs ✓', 'Chatouillabilité : extrême ✓', 'Température : suspecte ✓', 'Réflexes : décoratifs ✓', 'Chatouillabilité : 4/5 ✓'],
  };

  for (const lang of LANGS) {
    it(`fits the card without overlaps (${lang}, longest strings, readings, tabloid)`, () => {
      setLang(lang);
      const x = tr().reportExtras;
      const covers: string[] = [];
      for (const levelId of LEVEL_IDS) {
        for (let seed = 0; seed < 12; seed++) {
          for (const spotted of [0, 3]) covers.push(coverStory({ levelId, items: ['neighbourhood watch mug'], spotted, sunrise: seed % 2 === 0, seed }));
        }
      }
      const headline = longest(Object.values(x.headlines).flat());
      const cases = [
        { rows: 6, readings: [], cover: longest(covers), headline: null },
        { rows: 6, readings: READINGS[lang].slice(0, 2), cover: longest(covers), headline },
        { rows: 7, readings: READINGS[lang], cover: longest(covers), headline },
        { rows: 7, readings: [], cover: longest(covers), headline },
      ];
      for (const c of cases) {
        const L = layoutReport(measure, c);
        const rowsEnd = L.readings ? L.readings.y + L.readings.lines * L.readings.lh : L.rowY[L.rowY.length - 1]! + L.rowLine + 2;
        expect(L.rowY[0], 'rows start under the title rule').toBe(CY + 128);
        expect(L.rowGap, 'rows stay readable').toBeGreaterThanOrEqual(27);
        expect(L.rowSize).toBeGreaterThanOrEqual(16);
        const band = [L.photo.box, L.stamp.box, L.cover];
        for (const b of band) {
          expect(b.y, 'band below rows').toBeGreaterThanOrEqual(rowsEnd);
          expect(b.y + b.h, 'band above the stars and their NEW! badges').toBeLessThanOrEqual(BAND_BOTTOM);
          expect(b.x).toBeGreaterThanOrEqual(CX);
          expect(b.x + b.w).toBeLessThanOrEqual(CX + CW);
        }
        expect(overlaps(L.photo.box, L.stamp.box)).toBe(false);
        expect(overlaps(L.photo.box, L.cover)).toBe(false);
        expect(overlaps(L.stamp.box, L.cover)).toBe(false);
        // the cover story fits its box without being cut
        expect(L.cover.lines.join(' ')).toBe(c.cover);
        expect(L.cover.lines.length * L.cover.lh).toBeLessThanOrEqual(L.cover.h);
        for (const l of L.cover.lines) expect(measure(l, L.cover.size, 600, true)).toBeLessThanOrEqual(L.cover.w);
        expect(L.cover.size).toBeGreaterThanOrEqual(12);
        expect(BAND_BOTTOM).toBeLessThanOrEqual(STAR_Y - 47);
        // APPROVED stays on the ID card
        expect(L.approved.x - L.approved.w / 2).toBeGreaterThanOrEqual(L.photo.x);
        expect(L.approved.x + L.approved.w / 2).toBeLessThanOrEqual(L.photo.x + L.photo.box.w + 4);
        if (c.readings.length > 0) {
          const rd = L.readings!;
          expect(rd.cells).toEqual(c.readings);
          expect(rd.lines).toBeLessThanOrEqual(3);
          expect(rd.y).toBeGreaterThan(L.readingsY);
          expect(L.photo.y).toBeGreaterThan(BAND_TOP);
          for (const cell of rd.cells) expect(measure(cell, rd.size, 700, false), cell).toBeLessThanOrEqual(rd.colW);
          expect(rd.cols * rd.colW).toBeLessThanOrEqual(CW - 52);
        }
        if (c.headline) {
          const t = L.tabloid!;
          expect(t.lines.join(' ')).toBe(c.headline);
          expect(t.lines.length).toBeLessThanOrEqual(2);
          expect(t.y + t.lines.length * t.lh).toBeLessThanOrEqual(L.clip!.y + L.clip!.h);
          expect(L.clip!.y + L.clip!.h, 'clipping stays above the first row').toBeLessThanOrEqual(L.rowY[0]! - 6);
        }
      }
    });
  }
});

function outcome(): RunOutcome {
  return { save: defaultSave(), stars: [true, false, true, false], newStarFlags: [true, false, false, false], glorbs: 40, rankBefore: RANKS[0]!, rankAfter: RANKS[0]!, unlockedNext: false };
}

describe('report scene', () => {
  it('shows whether the player met par, with flight and beam adding up in both languages', () => {
    for (const lang of LANGS) {
      setLang(lang);
      expect(tr().memo.tutorialGoals[2]).toContain(lang === 'fr' ? '{time} maximum' : '{time} or less');
      for (const [index, lv] of LEVELS.entries()) {
        if (lv.reportForm !== 'single') continue;
        const par = lv.elapsedParSec!;
        for (const offset of [-0.25, 0, 0.25]) {
          const run = new DeepRun(lv, index);
          run.tick(7.75);
          run.startAbduct(0, 0);
          const timeSec = par + offset - run.flightSec;
          run.tick(timeSec);
          run.finishAbduct({ delivered: true, woke: false, timeSec, bonks: 0, dignity: 100, snores: 0, itemsStolen: [], aborted: false });
          const row = deepReport(run, outcome()).rows[0]![1];
          const times = Array.from(row.matchAll(/(\d+):(\d\d)/g), m => Number(m[1]) * 60 + Number(m[2]));
          expect(times, row).toHaveLength(3);
          const [total, flight, beam] = times;
          expect(total, row).toBe(flight! + beam!);
          expect(total! <= par, row).toBe(computeStars(lv, run.summary())[2]);
          expect(total, row).toBe(Math.ceil(run.elapsed));
        }
      }
    }
  });

  it('accounts for all 100 seconds on a fractional L8 finish', () => {
    const run = new DeepRun(LEVEL8, LEVELS.indexOf(LEVEL8));
    run.elapsed = 58.8;
    expect(deepReport(run, outcome()).rows[0]![1]).toBe('0:59 used · 0:41 to spare');
  });

  it('never shows the 25 s Night owl margin on a run that missed it (L8)', () => {
    setLang('en');
    const lv = LEVEL8;
    expect(lv.parMarginSec).toBe(25);
    const summary = (elapsedSec: number) => ({ delivered: 3, spotted: 0, failedAbductions: 0, elapsedSec, sunrise: false });
    const run = new DeepRun(lv, LEVELS.indexOf(lv));
    run.elapsed = 75.15;
    expect(computeStars(lv, summary(run.elapsed))[2]).toBe(false);
    expect(deepReport(run, outcome()).rows[0]![1]).toBe('1:16 used · 0:24 to spare');
    run.elapsed = 75;
    expect(computeStars(lv, summary(run.elapsed))[2]).toBe(true);
    expect(deepReport(run, outcome()).rows[0]![1]).toBe('1:15 used · 0:25 to spare');
  });

  it('reports an L8 timeout without a sunrise clock', () => {
    for (const lang of LANGS) {
      setLang(lang);
      const run = new DeepRun(LEVEL8, LEVELS.indexOf(LEVEL8));
      run.elapsed = 100;
      run.phase = 'sunrise';
      const line = deepReport(run, outcome()).rows[0]![1];
      expect(line).toBe(tr().timeTrial.ranOut);
      expect(line).not.toMatch(/\d/);
    }
    setLang('en');
  });

  const photo = { human: 'doyle', x: [0, 0, 0, 10, 20, -10, -20, 5, 5, -5, -5].map((v, i) => v + i), y: [-80, -40, 60, -20, 0, -20, 0, 110, 170, 110, 170] };
  const abduct: AbductResult = { delivered: true, woke: false, timeSec: 20, bonks: 2, dignity: 80, snores: 3, itemsStolen: ['slipper'], aborted: false, photo, probeReadings: ['Temperature: lukewarm'] };
  const flight: FlightResult = { timeSec: 30, spotted: 2, roomId: 'farm_window' } as FlightResult;

  for (const lang of LANGS) {
    it(`draws the photo, cover story, headline and readings on a tutorial report (${lang})`, () => {
      setLang(lang);
      const model = attemptReport(0, abduct, flight, outcome());
      expect(model.photo).toBe(photo);
      expect(model.headline).toBeTruthy();
      const content = reportContent(model, outcome(), measure);
      expect(content.layout.tabloid?.lines.some((t) => t.length > 3 && model.headline!.startsWith(t))).toBe(true);
      expect(content.layout.cover.lines.some((t) => model.cover.startsWith(t))).toBe(true);
      expect(content.readingsHeading).toBe(tr().reportExtras.readings);
      expect(content.layout.readings?.cells).toEqual([lang === 'fr' ? 'Température\u00a0: tiède' : 'Temperature: lukewarm']);
      expect(content.approved).toBe(tr().reportExtras.approved);
    });
  }

  it('deep reports carry the run photo, readings and a headline, on every deep level (L5–L7 included)', () => {
    for (let li = 0; li < LEVELS.length; li++) {
      const lv = LEVELS[li]!;
      if (isTraining(lv)) continue;
      const run = new DeepRun(lv, li);
      // L8 time trial: the troops are beamed from the map (no entries), only Echo has a room
      const rooms = lv.map.targets.map((t, i) => (t.entries.length > 0 ? i : -1)).filter((i) => i >= 0);
      for (const target of rooms) {
        run.startAbduct(target, 0);
        run.finishAbduct({ ...abduct, probeReadings: ['Reflexes: brisk ✓'] });
      }
      run.spotted = 3;
      const model = deepReport(run, outcome());
      expect(model.photo, lv.id).toBe(photo);
      expect(model.readings.length).toBe(rooms.length);
      expect(model.headline).toBeTruthy();
      if (lv.id === 'birch_bakery') expect(model.cover).toBe(tr().birch.bakeryCover);
      else if (lv.id === 'birch_neighbours') expect(model.cover).toBe(tr().birch.neighboursCover);
      else if (lv.id === 'level11') expect(model.cover).toBe(tr().invasion1953.firstCover);
      else if (lv.id === 'level12') expect(model.cover).toBe(tr().dispatch2199.cover);
      else expect(model.cover).toMatch(/3/);
      const { layout } = reportContent(model, outcome(), measure);
      // the whole cover fits, never cut (v0.2 1953 census review, Neon P3: only L1–L7 were checked in full)
      expect(layout.cover.lines.join(' '), lv.id).toBe(model.cover);
      // v0.2 copy: a repeat L12 delivery that was seen files one of its own causes
      if (lv.id === 'level12') {
        const again = deepReport(run, { ...outcome(), newStarFlags: [false, false, false, false] });
        expect(tr().reportExtras.causes.level12!.some((c) => again.cover.includes(c)), again.cover).toBe(true);
      }
    }
  });

  it('a quiet run has no headline and the card still renders without a photo', () => {
    const model = attemptReport(1, { ...abduct, photo: undefined, delivered: false } as AbductResult, { ...flight, spotted: 1 }, outcome());
    expect(model.headline).toBeNull();
    expect(model.photo).toBeUndefined();
    const content = reportContent(model, outcome(), measure);
    expect(content.approved).toBeNull();
    expect(content.layout.tabloid).toBeNull();
    expect(VIEW_W).toBe(540);
    expect(VIEW_H).toBe(960);
  });
});
