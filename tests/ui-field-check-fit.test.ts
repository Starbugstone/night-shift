// The Field Check card (REGRESSIONS C26), in every phase (offer, retry, done) and in EN and FR.
// Player reports (2026-11-29, phone): "what is this field check thing?" on the offer after L2 (it never said the drill
// is optional and unscored; a big empty gap sat between the body and Vrell's note), then "and why 1 out of 3?" on the
// done card (three pips with one filled under "First checkpoint logged" for a one-specimen drill).
//
// 1. Layout: the blocks sit together (no gap over MAX_GAP between neighbours, the paper's padding included), nothing
//    overlaps or runs past its box, and everything clears the buttons and the screen.
// 2. The offer says, from its header and buttons alone, that it is optional practice for no stars and no Glorbs, and
//    that it can be replayed from the bakery memo.
// 3. The done card reads complete: at least one check, and every check filled.
import { afterEach, describe, expect, it } from 'vitest';
import { VIEW_H, VIEW_W } from '../src/contracts';
import { measure } from '../src/core/gfx/text';
import { setLang, tr, type Lang } from '../src/i18n';
import { FC_PAPER_W, FC_PAPER_X, fieldCheckLayout, type CardBlock, type FieldCheckPhase } from '../src/ui/field-check';

const LANGS: Lang[] = ['en', 'fr'];
const PHASES: FieldCheckPhase[] = ['memo', 'retry', 'done'];
/** Largest space between two neighbouring blocks, logical px (the reported gap was about 190). */
const MAX_GAP = 40;
/** Smallest space between the card and the primary button. */
const BUTTON_CLEAR = 16;
/** Phone gutter at the screen edges, logical px. */
const EDGE = 12;
/** ButtonView squeezes its caption into the button width minus this. */
const BUTTON_PAD = 20;

afterEach(() => setLang('en'));

const bottom = (b: { top: number; height: number }) => b.top + b.height;

function problems(lang: Lang, phase: FieldCheckPhase): string[] {
  setLang(lang);
  const out: string[] = [];
  const at = `${lang} ${phase}`;
  const lay = fieldCheckLayout(phase);
  const paperBottom = lay.paper.top + lay.paper.height;
  const onPaper = (b: CardBlock) => b.top >= lay.paper.top;
  const header = lay.blocks.filter((b) => !onPaper(b));
  const inner = lay.blocks.filter(onPaper);
  // one stack, top to bottom: header blocks, the paper's edges round its blocks, the primary button
  const stack: { name: string; top: number; height: number }[] = [
    ...header,
    { name: 'paper top', top: lay.paper.top, height: 0 },
    ...inner,
    { name: 'paper bottom', top: paperBottom, height: 0 },
  ];
  for (let i = 1; i < stack.length; i++) {
    const a = stack[i - 1]!;
    const b = stack[i]!;
    const gap = b.top - bottom(a);
    if (gap < 0) out.push(`${at}: ${b.name} overlaps ${a.name} by ${-gap} px`);
    if (gap > MAX_GAP) out.push(`${at}: ${gap} px gap between ${a.name} and ${b.name} (max ${MAX_GAP})`);
  }
  const clear = lay.primary.y - paperBottom;
  if (clear < BUTTON_CLEAR) out.push(`${at}: card ends ${clear} px above the button (min ${BUTTON_CLEAR})`);
  if (clear > MAX_GAP) out.push(`${at}: ${clear} px gap between the card and the button (max ${MAX_GAP})`);
  if (stack[0]!.top < EDGE) out.push(`${at}: header starts at ${stack[0]!.top}, off the top`);

  // nothing runs past its box: wrapped lines and labels fit (no squeeze), boxes stay on the paper or the screen
  for (const b of [...lay.blocks, ...(lay.hint ? [lay.hint] : [])]) {
    const limit = onPaper(b) && b !== lay.hint ? FC_PAPER_W - 2 * 24 : VIEW_W - 2 * EDGE;
    if (b.width > limit) out.push(`${at}: ${b.name} box ${b.width} px wider than ${limit}`);
    if (b.kind === 'label' && b.lines.length !== 1) out.push(`${at}: label ${b.name} has ${b.lines.length} lines`);
    for (const line of b.lines) {
      const w = Math.round(measure(line, b.size, b.weight, b.italic));
      if (w > b.width) out.push(`${at}: ${b.name} line "${line}" is ${w} px in a ${b.width} px box`);
    }
  }
  if (lay.paper.top < EDGE || FC_PAPER_X < EDGE || FC_PAPER_X + FC_PAPER_W > VIEW_W - EDGE) out.push(`${at}: paper off screen`);

  // the buttons stay clear: in order, inside the screen, their captions unsqueezed, the hint under the skip button
  const words = tr().fieldCheck;
  const primaryText = phase === 'memo' ? words.start : phase === 'retry' ? tr().common.retry : words.continueToOrder;
  const buttons: [string, { x: number; y: number; w: number; h: number }, string, number][] = [['primary', lay.primary, primaryText, 24]];
  if (lay.skip) buttons.push(['skip', lay.skip, words.skip, 22]);
  if (phase !== 'done' && !lay.skip) out.push(`${at}: no skip button`);
  for (const [name, r, text, size] of buttons) {
    const w = Math.round(measure(text, size, 800));
    if (w > r.w - BUTTON_PAD) out.push(`${at}: ${name} caption "${text}" is ${w} px on a ${r.w} px button`);
    if (r.x < EDGE || r.x + r.w > VIEW_W - EDGE || r.y + r.h > VIEW_H - EDGE) out.push(`${at}: ${name} button off screen`);
  }
  if (lay.skip && lay.skip.y < lay.primary.y + lay.primary.h) out.push(`${at}: skip overlaps the primary button`);
  if (lay.hint) {
    const under = lay.skip ? lay.skip.y + lay.skip.h : lay.primary.y + lay.primary.h;
    if (lay.hint.top < under) out.push(`${at}: replay hint overlaps the buttons`);
    if (bottom(lay.hint) > VIEW_H - 4) out.push(`${at}: replay hint runs off the bottom (${bottom(lay.hint)})`);
  }
  return out;
}

describe('Field Check card (C26)', () => {
  it('every phase sits together, fits and clears its buttons, EN and FR', () => {
    const bad = LANGS.flatMap((lang) => PHASES.flatMap((phase) => problems(lang, phase)));
    expect(bad).toEqual([]);
  });

  it('the offer says optional, unscored and replayable from its header and buttons alone, EN and FR', () => {
    const want: Record<Lang, { optional: RegExp; stars: RegExp; glorbs: RegExp; replay: RegExp; skip: RegExp }> = {
      en: { optional: /\boptional\b/i, stars: /\bno stars\b/i, glorbs: /\bno glorbs\b/i, replay: /\breplay\b.*\bmemo\b/i, skip: /\bskip\b/i },
      fr: { optional: /\bfacultatif\b/i, stars: /\bzéro étoile\b/i, glorbs: /\bzéro glorb\b/i, replay: /\brejouable\b.*\bnote\b/i, skip: /\bpasser\b/i },
    };
    for (const lang of LANGS) {
      setLang(lang);
      const lay = fieldCheckLayout('memo');
      const shown = (name: string) => lay.blocks.find((b) => b.name === name)?.text ?? '';
      const header = `${shown('tag')} ${shown('title')} ${shown('blurb')}`;
      const w = want[lang];
      expect(header, lang).toMatch(w.optional);
      expect(header, lang).toMatch(w.stars);
      expect(header, lang).toMatch(w.glorbs);
      expect(tr().fieldCheck.skip, lang).toMatch(w.skip);
      expect(lay.hint?.text ?? '', lang).toMatch(w.replay);
    }
  });

  it('the done card reads complete: every check is filled, EN and FR', () => {
    for (const lang of LANGS) {
      setLang(lang);
      const lay = fieldCheckLayout('done');
      expect(lay.checks.length, lang).toBeGreaterThan(0);
      expect(lay.checks.every(Boolean), `${lang}: an unfilled check reads as unfinished`).toBe(true);
      expect(lay.blocks.some((b) => b.name === 'checkpoint'), lang).toBe(true);
    }
    for (const phase of ['memo', 'retry'] as const) expect(fieldCheckLayout(phase).checks).toEqual([]);
  });
});
