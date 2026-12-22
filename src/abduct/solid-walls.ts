// Where a room's walls, floors and ceilings can be hit (REGRESSIONS A16). Pure data, no DOM: the room views draw the
// cream rim from these strips and the guard test reads them. The strips come from the very areas the simulation
// collides with, so the drawn edge is the edge the specimen hits, and an opening is the gap between two of them.
import type { Area } from './rooms/layout';

/** How far (px) outside a face to look for room: a face in a crack thinner than this cannot be reached. */
const REACH = 6;

export interface WallFaces {
  /** The solid, as it collides. */
  readonly wall: Area;
  /** Its faces that a body in a room can touch, as strips `width` thick lying just inside the solid. */
  readonly strips: readonly Area[];
}

function holds(areas: readonly Area[], x: number, y: number): boolean {
  return areas.some(a => x > a.x && x < a.x + a.w && y > a.y && y < a.y + a.h);
}

/**
 * The faces of `walls` that border the open space of `rooms`. Faces against another wall, and the building's outside,
 * are left out. In an inner corner the two strips overlap, so the line turns the corner without a notch.
 */
export function wallFaces(walls: readonly Area[], rooms: readonly Area[], width: number): WallFaces[] {
  const cuts = [...walls, ...rooms];
  const open = (x: number, y: number): boolean => holds(rooms, x, y) && !holds(walls, x, y);
  return walls.map(wall => {
    const strips: Area[] = [];
    for (const across of [true, false]) {
      // `across`: the top and bottom faces, which run along x; else the left and right faces, which run along y
      const from = across ? wall.x : wall.y;
      const to = from + (across ? wall.w : wall.h);
      const near = across ? wall.y : wall.x;
      const far = near + (across ? wall.h : wall.w);
      const stops = new Set([from, to]);
      for (const a of cuts) {
        const start = across ? a.x : a.y;
        for (const at of [start, start + (across ? a.w : a.h)]) if (at > from && at < to) stops.add(at);
      }
      const marks = [...stops].sort((a, b) => a - b);
      for (const [out, edge] of [[near - REACH, near], [far + REACH, far - width]] as const) {
        const at = (along: number): boolean => across ? open(along, out) : open(out, along);
        const blocked = (along: number): boolean => across ? holds(walls, along, out) : holds(walls, out, along);
        const push = (a: number, b: number): void => {
          const start = blocked(a - 1) ? a - width : a;
          const end = blocked(b + 1) ? b + width : b;
          strips.push(across ? { x: start, y: edge, w: end - start, h: width } : { x: edge, y: start, w: width, h: end - start });
        };
        let begin: number | undefined;
        for (let i = 0; i + 1 < marks.length; i++) {
          const shown = at((marks[i]! + marks[i + 1]!) / 2);
          if (shown && begin === undefined) begin = marks[i]!;
          if (!shown && begin !== undefined) {
            push(begin, marks[i]!);
            begin = undefined;
          }
        }
        if (begin !== undefined) push(begin, to);
      }
    }
    return { wall, strips };
  });
}
