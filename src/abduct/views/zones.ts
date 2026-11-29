// The zones a body moves through: draughts (air) and noisy floors (sound). REGRESSIONS A12.
//
// A draught is drawn from its force alone (`src/abduct/zone-tells.ts`): every arrow and streak turns to
// `draftAngle`, and they drift that way at `draftFlow`, so a stronger draught visibly flows faster. With the
// specimen inside, the zone brightens and the air streams past the body. Under reduced motion everything
// stands still at its rest place; the arrows still point the right way.
//
// A noisy floor wears its edge, its squeak marks and its name before anything creaks. Inside it, a gauge
// beside the specimen fills with the same speed the simulation tests (`HazardState.level`, 1 = it creaks);
// when it creaks, rings leave the body with the caption. Sound is lilac (`SOUND`), air is pale blue (`AIR`):
// neither is mint, amber or red, which stay with you, the about-to-happen and the has-you.
//
// Everything is built once; `sync` only moves, fades and hides (no per-frame allocation).
import { Container, Graphics, Sprite, Texture } from 'pixi.js';
import { VIEW_H, VIEW_W } from '../../contracts';
import { Shape, keyOf } from '../../core/gfx/shapes';
import { Label } from '../../core/gfx/text';
import { gt, tr } from '../../i18n';
import { inside, type HazardState } from '../interior';
import { clamp, type Ragdoll } from '../ragdoll';
import type { Hazard } from '../rooms/interior';
import type { Area } from '../rooms/layout';
import { AIR, SOUND, draftAngle, draftFlow, type Draft } from '../zone-tells';
import { DashedRect, INK, box, intersects, placeBox } from './pieces';

type Creak = Extract<Hazard, { kind: 'creak' }>;

/** The label on every zone tell's root, so a test can find them in the display tree. */
export const ZONE_TELL_LABEL = 'zone-tell';

/** What a draught's view drew, for tests/abduct-zone-tells.test.ts. */
export interface DraftTellInfo {
  readonly kind: 'draft';
  readonly spec: Draft;
  readonly edge: Container;
  /** One chevron each, drawn pointing along +x and turned to the force. */
  readonly arrows: readonly Container[];
  readonly streaks: readonly Container[];
  /** The air streaming past the specimen: shown only with the chest inside. */
  readonly push: Container;
  readonly pushArrows: readonly Container[];
}

/** What a noisy floor's view drew. */
export interface CreakTellInfo {
  readonly kind: 'creak';
  readonly spec: Creak;
  readonly edge: Container;
  readonly marks: Container;
  readonly sign: Label;
  /** The speed gauge beside the specimen: shown only with the chest inside. */
  readonly gauge: Container;
  readonly fill: Sprite;
  readonly rings: Container;
}

/** What a speaker's view drew (the view itself is in hazards.ts, with the speaker's prop). */
export interface SpeakerTellInfo {
  readonly kind: 'speaker';
  readonly spec: Extract<Hazard, { kind: 'speaker' }>;
  /** The dashed ring at the speaker's radius: the edge of where a thump is heard. */
  readonly edge: Container;
  /** The ring on the specimen when a thump reached it. */
  readonly hit: Container;
}

export type ZoneTellInfo = DraftTellInfo | CreakTellInfo | SpeakerTellInfo;

const INFO = new WeakMap<Container, ZoneTellInfo>();

/** The parts of a zone tell, when `c` is the root of one. */
export function zoneTellInfo(c: Container): ZoneTellInfo | undefined {
  return INFO.get(c);
}

/** Registers a zone tell drawn outside this file (the speaker's ring). */
export function tagZoneTell(root: Container, info: ZoneTellInfo): void {
  root.label = ZONE_TELL_LABEL;
  INFO.set(root, info);
}

/** Edge width, px: 2 CSS px on a 375 px phone. */
export const ZONE_EDGE = 3;
/** Edge opacity with nothing going on: a zone reads before the specimen is in it. */
export const ZONE_REST_ALPHA = 0.5;

const AIR_BRIGHT = '#eef8ff';
const SIGN = { size: 17, color: SOUND, weight: 800, align: 'left', outline: INK, outlineW: 4 } as const;
const CAPTION = { size: 19, color: SOUND, weight: 800, italic: true, outline: INK, outlineW: 4 } as const;
/** Arrows and streaks fade over this many px at the edge they wrap round. */
const FADE = 34;
/** Screen px kept clear at the top for the HUD rows: a zone's name never hides under them. */
const HUD_CLEAR = 196;

function onScreen(area: Area, cx: number, cy: number): boolean {
  return intersects(area, cx - 18, cy - 18, VIEW_W + 36, VIEW_H + 36);
}

/** `v` wrapped into [0, span). */
function wrap(v: number, span: number): number {
  return ((v % span) + span) % span;
}

/** 0 at the edges a drifting mark wraps round, 1 inside; an axis the air doesn't move along never fades. */
function edgeFade(p: number, span: number, along: number): number {
  return Math.abs(along) < 0.05 ? 1 : clamp(Math.min(p, span - p) / FADE, 0, 1);
}

/** A cheap fixed scatter in [0, 1): the same streaks every time the room is built. */
function scatter(i: number, salt: number): number {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

function chevron(size: number, width: number, double: boolean): Graphics {
  const g = new Graphics().moveTo(-size * 0.55, -size * 0.5).lineTo(0, 0).lineTo(-size * 0.55, size * 0.5);
  if (double) g.moveTo(-size * 1.2, -size * 0.5).lineTo(-size * 0.65, 0).lineTo(-size * 1.2, size * 0.5);
  else g.moveTo(-size * 1.25, 0).lineTo(0, 0);
  return g.stroke({ color: 0xffffff, width, cap: 'round', join: 'round' });
}

/** A ring that grows from a point: a bark, a crash, a creak, a thump. */
export class ExpandingRing {
  readonly root = new Shape();
  private r = 0;
  private width = 0;
  private readonly draw = (g: Graphics): void => {
    g.circle(0, 0, this.r).stroke({ color: 0xffffff, width: this.width });
  };

  constructor(color: string, width: number) {
    this.width = width;
    this.root.tint = color;
  }

  sync(x: number, y: number, radius: number): void {
    this.root.position.set(x, y);
    this.r = radius;
    this.root.draw(keyOf(radius), this.draw);
  }
}

/** Streaks that stream past the specimen, by their place across the flow (px from the chest). */
const SLIP = [-52, -38, -26, 26, 38, 52] as const;
const SLIP_SPAN = 150;

export class DraftView {
  readonly root = new Container();
  private readonly edge: DashedRect;
  private readonly arrows: Graphics[] = [];
  private readonly arrowX: Float32Array;
  private readonly arrowY: Float32Array;
  private readonly streaks: Sprite[] = [];
  private readonly streakX: Float32Array;
  private readonly streakY: Float32Array;
  private readonly pace: Float32Array;
  private readonly shade: Float32Array;
  private readonly push = new Container();
  private readonly pushArrows: Graphics[] = [];
  private readonly slip: Sprite[] = [];
  private readonly ux: number;
  private readonly uy: number;
  private readonly flow: number;
  /** 0 with the specimen outside, 1 inside (eased). */
  private glow = 0;
  private last = 0;

  constructor(private readonly spec: Draft) {
    const { w, h } = spec.area;
    const angle = draftAngle(spec);
    this.ux = Math.cos(angle);
    this.uy = Math.sin(angle);
    this.flow = draftFlow(spec);
    this.root.label = ZONE_TELL_LABEL;
    this.edge = new DashedRect(spec.area, 6, 8, AIR);
    this.edge.sync(ZONE_EDGE);
    this.root.addChild(this.edge.root);

    // streaks and dust: the flow itself, quicker than the arrows, longer in a stronger draught
    const count = clamp(Math.round(w * h / 9500), 10, 72);
    this.streakX = new Float32Array(count);
    this.streakY = new Float32Array(count);
    this.pace = new Float32Array(count);
    this.shade = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const dust = i % 3 === 0;
      const bit = new Sprite(Texture.WHITE);
      bit.anchor.set(0.5);
      bit.tint = AIR;
      bit.width = dust ? 3.5 : clamp(this.flow * (0.16 + 0.2 * scatter(i, 1)), 9, 44);
      bit.height = dust ? 3.5 : 2.5;
      bit.rotation = angle;
      this.streakX[i] = scatter(i, 2) * w;
      this.streakY[i] = scatter(i, 3) * h;
      this.pace[i] = dust ? 1.25 : 1.7 + 1.1 * scatter(i, 4);
      this.shade[i] = dust ? 0.75 : 0.3 + 0.35 * scatter(i, 5);
      this.streaks.push(bit);
      this.root.addChild(bit);
    }

    // arrows: a lattice that drifts with the air and wraps round, so it stays a lattice
    // at least three each way: a small zone still shows whole arrows while one row or column wraps round
    const cols = Math.max(3, Math.round(w / 104));
    const rows = Math.max(3, Math.round(h / 88));
    this.arrowX = new Float32Array(cols * rows);
    this.arrowY = new Float32Array(cols * rows);
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const i = row * cols + col;
        const arrow = chevron(18, 3.5, false);
        arrow.tint = AIR;
        arrow.rotation = angle;
        // drawn tip-first: centre the chevron on its lattice point
        arrow.pivot.set(-11, 0);
        this.arrowX[i] = (col + 0.5) * w / cols;
        this.arrowY[i] = (row + 0.5) * h / rows;
        this.arrows.push(arrow);
        this.root.addChild(arrow);
      }
    }

    // with the specimen inside: the air streams past the body and two fat arrows flank it
    for (const lateral of SLIP) {
      const bit = box(0, 0, 30, 3, AIR_BRIGHT);
      bit.anchor.set(0.5);
      bit.rotation = angle;
      bit.label = String(lateral);
      this.slip.push(bit);
      this.push.addChild(bit);
    }
    for (const side of [-1, 1]) {
      const arrow = chevron(20, 5.5, true);
      arrow.tint = AIR_BRIGHT;
      arrow.rotation = angle;
      arrow.pivot.set(-12, 0);
      arrow.label = String(side);
      this.pushArrows.push(arrow);
      this.push.addChild(arrow);
    }
    this.push.visible = false;
    this.root.addChild(this.push);
    INFO.set(this.root, { kind: 'draft', spec, edge: this.edge.root, arrows: this.arrows, streaks: this.streaks, push: this.push, pushArrows: this.pushArrows });
  }

  sync(t: number, rm: boolean, cx: number, cy: number, body: Ragdoll): void {
    const area = this.spec.area;
    this.root.visible = onScreen(area, cx, cy);
    if (!this.root.visible) return;
    const { ux, uy } = this;
    const { x, y, w, h } = area;
    const on = inside(area, body.chestX, body.chestY);
    const dt = clamp(t - this.last, 0, 0.1);
    this.last = t;
    this.glow += ((on ? 1 : 0) - this.glow) * Math.min(1, dt * 9);
    const glow = this.glow;
    const drift = rm ? 0 : t * this.flow;
    const top = cy - 30;
    const bottom = cy + VIEW_H + 30;
    this.edge.root.alpha = ZONE_REST_ALPHA + 0.4 * glow;

    for (let i = 0; i < this.arrows.length; i++) {
      const arrow = this.arrows[i]!;
      const px = wrap(this.arrowX[i]! + ux * drift, w);
      const py = wrap(this.arrowY[i]! + uy * drift, h);
      const fade = edgeFade(px, w, ux) * edgeFade(py, h, uy);
      arrow.visible = fade > 0.02 && y + py > top && y + py < bottom;
      if (!arrow.visible) continue;
      arrow.position.set(x + px, y + py);
      arrow.alpha = fade * (0.55 + 0.4 * glow);
    }
    for (let i = 0; i < this.streaks.length; i++) {
      const bit = this.streaks[i]!;
      const d = drift * this.pace[i]!;
      const px = wrap(this.streakX[i]! + ux * d, w);
      const py = wrap(this.streakY[i]! + uy * d, h);
      const fade = edgeFade(px, w, ux) * edgeFade(py, h, uy);
      bit.visible = fade > 0.02 && y + py > top && y + py < bottom;
      if (!bit.visible) continue;
      bit.position.set(x + px, y + py);
      bit.alpha = fade * this.shade[i]! * (0.8 + 0.2 * glow);
    }

    this.push.visible = glow > 0.02;
    if (!this.push.visible) return;
    this.push.position.set(body.chestX, body.chestY);
    this.push.alpha = glow;
    // across the flow: (-uy, ux)
    for (let i = 0; i < this.slip.length; i++) {
      const bit = this.slip[i]!;
      const lateral = SLIP[i]!;
      const k = rm ? 0.5 : wrap(i * 0.37 + t * this.flow * 2.4 / SLIP_SPAN, 1);
      const s = (k - 0.4) * SLIP_SPAN;
      bit.position.set(-uy * lateral + ux * s, ux * lateral + uy * s);
      bit.alpha = Math.sin(k * Math.PI);
    }
    const beat = rm ? 0 : Math.sin(t * 7) * 5;
    for (let i = 0; i < this.pushArrows.length; i++) {
      const side = i === 0 ? -1 : 1;
      this.pushArrows[i]!.position.set(side * 66 + ux * beat, 8 + uy * beat);
    }
  }
}

const GAUGE_H = 60;
const GAUGE_W = 10;

export class CreakView {
  readonly root = new Container();
  private readonly edge: DashedRect;
  private readonly marks = new Graphics();
  private readonly sign = new Label(SIGN);
  private readonly signIcon = waves(4.5);
  private readonly gauge = new Container();
  private readonly fill = box(-GAUGE_W / 2, 0, GAUGE_W, 1, SOUND);
  private readonly rings = new Container();
  private readonly near = new ExpandingRing(SOUND, 4);
  private readonly far = new ExpandingRing(SOUND, 2.5);
  private readonly caption = new Label(CAPTION, tr().abduct.creak);
  /** The gauge's shown level, eased toward `state.level`. */
  private shown = 0;

  constructor(private readonly state: HazardState, private readonly spec: Creak) {
    const { x, y, w, h } = spec.area;
    this.root.label = ZONE_TELL_LABEL;
    this.edge = new DashedRect(spec.area, 6, 8, SOUND);
    this.edge.sync(ZONE_EDGE);
    // squeak marks: a loose board with the sound coming off it
    const cols = Math.max(1, Math.round(w / 110));
    const rows = Math.max(1, Math.round(h / 96));
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const mx = x + (col + 0.5) * w / cols + (row % 2 === 0 ? -12 : 12);
        const my = y + (row + 0.5) * h / rows;
        this.marks.moveTo(mx - 13, my + 9).lineTo(mx + 13, my + 5);
        for (const r of [7, 13]) this.marks.moveTo(mx + r * Math.cos(-2.2), my + r * Math.sin(-2.2)).arc(mx, my, r, -2.2, -0.94);
      }
    }
    this.marks.stroke({ color: 0xffffff, width: 2.5, cap: 'round' });
    this.marks.tint = SOUND;
    this.signIcon.tint = SOUND;

    const half = GAUGE_W / 2 + 4;
    const track = new Graphics().roundRect(-half, -GAUGE_H / 2 - 4, half * 2, GAUGE_H + 8, half)
      .fill({ color: INK, alpha: 0.85 }).stroke({ color: SOUND, width: 2.5 });
    // the top of the gauge is where it creaks
    const brim = box(-half - 3, -GAUGE_H / 2 - 1.5, half * 2 + 6, 3, '#ffffff');
    const top = waves(4.5);
    top.tint = SOUND;
    top.position.set(-5, -GAUGE_H / 2 - 17);
    this.gauge.addChild(track, this.fill, brim, top);
    this.gauge.visible = false;
    this.rings.addChild(this.far.root, this.near.root);
    this.rings.visible = false;
    this.caption.visible = false;
    this.root.addChild(this.edge.root, this.marks, this.signIcon, this.sign, this.rings, this.gauge, this.caption);
    INFO.set(this.root, { kind: 'creak', spec, edge: this.edge.root, marks: this.marks, sign: this.sign, gauge: this.gauge, fill: this.fill, rings: this.rings });
  }

  sync(t: number, rm: boolean, cx: number, cy: number, body: Ragdoll): void {
    const area = this.spec.area;
    this.root.visible = onScreen(area, cx, cy);
    if (!this.root.visible) return;
    const { x, y, w, h } = area;
    const { chestX, chestY } = body;
    const p = this.state.pulse;
    const on = inside(area, chestX, chestY);
    this.shown += (Math.min(1.15, this.state.level) - this.shown) * 0.3;
    const level = clamp(this.shown, 0, 1);
    const loud = Math.max(p, on ? level * 0.7 : 0);
    this.edge.root.alpha = ZONE_REST_ALPHA + 0.5 * loud;
    this.marks.alpha = 0.42 + 0.58 * loud;
    // the boards tremble as the drag nears creaking speed
    this.marks.x = rm || !on ? 0 : Math.sin(t * 46) * 2.2 * level * level;

    // the zone's name, on its top edge or just under the HUD when that edge is above the screen
    const signX = Math.max(x + 14, cx + 14);
    const signY = Math.min(Math.max(y + 18, cy + HUD_CLEAR), y + h - 16);
    this.sign.visible = this.signIcon.visible = signX < x + w - 30;
    if (this.sign.visible) {
      this.signIcon.position.set(signX, signY);
      // a narrow floor's name runs past its right edge instead of being squeezed unreadable
      this.sign.set(gt(this.spec.name), signX + 20, signY, Math.max(x + w - signX - 34, 170));
      this.sign.alpha = this.signIcon.alpha = 0.8 + 0.2 * loud;
    }

    this.gauge.visible = on;
    if (on) {
      this.gauge.position.set(chestX + 66, chestY - 6);
      const fh = GAUGE_H * level;
      placeBox(this.fill, -GAUGE_W / 2, GAUGE_H / 2 - fh, GAUGE_W, fh);
      this.fill.tint = p > 0.35 ? '#ffffff' : SOUND;
    }

    this.rings.visible = this.caption.visible = p > 0;
    if (p > 0) {
      const k = 1 - p;
      this.near.sync(chestX, chestY + 40, rm ? 44 : 20 + k * 62);
      this.far.sync(chestX, chestY + 40, rm ? 74 : 34 + k * 108);
      this.rings.alpha = Math.min(1, p * 1.6);
      this.caption.position.set(chestX + 64, chestY + 96 - k * 18);
      this.caption.alpha = Math.min(1, p * 1.6);
    }
  }
}

/** Three little sound waves, opening to the right. */
function waves(step: number): Graphics {
  const g = new Graphics();
  for (let i = 1; i <= 3; i++) {
    const r = step * i;
    g.moveTo(r * Math.cos(-0.9), r * Math.sin(-0.9)).arc(0, 0, r, -0.9, 0.9);
  }
  return g.stroke({ color: 0xffffff, width: 2.2, cap: 'round' });
}
