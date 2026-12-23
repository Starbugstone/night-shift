// One room choice (docs/ENGINE-MERGE.md G1, the user's Q4 pick): a training room (L1, L2) that is failed or abandoned
// opens the same room-choice card as every other level, with the same three choices: Retry the room, Back to flight
// (hovering at the ring, the shift's clock, sightings and pickup kept) and Abandon (Work Orders). Since F6 the training
// shifts run in a `DeepRun` like every level, so the card reads that run. The L2 → Field
// Check offer is level data (`practiceAfter`), not a level-id branch, and the season flow still continues through
// `continueIndex` (REGRESSIONS C24, E25).
//
// These tests drive the real routes of src/core/game.ts headlessly: a `Game` without a renderer, a scene manager that
// builds each scene at once, and the real room, flight, choice, report and Field Check scenes. The room's own end is
// reported through the callback `createAbductScene` was given, so every room outcome can be played.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AbductResult, FlightResult, GameContext, RoomId, Scene } from '../src/contracts';
import type { HuntTarget } from '../src/flight/hunt';
import { isTraining } from '../src/levels/levels';
import { adsRig } from './ads-fixtures';

const rooms: { roomId: RoomId; done: (r: AbductResult) => void }[] = [];
vi.mock('../src/abduct', async (importOriginal) => {
  const real = await importOriginal<typeof import('../src/abduct')>();
  return {
    ...real,
    createAbductScene: (...args: Parameters<typeof real.createAbductScene>) => {
      rooms.push({ roomId: args[1].roomId, done: args[2] });
      return real.createAbductScene(...args);
    },
  };
});

const { Game } = await import('../src/core/game');
const { DeepChoiceScene } = await import('../src/ui/deep-choice');
const { DeepFlightScene } = await import('../src/flight/deep-scene');
const { PauseScene } = await import('../src/ui/pause');
const { OptionsScene } = await import('../src/ui/options');
const { RESTART } = await import('../src/abduct/draw');
const { ReportScene } = await import('../src/ui/report');
const { FieldCheckCard } = await import('../src/ui/field-check');
const { MemoScene } = await import('../src/ui/memo');
const { SaveSession } = await import('../src/core/save-session');
const { LEVELS, deepSlot, levelRooms } = await import('../src/levels/levels');
const { continueIndex } = await import('../src/levels/progress');
const { FIELD_CHECK_INDEX } = await import('../src/levels/field-check');
const { defaultSave, SAVE_KEY } = await import('../src/levels/save');
const { setLang, tr } = await import('../src/i18n');

type GameT = InstanceType<typeof Game>;
type SaveT = ReturnType<typeof defaultSave>;
type LevelIdT = import('../src/levels/save').LevelId;

const noop = (): void => {};
/** Every audio call is a no-op (the routes only cue sounds). */
const audio = new Proxy({}, { get: () => noop });

interface Harness {
  game: GameT;
  /** Scene names in the order they were routed to. */
  route: string[];
  active(): Scene;
  /** The card over the live scene (the pause card, Options), or null. */
  over(): Scene | null;
  films: string[];
  stored(): string | null;
}

/** C27: levels unlock in order, so a player flying order `levelIndex` has delivered every order before it. */
function openFor(levelIndex: number): SaveT {
  const save = defaultSave();
  for (const l of LEVELS.slice(0, levelIndex)) {
    const id = l.id as LevelIdT;
    save.levels[id] = { ...save.levels[id], delivered: true, attempts: 1, stars: [true, false, false, false] };
  }
  return save;
}

function harness(save: SaveT = defaultSave()): Harness {
  const store = new Map<string, string>([[SAVE_KEY, JSON.stringify(save)]]);
  const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
  const route: string[] = [];
  const films: string[] = [];
  let active: Scene | null = null;
  let over: Scene | null = null;
  const game = Object.create(Game.prototype) as GameT;
  const ctx: GameContext = {
    pointer: { x: 0, y: 0, down: false, pressed: false, released: false },
    assets: { get: () => undefined } as unknown as GameContext['assets'],
    audio: audio as GameContext['audio'],
    upgrades: new Set(),
    firstPlay: false,
    time: 0,
    reducedMotion: true,
  } as GameContext;
  Object.assign(game, {
    ads: adsRig({ mode: 'off' }).ads,
    ctx,
    audio,
    assets: ctx.assets,
    economy: 'helpers',
    saves: new SaveSession(storage),
    flight: null,
    run: null,
    scenes: {
      go(name: string, make: () => Scene) {
        over = null;
        active?.dispose?.();
        route.push(name);
        active = make();
      },
      get name() { return route.at(-1) ?? ''; },
      cover(scene: Scene | null) { over = scene; },
      rebuildView() {},
      get over() { return over; },
      get active() { return active; },
      transitioning: false,
    },
    // the story film is its own scene: here it just plays through
    playFilm(id: string, then: () => void) {
      films.push(id);
      then();
    },
  });
  return { game, route, active: () => active!, over: () => over, films, stored: () => store.get(SAVE_KEY) ?? null };
}

/** A tap on a button: press, then release, a frame each, after the scene's opening beat. */
function tap(h: Harness, button: { x: number; y: number; w: number; h: number }): void {
  const scene = h.over() ?? h.active();
  const p = h.game.ctx.pointer;
  scene.update(1);
  Object.assign(p, { x: button.x + button.w / 2, y: button.y + button.h / 2, down: true, pressed: true, released: false });
  scene.update(1 / 60);
  Object.assign(p, { down: false, pressed: false, released: true });
  scene.update(1 / 60);
  Object.assign(p, { released: false });
}

const abandoned = (timeSec = 6): AbductResult => ({ delivered: false, woke: false, timeSec, bonks: 1, dignity: 90, snores: 3, itemsStolen: [], aborted: true });
const failed = (): AbductResult => ({ ...abandoned(), aborted: false, failReason: 'woke' });
const delivered = (timeSec = 9): AbductResult => ({ delivered: true, woke: false, timeSec, bonks: 0, dignity: 100, snores: 4, itemsStolen: [], aborted: false });

function lastRoom(): { roomId: RoomId; done: (r: AbductResult) => void } {
  return rooms.at(-1)!;
}

/** Enter `room` of order `levelIndex` after `flight` (its time and sightings), as the flight's lock does. */
function enterRoom(h: Harness, levelIndex: number, room: RoomId, flight: FlightResult): void {
  h.game.toFlight(levelIndex, 0, h.game.ctx.hunt);
  const run = h.game.run!;
  for (let k = 0; k < flight.spotted; k++) run.onSpotted();
  run.tick(flight.timeSec);
  const slot = deepSlot(run.level, room)!;
  run.startAbduct(slot.target, slot.entry);
  h.game.toDeepAbduct(run);
  expect(h.route.at(-1)).toBe('abduct');
  expect(lastRoom().roomId).toBe(room);
}

function choice(h: Harness): InstanceType<typeof DeepChoiceScene> {
  const scene = h.active();
  expect(scene).toBeInstanceOf(DeepChoiceScene);
  return scene as InstanceType<typeof DeepChoiceScene>;
}

function pauseButton(h: Harness, label: string) {
  const card = h.over();
  expect(card).toBeInstanceOf(PauseScene);
  return (card as InstanceType<typeof PauseScene>).buttons.find((b) => b.button.label === label)!.button;
}

const TRAINING = LEVELS.map((l, i) => ({ l, i })).filter(({ l }) => isTraining(l));

beforeEach(() => {
  rooms.length = 0;
  setLang('en');
});

describe('a failed or abandoned training room opens the room choice (G1, Q4)', () => {
  it('the training levels are L1 and L2, with two rooms each', () => {
    expect(TRAINING.map(({ l }) => l.id)).toEqual(['level1', 'level2']);
  });

  for (const { l, i } of TRAINING) {
    for (const entry of isTraining(l) ? l.map.targets.flatMap((t) => t.entries) : []) {
      const room = entry.roomId;
      const flight: FlightResult = { roomId: room, timeSec: 17.5, spotted: 1 };

      it(`${room}: abandoning shows the card and saves nothing; Retry runs the same room on the same flight`, () => {
        const h = harness(openFor(i));
        const before = h.stored();
        enterRoom(h, i, room, flight);
        lastRoom().done(abandoned());
        expect(h.route.at(-1)).toBe('choice');
        const card = choice(h);
        expect(card.title).toBe(tr().deepChoice.titles.aborted);
        // the card names the specimen by the target's short name, as on every level (F6: L1 reads "Doyle")
        const short = isTraining(l) ? l.map.targets[0].short : '';
        expect(card.building).toBe(`${short} · ${tr().routes[room].route}`);
        expect(card.retry.label).toBe(`Retry (${short})`);
        // a training shift has a stopwatch: the time so far against the par, no deadline bar or sun
        expect(card.status).toBe(`0:17 elapsed · par 0:${l.elapsedParSec}`);
        expect(card.deadlineBar).toBe(false);
        expect(card.sunIcon).toBe(false);
        expect(h.stored()).toBe(before);

        tap(h, card.retry);
        expect(h.route.at(-1)).toBe('abduct');
        expect(lastRoom().roomId).toBe(room);
        // the retried room delivers after 9 s on the shift clock: the report counts the flight plus this room
        h.game.run!.tick(9);
        lastRoom().done(delivered(9));
        expect(h.route.at(-1)).toBe('report');
        const report = h.active() as InstanceType<typeof ReportScene>;
        expect(report.outcome.stars[0]).toBe(true);
        expect(h.game.save.levels[l.id].bestTimeSec).toBeCloseTo(17.5 + 9, 5);
        expect(h.game.save.levels[l.id].attempts).toBe(1);
      });

      it(`${room}: Back to flight hovers at that ring with the shift's clock and sightings`, () => {
        const h = harness(openFor(i));
        enterRoom(h, i, room, flight);
        lastRoom().done(abandoned());
        tap(h, choice(h).back);
        expect(h.route.at(-1)).toBe('flight');
        const fl = h.active() as InstanceType<typeof DeepFlightScene>;
        expect(fl).toBeInstanceOf(DeepFlightScene);
        expect(h.game.flight).toBe(fl);
        expect(fl.sim.saucer.x).toBe(entry.x);
        expect(fl.sim.saucer.y).toBe(entry.y);
        expect(fl.run.elapsed).toBe(17.5);
        expect(fl.run.spotted).toBe(1);
        // it locks on again where it hovers, and the shift clock keeps counting
        for (let f = 0; f < 240 && h.route.at(-1) === 'flight'; f++) fl.update(1 / 60);
        expect(h.route.at(-1)).toBe('abduct');
        expect(lastRoom().roomId).toBe(room);
        lastRoom().done(delivered(9));
        const best = h.game.save.levels[l.id].bestTimeSec!;
        expect(best).toBeGreaterThan(17.5);
        expect(best).toBeLessThan(17.5 + 4);
      });

      it(`${room}: Abandon goes to Work Orders and saves nothing; a failed room opens the same card`, () => {
        const h = harness(openFor(i));
        const before = h.stored();
        enterRoom(h, i, room, flight);
        lastRoom().done(abandoned());
        tap(h, choice(h).quit);
        // one tap only asks (U1)
        expect(h.route.at(-1)).toBe('choice');
        tap(h, pauseButton(h, tr().deepChoice.abandon));
        expect(h.route.at(-1)).toBe('workorders');
        expect(h.stored()).toBe(before);

        enterRoom(h, i, room, flight);
        lastRoom().done(failed());
        expect(h.route.at(-1)).toBe('choice');
        expect(choice(h).title).toBe(tr().deepChoice.titles.woke);
        expect(h.stored()).toBe(before);
      });

      it(`${room}: Options comes back to the same card`, () => {
        const h = harness(openFor(i));
        enterRoom(h, i, room, flight);
        lastRoom().done(abandoned());
        const card = choice(h);
        tap(h, card.options);
        expect(h.route.at(-1)).toBe('options');
        tap(h, (h.active() as unknown as { back: { x: number; y: number; w: number; h: number } }).back);
        expect(h.route.at(-1)).toBe('choice');
        expect(choice(h).building).toBe(card.building);
      });
    }
  }

  it('the French card names the specimen and the route in French', () => {
    setLang('fr');
    const h = harness(openFor(1));
    const room: RoomId = 'laundry_loading';
    enterRoom(h, 1, room, { roomId: room, timeSec: 4, spotted: 0 });
    lastRoom().done(abandoned());
    const card = choice(h);
    expect(card.title).toBe(tr().deepChoice.titles.aborted);
    expect(card.building).toBe(`Larry · ${tr().routes[room].route}`);
    expect(card.retry.label).toBe('Réessayer (Larry)');
  });
});

describe('the trophy hunt rides through the room choice', () => {
  const hunt: HuntTarget = { kind: 'souvenir', room: 'farm_window', itemId: 'slipper' } as HuntTarget;

  it('Retry and Back to flight keep the hunt; Abandon ends it', () => {
    const h = harness();
    const room: RoomId = 'farm_window';
    const flight: FlightResult = { roomId: room, timeSec: 12, spotted: 0 };
    h.game.ctx.hunt = hunt;
    enterRoom(h, 0, room, flight);
    lastRoom().done(abandoned());
    tap(h, choice(h).retry);
    expect(h.game.ctx.hunt).toBe(hunt);
    lastRoom().done(abandoned());
    tap(h, choice(h).back);
    expect(h.game.ctx.hunt).toBe(hunt);
    const fl = h.active() as InstanceType<typeof DeepFlightScene>;
    expect(fl.huntMark).not.toBeNull();
    fl.update(1 / 60);
    // lock again, abandon, and leave
    for (let f = 0; f < 240 && h.route.at(-1) === 'flight'; f++) fl.update(1 / 60);
    lastRoom().done(abandoned());
    tap(h, choice(h).quit);
    tap(h, pauseButton(h, tr().deepChoice.abandon));
    expect(h.route.at(-1)).toBe('workorders');
    expect(h.game.ctx.hunt).toBeUndefined();
  });
});

describe('the L2 → Field Check offer is level data (practiceAfter)', () => {
  it('only L2 carries it', () => {
    expect(LEVELS.filter((l) => l.practiceAfter).map((l) => `${l.id}:${l.practiceAfter}`)).toEqual(['level2:fieldCheck']);
  });

  /** Deliver L2 through its loading door and return the report. */
  function deliverL2(h: Harness): InstanceType<typeof ReportScene> {
    const room: RoomId = 'laundry_loading';
    enterRoom(h, 1, room, { roomId: room, timeSec: 20, spotted: 0 });
    lastRoom().done(delivered());
    expect(h.route.at(-1)).toBe('report');
    return h.active() as InstanceType<typeof ReportScene>;
  }

  it('first delivery: Next plays the film, then the Field Check card; skipping it opens the next order\'s memo', () => {
    const h = harness(openFor(1));
    const report = deliverL2(h);
    // with a film to roll, Next wakes once Vrell's comment is up
    report.update(5);
    tap(h, report.next);
    expect(h.films).toEqual(['probation']);
    expect(h.route.at(-1)).toBe('field-check');
    const card = h.active() as InstanceType<typeof FieldCheckCard>;
    expect(card).toBeInstanceOf(FieldCheckCard);
    tap(h, card.skip);
    expect(h.route.at(-1)).toBe('memo');
    expect(h.active()).toBeInstanceOf(MemoScene);
    // the season flow: the memo after the card is the order continueIndex picks
    expect(continueIndex(h.game.save, 1)).toBe(FIELD_CHECK_INDEX);
    expect((h.active() as unknown as { levelIndex: number }).levelIndex).toBe(FIELD_CHECK_INDEX);
    expect(h.game.save.fieldCheckSeen).toBe(true);
  });

  it('first delivery with the film already seen: Next (labelled for the Field Check) opens the card; Start flies it', () => {
    const h = harness({ ...openFor(1), filmsSeen: ['probation'] } as SaveT);
    const report = deliverL2(h);
    expect(report.next.label).toBe(tr().fieldCheckControls.short);
    tap(h, report.next);
    expect(h.films).toEqual([]);
    expect(h.route.at(-1)).toBe('field-check');
    tap(h, (h.active() as InstanceType<typeof FieldCheckCard>).primary);
    expect(h.route.at(-1)).toBe('flight');
    expect(h.active()).toBeInstanceOf(DeepFlightScene);
  });

  it('once played or skipped, Next goes straight to the next order\'s memo', () => {
    const h = harness({ ...openFor(1), fieldCheckSeen: true, filmsSeen: ['probation'] } as SaveT);
    const report = deliverL2(h);
    expect(report.next.label).toBe(tr().common.next);
    tap(h, report.next);
    expect(h.route.at(-1)).toBe('memo');
    expect((h.active() as unknown as { levelIndex: number }).levelIndex).toBe(continueIndex(h.game.save, 1));
  });

  it('L1 has no practice: its first delivery goes on to the L2 memo', () => {
    const h = harness({ ...defaultSave(), filmsSeen: ['opening'] } as SaveT);
    enterRoom(h, 0, 'farm_window', { roomId: 'farm_window', timeSec: 20, spotted: 0 });
    lastRoom().done(delivered());
    const report = h.active() as InstanceType<typeof ReportScene>;
    expect(report.next.label).toBe(tr().common.next);
    tap(h, report.next);
    expect(h.route.at(-1)).toBe('memo');
    expect((h.active() as unknown as { levelIndex: number }).levelIndex).toBe(1);
  });
});

// C29 (council round 8, Sol F4): with the bakery delivered and the Field Check unseen, a replay of L2 offers the drill,
// and its Skip opened the bakery memo even when the report's Next would have gone to another order (the Hendersons).
// The drill ends where it was opened from: the report's season flow, or the memo that offered it.
describe('the Field Check ends where it was opened from (C29)', () => {
  const gameSource = import.meta.glob('../src/core/game.ts', { query: '?raw', import: 'default', eager: true })['../src/core/game.ts'] as string;

  function replayL2(h: Harness): InstanceType<typeof ReportScene> {
    const room: RoomId = 'laundry_loading';
    enterRoom(h, 1, room, { roomId: room, timeSec: 20, spotted: 0 });
    lastRoom().done(delivered());
    expect(h.route.at(-1)).toBe('report');
    return h.active() as InstanceType<typeof ReportScene>;
  }
  const memoIndex = (h: Harness): number => (h.active() as unknown as { levelIndex: number }).levelIndex;

  it('from a report: Skip opens the memo that report\'s Next picks, for every save past L2', () => {
    const elsewhere: string[] = [];
    for (let k = 2; k <= LEVELS.length; k++) {
      const h = harness({ ...openFor(k), filmsSeen: ['probation'] } as SaveT);
      const report = replayL2(h);
      const expected = continueIndex(report.outcome.save, 1);
      tap(h, report.next);
      expect(h.route.at(-1), `${k} delivered: the report offers the drill`).toBe('field-check');
      tap(h, (h.active() as InstanceType<typeof FieldCheckCard>).skip);
      if (expected === null) {
        expect(h.route.at(-1), `${k} delivered`).toBe('workorders');
        continue;
      }
      expect(h.route.at(-1), `${k} delivered`).toBe('memo');
      expect(memoIndex(h), `${k} delivered: Skip goes where Next would`).toBe(expected);
      if (expected !== FIELD_CHECK_INDEX) elsewhere.push(LEVELS[expected]!.id);
    }
    // the reported case: the report's flow picks another order than the bakery
    expect(elsewhere.length, 'saves whose next order is not the bakery').toBeGreaterThan(0);
  });

  // council round 9 (Sol P3): after a replayed L2 report, "Start the bakery call" opened the Hendersons memo
  it('no Field Check button names an order other than the one its return goes to (EN, FR)', () => {
    /** The words (5 letters or more) that name a level: its location and its human. */
    const naming = (i: number): string[] => {
      const t = tr().levels[LEVELS[i]!.id];
      return [t.location, t.human].flatMap((x) => x.toLowerCase().split(/[\s’'.,-]+/)).filter((w) => w.length >= 5);
    };
    const wrong = (labels: string[], dest: number | null): string[] => LEVELS.flatMap((_, i) => i === dest ? [] : naming(i)
      .filter((w) => labels.some((l) => l.toLowerCase().includes(w)) && (dest === null || !naming(dest).includes(w)))
      .map((w) => `"${labels.join('" / "')}" names ${LEVELS[i]!.id} ("${w}") but goes to ${dest === null ? 'Work Orders' : LEVELS[dest]!.id}`));
    const bad: string[] = [];
    const leave = (): void => {};
    try {
      for (const lang of ['en', 'fr'] as const) {
        setLang(lang);
        const card = (phase: 'memo' | 'retry' | 'done', ctx: GameContext) => new FieldCheckCard(ctx, phase, leave, leave);
        for (let k = 2; k <= LEVELS.length; k++) {
          const h = harness({ ...openFor(k), filmsSeen: ['probation'] } as SaveT);
          const report = replayL2(h);
          const dest = continueIndex(report.outcome.save, 1);
          tap(h, report.next);
          const offer = h.active() as InstanceType<typeof FieldCheckCard>;
          // the done card's closing line too (R9 captures: it still said "First live call: Birch Lane Bakery.")
          const labels = [offer.primary.label, offer.skip.label, ...(['retry', 'done'] as const).map((p) => card(p, h.game.ctx).primary.label), tr().fieldCheck.prompts.complete];
          bad.push(...wrong(labels, dest).map((w) => `${lang}, report with ${k} open: ${w}`));
        }
        const h = harness(openFor(FIELD_CHECK_INDEX));
        h.game.toMemo(FIELD_CHECK_INDEX);
        tap(h, (h.active() as InstanceType<typeof MemoScene>).practice!);
        const offer = h.active() as InstanceType<typeof FieldCheckCard>;
        bad.push(...wrong([offer.primary.label, offer.skip.label, card('done', h.game.ctx).primary.label], FIELD_CHECK_INDEX).map((w) => `${lang}, bakery memo: ${w}`));
      }
    } finally {
      setLang('en');
    }
    expect(bad).toEqual([]);
  });

  it('from the bakery memo: Skip comes back to that memo, for every save that opens it', () => {
    for (let k = FIELD_CHECK_INDEX; k <= LEVELS.length; k++) {
      const h = harness(openFor(k));
      h.game.toMemo(FIELD_CHECK_INDEX);
      expect(h.route.at(-1)).toBe('memo');
      const memo = h.active() as InstanceType<typeof MemoScene>;
      expect(memo.practice, 'the bakery memo offers the drill').toBeDefined();
      tap(h, memo.practice!);
      expect(h.route.at(-1)).toBe('field-check');
      tap(h, (h.active() as InstanceType<typeof FieldCheckCard>).skip);
      expect(h.route.at(-1), `${k} delivered`).toBe('memo');
      expect(memoIndex(h), `${k} delivered`).toBe(FIELD_CHECK_INDEX);
    }
  });

  // council round 9 (Sol P2): the bakery memo opened with its town-pickup hunt lost the hunt through the drill's Skip
  it('from the bakery memo with a trophy hunt: Skip comes back to that memo with the hunt, and Start flies it', () => {
    const pickup = LEVELS[FIELD_CHECK_INDEX]!.map.collectible;
    expect(pickup, 'the bakery has a town pickup to hunt').toBeDefined();
    const hunt: HuntTarget = { kind: 'town', id: pickup!.id };
    for (let k = FIELD_CHECK_INDEX; k <= LEVELS.length; k++) {
      const h = harness(openFor(k));
      h.game.toMemo(FIELD_CHECK_INDEX, hunt);
      const memo = h.active() as InstanceType<typeof MemoScene>;
      tap(h, memo.practice!);
      tap(h, (h.active() as InstanceType<typeof FieldCheckCard>).skip);
      expect(h.route.at(-1), `${k} delivered`).toBe('memo');
      const back = h.active() as InstanceType<typeof MemoScene>;
      expect(memoIndex(h), `${k} delivered`).toBe(FIELD_CHECK_INDEX);
      expect((back as unknown as { hunt?: HuntTarget }).hunt, `${k} delivered: the memo keeps its hunt`).toEqual(hunt);
      tap(h, back.start);
      expect(h.route.at(-1), `${k} delivered`).toBe('flight');
      expect(h.game.ctx.hunt, `${k} delivered: the flight gets the hunt target`).toEqual(hunt);
    }
  });

  it('every return to a memo from inside it (drill, film replay, recital practice) keeps the memo\'s hunt', () => {
    const open = gameSource.match(/private openMemo\(i: number, hunt\?: HuntTarget\): void \{[\s\S]*?\n  \}\n/)?.[0] ?? '';
    expect(open, 'openMemo').toMatch(/this\.toFieldCheck\(\(\) => this\.toMemo\(i, hunt\)\)/);
    expect(open, 'openMemo').toMatch(/this\.playFilm\(film, \(\) => this\.toMemo\(i, hunt\)\)/);
    expect(open, 'openMemo').toMatch(/this\.practiceRecital\(i, hunt\)/);
    // the one hunt-less return: the film before a first memo, which never plays with a hunt (`!hunt`)
    expect(open.match(/this\.toMemo\(i\)/g) ?? [], 'openMemo').toHaveLength(1);
    expect(open, 'openMemo').toMatch(/if \(before && !hunt [^\n]*\n\s*return this\.playFilm\(before, \(\) => this\.toMemo\(i\)\);/);
    const recital = gameSource.match(/private practiceRecital\(i: number, hunt\?: HuntTarget\): void \{[\s\S]*?\n  \}\n/)?.[0] ?? '';
    expect(recital, 'practiceRecital').toMatch(/const finish = \(\) => this\.toMemo\(i, hunt\);/);
  });

  it('every way out of the drill (skip, done, retry card, sunrise, quit) goes through its return path', () => {
    expect(gameSource).not.toMatch(/this\.leaveFieldCheck\(\)/);
    expect(gameSource).not.toMatch(/this\.toFieldCheck\(\)/);
    const leave = gameSource.match(/private leaveFieldCheck\(back: \(\) => void\): void \{[^}]*\}/)?.[0] ?? '';
    expect(leave, 'leaveFieldCheck').toMatch(/back\(\);/);
    expect(leave, 'leaveFieldCheck').not.toMatch(/toMemo/);
  });
});

// E28 (council round 8, Sol F2): `PAGES=report-nav node scripts/pixi/gl-restore.mjs` failed on its own: the debug
// report it opened saved nothing, so Next on a fresh save went to Work Orders (L2 locked), and it passed only after an
// earlier `?unlock=1` scenario had opened every level in the shared browser storage. The fixture now persists the
// report, and every scenario gets a fresh browser context.
describe('the gl-restore report-nav fixture stands on its own (E28)', () => {
  const script = import.meta.glob('../scripts/pixi/gl-restore.mjs', { query: '?raw', import: 'default', eager: true })['../scripts/pixi/gl-restore.mjs'] as string;

  it('on a fresh save, the persisted L1 debug report saves the delivery and Next opens L2\'s memo', () => {
    const h = harness(defaultSave());
    (h.game as unknown as { demoReport(i: number, a: AbductResult, f: FlightResult, persist: boolean): void })
      .demoReport(0, delivered(), { roomId: 'farm_window', timeSec: 14, spotted: 0 }, true);
    expect(h.route.at(-1)).toBe('report');
    expect(h.game.save.levels.level1.delivered).toBe(true);
    expect(JSON.parse(h.stored()!).levels.level1.delivered, 'stored').toBe(true);
    const report = h.active() as InstanceType<typeof ReportScene>;
    report.update(5);
    tap(h, report.next);
    expect(h.route.at(-1)).toBe('memo');
    expect((h.active() as unknown as { levelIndex: number }).levelIndex).toBe(1);
  });

  it('the script persists that report and runs every scenario in its own browser context', () => {
    expect(script).toMatch(/'report-nav': \{[^\n]*goto: \['report', \{ level: 1, persist: true \}\]/);
    // one context per screen × mode, made before the scenario's first navigation
    expect(script).toMatch(/for \(const mode of modes\) \{\s*(?:\/\/[^\n]*\s*)*await freshPage\(\);\s*await page\.goto\(/);
    expect(script.match(/browser\.newContext\(/g)?.length, 'contexts are made only by freshPage').toBe(1);
    expect(script).toMatch(/async function freshPage\(\) \{\s*await context\?\.close\(\);\s*context = await browser\.newContext\(/);
  });
});

describe('the deep room choice is unchanged', () => {
  it('Retry reruns the route; Back to flight hovers at its ring; Abandon ends the shift', () => {
    const li = LEVELS.findIndex((l) => l.id === 'level3');
    const h = harness();
    // the first route of the first target
    const room = levelRooms(LEVELS[li]!)[0]!;
    h.game.startRoom(room);
    lastRoom().done(abandoned());
    expect(h.route.at(-1)).toBe('choice');
    const card = choice(h);
    expect(card.run).toBe(h.game.run);
    tap(h, card.retry);
    expect(h.route.at(-1)).toBe('abduct');
    expect(lastRoom().roomId).toBe(room);
    lastRoom().done(abandoned());
    tap(h, choice(h).back);
    expect(h.route.at(-1)).toBe('flight');
    const fl = h.active() as InstanceType<typeof DeepFlightScene>;
    expect(fl).toBeInstanceOf(DeepFlightScene);
    expect(h.game.run!.spawn).toEqual(h.game.run!.ringPos(0, 0));
    expect(h.game.run!.aborts).toBe(2);
  });
});

describe('leaving a shift asks first, and the shift can be paused (U1)', () => {
  LEVELS.forEach((level, i) => {
    it(`${level.id}: the flight button pauses; Options and Resume come back to the same moment; Abandon takes a second tap`, () => {
      const h = harness(openFor(i));
      h.game.toFlight(i);
      const flight = h.active() as InstanceType<typeof DeepFlightScene>;
      tap(h, flight.quit);
      expect(h.route.at(-1)).toBe('flight');
      const card = h.over() as InstanceType<typeof PauseScene>;
      const { elapsed } = h.game.run!;
      expect(card.body).toContain(tr().pause.nobody);

      tap(h, pauseButton(h, tr().options.button));
      expect(h.over()).toBeInstanceOf(OptionsScene);
      tap(h, (h.over() as InstanceType<typeof OptionsScene>).back);
      tap(h, pauseButton(h, tr().pause.resume));
      expect(h.over()).toBeNull();
      expect(h.active()).toBe(flight);
      expect(h.game.run!.elapsed).toBe(elapsed);

      h.game.run!.delivered[0] = true;
      for (const troop of h.game.run!.troops) troop?.caught.add(0);
      tap(h, flight.quit);
      expect((h.over() as InstanceType<typeof PauseScene>).body).toMatch(/1 aboard|\d aboard/);
      tap(h, pauseButton(h, tr().deepChoice.abandon));
      expect(h.route.at(-1)).toBe('workorders');
      expect(h.game.run).toBeNull();
    });

    it(`${level.id}: the room button pauses; Restart plays the same room again, Leave opens the room choice`, () => {
      const h = harness(openFor(i));
      const room = levelRooms(level)[0]!;
      enterRoom(h, i, room, { roomId: room, timeSec: 5, spotted: 0 });
      const scene = h.active();
      const at = h.game.run!.elapsed;
      const press = { x: RESTART.x, y: RESTART.y, w: RESTART.w, h: RESTART.h };
      const p = h.game.ctx.pointer;
      Object.assign(p, { x: press.x + 50, y: press.y + 30, down: true, pressed: true, released: false });
      h.active().update(0);
      Object.assign(p, { down: false, pressed: false, released: false });
      expect(h.active()).toBe(scene);
      tap(h, pauseButton(h, tr().pause.restart));
      expect(h.route.at(-1)).toBe('abduct');
      expect(h.active()).not.toBe(scene);
      expect(lastRoom().roomId).toBe(room);
      expect(h.game.run!.elapsed).toBe(at);

      Object.assign(p, { x: press.x + 50, y: press.y + 30, down: true, pressed: true, released: false });
      h.active().update(0);
      Object.assign(p, { down: false, pressed: false, released: false });
      tap(h, pauseButton(h, tr().pause.leave));
      expect(h.route.at(-1)).toBe('choice');
    });

    it(`${level.id}: Retry shift starts the shift again from its launch, from the flight, a room and the room choice (U3)`, () => {
      const h = harness(openFor(i));
      const room = levelRooms(level)[0]!;
      const p = h.game.ctx.pointer;
      const hunt = { kind: 'souvenir', roomId: room, itemId: 'slipper' } as unknown as GameContext['hunt'];
      const fresh = (used: unknown): void => {
        const run = h.game.run!;
        const flight = h.active() as InstanceType<typeof DeepFlightScene>;
        expect(h.route.at(-1)).toBe('flight');
        expect(flight).toBeInstanceOf(DeepFlightScene);
        expect(h.over()).toBeNull();
        expect(run).not.toBe(used);
        expect(run.level.id).toBe(level.id);
        expect([run.elapsed, run.spotted, run.specimenCount, run.aborts]).toEqual([0, 0, 0, 0]);
        expect(run.spawn).toMatchObject({ x: level.map.start.x, y: level.map.start.y });
        expect([flight.debug.sim.st.s.x, flight.debug.sim.st.s.y]).toEqual([level.map.start.x, level.map.start.y]);
        expect(h.game.ctx.hunt).toBe(hunt);
        expect(h.stored(), 'a retry saves nothing').toBe(saved);
      };
      const saved = h.stored();
      h.game.toFlight(i, 0, hunt);
      const first = h.game.run!;
      first.tick(12);
      first.onSpotted();
      first.delivered[0] = true;
      tap(h, (h.active() as InstanceType<typeof DeepFlightScene>).quit);
      tap(h, pauseButton(h, tr().pause.retryShift));
      fresh(first);

      enterRoom(h, i, room, { roomId: room, timeSec: 5, spotted: 1 });
      const second = h.game.run!;
      h.game.ctx.hunt = undefined; // the souvenir was carried out, then the shift is thrown away
      Object.assign(p, { x: RESTART.x + 50, y: RESTART.y + 30, down: true, pressed: true, released: false });
      h.active().update(0);
      Object.assign(p, { down: false, pressed: false, released: false });
      tap(h, pauseButton(h, tr().pause.retryShift));
      fresh(second);

      enterRoom(h, i, room, { roomId: room, timeSec: 5, spotted: 0 });
      const third = h.game.run!;
      lastRoom().done(failed());
      tap(h, choice(h).quit);
      tap(h, pauseButton(h, tr().pause.retryShift));
      fresh(third);
    });

    it(`${level.id}: every pause card fits the screen`, () => {
      for (const at of ['flight', 'room', 'leaving'] as const) {
        const act = (): void => {};
        const card = new PauseScene(harness(openFor(i)).game as never, at, 2, { resume: act, restart: act, retryShift: act, options: act, leave: act, abandon: act });
        expect(236 + card.height, at).toBeLessThanOrEqual(960);
      }
    });
  });
});
