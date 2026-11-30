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

// Release council R10 (Sol P3): deleting only the E12 and F23 rows left the checks above green: no code cites them by
// id. ROW_IDS freezes every row id the file held on 2026-11-30 (d20ece5). A listed row must stay; a new row may be
// added (append its id here when it lands). A row retired on purpose needs the user's OK and leaves this list with it.
const ROW_IDS: readonly string[] = [
  'L1', 'L2', 'L3', 'L4', 'L5', 'L6', 'L7', 'L8', 'L9', 'L10', 'L11', 'L12', 'L13', 'L14', 'L15', 'L16', 'L17', 'L18', 'L19', 'L20', 'L21', 'L22', 'L23', 'L24',
  'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9', 'A10', 'A11', 'A12', 'A13', 'A14', 'A15',
  'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12', 'F13', 'F14', 'F15', 'F16', 'F17', 'F18', 'F19', 'F20', 'F21', 'F22', 'F23',
  'C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8', 'C9', 'C10', 'C11', 'C12', 'C13', 'C14', 'C15', 'C16', 'C17', 'C18', 'C19', 'C20', 'C21', 'C22', 'C23', 'C24', 'C25', 'C26', 'C27', 'C28', 'C29', 'C30', 'C31',
  'G1', 'G2', 'G3', 'G4',
  'E1', 'E2', 'E3', 'E4', 'E5', 'E6', 'E7', 'E8', 'E9', 'E10', 'E11', 'E12', 'E13', 'E14', 'E15', 'E16', 'E17', 'E18', 'E19', 'E20', 'E21', 'E22', 'E23', 'E24', 'E25', 'E26', 'E27', 'E28', 'E29',
  'P1', 'P2', 'P3', 'P4', 'P5', 'P6',
];

/** The row ids of `doc`'s id tables (first column `#`). */
export function rowIds(doc: string): Set<string> {
  return new Set(tables(doc).filter((t) => t.header[0] === '#').flatMap((t) => t.rows.map((r) => r.cells[0] ?? '')));
}

/** The frozen row ids `doc` no longer has. */
export function droppedRows(doc: string, frozen: readonly string[] = ROW_IDS): string[] {
  const ids = rowIds(doc);
  return frozen.filter((id) => !ids.has(id)).map((id) => `row ${id} is gone (ROW_IDS lists every row; never delete one to pass)`);
}

describe('docs/REGRESSIONS.md keeps every row it ever had (R10 Sol P3)', () => {
  it('has every frozen row, each listed once', () => {
    expect(ROW_IDS.length).toBe(132);
    expect(new Set(ROW_IDS).size).toBe(ROW_IDS.length);
    expect(droppedRows(regressions)).toEqual([]);
  });

  it('catches one deleted row, and lets a new row in (mutation check)', () => {
    const without = (doc: string, id: string): string => {
      const out = doc.split('\n').filter((line) => !line.startsWith(`| ${id} |`)).join('\n');
      expect(out, id).not.toBe(doc);
      return out;
    };
    expect(droppedRows(without(regressions, 'E12'))).toEqual(['row E12 is gone (ROW_IDS lists every row; never delete one to pass)']);
    expect(droppedRows(without(without(regressions, 'E12'), 'F23')).map((p) => p.split(' ')[1])).toEqual(['F23', 'E12']);
    // Sol's probe: the cited-id and table checks alone stay green without E12 and F23
    expect(lostRows(without(without(regressions, 'E12'), 'F23'), CODE)).toEqual([]);
    const added = regressions.replace('\n| P6 |', '\n| P7 | a new class | a rule | `tests/docs-regressions.test.ts` | guarded |\n| P6 |');
    expect(added).not.toBe(regressions);
    expect(rowIds(added).has('P7')).toBe(true);
    expect(droppedRows(added)).toEqual([]);
  });
});
