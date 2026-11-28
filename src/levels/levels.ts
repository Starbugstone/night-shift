import type { AbductRules, RoomId } from '../contracts';
// v4 Birch Lane
import { BIRCH_BAKERY } from './deep-birch-bakery';
import { BIRCH_NEIGHBOURS } from './deep-birch-neighbours';
import { LEVEL3, LEVEL4 } from './deep-levels';
import { LEVEL5 } from './deep-pier'; // L5 pier code
// L6 clinic code
import { LEVEL6 } from './deep-clinic';
// v4 L8
import { LEVEL8 } from './deep-monolith';
// v4 L9 1955
import { LEVEL9 } from './deep-1955';
// v4 1122
import { LEVEL10 } from './deep-grail';
// v4 1953
import { LEVEL11 } from './deep-1953';
// v4 2199
import { LEVEL12 } from './deep-2199';
// L7 cruise code
import { LEVEL7 } from './deep-ship';
import type { DeepLevelDef, LevelDef, TutorialLevelDef } from './types';
import { TRAINING_FARM, TRAINING_TOWN, trainingLevel } from './training'; // engine merge (F5)

/** Room rules of a shift that plays the deep way: waking the specimen fails the room, hard bumps count. */
export const DEEP_RULES: AbductRules = { wakeFails: true, hard: true };

export const LEVELS: readonly LevelDef[] = [
  // engine merge (F5): the training shifts are deep-map data (src/levels/training.ts); until F6 they fly the tutorial form
  trainingLevel(TRAINING_FARM),
  trainingLevel(TRAINING_TOWN),
  // v4 Birch Lane
  BIRCH_BAKERY,
  BIRCH_NEIGHBOURS,
  LEVEL3,
  LEVEL4,
  // v3: L5 (pier code), L6 (clinic code), L7 (cruise code) register here, in that order
  // L5 pier code
  LEVEL5,
  // L6 clinic code
  LEVEL6,
  // L7 cruise code
  LEVEL7,
  // v4 L8
  LEVEL8,
  // v4 L9 1955
  LEVEL9,
  // v4 1122
  LEVEL10,
  // v4 1953
  LEVEL11,
  // v4 2199
  LEVEL12,
];

export function workOrderNumber(id: string, order: readonly { id: string }[] = LEVELS): number {
  return order.findIndex(level => level.id === id) + 1;
}

export function formatOrderNumber(num: number): string {
  return String(num).padStart(4, '0');
}

export function isDeep(l: LevelDef): l is DeepLevelDef {
  return l.kind === 'deep';
}

export function isTutorial(l: LevelDef): l is TutorialLevelDef {
  return l.kind === 'tutorial';
}

export const ROOM_IDS: readonly RoomId[] = [
  'farm_window',
  'farm_chimney',
  'laundry_skylight',
  'laundry_loading',
  // v4 Birch Lane
  'mabel_stockroom', 'mabel_vent', 'nora_side', 'nora_loft', 'len_workshop', 'len_skylight',
  'dave_roof',
  'dave_patio',
  'barb_chimney',
  'barb_backdoor',
  'gary_skylight',
  'gary_garagedoor',
  'nigel_skylight',
  'nigel_loading',
  'kev_vent',
  'kev_fireescape',
  'mayor_clocktower',
  'mayor_elevator',
  // L5 pier code
  'bubbles_roof',
  'bubbles_tunnel',
  'pete_gallery',
  'pete_slipway',
  'sal_loft',
  'sal_dock',
  // L6 clinic code
  'hank_front',
  'hank_rear',
  'osei_helipad',
  'osei_pharmacy',
  'pemberton_window',
  'pemberton_chute',
  // L7 cruise code
  'captain_mast',
  'captain_funnel',
  'marco_skylight',
  'marco_promenade',
  'greg_awning',
  'greg_cabin',
  // v4 L8
  'echo_appeal',
  // v4 L9 1955
  'artie_garden', 'artie_bath', 'penny_service', 'penny_loft', 'moe_returns', 'moe_vent',
  'inventor_balcony', 'inventor_service', 'bully_transom', 'bully_kitchen', 'band_hatch', 'band_canopy',
  // v4 1122
  'rodney_flap', 'rodney_loft', 'black_knight_arch', 'black_knight_loft', 'tom_stair', 'tom_smoke',
  // v4 1953
  'forester_kitchen', 'forester_attic', 'van_bell_staff', 'van_bell_vent', 'collier_vestry', 'collier_bell',
];

export function isRoomId(s: string): s is RoomId {
  return (ROOM_IDS as readonly string[]).includes(s);
}

/** The rules every room of a level runs under (the Field Check keeps its own, FIELD_CHECK_RULES). */
export function roomRulesOf(l: LevelDef): AbductRules {
  return l.roomRules ?? DEEP_RULES;
}

/** Specimens a level asks for: its targets (one on a single-target map). */
export function targetCount(l: LevelDef): number {
  return isDeep(l) ? l.map.targets.length : 1;
}

/**
 * The specimens a level asks for, as the shift screens show them: the map's targets, or the one specimen of a training
 * map (until docs/ENGINE-MERGE.md F5 gives it `map.targets`).
 */
export function shiftTargets(l: LevelDef): readonly { readonly short: string; readonly head?: string }[] {
  return isDeep(l) ? l.map.targets : [{ short: l.human, head: l.mugshot }];
}

/** Active interior routes. Outdoor pickups have no room entry. */
export function levelRooms(l: LevelDef): RoomId[] {
  return isDeep(l) ? l.map.targets.flatMap((t) => t.entries.map((e) => e.roomId)) : l.map.entries.map((e) => e.roomId);
}

export function levelIndexForRoom(room: RoomId): number {
  const i = LEVELS.findIndex((l) => levelRooms(l).includes(room));
  return i < 0 ? 0 : i;
}

/** Deep levels: which target (0..2) and entry (0..1) a route belongs to. */
export function deepSlot(l: DeepLevelDef, room: RoomId): { target: number; entry: number } | null {
  for (const [target, building] of l.map.targets.entries()) {
    const entry = building.entries.findIndex(e => e.roomId === room);
    if (entry >= 0) return { target, entry };
  }
  return null;
}

/** Route label ("Window", "Roof hatch"...) for a room in any level. */
export function routeName(room: RoomId): string {
  for (const l of LEVELS) {
    const entries = isDeep(l) ? l.map.targets.flatMap((t) => t.entries) : l.map.entries;
    const e = entries.find((x) => x.roomId === room);
    if (e) return e.route;
  }
  return '—';
}
