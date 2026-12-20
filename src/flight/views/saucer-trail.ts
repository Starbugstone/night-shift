import { Container, Graphics } from 'pixi.js';
import { trailOf, type TrailStyle } from '../../levels/cosmetics';
import { SAUCER, type Saucer } from '../sim';

const STEP = 0.04;
const UNDER_HULL = 3; // 0.12 s = 52 px at cruising speed
const MARKS = 6;
const SAMPLES = UNDER_HULL + MARKS + 1;

/** A short history of the flight path. Integrate velocity so the Bay's stationary preview
 * can fly its circle too, and a checkpoint teleport never draws a line across the map. */
export class SaucerTrail {
  readonly root = new Container();
  private readonly sets = new Map<TrailStyle, Container>();
  private active!: Container;
  private bars = true;
  private readonly x = new Float32Array(SAMPLES);
  private readonly y = new Float32Array(SAMPLES);
  private elapsed = 0;

  constructor() {
    this.root.visible = false;
    for (const style of ['bars', 'dots', 'bubbles'] as const) {
      const set = new Container();
      for (let i = 0; i < MARKS; i++) {
        for (let row = -1; row <= 1; row++) {
          const g = new Graphics();
          if (style === 'bars') g.roundRect(-8, -2, 16, 4, 2).fill(0xffffff);
          else if (style === 'dots') g.circle(0, (i % 2 ? 2 : -2) * row, 2.8 - i * 0.2).fill(0xffffff);
          else g.circle(0, ((i * 7) % 5) - 2, 2.2 + i * 0.7).stroke({ color: 0xffffff, width: 1.6 });
          g.alpha = (1 - i / MARKS) * (row === 0 ? 1 : 0.78);
          set.addChild(g);
        }
      }
      this.sets.set(style, set);
      this.root.addChild(set);
    }
  }

  wear(id: string): void {
    const trail = trailOf(id);
    this.active = this.sets.get(trail.style)!;
    for (const set of this.sets.values()) set.visible = set === this.active;
    this.active.tint = trail.color;
    this.bars = trail.style === 'bars';
  }

  sync(s: Saucer, speed: number, dt: number, rm: boolean): void {
    const on = !rm && speed > 0.35 && s.stun <= 0;
    if (!on) {
      this.root.visible = false;
      return;
    }
    const x = this.x, y = this.y;
    if (!this.root.visible || dt < 0 || dt > STEP * SAMPLES) {
      // Start with a straight wake, including the first frame in the Bay.
      this.elapsed = 0;
      for (let i = 0; i < SAMPLES; i++) {
        x[i] = -s.vx * STEP * i;
        y[i] = -s.vy * STEP * i;
      }
    } else {
      for (let i = 0; i < SAMPLES; i++) {
        x[i] = x[i]! - s.vx * dt;
        y[i] = y[i]! - s.vy * dt;
      }
      this.elapsed += dt;
      while (this.elapsed >= STEP) {
        this.elapsed -= STEP;
        x.copyWithin(1, 0);
        y.copyWithin(1, 0);
        x[0] = -s.vx * this.elapsed;
        y[0] = -s.vy * this.elapsed;
      }
    }
    this.root.visible = true;
    this.root.alpha = (speed - 0.35) * 0.95;
    // Interpolate at fixed ages, avoiding a step each time the sample window advances.
    const f = this.elapsed / STEP;
    let px = 0, py = 0, ox = 0, oy = 0;
    for (let i = UNDER_HULL; i < SAMPLES; i++) {
      const dx = x[i]! - x[i - 1]!, dy = y[i]! - y[i - 1]!;
      const cx = x[i]! - f * dx, cy = y[i]! - f * dy;
      // Strand spacing narrows with the exhaust speed.
      const spread = 24 / (STEP * SAUCER.maxSpeed);
      const nx = -(dy * (1 - f) + (y[i - 1]! - y[i - 2]!) * f) * spread;
      const ny = (dx * (1 - f) + (x[i - 1]! - x[i - 2]!) * f) * spread;
      if (i > UNDER_HULL) {
        for (let row = -1; row <= 1; row++) {
          const mark = this.active.children[(i - UNDER_HULL - 1) * 3 + row + 1]!;
          const ax = px + row * ox, ay = py + row * oy;
          const bx = cx + row * nx, by = cy + row * ny;
          mark.position.set((ax + bx) / 2, (ay + by) / 2);
          if (this.bars) {
            mark.rotation = Math.atan2(by - ay, bx - ax);
            mark.scale.set((Math.hypot(bx - ax, by - ay) + 1) / 16, 1 - (i - UNDER_HULL - 1) * 0.11);
          }
        }
      }
      px = cx; py = cy; ox = nx; oy = ny;
    }
  }
}
