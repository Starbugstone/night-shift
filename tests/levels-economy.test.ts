// v0.2 helpers & bay (docs/GDD-15-helpers-and-saucer-bay.md, docs/guides/economy-switch.md; REGRESSIONS G1, G3):
// the economy switch and its save rules. No gameplay upgrade has a price in the helpers economy; upgrades bought in
// the shop economy become helpers switched on, refunded exactly once; switching back and forth, with purchases in
// between, never creates or loses a Glorb and never duplicates an owned item, a helper or a cosmetic.
import { describe, expect, it } from 'vitest';
import type { AidId, UpgradeId } from '../src/contracts';
import { COSMETICS, STOCK_PAINT, STOCK_TRAIL } from '../src/levels/cosmetics';
import {
  ECONOMIES, ECONOMY, HELPERS, UPGRADES, activeAids, buyCosmetic, buyUpgrade, canBuy, canBuyCosmetic, dismissEconomyNote,
  equipCosmetic, setHelper, settleEconomy, unequipSlot, type Economy,
} from '../src/levels/economy';
import { GLORB_CAP, UPGRADE_IDS, cloneSave, defaultSave, validateSave, type SaveData } from '../src/levels/save';
import { suspicionMultiplier } from '../src/flight/sim';

const price = (id: UpgradeId): number => UPGRADES.find((u) => u.id === id)!.price;
const spentOnCosmetics = (s: SaveData): number => s.cosmetics.owned.reduce((n, id) => n + (COSMETICS.find((c) => c.id === id)?.price ?? 0), 0);
const spentOnUpgrades = (s: SaveData): number => s.upgrades.reduce((n, id) => n + price(id), 0);
const unique = (xs: readonly string[]): boolean => new Set(xs).size === xs.length;

/** A tiny seeded generator, so the walk is the same on every run. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('the economy switch', () => {
  it('ships the helpers economy, and both economies are known', () => {
    expect(ECONOMY).toBe('helpers');
    expect([...ECONOMIES].sort()).toEqual(['helpers', 'shop']);
  });

  it('sells no gameplay upgrade for Glorbs in the helpers economy (REGRESSIONS G1)', () => {
    const rich = { ...defaultSave(), glorbs: 999999 };
    for (const id of UPGRADE_IDS) {
      expect(canBuy(rich, id, 'helpers'), id).toBe(false);
      expect(buyUpgrade(rich, id, 'helpers'), id).toBeNull();
      expect(canBuy(rich, id, 'shop'), id).toBe(true);
    }
  });

  it('the Saucer Bay sells nothing that is a gameplay aid', () => {
    const aids: readonly string[] = [...HELPERS.map((h) => h.id), 'hush_flight'] satisfies readonly AidId[];
    for (const c of COSMETICS) expect(aids.includes(c.id), c.id).toBe(false);
  });

  it('helpers are free, off by default, and only the helpers economy applies them', () => {
    expect(defaultSave().helpers).toEqual([]);
    let s = defaultSave();
    for (const h of HELPERS) s = setHelper(s, h.id, true);
    expect(s.glorbs).toBe(0);
    expect([...activeAids(s, 'helpers')].sort()).toEqual(HELPERS.map((h) => h.id).sort());
    expect([...activeAids(s, 'shop')]).toEqual([]);
    s = setHelper(s, 'hush_drive', false);
    expect(s.helpers).not.toContain('hush_drive');
  });

  it('the shop economy applies owned upgrades, Hush Drive with its old flight part', () => {
    const s = { ...defaultSave(), upgrades: ['hush_drive', 'beam_dampener'] as UpgradeId[] };
    expect([...activeAids(s, 'shop')].sort()).toEqual(['beam_dampener', 'hush_drive', 'hush_flight']);
    expect(activeAids(s, 'helpers').has('hush_flight')).toBe(false);
  });
});

describe('save migration between economies', () => {
  it('shop → helpers: owned upgrades are refunded at their price, switched on, and noted once', () => {
    const old = { ...defaultSave(), glorbs: 10, upgrades: ['hush_drive', 'snooze_ray'] as UpgradeId[] };
    const s = settleEconomy(old, 'helpers');
    expect(s.glorbs).toBe(10 + price('hush_drive') + price('snooze_ray'));
    expect(s.upgrades).toEqual([]);
    // G4: Hush Drive's flight half is Lower Town Detection now, switched on with it
    expect([...s.helpers].sort()).toEqual(['hush_drive', 'low_detection', 'snooze_ray']);
    expect(s.economyNote).toEqual({ glorbs: price('hush_drive') + price('snooze_ray'), helpers: ['hush_drive', 'low_detection', 'snooze_ray'] });
    // idempotent: a second load changes nothing (and returns the same save, so nothing is written)
    expect(settleEconomy(s, 'helpers')).toBe(s);
    // the note survives a save round trip until it is read, then it is gone for good
    const stored = validateSave(JSON.parse(JSON.stringify(s)));
    expect(stored.economyNote).toEqual(s.economyNote);
    const read = dismissEconomyNote(stored);
    expect(read.economyNote).toBeUndefined();
    expect(validateSave(JSON.parse(JSON.stringify(read))).economyNote).toBeUndefined();
    expect(read.glorbs).toBe(s.glorbs);
  });

  // REGRESSIONS G4 (council round 8, Fable F8 and Sol F5)
  it('G4: every set of owned upgrades keeps at least its fuse and its room aids, and the note names every helper switched on', () => {
    for (let mask = 1; mask < 1 << UPGRADE_IDS.length; mask++) {
      const owned = UPGRADE_IDS.filter((_, i) => mask & (1 << i));
      const shop = { ...defaultSave(), upgrades: [...owned] };
      const s = settleEconomy(shop, 'helpers');
      const was = activeAids(shop, 'shop');
      const now = activeAids(s, 'helpers');
      // the fuse lasts 1 / multiplier: never shorter than the one the player paid for
      expect(1 / suspicionMultiplier(now), owned.join('+')).toBeGreaterThanOrEqual(1 / suspicionMultiplier(was));
      for (const id of owned) expect(now.has(id), `${owned.join('+')}: ${id}`).toBe(true);
      // every helper the migration switched on is in the note the player reads
      const on = s.helpers.filter((h) => !shop.helpers.includes(h));
      expect([...(s.economyNote?.helpers ?? [])].sort(), owned.join('+')).toEqual([...on].sort());
      expect(validateSave(JSON.parse(JSON.stringify(s))).economyNote, 'the note survives a reload').toEqual(s.economyNote);
    }
  });

  it('G4: at the Glorb cap the note reports what was credited, not the full refund', () => {
    for (const start of [GLORB_CAP, GLORB_CAP - 9, GLORB_CAP - price('hush_drive'), 0]) {
      const old = { ...defaultSave(), glorbs: start, upgrades: ['hush_drive', 'snooze_ray'] as UpgradeId[] };
      const s = settleEconomy(old, 'helpers');
      expect(s.glorbs, `from ${start}`).toBe(Math.min(GLORB_CAP, start + price('hush_drive') + price('snooze_ray')));
      expect(s.economyNote?.glorbs, `from ${start}: the note`).toBe(s.glorbs - start);
    }
    // a note already waiting adds what this load credited
    const waiting = { ...defaultSave(), glorbs: GLORB_CAP - 5, upgrades: ['beam_dampener'] as UpgradeId[], economyNote: { glorbs: 40, helpers: ['hush_drive' as const] } };
    expect(settleEconomy(waiting, 'helpers').economyNote?.glorbs).toBe(45);
  });

  it('helpers → shop: nothing is granted and nothing is charged; helpers wait, switched on, for the way back', () => {
    let s = setHelper(setHelper(defaultSave(), 'beam_dampener', true), 'low_detection', true);
    s = { ...s, glorbs: 40 };
    const shop = settleEconomy(s, 'shop');
    expect(shop).toBe(s);
    expect(shop.upgrades).toEqual([]);
    expect(shop.glorbs).toBe(40);
    expect([...activeAids(shop, 'shop')]).toEqual([]);
    expect([...activeAids(settleEconomy(shop, 'helpers'), 'helpers')].sort()).toEqual(['beam_dampener', 'low_detection']);
  });

  it('a save that switched helpers → shop → helpers with purchases in between pays each refund once', () => {
    let s = { ...defaultSave(), glorbs: 200 };
    s = buyUpgrade(s, 'beam_dampener', 'shop')!;
    expect(s.glorbs).toBe(175);
    s = settleEconomy(s, 'helpers');
    expect(s.glorbs).toBe(200);
    s = settleEconomy(s, 'shop');
    expect(s.glorbs).toBe(200);
    expect(s.upgrades).toEqual([]);
    s = buyUpgrade(buyUpgrade(s, 'beam_dampener', 'shop')!, 'snooze_ray', 'shop')!;
    expect(s.glorbs).toBe(95);
    s = settleEconomy(settleEconomy(s, 'helpers'), 'helpers');
    expect(s.glorbs).toBe(200);
    expect(s.economyNote?.glorbs).toBe(25 + 25 + 80);
    expect(unique(s.helpers)).toBe(true);
  });

  it('a long random walk of switches, purchases and toggles conserves Glorbs and never duplicates anything', () => {
    const r = rng(20261128);
    const pick = <T>(xs: readonly T[]): T => xs[Math.floor(r() * xs.length)]!;
    const earned = 3000;
    let s: SaveData = { ...defaultSave(), glorbs: earned };
    let economy: Economy = 'shop';
    let refunded = 0;
    for (let step = 0; step < 600; step++) {
      const roll = r();
      if (roll < 0.15) {
        economy = pick(ECONOMIES);
        const before = s.glorbs;
        s = settleEconomy(s, economy);
        refunded += s.glorbs - before;
      } else if (roll < 0.45) {
        s = buyUpgrade(s, pick(UPGRADE_IDS), economy) ?? s;
      } else if (roll < 0.6) {
        s = buyCosmetic(s, pick(COSMETICS).id) ?? s;
      } else if (roll < 0.7) {
        s = equipCosmetic(s, pick(COSMETICS).id) ?? s;
      } else if (roll < 0.75) {
        s = unequipSlot(s, pick(['paint', 'ornament', 'trail'] as const));
      } else if (roll < 0.9) {
        const h = pick(HELPERS).id;
        s = setHelper(s, h, !s.helpers.includes(h));
      } else {
        s = dismissEconomyNote(s);
      }
      s = validateSave(JSON.parse(JSON.stringify(s)));
      // every Glorb is in the purse, in an upgrade still owned, or in a cosmetic
      expect(s.glorbs + spentOnUpgrades(s) + spentOnCosmetics(s), `step ${step}`).toBe(earned);
      expect(unique(s.upgrades) && unique(s.helpers) && unique(s.cosmetics.owned), `step ${step}`).toBe(true);
      // once a load settled the helpers economy, nothing gameplay can be bought until the switch goes back to the shop
      if (economy === 'helpers') expect(s.upgrades, `step ${step}`).toEqual([]);
      for (const [slot, id] of Object.entries(s.cosmetics.equipped)) {
        expect(s.cosmetics.owned, `step ${step}: ${slot} wears an owned item`).toContain(id);
      }
      expect(s.cosmetics.owned).not.toContain(STOCK_PAINT);
      expect(s.cosmetics.owned).not.toContain(STOCK_TRAIL);
    }
    expect(refunded).toBeGreaterThan(0);
  });
});

describe('the Saucer Bay', () => {
  it('buys once, wears at once, and can take it off again', () => {
    const paint = COSMETICS.find((c) => c.slot === 'paint' && c.price > 0)!;
    let s = { ...defaultSave(), glorbs: paint.price };
    expect(canBuyCosmetic(s, paint.id)).toBe(true);
    s = buyCosmetic(s, paint.id)!;
    expect(s.glorbs).toBe(0);
    expect(s.cosmetics.owned).toEqual([paint.id]);
    expect(s.cosmetics.equipped.paint).toBe(paint.id);
    expect(buyCosmetic(s, paint.id)).toBeNull();
    s = equipCosmetic(s, STOCK_PAINT)!;
    expect(s.cosmetics.equipped.paint).toBeUndefined();
    s = equipCosmetic(s, paint.id)!;
    s = unequipSlot(s, 'paint');
    expect(s.cosmetics.equipped.paint).toBeUndefined();
    expect(s.cosmetics.owned).toEqual([paint.id]);
  });

  it('cannot wear what it does not own, or buy what it cannot pay for', () => {
    const item = COSMETICS.find((c) => c.price > 0)!;
    const s = { ...defaultSave(), glorbs: item.price - 1 };
    expect(canBuyCosmetic(s, item.id)).toBe(false);
    expect(equipCosmetic(s, item.id)).toBeNull();
  });

  it('a progress reset clears purchases and helpers, keeping sound and language', async () => {
    const { resetSave, hasProgress } = await import('../src/core/reset');
    let s: SaveData = { ...defaultSave(), glorbs: 500, muted: true, lang: 'fr' };
    s = buyCosmetic(s, COSMETICS.find((c) => c.price > 0)!.id)!;
    s = setHelper(s, 'snooze_ray', true);
    expect(hasProgress({ ...s, glorbs: 0 })).toBe(true);
    const fresh = resetSave(s);
    expect(fresh.cosmetics).toEqual({ owned: [], equipped: {} });
    expect(fresh.helpers).toEqual([]);
    expect([fresh.muted, fresh.lang]).toEqual([true, 'fr']);
    expect(cloneSave(fresh)).toEqual(fresh);
  });
});
