// Which furniture is solid (REGRESSIONS A3). Pure data, no DOM: the room views and the guard tests share it.
import type { Area, Furniture } from './rooms/layout';

function overlap(a: Area, b: Area): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

/**
 * Furniture is solid when it has colliders (its own sprite when `colliders` is left out). Furniture with no
 * shapes (`colliders: []`) is solid when another collider covers half of it (the lower of two stacked washers),
 * and decor otherwise.
 */
export function isSolidFurniture(f: Furniture, all: readonly Furniture[]): boolean {
  if (!f.colliders || f.colliders.length > 0) return true;
  const s = f.sprite;
  let covered = 0;
  for (const o of all) for (const c of o.colliders ?? []) covered += overlap(s, c);
  return covered >= 0.5 * s.w * s.h;
}

/** The areas whose nearness fades a solid prop's rim in: its colliders, or its art when it has none of its own. */
export function rimAreas(f: Furniture): readonly Area[] {
  return f.colliders && f.colliders.length > 0 ? f.colliders : [f.sprite];
}
