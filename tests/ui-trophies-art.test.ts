// Souvenir pictures (docs/GDD-9-trophy-room.md, docs/REGRESSIONS.md F21). A souvenir is shown by its art on the trophy
// shelf, on its exhibit card and on the hunt badge, so:
// 1. Each souvenir has a picture of its own. Three slippers and seven mugs once shared `room/slipper` and
//    `room/coffee_mug`, so ten shelf slots and hunt badges showed two pictures. Two souvenirs may share art only when
//    SHARED_ART says why.
// 2. Each souvenir's painted fallback (shown when its SVG does not load) is a drawing of that thing. Thirteen
//    souvenirs (Birch Lane, the hospital sock, 1953) fell through to the placeholder box, which is also what their
//    unfound silhouette was cut from.
// Walks every room in ROOMS (swaps applied) and the Field Check room, never a list of items.
import './pixi-headless';
import { describe, expect, it } from 'vitest';
import { ART } from '../src/art-manifest';
import { ROOMS } from '../src/abduct/rooms';
import type { Room } from '../src/abduct/rooms/layout';
import { FIELD_CHECK_ROOM } from '../src/levels/field-check';
import { buildSpecimenCatalog, buildTrophyCatalog } from '../src/ui/trophy-data';
import { SpecimenFigure } from '../src/ui/views/specimen-figure';
import { paintTrophyFallback } from '../src/ui/views/trophy-art';
import art from 'virtual:night-shift-art';

it('blinks every archive portrait with only the eyes changing, including on the shelf', () => {
  const eyes = /<g id="eyes">.*?<\/g>/;
  for (const slot of buildSpecimenCatalog().flatMap(section => section.slots)) {
    const awake = slot.headKey + '_awake';
    const blink = slot.headKey + '_blink';
    const open = art[awake]!;
    const shut = art[blink]!;
    expect(open, awake).toMatch(eyes);
    expect(shut, blink).toMatch(eyes);
    expect(shut, slot.id).not.toBe(open);
    expect(shut.replace(eyes, ''), slot.id).toBe(open.replace(eyes, ''));

    // Both card sizes use this view. A sleeping head can carry drool, a Z or lowered glasses.
    const requested = new Set<string>();
    const assets = { get(key: string) {
      requested.add(key);
      const size = ART[key];
      return size && { complete: true, naturalWidth: size.w, naturalHeight: size.h } as HTMLImageElement;
    } };
    const figure = new SpecimenFigure(assets, { slot, entry: null, found: true, locked: false }, 128);
    expect(requested.has(awake) && requested.has(blink), slot.id).toBe(true);
    expect(requested.has(slot.headKey), slot.id).toBe(false);
    figure.root.destroy({ children: true });
  }
});

/** Art keys that two or more souvenirs may share, each with the reason. Empty: every souvenir has its own picture. */
const SHARED_ART: Readonly<Record<string, string>> = {};

/** Every room a souvenir can come from, by a label for failure messages. */
const ROOM_LIST: readonly (readonly [string, Room])[] = [...Object.entries(ROOMS), ['field_check', FIELD_CHECK_ROOM]];

/** A 2D context that records how many shapes a painter filled or stroked. */
function countDraws(paint: (g: CanvasRenderingContext2D) => boolean): { own: boolean; draws: number } {
  let draws = 0;
  const gradient = { addColorStop: (): undefined => undefined };
  const g = new Proxy<Record<string | symbol, unknown>>({}, {
    get: (t, k) => {
      if (k in t) return t[k];
      if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => gradient;
      if (k === 'fill' || k === 'stroke' || k === 'fillRect' || k === 'strokeRect' || k === 'fillText') return () => void draws++;
      if (k === 'measureText') return () => ({ width: 10 });
      return typeof k === 'string' && /^[a-z]/.test(k) ? () => undefined : undefined;
    },
    set: (t, k, v) => {
      t[k] = v;
      return true;
    },
  });
  const own = paint(g as unknown as CanvasRenderingContext2D);
  return { own, draws };
}

/** Souvenirs whose art key another souvenir uses too, as "key: item, item". */
function sharedPictures(items: readonly (readonly [item: string, key: string])[], allowed: Readonly<Record<string, string>>): string[] {
  const byKey = new Map<string, Set<string>>();
  for (const [item, key] of items) {
    if (!byKey.has(key)) byKey.set(key, new Set());
    byKey.get(key)!.add(item);
  }
  return [...byKey].filter(([key, names]) => names.size > 1 && !allowed[key]).map(([key, names]) => `${key}: ${[...names].join(', ')}`);
}

/** Problems with the painted fallback of each art key in `keys`. */
function fallbackProblems(keys: readonly string[], paint: typeof paintTrophyFallback): string[] {
  const bad: string[] = [];
  for (const key of keys) {
    const spec = ART[key];
    if (!spec) {
      bad.push(`${key}: not in the manifest`);
      continue;
    }
    const { own, draws } = countDraws((g) => paint(g, key, spec.w * 2, spec.h * 2));
    if (!own) bad.push(`${key}: no painted fallback of its own (the placeholder box stands in)`);
    else if (draws < 2) bad.push(`${key}: its fallback draws ${draws} shape`);
  }
  return bad;
}

describe('souvenir pictures', () => {
  const items = ROOM_LIST.map(([, room]) => [room.item.name, room.item.sprite.key] as const);
  const keys = [...new Set(items.map(([, key]) => key))];

  it('walks every souvenir on the trophy shelf', () => {
    const shelf = new Set(buildTrophyCatalog().flatMap((sec) => sec.slots.map((slot) => slot.itemId)));
    for (const [item] of items) expect(shelf.has(item), `${item} has no trophy slot`).toBe(true);
    expect(keys.length).toBeGreaterThan(40);
  });

  it('each souvenir has a picture of its own (or SHARED_ART says why it shares one)', () => {
    expect(sharedPictures(items, SHARED_ART)).toEqual([]);
    for (const [key, reason] of Object.entries(SHARED_ART)) {
      expect(reason.trim().length, `SHARED_ART.${key} needs its reason`).toBeGreaterThan(20);
      expect(sharedPictures(items, {}).some((line) => line.startsWith(`${key}:`)), `${key} is no longer shared: take it off SHARED_ART`).toBe(true);
    }
  });

  it('each souvenir has a painted fallback that is a drawing, never the placeholder box', () => {
    expect(fallbackProblems(keys, paintTrophyFallback)).toEqual([]);
  });

  it('the checks see the old faults (mutation checks)', () => {
    // three slippers on one picture, as before
    const old = items.map(([item, key]) => [item, key.startsWith('room/slipper') ? 'room/slipper' : key] as const);
    expect(sharedPictures(old, {})).toEqual(['room/slipper: slipper, orthodontic slipper, team-issued slipper']);
    // a key no painter knows gets the placeholder
    ART['room/__no_such_souvenir'] = { w: 30, h: 30 };
    try {
      expect(fallbackProblems(['room/__no_such_souvenir'], paintTrophyFallback)).toEqual(['room/__no_such_souvenir: no painted fallback of its own (the placeholder box stands in)']);
    } finally {
      delete ART['room/__no_such_souvenir'];
    }
    // a painter that draws nothing
    expect(fallbackProblems([keys[0]!], () => true)).toEqual([`${keys[0]}: its fallback draws 0 shape`]);
  });
});
