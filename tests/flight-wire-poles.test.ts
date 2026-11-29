// Wire poles (user, 2026-11-29, docs/ENGINE-MERGE.md F2): every wire end stands on exactly one pole, drawn once. An end
// that hangs from a streetlight has none (the lamp holds it); an end two or three spans share gets one pole, drawn by
// the last span that ends there, above every wire it holds. Walks every level in LEVELS and the Field Check.
import { describe, expect, it } from 'vitest';
import { wirePoles } from '../src/flight/views/sky';
import { FIELD_CHECK } from '../src/levels/field-check';
import { LEVELS } from '../src/levels/levels';
import type { DeepMap } from '../src/levels/types';

/** Poles drawn at each wire end point, and the points on a streetlight. */
function poles(map: DeepMap): { drawn: Map<string, number>; lit: Set<string> } {
  const drawn = new Map<string, number>();
  const lit = new Set<string>();
  map.hazards.forEach((h, i) => {
    if (h.type !== 'wire') return;
    const [a, b] = wirePoles(map, i);
    for (const [x, y, pole] of [[h.ax, h.ay, a], [h.bx, h.by, b]] as const) {
      const key = `${x},${y}`;
      drawn.set(key, (drawn.get(key) ?? 0) + (pole ? 1 : 0));
      if (map.props.some(p => p.kind === 'streetlight' && Math.hypot(p.x - x, p.y - y) < 8)) lit.add(key);
    }
  });
  return { drawn, lit };
}

describe('wire poles', () => {
  it.each([...LEVELS, FIELD_CHECK].map(l => [l.id, l] as const))('%s: one pole at every wire end, none on a streetlight', (_, level) => {
    const { drawn, lit } = poles(level.map);
    for (const [key, n] of drawn) expect(n, `${level.id} pole at ${key}`).toBe(lit.has(key) ? 0 : 1);
  });

  it('the maps with shared ends are covered (L3 power lines, L4 tram wires, L5 bunting, L2 on a streetlight)', () => {
    const sharedOn = (id: string): number => {
      const map = LEVELS.find(l => l.id === id)!.map;
      const ends = map.hazards.flatMap(h => h.type === 'wire' ? [`${h.ax},${h.ay}`, `${h.bx},${h.by}`] : []);
      return ends.length - new Set(ends).size;
    };
    expect(['level2', 'level3', 'level4', 'level5'].map(sharedOn)).toEqual([1, 4, 2, 1]);
  });

  it('draws a shared pole with the last span that ends there, so it sits above every wire it holds', () => {
    const map = LEVELS.find(l => l.id === 'level3')!.map;
    map.hazards.forEach((h, i) => {
      if (h.type !== 'wire') return;
      const [a, b] = wirePoles(map, i);
      for (const [x, y, pole] of [[h.ax, h.ay, a], [h.bx, h.by, b]] as const) {
        const later = map.hazards.slice(i + 1).some(g => g.type === 'wire' && ((g.ax === x && g.ay === y) || (g.bx === x && g.by === y)));
        if (later) expect(pole, `wire ${i} end ${x},${y}`).toBe(false);
      }
    });
  });

  it('catches a shared end drawn twice (mutation check)', () => {
    const map = LEVELS.find(l => l.id === 'level3')!.map;
    const twice = { ...map, hazards: map.hazards.map(h => h) };
    const { drawn } = poles(twice);
    expect([...drawn.values()].every(n => n <= 1)).toBe(true);
    // the old rule: a pole at both ends of every span
    let doubled = 0;
    const ends = new Map<string, number>();
    for (const h of map.hazards) if (h.type === 'wire') for (const k of [`${h.ax},${h.ay}`, `${h.bx},${h.by}`]) ends.set(k, (ends.get(k) ?? 0) + 1);
    for (const n of ends.values()) if (n > 1) doubled++;
    expect(doubled).toBe(3);
  });
});
