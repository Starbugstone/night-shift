// v0.2 helpers & bay (docs/guides/economy-switch.md): both economies' screens, built headless and driven by taps.
// Helpers economy: Options shows the disclaimer and four helper toggles, Work Orders' amber button opens the Saucer Bay,
// the Beam Shop is never reachable and a refund note shows once. Shop economy: Options has no helpers, the amber
// button opens the Beam Shop, which sells and links to the Saucer Bay. Every new screen fits its copy in EN and FR,
// shows only textures a context-loss restore can repaint, and the Bay buys, wears and takes off a look.
import './pixi-headless';
import { Container, Sprite, Texture } from 'pixi.js';
import { afterEach, describe, expect, it } from 'vitest';
import type { HelperId } from '../src/contracts';
import { VIEW_H, VIEW_W } from '../src/contracts';
import type { Shell } from '../src/core/shell';
import { isPaintedSource } from '../src/core/gfx/textures';
import { measure, wrapLines } from '../src/core/gfx/text';
import { setLang, tr, type Lang } from '../src/i18n';
import { COSMETICS, lookOf } from '../src/levels/cosmetics';
import { activeAids, dismissEconomyNote, setHelper, settleEconomy, type Economy } from '../src/levels/economy';
import { defaultSave, GLORB_CAP, type SaveData } from '../src/levels/save';
import { BAY_CARD, BAY_LAYOUT, BayScene, CARD_TEXT_W, cardWorn, shelfOf } from '../src/ui/bay';
import { EconomyNoteCard, NOTE_BODY, NOTE_CARD } from '../src/ui/economy-note';
import { HELPER_EFFECT, OPTIONS_LAYOUT, OptionsScene } from '../src/ui/options';
import { TitleScene } from '../src/ui/title';
import { UpgradesScene } from '../src/ui/upgrades';
import type { Button } from '../src/ui/widgets';
import { WorkOrdersScene } from '../src/ui/workorders';

afterEach(() => setLang('en'));

function fakeShell(economy: Economy, start: SaveData = defaultSave()) {
  let save = start;
  const went: string[] = [];
  const pointer = { x: 0, y: 0, down: false, pressed: false, released: false };
  const audio = { sfx() {}, speak() {}, hush() {}, setMuted() {} };
  const ctx = { pointer, assets: { get: () => undefined }, audio, upgrades: activeAids(save, economy), saucerLook: lookOf(save.cosmetics), firstPlay: false, time: 0, reducedMotion: false };
  const apply = (s: SaveData): void => {
    save = s;
    ctx.upgrades = activeAids(s, economy);
    ctx.saucerLook = lookOf(s.cosmetics);
  };
  const shell = {
    ctx, audio, economy, preprod: false, saveStatus: 'ok', input: { wheelDy: 0 }, assets: ctx.assets,
    get save() { return save; },
    setSave(s: SaveData) { apply(s); return true; },
    setSetting(s: SaveData) { apply(s); },
    setHelper(id: HelperId, on: boolean) { apply(setHelper(save, id, on)); },
    toggleMute() { apply({ ...save, muted: !save.muted }); },
    toggleVibration() { apply({ ...save, vibration: !save.vibration }); },
    setLanguage(lang: Lang) { apply({ ...save, lang }); setLang(lang); },
    resetProgress() { return true; },
    dismissSaveNotice() {},
    toOptions() { went.push('options'); },
    toBay(from?: string) { went.push(`bay:${from ?? 'workorders'}`); },
    toUpgrades() { went.push('upgrades'); },
    toWorkOrders() { went.push('workorders'); },
    toTitle() { went.push('title'); },
    toTrophies() { went.push('trophies'); },
    toMemo() { went.push('memo'); },
  };
  return { shell: shell as unknown as Shell, went, pointer, get save() { return save; } };
}

type Tappable = { update(dt: number): void };
function tap(scene: Tappable, pointer: { x: number; y: number; down: boolean; pressed: boolean; released: boolean }, b: Button): void {
  Object.assign(pointer, { x: b.x + b.w / 2, y: b.y + b.h / 2, down: true, pressed: true, released: false });
  scene.update(1 / 60);
  Object.assign(pointer, { down: false, pressed: false, released: true });
  scene.update(1 / 60);
  pointer.released = false;
  scene.update(1 / 60);
}

/** Every sprite whose texture a context-loss restore cannot paint again (tests/shell-gl-restore-scenes.test.ts). */
function unrestorable(root: Container): string[] {
  const out: string[] = [];
  const walk = (o: Container): void => {
    if (o instanceof Sprite) {
      const src = o.texture.source;
      if (src !== Texture.EMPTY.source && src !== Texture.WHITE.source && !isPaintedSource(src)) out.push(o.label || o.constructor.name);
    }
    for (const c of o.children) walk(c as Container);
  };
  walk(root);
  return out;
}

function render(scene: { update(dt: number): void; render(): void; view: Container }, frames = 30): Container {
  const root = scene.view;
  for (let i = 0; i < frames; i++) {
    scene.update(1 / 60);
    scene.render();
  }
  return root;
}

const LANGS: Lang[] = ['en', 'fr'];

describe('helpers economy', () => {
  it('Options shows the disclaimer and four helper toggles that switch on and off for free', () => {
    const f = fakeShell('helpers', { ...defaultSave(), glorbs: 12 });
    let back = 0;
    const scene = new OptionsScene(f.shell, () => back++);
    expect(scene.helpersShown).toBe(true);
    expect(scene.rows.map((r) => r.visible)).toEqual([true, true, true, true]);
    expect(unrestorable(render(scene))).toEqual([]);
    tap(scene, f.pointer, scene.rows[3]!);
    expect(f.save.helpers).toEqual(['low_detection']);
    expect(f.shell.ctx.upgrades.has('low_detection')).toBe(true);
    tap(scene, f.pointer, scene.rows[3]!);
    expect(f.save.helpers).toEqual([]);
    expect(f.save.glorbs).toBe(12);
    tap(scene, f.pointer, scene.back);
    expect(back).toBe(1);
  });

  it('Work Orders: the amber button opens the Saucer Bay, the gear opens Options, never the Beam Shop', () => {
    const f = fakeShell('helpers');
    const scene = new WorkOrdersScene(f.shell);
    expect(scene.upgrades.label).toBe(tr().bay.button);
    render(scene, 5);
    tap(scene, f.pointer, scene.upgrades);
    tap(scene, f.pointer, scene.options);
    expect(f.went).toEqual(['bay:workorders', 'options']);
  });

  it('a save that owned upgrades sees the refund note once, then never again', () => {
    const f = fakeShell('helpers', settleEconomy({ ...defaultSave(), upgrades: ['hush_drive', 'snooze_ray'] }, 'helpers'));
    const scene = new WorkOrdersScene(f.shell);
    expect(scene.note?.open).toBe(true);
    expect(unrestorable(render(scene, 20))).toEqual([]);
    // the note takes every tap: the amber button underneath does nothing
    tap(scene, f.pointer, scene.upgrades);
    expect(f.went).toEqual([]);
    tap(scene, f.pointer, scene.note!.ok);
    expect(f.save.economyNote).toBeUndefined();
    expect(new WorkOrdersScene(f.shell).note).toBeNull();
  });

  it('the Beam Shop sells nothing in the helpers economy', () => {
    const f = fakeShell('helpers', { ...defaultSave(), glorbs: 999 });
    const scene = new UpgradesScene(f.shell);
    scene.update(1 / 60);
    expect(scene.buys.every((b) => !b.enabled)).toBe(true);
    for (const b of scene.buys) tap(scene, f.pointer, b);
    expect(f.save.glorbs).toBe(999);
    expect(f.save.upgrades).toEqual([]);
  });

  // Neon's copy review: with an ornament worn, "Bare Hull" and the ornament both showed WORN
  it('only the ornament on the saucer shows WORN, never "Bare Hull" beside it', () => {
    const duck = COSMETICS.find((c) => c.slot === 'ornament' && c.price > 0)!;
    const save = { ...defaultSave(), cosmetics: { owned: [duck.id], equipped: { ornament: duck.id } } };
    const f = fakeShell('helpers', save as ReturnType<typeof defaultSave>);
    const scene = new BayScene(f.shell);
    const shelf = shelfOf('ornament');
    const worn = shelf.filter((e) => cardWorn(e, scene.actionFor(e)));
    expect(worn.map((e) => e.item?.id ?? 'bare hull')).toEqual([duck.id]);
  });

  it('the Saucer Bay buys a look, wears it, takes it off, and spends Glorbs on nothing else', () => {
    const paint = COSMETICS.find((c) => c.id === 'grape_soda')!;
    const f = fakeShell('helpers', { ...defaultSave(), glorbs: paint.price + 5 });
    const scene = new BayScene(f.shell);
    expect(unrestorable(render(scene))).toEqual([]);
    const i = shelfOf('paint').findIndex((e) => e.item?.id === paint.id);
    tap(scene, f.pointer, scene.cards[i]!);
    expect(scene.tryOn.paint).toBe(paint.id);
    expect(scene.actionFor(scene.current)).toBe('buy');
    tap(scene, f.pointer, scene.action);
    expect(f.save.glorbs).toBe(5);
    expect(f.save.cosmetics.owned).toEqual([paint.id]);
    expect(f.shell.ctx.saucerLook?.paint).toBe(paint.id);
    expect(f.save.upgrades).toEqual([]);
    expect(f.save.helpers).toEqual([]);
    expect(scene.actionFor(scene.current)).toBe('takeOff');
    tap(scene, f.pointer, scene.action);
    expect(f.save.cosmetics.equipped.paint).toBeUndefined();
    expect(scene.actionFor(scene.current)).toBe('wear');
    // every shelf builds and renders
    for (const t of scene.tabs) tap(scene, f.pointer, t);
    expect(unrestorable(render(scene, 10))).toEqual([]);
    tap(scene, f.pointer, scene.back);
    expect(f.went).toEqual(['workorders']);
  });

  it('the title opens Options', () => {
    const f = fakeShell('helpers');
    const scene = new TitleScene(f.shell);
    render(scene, 2);
    tap(scene, f.pointer, scene.options);
    expect(f.went).toEqual(['options']);
  });
});

describe('shop economy', () => {
  it('Options has sound and language and no helpers', () => {
    const f = fakeShell('shop');
    const scene = new OptionsScene(f.shell, () => {});
    expect(scene.helpersShown).toBe(false);
    expect(scene.rows.every((r) => !r.visible)).toBe(true);
    expect(unrestorable(render(scene))).toEqual([]);
    for (const r of scene.rows) tap(scene, f.pointer, r);
    expect(f.save.helpers).toEqual([]);
  });

  it('Work Orders opens the Beam Shop, which sells, and links to the Saucer Bay', () => {
    const f = fakeShell('shop', { ...defaultSave(), glorbs: 30 });
    const wo = new WorkOrdersScene(f.shell);
    expect(wo.upgrades.label).toBe(tr().workOrders.upgrades);
    tap(wo, f.pointer, wo.upgrades);
    expect(f.went).toEqual(['upgrades']);
    const shop = new UpgradesScene(f.shell);
    expect(unrestorable(render(shop))).toEqual([]);
    tap(shop, f.pointer, shop.buys[0]!);
    expect(f.save.upgrades).toEqual(['beam_dampener']);
    expect(f.save.glorbs).toBe(5);
    expect(f.shell.ctx.upgrades.has('beam_dampener')).toBe(true);
    tap(shop, f.pointer, shop.bay);
    expect(f.went).toEqual(['upgrades', 'bay:shop']);
    const bay = new BayScene(f.shell, 'shop');
    render(bay, 3);
    tap(bay, f.pointer, bay.back);
    expect(f.went.at(-1)).toBe('upgrades');
  });

  it('a refund note waiting from the helpers economy stays hidden in the shop economy', () => {
    const f = fakeShell('shop', { ...defaultSave(), economyNote: { glorbs: 35, helpers: ['hush_drive'] } });
    expect(new WorkOrdersScene(f.shell).note).toBeNull();
    expect(dismissEconomyNote(f.save).economyNote).toBeUndefined();
  });
});

// council R9 (Opus P3): at the Glorb cap the note read "Your 0 Glorbs are refunded, and what you owned is switched on",
// and its list named Lower Town Detection, which no v0.1 player owned (Hush Drive brings it, G4)
describe('the refund note tells the truth', () => {
  const REFUND: Readonly<Record<string, RegExp>> = { en: /refund/i, fr: /rembours/i };
  const OWNED: Readonly<Record<string, RegExp>> = { en: /\bowned\b|\byours?\b(?! \d)/i, fr: /\bmatériel\b|\bvotre\b/i };
  it.each(LANGS)('%s: names the Glorbs credited only when there are some, and calls the list helpers, not what you owned', (lang) => {
    setLang(lang);
    const settled = (glorbs: number) => settleEconomy({ ...defaultSave(), glorbs, upgrades: ['hush_drive', 'snooze_ray'] }, 'helpers');
    for (const start of [0, GLORB_CAP - 9, GLORB_CAP]) {
      const save = settled(start);
      const note = save.economyNote!;
      const body = new EconomyNoteCard(fakeShell('helpers', save).shell, () => {}).body();
      const at = `${lang}, ${start} Glorbs before`;
      for (const id of note.helpers) expect(body, `${at}: lists ${id}`).toContain(tr().options.list[id].name);
      expect(note.helpers, `${at}: Lower Town Detection comes with Hush Drive, unowned`).toContain('low_detection');
      expect(body, `${at}: the list is the helpers switched on, not what the player owned`).not.toMatch(OWNED[lang]!);
      if (note.glorbs > 0) {
        expect(body, at).toMatch(REFUND[lang]!);
        expect(body, at).toContain(`${note.glorbs} Glorbs`);
      } else {
        expect(start, `${at}: nothing credited only at the cap`).toBe(GLORB_CAP);
        expect(body, `${at}: no refund of nothing`).not.toMatch(REFUND[lang]!);
        expect(body, at).not.toMatch(/\b0 Glorbs\b/);
      }
    }
    setLang('en');
  });
});

describe('the new copy fits at phone size', () => {
  it.each(LANGS)('%s: Options rows, the disclaimer, the refund note and the Bay cards', (lang) => {
    setLang(lang);
    const o = tr().options;
    const L = OPTIONS_LAYOUT;
    const rowW = VIEW_W - 48;
    // 10% margin: `measure` is an estimate, and a real phone font ran the French Snooze Ray line to three lines
    const effectW = (24 + rowW - 20 - L.switchW - (24 + 88) - 12) * 0.9;
    for (const [id, h] of Object.entries(o.list)) {
      expect(measure(h.name, 21, 900), `${id} name`).toBeLessThanOrEqual(rowW - 88 - 100);
      expect(wrapLines(h.effect, effectW, HELPER_EFFECT.size, HELPER_EFFECT.weight).length, `${id} effect`).toBeLessThanOrEqual(2);
    }
    const disclaimerLines = wrapLines(o.disclaimer, L.disclaimer.w, 17, 600, true).length;
    expect(L.disclaimer.y + disclaimerLines * 23, 'disclaimer clears the first row').toBeLessThanOrEqual(L.rowY - 4);
    // the longest note: every helper a migration can switch on (G4: Hush Drive brings Lower Town Detection) at the cap
    // council R9 (Opus P3): and with nothing credited (the save sat at the cap), which takes the other body
    for (const glorbs of [999999, 0]) {
      const body = wrapLines(new EconomyNoteCard(fakeShell('helpers', { ...defaultSave(), economyNote: { glorbs, helpers: ['beam_dampener', 'hush_drive', 'snooze_ray', 'low_detection'] } }).shell, () => {}).body(), NOTE_BODY.w, 18, 600).length;
      expect(NOTE_BODY.y + body * 25, `note body (${glorbs} Glorbs) clears its buttons`).toBeLessThanOrEqual(NOTE_CARD.y + NOTE_CARD.h - 166 - 6);
    }
    const b = tr().bay;
    const over: string[] = [];
    for (const [id, item] of Object.entries(b.items)) {
      if (measure(item.name, BAY_CARD.nameSize, BAY_CARD.nameWeight) > CARD_TEXT_W) over.push(`${id} card name`);
      if (measure(item.desc, 15, 500, true) > BAY_LAYOUT.stage.w - 40) over.push(`${id} desc`);
    }
    if (measure(b.noOrnament, BAY_CARD.nameSize, BAY_CARD.nameWeight) > CARD_TEXT_W) over.push('bare hull');
    expect(over).toEqual([]);
    expect(measure(b.title, 40, 900)).toBeLessThanOrEqual(VIEW_W - 150);
    expect(measure(o.title, 40, 900)).toBeLessThanOrEqual(VIEW_W - 150);
    expect(BAY_LAYOUT.action.y + BAY_LAYOUT.action.h).toBeLessThanOrEqual(VIEW_H - 20);
  });
});
