import { ROOMS } from '../abduct/rooms';
import type { MapCollectibleId, RoomId, Vec2 } from '../contracts';
import { deepSlot, LEVELS, levelRooms } from '../levels/levels';
import type { EntryDef, LevelDef } from '../levels/types';
import type { TrophySlot, TownTrophySlot } from '../ui/trophy-data';
import { pickupRingR } from './pickup-look';
import { PICKUP_SIZE } from './pickup-rig';
import { RING_R } from './sim';

export type HuntTarget =
  | { kind: 'souvenir'; room: RoomId; itemId: string }
  | { kind: 'town'; id: MapCollectibleId };

export function trophyHunt(slot: TrophySlot | TownTrophySlot, playable: (index: number) => boolean) {
  if ('rooms' in slot) {
    for (const room of slot.rooms) {
      const index = LEVELS.findIndex(level => levelRooms(level).includes(room));
      if (index >= 0 && playable(index)) {
        const target: HuntTarget = { kind: 'souvenir', room, itemId: slot.itemId };
        return { index, target };
      }
    }
    return null;
  }
  const index = LEVELS.findIndex(level => level.id === slot.levelId && level.map.collectible?.id === slot.id);
  if (index < 0 || !playable(index)) return null;
  const target: HuntTarget = { kind: 'town', id: slot.id };
  return { index, target };
}

export function huntEntry(level: LevelDef, hunt: HuntTarget | undefined): Vec2 | undefined {
  if (hunt?.kind !== 'souvenir') return;
  if (level.kind !== 'deep') return level.map.entries.find(entry => entry.roomId === hunt.room);
  const slot = deepSlot(level, hunt.room);
  if (slot) return level.map.targets[slot.target]?.entries[slot.entry];
}

export function huntPickup(
  hunt: HuntTarget | undefined,
  pickup: { def: { id: MapCollectibleId }; available: boolean; position: Vec2 } | null | undefined,
): Vec2 | undefined {
  if (hunt?.kind === 'town' && pickup?.available && pickup.def.id === hunt.id) return pickup.position;
}

/**
 * The hunt marker (docs/REGRESSIONS.md F19): the entry ring of the room that holds the hunted souvenir glitters, and a
 * paper badge beside it shows the souvenir. A hunted town pickup glitters itself: it is its own picture.
 */
export const HUNT_BADGE = {
  /** The badge's disc, and the paper face inside its mint rim. */
  r: 44,
  face: 38,
  /**
   * The souvenir's art fits this square and this circle: a long or tall souvenir (a marrow, a bell clapper) reaches over
   * the mint rim to the disc's edge, so it is drawn as big as the badge allows; nothing reaches past the disc.
   */
  art: 80,
  artR: 44,
  /**
   * Badge centre to ring centre: the badge never covers the ring's lock arc, which reaches RING_R + 15
   * (`EntryRingView`), and leaves 2 px of air.
   */
  reach: RING_R + 15 + 2 + 44,
  /** How far the badge bobs (px, each way). */
  bob: 2.5,
  /** Air a route pill keeps from the badge (as from a ring: RING_CLEAR is RING_R + 8). */
  air: 6,
} as const;

export interface HuntMark {
  readonly kind: HuntTarget['kind'];
  /** The glints sit on a circle of this radius round the marked spot: the entry ring's rim, or the pickup's lock ring. */
  readonly r: number;
  /** A souvenir's art (the room item's sprite: its trophy-room picture). Null for a town pickup. */
  readonly art: { readonly key: string; readonly w: number; readonly h: number } | null;
  /** A souvenir's badge centre, from the ring's centre. */
  readonly dx: number;
  readonly dy: number;
}

/** Whether the badge at world (x, y) comes within `clear` px of the segment a–b. */
function nearLine(x: number, y: number, ax: number, ay: number, bx: number, by: number, clear: number): boolean {
  const vx = bx - ax, vy = by - ay;
  const len = vx * vx + vy * vy;
  const u = len > 0 ? Math.min(1, Math.max(0, ((x - ax) * vx + (y - ay) * vy) / len)) : 0;
  const dx = ax + vx * u - x, dy = ay + vy * u - y;
  return dx * dx + dy * dy < clear * clear;
}

/**
 * Where the badge of the ring at `entry` sits, written into `out` as an offset from the ring's centre. Beside the ring
 * first (its route pill lives above or below it), then on the side its pill is not on, then on the pill's side: the first
 * spot inside the map that keeps off every other entry ring and its lock arc, the level's town pickup and every fixed
 * solid line (power lines, tram wires, bunting). A ring with no such spot keeps the first one.
 */
export function huntBadgeSpot(level: LevelDef, entry: EntryDef, out: { dx: number; dy: number }): void {
  const { r, reach } = HUNT_BADGE;
  const map = level.map;
  const below = entry.labelSide === 'above' ? 1 : -1;
  out.dx = reach;
  out.dy = 0;
  for (let k = 0; k < 4; k++) {
    const dx = k === 0 ? reach : k === 1 ? -reach : 0;
    const dy = k === 2 ? below * reach : k === 3 ? -below * reach : 0;
    const x = entry.x + dx, y = entry.y + dy;
    if (x - r < 8 || x + r > map.w - 8 || y - r < 8 || y + r > map.h - 8) continue;
    let free = true;
    if (level.kind === 'deep') {
      for (const target of level.map.targets) {
        for (const e of target.entries) if (e !== entry && Math.hypot(e.x - x, e.y - y) < RING_R + 15 + 2 + r) free = false;
      }
      for (const d of level.map.hazards) if (d.type === 'wire' && nearLine(x, y, d.ax, d.ay, d.bx, d.by, r + 16)) free = false;
    } else {
      for (const e of level.map.entries) if (e !== entry && Math.hypot(e.x - x, e.y - y) < RING_R + 15 + 2 + r) free = false;
      for (const l of level.map.powerLines) if (nearLine(x, y, l.ax, l.ay, l.bx, l.by, r + 16)) free = false;
    }
    const pickup = map.collectible;
    if (pickup) {
      const [w, h] = PICKUP_SIZE[pickup.id];
      if (Math.abs(pickup.x - x) < w / 2 + 8 + r && Math.abs(pickup.y - y) < h / 2 + 8 + r) free = false;
    }
    if (!free) continue;
    out.dx = dx;
    out.dy = dy;
    return;
  }
}

/** What the hunt marker of `hunt` shows on `level`, or null when this level has nothing to mark. */
export function huntMark(level: LevelDef, hunt: HuntTarget | undefined): HuntMark | null {
  if (!hunt) return null;
  if (hunt.kind === 'town') {
    const pickup = level.map.collectible;
    if (pickup?.id !== hunt.id) return null;
    const [w, h] = PICKUP_SIZE[hunt.id];
    return { kind: 'town', r: pickupRingR(w, h), art: null, dx: 0, dy: 0 };
  }
  const entries = level.kind === 'deep' ? level.map.targets.flatMap(target => target.entries) : level.map.entries;
  const entry = entries.find(e => e.roomId === hunt.room);
  const room = ROOMS[hunt.room];
  if (!entry || !room) return null;
  const spot = { dx: 0, dy: 0 };
  huntBadgeSpot(level, entry, spot);
  const { key, w, h } = room.item.sprite;
  return { kind: 'souvenir', r: RING_R, art: { key, w, h }, dx: spot.dx, dy: spot.dy };
}
