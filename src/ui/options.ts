// v0.2 helpers & bay: the Options screen (sound, language and, in the helpers economy, the four free helpers).
// Design: docs/GDD-15-helpers-and-saucer-bay.md. Reached from the title, Work Orders and the two "gave up in a room"
// screens; `back` returns there.
import { Container, Graphics, Sprite } from 'pixi.js';
import type { HelperId, Scene } from '../contracts';
import { VIEW_W } from '../contracts';
import { canVibrate } from '../core/haptics';
import type { Shell } from '../core/shell';
import { ViewSlot, type SceneView } from '../core/gfx/scene';
import { Shape, keyOf, roundRect } from '../core/gfx/shapes';
import { Label, Paragraph, measure } from '../core/gfx/text';
import { HELPERS, type HelperDef } from '../levels/economy';
import { fmt, getLang, langVersion, tr, type Lang } from '../i18n';
import { C } from './theme';
import { Button } from './widgets';
import { artSprite } from './views/art';
import { NightSky } from './views/backdrop';
import { ButtonView } from './views/button';
import { SpeakerIcon } from './views/icons';
import { highlightedPanel } from './views/menu-decor';
import { upgradeFallbackIcon } from './upgrades';

/** Layout (shared with tests/ui-options.test.ts): the settings panel, the helpers block and its rows. */
export const OPTIONS_LAYOUT = {
  panel: { x: 24, y: 104, w: VIEW_W - 48, h: 216 },
  /** Sound, vibration, language: one row each in the panel. */
  settingH: 72,
  helpersY: 346,
  disclaimer: { x: 48, y: 364, w: VIEW_W - 96 },
  rowY: 446,
  rowH: 100,
  rowGap: 8,
  switchW: 96,
  switchH: 48,
  /** C27: preprod's "open all levels" switch, under the four helper rows (preprod build only). */
  openAll: { x: 24, y: 446 + 4 * (100 + 8), w: VIEW_W - 48, h: 60 },
  /** Top right, where ads are offered; the heading makes room. */
  ads: { x: 390, y: 18, w: 134, h: 60 },
} as const;

const L = OPTIONS_LAYOUT;

export class OptionsScene implements Scene {
  t = 0;
  readonly back = new Button(16, 18, 64, 60, '‹', 'ghost', 40);
  readonly mute = new Button(VIEW_W - 48 - 176, L.panel.y + 8, 176, 56, '', 'secondary', 22);
  readonly vibration = new Button(VIEW_W - 48 - 176, L.panel.y + L.settingH + 8, 176, 56, '', 'secondary', 22);
  readonly langs: ReadonlyArray<{ lang: Lang; b: Button }> = [
    { lang: 'en', b: new Button(VIEW_W - 48 - 176, L.panel.y + 2 * L.settingH + 8, 84, 56, 'EN', 'ghost', 22) },
    { lang: 'fr', b: new Button(VIEW_W - 48 - 84, L.panel.y + 2 * L.settingH + 8, 84, 56, 'FR', 'ghost', 22) },
  ];
  /** Preprod only (C27): opens every level for this session through `isLevelUnlocked`. Never in production. */
  readonly openAll = new Button(L.openAll.x, L.openAll.y, L.openAll.w, L.openAll.h, '', 'ghost', 18);
  /** The ad question again, to change the answer (hosts with ads only). */
  readonly ads = new Button(L.ads.x, L.ads.y, L.ads.w, L.ads.h, '', 'ghost', 20);
  /** One tap target per helper row (the whole row toggles, for one thumb). Hidden in the shop economy. */
  readonly rows: Button[];
  /** Each row's switch knob, 0 (off) to 1 (on), eased in `update` so it moves in game time. */
  readonly knobs: number[];
  private readonly look = new ViewSlot(() => new OptionsView(this));

  constructor(readonly shell: Shell, private readonly goBack: () => void) {
    const helpers = shell.economy === 'helpers';
    this.rows = HELPERS.map((_, i) => {
      const b = new Button(24, L.rowY + i * (L.rowH + L.rowGap), VIEW_W - 48, L.rowH, '', 'ghost');
      b.visible = helpers;
      return b;
    });
    this.knobs = HELPERS.map((h) => (this.helperOn(h.id) ? 1 : 0));
    this.openAll.visible = shell.preprod;
    this.ads.visible = shell.adsOffered;
    this.labelOpenAll();
  }

  /** The switch's label and look follow its state (and the language). */
  private labelOpenAll(): void {
    const on = this.shell.openAllLevels;
    const o = tr().options;
    this.openAll.label = fmt(o.preprodOpenAll, { state: on ? o.on : o.off });
    this.openAll.kind = on ? 'amber' : 'ghost';
  }

  /** Helpers show only in the helpers economy (docs/guides/economy-switch.md). */
  get helpersShown(): boolean {
    return this.shell.economy === 'helpers';
  }

  helperOn(id: HelperId): boolean {
    return this.shell.save.helpers.includes(id);
  }

  update(dt: number): void {
    this.t += dt;
    const p = this.shell.ctx.pointer;
    if (this.back.update(p, dt)) return this.goBack();
    if (this.ads.update(p, dt)) this.shell.openAdChoice();
    if (this.mute.update(p, dt)) this.shell.toggleMute();
    this.vibration.enabled = canVibrate();
    if (this.vibration.update(p, dt)) this.shell.toggleVibration();
    for (const { lang, b } of this.langs) if (b.update(p, dt) && lang !== getLang()) this.shell.setLanguage(lang);
    if (this.shell.preprod && this.openAll.update(p, dt)) this.shell.setOpenAllLevels(!this.shell.openAllLevels);
    this.labelOpenAll();
    for (let i = 0; i < this.rows.length; i++) {
      const id = HELPERS[i]!.id;
      if (this.rows[i]!.update(p, dt)) this.shell.setHelper(id, !this.helperOn(id));
      const target = this.helperOn(id) ? 1 : 0;
      const k = this.knobs[i]!;
      this.knobs[i] = this.shell.ctx.reducedMotion ? target : k + Math.sign(target - k) * Math.min(Math.abs(target - k), dt * 7);
    }
    const o = tr().options;
    this.ads.label = tr().ads.button;
    this.mute.label = this.shell.save.muted ? o.soundOff : o.soundOn;
    this.mute.kind = this.shell.save.muted ? 'ghost' : 'secondary';
    const buzz = this.shell.save.vibration;
    this.vibration.label = !this.vibration.enabled ? o.vibrationNone : buzz ? o.vibrationOn : o.vibrationOff;
    this.vibration.kind = buzz ? 'secondary' : 'ghost';
    for (const { lang, b } of this.langs) b.kind = lang === getLang() ? 'secondary' : 'ghost';
  }

  get view(): Container {
    return this.look.get().root;
  }

  render(): void {
    this.look.peek()?.sync();
  }

  dispose(): void {
    this.look.destroy();
  }
}

const TITLE = { face: 'display', size: 40, weight: 900, color: C.mint, outline: C.ink } as const;
const SUB = { size: 17, color: C.muted, italic: true } as const;
const ROW_LABEL = { face: 'display', size: 22, color: C.text, weight: 800, align: 'left' } as const;
const SECTION = { face: 'display', size: 20, color: C.mint, weight: 900, align: 'left' } as const;
const DISCLAIMER = { size: 17, color: '#e6e0ff', weight: 600, italic: true, align: 'left', lineHeight: 23 } as const;
const SHOP_NOTE = { size: 18, color: C.text, weight: 600, align: 'left', lineHeight: 24 } as const;

class OptionsView implements SceneView {
  readonly root = new Container();
  private readonly sky = new NightSky();
  private readonly back: ButtonView;
  private readonly mute: ButtonView;
  private readonly vibration: ButtonView;
  private readonly vibrationLabel = new Label(ROW_LABEL);
  private readonly speaker = new SpeakerIcon(C.text);
  private readonly langs: ButtonView[];
  private readonly title = new Label(TITLE);
  private readonly subtitle = new Label(SUB);
  private readonly soundLabel = new Label(ROW_LABEL);
  private readonly langLabel = new Label(ROW_LABEL);
  private readonly helpersLabel = new Label(SECTION);
  private readonly disclaimer = new Paragraph(DISCLAIMER);
  private readonly shopNote = new Paragraph(SHOP_NOTE);
  private readonly rows: HelperRow[];
  private readonly openAll: ButtonView;
  private readonly ads: ButtonView;
  private langFor = -1;

  constructor(private readonly s: OptionsScene) {
    const { assets } = s.shell;
    this.back = new ButtonView(s.back);
    this.mute = new ButtonView(s.mute);
    this.vibration = new ButtonView(s.vibration);
    this.langs = s.langs.map(({ b }) => new ButtonView(b));
    const p = L.panel;
    this.rows = HELPERS.map((h, i) => new HelperRow(assets, h, s.rows[i]!));
    this.openAll = new ButtonView(s.openAll);
    this.ads = new ButtonView(s.ads);
    this.root.addChild(
      this.sky, this.back, this.title, this.subtitle,
      highlightedPanel(new Graphics(), p.x, p.y, p.w, p.h, { fill: C.panel, r: 20, lineW: 3, shadow: 4 }),
      new Graphics().rect(p.x + 20, p.y + L.settingH - 1, p.w - 40, 2).rect(p.x + 20, p.y + 2 * L.settingH - 1, p.w - 40, 2).fill('rgba(169,162,214,0.25)'),
      this.soundLabel, this.speaker, this.mute, this.vibrationLabel, this.vibration, this.langLabel, ...this.langs,
      this.helpersLabel, this.disclaimer, this.shopNote,
      ...this.rows.map((r) => r.root),
    );
    if (s.shell.preprod) this.root.addChild(this.openAll);
    if (s.ads.visible) this.root.addChild(this.ads);
    const shown = s.helpersShown;
    this.disclaimer.visible = shown;
    this.shopNote.visible = !shown;
  }

  /** All copy, again whenever the language changes (the language buttons switch it live). */
  private writeText(): void {
    const o = tr().options;
    const p = L.panel;
    const left = this.s.back.x + this.s.back.w;
    const mid = this.s.ads.visible ? (left + L.ads.x) / 2 : VIEW_W / 2 + 20;
    const room = this.s.ads.visible ? L.ads.x - left - 24 : VIEW_W - 150;
    this.title.set(o.title, mid, 48, room);
    this.subtitle.set(o.subtitle, mid, 82, room);
    this.soundLabel.set(o.sound, p.x + 24, p.y + 36, 150);
    this.vibrationLabel.set(o.vibration, p.x + 24, p.y + L.settingH + 36, 200);
    this.langLabel.set(o.language, p.x + 24, p.y + 2 * L.settingH + 36, 150);
    this.helpersLabel.set(this.s.helpersShown ? o.helpers : '', L.disclaimer.x, L.helpersY, L.disclaimer.w);
    this.disclaimer.setBlock(o.disclaimer, L.disclaimer.x, L.disclaimer.y, L.disclaimer.w);
    this.shopNote.setBlock(o.shopNote, L.disclaimer.x, L.helpersY - 12, L.disclaimer.w);
    for (const row of this.rows) row.writeText();
  }

  sync(): void {
    const s = this.s;
    const rm = s.shell.ctx.reducedMotion;
    if (this.langFor !== langVersion()) {
      this.langFor = langVersion();
      this.writeText();
    }
    this.sky.sync(s.t, rm);
    this.back.sync();
    this.mute.sync();
    this.vibration.sync();
    this.speaker.set(s.mute.x - 40, s.mute.y + s.mute.h / 2, s.shell.save.muted);
    for (const b of this.langs) b.sync();
    this.openAll.sync();
    this.ads.sync();
    for (let i = 0; i < this.rows.length; i++) this.rows[i]!.sync(s.helperOn(HELPERS[i]!.id), s.knobs[i]!);
  }
}

const NAME = { face: 'display', size: 21, color: C.text, weight: 900, align: 'left' } as const;
export const HELPER_EFFECT = { size: 14, color: C.muted, weight: 600, align: 'left', lineHeight: 18 } as const;
const EFFECT = HELPER_EFFECT;
const TAG = { size: 14, weight: 900, color: '#ffffff' } as const;
const SWITCH_TEXT_ON = { size: 15, weight: 900, color: C.ink } as const;
const SWITCH_TEXT_OFF = { size: 15, weight: 900, color: C.muted } as const;
const ROOM_TAG = '#c8a4ff';

/** One helper: icon, name, what it does, where, and a sliding switch. */
class HelperRow {
  readonly root = new Container();
  private readonly frame = new Shape();
  private readonly track = new Shape();
  private readonly knob = new Graphics().circle(0, 0, OPTIONS_LAYOUT.switchH / 2 - 6).fill('#ffffff').stroke({ color: C.ink, width: 3 });
  private readonly state = new Label(SWITCH_TEXT_OFF);
  private readonly name = new Label(NAME);
  private readonly effect = new Paragraph(EFFECT);
  private readonly tag = new Label(TAG);
  private readonly tagBox = new Shape();
  private on = false;
  private readonly sx: number;
  private readonly sy: number;

  constructor(assets: Shell['assets'], private readonly def: HelperDef, private readonly button: Button) {
    const { x, y, w, h } = button;
    this.sx = x + w - 20 - L.switchW;
    this.sy = y + h - 16 - L.switchH;
    const icon = (def.icon ? artSprite(assets, def.icon, 60, 60) : null) ?? helperFallbackIcon(def.id);
    icon.position.set(x + 46, y + h / 2);
    if (!(icon instanceof Sprite)) icon.scale.set(0.8);
    this.root.addChild(this.frame, icon, this.name, this.effect, this.tagBox, this.tag, this.track, this.knob, this.state);
    this.root.visible = button.visible;
    this.paintFrame();
  }

  writeText(): void {
    const { x, y, w } = this.button;
    const o = tr().options;
    const t = o.list[this.def.id];
    const where = this.def.where === 'room' ? o.whereRoom : o.whereFlight;
    const tw = measure(where, TAG.size, TAG.weight) + 16;
    const color = this.def.where === 'room' ? ROOM_TAG : C.mint;
    this.tagBox.draw(keyOf(tw, this.def.where === 'room' ? 1 : 0), (g) => roundRect(g, x + w - 20 - tw, y + 12, tw, 20, 10).fill('rgba(18,13,43,0.6)').stroke({ color, width: 1.5 }));
    this.tag.set(where, x + w - 20 - tw / 2, y + 23);
    this.tag.tint = color;
    this.name.set(t.name, x + 88, y + 26, w - 88 - tw - 32);
    this.effect.setBlock(t.effect, x + 88, y + 46, this.sx - x - 88 - 12);
  }

  private paintFrame(): void {
    const { x, y, w, h } = this.button;
    const on = this.on;
    this.frame.draw(keyOf(on ? 1 : 0), (g) => highlightedPanel(g, x, y, w, h, { fill: on ? '#22404a' : C.panel, r: 18, stroke: on ? C.mint : C.ink, lineW: 3, shadow: 4 }));
    this.track.draw(keyOf(on ? 1 : 0), (g) => roundRect(g, this.sx, this.sy, L.switchW, L.switchH, L.switchH / 2).fill(on ? C.mint : C.night2).stroke({ color: C.ink, width: 3 }));
  }

  /** `knob`: 0 off … 1 on (OptionsScene eases it in game time). */
  sync(on: boolean, knob: number): void {
    if (on !== this.on) {
      this.on = on;
      this.paintFrame();
      this.state.restyle(on ? SWITCH_TEXT_ON : SWITCH_TEXT_OFF);
    }
    const o = tr().options;
    const r = L.switchH / 2;
    this.knob.position.set(this.sx + r + knob * (L.switchW - 2 * r), this.sy + r);
    this.state.set(on ? o.on : o.off, on ? this.sx + 30 : this.sx + L.switchW - 30, this.sy + r + 1);
    this.root.y = this.button.pressedDown ? 3 : 0;
  }
}

/** Lower Town Detection's icon: a porch light whose cone is cut short; the old upgrades reuse the shop's icons. */
function helperFallbackIcon(id: HelperId): Container {
  if (id !== 'low_detection') return upgradeFallbackIcon(id);
  const icon = new Container();
  const g = new Graphics();
  g.poly([-6, -18, 6, -18, 22, 22, -22, 22]).fill('rgba(124,255,203,0.28)');
  g.circle(0, -22, 8).fill(C.paper).stroke({ color: C.ink, width: 3 });
  for (let k = 0; k < 3; k++) g.moveTo(-16 + k * 4, 6 + k * 8).lineTo(16 - k * 4, 6 + k * 8);
  g.stroke({ color: C.mint, width: 3, cap: 'round' });
  icon.addChild(g);
  return icon;
}
