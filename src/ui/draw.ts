import type { Assets } from '../contracts';
import { ART } from '../art-manifest';
import { C, font } from './theme';

// Canvas 2D helpers for texture painters (`paintedTexture`: Canvas 2D code that runs once to make a
// texture), plus small shared utilities. Screens draw with Pixi; see docs/PIXI-MIGRATION.md.

export function roundRectPath(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  g.beginPath();
  g.moveTo(x + rr, y);
  g.arcTo(x + w, y, x + w, y + h, rr);
  g.arcTo(x + w, y + h, x, y + h, rr);
  g.arcTo(x, y + h, x, y, rr);
  g.arcTo(x, y, x + w, y, rr);
  g.closePath();
}

export function text(
  g: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  size: number,
  color: string,
  align: CanvasTextAlign = 'center',
  weight = 600,
  italic = false,
  /** Squeeze to fit this width (only if it would overflow). */
  maxW?: number,
): void {
  g.font = font(size, weight, italic);
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillStyle = color;
  if (maxW !== undefined) g.fillText(s, x, y, maxW);
  else g.fillText(s, x, y);
}

/** Draw art `key` into a rect (default: manifest size) centred on (cx, cy). Returns false if missing. */
export function sprite(
  g: CanvasRenderingContext2D,
  assets: Assets,
  key: string,
  cx: number,
  cy: number,
  w?: number,
  h?: number,
): boolean {
  const img = assets.get(key);
  if (!img) return false;
  const spec = ART[key];
  const ww = w ?? spec?.w ?? img.width;
  const hh = h ?? spec?.h ?? img.height;
  g.drawImage(img, cx - ww / 2, cy - hh / 2, ww, hh);
  return true;
}

/** Head sprite of a deep-level specimen from its short name ("Dave" -> human/dave_head). */
export function headKey(short: string): string {
  let key = headKeys.get(short);
  if (!key) {
    key = `human/${short.toLowerCase()}_head`;
    headKeys.set(short, key);
  }
  return key;
}
const headKeys = new Map<string, string>();

/** A deep target's portrait key: its own `head`, else the one named after its short label. */
export function targetHeadKey(t: { short: string; head?: string }): string {
  return t.head ?? headKey(t.short);
}

const ZIB_LIDS = 'M59 95Q78 106 96 94M106 94Q124 105 142 93';
let zibLids: Path2D | null = null;

/** True for a few frames every few seconds (with the odd double blink). */
export function isBlinking(t: number, offset = 0): boolean {
  const c = (t + offset) % 3.9;
  return c < 0.13 || (c > 0.32 && c < 0.43 && Math.floor((t + offset) / 3.9) % 3 === 1);
}

function drawBlink(g: CanvasRenderingContext2D, cx: number, cy: number, size: number): void {
  const k = size / 200;
  g.save();
  g.translate(cx - size / 2, cy - size / 2);
  g.scale(k, k);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  zibLids ??= new Path2D(ZIB_LIDS);
  g.fillStyle = '#76d3b0';
  g.strokeStyle = '#1b1433';
  g.lineWidth = 3.5;
  g.beginPath();
  g.ellipse(78, 93, 21, 24, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.beginPath();
  g.ellipse(124, 92, 21, 24, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.lineWidth = 4.5;
  g.stroke(zibLids);
  g.restore();
}

// Zib's two cached flight portraits. Vrell has one renderer and fallback in VrellPortrait.
export function drawZibPortrait(
  g: CanvasRenderingContext2D, assets: Assets, cx: number, cy: number, size: number, shut: boolean,
): void {
  g.save();
  g.beginPath();
  g.arc(cx, cy, size / 2, 0, Math.PI * 2);
  g.fillStyle = '#24385f';
  g.fill();
  g.clip();
  if (sprite(g, assets, 'ui/zib_portrait', cx, cy, size, size)) {
    if (shut) drawBlink(g, cx, cy, size);
  } else {
    const s = size / 200;
    // small nervous green alien, one antenna drooping
    g.strokeStyle = C.ink;
    g.lineWidth = 5 * s;
    g.beginPath();
    g.moveTo(cx - 20 * s, cy - 40 * s);
    g.quadraticCurveTo(cx - 30 * s, cy - 80 * s, cx - 20 * s, cy - 88 * s);
    g.moveTo(cx + 20 * s, cy - 40 * s);
    g.quadraticCurveTo(cx + 50 * s, cy - 60 * s, cx + 56 * s, cy - 40 * s);
    g.stroke();
    g.fillStyle = C.mint;
    g.beginPath();
    g.arc(cx - 20 * s, cy - 88 * s, 8 * s, 0, Math.PI * 2);
    g.arc(cx + 56 * s, cy - 38 * s, 8 * s, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#76d3b0';
    g.beginPath();
    g.ellipse(cx, cy + 14 * s, 62 * s, 70 * s, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = '#fff4dc';
    for (const ex of [-24, 24]) {
      g.beginPath();
      g.ellipse(cx + ex * s, cy + 4 * s, 22 * s, 25 * s, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    g.fillStyle = C.ink;
    for (const ex of [-24, 24]) {
      g.beginPath();
      g.ellipse(cx + ex * s, cy + 4 * s, 15 * s, 21 * s, ex < 0 ? 0.3 : -0.3, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = '#fff';
    for (const ex of [-20, 28]) {
      g.beginPath();
      g.arc(cx + ex * s, cy - 4 * s, 5 * s, 0, Math.PI * 2);
      g.fill();
    }
    g.lineWidth = 4 * s;
    g.beginPath();
    g.moveTo(cx - 14 * s, cy + 36 * s);
    g.quadraticCurveTo(cx, cy + 52 * s, cx + 14 * s, cy + 36 * s);
    g.stroke();
    g.fillStyle = '#ce7996';
    g.fillRect(cx - 44 * s, cy + 59 * s, 88 * s, 20 * s);
    g.fillStyle = '#efc681';
    for (const ex of [-25, 17]) g.fillRect(cx + ex * s, cy + 59 * s, 6 * s, 20 * s);
  }
  g.restore();
  g.beginPath();
  g.arc(cx, cy, size / 2, 0, Math.PI * 2);
  g.lineWidth = 4;
  g.strokeStyle = C.ink;
  g.stroke();
}

export function fmtTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function clamp(v: number, a: number, b: number): number {
  return v < a ? a : v > b ? b : v;
}

export { easeOutBack, easeOutCubic } from '../core/fx';
