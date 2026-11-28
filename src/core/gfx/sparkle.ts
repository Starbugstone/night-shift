// Sparkles: the glint that says "this one is special" (the hunt marker of docs/REGRESSIONS.md F19 is its first user).
// One crisp four-ray glint, painted once, and a crown of them that twinkle in turn round a spot. A twinkle pops in
// with a little overshoot, turns slowly while it lingers and shrinks away; the next one comes up somewhere else on the
// crown, so it never reads as three lamps blinking in place. Reduced motion shows the crown still.
//
// Tell language: a sparkle is white with a mint fringe and an ink edge (mint = you and your goals). It is never amber
// (about to happen) or red (it has you), and it has no arc or disc that could pass for a detector, a fuse or a lock
// ring. `SPARKLE_RGB` is the whole palette; tests/flight-hunt-marker.test.ts paints the glint and checks every colour.
import { Container, Sprite, type Texture } from 'pixi.js';
import { GLOW } from '../fx';
import { paintedTexture } from './textures';

/** Every colour a sparkle is painted with (r,g,b). */
export const SPARKLE_RGB = { core: GLOW.white, fringe: GLOW.mint, ink: '27,20,51' } as const;

/** Side of the glint texture in logical px (its long rays reach 22 px from the centre). */
export const GLINT_SIZE = 48;
const TAU = Math.PI * 2;

function glintPath(g: CanvasRenderingContext2D, c: number, long: number): void {
  // eight tips: four long rays on the axes, four short ones between them, with hollow sides
  const short = long * 0.34;
  const waist = long * 0.13;
  g.beginPath();
  g.moveTo(c, c - long);
  for (let i = 1; i <= 8; i++) {
    const tip = i * TAU / 8 - Math.PI / 2;
    const mid = tip - TAU / 16;
    const r = i % 2 === 0 ? long : short;
    g.quadraticCurveTo(c + Math.cos(mid) * waist, c + Math.sin(mid) * waist, c + Math.cos(tip) * r, c + Math.sin(tip) * r);
  }
  g.closePath();
}

/**
 * The glint on a `size`² canvas: a soft mint bloom, an ink edge so it reads on a pale roof as well as on the night
 * ground, a mint fringe and a white star. `rgb` is the palette (tests swap it for the mutation check).
 */
export function paintGlint(g: CanvasRenderingContext2D, size: number, rgb: { core: string; fringe: string; ink: string } = SPARKLE_RGB): void {
  const c = size / 2;
  const long = size * 0.44;
  const bloom = g.createRadialGradient(c, c, 0, c, c, size * 0.36);
  bloom.addColorStop(0, `rgba(${rgb.fringe},0.5)`);
  bloom.addColorStop(1, `rgba(${rgb.fringe},0)`);
  g.fillStyle = bloom;
  g.fillRect(0, 0, size, size);
  g.lineJoin = 'round';
  glintPath(g, c, long);
  g.strokeStyle = `rgba(${rgb.ink},0.8)`;
  g.lineWidth = size * 0.085;
  g.stroke();
  g.strokeStyle = `rgba(${rgb.fringe},1)`;
  g.lineWidth = size * 0.036;
  g.stroke();
  g.fillStyle = `rgba(${rgb.core},1)`;
  g.fill();
}

/** The glint texture, painted once through the kit (so a lost GPU context repaints it). */
export function glintTexture(): Texture {
  return paintedTexture('sparkle|glint', GLINT_SIZE, GLINT_SIZE, (g) => paintGlint(g, GLINT_SIZE));
}

/**
 * How big a twinkle is at `p` (0 … 1 of its life): up in the first fifth with a small overshoot, then a slow fall that
 * speeds up at the end. 0 outside its life.
 */
export function twinkle(p: number): number {
  if (p <= 0 || p >= 1) return 0;
  if (p < 0.2) {
    const k = p / 0.2 - 1;
    return 1 + 3 * k * k * k + 2 * k * k;
  }
  const k = (p - 0.2) / 0.8;
  return 1 - k * k;
}

/** A number in 0 … 1 from two integers (no state, no allocation). */
function hash(a: number, b: number): number {
  const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

/** Seconds between two twinkles of one glint, and how long one lasts. */
export const TWINKLE = { period: 1.9, life: 1.25 } as const;

/**
 * `count` glints on a circle. Each owns a slice of the circle and twinkles at a new place in it every period, the
 * big ones (every other glint) and the small ones out of step. Built once; `sync` only moves, turns, scales and fades.
 */
export class SparkleCrown {
  readonly root = new Container();
  readonly glints: Sprite[] = [];
  private shown = true;

  /** `big`, `small`: tip-to-tip size of the two kinds of glint, in px. */
  constructor(private readonly count = 6, private readonly big = 44, private readonly small = 27) {
    const texture = glintTexture();
    for (let i = 0; i < count; i++) {
      const glint = new Sprite(texture);
      glint.anchor.set(0.5);
      glint.alpha = 0;
      this.glints.push(glint);
      this.root.addChild(glint);
    }
  }

  /**
   * `on`: shown at all (a real state change: `visible`). Centre (x, y), radius `r`. `time` in seconds, only forward.
   * `gapAt`, `gap`: an arc of the circle (its middle angle and its width, radians) the glints keep out of.
   */
  sync(on: boolean, x: number, y: number, r: number, time: number, reduced: boolean, gapAt = 0, gap = 0): void {
    if (on !== this.shown) {
      this.shown = on;
      this.root.visible = on;
    }
    if (!on) return;
    const n = this.count;
    const from = gapAt + gap / 2;
    const arc = TAU - gap;
    for (let i = 0; i < n; i++) {
      const glint = this.glints[i]!;
      const size = (i % 2 === 0 ? this.big : this.small) / GLINT_SIZE;
      if (reduced) {
        const a = from + arc * (i + 0.5) / n;
        glint.position.set(x + Math.cos(a) * r, y + Math.sin(a) * r);
        glint.rotation = 0;
        glint.scale.set(size * 0.82);
        glint.alpha = 1;
        continue;
      }
      // golden-ratio stagger: neighbours on the circle never fire one after the other
      const clock = time + ((i * 0.618) % 1) * TWINKLE.period;
      const cycle = Math.floor(clock / TWINKLE.period);
      const level = twinkle((clock - cycle * TWINKLE.period) / TWINKLE.life);
      if (level <= 0) {
        glint.alpha = 0;
        continue;
      }
      const a = from + arc * (i + 0.15 + 0.7 * hash(i, cycle)) / n;
      const far = r + (hash(i + 17, cycle) - 0.5) * 10;
      glint.position.set(x + Math.cos(a) * far, y + Math.sin(a) * far);
      glint.rotation = ((clock - cycle * TWINKLE.period) / TWINKLE.life - 0.25) * (i % 2 === 0 ? 0.8 : -0.8);
      glint.scale.set(size * level);
      glint.alpha = level > 0.6 ? 1 : level / 0.6;
    }
  }
}
