// The trophy hunt's marker on a flight map (docs/GDD-9-trophy-room.md "Go get it", docs/REGRESSIONS.md F19).
// The player came back for one thing, so the map says where it is at a glance:
// - the entry ring of the room that holds the souvenir glitters (a `SparkleCrown` on its rim) in a soft mint halo;
// - a paper badge beside the ring shows the souvenir itself, with the picture its trophy-room slot shows (the art, or its
//   painted fallback), and a glint goes "ting" on its rim now and then;
// - a hunted town pickup glitters the same way, with no badge: it is its own picture.
// Tell language: mint, white, paper and ink only. Nothing here is amber or red, and nothing is an arc or a ring.
//
// Two parts, because of what each may cover. `under` (the halo and the badge) goes in the view's HUNT_MARKER layer, with
// the route pills under every detector tell: a cone's hard edge draws over the badge, never under it. `over` (the glints)
// goes above the rings. The badge is an obstacle for the route pills (`avoid`), as Zib's bubble is.
// Built once; `sync` only moves, scales and fades.
import { Container, Sprite, type Texture } from 'pixi.js';
import type { Assets, Vec2 } from '../../contracts';
import { GLOW, Glow, glowTexture } from '../../core/gfx/glow';
import { SparkleCrown, GLINT_SIZE, glintTexture, twinkle } from '../../core/gfx/sparkle';
import { paintedTexture } from '../../core/gfx/textures';
import { C } from '../../ui/theme';
import { trophyArtTexture } from '../../ui/views/trophy-art';
import { HUNT_BADGE, type HuntMark } from '../hunt';
import type { Box } from './clear-of';
import type { CameraView } from './world';

/** Label of the layer the halo and the badge draw in (under every DETECTOR_TELLS layer, as ROUTE_PILLS is). */
export const HUNT_MARKER = 'hunt-marker';
/** Labels of the badge, of the souvenir's picture on it and of the glints (tests/flight-hunt-marker.test.ts). */
export const HUNT_BADGE_LABEL = 'hunt-badge';
export const HUNT_ICON = 'hunt-icon';
export const HUNT_SPARKLES = 'hunt-sparkles';

const TAU = Math.PI * 2;
/** Margin of the badge texture round its disc: the ink edge and the drop shadow. */
const PAD = 6;
/** The glint on the badge's rim: seconds between two, how long one lasts, its size (px) and where on the rim. */
const TING = { period: 2.3, life: 0.9, size: 36, at: -Math.PI / 4 } as const;

/** The badge: a paper disc in a mint rim with an ink edge and the game's hard drop shadow. Painted once. */
export function paintHuntBadge(g: CanvasRenderingContext2D): void {
  const { r, face } = HUNT_BADGE;
  const c = r + PAD;
  g.fillStyle = 'rgba(27,20,51,0.45)';
  g.beginPath();
  g.arc(c, c + 4, r + 1, 0, TAU);
  g.fill();
  g.beginPath();
  g.arc(c, c, r, 0, TAU);
  g.fillStyle = C.mint;
  g.fill();
  g.strokeStyle = C.ink;
  g.lineWidth = 3;
  g.stroke();
  g.beginPath();
  g.arc(c, c, face, 0, TAU);
  g.fillStyle = C.paper;
  g.fill();
  g.lineWidth = 2;
  g.stroke();
  // a soft shine on the paper, top left
  g.beginPath();
  g.arc(c, c, face - 5, Math.PI * 1.1, Math.PI * 1.42);
  g.strokeStyle = 'rgba(255,255,255,0.85)';
  g.lineWidth = 3;
  g.lineCap = 'round';
  g.stroke();
}

function badgeTexture(): Texture {
  const side = (HUNT_BADGE.r + PAD) * 2;
  return paintedTexture('hunt|badge', side, side + 4, paintHuntBadge);
}

/** The size a souvenir's `w × h` art is drawn at on the badge: inside its square and its circle, whole px. */
export function huntIconSize(w: number, h: number, out: { w: number; h: number }): void {
  const s = Math.min(HUNT_BADGE.art / Math.max(1, w), HUNT_BADGE.art / Math.max(1, h), 2 * HUNT_BADGE.artR / Math.max(1, Math.hypot(w, h)));
  out.w = Math.max(8, Math.round(w * s));
  out.h = Math.max(8, Math.round(h * s));
}

export class HuntMarker {
  readonly under = new Container({ label: HUNT_MARKER });
  readonly over = new Container({ label: HUNT_SPARKLES });
  private readonly halo: Glow | null = null;
  private readonly badge: Container | null = null;
  private readonly crown: SparkleCrown | null = null;
  private readonly ting: Sprite | null = null;
  private shown = true;
  /** The badge's centre in the world this frame (`avoid`). */
  private bx = 0;
  private by = 0;

  constructor(assets: Assets, private readonly mark: HuntMark | null) {
    this.under.visible = this.over.visible = false;
    this.shown = false;
    if (!mark) return;
    this.halo = new Glow(glowTexture(GLOW.mint));
    this.under.addChild(this.halo);
    this.crown = new SparkleCrown();
    this.over.addChild(this.crown.root);
    if (!mark.art) return;
    const plate = new Sprite(badgeTexture());
    plate.anchor.set(0.5, (HUNT_BADGE.r + PAD) / ((HUNT_BADGE.r + PAD) * 2 + 4));
    const size = { w: 0, h: 0 };
    huntIconSize(mark.art.w, mark.art.h, size);
    const icon = new Sprite(trophyArtTexture(assets, mark.art.key, size.w, size.h));
    icon.label = HUNT_ICON;
    icon.anchor.set(0.5);
    icon.width = size.w;
    icon.height = size.h;
    this.badge = new Container({ label: HUNT_BADGE_LABEL });
    this.badge.addChild(plate, icon);
    this.under.addChild(this.badge);
    this.ting = new Sprite(glintTexture());
    this.ting.anchor.set(0.5);
    this.over.addChild(this.ting);
  }

  /**
   * `at`: the marked spot this frame (the ring's centre or the pickup), or undefined once there is nothing left to mark
   * (the room delivered, the pickup taken). `time` in seconds, only forward.
   */
  sync(at: Vec2 | undefined, cam: CameraView, time: number, reduced: boolean): void {
    const mark = this.mark;
    const on = !!mark && !!at && cam.sees(at.x, at.y, HUNT_BADGE.reach + HUNT_BADGE.r + 40);
    // on the map or not is a real state change: `visible`, set once
    if (on !== this.shown) {
      this.shown = on;
      this.under.visible = this.over.visible = on;
    }
    if (!on || !mark || !at) return;
    const breath = reduced ? 0 : Math.sin(time * 2.3);
    // one halo round the ring and its badge: they read as one thing
    this.halo!.place(at.x + mark.dx * 0.42, at.y + mark.dy * 0.42,
      mark.r * 1.85 + Math.abs(mark.dx) * 0.5, mark.r * 1.85 + Math.abs(mark.dy) * 0.5, 0.52 + breath * 0.07);
    const badge = this.badge;
    // the glints keep off the side of the rim the badge sits on
    this.crown!.sync(true, at.x, at.y, mark.r, time, reduced, Math.atan2(mark.dy, mark.dx), badge ? 1.1 : 0);
    if (!badge) return;
    const clock = time / TING.period;
    const pop = reduced ? 0 : twinkle((clock - Math.floor(clock)) * TING.period / TING.life);
    this.bx = at.x + mark.dx;
    this.by = at.y + mark.dy;
    badge.position.set(this.bx, this.by + (reduced ? 0 : Math.sin(time * 2.1) * HUNT_BADGE.bob));
    badge.scale.set(1 + pop * 0.05);
    const ting = this.ting!;
    ting.position.set(badge.x + Math.cos(TING.at) * HUNT_BADGE.r, badge.y + Math.sin(TING.at) * HUNT_BADGE.r);
    ting.rotation = reduced ? 0 : pop * 0.7;
    ting.scale.set((reduced ? 0.72 : pop) * TING.size / GLINT_SIZE);
    ting.alpha = reduced ? 1 : pop > 0.6 ? 1 : pop / 0.6;
  }

  /**
   * The screen box route pills keep out of: the badge with its bob and `HUNT_BADGE.air`. False when no badge shows
   * (a town pickup has its own box, `PickupLook.avoid`).
   */
  avoid(b: Box, camX: number, camY: number): boolean {
    if (!this.shown || !this.badge) return false;
    const { r, bob, air } = HUNT_BADGE;
    b.x = this.bx - camX - r - air;
    b.y = this.by - camY - r - bob - air;
    b.w = (r + air) * 2;
    b.h = (r + bob + air) * 2;
    return true;
  }
}
