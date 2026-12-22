// v0.2 helpers & bay: the one-time note after a save's shop upgrades became helpers (src/levels/economy.ts
// settleEconomy). Work Orders shows it over the list until the player reads it; it takes every tap while open.
import { Container, Graphics } from 'pixi.js';
import type { Assets, PointerState } from '../contracts';
import { VIEW_H, VIEW_W } from '../contracts';
import type { Shell } from '../core/shell';
import { easeOutBack } from '../core/fx';
import { Label, Paragraph } from '../core/gfx/text';
import { dismissEconomyNote } from '../levels/economy';
import { fmt, tr } from '../i18n';
import { C } from './theme';
import { Button } from './widgets';
import { ButtonView } from './views/button';
import { highlightedPanel } from './views/menu-decor';
import { VrellPortrait } from './views/portrait';

/** The card, centred over Work Orders (tests/ui-economy-note.test.ts checks the text fits). */
export const NOTE_CARD = { x: 28, y: 188, w: VIEW_W - 56, h: 580 } as const;
export const NOTE_BODY = { x: NOTE_CARD.x + 30, y: NOTE_CARD.y + 196, w: NOTE_CARD.w - 60 } as const;

export class EconomyNoteCard {
  open = true;
  t = 0;
  readonly ok = new Button(NOTE_CARD.x + 30, NOTE_CARD.y + NOTE_CARD.h - 166, NOTE_CARD.w - 60, 68, '', 'primary', 26);
  readonly options = new Button(NOTE_CARD.x + 30, NOTE_CARD.y + NOTE_CARD.h - 86, NOTE_CARD.w - 60, 60, '', 'secondary', 22);

  constructor(private readonly shell: Shell, private readonly openOptions: () => void) {
    const n = tr().economyNote;
    this.ok.label = n.ok;
    this.options.label = n.options;
  }

  /**
   * The note's body in the current language, with the refunded Glorbs and the helpers it switched on. At the Glorb cap
   * nothing was credited, so it drops the refund (council R9, Opus P3).
   */
  body(): string {
    const note = this.shell.save.economyNote;
    const list = tr().options.list;
    const names = (note?.helpers ?? []).map((id) => list[id].name).join(tr().report.listSep);
    const glorbs = note?.glorbs ?? 0;
    return fmt(glorbs > 0 ? tr().economyNote.body : tr().economyNote.bodyNoRefund, { glorbs, names });
  }

  update(p: PointerState, dt: number): void {
    this.t += dt;
    if (this.ok.update(p, dt)) this.dismiss();
    else if (this.options.update(p, dt)) {
      this.dismiss();
      this.openOptions();
    }
  }

  private dismiss(): void {
    this.open = false;
    this.shell.setSetting(dismissEconomyNote(this.shell.save));
  }
}

const TITLE = { face: 'display', size: 25, color: C.mint, weight: 900, outline: C.ink } as const;
const BODY = { size: 18, color: C.text, weight: 600, align: 'left', lineHeight: 25 } as const;

export class EconomyNoteView {
  readonly root = new Container();
  private readonly card = new Container();
  private readonly ok: ButtonView;
  private readonly options: ButtonView;
  private readonly portrait: VrellPortrait;

  constructor(private readonly note: EconomyNoteCard, assets: Assets) {
    const c = NOTE_CARD;
    this.ok = new ButtonView(note.ok);
    this.options = new ButtonView(note.options);
    this.portrait = new VrellPortrait(assets, c.x + c.w / 2, c.y + 104, 104);
    const body = new Paragraph(BODY);
    body.setBlock(note.body(), NOTE_BODY.x, NOTE_BODY.y, NOTE_BODY.w);
    this.card.pivot.set(c.x + c.w / 2, c.y + c.h / 2);
    this.card.position.set(c.x + c.w / 2, c.y + c.h / 2);
    this.card.addChild(
      highlightedPanel(new Graphics(), c.x, c.y, c.w, c.h, { fill: C.panel, r: 24, stroke: C.mint, lineW: 4, shadow: 8 }),
      this.portrait.root,
      new Label(TITLE).set(tr().economyNote.title, c.x + c.w / 2, c.y + 176, c.w - 40),
      body, this.ok, this.options,
    );
    this.root.addChild(new Graphics().rect(0, 0, VIEW_W, VIEW_H).fill('rgba(8,5,24,0.72)'), this.card);
  }

  sync(t: number, rm: boolean): void {
    const n = this.note;
    this.root.visible = n.open;
    if (!n.open) return;
    this.card.scale.set(rm ? 1 : 0.85 + 0.15 * easeOutBack(Math.min(1, n.t / 0.3), 2));
    this.portrait.sync(t, rm);
    this.ok.sync();
    this.options.sync();
  }
}
