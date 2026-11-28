import { Container, Graphics, Sprite, Texture } from 'pixi.js';
import type { Scene } from '../contracts';
import { VIEW_H, VIEW_W } from '../contracts';
import { easeOutBack, easeOutCubic } from '../core/fx';
import { GLOW, Glow, ScreenTint, glowTexture } from '../core/gfx/glow';
import { ViewSlot, type SceneView } from '../core/gfx/scene';
import { Shape, ellipseArc, roundRect } from '../core/gfx/shapes';
import { Label, Paragraph, measure } from '../core/gfx/text';
import { paintedTexture } from '../core/gfx/textures';
import { readSeconds } from '../core/read-time';
import { hasProgress } from '../core/reset';
import type { Shell } from '../core/shell';
import { C } from './theme';
import { Button } from './widgets';
import { artSprite } from './views/art';
import { NightSky, Skyline } from './views/backdrop';
import { ButtonView } from './views/button';
import { SpeakerIcon, iconSprite } from './views/icons';
import { gearTexture } from './views/gear';
import { highlightedPanel } from './views/menu-decor';
import { fmt, getLang, langVersion, localArt, tr, type Lang } from '../i18n';
import type { SaveStatus } from '../levels/save';
import { trophyProgress } from './trophy-data';
import { STOCK_PAINT, paintOf, type HullPalette } from '../levels/cosmetics';

/** Moon, top-left; the logo box spans y 130..330 and its built-in saucer sits top-right. */
export const MOON = { x: 92, y: 84, r: 40 };
/** Where the beam meets the rooftops. */
const BEAM_FLOOR = VIEW_H - 150;
const SAUCER_Y = 446;

/** Slow cloud bands behind the logo: x, y, half-width, half-height, drift speed. */
const CLOUDS = [
  [60, 150, 190, 26, 7],
  [380, 96, 150, 20, -5],
  [300, 392, 230, 30, 4],
  [120, 540, 170, 22, -6],
] as const;

/** v4 reset: the "start over?" card, centred over the title. */
export const RESET_CARD = { x: 32, y: 284, w: VIEW_W - 64, h: 392 } as const;

/** v0.2 damaged save: the one-line notice between the trophies and reset buttons; a tap dismisses it. */
export const SAVE_NOTICE = { x: 20, y: 812, w: VIEW_W - 40, h: 46 } as const;

export class TitleScene implements Scene {
  t = 0;
  readonly start = new Button(110, 640, 320, 92, '', 'primary', 36);
  readonly trophies = new Button(135, 748, 270, 58, '', 'secondary', 21);
  readonly mute = new Button(VIEW_W - 92, VIEW_H - 92, 68, 68, '', 'ghost');
  /** v0.2 helpers & bay: Options (sound, language, helpers), top right. */
  readonly options = new Button(VIEW_W - 84, 18, 64, 60, '', 'ghost', 24);
  /** Language toggle, bottom right beside the speaker: the active language is lit. */
  readonly langs: ReadonlyArray<{ lang: Lang; b: Button }> = [
    { lang: 'en', b: new Button(VIEW_W - 92 - 14 - 68 - 8 - 68, VIEW_H - 92, 68, 68, 'EN', 'ghost', 22) },
    { lang: 'fr', b: new Button(VIEW_W - 92 - 14 - 68, VIEW_H - 92, 68, 68, 'FR', 'ghost', 22) },
  ];
  // v4 reset: bottom-left, above the build label; shown only while there is progress to lose
  readonly reset = new Button(24, VIEW_H - 94, 236, 56, '', 'ghost', 17);
  readonly erase = new Button(RESET_CARD.x + 32, RESET_CARD.y + RESET_CARD.h - 176, RESET_CARD.w - 64, 68, '', 'danger', 24);
  readonly keep = new Button(RESET_CARD.x + 32, RESET_CARD.y + RESET_CARD.h - 92, RESET_CARD.w - 64, 68, '', 'primary', 24);
  /** v0.2 damaged save: the notice's tap target (drawn by SaveNoticeView); shown while the loader's status is not 'ok'. */
  readonly notice = new Button(SAVE_NOTICE.x, SAVE_NOTICE.y, SAVE_NOTICE.w, SAVE_NOTICE.h, '', 'ghost', 17);
  /** What the loader found at boot; 'ok' once the notice is dismissed or the progress reset (it picks the card's text). */
  saveStatus: SaveStatus;
  /** The confirmation card is open; `confirmT` runs 0..1 as it pops in. */
  confirming = false;
  confirmT = 0;
  /** Seconds left on the "file shredded" note after an erase. */
  shreddedT = 0;
  /** v0.2 council round 5 (Sol P3): the erase did not persist; the note says the shredder jammed instead. */
  shredFailed = false;
  private scrimArmed = false;
  readonly taglineSeed = Math.random();
  private labelsFor = -1;
  private readonly look = new ViewSlot(() => new TitleView(this));

  constructor(readonly shell: Shell) {
    this.saveStatus = shell.saveStatus ?? 'ok';
    this.notice.visible = this.saveStatus !== 'ok';
    this.reset.visible = this.notice.visible || hasProgress(shell.save);
  }

  /** v0.2 damaged save: the file the title offers to reset was damaged on load. */
  get damaged(): boolean {
    return this.saveStatus !== 'ok';
  }

  get view(): Container {
    return this.look.get().root;
  }

  update(dt: number): void {
    this.t += dt;
    const p = this.shell.ctx.pointer;
    this.shreddedT = Math.max(0, this.shreddedT - dt);
    if (this.shredFailed && this.shreddedT === 0) {
      this.shredFailed = false;
      this.notice.visible = this.saveStatus !== 'ok';
    }
    if (this.confirming) return this.updateConfirm(dt);
    if (this.options.update(p, dt)) return this.shell.toOptions(() => this.shell.toTitle());
    if (this.mute.update(p, dt)) this.shell.toggleMute();
    for (const { lang, b } of this.langs) if (b.update(p, dt) && lang !== getLang()) this.shell.setLanguage(lang);
    this.relabel();
    if (this.start.update(p, dt)) this.shell.toWorkOrders();
    if (this.trophies.update(p, dt)) this.shell.toTrophies('title');
    if (this.reset.update(p, dt)) this.openConfirm();
    if (this.notice.update(p, dt)) this.dismissNotice();
  }

  // v0.2 damaged save: read and waved away; the reset button stays only while there is progress to lose
  dismissNotice(): void {
    this.shell.dismissSaveNotice();
    this.saveStatus = 'ok';
    this.notice.visible = false;
    this.labelsFor = -1; // the keep button follows the status
    this.reset.visible = hasProgress(this.shell.save);
  }

  // v4 reset: the confirmation takes every tap while it is open
  openConfirm(): void {
    this.confirming = true;
    this.confirmT = this.shell.ctx.reducedMotion ? 1 : 0;
    this.scrimArmed = false;
    this.erase.cancel();
    this.keep.cancel();
    this.notice.cancel();
  }

  closeConfirm(): void {
    this.confirming = false;
    this.scrimArmed = false;
    this.erase.cancel();
    this.keep.cancel();
  }

  private updateConfirm(dt: number): void {
    const p = this.shell.ctx.pointer;
    this.confirmT = Math.min(1, this.confirmT + dt * 4.5);
    if (this.erase.update(p, dt)) {
      // v0.2 council round 5 (Sol P3): "shredded" only once the fresh file is stored; a jammed write keeps the file,
      // its status and the reset button, and the notice comes back once the jammed note has been read
      const persisted = this.shell.resetProgress() !== false;
      this.closeConfirm();
      this.shredFailed = !persisted;
      this.saveStatus = persisted ? 'ok' : this.shell.saveStatus ?? this.saveStatus;
      this.notice.visible = false;
      this.reset.visible = !persisted || hasProgress(this.shell.save);
      this.labelsFor = -1; // the trophy count starts again from zero
      this.shreddedT = readSeconds(persisted ? tr().title.reset.done : tr().title.reset.shredFailed);
      return;
    }
    if (this.keep.update(p, dt)) return this.closeConfirm();
    const c = RESET_CARD;
    const inCard = p.x >= c.x && p.x <= c.x + c.w && p.y >= c.y && p.y <= c.y + c.h;
    if (p.pressed && !inCard) this.scrimArmed = true;
    if (p.released) {
      const out = this.scrimArmed && !inCard;
      this.scrimArmed = false;
      if (out) this.closeConfirm();
    }
  }

  /** Button labels and toggle state follow the language. */
  relabel(): void {
    if (this.labelsFor === langVersion()) return;
    this.labelsFor = langVersion();
    const s = tr();
    this.start.label = s.title.clockIn;
    const prog = trophyProgress(this.shell.save);
    this.trophies.label = fmt(s.trophies.buttonCount, { n: prog.found, max: prog.total });
    this.reset.label = s.title.reset.button;
    this.erase.label = s.title.reset.erase;
    this.keep.label = keepLabel(this.saveStatus);
    for (const { lang, b } of this.langs) {
      b.kind = lang === getLang() ? 'secondary' : 'ghost';
      b.label = lang === 'en' ? 'EN' : 'FR';
    }
  }

  render(): void {
    this.look.peek()?.sync();
  }

  dispose(): void {
    this.look.destroy();
  }
}

// ---------------------------------------------------------------- view

const BUREAU = { size: 16, color: C.muted, weight: 800 } as const;
const TAGLINE = { size: 21, color: C.text, weight: 700, outline: C.night } as const;
const BUILD = { size: 15, color: 'rgba(169,162,214,0.6)', weight: 500, align: 'left' } as const;
const LOGO = { size: 76, color: C.mint, weight: 900, outline: C.ink } as const;
const LOGO_SUB = { size: 32, color: C.amberHi, weight: 800, outline: C.ink } as const;
const ZZ_SMALL = { size: 15, color: C.mint, weight: 900, align: 'left' } as const;
const ZZ_BIG = { size: 20, color: C.mint, weight: 900, align: 'left' } as const;
// v4 reset
const SHREDDED = { size: 19, color: C.mint, weight: 800, outline: C.night } as const;
const CONFIRM_TITLE = { size: 26, color: C.text, weight: 900, outline: C.ink } as const;
const CONFIRM_BODY = { size: 17, color: '#e6e0ff', italic: true, weight: 500, lineHeight: 23 } as const;
// v0.2 damaged save
export const NOTICE_TEXT = { size: 17, color: C.amberHi, weight: 800, align: 'left' } as const;
/** Room the notice keeps on its right for the dismiss cross. */
export const NOTICE_CROSS_W = 40;

class TitleView implements SceneView {
  readonly root = new Container();
  private readonly sky = new NightSky();
  private readonly clouds: Glow[] = [];
  private readonly shootingStar = new Graphics().moveTo(0, 0).lineTo(46, -16).stroke({ color: '#ffffff', width: 2.5, cap: 'round' });
  private readonly skyline = new Skyline(VIEW_H);
  private readonly beam = new TitleBeam();
  private readonly sleeper = new Container();
  private readonly zz: Container;
  private readonly saucer: SideSaucer;
  private readonly logo = new Container();
  private logoFor = -1;
  private readonly bureau = new Label(BUREAU);
  private readonly rules = new Shape();
  /** Round 4 (Fable F4): the bureau line's half width, measured when its text changes, not every frame. */
  private bureauText = '';
  private bureauHalf = 0;
  private readonly tagline = new Label(TAGLINE);
  private readonly startGlow = new Glow(glowTexture(GLOW.mint), true);
  private readonly startPop = new Container();
  private readonly startBtn: ButtonView;
  private readonly trophiesBtn: ButtonView;
  private readonly vignette = ScreenTint.vignette();
  private readonly muteBtn: ButtonView;
  private readonly optionsBtn: ButtonView;
  private readonly gear: Sprite;
  private readonly speaker = new SpeakerIcon(C.text);
  private readonly langBtns: ButtonView[];
  private readonly build = new Label(BUILD);
  private readonly resetBtn: ButtonView;
  private readonly shredded = new Label(SHREDDED);
  private readonly notice: SaveNoticeView;
  private readonly confirm: ResetConfirmView;

  constructor(private readonly s: TitleScene) {
    const r = this.root;
    r.addChild(this.sky);
    // v0.2 helpers & bay: the side-view saucer wears the equipped paint
    this.saucer = new SideSaucer(paintOf(s.shell.ctx.saucerLook?.paint ?? STOCK_PAINT));

    // moon with a halo: top-left, clear of the logo's own saucer (top-right of the logo art)
    r.addChild(new Glow(glowTexture('246,237,201'), true).place(MOON.x, MOON.y, 150, 150, 0.3));
    r.addChild(
      new Graphics()
        .circle(MOON.x, MOON.y, MOON.r)
        .fill('#f6edc9')
        .circle(MOON.x - 13, MOON.y - 9, 8)
        .circle(MOON.x + 14, MOON.y + 13, 5)
        .circle(MOON.x - 6, MOON.y + 20, 3.5)
        .fill('#e4d9ae'),
    );

    // drifting cloud bands: two blobs each
    const cloud = glowTexture('92,84,170');
    for (let i = 0; i < CLOUDS.length * 2; i++) {
      const g = new Glow(cloud);
      this.clouds.push(g);
      r.addChild(g);
    }
    r.addChild(this.shootingStar, this.skyline, this.beam, this.sleeper, this.saucer);

    // tonight's specimen, fast asleep on the way up
    const body = new Sprite(sleeperTexture());
    body.anchor.set(SLEEPER_OX / SLEEPER_W, SLEEPER_OY / SLEEPER_H);
    this.sleeper.addChild(body);
    const zz = new Container();
    zz.addChild(new Label(ZZ_SMALL, 'z').set('z', 26, -38), new Label(ZZ_BIG, 'Z').set('Z', 36, -52));
    r.addChild(zz);
    this.zz = zz;

    r.addChild(this.logo, this.rules, this.bureau, this.tagline, this.startGlow, this.startPop);
    this.startBtn = new ButtonView(s.start);
    this.startPop.addChild(this.startBtn);
    const b = s.start;
    this.startPop.pivot.set(b.x + b.w / 2, b.y + b.h / 2);
    this.startPop.position.set(b.x + b.w / 2, b.y + b.h / 2);

    this.trophiesBtn = new ButtonView(s.trophies);
    this.muteBtn = new ButtonView(s.mute);
    this.optionsBtn = new ButtonView(s.options);
    this.gear = iconSprite(gearTexture(34), 34);
    this.gear.position.set(s.options.x + s.options.w / 2, s.options.y + s.options.h / 2);
    this.langBtns = s.langs.map(({ b: lb }) => new ButtonView(lb));
    this.resetBtn = new ButtonView(s.reset);
    this.notice = new SaveNoticeView(s);
    this.confirm = new ResetConfirmView(s);
    r.addChild(this.vignette, this.trophiesBtn, this.optionsBtn, this.gear, this.muteBtn, this.speaker, ...this.langBtns, this.build, this.resetBtn, this.shredded, this.notice.root, this.confirm.root);
    this.vignette.strength = 0.7;
  }

  /** The logo art is lettered per language (ui/logo_fr from scripts/art-fr.mjs). */
  private buildLogo(): void {
    if (this.logoFor === langVersion()) return;
    this.logoFor = langVersion();
    for (const c of this.logo.removeChildren()) c.destroy();
    const { assets } = this.s.shell.ctx;
    const str = tr().title;
    const local = artSprite(assets, localArt('ui/logo'), 480, 200);
    if (local) {
      this.logo.addChild(local);
      return;
    }
    const en = getLang() !== 'en' ? artSprite(assets, 'ui/logo', 480, 200) : null;
    if (en) {
      // no local logo yet: keep the English wordmark, repaint its ribbon
      const ribbon = new Sprite(ribbonTexture(str.logoSub));
      ribbon.position.set(-240, -100);
      this.logo.addChild(en, ribbon);
      return;
    }
    this.logo.addChild(new Label(LOGO).set(str.logo, 0, -22, 480), new Label(LOGO_SUB).set(str.logoSub, 0, 46, 440));
  }

  sync(): void {
    const s = this.s;
    const rm = s.shell.ctx.reducedMotion;
    const t = s.t;
    const str = tr().title;
    s.relabel();
    this.sky.sync(t, rm);

    for (let i = 0; i < CLOUDS.length; i++) {
      const [x, y, rx, ry, speed] = CLOUDS[i]!;
      const span = VIEW_W + rx * 2;
      const cx = ((((x + (rm ? 0 : t * speed)) % span) + span) % span) - rx;
      this.clouds[i * 2]!.place(cx, y, rx, ry, 0.34);
      this.clouds[i * 2 + 1]!.place(cx + rx * 0.45, y + ry * 0.5, rx * 0.7, ry * 0.8, 0.26);
    }

    // a shooting star now and then
    const c = t % 7.5;
    this.shootingStar.visible = !rm && c < 0.55;
    if (this.shootingStar.visible) {
      const k = c / 0.55;
      this.shootingStar.position.set(470 - k * 260, 40 + k * 90);
      this.shootingStar.alpha = Math.sin(Math.PI * k);
    }
    this.skyline.sync(t);

    // saucer drifting over the town with its beam down on a rooftop
    const sx = VIEW_W / 2 + (rm ? 0 : Math.sin(t * 0.6) * 120);
    const sy = SAUCER_Y + (rm ? 0 : Math.sin(t * 2.1) * 8);
    this.beam.sync(sx, sy, t, rm);
    const hang = sy + 86 + (rm ? 0 : Math.sin(t * 1.7) * 7);
    this.sleeper.position.set(sx, hang);
    this.sleeper.rotation = rm ? 0.15 : Math.sin(t * 0.9) * 0.28;
    this.zz.position.set(sx, hang);
    // side-view saucer to match the side-view skyline (the flight sprite is top-down)
    this.saucer.sync(sx, sy, t, rm);

    // logo drops in
    this.buildLogo();
    const drop = rm ? 1 : easeOutBack(t / 0.55, 1.2);
    this.logo.position.set(VIEW_W / 2, 230 + (rm ? 0 : Math.sin(t * 1.3) * 4) - (1 - drop) * 260);

    const fade = rm ? 1 : easeOutCubic((t - 0.35) / 0.4);
    this.bureau.set(str.bureau, VIEW_W / 2, 362, 380);
    this.bureau.alpha = fade;
    // rules either side of the bureau line, clear of its (language-dependent) width
    if (str.bureau !== this.bureauText) {
      this.bureauText = str.bureau;
      this.bureauHalf = Math.min(190, measure(str.bureau, 16, 800) / 2);
    }
    const half = this.bureauHalf;
    if (this.rules.stale(half)) this.rules.redraw((g) => g.rect(VIEW_W / 2 - half - 48, 361, 34, 2).rect(VIEW_W / 2 + half + 14, 361, 34, 2).fill(C.muted));
    this.rules.alpha = fade * 0.5;
    const tags = str.taglines;
    this.tagline.set(tags[Math.floor(s.taglineSeed * tags.length)]!, VIEW_W / 2, 600, VIEW_W - 40);
    this.tagline.alpha = fade;

    // the one button, breathing a little so the thumb knows where to go
    const pop = rm ? 1 : easeOutBack((t - 0.45) / 0.4);
    const on = pop > 0.02;
    this.startPop.visible = on;
    this.startGlow.visible = on;
    if (on) {
      const b = s.start;
      const breathe = rm ? 0 : Math.sin(t * 2.6);
      this.startGlow.place(b.x + b.w / 2, b.y + b.h / 2 + 4, 230 + breathe * 12, 96 + breathe * 6, 0.3 + breathe * 0.06);
      this.startPop.scale.set(pop * (1 + breathe * 0.012));
      this.startBtn.sync();
    }
    this.trophiesBtn.alpha = fade;
    this.trophiesBtn.sync();
    this.muteBtn.sync();
    this.optionsBtn.sync();
    this.gear.y = s.options.y + s.options.h / 2 + (s.options.pressedDown ? 4 : 0);
    this.speaker.set(s.mute.x + 30, s.mute.y + 34, s.shell.save.muted);
    for (const v of this.langBtns) v.sync();
    // v4 reset: the build label drops under the reset button while it shows
    this.resetBtn.alpha = fade;
    this.resetBtn.sync();
    this.build.set(str.build, 24, s.reset.visible ? VIEW_H - 18 : VIEW_H - 30, s.langs[0]!.b.x - 36);
    const note = s.shreddedT > 0;
    this.shredded.visible = note;
    if (note) {
      this.shredded.set(s.shredFailed ? str.reset.shredFailed : str.reset.done, VIEW_W / 2, 836, VIEW_W - 40);
      this.shredded.alpha = rm ? 1 : Math.min(1, s.shreddedT / 0.5);
    }
    this.notice.sync(fade);
    this.confirm.sync(rm);
  }
}

// ---------------------------------------------------------------- v0.2 damaged save notice

/** "Your file got chewed…": an amber-rimmed strip with a dismiss cross; the whole strip is the tap target. */
class SaveNoticeView {
  readonly root = new Container();
  private readonly label = new Label(NOTICE_TEXT);
  private readonly press = new Graphics();
  private textFor = -1;

  constructor(private readonly s: TitleScene) {
    const n = SAVE_NOTICE;
    const strip = new Graphics();
    roundRect(strip, n.x, n.y, n.w, n.h, n.h / 2).fill('rgba(18,13,43,0.88)').stroke({ color: C.amber, width: 2 });
    roundRect(this.press, n.x, n.y, n.w, n.h, n.h / 2).fill('rgba(255,210,122,0.14)');
    const cx = n.x + n.w - NOTICE_CROSS_W / 2 - 6;
    const cy = n.y + n.h / 2;
    const cross = new Graphics()
      .moveTo(cx - 7, cy - 7).lineTo(cx + 7, cy + 7)
      .moveTo(cx + 7, cy - 7).lineTo(cx - 7, cy + 7)
      .stroke({ color: C.amberHi, width: 3, cap: 'round' });
    this.root.addChild(strip, this.press, this.label, cross);
    this.root.visible = false;
  }

  sync(fade: number): void {
    const s = this.s;
    this.root.visible = s.notice.visible;
    if (!s.notice.visible) return;
    const key = langVersion() * 2 + (s.saveStatus === 'unreadable' ? 1 : 0);
    if (this.textFor !== key) {
      this.textFor = key;
      const n = SAVE_NOTICE;
      this.label.set(noticeText(s.saveStatus), n.x + 22, n.y + n.h / 2, n.w - 22 - NOTICE_CROSS_W - 8);
    }
    this.press.visible = s.notice.pressedDown;
    this.root.alpha = fade;
  }
}

const SAVE_STATUSES: readonly SaveStatus[] = ['ok', 'repaired', 'recovered', 'unreadable'];

/** v0.2 council round 4 (Neon 3): the confirmation card's body for what the loader found. */
export function cardBody(status: SaveStatus): string {
  const str = tr().title.reset;
  return status === 'ok' ? str.body : status === 'unreadable' ? str.damagedLostBody : str.damagedBody;
}

/** The card's keep button: an unreadable file has no progress to keep, only the fresh file. */
export function keepLabel(status: SaveStatus): string {
  const str = tr().title.reset;
  return status === 'unreadable' ? str.keepFresh : str.keep;
}

/** The notice line for what the loader found: whatever survived was kept, or nothing could be read. */
export function noticeText(status: SaveStatus): string {
  const str = tr().title.reset;
  return status === 'unreadable' ? str.damagedLost : str.damagedKept;
}

// ---------------------------------------------------------------- v4 reset confirmation

/** "Start over from scratch?": a scrim and a card with the danger and the safe button. */
class ResetConfirmView {
  readonly root = new Container();
  private readonly card = new Container();
  private readonly title = new Label(CONFIRM_TITLE);
  private readonly body = new Paragraph(CONFIRM_BODY);
  private readonly eraseBtn: ButtonView;
  private readonly keepBtn: ButtonView;
  private textFor = -1;

  constructor(private readonly s: TitleScene) {
    const c = RESET_CARD;
    this.root.visible = false;
    const scrim = new Graphics().rect(0, 0, VIEW_W, VIEW_H).fill('rgba(8,5,24,0.8)');
    const frame = new Graphics();
    highlightedPanel(frame, 0, 0, c.w, c.h, { fill: C.panel, r: 24, stroke: C.muted, lineW: 4, shadow: 10 }, 0.16);
    // the buttons keep their screen coordinates (the Button logic hit-tests them there)
    this.eraseBtn = new ButtonView(s.erase);
    this.keepBtn = new ButtonView(s.keep);
    this.eraseBtn.position.set(-c.x, -c.y);
    this.keepBtn.position.set(-c.x, -c.y);
    this.card.addChild(frame, this.title, this.body, this.eraseBtn, this.keepBtn);
    // pivot at the centre so the pop scales evenly
    this.card.pivot.set(c.w / 2, c.h / 2);
    this.card.position.set(c.x + c.w / 2, c.y + c.h / 2);
    this.root.addChild(scrim, this.card);
  }

  sync(rm: boolean): void {
    const s = this.s;
    this.root.visible = s.confirming;
    if (!s.confirming) return;
    const textFor = langVersion() * 4 + SAVE_STATUSES.indexOf(s.saveStatus);
    if (this.textFor !== textFor) {
      this.textFor = textFor;
      const str = tr().title.reset;
      const w = RESET_CARD.w;
      this.title.set(str.title, w / 2, 58, w - 48);
      // v0.2 damaged save: the card says what happened to the file
      this.body.setBlock(cardBody(s.saveStatus), 32, 98, w - 64);
    }
    const k = rm ? 1 : easeOutBack(s.confirmT, 1.3);
    this.card.scale.set(0.86 + 0.14 * k);
    this.card.alpha = rm ? 1 : easeOutCubic(Math.min(1, s.confirmT * 2.2));
    this.eraseBtn.sync();
    this.keepBtn.sync();
  }
}

// ---------------------------------------------------------------- beam

/** One beam pass: a trapezoid filled with the beam's top-to-floor gradient, top width ±26k. */
function beamTexture(k: number): Texture {
  const w = Math.ceil(96 * k * 2 + 4);
  const h = BEAM_FLOOR - (SAUCER_Y + 14);
  return paintedTexture(`title|beam|${k}`, w, h, (g) => {
    const grad = g.createLinearGradient(0, -14, 0, h);
    grad.addColorStop(0, 'rgba(124,255,203,0.5)');
    grad.addColorStop(0.55, 'rgba(124,255,203,0.2)');
    grad.addColorStop(0.9, 'rgba(124,255,203,0.07)');
    grad.addColorStop(1, 'rgba(124,255,203,0)');
    g.fillStyle = grad;
    const c = w / 2;
    g.beginPath();
    g.moveTo(c - 26 * k, 0);
    g.lineTo(c + 26 * k, 0);
    g.lineTo(c + 96 * k, h);
    g.lineTo(c - 96 * k, h);
    g.closePath();
    g.fill();
  }, 1);
}

/** Additive beam with a bright core, a pool on the rooftops and motes on the way up. */
class TitleBeam extends Container {
  private readonly passes: Sprite[] = [];
  private readonly pool = new Glow(glowTexture(GLOW.mint), true);
  private readonly mouth = new Glow(glowTexture(GLOW.mint), true);
  private readonly motes: Sprite[] = [];

  constructor() {
    super();
    for (const k of [1, 0.45]) {
      const p = new Sprite(beamTexture(k));
      p.anchor.set(0.5, 1);
      p.blendMode = 'add';
      this.passes.push(p);
      this.addChild(p);
    }
    this.addChild(this.pool, this.mouth);
    for (let i = 0; i < 12; i++) {
      const m = new Sprite(Texture.WHITE);
      m.width = m.height = 2.5;
      m.tint = 0xeafff4;
      m.blendMode = 'add';
      this.motes.push(m);
      this.addChild(m);
    }
  }

  sync(sx: number, sy: number, t: number, rm: boolean): void {
    const flicker = rm ? 1 : 0.9 + 0.1 * Math.sin(t * 5);
    const len = BEAM_FLOOR - (sy + 14);
    for (let i = 0; i < 2; i++) {
      const p = this.passes[i]!;
      p.position.set(sx, BEAM_FLOOR);
      p.height = len;
      p.alpha = flicker * (i === 0 ? 0.85 : 0.6);
    }
    this.pool.place(sx, BEAM_FLOOR, 130, 26, 0.5 * flicker);
    this.mouth.place(sx, sy + 16, 50, 20, 0.8);
    for (let i = 0; i < 12; i++) {
      const k = (((i * 0.618 + (rm ? 0 : t * (0.16 + (i % 3) * 0.03))) % 1) + 1) % 1;
      const spread = 24 + (1 - k) * 66;
      const off = ((i * 0.381) % 1) - 0.5;
      const m = this.motes[i]!;
      m.position.set(sx + off * spread * 2, BEAM_FLOOR - k * (BEAM_FLOOR - sy - 20));
      m.alpha = 0.25 + k * 0.5;
    }
  }
}

// ---------------------------------------------------------------- side saucer

const RIM = 7;

/** Side-on flying saucer: hull, rim lights, glass dome with Zib inside (who blinks). */
class SideSaucer extends Container {
  private readonly eyesOpen: Graphics;
  private readonly eyesShut: Graphics;
  private readonly lights: Graphics[] = [];
  private readonly glows: Glow[] = [];

  /** `paint`: a Saucer Bay hull palette (v0.2 helpers & bay), or null for the stock blue-grey hull. */
  constructor(paint: HullPalette | null = null) {
    super();
    // dome glass behind Zib
    const dome = new Graphics();
    ellipseArc(dome, 0, -14, 36, 34, Math.PI, 0).closePath().fill('rgba(124,255,203,0.55)');
    const zib = new Graphics().ellipse(0, -30, 14, 13).fill('#7fd27a');
    this.eyesOpen = new Graphics().ellipse(-5, -32, 3.5, 4.5).ellipse(5, -32, 3.5, 4.5).fill(C.ink);
    this.eyesShut = new Graphics().ellipse(-5, -32, 3.5, 0.8).ellipse(5, -32, 3.5, 0.8).fill(C.ink);
    const glass = new Graphics();
    ellipseArc(glass, 0, -14, 27, 26, Math.PI * 1.12, Math.PI * 1.36).stroke({ color: 'rgba(255,255,255,0.6)', width: 3, cap: 'round' });
    ellipseArc(glass, 0, -14, 36, 34, Math.PI, 0).stroke({ color: C.ink, width: 4, join: 'round' });
    const hull = new Graphics()
      .ellipse(0, 0, 86, 24)
      .fill(paint?.mid ?? '#9fb3d6');
    ellipseArc(hull, 0, 8, 70, 13, 0, Math.PI).closePath().fill(paint?.dark ?? '#7b8db3');
    if (paint && paint.pattern === 'stripes') hull.rect(-14, -23, 9, 46).rect(8, -23, 9, 46).fill({ color: paint.patternColor, alpha: 0.85 });
    hull.ellipse(-8, -11, 56, 6).fill('rgba(255,255,255,0.3)').ellipse(0, 0, 86, 24).stroke({ color: C.ink, width: 4 });
    this.addChild(dome, zib, this.eyesOpen, this.eyesShut, glass, hull);
    for (let i = 0; i < RIM; i++) {
      const lx = -60 + i * 20;
      const ly = 4 - Math.abs(i - 3) * 1.5;
      const dot = new Graphics().circle(lx, ly, 5).fill('#ffffff');
      const glow = new Glow(glowTexture(GLOW.amber), true).place(lx, ly, 14, 14, 0.6);
      this.lights.push(dot);
      this.glows.push(glow);
    }
    // all dots, then all glows: interleaved, each additive glow split the batch twice (14 draw calls)
    this.addChild(...this.lights, ...this.glows);
  }

  sync(x: number, y: number, t: number, rm: boolean): void {
    this.position.set(x, y);
    const shut = !rm && t % 3.3 < 0.12;
    this.eyesOpen.alpha = shut ? 0 : 1;
    this.eyesShut.alpha = shut ? 1 : 0;
    // rim lights chase round
    for (let i = 0; i < RIM; i++) {
      const on = rm ? i % 2 === 0 : Math.floor(t * 6 + i) % 3 === 0;
      this.lights[i]!.tint = on ? 0xffd27a : 0x4a4470;
      // chase with alpha: a visible flip rebuilds the render group
      this.glows[i]!.alpha = on ? 0.6 : 0;
    }
  }
}

// ---------------------------------------------------------------- painted pieces

const SLEEPER_W = 70;
const SLEEPER_H = 112;
/** The sleeper's hang point inside its texture. */
const SLEEPER_OX = 30;
const SLEEPER_OY = 58;

/** Small sleeper in a nightcap, limp in the beam: a dark teal silhouette with a mint rim. */
function sleeperTexture(): Texture {
  return paintedTexture('title|sleeper', SLEEPER_W, SLEEPER_H, (g) => {
    g.translate(SLEEPER_OX, SLEEPER_OY);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (let pass = 0; pass < 2; pass++) {
      g.strokeStyle = pass === 0 ? 'rgba(124,255,203,0.9)' : '#173a40';
      g.fillStyle = g.strokeStyle;
      const grow = pass === 0 ? 4 : 0;
      // arms and legs hanging down
      g.lineWidth = 8 + grow;
      g.beginPath();
      g.moveTo(-12, -2);
      g.lineTo(-22, 16);
      g.moveTo(12, -2);
      g.lineTo(20, 17);
      g.moveTo(-6, 16);
      g.lineTo(-11, 38);
      g.moveTo(6, 16);
      g.lineTo(9, 39);
      g.stroke();
      // body and head
      g.lineWidth = 22 + grow;
      g.beginPath();
      g.moveTo(0, -4);
      g.lineTo(0, 14);
      g.stroke();
      g.beginPath();
      g.arc(0, -24, 12 + grow / 2, 0, Math.PI * 2);
      g.fill();
      // nightcap, flopped to one side
      g.lineWidth = 7 + grow;
      g.beginPath();
      g.moveTo(-9, -32);
      g.quadraticCurveTo(4, -48, 20, -34);
      g.stroke();
      g.beginPath();
      g.arc(22, -31, 4 + grow / 2, 0, Math.PI * 2);
      g.fill();
    }
  });
}

/**
 * The logo's department ribbon, repainted with `label`: same shape and transforms as
 * public/art/ui/logo.svg (a 480×200 texture laid over the logo's box).
 */
function ribbonTexture(label: string): Texture {
  return paintedTexture(`title|ribbon|${label}`, 480, 200, (g) => {
    g.translate(2, -10);
    g.scale(1.012, 1.085);
    g.translate(240, 153);
    g.rotate((-4 * Math.PI) / 180);
    g.translate(-240, -153);
    g.lineJoin = 'round';
    g.lineWidth = 3.5;
    g.strokeStyle = C.ink;
    g.beginPath();
    g.moveTo(94, 134);
    g.lineTo(384, 134);
    g.lineTo(367, 170);
    g.lineTo(77, 170);
    g.closePath();
    g.fillStyle = '#ffbd68';
    g.fill();
    g.stroke();
    g.fillStyle = '#b56b49';
    g.beginPath();
    g.arc(101, 152, 3, 0, Math.PI * 2);
    g.moveTo(364, 152);
    g.arc(361, 152, 3, 0, Math.PI * 2);
    g.fill();
    g.font = '700 25px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillStyle = C.ink;
    g.fillText(label, 229, 160, 244);
  });
}
