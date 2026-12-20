import { afterEach, describe, expect, it } from 'vitest';
import type { Shell } from '../src/core/shell';
import { Game } from '../src/core/game';
import { SaveSession } from '../src/core/save-session';
import { PREPROD_SAVE_KEY, isPreprodSite, preprodStorage } from '../src/core/storage';
import { LANGS, fmt, setLang, tr } from '../src/i18n';
import { LEVELS } from '../src/levels/levels';
import { isLevelUnlocked, preprodOpenAllOn, setPreprodOpenAll } from '../src/levels/progress';
import { SAVE_KEY, V2_SAVE_KEY, defaultSave, loadSave, validateSave, writeSave, type KeyValueStore } from '../src/levels/save';
import { OPTIONS_LAYOUT, OptionsScene } from '../src/ui/options';
import { measure } from '../src/core/gfx/text';

const raw = import.meta.glob(['../src/core/game.ts', '../src/levels/save.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const gameSource = raw['../src/core/game.ts']!;
const saveSource = raw['../src/levels/save.ts']!;

afterEach(() => {
  setPreprodOpenAll(false);
  setLang('en');
});

/** A `Game` without a renderer: its preprod flag and its save session over `store`, as the constructor makes them. */
function game(preprod: boolean, store: KeyValueStore): InstanceType<typeof Game> {
  const g = Object.create(Game.prototype) as InstanceType<typeof Game>;
  Object.assign(g, { preprod, saves: new SaveSession(store) });
  return g;
}

/** Options on a shell whose switch is the game's own (preprod or production). */
function options(g: InstanceType<typeof Game>): { scene: OptionsScene; shell: Shell } {
  const shell = {
    ctx: { pointer: { x: 0, y: 0, down: false, pressed: false, released: false }, reducedMotion: true },
    save: defaultSave(), preprod: g.preprod, economy: 'helpers', assets: { get: () => undefined },
    get openAllLevels() { return g.openAllLevels; },
    setOpenAllLevels: (on: boolean) => g.setOpenAllLevels(on),
    toggleMute() {}, setLanguage() {}, setHelper() {},
  } as unknown as Shell;
  return { scene: new OptionsScene(shell, () => {}), shell };
}

/** A tap at the switch: press, then release, a frame each. */
function tapSwitch(o: { scene: OptionsScene; shell: Shell }): void {
  const p = o.shell.ctx.pointer;
  const b = OPTIONS_LAYOUT.openAll;
  Object.assign(p, { x: b.x + b.w / 2, y: b.y + b.h / 2, down: true, pressed: true, released: false });
  o.scene.update(1 / 60);
  Object.assign(p, { down: false, pressed: false, released: true });
  o.scene.update(1 / 60);
  Object.assign(p, { released: false });
}

function memory(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

describe('preprod vs production', () => {
  it('only the /preprod/ path counts as preprod on Pages', () => {
    const isPreprodPath = (pathname: string) => isPreprodSite({ hostname: 'starbugstone.github.io', pathname });
    expect(isPreprodPath('/night-shift/preprod/')).toBe(true);
    expect(isPreprodPath('/night-shift/preprod/index.html')).toBe(true);
    expect(isPreprodPath('/night-shift/')).toBe(false);
    expect(isPreprodPath('/')).toBe(false);
  });

  it('keeps test controls and saves on the dedicated preprod host', () => {
    for (const pathname of ['/', '/index.html', '/preprod/']) {
      expect(isPreprodSite({ hostname: 'preprod.nightshift.starbugstone.com', pathname })).toBe(true);
      expect(isPreprodSite({ hostname: 'nightshift.starbugstone.com', pathname })).toBe(false);
    }
    expect(isPreprodSite({ hostname: 'preprod.nightshift.starbugstone.com.example', pathname: '/' })).toBe(false);
  });

  it('preprod starts from the shared save but never writes it', () => {
    const disk = memory();
    const shared = defaultSave();
    shared.glorbs = 42;
    disk.setItem(SAVE_KEY, JSON.stringify(shared));
    const before = disk.getItem(SAVE_KEY);
    const store = preprodStorage(disk)!;
    const save = loadSave(store);
    expect(save.glorbs).toBe(42);
    save.glorbs = 999;
    writeSave(store, save);
    expect(disk.getItem(SAVE_KEY)).toBe(before);
    expect(JSON.parse(disk.getItem(PREPROD_SAVE_KEY)!).glorbs).toBe(999);
    expect(loadSave(preprodStorage(disk)).glorbs).toBe(999);
    expect(loadSave(disk).glorbs).toBe(42);
  });

  it('preserves independent preprod and production v2 progress across first launch and reopen', () => {
    const disk = memory();
    const prod = JSON.stringify({ version: 2, glorbs: 22 });
    const preprod = JSON.stringify({ version: 2, glorbs: 77, levels: { level7: { stars: 2 } } });
    disk.setItem(V2_SAVE_KEY, prod);
    disk.setItem('night-shift-save-preprod', preprod);
    expect(loadSave(disk).glorbs).toBe(22);
    expect(loadSave(preprodStorage(disk))).toMatchObject({ glorbs: 77, bridgeAccess: true });
    expect(disk.getItem(V2_SAVE_KEY)).toBe(prod);
    expect(disk.getItem('night-shift-save-preprod')).toBe(preprod);
    disk.setItem(V2_SAVE_KEY, '{}');
    disk.setItem('night-shift-save-preprod', '{}');
    expect(loadSave(preprodStorage(disk)).glorbs).toBe(77);
    expect(loadSave(disk).glorbs).toBe(22);
  });

  // C27 (user, 2026-11-29): preprod used to open every level; it now unlocks in order like production.
  it('preprod opens no level the save has not earned', () => {
    const save = defaultSave();
    expect(isLevelUnlocked(save, 0)).toBe(true);
    for (let i = 1; i < LEVELS.length; i++) expect(isLevelUnlocked(save, i), LEVELS[i]!.id).toBe(false);
  });
});

// C27 follow-up (user, 2026-11-30): preprod keeps a way to test any level, opt-in and off by default: an
// "open all levels" switch in Options, preprod build only, session only, never saved.
describe('preprod "open all levels" switch', () => {
  it('is off by default: every load starts with it off, and Options shows it off', () => {
    expect(preprodOpenAllOn()).toBe(false);
    // the Game constructor clears it on every load, right after it knows whether this is preprod
    expect(gameSource).toMatch(/this\.preprod = isPreprodSite\(window\.location\);\s*\/\/[^\n]*\n\s*setPreprodOpenAll\(false\);/);
    const g = game(true, memory());
    expect(g.openAllLevels).toBe(false);
    const o = options(g);
    expect(o.scene.openAll.visible).toBe(true);
    expect(o.scene.openAll.label).toBe(fmt(tr().options.preprodOpenAll, { state: tr().options.off }));
    for (let i = 1; i < LEVELS.length; i++) expect(isLevelUnlocked(defaultSave(), i), LEVELS[i]!.id).toBe(false);
  });

  it('a tap in Options on preprod turns it on and off, labelled with its state', () => {
    const o = options(game(true, memory()));
    tapSwitch(o);
    expect(o.shell.openAllLevels).toBe(true);
    expect(o.scene.openAll.label).toBe(fmt(tr().options.preprodOpenAll, { state: tr().options.on }));
    tapSwitch(o);
    expect(o.shell.openAllLevels).toBe(false);
  });

  it('is absent in production: no switch in Options, and nothing can turn it on', () => {
    const g = game(false, memory());
    const o = options(g);
    expect(o.scene.openAll.visible).toBe(false);
    tapSwitch(o);
    expect(preprodOpenAllOn()).toBe(false);
    g.setOpenAllLevels(true);
    expect(preprodOpenAllOn()).toBe(false);
    expect(g.openAllLevels).toBe(false);
    // even if the module flag were somehow on, production never reports the switch on
    setPreprodOpenAll(true);
    expect(g.openAllLevels).toBe(false);
  });

  it('is never persisted: turning it on writes nothing, the save has no field for it, and a reload is off', () => {
    const disk = memory();
    const before = defaultSave();
    disk.setItem(PREPROD_SAVE_KEY, JSON.stringify(before));
    const store = preprodStorage(disk)!;
    const g = game(true, store);
    const snapshot = new Map(disk.data);
    tapSwitch(options(g));
    expect(g.openAllLevels).toBe(true);
    expect(new Map(disk.data), 'turning the switch on wrote to storage').toEqual(snapshot);
    // a save written while it is on carries no trace of it
    writeSave(store, g.save);
    expect(disk.getItem(PREPROD_SAVE_KEY)).toBe(JSON.stringify(before));
    expect(Object.keys(defaultSave()).some((k) => /open|preprod/i.test(k))).toBe(false);
    expect(saveSource).not.toMatch(/openAll|OpenAll/);
    // a reload: a new module state starts off, and a stored look-alike field does not turn it on
    setPreprodOpenAll(false);
    const reloaded = validateSave({ ...before, openAllLevels: true, preprodOpenAll: true });
    expect(preprodOpenAllOn()).toBe(false);
    for (let i = 1; i < LEVELS.length; i++) expect(isLevelUnlocked(reloaded, i), LEVELS[i]!.id).toBe(false);
  });

  it.each(LANGS)('%s: the switch label fits its button in both states', (lang) => {
    setLang(lang);
    const o = tr().options;
    for (const state of [o.on, o.off]) {
      expect(measure(fmt(o.preprodOpenAll, { state }), 18, 800)).toBeLessThanOrEqual(OPTIONS_LAYOUT.openAll.w - 32);
    }
    expect(OPTIONS_LAYOUT.openAll.y + OPTIONS_LAYOUT.openAll.h).toBeLessThanOrEqual(960 - 12);
  });
});
