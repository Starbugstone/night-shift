import { Container, Graphics } from 'pixi.js';
import { VIEW_W, type GameContext, type Scene } from '../contracts';
import { ViewSlot, type SceneView } from '../core/gfx/scene';
import { panelPath } from '../core/gfx/shapes';
import { Label, measure, Paragraph, wrapLines } from '../core/gfx/text';
import { formatOrderNumber, workOrderNumber } from '../levels/levels';
import { fmt, tr } from '../i18n';
import type { AbductSimulation } from '../abduct/simulation';
import { C } from './theme';
import { NightSky } from './views/backdrop';
import { ButtonView } from './views/button';
import { HudPrompt } from './views/hud';
import { Button } from './widgets';

export type FieldCheckPhase = 'memo' | 'retry' | 'done';

/** One text block of the card: its box (top, height, width) and the text it holds. */
export interface CardBlock {
  name: string;
  /** A wrapped paragraph or a one-line label (squeezed to its width if it ever runs over). */
  kind: 'para' | 'label';
  text: string;
  /** Top edge in the 540 × 960 view. */
  top: number;
  height: number;
  /** The box width the text must fit in. */
  width: number;
  /** The wrapped lines (one for a label). */
  lines: string[];
  size: number;
  weight: number;
  italic: boolean;
  /** Paragraph line pitch (a label's is its height). */
  lineH: number;
}

/** A button's hit box. */
export interface CardRect { x: number; y: number; w: number; h: number }

/**
 * The whole Field Check card laid out from its text: the header (tag, title, offer blurb) and the paper card
 * sit together just above the buttons, each block sized to its wrapped text. The view draws from it and
 * `tests/ui-field-check-fit.test.ts` checks it (gaps, overflow, clear buttons, a done card that reads complete).
 */
export interface FieldCheckLayout {
  phase: FieldCheckPhase;
  /** Header and paper blocks in reading order. */
  blocks: CardBlock[];
  /** Paper card box. */
  paper: { top: number; height: number };
  primary: CardRect;
  skip: CardRect | null;
  /** The skip line's "replay it later" note (offer only). */
  hint: CardBlock | null;
  /** The done card's checkmarks: one per specimen of the drill, each filled (never a meter that looks unfinished). */
  checks: boolean[];
}

/** Paper card and text columns (centred in the 540 px view). */
export const FC_PAPER_X = 24;
export const FC_PAPER_W = 492;
export const FC_TEXT_X = 60;
export const FC_TEXT_W = 420;
/** Primary button top; the skip button sits under it (thumb reach on a phone). */
export const FC_PRIMARY_Y = 746;
const SKIP_Y = 844;
/** Space between the card's last block and the primary button. */
const ABOVE_BUTTONS = 36;
/** Inner padding of the paper above its first and below its last block. */
const PAPER_PAD = 22;
/** Drawn radius of the done card's checkmark. */
export const FC_CHECK_R = 15;

const TAG = { size: 16, weight: 900 };
const TITLE = { size: 30, weight: 900 };
const BLURB = { size: 18, lineH: 23, weight: 650 };
const LOCATION = { size: 17, weight: 850 };
const HEADING = { size: 30, lineH: 37, weight: 900 };
const BODY = { size: 20, lineH: 27, weight: 600 };
const NOTE = { size: 18, lineH: 23, weight: 600 };
const SIGNOFF = { size: 16, weight: 600 };
const CHECKPOINT = { size: 18, weight: 850 };
const HINT = { size: 16, weight: 650 };

/** Lay the card out for one phase in the current language. */
export function fieldCheckLayout(phase: FieldCheckPhase): FieldCheckLayout {
  const words = tr().fieldCheck;
  const memo = phase === 'memo';
  const done = phase === 'done';
  const para = (name: string, text: string, look: { size: number; lineH: number; weight: number }, width: number, italic = false): CardBlock => {
    const lines = wrapLines(text, width, look.size, look.weight, italic);
    return { name, kind: 'para', text, top: 0, height: lines.length * look.lineH, width, lines, size: look.size, weight: look.weight, italic, lineH: look.lineH };
  };
  const label = (name: string, text: string, look: { size: number; weight: number }, width: number, italic = false): CardBlock => {
    const lineH = Math.round(look.size * 1.3);
    return { name, kind: 'label', text, top: 0, height: lineH, width, lines: [text], size: look.size, weight: look.weight, italic, lineH };
  };

  // [block, space above it]
  const header: [CardBlock, number][] = [
    [label('tag', words.tag, TAG, 300), 0],
    [label('title', words.title, TITLE, 470), 12],
  ];
  if (memo) header.push([para('blurb', words.blurb, BLURB, 476), 8]);
  const heading = memo ? fmt(words.re, { num: formatOrderNumber(workOrderNumber('level2')) }) : phase === 'retry' ? tr().common.retry : words.completeTitle;
  const inner: [CardBlock, number][] = [
    [label('location', words.location, LOCATION, 424), 0],
    [para('heading', heading, HEADING, 426), 10],
  ];
  if (done) inner.push([label('checkpoint', tr().fieldCheckControls.checkpoint, CHECKPOINT, 420 - 2 * FC_CHECK_R - 10), 8]);
  inner.push([para('body', memo ? words.body : phase === 'retry' ? words.prompts.retry : words.prompts.complete, BODY, FC_TEXT_W), 10]);
  if (memo) {
    inner.push([para('joke', words.joke, NOTE, 400, true), 16]);
    inner.push([label('signoff', words.signoff, SIGNOFF, 420, true), 8]);
  }
  if (done) inner.push([para('comment', words.completeComment, NOTE, FC_TEXT_W, true), 14]);

  const paperH = PAPER_PAD * 2 + inner.reduce((h, [b, gap]) => h + gap + b.height, 0);
  const PAPER_GAP = 18;
  const headerH = header.reduce((h, [b, gap]) => h + gap + b.height, 0);
  const paperTop = FC_PRIMARY_Y - ABOVE_BUTTONS - paperH;
  let y = paperTop - PAPER_GAP - headerH;
  for (const [b, gap] of header) {
    y += gap;
    b.top = y;
    y += b.height;
  }
  y = paperTop + PAPER_PAD;
  for (const [b, gap] of inner) {
    y += gap;
    b.top = y;
    y += b.height;
  }
  return {
    phase,
    blocks: [...header, ...inner].map(([b]) => b),
    paper: { top: paperTop, height: paperH },
    primary: { x: 64, y: FC_PRIMARY_Y, w: 412, h: 78 },
    skip: done ? null : { x: 64, y: SKIP_Y, w: 412, h: 64 },
    hint: memo ? { ...label('hint', words.replayHint, HINT, 500), top: SKIP_Y + 64 + 8 } : null,
    checks: done ? [true] : [],
  };
}

export class FieldCheckCard implements Scene {
  t = 0;
  readonly primary: Button;
  readonly skip: Button;
  readonly layout: FieldCheckLayout;
  private readonly look = new ViewSlot(() => new FieldCheckCardView(this));

  constructor(readonly ctx: GameContext, readonly phase: FieldCheckPhase, private readonly advance: () => void, private readonly leave: () => void) {
    const words = tr().fieldCheck;
    this.layout = fieldCheckLayout(phase);
    const { primary: p } = this.layout;
    const s = this.layout.skip ?? { x: 64, y: SKIP_Y, w: 412, h: 64 };
    // the drill ends where it was opened (a memo or a report's season flow, C29), so no button names an order
    this.primary = new Button(p.x, p.y, p.w, p.h, phase === 'memo' ? words.start : phase === 'retry' ? tr().common.retry : tr().common.next, 'primary', 24);
    this.skip = new Button(s.x, s.y, s.w, s.h, words.skip, 'ghost', 22);
  }

  get view(): Container { return this.look.get().root; }
  render(): void { this.look.peek()?.sync(); }
  dispose(): void { this.look.destroy(); }

  update(dt: number): void {
    this.t += dt;
    const { pointer } = this.ctx;
    if (this.primary.update(pointer, dt)) this.advance();
    else if (this.phase !== 'done' && this.skip.update(pointer, dt)) this.leave();
  }
}

const INK_NOTE = '#6548a9';
const CHECK_GREEN = '#16865f';

/** Text colour and look of each block (all centred). */
const BLOCK_COLOR: Readonly<Record<string, string>> = {
  tag: C.mint, title: C.mint, blurb: '#d6d0f2', location: INK_NOTE, heading: C.paperInk, body: C.paperInk,
  joke: INK_NOTE, signoff: INK_NOTE, checkpoint: CHECK_GREEN, comment: INK_NOTE, hint: C.muted,
};

class FieldCheckCardView implements SceneView {
  readonly root = new Container();
  private readonly sky = new NightSky();
  private readonly primary: ButtonView;
  private readonly skip: ButtonView;

  constructor(private readonly card: FieldCheckCard) {
    const { phase, layout } = card;
    this.primary = new ButtonView(card.primary);
    this.skip = new ButtonView(card.skip);
    const paper = new Container();
    paper.addChild(panelPath(new Graphics(), FC_PAPER_X, layout.paper.top, FC_PAPER_W, layout.paper.height, { fill: C.paper, r: 20 }));
    const header = new Container();
    for (const b of layout.blocks) {
      const look = { size: b.size, weight: b.weight, italic: b.italic, color: BLOCK_COLOR[b.name] ?? C.paperInk, lineHeight: b.lineH };
      const onPaper = b.top >= layout.paper.top;
      const into = onPaper ? paper : header;
      if (b.name === 'tag') {
        // the OPTIONAL PRACTICE pill
        const w = Math.min(b.width, measure(b.lines[0]!, b.size, b.weight) + 28);
        into.addChild(
          new Graphics().roundRect(VIEW_W / 2 - w / 2, b.top, w, b.height + 6, (b.height + 6) / 2).fill({ color: C.mint, alpha: 0.14 }).stroke({ color: C.mint, width: 2 }),
          new Label(look).set(b.lines[0]!, VIEW_W / 2, b.top + (b.height + 6) / 2, b.width),
        );
      } else if (b.name === 'checkpoint') {
        // one filled checkmark beside "Decoy delivered": the drill has one specimen and it is done
        const textW = Math.min(b.width, measure(b.lines[0]!, b.size, b.weight));
        const rowW = 2 * FC_CHECK_R + 10 + textW;
        const cx = VIEW_W / 2 - rowW / 2 + FC_CHECK_R;
        const cy = b.top + b.height / 2;
        const tick = new Graphics();
        for (const filled of layout.checks) {
          tick.circle(cx, cy, FC_CHECK_R).fill(filled ? CHECK_GREEN : C.paper).stroke({ color: CHECK_GREEN, width: 3 });
          tick.moveTo(cx - 7, cy).lineTo(cx - 2, cy + 5).lineTo(cx + 7, cy - 5).stroke({ color: C.paper, width: 3.5, cap: 'round', join: 'round' });
        }
        into.addChild(tick, new Label({ ...look, align: 'left' }).set(b.lines[0]!, cx + FC_CHECK_R + 10, cy, b.width));
      } else if (b.kind === 'para') {
        const p = new Paragraph(look);
        p.setBlock(b.text, VIEW_W / 2 - b.width / 2, b.top, b.width);
        into.addChild(p);
      } else {
        into.addChild(new Label(look).set(b.lines[0]!, VIEW_W / 2, b.top + b.height / 2, b.width));
      }
    }
    this.root.addChild(this.sky, header, paper, this.primary);
    if (phase !== 'done') this.root.addChild(this.skip);
    const { hint } = layout;
    if (hint) this.root.addChild(new Label({ size: hint.size, weight: hint.weight, color: BLOCK_COLOR.hint! }).set(hint.lines[0]!, VIEW_W / 2, hint.top + hint.height / 2, hint.width));
  }

  sync(): void {
    this.sky.sync(this.card.t, this.card.ctx.reducedMotion);
    this.primary.sync();
    this.skip.sync();
  }
}

/** How long the clatter demo (dropped clipboard + prompt) stays up. */
const CLATTER_SEC = 2.3;
/** The clipboard's fall from the top of the screen to the floor. */
const DROP_SEC = 0.42;
/** Floor line of the Field Check bedroom (the interior rooms' door sill, `door()` in rooms/deep.ts). */
const ROOM_FLOOR = 686;

export class FieldCheckAbduction implements Scene {
  private demonstratedAt = -Infinity;
  /** World x where the demo clipboard lands, beside the specimen. */
  dropX = 0;
  /** The clipboard has hit the floor (its clatter played). */
  private landed = false;
  private readonly look = new ViewSlot(() => new FieldCheckRoomView(this.inner.view, this.ctx, this.debug, this));

  constructor(private readonly inner: Scene & { debug: AbductSimulation }, private readonly ctx: GameContext) {}

  get debug(): AbductSimulation { return this.inner.debug; }
  get view(): Container { return this.look.get().root; }
  render(): void { this.inner.render(); this.look.peek()?.sync(); }
  dispose(): void { this.look.destroy(); this.inner.dispose?.(); }

  /** Seconds since the clatter demo, or -1 outside its window. */
  get clatterT(): number {
    const k = this.debug.elapsed - this.demonstratedAt;
    return k < CLATTER_SEC ? k : -1;
  }

  /** Seconds the clipboard takes to land (none under reduced motion: it is drawn already down). */
  get dropSec(): number { return this.ctx.reducedMotion ? 0 : DROP_SEC; }

  update(dt: number): void {
    this.inner.update(dt);
    const { moved, elapsed, body, wake, interior, delivered, failure } = this.debug;
    if (!Number.isFinite(this.demonstratedAt)) {
      if (!moved) return;
      // the demo has a visible cause: Head Office drops a clipboard down the beam, beside the specimen
      this.demonstratedAt = elapsed;
      this.dropX = Math.max(40, Math.min(500, body.chestX + (body.chestX < 270 ? 70 : -70)));
    }
    // the clatter is the landing, not the drop
    if (this.landed || elapsed - this.demonstratedAt < this.dropSec || delivered || failure) return;
    this.landed = true;
    wake.noise(22);
    interior?.noise(44, this.dropX, ROOM_FLOOR - 27);
    this.ctx.audio.sfx('crash', 0.4);
  }
}

/** A Head Office clipboard, drawn once (centre origin, 44 × 56). */
function clipboard(): Graphics {
  return new Graphics()
    .roundRect(-22, -28, 44, 56, 5).fill('#a8743f').stroke({ color: C.ink, width: 3 })
    .rect(-15, -18, 30, 40).fill('#f4efe2')
    .rect(-10, -10, 20, 2.5).rect(-10, -3, 20, 2.5).rect(-10, 4, 14, 2.5).fill('#6548a9')
    .roundRect(-9, -32, 18, 9, 3).fill('#c9ccd6').stroke({ color: C.ink, width: 2.5 });
}

class FieldCheckRoomView implements SceneView {
  readonly root = new Container();
  private readonly prompt = new HudPrompt();
  private readonly board = clipboard();

  constructor(private readonly room: Container, private readonly ctx: GameContext, private readonly sim: AbductSimulation, private readonly demo: FieldCheckAbduction) {
    this.board.alpha = 0;
    // under the room's HUD, so it falls behind the TIME chip and the meters
    const hud = room.getChildByLabel('hud');
    if (hud) room.addChildAt(this.board, room.getChildIndex(hud));
    this.root.addChild(room);
    if (!hud) this.root.addChild(this.board);
    this.root.addChild(this.prompt);
  }

  sync(): void {
    const { elapsed, body, delivered, failure, camera } = this.sim;
    const rm = this.ctx.reducedMotion;
    const k = this.demo.clatterT;
    const clatter = k >= 0;
    // the clipboard falls down the beam and lands flat beside the specimen (already down under
    // reduced motion); gone with the prompt once the room fails or delivers
    this.board.alpha = clatter && !delivered && !failure ? Math.min(1, (CLATTER_SEC - k) / 0.3) : 0;
    if (this.board.alpha > 0) {
      const fall = Math.min(1, k / Math.max(1e-6, this.demo.dropSec));
      // lands on its edge, leaning, on the bedroom floor
      const floor = ROOM_FLOOR - 27 - camera.y;
      this.board.position.set(this.demo.dropX - camera.x, -40 + (floor + 40) * fall * fall);
      this.board.rotation = fall * (Math.PI * 2 - 0.18);
    }
    this.prompt.visible = !delivered && !failure && (clatter || body.chestX < 540);
    if (this.prompt.visible) {
      const { prompts } = tr().fieldCheck;
      const text = clatter ? prompts.clatter : prompts.doorLip;
      this.prompt.sync(VIEW_W / 2, 803, 52, text, 20, 'release', elapsed, rm);
    }
  }

  dispose(): void { this.root.removeChild(this.room); }
}
