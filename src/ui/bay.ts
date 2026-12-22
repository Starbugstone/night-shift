// v0.2 helpers & bay: the Saucer Bay, where Glorbs buy looks for the saucer and nothing else
// (docs/GDD-15-helpers-and-saucer-bay.md). Tap a card to try it on in the preview, then buy, wear or take it off.
import { Container, Graphics, Sprite } from 'pixi.js';
import type { SaucerLook, Scene } from '../contracts';
import { VIEW_W } from '../contracts';
import type { Shell } from '../core/shell';
import { P_RING, P_STAR, P_TWINKLE, PC, Particles } from '../core/fx';
import { ParticleView } from '../core/gfx/particles';
import { ViewSlot, type SceneView } from '../core/gfx/scene';
import { Shape, keyOf, roundRect } from '../core/gfx/shapes';
import { Label } from '../core/gfx/text';
import { GLOW, Glow, glowTexture } from '../core/gfx/glow';
import { COSMETICS, COSMETIC_SLOTS, STOCK_LOOK, lookOf, type CosmeticDef, type CosmeticSlot } from '../levels/cosmetics';
import { buyCosmetic, canBuyCosmetic, equipCosmetic, ownsCosmetic, unequipSlot } from '../levels/economy';
import { SAUCER, type Saucer } from '../flight/sim';
import { SaucerView } from '../flight/views/craft';
import { hullTexture, ornamentTexture, trailSwatch } from '../flight/views/saucer-paint';
import { fmt, langVersion, tr } from '../i18n';
import { C } from './theme';
import { Button } from './widgets';
import { NightSky } from './views/backdrop';
import { ButtonView } from './views/button';
import { glorbTexture, iconSprite } from './views/icons';
import { highlightedPanel } from './views/menu-decor';

/** Layout, shared with tests/ui-bay.test.ts. */
export const BAY_LAYOUT = {
  stage: { x: 24, y: 104, w: VIEW_W - 48, h: 300 },
  saucer: { x: VIEW_W / 2, y: 226, scale: 1.45 },
  tabsY: 420,
  tabH: 56,
  gridY: 492,
  cardW: (VIEW_W - 48 - 12) / 2,
  cardH: 80,
  gap: 10,
  /** Two columns, at most this many rows (the paint shelf is the longest). */
  rows: 4,
  action: { x: 70, y: 866, w: VIEW_W - 140, h: 64 },
} as const;

const B = BAY_LAYOUT;
const CARDS = B.rows * 2;

/** A shelf entry: a catalogue item, or (ornaments) the bare hull. */
export interface Shelf {
  slot: CosmeticSlot;
  /** null: no ornament. */
  item: CosmeticDef | null;
}

export function shelfOf(slot: CosmeticSlot): Shelf[] {
  const items = COSMETICS.filter((c) => c.slot === slot).map((item): Shelf => ({ slot, item }));
  return slot === 'ornament' ? [{ slot, item: null }, ...items] : items;
}

const SHELVES: Readonly<Record<CosmeticSlot, Shelf[]>> = { paint: shelfOf('paint'), ornament: shelfOf('ornament'), trail: shelfOf('trail') };

export type BayAction = 'buy' | 'need' | 'wear' | 'takeOff' | 'worn';

/** A card shows WORN when its look is on the saucer; "Bare Hull" offers takeOff while an ornament is worn, so only an item can be the one worn. */
export function cardWorn(e: Shelf, act: BayAction): boolean {
  return act === 'worn' || (act === 'takeOff' && !!e.item);
}

export class BayScene implements Scene {
  t = 0;
  readonly back = new Button(16, 18, 64, 60, '‹', 'ghost', 40);
  readonly tabs: Button[];
  readonly cards: Button[] = [];
  readonly action = new Button(B.action.x, B.action.y, B.action.w, B.action.h, '', 'primary', 26);
  tab: CosmeticSlot = 'paint';
  /** Index into the current shelf of the card being tried on. */
  selected = 0;
  /** The look the preview shows: what is worn, with the selected card in its slot. Mutated, never replaced. */
  readonly tryOn: SaucerLook = { ...STOCK_LOOK };
  readonly fx = new Particles(64);
  /** The purse counts down to the new balance instead of jumping. */
  shown: number;
  boughtT = 0;
  private labelFor: { act: BayAction | ''; entry: Shelf | null; lang: number; tab: CosmeticSlot | '' } = { act: '', entry: null, lang: -1, tab: '' };

  private readonly look = new ViewSlot(() => new BayView(this));

  constructor(readonly shell: Shell, private readonly from: 'workorders' | 'shop' = 'workorders') {
    this.shown = shell.save.glorbs;
    const tw = (VIEW_W - 48 - 16) / 3;
    this.tabs = COSMETIC_SLOTS.map((_, i) => new Button(24 + i * (tw + 8), B.tabsY, tw, B.tabH, '', 'ghost', 21));
    for (let i = 0; i < CARDS; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      this.cards.push(new Button(24 + col * (B.cardW + 12), B.gridY + row * (B.cardH + B.gap), B.cardW, B.cardH, '', 'ghost'));
    }
    this.openTab('paint');
  }

  get shelf(): Shelf[] {
    return SHELVES[this.tab];
  }

  get current(): Shelf {
    return this.shelf[this.selected]!;
  }

  /** Open a shelf on the card the saucer wears in that slot. */
  openTab(slot: CosmeticSlot): void {
    this.tab = slot;
    const worn = lookOf(this.shell.save.cosmetics);
    const id = slot === 'paint' ? worn.paint : slot === 'trail' ? worn.trail : worn.ornament;
    this.selected = Math.max(0, this.shelf.findIndex((e) => (e.item?.id ?? null) === id));
    for (let i = 0; i < CARDS; i++) this.cards[i]!.visible = i < this.shelf.length;
    this.refreshTryOn();
  }

  private refreshTryOn(): void {
    const worn = lookOf(this.shell.save.cosmetics);
    this.tryOn.paint = worn.paint;
    this.tryOn.ornament = worn.ornament;
    this.tryOn.trail = worn.trail;
    const e = this.current;
    if (e.slot === 'paint') this.tryOn.paint = e.item!.id;
    else if (e.slot === 'trail') this.tryOn.trail = e.item!.id;
    else this.tryOn.ornament = e.item?.id ?? null;
  }

  /** What the big button does for a shelf entry. */
  actionFor(e: Shelf): BayAction {
    const save = this.shell.save;
    const worn = save.cosmetics.equipped[e.slot];
    if (!e.item) return worn === undefined ? 'worn' : 'takeOff';
    const id = e.item.id;
    if (!ownsCosmetic(save, id)) return canBuyCosmetic(save, id) ? 'buy' : 'need';
    const wearing = worn === id || (worn === undefined && e.item.price === 0);
    if (!wearing) return 'wear';
    return e.item.price === 0 ? 'worn' : 'takeOff';
  }

  update(dt: number): void {
    this.t += dt;
    this.boughtT = Math.max(0, this.boughtT - dt);
    this.fx.update(dt);
    const target = this.shell.save.glorbs;
    if (this.shown !== target) {
      const step = Math.max(1, Math.ceil(Math.abs(target - this.shown) * dt * 6));
      this.shown += Math.sign(target - this.shown) * Math.min(step, Math.abs(target - this.shown));
    }
    const p = this.shell.ctx.pointer;
    if (this.back.update(p, dt)) return this.from === 'shop' ? this.shell.toUpgrades() : this.shell.toWorkOrders();
    for (let i = 0; i < this.tabs.length; i++) {
      if (this.tabs[i]!.update(p, dt) && COSMETIC_SLOTS[i] !== this.tab) this.openTab(COSMETIC_SLOTS[i]!);
    }
    for (let i = 0; i < this.shelf.length; i++) {
      if (this.cards[i]!.update(p, dt) && i !== this.selected) {
        this.selected = i;
        this.refreshTryOn();
      }
    }
    const e = this.current;
    const act = this.actionFor(e);
    this.relabel(act, e);
    if (this.action.update(p, dt)) this.run(act, e);
  }

  /** Button labels and kinds, rewritten only when the action, the card or the language changes. */
  private relabel(act: BayAction, e: Shelf): void {
    const f = this.labelFor;
    if (f.act === act && f.entry === e && f.lang === langVersion() && f.tab === this.tab) return;
    f.act = act;
    f.entry = e;
    f.lang = langVersion();
    f.tab = this.tab;
    const b = tr().bay;
    const price = e.item?.price ?? 0;
    this.action.enabled = act !== 'need' && act !== 'worn';
    this.action.kind = act === 'buy' ? 'primary' : act === 'wear' ? 'secondary' : 'ghost';
    this.action.label = act === 'buy' ? fmt(b.buy, { price }) : act === 'need' ? fmt(b.need, { price })
      : act === 'wear' ? b.wear : act === 'takeOff' ? b.takeOff : b.worn;
    for (let i = 0; i < this.tabs.length; i++) {
      this.tabs[i]!.kind = COSMETIC_SLOTS[i] === this.tab ? 'secondary' : 'ghost';
      this.tabs[i]!.label = b.tabs[COSMETIC_SLOTS[i]!];
    }
  }

  private run(act: BayAction, e: Shelf): void {
    const save = this.shell.save;
    if (act === 'buy' && e.item) {
      const next = buyCosmetic(save, e.item.id);
      if (!next) return;
      this.shell.setSave(next);
      this.shell.audio.sfx('success');
      this.boughtT = 1.2;
      const cx = B.saucer.x;
      const cy = B.saucer.y;
      this.fx.spawn(P_RING, cx, cy, 0, 0, 0.5, 170, PC.mint);
      if (!this.shell.ctx.reducedMotion) {
        this.fx.burst(P_STAR, cx, cy, 8, 160, 340, 0.7, 12, PC.white, 420, 1.2, -Math.PI / 2, Math.PI * 1.4);
        this.fx.burst(P_TWINKLE, cx, cy, 8, 60, 220, 0.7, 10, PC.mint, 0, 2);
      }
    } else if (act === 'wear' && e.item) {
      const next = equipCosmetic(save, e.item.id);
      if (next) this.shell.setSetting(next);
    } else if (act === 'takeOff') {
      this.shell.setSetting(unequipSlot(save, e.slot));
    }
    this.refreshTryOn();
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

const BALANCE = { face: 'display', size: 26, color: C.mint, align: 'left', weight: 900 } as const;
const COUNTING = { ...BALANCE, color: C.text } as const;
const ITEM_NAME = { size: 21, color: C.text, weight: 900 } as const;
const ITEM_DESC = { size: 15, color: C.muted, weight: 500, italic: true } as const;
const HINT = { size: 14, color: 'rgba(169,162,214,0.8)', weight: 600, italic: true } as const;

class BayView implements SceneView {
  readonly root = new Container();
  private readonly sky = new NightSky();
  private readonly back: ButtonView;
  private readonly tabs: ButtonView[];
  private readonly action: ButtonView;
  private readonly cards: BayCard[];
  private readonly title = new Label({ face: 'display', size: 40, weight: 900, color: C.mint, outline: C.ink });
  private readonly subtitle = new Label({ size: 17, color: C.muted, italic: true });
  private readonly stageRoot = new Container();
  private readonly saucer: SaucerView;
  private readonly fake: Saucer = { x: 0, y: 0, vx: 0, vy: 0, stun: 0 };
  private readonly balance = new Label(BALANCE);
  private readonly name = new Label(ITEM_NAME);
  private readonly desc = new Label(ITEM_DESC);
  private readonly hint = new Label(HINT);
  private readonly particles: ParticleView;
  private shownFor = -1;
  private langFor = -1;
  private nameFor: CosmeticDef | null | undefined = undefined;
  private tabFor = '';
  private paintShown = '';
  private ornamentShown: string | null | undefined = undefined;
  private trailShown = '';

  constructor(private readonly s: BayScene) {
    const { assets } = s.shell;
    this.back = new ButtonView(s.back);
    this.tabs = s.tabs.map((b) => new ButtonView(b));
    this.action = new ButtonView(s.action);
    const st = B.stage;
    this.saucer = new SaucerView(assets, s.tryOn);
    this.stageRoot.position.set(B.saucer.x, B.saucer.y);
    this.stageRoot.scale.set(B.saucer.scale);
    this.stageRoot.addChild(this.saucer.shadow, this.saucer.groundGlow, this.saucer.root);
    const coin = iconSprite(glorbTexture(assets, 32), 32);
    coin.position.set(st.x + 34, st.y + 32);
    this.cards = s.cards.map((b) => new BayCard(assets, b));
    this.particles = new ParticleView(s.fx);
    this.root.addChild(
      this.sky, this.back, this.title, this.subtitle,
      highlightedPanel(new Graphics(), st.x, st.y, st.w, st.h, { fill: C.night2, r: 22, lineW: 3, shadow: 4 }),
      new Glow(glowTexture(GLOW.mint), true).place(B.saucer.x, B.saucer.y + 30, 260, 120, 0.16),
      this.stageRoot,
      roundRect(new Graphics(), st.x + 12, st.y + 12, 150, 40, 20).fill('rgba(18,13,43,0.7)'),
      coin, this.balance, this.name, this.desc, this.hint,
      ...this.tabs, ...this.cards.map((c) => c.root), this.action, this.particles,
    );
  }

  sync(): void {
    const s = this.s;
    const rm = s.shell.ctx.reducedMotion;
    const save = s.shell.save;
    const st = B.stage;
    this.sky.sync(s.t, rm);
    this.back.sync();
    for (const b of this.tabs) b.sync();
    this.action.sync();
    if (this.langFor !== langVersion()) {
      this.langFor = langVersion();
      this.title.set(tr().bay.title, VIEW_W / 2 + 20, 48, VIEW_W - 150);
      this.subtitle.set(tr().bay.subtitle, VIEW_W / 2 + 20, 82, VIEW_W - 150);
      this.hint.set(tr().bay.trailHint, VIEW_W / 2, st.y + st.h - 18, st.w - 40);
      this.nameFor = undefined;
      this.tabFor = '';
    }
    this.balance.restyle(s.shown === save.glorbs ? BALANCE : COUNTING);
    if (this.shownFor !== s.shown) {
      this.shownFor = s.shown;
      this.balance.set(String(s.shown), st.x + 56, st.y + 33, 100);
    }
    // the preview wears the card being tried on (textures swap only on a change)
    const look = s.tryOn;
    if (this.paintShown !== look.paint || this.ornamentShown !== look.ornament || this.trailShown !== look.trail) {
      this.paintShown = look.paint;
      this.ornamentShown = look.ornament;
      this.trailShown = look.trail;
      this.saucer.wear(look);
    }
    // on the trail shelf the saucer flies a slow circle on the spot, so its trail shows (never with reduced motion)
    const fly = s.tab === 'trail' && !rm;
    const a = s.t * 0.7;
    this.fake.vx = fly ? Math.cos(a) * SAUCER.maxSpeed * 0.9 : 0;
    this.fake.vy = fly ? Math.sin(a) * SAUCER.maxSpeed * 0.9 : 0;
    this.saucer.cue('fly', false, 0, false);
    this.saucer.sync(this.fake, s.t, rm, false, 0, 0, 0);
    this.hint.visible = s.tab === 'trail';
    const e = s.current;
    if (this.nameFor !== e.item || this.tabFor !== s.tab) {
      this.nameFor = e.item;
      this.tabFor = s.tab;
      const b = tr().bay;
      const text = e.item ? b.items[e.item.id as keyof typeof b.items] : null;
      this.name.set(text ? text.name : b.noOrnament, VIEW_W / 2, st.y + st.h - 74, st.w - 40);
      this.desc.set(text ? text.desc : '', VIEW_W / 2, st.y + st.h - 46, st.w - 40);
      for (let i = 0; i < this.cards.length; i++) this.cards[i]!.show(s.shelf[i]);
    }
    for (let i = 0; i < this.cards.length; i++) this.cards[i]!.sync(s, i);
    this.particles.sync();
  }
}

/** A shelf card's swatch and text column (tests/ui-economy-screens.test.ts fits every name in it, EN and FR). */
export const BAY_CARD = { swatch: 48, textX: 72, nameSize: 16, nameWeight: 800 } as const;
const CARD_NAME = { size: BAY_CARD.nameSize, color: C.text, weight: BAY_CARD.nameWeight, align: 'left' } as const;
const CARD_STATE = { size: 14, color: C.muted, weight: 800, align: 'left' } as const;
const CARD_WORN = { ...CARD_STATE, color: C.mint } as const;
const SWATCH = BAY_CARD.swatch;
/** Width left for a card's name and state. */
export const CARD_TEXT_W = BAY_LAYOUT.cardW - BAY_CARD.textX - 10;

/** One shelf card: a swatch of the item, its name, and WORN / OWNED / its price. */
class BayCard {
  readonly root = new Container();
  private readonly frame = new Shape();
  private readonly swatch = new Sprite();
  private readonly bare = new Graphics();
  private readonly name = new Label(CARD_NAME);
  private readonly state = new Label(CARD_STATE);
  private readonly coin: Sprite;
  private entry: Shelf | undefined;
  private stateFor = '';

  constructor(private readonly assets: Shell['assets'], private readonly button: Button) {
    const { x, y, h } = button;
    this.swatch.anchor.set(0.5);
    this.swatch.position.set(x + 12 + SWATCH / 2, y + h / 2);
    this.bare.circle(0, 0, SWATCH / 2 - 6).stroke({ color: C.muted, width: 3 }).moveTo(-14, 14).lineTo(14, -14).stroke({ color: C.muted, width: 3 });
    this.bare.position.copyFrom(this.swatch.position);
    this.coin = iconSprite(glorbTexture(assets, 18), 18);
    this.root.addChild(this.frame, this.swatch, this.bare, this.name, this.state, this.coin);
  }

  /** A new shelf (or language): set the swatch and the name. */
  show(entry: Shelf | undefined): void {
    this.entry = entry;
    this.root.visible = entry !== undefined;
    this.stateFor = '';
    if (!entry) return;
    const { x, y } = this.button;
    const b = tr().bay;
    const item = entry.item;
    this.bare.visible = item === null;
    this.swatch.visible = item !== null;
    if (item) {
      const tex = item.slot === 'paint' ? hullTexture(this.assets, item.id, SWATCH, { art: false })
        : item.slot === 'ornament' ? ornamentTexture(this.assets, item.id, SWATCH)!
        : trailSwatch(item.id, SWATCH);
      this.swatch.texture = tex;
      this.swatch.width = this.swatch.height = SWATCH;
    }
    const name = item ? b.items[item.id as keyof typeof b.items].name : b.noOrnament;
    this.name.set(name, x + BAY_CARD.textX, y + 28, CARD_TEXT_W);
  }

  sync(s: BayScene, i: number): void {
    const e = this.entry;
    if (!e) return;
    const { x, y, w, h } = this.button;
    const selected = i === s.selected;
    const pressed = this.button.pressedDown;
    if (this.frame.stale(keyOf(selected ? 1 : 0, pressed ? 1 : 0))) {
      this.frame.redraw((g) => highlightedPanel(g, x, y + (pressed ? 3 : 0), w, h, { fill: selected ? '#22404a' : C.panel, r: 16, stroke: selected ? C.mint : C.ink, lineW: selected ? 4 : 3, shadow: 3 }));
    }
    const act = s.actionFor(e);
    const owned = act !== 'buy' && act !== 'need';
    const worn = cardWorn(e, act);
    const key = worn ? 'worn' : owned ? 'owned' : act;
    if (this.stateFor !== key) {
      this.stateFor = key;
      const b = tr().bay;
      const price = e.item?.price ?? 0;
      const text = worn ? b.worn : owned ? (price === 0 && e.item ? b.stock : b.owned) : String(price);
      this.state.restyle(worn ? CARD_WORN : CARD_STATE);
      const sx = x + BAY_CARD.textX;
      this.coin.visible = !owned;
      this.coin.position.set(sx + 9, y + 56);
      this.state.set(text, owned ? sx : sx + 22, y + 56, CARD_TEXT_W - 22);
      this.state.alpha = act === 'need' ? 0.6 : 1;
    }
  }
}
