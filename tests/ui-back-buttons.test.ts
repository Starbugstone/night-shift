// REGRESSIONS E27 (user, 2026-11-29, Android: "the back button is an empty square and broken"): every scene with a
// `back` button, found by scanning src/, is built headless in both economies and walked over its variants (every level's
// memo and retry screen, both trophy-room return targets and every room tab, both Saucer Bay entrances). In each:
//  - every ButtonView it shows draws something on its face: its caption, or an icon or label laid over it;
//  - drawn while `renderer.prepare` still reaches its Texts and then disposed, it leaves no text texture behind (the
//    leak that blanked the back chevron, the title and the "Saucer Bay" label after an Android app switch);
//  - a tap on `back` goes where that screen's back leads.
// A new scene with a back button fails here until it has an entry in CASES.
import './pixi-headless';
import { Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import { afterEach, describe, expect, it } from 'vitest';
import type { HelperId } from '../src/contracts';
import type { Shell } from '../src/core/shell';
import { setLang, type Lang } from '../src/i18n';
import { lookOf } from '../src/levels/cosmetics';
import { activeAids, ECONOMIES, setHelper, type Economy } from '../src/levels/economy';
import { isTraining, LEVELS, workOrderNumber } from '../src/levels/levels';
import { DeepRun } from '../src/levels/run';
import { defaultSave, type SaveData } from '../src/levels/save';
import { BayScene } from '../src/ui/bay';
import { DeepChoiceScene } from '../src/ui/deep-choice';
import { MemoScene } from '../src/ui/memo';
import { OptionsScene } from '../src/ui/options';
import { TrophiesScene } from '../src/ui/trophies';
import { UpgradesScene } from '../src/ui/upgrades';
import { ButtonView } from '../src/ui/views/button';
import { Button } from '../src/ui/widgets';
import { WorkOrdersScene } from '../src/ui/workorders';
import { drawThenPrepare, textCacheRenderer } from './pixi-text-cache';

afterEach(() => setLang('en'));

const DT = 1 / 60;

interface Pointer {
  x: number;
  y: number;
  down: boolean;
  pressed: boolean;
  released: boolean;
}

interface Fake {
  shell: Shell;
  went: string[];
  pointer: Pointer;
}

function fakeShell(economy: Economy): Fake {
  // a mid-season save: some glorbs, a few levels open, so most screens show their full layout
  let save: SaveData = { ...defaultSave(), glorbs: 240 };
  const went: string[] = [];
  const pointer: Pointer = { x: 0, y: 0, down: false, pressed: false, released: false };
  const audio = { sfx() {}, speak() {}, hush() {}, setMuted() {} };
  const ctx = { pointer, assets: { get: () => undefined }, audio, upgrades: activeAids(save, economy), saucerLook: lookOf(save.cosmetics), firstPlay: false, time: 0, reducedMotion: false };
  const apply = (s: SaveData): void => {
    save = s;
    ctx.upgrades = activeAids(s, economy);
    ctx.saucerLook = lookOf(s.cosmetics);
  };
  const go = (name: string) => (...args: unknown[]) => {
    went.push(args.length && typeof args[0] === 'string' ? `${name}:${args[0]}` : name);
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
    toOptions: go('options'),
    toBay: go('bay'),
    toUpgrades: go('upgrades'),
    toWorkOrders: go('workorders'),
    toTitle: go('title'),
    toTrophies: go('trophies'),
    toMemo: go('memo'),
    toFlight: go('flight'),
    toFieldCheck: go('fieldcheck'),
    toFilm: go('film'),
  };
  return { shell: shell as unknown as Shell, went, pointer };
}

interface BackScene {
  readonly back: Button;
  readonly view: Container;
  update(dt: number): void;
  render(): void;
  dispose?(): void;
}

interface Case {
  name: string;
  scene: BackScene;
  /** What `went` ends with after a tap on back. */
  expect: string;
  /** Sub-views to walk too (a trophy room's tabs). */
  variants?: (s: BackScene, f: Fake) => string[];
}

/** Every scene with a back button, by the file that declares it. */
const CASES: Record<string, (f: Fake) => Case[]> = {
  'src/ui/workorders.ts': (f) => [{ name: 'work orders', scene: new WorkOrdersScene(f.shell), expect: 'title' }],
  'src/ui/memo.ts': (f) => LEVELS.map((lv, i) => ({ name: `memo ${lv.id}`, scene: new MemoScene(f.shell, i), expect: 'workorders' })),
  'src/ui/upgrades.ts': (f) => [{ name: 'beam shop', scene: new UpgradesScene(f.shell), expect: 'workorders' }],
  'src/ui/bay.ts': (f) => [
    { name: 'saucer bay from work orders', scene: new BayScene(f.shell, 'workorders'), expect: 'workorders' },
    { name: 'saucer bay from the shop', scene: new BayScene(f.shell, 'shop'), expect: 'upgrades' },
  ],
  'src/ui/options.ts': (f) => [{ name: 'options', scene: new OptionsScene(f.shell, () => f.went.push('options-back')), expect: 'options-back' }],
  'src/ui/trophies.ts': (f) => (['title', 'workorders'] as const).map((from) => ({
    name: `trophy room from ${from}`,
    scene: new TrophiesScene(f.shell, from),
    expect: from,
    // every room tab the scene has (tabSouvenirs, tabTown, tabSpecimens...)
    variants: (s, fk) => Object.entries(s).filter(([k, v]) => k.startsWith('tab') && v instanceof Button).map(([k, v]) => {
      tap(s, fk.pointer, v as Button);
      return k;
    }),
  })),
  'src/ui/deep-choice.ts': (f) => LEVELS.filter((lv) => !isTraining(lv)).map((lv) => {
    const run = new DeepRun(lv, workOrderNumber(lv.id) - 1);
    const target = lv.map.targets.findIndex((tg) => tg.entries.length > 0);
    const tg = lv.map.targets[target]!;
    run.lastFail = { target, entry: 0, roomId: tg.entries[0]!.roomId, reason: 'woke', by: tg.short };
    const actions = { retry() {}, backToFlight: () => f.went.push('back-to-flight'), quit() {} };
    return { name: `retry screen ${lv.id}`, scene: new DeepChoiceScene(f.shell, run, actions as never), expect: 'back-to-flight' };
  }),
};

const SOURCES = import.meta.glob('../src/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

/** Files under src/ that give a class a `back` Button. */
function backButtonFiles(): string[] {
  return Object.entries(SOURCES)
    .filter(([, text]) => /\bback\s*=\s*new Button\(/.test(text))
    .map(([path]) => path.replace(/^\.\.\//, ''))
    .sort();
}

function tap(scene: { update(dt: number): void }, pointer: Pointer, b: Button): void {
  Object.assign(pointer, { x: b.x + b.w / 2, y: b.y + b.h / 2, down: true, pressed: true, released: false });
  scene.update(DT);
  Object.assign(pointer, { down: false, pressed: false, released: true });
  scene.update(DT);
  pointer.released = false;
  scene.update(DT);
}

function run(scene: BackScene, seconds: number): void {
  // mounted first, as SceneManager does: render() syncs a view only once it is built
  void scene.view;
  for (let t = 0; t < seconds; t += DT) {
    scene.update(DT);
    scene.render();
  }
}

function shown(o: Container): boolean {
  for (let n: Container | null = o; n; n = n.parent) if (!n.visible || n.alpha === 0 || n.renderable === false) return false;
  return true;
}

function inside(o: Container, b: Button, ancestors: Set<Container>): boolean {
  if (ancestors.has(o)) return false;
  const r = o.getBounds();
  if (r.width <= 0 || r.height <= 0) return false;
  // laid over the face: centred on it and not a panel or backdrop larger than the button
  const cx = r.x + r.width / 2;
  const cy = r.y + r.height / 2;
  return cx >= b.x - 2 && cx <= b.x + b.w + 2 && cy >= b.y - 2 && cy <= b.y + b.h + 6 && r.width <= b.w * 1.25 && r.height <= b.h * 1.25;
}

/** Buttons shown with nothing on their face. */
function blankButtons(root: Container): string[] {
  // draw order: a mark covers a button only when it is drawn after it (decor under the button doesn't count)
  const views: { v: ButtonView; at: number }[] = [];
  const marks: { m: Container; at: number }[] = [];
  let order = 0;
  const walk = (o: Container, inButton: boolean): void => {
    order++;
    if (o instanceof ButtonView) {
      views.push({ v: o, at: order });
      inButton = true;
    } else if (!inButton && shown(o)) {
      if ((o instanceof Text && o.text.trim() !== '') || (o instanceof Sprite && !(o instanceof Text) && o.texture !== Texture.EMPTY) || (o instanceof Graphics && o.children.length === 0)) marks.push({ m: o, at: order });
    }
    for (const c of o.children) walk(c as Container, inButton);
  };
  walk(root, false);
  const out: string[] = [];
  for (const { v, at } of views) {
    if (!shown(v)) continue;
    const b = (v as unknown as { b: Button }).b;
    const caption = v.children.find((c): c is Text => c instanceof Text);
    if (caption && caption.text.trim() !== '' && shown(caption)) continue;
    const ancestors = new Set<Container>();
    for (let n: Container | null = v.parent; n; n = n.parent) ancestors.add(n);
    if (!marks.some(({ m, at: mAt }) => mAt > at && inside(m, b, ancestors))) out.push(`button at (${b.x}, ${b.y}) ${b.w}×${b.h} "${b.label}"`);
  }
  return out;
}

describe('every back button', () => {
  it('every scene that declares a back button has a case here', () => {
    expect(backButtonFiles()).toEqual(Object.keys(CASES).sort());
  });

  for (const economy of ECONOMIES) {
    for (const file of Object.keys(CASES)) {
      it(`${file} (${economy} economy): every button has a face, the back tap navigates, no text texture outlives the view`, () => {
        const problems: string[] = [];
        const probe = fakeShell(economy);
        const names = CASES[file]!(probe).map((c) => c.name);
        for (const name of names) {
          // a fresh shell and scene per case, so each tap is the scene's first
          const f = fakeShell(economy);
          const c = CASES[file]!(f).find((x) => x.name === name)!;
          const s = c.scene;
          run(s, 0.6);
          for (const blank of blankButtons(s.view)) problems.push(`${c.name}: ${blank} has nothing on it`);
          for (const variant of c.variants?.(s, f) ?? []) {
            run(s, 0.4);
            for (const blank of blankButtons(s.view)) problems.push(`${c.name} / ${variant}: ${blank} has nothing on it`);
          }
          // drawn while prepare still reaches its Texts (a big view outlasts the upload hold)
          const r = textCacheRenderer();
          drawThenPrepare(r, s.view);
          f.went.length = 0;
          if (!s.back.visible) problems.push(`${c.name}: back is hidden`);
          tap(s, f.pointer, s.back);
          if (f.went.at(-1) !== c.expect) problems.push(`${c.name}: back went to ${f.went.at(-1) ?? 'nowhere'}, expected ${c.expect}`);
          s.dispose?.();
          const leaks = Object.entries(r.cache()).map(([k, n]) => `"${k.slice(0, 30)}" ×${n}`);
          if (leaks.length) problems.push(`${c.name}: text textures outlived the view: ${leaks.join(', ')}`);
        }
        expect(problems).toEqual([]);
      });
    }
  }

  it('notices a button with nothing on it', () => {
    const root = new Container();
    const b = new Button(16, 18, 64, 60, '', 'ghost', 40);
    const v = new ButtonView(b);
    root.addChild(v);
    v.sync();
    expect(blankButtons(root)).toHaveLength(1);
    b.label = '‹';
    v.sync();
    expect(blankButtons(root)).toEqual([]);
  });
});
