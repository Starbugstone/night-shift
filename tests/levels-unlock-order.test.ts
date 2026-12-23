// Hard rule (user, 2026-11-29): levels unlock in order. "We can access levels that haven't been unlocked yet, and we
// can also see items and go to levels via the museum that are in locked / not visited levels. Each completed level
// should unlock the next one." On preprod every order was open (a preprod-only unlock switch), so Work Orders and the
// trophy room's "Go get it" both entered levels past the next dispatch, and the trophy room named and routed into
// levels the player had never reached. One check (`isLevelUnlocked`) now decides every route, and the trophy room
// says nothing about a locked level it has not been to. Walks every level in LEVELS. REGRESSIONS C27.
import './pixi-headless';
import { Container, Text } from 'pixi.js';
import { afterEach, describe, expect, it } from 'vitest';
import type { Shell } from '../src/core/shell';
import { LANGS, setLang, tr } from '../src/i18n';
import { LEVELS, formatOrderNumber, workOrderNumber } from '../src/levels/levels';
import { dispatchRequirements, isLevelUnlocked, preprodOpenAllOn, setPreprodOpenAll } from '../src/levels/progress';
import { Game } from '../src/core/game';
import { SaveSession } from '../src/core/save-session';
import { defaultSave, GLORB_CAP, LEGACY_SAVE_KEY, loadSave, SAVE_KEY, type LevelId, type SaveData } from '../src/levels/save';
import { settleEconomy } from '../src/levels/economy';
import { EconomyNoteCard } from '../src/ui/economy-note';
import { TrophiesScene } from '../src/ui/trophies';
import {
  buildShelfState, buildSpecimenShelfState, buildTownShelfState, exhibitLevelCopy, itemTitle, shortLocation,
  souvenirUnfiledText, specimenCardLoc, specimenInfo, specimenUnfiledStatus, specimenUnfiledText, townCardHint, townHint, townUnfiledStatus,
  townUnfiledText, type SpecimenSlotState, type TownTrophySlotState, type TrophySlotState,
} from '../src/ui/trophy-data';
import { CARD_GRID, WorkOrdersScene } from '../src/ui/workorders';
import { SIM_BUDGET } from './budget';
import { adsRig } from './ads-fixtures';

const raw = import.meta.glob(['../src/**/*.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const gameSource = raw['../src/core/game.ts']!;
const trophiesSource = raw['../src/ui/trophies.ts']!;
const progressSource = raw['../src/levels/progress.ts']!;

afterEach(() => {
  setLang('en');
  setPreprodOpenAll(false);
});

/** A save where exactly LEVELS[0..k] are delivered (k = -1: a fresh save). */
function clearedThrough(k: number): SaveData {
  const save = defaultSave();
  for (let i = 0; i <= k; i++) {
    const id = LEVELS[i]!.id as LevelId;
    save.levels[id] = { ...save.levels[id], delivered: true, attempts: 1, stars: [true, false, false, false] };
  }
  return save;
}

/** What the rule says is open: delivered, or the order before it (`requires`, else the previous one) delivered. */
function expectedOpen(save: SaveData, i: number): boolean {
  if (save.levels[LEVELS[i]!.id as LevelId].delivered) return true;
  return dispatchRequirements(LEVELS, i).every((id) => save.levels[id]?.delivered);
}

function fakeShell(save: SaveData, memo: number[] = []): Shell {
  return {
    ctx: { pointer: { x: 0, y: 0, down: false, pressed: false, released: false }, assets: { get: () => undefined }, audio: { sfx() {} }, upgrades: new Set(), time: 0, reducedMotion: true },
    save, preprod: true, audio: { sfx() {} }, input: { wheelDy: 0 }, assets: { get: () => undefined },
    setSave() {}, toTitle() {}, toWorkOrders() {}, toTrophies() {}, toUpgrades() {}, toFlight() {},
    toMemo(index: number) { memo.push(index); },
  } as unknown as Shell;
}

/** Taps every level card in Work Orders through its real `tap`, and returns the levels that opened a memo. */
function workOrdersEntered(save: SaveData): number[] {
  const memo: number[] = [];
  const scene = new WorkOrdersScene(fakeShell(save, memo));
  for (let i = 0; i < LEVELS.length; i++) scene.tap(CARD_GRID.x + CARD_GRID.w / 2, i * (CARD_GRID.h + CARD_GRID.gap) + CARD_GRID.h / 2);
  return memo;
}

/** Everything the trophy room can print about a locked exhibit's level, through the helpers its views use. */
function lockedTexts(item: TrophySlotState | TownTrophySlotState | SpecimenSlotState, kind: 'souvenir' | 'town' | 'specimen'): string[] {
  const copy = exhibitLevelCopy(item.slot.levelId, item.slot.levelNum, item.locked);
  const out = [copy.tag, copy.location, copy.short, copy.title];
  if (kind === 'souvenir') out.push(souvenirUnfiledText((item as TrophySlotState).slot, item.locked));
  if (kind === 'town') {
    const slot = (item as TownTrophySlotState).slot;
    out.push(townCardHint(slot, item.locked), townUnfiledText(slot, item.locked), townUnfiledStatus(slot, item.locked));
  }
  if (kind === 'specimen') out.push(specimenUnfiledText((item as SpecimenSlotState).slot, item.locked), specimenCardLoc(item as SpecimenSlotState), specimenUnfiledStatus(item.locked));
  return out;
}

/** Words that would give a level away: its title, location, short location and order number. */
function levelSecrets(levelId: LevelId): string[] {
  const lv = tr().levels[levelId];
  return [lv.title, lv.location, shortLocation(levelId), formatOrderNumber(workOrderNumber(levelId))];
}

describe('levels unlock in order (C27)', () => {
  it('with only levels 0..k delivered, k+1 opens and every later level stays locked, in Work Orders too', () => {
    for (let k = -1; k < LEVELS.length; k++) {
      const save = clearedThrough(k);
      const open = LEVELS.map((_, i) => isLevelUnlocked(save, i));
      expect(open, `cleared through ${k}`).toEqual(LEVELS.map((_, i) => expectedOpen(save, i)));
      for (let i = 0; i <= k; i++) expect(open[i], `${LEVELS[i]!.id} stays open after its delivery`).toBe(true);
      if (k + 1 < LEVELS.length) expect(open[k + 1], `${LEVELS[k + 1]!.id} opens after ${LEVELS[k]?.id ?? 'a fresh save'}`).toBe(true);
      for (let j = k + 2; j < LEVELS.length; j++) {
        // the era branch is the one place two orders open at once: both eras after Crest Valley (`requires`)
        if (open[j]) expect(LEVELS[j]!.requires, `${LEVELS[j]!.id} opened ahead of ${LEVELS[k + 1]!.id}`).toBeDefined();
      }
      expect(open.filter((on, j) => on && j > k + 1).length, `cleared through ${k}: at most the era sibling opens ahead`).toBeLessThanOrEqual(1);
      expect(workOrdersEntered(save), `Work Orders after ${k}`).toEqual(LEVELS.map((_, i) => i).filter((i) => open[i]));
    }
  });

  it('a save with one out-of-order clear keeps it and opens only what follows it', () => {
    LEVELS.forEach((level, j) => {
      const save = defaultSave();
      save.levels[level.id as LevelId] = { ...save.levels[level.id as LevelId], delivered: true, attempts: 1 };
      const open = LEVELS.map((_, i) => isLevelUnlocked(save, i));
      expect(open[j], `${level.id} kept`).toBe(true);
      expect(open, level.id).toEqual(LEVELS.map((_, i) => expectedOpen(save, i)));
    });
  });

  // council R9 (Opus P3): no test loaded a real production v1 save. On main (v0.1) every deep shift L3–L7 was open in any
  // order, so a player could clear L5 and L7 and only attempt L3 and L6; `allUnlocked` was set by the old preprod build.
  it('a production v1 save: everything delivered stays, the rest waits its turn, Glorbs cap and the note tells the truth', () => {
    const v1Level = (stars: boolean[], delivered: boolean, attempts: number, bestTimeSec: number | null) => ({ stars, delivered, attempts, bestTimeSec });
    const v1 = {
      version: 1, glorbs: 999990, upgrades: ['hush_drive', 'snooze_ray'], muted: false, allUnlocked: true, reports: 9, lang: 'fr',
      levels: {
        level1: v1Level([true, true, true], true, 2, 61), level2: v1Level([true, false, false], true, 1, 95),
        level3: v1Level([false, false, false], false, 3, null), level4: v1Level([false, false, false], false, 0, null),
        level5: v1Level([true, true, false], true, 1, 140), level6: v1Level([false, false, false], false, 2, null),
        level7: v1Level([true, false, false], true, 1, 201),
      },
    };
    const stored = new Map<string, string>([[LEGACY_SAVE_KEY, JSON.stringify(v1)]]);
    const storage = { getItem: (k: string) => stored.get(k) ?? null, setItem: (k: string, v: string) => void stored.set(k, v), removeItem: (k: string) => void stored.delete(k) };
    const loaded = loadSave(storage);
    // the v3 key is written; the v0.1 save is left as it was
    expect([...stored.keys()].sort()).toEqual([LEGACY_SAVE_KEY, SAVE_KEY].sort());
    expect(JSON.parse(stored.get(LEGACY_SAVE_KEY)!)).toEqual(v1);
    expect(JSON.parse(stored.get(SAVE_KEY)!).levels.level5.delivered).toBe(true);
    // delivered levels, stars, attempts and best times are kept (v1's three stars, the town pickup star appended unset)
    for (const [id, old] of Object.entries(v1.levels)) {
      expect(loaded.levels[id as LevelId], id).toEqual({ ...old, stars: [...old.stars, false] });
    }
    const save = settleEconomy(loaded, 'helpers');
    // a production build drops the `allUnlocked` fixture flag on load (Game, checked by the next case)
    expect(loaded.allUnlocked).toBe(true);
    const player = { ...save, allUnlocked: false };
    const open = LEVELS.filter((_, i) => isLevelUnlocked(player, i)).map((l) => l.id);
    expect(open).toEqual(['level1', 'level2', 'birch_bakery', 'level5', 'level6', 'level7', 'level8']);
    expect(open, 'attempted 3 times on main, never delivered: it waits for the Birch Lane shifts').not.toContain('level3');
    expect(workOrdersEntered(player)).toEqual(open.map((id) => LEVELS.findIndex((l) => l.id === id)));
    // Glorbs: 999990 + the two refunds, capped; the note reports the 9 credited and the helpers switched on
    expect(save.glorbs).toBe(GLORB_CAP);
    expect(save.upgrades).toEqual([]);
    expect(save.economyNote).toEqual({ glorbs: GLORB_CAP - v1.glorbs, helpers: ['hush_drive', 'low_detection', 'snooze_ray'] });
    for (const lang of LANGS) {
      setLang(lang);
      const body = new EconomyNoteCard({ save: player } as unknown as Shell, () => {}).body();
      expect(body, lang).toContain(`${GLORB_CAP - v1.glorbs} Glorbs`);
      for (const id of save.economyNote!.helpers) expect(body, `${lang}: ${id}`).toContain(tr().options.list[id].name);
    }
  });

  it('no build, path or flag opens a level: no preprod unlock-all on load, and production drops the fixture flag', () => {
    expect(progressSource).not.toMatch(/unlockEverything|setUnlockEverything/);
    expect(gameSource).not.toMatch(/setUnlockEverything/);
    expect(progressSource).not.toMatch(/legacyDispatch|bridgeAccess &&[^\n]*level3/);
    // `?unlock=1` is a dev/e2e fixture, and a production build clears the flag from a stored save
    expect(gameSource).toMatch(/if \(!TEST_FIXTURES && this\._save\.allUnlocked\) this\.saves\.writeSettings\(\{ \.\.\.this\._save, allUnlocked: false \}\);/);
    expect(gameSource.match(/allUnlocked: true/g)?.length, 'only the TEST_FIXTURES ?unlock=1 sets it').toBe(1);
  });

  it('every player route into a level goes through the unlock check (memo and flight), fixtures excepted', () => {
    expect(gameSource).toMatch(/toMemo\(levelIndex: number, hunt\?: HuntTarget\): void \{\s*const i = clampLevel\(levelIndex\);\s*if \(!isLevelUnlocked\(this\._save, i\)\) return this\.toWorkOrders\(\);\s*this\.openMemo\(i, hunt\);/);
    expect(gameSource).toMatch(/toFlight\(levelIndex: number, _spotted = 0, hunt\?: HuntTarget\): void \{\s*const i = clampLevel\(levelIndex\);\s*if \(!isLevelUnlocked\(this\._save, i\)\) return this\.toWorkOrders\(\);\s*this\.openFlight\(i, hunt\);/);
    // the ungated openers are private: besides the two gates, only the TEST_FIXTURES routes (?flight= / ?level= and
    // the debug hook) call them
    expect(gameSource).toMatch(/private openMemo\(/);
    expect(gameSource).toMatch(/private openFlight\(/);
    expect(gameSource.match(/\bopenMemo\(/g)?.length).toBe(4);
    expect(gameSource.match(/\bopenFlight\(/g)?.length).toBe(4);
  });

  // C27 follow-up (user, 2026-11-30): preprod's opt-in "open all levels" switch (Options, preprod build only, session
  // only; tests/shell-preprod.test.ts covers off by default, not persisted and absent in production).
  it('the preprod switch is off by default and, when on, opens every level through the same gate', () => {
    expect(preprodOpenAllOn()).toBe(false);
    const fresh = clearedThrough(-1);
    expect(workOrdersEntered(fresh)).toEqual([0]);
    setPreprodOpenAll(true);
    for (let k = -1; k < LEVELS.length; k++) {
      const save = clearedThrough(k);
      expect(LEVELS.map((_, i) => isLevelUnlocked(save, i)).every(Boolean), `switch on after ${k}`).toBe(true);
    }
    expect(workOrdersEntered(fresh), 'Work Orders enters every order').toEqual(LEVELS.map((_, i) => i));
    // the trophy room follows the same check: nothing locked, a hunt into every level with an unfound exhibit
    const scene = new TrophiesScene(fakeShell(fresh), 'workorders');
    const souvenirs = buildShelfState(fresh).slots;
    const town = buildTownShelfState(fresh).slots;
    expect([...souvenirs, ...town, ...buildSpecimenShelfState(fresh).slots].some((s) => s.locked)).toBe(false);
    const hunted = new Set<number>();
    for (const s of souvenirs) if (scene.debug.select(s.slot.itemId) && scene.huntLaunch) hunted.add(scene.huntLaunch.index);
    for (const s of town) if (scene.debug.selectTown(s.slot.id) && scene.huntLaunch) hunted.add(scene.huntLaunch.index);
    expect(hunted.size, 'Go get it reaches past the first order').toBeGreaterThan(LEVELS.length / 2);
    // the Game's own gates (memo and flight) open through it too, and close again when it goes off
    const calls: string[] = [];
    const store = new Map<string, string>();
    const g = Object.create(Game.prototype) as InstanceType<typeof Game>;
    Object.assign(g, {
      ads: adsRig({ mode: 'off' }).ads,
      preprod: true,
      saves: new SaveSession({ getItem: (k) => store.get(k) ?? null, setItem: (k, v) => void store.set(k, v), removeItem: (k) => void store.delete(k) }),
      toWorkOrders: () => calls.push('workorders'),
      openMemo: (i: number) => calls.push(`memo ${i}`),
      openFlight: (i: number) => calls.push(`flight ${i}`),
    });
    const last = LEVELS.length - 1;
    g.toMemo(last);
    g.toFlight(last);
    setPreprodOpenAll(false);
    g.toMemo(last);
    g.toFlight(last);
    expect(calls).toEqual([`memo ${last}`, `flight ${last}`, 'workorders', 'workorders']);
  });

  it('one check: only progress.ts reads the switch, and only Game (preprod) and Options touch it', () => {
    for (const [file, src] of Object.entries(raw)) {
      const name = file.replace('../', '');
      // the flag itself (the i18n key of the same name is copy, read as `o.preprodOpenAll`)
      if (name !== 'src/levels/progress.ts' && !name.startsWith('src/i18n/')) expect(src, `${name} reads the switch's flag`).not.toMatch(/(?<!\.)\bpreprodOpenAll\b(?!On)/);
      if (name !== 'src/levels/progress.ts' && name !== 'src/core/game.ts') expect(src, `${name} sets or reads the switch directly`).not.toMatch(/setPreprodOpenAll|preprodOpenAllOn/);
      if (!['src/core/game.ts', 'src/core/shell.ts', 'src/ui/options.ts', 'src/levels/progress.ts'].includes(name)) expect(src, `${name} branches on the switch`).not.toMatch(/openAllLevels|setOpenAllLevels/);
    }
    expect(progressSource).toMatch(/if \(preprodOpenAll \|\| save\.allUnlocked \|\| save\.levels\[level\.id\]\?\.delivered\) return true;/);
    expect(gameSource).toMatch(/setOpenAllLevels\(on: boolean\): void \{\s*if \(!this\.preprod\) return;\s*setPreprodOpenAll\(on\);/);
  });

  for (const lang of LANGS) {
    it(`${lang}: the trophy room names no locked, unvisited level and offers no "Go get it" into one`, () => {
      setLang(lang);
      let lockedChecked = 0;
      let openHunts = 0;
      for (let k = -1; k < LEVELS.length; k++) {
        const save = clearedThrough(k);
        const known = (levelId: LevelId) => isLevelUnlocked(save, LEVELS.findIndex((l) => l.id === levelId));
        const scene = new TrophiesScene(fakeShell(save), 'workorders');
        const souvenirs = buildShelfState(save).slots;
        const town = buildTownShelfState(save).slots;
        const specimens = buildSpecimenShelfState(save).slots;
        const check = (item: TrophySlotState | TownTrophySlotState | SpecimenSlotState, kind: 'souvenir' | 'town' | 'specimen', name: string, hunt: () => TrophiesScene['huntLaunch']) => {
          const open = known(item.slot.levelId);
          expect(item.locked, `${kind} ${name} after ${k}`).toBe(!open && !item.found);
          if (!item.locked) {
            if (open && !item.found && kind !== 'specimen') {
              const launch = hunt();
              expect(launch, `${kind} ${name}: Go get it into an open level`).not.toBeNull();
              expect(isLevelUnlocked(save, launch!.index)).toBe(true);
              openHunts++;
            }
            return;
          }
          const texts = lockedTexts(item, kind);
          const secrets = levelSecrets(item.slot.levelId);
          if (kind === 'souvenir') secrets.push(itemTitle((item as TrophySlotState).slot.itemId));
          if (kind === 'town') {
            const id = (item as TownTrophySlotState).slot.id;
            secrets.push(tr().mapCollectibles.items[id].name);
            if (townHint(id)) secrets.push(townHint(id));
          }
          if (kind === 'specimen') secrets.push(specimenInfo((item as SpecimenSlotState).slot.id).name);
          for (const text of texts) {
            for (const secret of secrets) expect(text.includes(secret), `${kind} ${name} (${item.slot.levelId}) shows "${secret}" in "${text}"`).toBe(false);
          }
          if (kind !== 'specimen') expect(hunt(), `${kind} ${name}: no Go get it into ${item.slot.levelId}`).toBeNull();
          lockedChecked++;
        };
        const opened = (ok: boolean, name: string) => expect(ok, `${name} has an exhibit card`).toBe(true);
        for (const s of souvenirs) check(s, 'souvenir', s.slot.itemId, () => (opened(scene.debug.select(s.slot.itemId), s.slot.itemId), scene.huntLaunch));
        for (const s of town) check(s, 'town', s.slot.id, () => (opened(scene.debug.selectTown(s.slot.id), s.slot.id), scene.huntLaunch));
        for (const s of specimens) check(s, 'specimen', s.slot.id, () => (opened(scene.debug.selectSpecimen(s.slot.id), s.slot.id), scene.huntLaunch));
      }
      expect(lockedChecked).toBeGreaterThan(0);
      expect(openHunts).toBeGreaterThan(0);
    }, SIM_BUDGET);
  }

  // C27 extension (council round 8, Neon F3): a locked specimen read "Not yet collected" over "Locked work order" on its
  // card and in its dossier, where Souvenirs and Field Finds read "Classified". Rendered, page by page, after every
  // prefix of LEVELS, in EN and FR: each status line on screen is "Classified" for a locked specimen and "Not yet
  // collected" for an open, unfound one, on the card and in the dossier.
  for (const lang of LANGS) {
    it(`${lang}: a locked specimen reads Classified on its card and in its dossier`, () => {
      setLang(lang);
      const texts = (o: Container, out: string[] = []): string[] => {
        // every built text (shelf sections off screen are hidden, not left out)
        if (o instanceof Text) out.push(o.text);
        for (const c of o.children) texts(c as Container, out);
        return out;
      };
      const count = (all: string[], s: string) => all.filter((t) => t === s).length;
      const { lockedStatus } = tr().trophies;
      const { notCollected } = tr().trophies.specimens;
      let lockedSeen = 0;
      for (let k = -1; k < LEVELS.length; k++) {
        const save = clearedThrough(k);
        const shelf = buildSpecimenShelfState(save);
        for (const page of shelf.pages) {
          const slots = page.sections.flatMap((s) => s.slots);
          for (const pick of [slots[0]!, slots.find((s) => s.locked), slots.find((s) => !s.locked && !s.found)]) {
            if (!pick) continue;
            const scene = new TrophiesScene(fakeShell(save), 'workorders');
            expect(scene.debug.selectSpecimen(pick.slot.id)).toBe(true);
            void scene.view;
            scene.update(1);
            scene.render();
            const all = texts(scene.view);
            const where = `${lang} after ${k}, ${pick.slot.id}`;
            const locked = slots.filter((s) => s.locked).length + (pick.locked ? 1 : 0);
            const open = slots.filter((s) => !s.locked && !s.found).length + (!pick.locked && !pick.found ? 1 : 0);
            expect(count(all, lockedStatus), `${where}: Classified (cards + dossier)`).toBe(locked);
            expect(count(all, notCollected), `${where}: Not yet collected (cards + dossier)`).toBe(open);
            lockedSeen += pick.locked ? 1 : 0;
            scene.dispose();
          }
        }
      }
      expect(lockedSeen, 'locked dossiers opened').toBeGreaterThan(0);
    }, SIM_BUDGET);
  }

  it('the open level reads normally (the locked copy is not shown everywhere)', () => {
    const save = clearedThrough(-1);
    const first = buildShelfState(save).slots.find((s) => s.slot.levelId === LEVELS[0]!.id)!;
    expect(first.locked).toBe(false);
    expect(exhibitLevelCopy(first.slot.levelId, first.slot.levelNum, first.locked).location).toBe(tr().levels[LEVELS[0]!.id].location);
  });

  it('the trophy views read level names and art only through the locked-aware helpers', () => {
    expect(trophiesSource).not.toMatch(/tr\(\)\.levels/);
    expect(trophiesSource).not.toMatch(/formatOrderNumber|shortLocation\(|townHint\(/);
    // every level line and unfiled text is built from the exhibit's own `locked`, never a constant
    const helpers = trophiesSource.match(/\b(?:exhibitLevelCopy|souvenirUnfiledText|townCardHint|townUnfiledText|townUnfiledStatus|specimenUnfiledText)\([^)]*\)/g) ?? [];
    expect(helpers.length).toBeGreaterThanOrEqual(12);
    for (const call of helpers) expect(call, 'a level line built without the exhibit\'s locked flag').toMatch(/, locked\)$/);
    expect(trophiesSource).toMatch(/specimenCardLoc\(sr\.slot\)/);
    // a locked souvenir's status never invites a grab on a shift the player cannot fly
    expect(trophiesSource).toMatch(/set\(locked \? strings\.lockedStatus : strings\.stillOnEarth,/);
    const silhouettes = trophiesSource.split('\n').filter((line) => /SilhouetteTexture\(/.test(line));
    expect(silhouettes.length).toBeGreaterThanOrEqual(6);
    for (const line of silhouettes) expect(line, 'a silhouette drawn without the locked padlock branch').toMatch(/locked \? padlockTexture\(/);
    expect(trophiesSource).toMatch(/!stop\.sel\.item\.locked && /);
    expect(trophiesSource).toMatch(/trophyHunt\(stop\.sel\.item\.slot, index => isLevelUnlocked\(this\.shell\.save, index\)\)/);
  });
});
