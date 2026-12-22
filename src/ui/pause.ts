// The pause card: the live flight or room waits frozen under it (`SceneManager.cover`) and the shift clock is
// stopped. Leaving a shift goes through it, so one stray tap never throws away delivered specimens (REGRESSIONS U1).
import { Container, Graphics } from 'pixi.js';
import type { Scene } from '../contracts';
import { VIEW_H, VIEW_W } from '../contracts';
import type { Shell } from '../core/shell';
import { ViewSlot, type SceneView } from '../core/gfx/scene';
import { Label, Paragraph } from '../core/gfx/text';
import { fmt, tr } from '../i18n';
import { C } from './theme';
import { ButtonView } from './views/button';
import { highlightedPanel } from './views/menu-decor';
import { Button } from './widgets';

/** What the player was doing. `leaving`: they asked to abandon from the room choice, so the card only confirms. */
export type PausedAt = 'flight' | 'room' | 'leaving';

export interface PauseActions {
  resume(): void;
  options?(): void;
  /** In a room: start this room again. */
  restart?(): void;
  /** Start the whole shift again from its launch, with nobody aboard. */
  retryShift?(): void;
  /** In a room: give it up and choose what next. */
  leave?(): void;
  abandon?(): void;
}

const X = 40;
const W = VIEW_W - 2 * X;
const TOP = 236;
const BODY_Y = TOP + 92;
const BUTTON_H = 72;
const GAP = 14;

export class PauseScene implements Scene {
  t = 0;
  readonly title: string;
  readonly body: string;
  readonly buttons: readonly { button: Button; act: () => void }[];
  readonly height: number;
  private readonly look = new ViewSlot(() => new PauseView(this));

  /** @param aboard Specimens this shift has already delivered, which leaving would lose. */
  constructor(private readonly shell: Shell, at: PausedAt, aboard: number, actions: PauseActions) {
    const p = tr().pause;
    this.title = at === 'leaving' ? p.confirm : p.title;
    const stake = aboard > 0 ? fmt(p.aboard, { n: aboard }) : p.nobody;
    this.body = at === 'leaving' ? stake : `${p.clock} ${stake}`;
    const rows: [string, 'primary' | 'secondary' | 'ghost' | 'danger', (() => void) | undefined][] = [
      [at === 'leaving' ? p.keep : p.resume, 'primary', actions.resume],
      [p.restart, 'secondary', actions.restart],
      [p.retryShift, 'secondary', actions.retryShift],
      [tr().options.button, 'secondary', actions.options],
      [p.leave, 'ghost', actions.leave],
      [tr().deepChoice.abandon, 'danger', actions.abandon],
    ];
    let y = BODY_Y + 100;
    this.buttons = rows.flatMap(([label, kind, act]) => {
      if (!act) return [];
      const button = new Button(X + 26, y, W - 52, BUTTON_H, label, kind, 25);
      y += BUTTON_H + GAP;
      return [{ button, act }];
    });
    this.height = y + 12 - TOP;
  }

  update(dt: number): void {
    this.t += dt;
    for (const { button, act } of this.buttons) if (button.update(this.shell.ctx.pointer, dt)) return act();
  }

  get view(): Container {
    return this.look.get().root;
  }

  render(): void {
    this.look.peek()?.sync();
  }

  dispose(): void {
    this.look.destroy();
  }
}

class PauseView implements SceneView {
  readonly root = new Container();
  private readonly buttons: ButtonView[];

  constructor(s: PauseScene) {
    this.buttons = s.buttons.map(({ button }) => new ButtonView(button));
    const body = new Paragraph({ size: 19, color: C.text, weight: 600, lineHeight: 26 });
    body.setBlock(s.body, X + 26, BODY_Y, W - 52);
    this.root.addChild(
      new Graphics().rect(0, 0, VIEW_W, VIEW_H).fill({ color: C.night, alpha: 0.72 }),
      highlightedPanel(new Graphics(), X, TOP, W, s.height, { fill: C.panel, r: 24, lineW: 4, shadow: 6 }),
      new Label({ face: 'display', size: 36, weight: 900, color: C.mint, outline: C.ink }).set(s.title, VIEW_W / 2, TOP + 52, W - 52),
      body, ...this.buttons,
    );
  }

  sync(): void {
    for (const b of this.buttons) b.sync();
  }
}
