// v0.2 helpers & bay: which economy the game runs, the gameplay aids it puts in play, the save migration between
// economies, and the Saucer Bay's buy / equip rules. Pure functions over SaveData (DOM-free).
//
// To switch economies, change ECONOMY below and follow docs/guides/economy-switch.md (tests, docs, release notes).
// Design: docs/GDD-15-helpers-and-saucer-bay.md.
import type { AidId, HelperId, UpgradeId } from '../contracts';
import { en } from '../i18n/en';
import { COSMETIC_SLOTS, cosmetic, isStock, type CosmeticSlot } from './cosmetics';
import { GLORB_CAP, UPGRADE_IDS, cloneSave, type SaveData } from './save';

/**
 * `helpers`: the three gameplay upgrades are free helper toggles in Options (plus Lower Town Detection) and Glorbs buy
 * Saucer Bay cosmetics. `shop`: the old Beam Shop sells the upgrades for Glorbs (the Saucer Bay stays).
 */
export type Economy = 'helpers' | 'shop';
export const ECONOMIES: readonly Economy[] = ['helpers', 'shop'];

/** The one config line: docs/guides/economy-switch.md says what else to run and update when it changes. */
export const ECONOMY: Economy = 'helpers';

// ---------------------------------------------------------------- the shop economy's upgrades

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  desc: string;
  effect: string;
  price: number;
  icon: string;
}

/** The Beam Shop's stock (shop economy). The prices are also what the helpers economy refunds. */
export const UPGRADES: readonly UpgradeDef[] = [
  { id: 'beam_dampener', ...en.shop.upgrades.beam_dampener, price: 25, icon: 'ui/upgrade_dampener' },
  { id: 'hush_drive', ...en.shop.upgrades.hush_drive, price: 35, icon: 'ui/upgrade_hush' },
  { id: 'snooze_ray', ...en.shop.upgrades.snooze_ray, price: 80, icon: 'ui/upgrade_snooze' },
];

/** Upgrades are sold only in the shop economy; in the helpers economy nothing gameplay has a price. */
export function canBuy(save: SaveData, id: UpgradeId, economy: Economy = ECONOMY): boolean {
  const u = UPGRADES.find((x) => x.id === id);
  return economy === 'shop' && !!u && !save.upgrades.includes(id) && save.glorbs >= u.price;
}

export function buyUpgrade(save: SaveData, id: UpgradeId, economy: Economy = ECONOMY): SaveData | null {
  if (!canBuy(save, id, economy)) return null;
  const u = UPGRADES.find((x) => x.id === id)!;
  const next = cloneSave(save);
  next.glorbs -= u.price;
  next.upgrades.push(id);
  return next;
}

// ---------------------------------------------------------------- helpers

/** Where a helper works, shown as a tag on its toggle. */
export type HelperWhere = 'room' | 'flight';

export interface HelperDef {
  id: HelperId;
  where: HelperWhere;
  /** Manifest key of its icon, or null for the primitive one (every draw has a primitive fallback). */
  icon: string | null;
}

export const HELPERS: readonly HelperDef[] = [
  { id: 'beam_dampener', where: 'room', icon: 'ui/upgrade_dampener' },
  { id: 'hush_drive', where: 'room', icon: 'ui/upgrade_hush' },
  { id: 'snooze_ray', where: 'room', icon: 'ui/upgrade_snooze' },
  { id: 'low_detection', where: 'flight', icon: null },
];

/** Lower Town Detection's numbers live with the flight sim (src/flight/sim.ts). */
export { LOW_DETECTION } from '../flight/sim';

/** The aids the sims apply for this save: helpers that are on, or the upgrades owned in the shop economy. */
export function activeAids(save: Pick<SaveData, 'helpers' | 'upgrades'>, economy: Economy = ECONOMY): Set<AidId> {
  const out = new Set<AidId>();
  if (economy === 'helpers') {
    for (const h of save.helpers) out.add(h);
  } else {
    for (const u of save.upgrades) out.add(u);
    // the old Hush Drive also stretched the flight fuse (1.0 → 1.25 s); the helpers economy hands that to Lower Town Detection
    if (save.upgrades.includes('hush_drive')) out.add('hush_flight');
  }
  return out;
}

/** Every aid one economy can put in play at once (the all-helpers-on beeline guard flies with these). */
export function allAids(economy: Economy): Set<AidId> {
  return economy === 'helpers'
    ? activeAids({ helpers: HELPERS.map((h) => h.id), upgrades: [] }, 'helpers')
    : activeAids({ helpers: [], upgrades: [...UPGRADE_IDS] }, 'shop');
}

/** Switch one helper on or off (a setting). */
export function setHelper(save: SaveData, id: HelperId, on: boolean): SaveData {
  const helpers = save.helpers.filter((h) => h !== id);
  if (on) helpers.push(id);
  return { ...save, helpers: HELPERS.map((h) => h.id).filter((h) => helpers.includes(h)) };
}

// ---------------------------------------------------------------- migration between economies

/**
 * Run on every load; idempotent. Helpers economy: every upgrade bought in the shop economy is refunded at its shop
 * price, leaves `upgrades` and has its helper switched on; the refund is added to a note the player reads once.
 * Shop economy: nothing changes (helpers stay stored but do nothing; nothing is granted or charged).
 * No double pay: only a purchase puts an upgrade in `upgrades`, and its refund takes it out.
 */
export function settleEconomy(save: SaveData, economy: Economy = ECONOMY): SaveData {
  if (economy !== 'helpers' || save.upgrades.length === 0) return save;
  const next = cloneSave(save);
  let refund = 0;
  const switched: HelperId[] = [];
  const switchOn = (id: HelperId): void => {
    switched.push(id);
    if (!next.helpers.includes(id)) next.helpers.push(id);
  };
  for (const id of save.upgrades) {
    const u = UPGRADES.find((x) => x.id === id);
    if (!u) continue;
    refund += u.price;
    switchOn(id);
    // v4 council R8 (Fable F8): the old Hush Drive also stretched the flight fuse (1.0 → 1.25 s). That half is Lower
    // Town Detection now, so its owner gets that switched on too and loses no fuse (REGRESSIONS G4).
    if (id === 'hush_drive' && !save.helpers.includes('low_detection')) switchOn('low_detection');
  }
  next.helpers = HELPERS.map((h) => h.id).filter((h) => next.helpers.includes(h));
  next.upgrades = [];
  // the note reports what was credited: at the Glorb cap, less than the full refund (G4)
  const before = next.glorbs;
  next.glorbs = Math.min(GLORB_CAP, next.glorbs + refund);
  const prior = next.economyNote;
  next.economyNote = {
    glorbs: Math.min(GLORB_CAP, (prior?.glorbs ?? 0) + next.glorbs - before),
    helpers: [...new Set([...(prior?.helpers ?? []), ...switched])],
  };
  return next;
}

/** The player read the refund note. */
export function dismissEconomyNote(save: SaveData): SaveData {
  if (!save.economyNote) return save;
  const next = { ...save };
  delete next.economyNote;
  return next;
}

// ---------------------------------------------------------------- Saucer Bay

export function ownsCosmetic(save: SaveData, id: string): boolean {
  return isStock(id) || save.cosmetics.owned.includes(id);
}

export function canBuyCosmetic(save: SaveData, id: string): boolean {
  const c = cosmetic(id);
  return !!c && !ownsCosmetic(save, id) && save.glorbs >= c.price;
}

/** Buy and wear it at once (the bay previews it already, so the purchase keeps what the player sees). */
export function buyCosmetic(save: SaveData, id: string): SaveData | null {
  if (!canBuyCosmetic(save, id)) return null;
  const c = cosmetic(id)!;
  const next = cloneSave(save);
  next.glorbs -= c.price;
  next.cosmetics.owned.push(id);
  next.cosmetics.equipped[c.slot] = id;
  return next;
}

/** Wear an owned cosmetic in its slot; wearing a stock item empties the slot. */
export function equipCosmetic(save: SaveData, id: string): SaveData | null {
  const c = cosmetic(id);
  if (!c || !ownsCosmetic(save, id)) return null;
  const next = cloneSave(save);
  if (isStock(id)) delete next.cosmetics.equipped[c.slot];
  else next.cosmetics.equipped[c.slot] = id;
  return next;
}

/** Take off whatever the slot wears (back to stock, or no ornament). */
export function unequipSlot(save: SaveData, slot: CosmeticSlot): SaveData {
  if (save.cosmetics.equipped[slot] === undefined) return save;
  const next = cloneSave(save);
  delete next.cosmetics.equipped[slot];
  return next;
}

export function wornIn(save: SaveData, slot: CosmeticSlot): string | undefined {
  return save.cosmetics.equipped[slot];
}

export { COSMETIC_SLOTS };
