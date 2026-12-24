// REGRESSIONS E31: the real routes of src/core/game.ts and the real report, over every level in LEVELS: which reports
// may carry an ad, that Next and Retry never wait for one, and when the question is asked.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AbductResult, Scene } from '../src/contracts';
import { Game } from '../src/core/game';
import { SaveSession } from '../src/core/save-session';
import { measure } from '../src/core/gfx/text';
import { LANGS, setLang, tr } from '../src/i18n';
import { LEVELS, isTraining, levelRooms } from '../src/levels/levels';
import { runOfAttempt } from '../src/levels/run';
import type { LevelDef } from '../src/levels/types';
import { defaultSave, SAVE_KEY, type SaveData } from '../src/levels/save';
import { FILM_AFTER } from '../src/ui/films';
import { DeepFlightScene } from '../src/flight/deep-scene';
import { OPTIONS_LAYOUT, OptionsScene } from '../src/ui/options';
import { ReportScene } from '../src/ui/report';
import { adsRig, agree, memory, settle, type AdsRig } from './ads-fixtures';

const loop = vi.hoisted(() => ({ args: [] as unknown as [unknown, (visible: boolean) => void, () => boolean] }));
vi.mock('../src/core/loop', () => ({ startLoop: (...args: unknown[]) => void (loop.args = args as typeof loop.args) }));

afterEach(() => {
  vi.unstubAllGlobals();
  setLang('en');
  vi.restoreAllMocks();
});

const DT = 1 / 60;
const noop = (): void => {};
const RESULT: AbductResult = { delivered: true, woke: false, timeSec: 9, bonks: 0, dignity: 100, snores: 4, itemsStolen: [], aborted: false };

function game(rig: AdsRig, save: SaveData) {
  const disk = memory();
  disk.setItem(SAVE_KEY, JSON.stringify(save));
  const route: string[] = [];
  let active: Scene | null = null;
  const pointer = { x: 0, y: 0, down: false, pressed: false, released: false };
  const g = Object.create(Game.prototype) as InstanceType<typeof Game>;
  Object.assign(g, {
    ads: rig.ads,
    ctx: { pointer, assets: { get: () => undefined }, upgrades: new Set(), reducedMotion: true },
    audio: new Proxy({}, { get: () => noop }),
    economy: 'helpers',
    saves: new SaveSession(disk),
    run: null,
    scenes: {
      go(name: string, make: () => Scene) {
        // a fade keeps the old scene alive for a moment: nothing may lean on its dispose
        active = null;
        g.scenes.name = name;
        route.push(name);
        if (name === 'report') active = make();
      },
    },
  });
  const tap = (b: { x: number; y: number; w: number; h: number }) => {
    Object.assign(pointer, { x: b.x + b.w / 2, y: b.y + b.h / 2, down: true, pressed: true });
    active!.update(DT);
    Object.assign(pointer, { down: false, pressed: false, released: true });
    active!.update(DT);
    pointer.released = false;
  };
  return { g, disk, route, tap, report: () => active as ReportScene };
}

function deliveredUpTo(i: number, also = false): SaveData {
  const save: SaveData = { ...defaultSave(), filmsSeen: ['opening'] };
  LEVELS.forEach((l, k) => {
    if (k < i || (also && k === i)) save.levels[l.id] = { ...save.levels[l.id], delivered: true, attempts: 1, stars: [true, false, false, false] };
  });
  return save;
}

function finish(h: ReturnType<typeof game>, i: number, phase: 'done' | 'sunrise' = 'done'): ReportScene {
  const run = runOfAttempt(LEVELS[i]!, i, RESULT, { roomId: levelRooms(LEVELS[i]!)[0]!, timeSec: 14, spotted: 0 });
  run.phase = phase;
  h.g.toDeepReport(run);
  return h.report();
}

const agreed = (): AdsRig => {
  const rig = adsRig();
  void agree(rig);
  rig.ads.forReport();
  return rig;
};

/** The training shifts teach: no ad and no question there. */
const mayCarryAd = (level: LevelDef): boolean => !isTraining(level);

/** Longer than any report takes to read, plus the wait for a late ad. */
const READ_FRAMES = 60 * 20;

describe('which reports may carry an ad', () => {
  it.each(LEVELS.map((l, i) => [l.id, i] as const))('%s', (id, i) => {
    const first = finish(game(agreed(), deliveredUpTo(i)), i);
    expect(!!first.adBreak, 'first delivery').toBe(mayCarryAd(LEVELS[i]!) && !(id in FILM_AFTER));
    expect(!!finish(game(agreed(), deliveredUpTo(i)), i, 'sunrise').adBreak, 'failed shift').toBe(false);
    const again = { ...deliveredUpTo(i, true), fieldCheckSeen: true };
    if (FILM_AFTER[id]) again.filmsSeen = ['opening', FILM_AFTER[id]!];
    expect(!!finish(game(agreed(), again), i).adBreak, 'replay').toBe(mayCarryAd(LEVELS[i]!));
  });
});

describe('a report with an ad break', () => {
  const at = LEVELS.findIndex((l) => mayCarryAd(l) && !(l.id in FILM_AFTER));

  it('shows the ad only after the report has been read, never under a skip tap', async () => {
    const rig = agreed();
    const h = game(rig, deliveredUpTo(at));
    const report = finish(h, at);
    h.tap({ x: 100, y: 300, w: 0, h: 0 });
    expect(report.t).toBeGreaterThanOrEqual(report.end);
    let shownAt = 0;
    for (let f = 0; f < READ_FRAMES && !shownAt; f++) {
      report.update(DT);
      const [request] = rig.breaks.requests;
      if (!request) continue;
      request.fill();
      await settle();
      if (request.shows) shownAt = report.t;
    }
    expect(shownAt).toBeGreaterThan(report.end + 2.3);
    expect(rig.breaks.requests).toHaveLength(1);
    expect(h.route).toEqual(['report']);
  });

  it.each(['next', 'retry'] as const)('%s works at once while an ad loads, and that ad never shows', async (button) => {
    const rig = agreed();
    const h = game(rig, deliveredUpTo(at));
    const report = finish(h, at);
    for (let f = 0; f < READ_FRAMES && !rig.breaks.requests.length; f++) report.update(DT);
    expect(rig.breaks.requests).toHaveLength(1);
    h.tap(report[button]);
    expect(h.route.at(-1)).toBe(button === 'next' ? 'memo' : 'flight');
    expect(rig.breaks.requests[0]!.signal.aborted, 'a slow load stops at once').toBe(true);
    rig.breaks.requests[0]!.fill();
    await settle();
    expect(rig.breaks.requests[0]!.shows).toBe(0);
    expect(rig.ads.holding).toBe(false);
  });

  it('the save is the same whatever the ad does', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5); // a first delivery rolls the specimen's stamp
    const saves = await Promise.all((['granted', 'denied', null] as const).map(async (choice) => {
      const rig = adsRig();
      if (choice === 'granted') void agree(rig);
      else if (choice) rig.preference.choose('denied');
      rig.ads.forReport();
      const h = game(rig, deliveredUpTo(at));
      const report = finish(h, at);
      for (let f = 0; f < READ_FRAMES; f++) {
        report.update(DT);
        if (f % 7 === 0) rig.breaks.requests[0]?.fill();
        if (f % 60 === 0) await settle();
      }
      expect(rig.breaks.requests.length).toBe(choice === 'granted' ? 1 : 0);
      return h.disk.getItem(SAVE_KEY);
    }));
    expect(new Set(saves).size).toBe(1);
  });
});

describe('the game behind an ad', () => {
  function booted() {
    const rig = agreed();
    const said: string[] = [];
    const { g } = game(rig, deliveredUpTo(3));
    vi.stubGlobal('window', { location: { search: '' } });
    vi.stubGlobal('document', { hidden: false, documentElement: {} });
    const flight = Object.create(DeepFlightScene.prototype) as DeepFlightScene;
    Object.defineProperties(flight, { pausable: { value: true }, pause: { value: () => said.push('pause') } });
    Object.assign(g, {
      installDebugHook: noop,
      gfx: { lost: false },
      input: { forceRelease: () => said.push('release') },
      audio: { suspend: () => said.push('silence'), resume: () => said.push('sound') },
      run: {},
      scenes: { go: noop, active: flight, over: false, transitioning: false },
    });
    g.boot();
    const adBreak = rig.ads.forReport() ?? rig.ads.forReport()!;
    adBreak.update(1, 0, 2.4, false);
    const [, visible, held] = loop.args;
    return { g, rig, said, adBreak, visible, held, hold: (on: boolean) => (g as unknown as { adHold(on: boolean): void }).adHold(on) };
  }

  it('silences the game, and a shift under an ad or the question comes back paused', () => {
    const { said, hold } = booted();
    hold(true);
    expect(said).toEqual(['release', 'silence', 'pause']);
    hold(false);
    expect(said.at(-1)).toBe('sound');
  });

  it('holds while the ad is up, stays silent when the tab comes back, and hiding the tab ends the chance', async () => {
    const shown = booted();
    expect(shown.held()).toBe(false);
    shown.rig.breaks.requests[0]!.fill();
    await settle();
    shown.adBreak.update(1, 0, 2.4, false);
    expect(shown.held()).toBe(true);
    shown.visible(true);
    expect(shown.said).toEqual([]);
    shown.rig.breaks.requests[0]!.close();
    await settle();
    expect(shown.held()).toBe(false);
    shown.visible(true);
    expect(shown.said).toEqual(['sound']);
    (shown.g as unknown as { gfx: { lost: boolean } }).gfx.lost = true;
    expect(shown.held(), 'lost graphics still hold the game').toBe(true);
    const left = booted();
    left.visible(false);
    left.rig.breaks.requests[0]!.fill();
    await settle();
    left.adBreak.update(1, 0, 2.4, false);
    expect(left.rig.breaks.requests[0]!.shows).toBe(0);
  });

  it('a withdrawal on a report ends its ad, clears the ad host and changes nothing else', async () => {
    const rig = agreed();
    const at = LEVELS.findIndex((l) => mayCarryAd(l) && !(l.id in FILM_AFTER));
    const h = game(rig, deliveredUpTo(at));
    const report = finish(h, at);
    for (let f = 0; f < READ_FRAMES && !rig.breaks.requests.length; f++) report.update(DT);
    const saved = h.disk.getItem(SAVE_KEY);
    rig.answer = 'denied';
    h.g.openAdChoice(); // the keyboard entry works on a report too
    await settle();
    expect(rig.preference.answer?.choice).toBe('denied');
    expect(rig.breaks.requests[0]!.signal.aborted).toBe(true);
    expect(rig.breaks.forgets).toBe(1);
    h.tap(report.next);
    expect(h.route.at(-1)).toBe('memo');
    expect(h.disk.getItem(SAVE_KEY)).toBe(saved);
  });
});

describe('the question', () => {
  it('comes before a memo once a real shift is delivered, never around the training, then goes on to that memo', async () => {
    for (let i = 0; i < LEVELS.length; i++) {
      const rig = adsRig();
      const h = game(rig, deliveredUpTo(i));
      h.g.toMemo(i);
      expect(h.route.length, `${LEVELS[i]!.id} waits for the answer`).toBe(rig.asks.length ? 0 : 1);
      const due = mayCarryAd(LEVELS[i]!) && LEVELS.slice(0, i).some((l) => mayCarryAd(l));
      expect(rig.asks.length, LEVELS[i]!.id).toBe(due ? 1 : 0);
      await settle();
      expect(h.route, LEVELS[i]!.id).toEqual(['memo']);
      h.g.toMemo(i);
      expect(rig.asks.length, 'asked once').toBe(due ? 1 : 0);
    }
  });

  it('a yes from an earlier visit goes straight on, unless the consent platform wants to ask again: the memo waits for that', async () => {
    const rig = adsRig();
    rig.preference.choose('granted');
    const at = LEVELS.findIndex((l, i) => mayCarryAd(l) && LEVELS.slice(0, i).some(mayCarryAd));
    const h = game(rig, deliveredUpTo(at));
    h.g.toMemo(at);
    expect(h.route).toEqual(['memo']);
    expect(rig.breaks.confirms).toBe(0);
    rig.breaks.consent = 'asking'; // said when an ad was asked for
    rig.breaks.reply = null;
    h.g.toMemo(at);
    expect(rig.asks, 'the game does not ask again').toEqual([]);
    expect(rig.ads.holding).toBe(true);
    expect(h.route).toEqual(['memo']);
    rig.breaks.answer('granted');
    await settle();
    expect(h.route).toEqual(['memo', 'memo']);
    expect(rig.ads.holding).toBe(false);
    h.g.toMemo(at);
    expect(rig.breaks.confirms).toBe(1);
  });

  it('is never asked where ads are off', () => {
    const rig = adsRig({ mode: 'off' });
    const h = game(rig, deliveredUpTo(LEVELS.length));
    LEVELS.forEach((_, i) => h.g.toMemo(i));
    expect(h.route).toEqual(LEVELS.map(() => 'memo'));
    expect(rig.asks).toEqual([]);
  });

  it.each(LANGS)('%s: its Options entry shows only where ads are offered, clear of the other controls', (lang) => {
    setLang(lang);
    let opened = 0;
    const options = (adsOffered: boolean) => {
      const pointer = { x: 0, y: 0, down: false, pressed: false, released: false };
      const scene = new OptionsScene({
        ctx: { pointer, reducedMotion: true }, save: defaultSave(), preprod: true, economy: 'helpers', adsOffered,
        openAdChoice: () => void opened++, toggleMute: noop,
      } as never, noop);
      const a = OPTIONS_LAYOUT.ads;
      Object.assign(pointer, { x: a.x + 10, y: a.y + 10, down: true, pressed: true });
      scene.update(DT);
      Object.assign(pointer, { down: false, pressed: false, released: true });
      scene.update(DT);
      return scene;
    };
    expect(options(false).ads.visible).toBe(false);
    expect(opened).toBe(0);
    const scene = options(true);
    expect(opened).toBe(1);
    expect(measure(scene.ads.label, 20, 800, false, 'display')).toBeLessThanOrEqual(OPTIONS_LAYOUT.ads.w - 16);
    expect(OPTIONS_LAYOUT.ads.y + OPTIONS_LAYOUT.ads.h).toBeLessThan(OPTIONS_LAYOUT.panel.y);
    expect(measure(tr().options.title, 40, 900, false, 'display')).toBeLessThanOrEqual(OPTIONS_LAYOUT.ads.x - scene.back.x - scene.back.w - 16);
  });
});
