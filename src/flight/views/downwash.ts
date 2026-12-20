// The saucer lights up the near side of a roof and ruffles leaves and water.
// All of this sits below gameplay tells. The ripples are broken strokes, never a ring.
import { Container, Graphics, type Sprite } from 'pixi.js';
import { GLOW, Glow, glowTexture } from '../../core/gfx/glow';
import type { DeepMap, PropDef } from '../../levels/types';
import { propSize } from '../props';
import { SHIP, SHIP_BOTTOM, SHIP_LEFT, SHIP_RIGHT } from '../ship-hull';

/** A short-range breeze with a soft falloff. */
export function breeze(dx: number, dy: number): number {
  const falloff = Math.max(0, 1 - (dx * dx + dy * dy) / (180 * 180));
  return falloff * falloff;
}

/** Shared by a tree and its shadow. Always start from the original pose, including when motion is switched off. */
export function sway(sprite: Sprite, p: PropDef, x: number, y: number, sx: number, sy: number, t: number, rm: boolean): void {
  const wind = rm ? 0 : Math.sin(t * 1.7 + p.x * 0.008 + p.y * 0.01);
  const push = rm ? 0 : breeze(p.x - sx, p.y - sy);
  sprite.position.set(x + wind * 2 + (p.x - sx) * push * 0.15, y + (p.y - sy) * push * 0.15);
  sprite.rotation = (p.rot ?? 0) + wind * 0.026 + push * 0.07;
}

// Clearance for the whole wavelet, using the same patches as drawPierGround and the hull bounds.
// Conservative at the curved bow and stern. Props (including boats) paint over the sea.
function clearance(map: DeepMap, x: number, y: number): number {
  if (map.theme === 'ship') return Math.max(SHIP_LEFT - x, x - SHIP_RIGHT, SHIP.bowTop - y, y - SHIP_BOTTOM);
  let d = Infinity;
  if (map.ground) for (const p of map.ground) {
    if (p.key !== 'flight/ground_sea') d = Math.min(d, Math.max(p.x - x, x - p.x - p.w, p.y - y, y - p.y - p.h));
  }
  return d;
}

class SeaWake {
  readonly root = new Container();
  private readonly reflection: Graphics[] = [];
  private readonly waves: Graphics[] = [];
  private last = -Infinity;
  private next = 0;
  private readonly times = new Float64Array(4).fill(-Infinity);

  constructor(private readonly map: DeepMap) {
    for (let i = 0; i < this.times.length; i++) {
      const wave = new Graphics()
        .moveTo(-74, 3).quadraticCurveTo(-66, 26, -28, 29)
        .moveTo(-15, 31).lineTo(-4, 31)
        .moveTo(35, 29).quadraticCurveTo(64, 21, 73, 7)
        .moveTo(61, -17).quadraticCurveTo(46, -26, 22, -28)
        .stroke({ color: '#b5e3fc', width: 3, cap: 'round' });
      this.waves.push(this.root.addChild(wave));
    }
    for (let i = 0; i < 7; i++) {
      const band = new Graphics().roundRect(-35, -2, 70, 4, 2).roundRect(41, -2, 12, 4, 2).fill('#abe4ff');
      this.reflection.push(this.root.addChild(band));
    }
  }

  sync(x: number, y: number, t: number, rm: boolean): void {
    // The light follows the saucer. Each pulse stays where it touched the water.
    const d = clearance(this.map, x, y);
    const strength = Math.min(1, Math.max(0, (d - 100) / 40));
    for (let i = 0; i < this.reflection.length; i++) {
      const band = this.reflection[i]!;
      if (!strength) {
        band.alpha = 0;
        continue;
      }
      const shimmer = Math.sin((rm ? 0 : t * 4) + i * 2.3);
      band.position.set(x + 10 * shimmer, y + 38 + i * 9);
      band.scale.x = 1 - i * 0.1 + 0.18 * shimmer;
      band.alpha = strength * (0.53 - i * 0.063) * (1 + shimmer * 0.3);
    }
    if (rm && this.last !== -Infinity) {
      this.times.fill(-Infinity);
      this.last = -Infinity;
    } else if (!rm && t - this.last >= 0.28 && d > 45) {
      this.waves[this.next]!.position.set(x, y);
      this.times[this.next] = this.last = t;
      this.next = (this.next + 1) % this.times.length;
    }
    for (let i = 0; i < this.waves.length; i++) {
      const wave = this.waves[i]!;
      const age = t - this.times[i]!;
      if (age >= 1 || age < 0) {
        wave.alpha = 0;
        continue;
      }
      const scale = 0.56 + age;
      wave.scale.set(scale);
      wave.alpha = Math.min(1, Math.max(0, (clearance(this.map, wave.x, wave.y) - 78 * scale) / 24))
        * 0.38 * Math.sin(Math.PI * age) * (1 - age);
    }
  }
}

export class Downwash {
  readonly air = new Container();
  readonly sea: SeaWake | null;
  private readonly cloud = new Container();
  private readonly surfaces: { prop: PropDef; rx: number; ry: number; cos: number; sin: number; light: Glow }[] = [];

  constructor(private readonly map: DeepMap) {
    this.sea = map.theme === 'ship' || map.theme === 'pier' ? new SeaWake(map) : null;
    // A passing cloud casts a soft shadow across the ground, well under every detector.
    const shade = glowTexture(GLOW.dark);
    this.cloud.addChild(new Glow(shade).place(-100, 4, 150, 88, 0.33),
      new Glow(shade).place(0, -30, 138, 126, 0.36), new Glow(shade).place(115, 2, 170, 80, 0.3));
    this.air.addChild(this.cloud);
    const spill = glowTexture('125,210,255');
    for (const p of [...map.props, ...map.targets.map(target => target.building)]) {
      const { w, h } = propSize(p);
      if (Math.min(w, h) < 70) continue;
      const light = new Glow(spill, true).place(0, 0, Math.min(95, w * 0.51), Math.min(90, h * 0.51));
      this.surfaces.push({ prop: p, rx: w * 0.36, ry: h * 0.36, cos: Math.cos(p.rot ?? 0), sin: Math.sin(p.rot ?? 0), light });
      this.air.addChild(light);
    }
  }

  sync(x: number, y: number, t: number, rm: boolean, dawn: number): void {
    this.sea?.sync(x, y, t, rm);
    this.cloud.visible = !rm;
    if (!rm) {
      const span = this.map.w + 600;
      const lap = t * 46 / span;
      this.cloud.position.set(lap % 1 * span - 300, this.map.h * ((0.75 + Math.floor(lap) * 0.39) % 1));
    }
    for (const { prop, rx, ry, cos, sin, light } of this.surfaces) {
      // Clamp in the roof's own axes, including diagonal buildings and tree crowns.
      const dx = x - prop.x, dy = y - prop.y;
      const u = Math.max(-rx, Math.min(rx, dx * cos + dy * sin));
      const v = Math.max(-ry, Math.min(ry, dy * cos - dx * sin));
      const px = prop.x + u * cos - v * sin;
      const py = prop.y + u * sin + v * cos;
      light.alpha = 0.36 * (1 - dawn * 0.5) * breeze(x - px, y - py);
      if (light.alpha > 0) light.position.set(px, py);
    }
  }
}
