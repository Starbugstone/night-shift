// v0.2 helpers & bay: the saucer's hull, ornament and trail looks (src/levels/cosmetics.ts), painted once through the
// texture kit so a context-loss restore repaints them (docs/PIXI-MIGRATION.md rule 13). Views only.
import type { Texture } from 'pixi.js';
import type { Assets } from '../../contracts';
import { paintedTexture } from '../../core/gfx/textures';
import { ORNAMENT_SIZE, ornamentOf, paintOf, trailOf, type HullPalette } from '../../levels/cosmetics';
import { C } from '../../ui/theme';
import { artTex } from '../../ui/views/art';

const TAU = Math.PI * 2;
const RIM_COUNT = 10;

/** The stock hull's colours (its painted fallback when flight/saucer_top is missing). */
export const STOCK_HULL: HullPalette = { light: '#9fe6c6', mid: '#5fae9a', dark: '#3b7a78', deep: '#24525a', pattern: 'none', patternColor: '#ffffff' };

/** Rim lamp ring radius and y offset as fractions of the hull size (they match the art's lamp ring). */
export const LAMP_RING = { r: (58.5 / 80) / 2, y: -1 / 40 } as const;

/**
 * The hull texture for a paint at `size` px: the stock art when it loaded, else a painted hull. `out.art` says which
 * (the painted hull gets small lamp bulbs drawn over it; the art paints its own housings).
 */
export function hullTexture(assets: Assets, paintId: string, size: number, out: { art: boolean }): Texture {
  const palette = paintOf(paintId);
  if (!palette) {
    const art = artTex(assets, 'flight/saucer_top', size, size);
    out.art = art !== null;
    if (art) return art;
  } else out.art = false;
  const p = palette ?? STOCK_HULL;
  const id = palette ? paintId : 'stock';
  return paintedTexture(`flight|saucer|hull|${id}|${size}`, size, size, (g, w) => {
    g.translate(w / 2, w / 2);
    paintHull(g, w, p);
  });
}

/** The ornament's texture: its art, or a primitive fallback painted once. Null for no ornament. */
export function ornamentTexture(assets: Assets, id: string | null, size = ORNAMENT_SIZE): Texture | null {
  const def = ornamentOf(id);
  if (!def) return null;
  return artTex(assets, def.art, size, size) ?? paintedTexture(`flight|saucer|ornament|${def.id}|${size}`, size, size, (g, w) => {
    g.translate(w / 2, w / 2);
    g.scale(w / ORNAMENT_SIZE, w / ORNAMENT_SIZE);
    paintOrnament(g, def.id);
  });
}

/** A small card swatch of a trail: its style in its colour on a dark tile. */
export function trailSwatch(id: string, size: number): Texture {
  const t = trailOf(id);
  return paintedTexture(`flight|saucer|trail|${t.id}|${size}`, size, size, (g, w) => {
    g.fillStyle = C.night2;
    g.beginPath();
    g.roundRect(0, 0, w, w, w * 0.2);
    g.fill();
    g.strokeStyle = t.color;
    g.fillStyle = t.color;
    g.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const y = w * (0.3 + i * 0.2);
      const len = w * (i === 1 ? 0.62 : 0.44);
      const x0 = w * 0.82 - len;
      if (t.style === 'bars') {
        g.lineWidth = Math.max(2, w * 0.06);
        g.globalAlpha = 0.9;
        g.beginPath();
        g.moveTo(x0, y);
        g.lineTo(w * 0.82, y);
        g.stroke();
      } else {
        for (let k = 0; k < 4; k++) {
          const x = x0 + (len * k) / 3;
          g.globalAlpha = 0.35 + 0.65 * (k / 3);
          g.beginPath();
          if (t.style === 'dots') {
            g.arc(x, y, w * 0.035, 0, TAU);
            g.fill();
          } else {
            g.lineWidth = Math.max(1.5, w * 0.03);
            g.arc(x, y, w * (0.03 + 0.012 * k), 0, TAU);
            g.stroke();
          }
        }
      }
    }
    g.globalAlpha = 1;
  });
}

/** Brushed metal lit from the top left, the rim band, seams, lamp housings and the paint's pattern. */
export function paintHull(g: CanvasRenderingContext2D, w: number, p: HullPalette): void {
  const r = w / 2 - 2;
  const metal = g.createRadialGradient(-r * 0.35, -r * 0.45, r * 0.1, 0, 0, r);
  metal.addColorStop(0, p.light);
  metal.addColorStop(0.45, p.mid);
  metal.addColorStop(0.85, p.dark);
  metal.addColorStop(1, p.deep);
  g.lineJoin = 'round';
  g.beginPath();
  g.arc(0, 0, r, 0, TAU);
  g.fillStyle = metal;
  g.fill();
  paintPattern(g, r, p);
  // the rim band
  g.beginPath();
  g.arc(0, 0, r, 0, TAU);
  g.arc(0, 0, r * 0.84, 0, TAU, true);
  g.fillStyle = 'rgba(20,40,52,0.28)';
  g.fill();
  // panel seams and rivets
  g.strokeStyle = 'rgba(27,20,51,0.35)';
  g.lineWidth = 1.2;
  for (let i = 0; i < RIM_COUNT; i++) {
    const a = -Math.PI / 2 + (i + 0.5) * TAU / RIM_COUNT;
    g.beginPath();
    g.moveTo(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62);
    g.lineTo(Math.cos(a) * r * 0.96, Math.sin(a) * r * 0.96);
    g.stroke();
    g.fillStyle = 'rgba(216,255,223,0.5)';
    g.beginPath();
    g.arc(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9, 1.1, 0, TAU);
    g.fill();
  }
  g.beginPath();
  g.arc(0, 0, r * 0.84, 0, TAU);
  g.strokeStyle = 'rgba(27,20,51,0.45)';
  g.lineWidth = 1.5;
  g.stroke();
  // lamp housings
  const lampR = w * LAMP_RING.r;
  const lampY = w * LAMP_RING.y;
  for (let i = 0; i < RIM_COUNT; i++) {
    const a = -Math.PI / 2 + i * TAU / RIM_COUNT;
    g.beginPath();
    g.arc(Math.cos(a) * lampR, Math.sin(a) * lampR + lampY, 4.6, 0, TAU);
    g.fillStyle = p.deep;
    g.fill();
  }
  // shade on the bottom right, under the lip
  g.beginPath();
  g.arc(0, 0, r, -0.1, Math.PI * 0.95);
  g.arc(r * 0.06, r * 0.08, r * 0.95, Math.PI * 0.95, -0.1, true);
  g.closePath();
  g.fillStyle = 'rgba(12,20,40,0.35)';
  g.fill();
  g.beginPath();
  g.arc(0, 0, r, 0, TAU);
  g.strokeStyle = C.ink;
  g.lineWidth = 3.5;
  g.stroke();
  // The same right-rim repair as the stock SVG, scaled for Bay swatches too.
  g.save();
  g.scale(w / 160, w / 160);
  g.translate(58, 20);
  g.beginPath();
  g.moveTo(18, -11);
  g.lineTo(9, -3);
  g.lineTo(11, 1);
  g.lineTo(1, 8);
  g.strokeStyle = p.deep;
  g.lineWidth = 2.4;
  g.stroke();
  g.rotate(-55 * Math.PI / 180);
  for (const color of ['#d8a678', '#f1cea1']) {
    g.beginPath();
    g.roundRect(-12.5, -4, 25, 8, 2.7);
    g.fillStyle = color;
    g.fill();
    g.strokeStyle = C.ink;
    g.lineWidth = 1.65;
    g.stroke();
    g.fillStyle = '#dfb48a';
    g.fillRect(-3, -3, 6, 6);
    g.rotate(77 * Math.PI / 180);
  }
  g.restore();
}

/** The paint's pattern, clipped to the hull disc (fixed positions, so a repaint gives the same picture). */
function paintPattern(g: CanvasRenderingContext2D, r: number, p: HullPalette): void {
  if (p.pattern === 'none') return;
  g.save();
  g.beginPath();
  g.arc(0, 0, r - 1, 0, TAU);
  g.clip();
  g.fillStyle = p.patternColor;
  g.strokeStyle = p.patternColor;
  if (p.pattern === 'chrome') {
    // two hard reflections across the top left, like polished metal under the moon
    g.globalAlpha = 0.55;
    g.lineWidth = r * 0.16;
    g.beginPath();
    g.moveTo(-r, -r * 0.15);
    g.lineTo(r * 0.15, -r);
    g.stroke();
    g.globalAlpha = 0.35;
    g.lineWidth = r * 0.06;
    g.beginPath();
    g.moveTo(-r * 0.75, r * 0.2);
    g.lineTo(r * 0.45, -r * 0.95);
    g.stroke();
  } else if (p.pattern === 'stripes') {
    g.globalAlpha = 0.9;
    for (const x of [-r * 0.2, r * 0.12]) g.fillRect(x, -r, r * 0.16, r * 2);
  } else if (p.pattern === 'patches') {
    const blobs: readonly [number, number, number, number][] = [[-0.45, -0.35, 0.26, 0.2], [0.4, -0.5, 0.18, 0.14], [0.5, 0.35, 0.28, 0.2], [-0.3, 0.5, 0.16, 0.22], [0.05, 0.05, 0.12, 0.09]];
    for (const [x, y, rx, ry] of blobs) {
      g.beginPath();
      g.ellipse(x * r, y * r, rx * r, ry * r, x * 2, 0, TAU);
      g.fill();
    }
  } else {
    const stars: readonly [number, number, number][] = [[-0.55, -0.3, 1.6], [-0.2, -0.62, 1.1], [0.35, -0.45, 1.8], [0.6, 0.05, 1.2], [0.4, 0.5, 1.5], [-0.1, 0.6, 1.1], [-0.6, 0.3, 1.3], [0.1, -0.2, 0.9], [-0.35, 0.05, 1]];
    for (const [x, y, s] of stars) {
      g.beginPath();
      g.arc(x * r, y * r, s, 0, TAU);
      g.fill();
    }
    g.globalAlpha = 0.25;
    g.beginPath();
    g.ellipse(r * 0.1, r * 0.1, r * 0.6, r * 0.18, -0.5, 0, TAU);
    g.fill();
  }
  g.restore();
  g.globalAlpha = 1;
}

/** Primitive ornaments, centred in a 34 px box: what flight draws when the ornament art is missing. */
function paintOrnament(g: CanvasRenderingContext2D, id: string): void {
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.lineWidth = 2.2;
  g.strokeStyle = C.ink;
  const shape = (fill: string, draw: () => void): void => {
    g.beginPath();
    draw();
    g.fillStyle = fill;
    g.fill();
    g.stroke();
  };
  if (id === 'rubber_duck') {
    shape('#ffe066', () => g.ellipse(1, 6, 13, 8.5, 0, 0, TAU));
    shape('#ffe066', () => g.arc(-5, -5, 7.5, 0, TAU));
    shape('#ff9f4a', () => g.ellipse(-12.5, -3.5, 4.5, 2.4, 0.15, 0, TAU));
    g.beginPath();
    g.arc(-6, -7, 1.4, 0, TAU);
    g.fillStyle = C.ink;
    g.fill();
  } else if (id === 'fluffy_slipper') {
    shape('#f3b6d8', () => g.ellipse(0, 3, 15, 9, -0.2, 0, TAU));
    shape('#fff4fb', () => g.ellipse(-6, -1, 8, 6.5, -0.2, 0, TAU));
  } else if (id === 'chrome_toaster') {
    shape('#cfd8e6', () => g.roundRect(-14, -8, 28, 20, 6));
    g.fillStyle = C.ink;
    g.fillRect(-8, -9, 5, 3);
    g.fillRect(3, -9, 5, 3);
    shape('#e7c48f', () => g.roundRect(-7, -15, 4.5, 7, 2));
    g.beginPath();
    g.moveTo(-10, -2);
    g.lineTo(-4, -5);
    g.strokeStyle = 'rgba(255,255,255,0.8)';
    g.stroke();
  } else {
    shape('#17141f', () => g.rect(-6, -15, 12, 30));
    g.beginPath();
    g.moveTo(-4, -13);
    g.lineTo(-4, 12);
    g.strokeStyle = 'rgba(200,190,255,0.45)';
    g.stroke();
  }
}
