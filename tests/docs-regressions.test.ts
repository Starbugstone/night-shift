// The guard tables stay well formed (review/dev-speed-joint.md S9, user decision D1: merges keep their visible
// conflicts, and this validator catches what a clean merge can still break). For every table in
// docs/REGRESSIONS.md and docs/NEW-LEVEL-CHECKLIST.md: each row has as many cells as that table's header, a table
// whose first column is `#` has ids unique across the file (two agents adding "F20" at once both merge cleanly), and
// every `tests/…` path a row cites exists (a renamed or deleted guard leaves a dead pointer).
import { describe, expect, it } from 'vitest';
import regressions from '../docs/REGRESSIONS.md?raw';
import checklist from '../docs/NEW-LEVEL-CHECKLIST.md?raw';

const DOCS: Record<string, string> = { 'docs/REGRESSIONS.md': regressions, 'docs/NEW-LEVEL-CHECKLIST.md': checklist };

/** Every file under tests/, as `tests/<path>` (the keys only: nothing is loaded). */
const TEST_FILES = Object.keys(import.meta.glob(['./**/*', '!./**/node_modules/**'])).map((f) => `tests/${f.slice(2)}`);

interface Table { line: number; header: string[]; rows: { line: number; cells: string[] }[] }

/** A GFM table row's cells: split on pipes that are not backslash-escaped (a pipe inside a code span splits too). */
export function cells(row: string): string[] {
  const body = row.trim().replace(/^\|/, '').replace(/(?<!\\)\|$/, '');
  return body.split(/(?<!\\)\|/).map((c) => c.trim());
}

/** The pipe tables of a Markdown text: a header row, a `---` delimiter row, then every `|` row up to a non-row. */
export function tables(text: string): Table[] {
  const lines = text.split('\n');
  const out: Table[] = [];
  let fence = false;
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*(```|~~~)/.test(lines[i]!)) fence = !fence;
    if (fence) continue;
    const delim = lines[i + 1];
    if (!lines[i]!.trim().startsWith('|') || !delim || !/^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(delim)) continue;
    const table: Table = { line: i + 1, header: cells(lines[i]!), rows: [] };
    let j = i + 2;
    for (; j < lines.length && lines[j]!.trim().startsWith('|'); j++) table.rows.push({ line: j + 1, cells: cells(lines[j]!) });
    out.push(table);
    i = j - 1;
  }
  return out;
}

/** `tests/…` paths a cell cites; `*` is a glob, a trailing `/` a directory. */
export function citedTests(cell: string): string[] {
  return [...cell.matchAll(/\btests\/[\w./*-]+/g)].map((m) => m[0].replace(/[.,;:]+$/, ''));
}

function exists(cited: string, files: readonly string[]): boolean {
  if (cited.endsWith('/')) return files.some((f) => f.startsWith(cited));
  if (!cited.includes('*')) return files.includes(cited) || files.some((f) => f.startsWith(`${cited}/`));
  const re = new RegExp(`^${cited.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*')}$`);
  return files.some((f) => re.test(f));
}

/** Everything wrong with one guard document, as `file:line what`. */
export function problems(file: string, text: string, files: readonly string[] = TEST_FILES): string[] {
  const bad: string[] = [];
  const ids = new Map<string, number>();
  for (const t of tables(text)) {
    const hasIds = t.header[0] === '#';
    for (const row of t.rows) {
      if (row.cells.length !== t.header.length) bad.push(`${file}:${row.line} has ${row.cells.length} cells, its table's header (line ${t.line}) has ${t.header.length}`);
      if (hasIds) {
        const id = row.cells[0] ?? '';
        if (!id) bad.push(`${file}:${row.line} has no id`);
        else if (ids.has(id)) bad.push(`${file}:${row.line} repeats id ${id} (first at line ${ids.get(id)})`);
        else ids.set(id, row.line);
      }
      for (const cited of row.cells.flatMap(citedTests)) {
        if (!exists(cited, files)) bad.push(`${file}:${row.line} cites ${cited}, which does not exist`);
      }
    }
  }
  return bad;
}

describe('guard tables are well formed', () => {
  for (const [file, text] of Object.entries(DOCS)) {
    it(`${file}: cell counts, unique ids, cited tests exist`, () => {
      expect(tables(text).length).toBeGreaterThan(0);
      expect(problems(file, text)).toEqual([]);
    });
  }

  it('catches a duplicate id, a short row and a dead guard path (mutation check)', () => {
    const files = ['tests/a.test.ts', 'tests/b-x.test.ts', 'tests/difficulty/rates.ts'];
    const doc = [
      '## One', '', '| # | Class | Guard |', '|---|---|---|',
      '| F1 | a | `tests/a.test.ts` |',
      '| F2 | b | `tests/b-*.test.ts` and `tests/difficulty/` |', '',
      '## Two', '', '| # | Class | Guard |', '|---|---|---|',
      '| F3 | c \\| d | `tests/a.test.ts`. |', '',
      '```', '| # | not | a table |', '|---|---|---|', '| F1 | in | a fence |', '```',
    ].join('\n');
    expect(problems('doc.md', doc, files)).toEqual([]);
    expect(problems('doc.md', doc.replace('| F3 |', '| F1 |'), files)).toEqual(['doc.md:12 repeats id F1 (first at line 5)']);
    expect(problems('doc.md', doc.replace('| F2 | b |', '| F2 |'), files)).toEqual(['doc.md:6 has 2 cells, its table\'s header (line 3) has 3']);
    expect(problems('doc.md', doc.replace('c \\| d', 'c | d'), files)).toEqual(['doc.md:12 has 4 cells, its table\'s header (line 10) has 3']);
    expect(problems('doc.md', doc.replace('tests/a.test.ts`. |', 'tests/gone.test.ts`. |'), files)).toEqual(['doc.md:12 cites tests/gone.test.ts, which does not exist']);
    expect(problems('doc.md', doc.replace('tests/b-*', 'tests/c-*'), files)).toEqual(['doc.md:6 cites tests/c-*.test.ts, which does not exist']);
    // a table without an id column (the checklist) may repeat its first cell
    expect(problems('doc.md', doc.replaceAll('| # |', '| Problem |').replace('| F3 |', '| F1 |'), files)).toEqual([]);
  });
});

// 2026-11-30 (council round 9 integration): a fix agent's commit cut docs/REGRESSIONS.md from 190 lines to 73, every
// row after A15 gone, and the checks above still passed (fewer rows are still well formed). Every row a test, a source
// comment or a script names ("REGRESSIONS X12") must stay in the file, and so must every section.
const CODE = import.meta.glob(['./**/*.{ts,mts,mjs,cjs}', '../src/**/*.ts', '../scripts/**/*.{mjs,cjs,ts}', '!./**/node_modules/**'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const SECTIONS = ['Level design and difficulty', 'Abduction rooms', 'Flight maps', 'Copy, story and translation', 'Economy and saucer looks', 'Engine, rendering and sound', 'Process'];

/** Ids named as `REGRESSIONS X12` (or `REGRESSIONS.md X12`, `REGRESSIONS row X12`) in `sources`, with where. */
export function citedIds(sources: Record<string, string>): Map<string, string> {
  const out = new Map<string, string>();
  for (const [file, text] of Object.entries(sources)) {
    for (const m of text.matchAll(/REGRESSIONS(?:\.md)?[ ,:]+(?:row )?([A-Z]\d+)\b/g)) if (!out.has(m[1]!)) out.set(m[1]!, file);
  }
  return out;
}

/** Cited ids with no row, and sections that went missing. */
export function lostRows(doc: string, sources: Record<string, string>): string[] {
  const ids = new Set(tables(doc).flatMap((t) => t.rows.map((r) => r.cells[0] ?? '')));
  const bad = [...citedIds(sources)].filter(([id]) => !ids.has(id)).map(([id, file]) => `${file} cites REGRESSIONS ${id}, which has no row`);
  for (const s of SECTIONS) if (!doc.includes(`\n## ${s}\n`)) bad.push(`section "${s}" is missing`);
  return bad;
}

describe('docs/REGRESSIONS.md keeps every row the code names', () => {
  it('every cited id has a row and every section is there', () => {
    expect(citedIds(CODE).size).toBeGreaterThan(30);
    expect(lostRows(regressions, CODE)).toEqual([]);
  });

  it('catches a truncated file (mutation check)', () => {
    const cut = regressions.slice(0, regressions.indexOf('\n## Flight maps'));
    expect(lostRows(cut, CODE).length).toBeGreaterThan(10);
  });
});
