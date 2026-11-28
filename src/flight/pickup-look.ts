// How every thing picked up straight from a flight map looks and sounds: town pickups (objects and
// people), L8's roaming apes and L9's time car. One look for all of them (docs/REGRESSIONS.md F18):
// hover and a segmented mint ring fills, then the pickup is gone at once with a mint ring burst,
// twinkles and the `pickup` cue. Nothing lifts, slides or shrinks into the saucer. The view half is
// `PickupLook` in `src/flight/views/pickup-look.ts`; this half has no Pixi, so headless scenes use it.
import type { GameContext } from '../contracts';
import { P_RING, P_TWINKLE, PC, type Particles } from '../core/fx';
import { FLIGHT_HUD } from './sim';

export const PICKUP_LOOK = {
  /** The lock ring: segments, each this many radians long, an ink slot under a mint fill. */
  segments: 12,
  segmentArc: 0.39,
  slotWidth: 8,
  fillWidth: 4,
  /** An empty segment of a showing ring. */
  emptyFill: 0.25,
  /**
   * The ring goes round the whole pickup: half its longer side plus `ringPad`, never under `minRingR`,
   * which keeps it clear of the hovering saucer's hull (60 px), as the entry rings' progress arc is
   * (RING_R + 10). At 56 px it hid under the saucer on small pickups (an ape, the L2 flyer).
   */
  minRingR: FLIGHT_HUD.saucer / 2 + 10,
  ringPad: 8,
  /** The name tag shows within `tagNear` px of the saucer, fading in over the last `tagFade` px. */
  tagNear: 260,
  tagFade: 40,
  /** The catch: a mint ring that grows to `burstSize` px over `burstLife` s, and `twinkles` sparks. */
  burstLife: 0.45,
  burstSize: 106,
  twinkles: 5,
} as const;

/** Radius of the lock ring round a pickup whose footprint is `w × h` px. */
export function pickupRingR(w: number, h: number): number {
  return Math.max(PICKUP_LOOK.minRingR, Math.max(w, h) / 2 + PICKUP_LOOK.ringPad);
}

/** The catch, on the frame a pickup is taken: the cue and (unless reduced motion) the mint burst at (x, y). */
export function pickupCaught(ctx: GameContext, fx: Particles, x: number, y: number): void {
  ctx.audio.sfx('pickup');
  if (ctx.reducedMotion) return;
  fx.spawn(P_RING, x, y, 0, 0, PICKUP_LOOK.burstLife, PICKUP_LOOK.burstSize, PC.mint);
  fx.burst(P_TWINKLE, x, y, PICKUP_LOOK.twinkles, 70, 150, 0.5, 8, PC.mint, 0, 2);
}
