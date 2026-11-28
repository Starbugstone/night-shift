// The one look of everything picked up straight from a flight map (docs/REGRESSIONS.md F18): town
// pickups (objects and people), L8's roaming apes and L9's time car all build a `PickupLook` and put
// their own art in its `body`. It owns the parts every kind shares and their timing: the mint glint,
// the segmented lock ring that fills while the saucer hovers, the paper name tag while the saucer is
// near, and the catch, which hides the pickup at once (the burst and the cue are `pickupCaught` in
// `../pickup-look`). A kind never lifts, slides or shrinks its pickup toward the saucer.
import { Container, Graphics } from 'pixi.js';
import { VIEW_W } from '../../contracts';
import { batched, panelPath } from '../../core/gfx/shapes';
import { Label, measure } from '../../core/gfx/text';
import { C } from '../../ui/theme';
import { PICKUP_LOOK, pickupRingR } from '../pickup-look';
import type { Box } from './clear-of';
import { arc } from './tells';

const TAG = { size: 14, color: C.paperInk, weight: 800, align: 'left' } as const;
const TAG_H = 26;

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function sparkle(r: number): Graphics {
  return new Graphics().poly([0, -r, r * 0.28, -r * 0.28, r, 0, r * 0.28, r * 0.28,
    0, r, -r * 0.28, r * 0.28, -r, 0, -r * 0.28, -r * 0.28]).fill(C.mint);
}

/**
 * What a pickup is called: a small paper tag under it while the saucer is near. The flight view
 * puts it in its FLIGHT_BUBBLES layer (above the map, under the saucer).
 */
class NameTag {
  readonly root = new Container();
  readonly w: number;
  readonly h = TAG_H + 8;
  /** The pill and its words: slid sideways when the pickup is near the edge of the screen. */
  private readonly plate = new Container();

  constructor(name: string) {
    const text = Math.min(190, measure(name, TAG.size, TAG.weight));
    const w = this.w = text + 40;
    this.plate.addChild(
      panelPath(batched(new Graphics()), -w / 2, 8, w, TAG_H, { fill: C.paper, r: TAG_H / 2, lineW: 2.5, shadow: 3 })
        // the mint diamond of the minimap mark
        .poly([-w / 2 + 16, 14.5, -w / 2 + 22.5, 21, -w / 2 + 16, 27.5, -w / 2 + 9.5, 21]).fill(C.mintDeep).stroke({ color: C.ink, width: 1.5 }),
      new Label(TAG).set(name, -w / 2 + 28, 8 + TAG_H / 2, text),
    );
    // a notch pointing up at the pickup
    this.root.addChild(this.plate, batched(new Graphics()).poly([-6, 9.5, 0, 1, 6, 9.5]).fill(C.paper));
    this.root.alpha = 0;
    this.root.visible = false;
  }

  /** How far the pill is slid from under the pickup. */
  get shift(): number {
    return this.plate.x;
  }

  /**
   * (x, y) is the notch's tip; `d` how far the saucer is; `lock` the hover progress (the tag gives
   * way to the lock ring); `camX` the left edge of the view, so the pill stays on screen.
   */
  sync(present: boolean, x: number, y: number, d: number, lock: number, reduced: boolean, camX: number): void {
    const { tagNear, tagFade } = PICKUP_LOOK;
    const near = reduced ? Number(d < tagNear - tagFade / 2) : clamp01((tagNear - d) / tagFade);
    const a = present ? near * clamp01(1 - lock * 4) : 0;
    const on = a > 0.01;
    // shown or not is a real state change; the fade is alpha
    if (this.root.visible !== on) this.root.visible = on;
    if (!on) return;
    this.root.position.set(x, y);
    this.root.alpha = a;
    const half = this.w / 2 + 6;
    const free = this.w / 2 - 16; // the notch stays on the pill
    const want = Math.max(camX + half, Math.min(camX + VIEW_W - half, x)) - x;
    this.plate.x = Math.max(-free, Math.min(free, want));
  }
}

/** Label of every `PickupLook.root`, so tests find each map pickup in a flight view's tree. */
export const PICKUP_LOOK_LABEL = 'pickup-look';

export class PickupLook {
  /** At the pickup: the kind's `body`, then the glint and the lock ring. */
  readonly root = new Container();
  /** The kind's own art (a standing figure, a roaming ape, the time car), centred on the pickup. */
  readonly body = new Container();
  /** The name tag, for the flight's FLIGHT_BUBBLES layer. */
  readonly bubbles = new Container();
  readonly ringR: number;
  /** How far the pickup, its lock ring and its tag reach from its centre (culling). */
  readonly reach: number;
  private readonly tag: NameTag | null;
  private readonly glint = sparkle(15);
  /** The segmented lock ring (read by tests). */
  readonly lock = new Container();
  private readonly fills: Graphics[] = [];

  /**
   * `w × h` is the pickup's footprint on the map; `name` its tag (null when the kind already
   * carries its own label under it, as the time car's countdown chip).
   */
  constructor(readonly w: number, readonly h: number, name: string | null) {
    const ringR = this.ringR = pickupRingR(w, h);
    this.tag = name === null ? null : new NameTag(name);
    if (this.tag) this.bubbles.addChild(this.tag.root);
    this.reach = Math.max(ringR + 8, h / 2 + 2 + (this.tag?.h ?? 0), (this.tag?.w ?? 0) / 2);
    this.glint.position.set(w / 2 - 6, -h / 2 + 8);
    this.root.label = PICKUP_LOOK_LABEL;
    this.root.addChild(this.body, this.glint, this.lock);
    const { segments, segmentArc, slotWidth, fillWidth } = PICKUP_LOOK;
    for (let i = 0; i < segments; i++) {
      const angle = -Math.PI / 2 + i * Math.PI * 2 / segments;
      const slot = arc(batched(new Graphics()), ringR, angle, angle + segmentArc)
        .stroke({ color: C.ink, width: slotWidth, cap: 'round' });
      const fill = arc(batched(new Graphics()), ringR, angle, angle + segmentArc)
        .stroke({ color: C.mint, width: fillWidth, cap: 'round' });
      this.fills.push(fill);
      this.lock.addChild(slot, fill);
    }
    this.root.visible = false;
  }

  /**
   * `shown`: still on the map (not caught) and on screen. (x, y): the pickup's centre. `progress`:
   * the hover lock, 0 … 1. `armed`: the ring shows its empty slots before any hover (a pickup that
   * can only be caught in a window, like the time car). `d`: how far the saucer is. `t`: any clock
   * in seconds that only runs forward.
   */
  sync(shown: boolean, x: number, y: number, progress: number, armed: boolean, t: number, reduced: boolean, d: number, camX: number): void {
    // caught or off screen is a real state change: `visible` (alpha 0 would still batch and draw)
    if (this.root.visible !== shown) this.root.visible = shown;
    this.tag?.sync(shown, x, y + this.h / 2 + 2, d, progress, reduced, camX);
    if (!shown) return;
    this.root.position.set(x, y);
    this.glint.alpha = reduced ? 0.85 : 0.72 + 0.22 * Math.sin(t * 4);
    const { segments, emptyFill } = PICKUP_LOOK;
    const filled = progress * segments;
    this.lock.alpha = armed ? 1 : Math.min(1, filled);
    for (let i = 0; i < segments; i++) {
      this.fills[i]!.alpha = emptyFill + (1 - emptyFill) * clamp01(filled - i);
    }
  }

  /**
   * The screen box route pills keep out of: the pickup and, while it shows, its name tag. False when
   * the pickup is not on screen.
   */
  avoid(b: Box, camX: number, camY: number): boolean {
    if (!this.root.visible) return false;
    const { w, h } = this;
    b.x = this.root.x - camX - w / 2 - 8;
    b.y = this.root.y - camY - h / 2 - 8;
    b.w = w + 16;
    b.h = h + 16;
    const tag = this.tag;
    if (tag?.root.visible) {
      // widen to the pill, wherever it slid
      const left = Math.min(b.x, this.root.x + tag.shift - camX - tag.w / 2 - 4);
      const right = Math.max(b.x + b.w, this.root.x + tag.shift - camX + tag.w / 2 + 4);
      b.x = left;
      b.w = right - left;
      b.h += tag.h;
    }
    return true;
  }
}
