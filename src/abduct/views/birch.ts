import { Container, Graphics } from 'pixi.js';
import type { Assets } from '../../contracts';
import { P_PUFF, PC, type Particles } from '../../core/fx';
import { Label } from '../../core/gfx/text';
import { tr } from '../../i18n';
import { artSprite } from '../../ui/views/art';
import type { AbductSimulation } from '../simulation';

function piece(assets: Assets, key: string, x: number, y: number, fallback: () => Graphics): Container {
  const layer = artSprite(assets, 'room/' + key) ?? fallback();
  layer.position.set(x, y);
  return layer;
}

/** Label of Mabel's flour print in the display tree (tests). */
export const FLOUR_PRINT_LABEL = 'flour-print';
/**
 * Where the flour print lies (centre of the 190x64 art): on the bench top, under where Mabel slept, its front edge
 * over the cushion's lip. Her body rests just above it, so it shows as soon as she is lifted clear.
 */
const FLOUR_X = 203;
const FLOUR_Y = 574;
/** She has left the bench once her chest is this far (px) above where it rested, or this far along the bench. */
const LIFT_UP = 22;
const LIFT_ALONG = 60;
/** Seconds the print takes to show through the puff of flour. */
const SETTLE = 0.45;
const FLOUR = '#fff3df';

/**
 * The flour print without its art: a pale spill with a baker-shaped bare patch, all fills. Powder has no line, and a
 * pale line round a shape is how solid obstacles are marked (docs/REGRESSIONS.md A3), so nothing here is stroked.
 */
function flourFallback(): Graphics {
  const g = new Graphics()
    .ellipse(-3, 6, 88, 22).fill({ color: FLOUR, alpha: 0.28 })
    .ellipse(-3, 5.5, 74, 17).ellipse(-35, 4.5, 46, 18.5).ellipse(29, 7, 41, 15.5).fill({ color: FLOUR, alpha: 0.92 })
    .ellipse(-75, 0, 6.5, 3.5).ellipse(-59, 5, 14.5, 7.8).roundRect(-41, -3, 45, 16, 7);
  // arms flung wide, legs apart: each limb is a filled bar
  for (const [x1, y1, x2, y2] of [[-35, -1, -45, -12], [-33, 11, -19, 22], [3, 1, 56, -8], [3, 9, 62, 16]] as const) {
    const d = Math.hypot(x2 - x1, y2 - y1);
    const nx = (y1 - y2) / d * 3.4;
    const ny = (x2 - x1) / d * 3.4;
    g.poly([x1 + nx, y1 + ny, x2 + nx, y2 + ny, x2 - nx, y2 - ny, x1 - nx, y1 - ny]);
  }
  return g.fill({ color: '#7f6066', alpha: 0.7 });
}

export class BirchRoomDecor {
  readonly root = new Container();
  private readonly dough?: Container;
  private readonly imprint?: Container;
  private readonly wheel?: Graphics;
  /** Where Mabel's chest rested on the bench. */
  private readonly restX: number;
  private readonly restY: number;
  private lifted = false;
  /** 0 to 1: how far the print has shown through the puff. */
  private settled = 0;

  constructor(private readonly sim: AbductSimulation, assets: Assets) {
    const { human, item, roofExit } = sim.room;
    this.restX = sim.body.chestX;
    this.restY = sim.body.chestY;
    if (human === 'mabel') {
      this.imprint = piece(assets, 'bakery_flour_imprint', FLOUR_X, FLOUR_Y, flourFallback);
      this.imprint.label = FLOUR_PRINT_LABEL;
      this.imprint.visible = false;
      const bowl = piece(assets, 'bakery_dough_bowl', 338, 635, () =>
        new Graphics().ellipse(0, 0, 38, 15).fill('#a36484'));
      this.dough = piece(assets, 'bakery_dough', 338, 614, () =>
        new Graphics().ellipse(0, 0, 32, 15).fill('#e6c997'));
      // a wooden spoon left in the dough, so the bowl reads as baking and not as a pie
      const spoon = new Graphics().moveTo(344, 618).lineTo(381, 576).stroke({ color: '#3a2a3c', width: 7, cap: 'round' })
        .moveTo(344, 618).lineTo(381, 576).stroke({ color: '#c99a62', width: 4, cap: 'round' })
        .ellipse(341, 621, 8, 5).fill('#c99a62').stroke({ color: '#3a2a3c', width: 2 });
      const keys = new Graphics().circle(510, 663, 7).stroke({ color: '#f0cc8a', width: 3 })
        .moveTo(515, 664).lineTo(532, 657).lineTo(533, 662).moveTo(525, 661).lineTo(527, 666)
        .stroke({ color: '#f0cc8a', width: 4 });
      const bag = new Label({ size: 11, weight: 900, color: '#624555' }).set('LARRY', 552, 644, 42);
      this.root.addChild(this.imprint, bowl, spoon, this.dough, keys, bag);
    } else if (human === 'nora') {
      const { x, y } = roofExit ? { x: 685, y: 177 } : item.sprite;
      const note = new Label({ size: 9, weight: 900, color: '#503547' }).set(tr().birch.alarm, x + 24, y + 11, 34);
      const can = new Graphics().roundRect(65, 632, 44, 29, 6).fill('#8198a1').stroke({ color: '#372a46', width: 3 })
        .moveTo(69, 647).quadraticCurveTo(46, 616, 73, 625).moveTo(106, 647).lineTo(125, 627)
        .stroke({ color: '#8198a1', width: 6 });
      this.root.addChild(note, can);
    } else {
      const wheel = this.wheel = new Graphics().circle(0, 0, 36).stroke({ color: '#211e34', width: 7 })
        .circle(0, 0, 31).stroke({ color: '#a4a6ac', width: 2 });
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        wheel.moveTo(0, 0).lineTo(Math.cos(a) * 29, Math.sin(a) * 29);
      }
      wheel.stroke({ color: '#879ba9', width: 2 }).circle(0, 0, 5).fill('#d2a674');
      wheel.position.set(233, 520);
      this.root.addChild(wheel);
    }
  }

  /**
   * Mabel leaves the bench: a short puff of flour off the bench and off her back, and a sprinkle of grains. Called
   * every frame before `sync`. Reduced motion gets no puff: the print is simply there.
   */
  burst(fx: Particles, reduced: boolean): void {
    if (!this.imprint || this.lifted) return;
    const { chestX, chestY } = this.sim.body;
    if (this.restY - chestY < LIFT_UP && Math.abs(chestX - this.restX) < LIFT_ALONG) return;
    this.lifted = true;
    if (reduced) return;
    // a low cloud off the bench: big and small puffs, none in a row
    for (let i = 0; i < 7; i++) {
      const x = FLOUR_X - 78 + i * 26 + (fx.rnd() - 0.5) * 24;
      const size = i % 2 === 0 ? 22 + fx.rnd() * 8 : 12 + fx.rnd() * 5;
      fx.spawn(P_PUFF, x, FLOUR_Y + 4 + (fx.rnd() - 0.5) * 20, (x - FLOUR_X) * 0.5 + (fx.rnd() - 0.5) * 30, -40 - fx.rnd() * 55, 0.6 + fx.rnd() * 0.4, size, PC.paper, -16, 2.4);
    }
    // what was on her back falls off her, and a few grains jump
    for (let i = 0; i < 4; i++) {
      fx.spawn(P_PUFF, chestX - 50 + i * 34 + (fx.rnd() - 0.5) * 12, chestY + 14, (fx.rnd() - 0.5) * 40, 20 + fx.rnd() * 40, 0.45 + fx.rnd() * 0.2, 9 + fx.rnd() * 4, PC.paper, 60, 2);
    }
    for (let i = 0; i < 6; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      fx.spawn(P_PUFF, FLOUR_X + side * (20 + fx.rnd() * 60), FLOUR_Y + 2, side * (30 + fx.rnd() * 70), -150 + fx.rnd() * 70, 0.5 + fx.rnd() * 0.15, 3 + fx.rnd() * 1.2, PC.white, 430, 0.6);
    }
  }

  sync(dt: number, reduced: boolean): void {
    const { elapsed } = this.sim;
    if (this.imprint && this.dough) {
      if (this.lifted && this.settled < 1) this.settled = reduced ? 1 : Math.min(1, this.settled + dt / SETTLE);
      this.imprint.visible = this.lifted;
      this.imprint.alpha = this.settled * this.settled * (3 - 2 * this.settled);
      const rise = reduced ? 1 : Math.min(1, (elapsed % 7) / 6.8);
      this.dough.scale.set(0.78 + rise * 0.28, 0.70 + rise * 0.33);
    }
    if (this.wheel) this.wheel.rotation = reduced ? 0 : elapsed * 0.55;
  }
}
