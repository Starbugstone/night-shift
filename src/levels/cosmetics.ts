// v0.2 helpers & bay: the Saucer Bay catalogue (docs/GDD-15-helpers-and-saucer-bay.md). Visual only: these values
// reach views through `GameContext.saucerLook` and never a sim (tests/flight-cosmetics.test.ts). DOM-free data.
import type { SaucerLook } from '../contracts';

export const COSMETIC_SLOTS = ['paint', 'ornament', 'trail'] as const;
export type CosmeticSlot = (typeof COSMETIC_SLOTS)[number];

/** A hull pattern painted over the base colours. */
export type HullPattern = 'none' | 'chrome' | 'stripes' | 'patches' | 'stars';

/** A painted hull: lit-to-shaded metal, the rim band and an optional pattern. Every colour must be tell-safe. */
export interface HullPalette {
  light: string;
  mid: string;
  dark: string;
  deep: string;
  pattern: HullPattern;
  patternColor: string;
}

/** A trail drawn behind a fast saucer: the stock bars, a row of dots or a scatter of bubbles. */
export type TrailStyle = 'bars' | 'dots' | 'bubbles';

interface Base {
  /** Save id; also the key of `tr().bay.items`. */
  id: string;
  price: number;
}
export interface PaintDef extends Base {
  slot: 'paint';
  /** null: the stock hull art (flight/saucer_top) or its painted fallback. */
  palette: HullPalette | null;
}
export interface OrnamentDef extends Base {
  slot: 'ornament';
  /** Manifest key of the ornament art (drawn at ORNAMENT_SIZE; `paintOrnament` is its fallback). */
  art: string;
}
export interface TrailDef extends Base {
  slot: 'trail';
  style: TrailStyle;
  color: string;
}
export type CosmeticDef = PaintDef | OrnamentDef | TrailDef;

/** The stock items: free, always owned, worn when a slot is empty. Ornaments have no stock item (none worn). */
export const STOCK_PAINT = 'stock_paint';
export const STOCK_TRAIL = 'stock_trail';
export const STOCK_LOOK: Readonly<SaucerLook> = { paint: STOCK_PAINT, ornament: null, trail: STOCK_TRAIL };

/** Logical px of an ornament on the 120 px flight saucer. */
export const ORNAMENT_SIZE = 34;

/**
 * The catalogue, in shelf order per slot. Prices: tests/ui-bay-prices.test.ts holds them against Season 1's
 * measured earnings (a casual season buys a good part, a perfect first pass not everything).
 */
export const COSMETICS: readonly CosmeticDef[] = [
  { id: STOCK_PAINT, slot: 'paint', price: 0, palette: null },
  { id: 'moon_chrome', slot: 'paint', price: 90, palette: { light: '#eef3ff', mid: '#aebcd8', dark: '#6f7f9f', deep: '#404c69', pattern: 'chrome', patternColor: '#ffffff' } },
  { id: 'grape_soda', slot: 'paint', price: 110, palette: { light: '#e2c8ff', mid: '#a57ae6', dark: '#6e48b4', deep: '#3f2674', pattern: 'none', patternColor: '#ffffff' } },
  { id: 'arctic_frost', slot: 'paint', price: 110, palette: { light: '#f4fcff', mid: '#c4e8f6', dark: '#88bdd7', deep: '#4f7f9c', pattern: 'none', patternColor: '#ffffff' } },
  { id: 'racing_stripes', slot: 'paint', price: 140, palette: { light: '#9fe6c6', mid: '#5fae9a', dark: '#3b7a78', deep: '#24525a', pattern: 'stripes', patternColor: '#f4fbff' } },
  { id: 'cow_print', slot: 'paint', price: 160, palette: { light: '#ffffff', mid: '#eceaf4', dark: '#c4c2d6', deep: '#86849e', pattern: 'patches', patternColor: '#2a2433' } },
  { id: 'deep_space', slot: 'paint', price: 190, palette: { light: '#b8afff', mid: '#6d62d4', dark: '#40369a', deep: '#251d60', pattern: 'stars', patternColor: '#ffffff' } },
  { id: 'rubber_duck', slot: 'ornament', price: 70, art: 'flight/ornament_duck' },
  { id: 'fluffy_slipper', slot: 'ornament', price: 80, art: 'flight/ornament_slipper' },
  { id: 'chrome_toaster', slot: 'ornament', price: 100, art: 'flight/ornament_toaster' },
  { id: 'tiny_monolith', slot: 'ornament', price: 130, art: 'flight/ornament_monolith' },
  { id: STOCK_TRAIL, slot: 'trail', price: 0, style: 'bars', color: '#7CFFCB' },
  { id: 'stardust', slot: 'trail', price: 90, style: 'dots', color: '#f4f0ff' },
  { id: 'bubble_wake', slot: 'trail', price: 100, style: 'bubbles', color: '#bfe6ff' },
  { id: 'lavender_ribbon', slot: 'trail', price: 110, style: 'bars', color: '#c8a4ff' },
];

const BY_ID = new Map<string, CosmeticDef>(COSMETICS.map((c) => [c.id, c]));

export function cosmetic(id: string): CosmeticDef | undefined {
  return BY_ID.get(id);
}

/** A catalogue id (of `slot`, when given). */
export function isCosmeticId(id: unknown, slot?: CosmeticSlot): boolean {
  if (typeof id !== 'string') return false;
  const c = BY_ID.get(id);
  return c !== undefined && (slot === undefined || c.slot === slot);
}

export function isStock(id: string): boolean {
  return id === STOCK_PAINT || id === STOCK_TRAIL;
}

export function paintOf(id: string): HullPalette | null {
  const c = BY_ID.get(id);
  return c?.slot === 'paint' ? c.palette : null;
}

export function ornamentOf(id: string | null): OrnamentDef | null {
  const c = id ? BY_ID.get(id) : undefined;
  return c?.slot === 'ornament' ? c : null;
}

export function trailOf(id: string): TrailDef {
  const c = BY_ID.get(id);
  return c?.slot === 'trail' ? c : (BY_ID.get(STOCK_TRAIL) as TrailDef);
}

/** What the saucer wears, from the save's equipped slots (a missing or unknown slot wears stock). */
export function lookOf(cosmetics: { equipped: Partial<Record<CosmeticSlot, string>> }): SaucerLook {
  const e = cosmetics.equipped;
  return {
    paint: isCosmeticId(e.paint, 'paint') ? e.paint! : STOCK_PAINT,
    ornament: isCosmeticId(e.ornament, 'ornament') ? e.ornament! : null,
    trail: isCosmeticId(e.trail, 'trail') ? e.trail! : STOCK_TRAIL,
  };
}

/** Every colour a cosmetic puts on the saucer (the tell-safety guard reads this). */
export function cosmeticColors(c: CosmeticDef): string[] {
  if (c.slot === 'paint') return c.palette ? [c.palette.light, c.palette.mid, c.palette.dark, c.palette.deep, c.palette.patternColor] : [];
  if (c.slot === 'trail') return [c.color];
  return [];
}

/** Sum of every price in the catalogue (stock items are free). */
export const CATALOGUE_TOTAL = COSMETICS.reduce((n, c) => n + c.price, 0);
