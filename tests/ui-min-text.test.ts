import { describe, expect, it } from 'vitest';
import { MIN_TEXT } from '../src/ui/theme';

/**
 * Lettering painted on a prop, not text the player has to read (REGRESSIONS C38). Every entry says what it is.
 * The key is the file, the values are the sizes it may use.
 */
const ON_PROPS: Readonly<Record<string, readonly number[]>> = {
  'src/flight/views/collectible.ts': [9, 11], // letters inside the pickup's own drawing; its name tag is full size
  'src/flight/views/monolith.ts': [12], // the O™ engraved on a slab
  'src/abduct/views/birch.ts': [9, 11], // Larry's lunch bag and the note on his alarm clock; both are named in the memo
};

const raw = import.meta.glob(['../src/ui/**/*.ts', '../src/flight/**/*.ts', '../src/abduct/**/*.ts', '../src/core/**/*.ts'],
  { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const files = new Map(Object.entries(raw).map(([p, text]) => [p.replace(/^\.\.\//, ''), text]));

/** Sizes in a label style (a `size = a ? b : c` under 6 is a scale or a pop, not a font), and the literal sizes given to `measure`, `wrapLines` and `font`. */
function textSizes(code: string): { size: number; line: number }[] {
  const out: { size: number; line: number }[] = [];
  code.split('\n').forEach((text, i) => {
    for (const m of text.matchAll(/\bsize: ?(\d+(?:\.\d+)?)\b/g)) out.push({ size: Number(m[1]), line: i + 1 });
    for (const m of text.matchAll(/\bsize(?:: number)? = (.+)/g)) {
      for (const n of m[1]!.matchAll(/[?:] ?(\d+(?:\.\d+)?)\b/g)) if (Number(n[1]) > 5) out.push({ size: Number(n[1]), line: i + 1 });
    }
    for (const m of text.matchAll(/\b(?:measure|wrapLines)\([^;]*?, (\d+(?:\.\d+)?), \d{3}\b/g)) out.push({ size: Number(m[1]), line: i + 1 });
    for (const m of text.matchAll(/\bfont\((\d+(?:\.\d+)?)/g)) out.push({ size: Number(m[1]), line: i + 1 });
  });
  return out;
}

describe('text a player reads is never tiny (C38)', () => {
  it(`every label in the game is at least ${MIN_TEXT} px, about 10 CSS px on a phone`, () => {
    let seen = 0;
    const small: string[] = [];
    for (const [name, code] of files) {
      for (const { size, line } of textSizes(code)) {
        seen++;
        if (size < MIN_TEXT && !ON_PROPS[name]?.includes(size)) small.push(`${name}:${line} ${size}`);
      }
    }
    expect(seen).toBeGreaterThan(150);
    expect(small).toEqual([]);
  });

  it('every exception is still in use', () => {
    for (const [name, sizes] of Object.entries(ON_PROPS)) {
      const used = new Set(textSizes(files.get(name)!).map((s) => s.size));
      expect(sizes.filter((s) => !used.has(s)), name).toEqual([]);
    }
  });

  it('catches a small label however it is written', () => {
    const code = "const A = { size: 11, color: 'x' };\nconst size = long ? 14 : 12.5;\nmeasure(t, 13, 900);\nfont(9)";
    expect(textSizes(code).map((s) => s.size)).toEqual([11, 14, 12.5, 13, 9]);
  });
});
