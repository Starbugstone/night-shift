// What a draught or a sound zone really does, as one set of numbers that the views
// (src/abduct/views/zones.ts), the first-encounter prompts (src/abduct/room-lessons.ts) and the guard
// (tests/abduct-zone-tells.test.ts) all read. REGRESSIONS A12: Barb's flue pushes down, its arrows pointed down,
// and its prompt said "pushes up"; the creaky floors drew almost nothing until they had already creaked.
// DOM-free.
import type { Hazard } from './rooms/interior';

export type Draft = Extract<Hazard, { kind: 'draft' }>;
export type DraftWay = 'up' | 'down' | 'left' | 'right';

/**
 * Air. A draught is weather, not a detector, so it wears none of the tell colours: not mint (you and your
 * goals), not amber (about to happen), not red (it has you).
 */
export const AIR = '#bfe2ff';
/** Sound: the lilac the bass stack's ring always had. Every zone that makes noise wears it. */
export const SOUND = '#e2a0ff';

/** The way a draught pushes, by its stronger axis. y grows downward: `ay > 0` pushes down. */
export function draftWay(d: Pick<Draft, 'ax' | 'ay'>): DraftWay {
  if (Math.abs(d.ay) >= Math.abs(d.ax)) return d.ay > 0 ? 'down' : 'up';
  return d.ax > 0 ? 'right' : 'left';
}

/** Screen angle of the push (0 = right, π/2 = down): what every drawn arrow and streak turns to. */
export function draftAngle(d: Pick<Draft, 'ax' | 'ay'>): number {
  return Math.atan2(d.ay, d.ax);
}

/** px/s of drawn drift per px/s² of push: a stronger draught visibly flows faster. */
export const DRAFT_FLOW = 0.3;

/** px/s the drawn air drifts along `draftAngle`. */
export function draftFlow(d: Pick<Draft, 'ax' | 'ay'>): number {
  return Math.hypot(d.ax, d.ay) * DRAFT_FLOW;
}
