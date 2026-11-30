// Stars, Glorbs, ranks, unlocks and upgrades. Pure functions over SaveData.
import type { AidId, MapCollectibleId, RoomId } from '../contracts';
import { ROOMS } from '../abduct/rooms';
import { LEVELS, isRoomId, targetCount } from './levels';
import { cloneSave, isSpecimenId, type LevelId, type SaveData, type Stars } from './save';
import type { DeepTarget, EntryDef, LevelDef } from './types';
import { en } from '../i18n/en';

/** Stars a level can award: three, plus the town pickup star where the map has a pickup. */
export function levelStarCount(l: LevelDef): number {
  return l.map.collectible ? 4 : 3;
}

/** Pay multiplier of a level without its own `payMult` (the training shifts pay ×1). */
export const DEEP_PAY_MULT = 2;

/** Glorbs paid for a delivered run, before stars. */
export const DELIVERY_PAY = 5;
/** Paid once, the first time a star is earned on a level. */
export const NEW_STAR_PAY = 10;
/** Paid for re-earning a star you already had. */
export const REPEAT_STAR_PAY = 2;


export function countStars(s: Stars): number {
  return s.reduce((n, on) => n + (on ? 1 : 0), 0);
}

export function totalStars(save: SaveData): number {
  let n = 0;
  for (const l of LEVELS) n += countStars(save.levels[l.id].stars);
  return n;
}

export const MAX_STARS = LEVELS.reduce((n, l) => n + levelStarCount(l), 0);

export interface Rank {
  title: string;
  minStars: number;
  flavour: string;
}

/**
 * Thresholds; titles and flavour are the English ones from src/i18n (shown via tr().ranks[i]).
 * v0.2: spread over the 55 stars, so a perfect run is promoted every one or two orders and reaches the
 * top rank only on the last orders (tests/levels-progress-ranks.test.ts walks the journeys).
 */
const RANK_STARS = [0, 3, 7, 12, 18, 25, 32, 41, 50] as const;
export const RANKS: readonly Rank[] = RANK_STARS.map((minStars, i) => ({ ...en.ranks[i]!, minStars }));

export function rankFor(stars: number): Rank {
  let r = RANKS[0]!;
  for (const k of RANKS) if (stars >= k.minStars) r = k;
  return r;
}

export function nextRank(stars: number): Rank | null {
  for (const k of RANKS) if (k.minStars > stars) return k;
  return null;
}

export function runReward(prev: Stars, earned: Stars, mult = 1): { glorbs: number; newStars: number } {
  if (!earned[0]) return { glorbs: 0, newStars: 0 };
  let glorbs = DELIVERY_PAY * mult;
  let newStars = 0;
  for (let i = 0; i < earned.length; i++) {
    if (!earned[i]) continue;
    if (prev[i]) glorbs += REPEAT_STAR_PAY * mult;
    else {
      glorbs += NEW_STAR_PAY * mult;
      newStars++;
    }
  }
  return { glorbs, newStars };
}

/** What a finished deep shift looked like (from the runner). */
export interface DeepSummary {
  /** Completed targets. A time-trial troop counts when it reaches its quota. */
  delivered: number;
  /** Seconds of shift used (= sunrise budget when the sun came up). */
  elapsedSec: number;
  spotted: number;
  failedAbductions: number;
  /** Delivered specimens that woke on the way out (the Still asleep star). Default 0. */
  woke?: number;
  sunrise: boolean;
  mapCollectible?: MapCollectibleId;
  /** v4 trophy room: souvenirs taken home this shift. */
  trophies?: readonly TrophyFind[];
  /** v4 specimens: specimens delivered this shift. */
  specimens?: readonly SpecimenFind[];
}

/** A souvenir taken home: the item id (its English name) and the route it came from. */
export interface TrophyFind {
  item: string;
  room: RoomId;
}

/** v4 specimens: a delivered specimen id (`Human`) and the route it came from (omitted for outdoor troop pickups). */
export interface SpecimenFind {
  id: string;
  room?: RoomId;
}

/**
 * The one star rule (docs/ENGINE-MERGE.md R1): every specimen delivered before the deadline; star 2 from the level's
 * `secondStar`; Night owl inside the elapsed par, or with the level's margin left before the deadline; the town
 * pickup taken on a delivered shift.
 */
export function computeStars(level: LevelDef, r: DeepSummary): Stars {
  const all = r.delivered >= targetCount(level) && !r.sunrise;
  const pickup = level.map.collectible?.id;
  const second = level.secondStar === 'asleep' ? (r.woke ?? 0) === 0
    : r.spotted === 0 && (level.id === 'level8' || r.failedAbductions === 0);
  const nightOwl = level.elapsedParSec !== undefined ? r.elapsedSec <= level.elapsedParSec
    : level.budgetSec - r.elapsedSec >= level.parMarginSec;
  return [all, all && second, all && nightOwl, all && pickup !== undefined && r.mapCollectible === pickup];
}

/** v4 trophy room: put this run's souvenirs on the shelf (first find keeps its route and report number). */
export function recordTrophies(save: SaveData, finds: readonly TrophyFind[]): void {
  for (const { item, room } of finds) {
    if (!Object.hasOwn(en.items, item)) continue;
    const entry = save.trophies[item];
    if (entry) entry.count += 1;
    else save.trophies[item] = { count: 1, room, first: save.reports };
  }
}

/** v4 specimens: log each delivered specimen; roll a cosmetic Bureau probe (~50%) on every delivery. */
export function recordSpecimens(
  save: SaveData,
  finds: readonly SpecimenFind[],
  rng: () => number = Math.random,
): void {
  for (const { id, room } of finds) {
    if (!isSpecimenId(id)) continue;
    if (room !== undefined && !isRoomId(room)) continue;
    const hit = rng() < 0.5 ? 1 : 0;
    const entry = save.specimens[id];
    if (entry) {
      entry.count += 1;
      entry.probes += hit;
      entry.probed = entry.probes > 0;
    } else {
      save.specimens[id] = {
        count: 1,
        ...(room ? { room } : {}),
        first: save.reports,
        probed: hit > 0,
        probes: hit,
      };
    }
  }
}

/** v4 specimens: the specimen a deep target delivers (its route's `human`, or its head art for outdoor pickups). */
export function specimenForTarget(target: DeepTarget<EntryDef[]>): string | null {
  for (const e of target.entries) {
    const room = ROOMS[e.roomId];
    if (room) return room.human;
  }
  const head = target.head ?? `human/${target.short.toLowerCase()}_head`;
  const m = /^human\/(.+)_head$/.exec(head);
  return m ? m[1]! : null;
}

/**
 * v4 specimens: saves from before the Specimen Archive hold no specimens, though their trophies and
 * delivered levels prove who was abducted. Fill the archive once from that evidence (only while it is
 * empty, so it never touches a live archive). The probe stamp is fixed per specimen so reloads agree.
 */
export function backfillSpecimens(save: SaveData): void {
  if (Object.keys(save.specimens).length > 0) return;
  const add = (id: string | null, room: RoomId | undefined, first: number): void => {
    if (!id || !isSpecimenId(id) || save.specimens[id]) return;
    let h = 0;
    for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const probed = h % 2 === 0;
    save.specimens[id] = { count: 1, ...(room ? { room } : {}), first, probed, probes: probed ? 1 : 0 };
  };
  for (const { room, first } of Object.values(save.trophies)) add(ROOMS[room]?.human ?? null, room, first);
  for (const lv of LEVELS) {
    if (!save.levels[lv.id].delivered) continue;
    for (const t of lv.map.targets) add(specimenForTarget(t), t.entries[0]?.roomId, 0);
  }
}

interface DispatchOrder {
  id: string;
  requires?: readonly string[];
}

const BRIDGE_ORDERS = new Set(['birch_bakery', 'birch_neighbours']);

export function dispatchRequirements<Id extends string>(
  order: readonly { id: Id; requires?: readonly Id[] }[], index: number,
): readonly Id[] {
  return order[index]?.requires ?? (index > 0 ? [order[index - 1]!.id] : []);
}

/**
 * Preprod's "open all levels" switch (user, 2026-11-30): opt-in testing, off by default. Session only: never in the
 * save, cleared on every boot (`Game`), and only `Game.setOpenAllLevels` sets it, on the preprod build alone (Options
 * shows it there). It opens levels through `isLevelUnlocked` below, so every route and the trophy room follow it.
 */
let preprodOpenAll = false;
export function setPreprodOpenAll(on: boolean): void {
  preprodOpenAll = on;
}
export function preprodOpenAllOn(): boolean {
  return preprodOpenAll;
}

/**
 * Hard rule (user, 2026-11-29): levels unlock in order. The one unlock check every route into a level uses
 * (Work Orders, the trophy room's "Go get it", Next on a report, deep links). A level is open when it is the
 * first, when the player already delivered it (an out-of-order clear from an older build is never taken
 * away), or when the order before it is delivered (`requires`: the era branch, both eras after Crest Valley).
 * No build, path or save flag opens more: the preprod deploy used to open every level (REGRESSIONS C27). Only
 * preprod's opt-in, session-only "open all levels" switch does, and it is off until a tester turns it on.
 * `allUnlocked` is the dev/e2e fixture `?unlock=1`, set only in a TEST_FIXTURES build (`src/core/game.ts`).
 * `tests/levels-unlock-order.test.ts` walks every level in `LEVELS`.
 */
export function isLevelUnlocked(save: SaveData, index: number, order: readonly DispatchOrder[] = LEVELS): boolean {
  const level = order[index];
  if (!level) return false;
  if (preprodOpenAll || save.allUnlocked || save.levels[level.id]?.delivered) return true;
  return dispatchRequirements(order, index).every(id => save.levels[id]?.delivered);
}

/** `isLevelUnlocked` by level id (false for an id outside the season). */
export function isLevelIdUnlocked(save: SaveData, levelId: string): boolean {
  return isLevelUnlocked(save, LEVELS.findIndex(level => level.id === levelId));
}

export function nextDispatchIndex(save: SaveData, order: readonly DispatchOrder[] = LEVELS): number {
  const available = (level: DispatchOrder, i: number) => !save.levels[level.id]?.delivered && isLevelUnlocked(save, i, order);
  // Keep a veteran's forward dispatch ahead of optional catch-up shifts.
  if (save.bridgeAccess && order.some(level => BRIDGE_ORDERS.has(level.id))) {
    const lastClear = order.reduce((last, level, i) => save.levels[level.id]?.delivered ? i : last, -1);
    const maple = order.findIndex(level => level.id === 'level3');
    if (maple >= 0 && lastClear >= maple) {
      const forward = order.findIndex((level, i) => i > lastClear && available(level, i));
      if (forward >= 0) return forward;
      const branch = order.findIndex((level, i) => level.requires && available(level, i));
      if (branch >= 0) return branch;
    }
  }
  return order.findIndex(available);
}

/**
 * Season flow (user, 2026-11-28, hard rule): where a delivered shift continues. The report's Next and the story film
 * that follows a first delivery both go straight to this level's memo, as every Grimsby shift always did: the next
 * order still to deliver after this one, else one left behind (1122 after 1953 while 2199 waits), else the next order
 * on a replay. The eras stay free to play in either order from Work Orders. Null at the end of the season: the
 * last order in `order` always ends at Work Orders, even with an order left behind (a veteran save that never flew
 * Birch Lane used to get Mabel's memo after the finale film, REGRESSIONS C28).
 * `tests/levels-season-flow.test.ts` walks the whole season through it.
 */
export function continueIndex(save: SaveData, levelIndex: number, order: readonly DispatchOrder[] = LEVELS): number | null {
  if (levelIndex >= order.length - 1) return null;
  const open = (i: number) => i >= 0 && i < order.length && isLevelUnlocked(save, i, order);
  const fresh = (i: number) => open(i) && !save.levels[order[i]!.id]?.delivered;
  // the next order still to deliver, in season order (1953 flown before 1122 goes on to 2199 once both are in)
  const ahead = order.findIndex((_, i) => i > levelIndex && fresh(i));
  if (ahead >= 0) return ahead;
  // an open order left behind (1122 after 1953 while 2199 waits for both)
  const behind = nextDispatchIndex(save, order);
  if (behind >= 0 && behind !== levelIndex) return behind;
  // everything open is delivered: a replay walks on to the next order, the finale ends at Work Orders
  return open(levelIndex + 1) ? levelIndex + 1 : null;
}

export interface RunOutcome {
  save: SaveData;
  stars: Stars;
  /** Stars on this level that were new this run. */
  newStarFlags: Stars;
  glorbs: number;
  rankBefore: Rank;
  rankAfter: Rank;
  /** Next level became playable because of this run. */
  unlockedNext: boolean;
}

/** Apply a finished shift (delivered, sunrise, or out of the night) to a copy of the save. */
export function applyDeepRun(save: SaveData, levelId: LevelId, r: DeepSummary, rng: () => number = Math.random): RunOutcome {
  const level = LEVELS.find((l) => l.id === levelId)!;
  return applyStars(save, levelId, computeStars(level, r), r.elapsedSec, level.payMult ?? DEEP_PAY_MULT, r.mapCollectible, r.trophies ?? [], r.specimens ?? [], rng);
}

function applyStars(
  save: SaveData,
  levelId: LevelId,
  stars: Stars,
  timeSec: number,
  payMult: number,
  mapCollectible?: MapCollectibleId,
  finds: readonly TrophyFind[] = [],
  specimens: readonly SpecimenFind[] = [],
  rng: () => number = Math.random,
): RunOutcome {
  const idx = LEVELS.findIndex((l) => l.id === levelId);
  const next = cloneSave(save);
  recordTrophies(next, finds);
  recordSpecimens(next, specimens, rng);
  const lv = next.levels[levelId];
  if (mapCollectible && LEVELS[idx]?.map.collectible?.id === mapCollectible) lv.mapCollectible = mapCollectible;
  const prev: Stars = [...lv.stars];
  const before = rankFor(totalStars(save));
  const reward = runReward(prev, stars, payMult);
  lv.stars = [prev[0] || stars[0], prev[1] || stars[1], prev[2] || stars[2], prev[3] || stars[3]];
  lv.attempts += 1;
  if (stars[0]) {
    lv.delivered = true;
    lv.bestTimeSec = lv.bestTimeSec === null ? timeSec : Math.min(lv.bestTimeSec, timeSec);
  }
  next.glorbs += reward.glorbs;
  next.reports += 1;
  return {
    save: next,
    stars,
    newStarFlags: [stars[0] && !prev[0], stars[1] && !prev[1], stars[2] && !prev[2], stars[3] && !prev[3]],
    glorbs: reward.glorbs,
    rankBefore: before,
    rankAfter: rankFor(totalStars(next)),
    unlockedNext: stars[0] && LEVELS.some((_, i) => !isLevelUnlocked(save, i) && isLevelUnlocked(next, i)),
  };
}

// v0.2 helpers & bay: the upgrade table, prices and purchase path moved to src/levels/economy.ts (the shop economy).
export { UPGRADES, buyUpgrade, canBuy, type UpgradeDef } from './economy';

/** Hush Drive: wake meters fill this much slower (flight suspicion: see suspicionMultiplier). */
export function meterMultiplier(upgrades: ReadonlySet<AidId>): number {
  return upgrades.has('hush_drive') ? 0.75 : 1;
}
