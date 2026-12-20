import { Graphics, type Container } from 'pixi.js';
import { clamp, Joint, type Ragdoll } from '../ragdoll';
import type { Human } from '../rooms/layout';
import { INK } from './pieces';

/** A small hinged detail drawn in the part's local coordinates. Its pivot rides the real joint.
 * Drag resists the joint's motion, so a change of direction flicks the loose end back. */
export class LooseDetail {
  private speed = 0;
  private swing = 0;
  private readonly rest: number;

  constructor(private readonly g: Graphics, private readonly joint: Joint) {
    this.rest = g.rotation;
  }

  sync(body: Ragdoll, dt: number, rm: boolean): void {
    if (rm) {
      this.speed = this.swing = 0;
    } else if (dt > 0) {
      const angle = this.g.parent!.rotation + this.rest;
      const wind = body.speedX(this.joint) * Math.cos(angle) + body.speedY(this.joint) * Math.sin(angle);
      const target = clamp(wind / 410, -0.65, 0.65);
      this.speed += (180 * (target - this.swing) - 13 * this.speed) * dt;
      this.swing = clamp(this.swing + this.speed * dt, -0.85, 0.85);
    }
    this.g.rotation = this.rest + this.swing;
  }
}

/** Draw from the fastening downwards. Offsets match the seams on each specimen's artwork. */
export function addDetail(human: Human, end: Joint, parent: Container): LooseDetail | undefined {
  let g: Graphics;
  if (end === Joint.Pelvis && human === 'doyle') {
    // One corner of the long johns' rear flap has popped its button.
    g = new Graphics().moveTo(-6, 0).lineTo(6, 0).lineTo(8, 17).quadraticCurveTo(2, 22, -6, 18)
      .closePath().fill('#dc6866').stroke({ width: 2.5, color: INK, join: 'round' });
    g.circle(1, 13, 2).fill('#ffe49b');
    g.position.set(-21, 79);
    g.rotation = 0.48;
  } else if (end === Joint.Head && (human === 'larry' || human === 'doc')) {
    g = new Graphics().moveTo(-6, 0).quadraticCurveTo(-8, 12, 10, 19)
      .quadraticCurveTo(4, 9, 6, 0).fill(human === 'larry' ? '#594050' : '#f1e5d3')
      .stroke({ width: 2.6, color: INK, join: 'round', cap: 'round' });
    g.position.set(-6, -70);
    g.rotation = 2.95;
  } else if (end === Joint.Pelvis && human === 'mabel') {
    g = new Graphics().moveTo(-4, 0).lineTo(4, 0).quadraticCurveTo(8, 14, 4, 29)
      .lineTo(0, 25).lineTo(-5, 28).closePath().fill('#bd80a0').stroke({ width: 2, color: INK });
    g.position.set(-21, 56);
    g.rotation = 0.64;
  } else if (end === Joint.NearFoot && human === 'dave') {
    g = new Graphics().moveTo(0, 0).lineTo(0, 7).stroke({ width: 3, color: INK })
      .circle(0, 9, 5).fill('#ffedc9').stroke({ width: 2, color: INK });
    g.position.set(6, 53);
    g.rotation = -2.4;
  } else return;
  g.label = 'loose-detail';
  parent.addChild(g);
  return new LooseDetail(g, end);
}
