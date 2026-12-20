// Orthographic layers for the saucer. Only the horizontal deck is foreshortened.
// The raised cupola, the pilot and the engine under the lip each have their own depth.
import { C } from '../../ui/theme';
// The arched roof ends at the deck. Only the shallow near edge of the sill
// runs below that line. The foreground sill hides the bottom of the dashboard.
const R = 41;
const BASE = 20;
const HEIGHT = 49;
const LIP = 7;
export const CANOPY_SIZE = (R + 4) * 2;

const TAU = Math.PI * 2;
type Pen = CanvasRenderingContext2D;

function disc(g: Pen, x: number, y: number, rx: number, ry: number, fill: CanvasGradient | string, edge = 0): void {
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, TAU);
  g.fillStyle = fill;
  g.fill();
  if (edge) {
    g.lineWidth = edge;
    g.strokeStyle = C.ink;
    g.stroke();
  }
}

function metal(g: Pen, r: number): CanvasGradient {
  const gradient = g.createLinearGradient(-r, 0, r, 0);
  gradient.addColorStop(0, '#28465a');
  gradient.addColorStop(0.13, '#71b3c2');
  gradient.addColorStop(0.26, '#e3fff4');
  gradient.addColorStop(0.38, '#8dc6c7');
  gradient.addColorStop(0.66, '#41627b');
  gradient.addColorStop(0.89, '#203050');
  gradient.addColorStop(1, '#82c6c1');
  return gradient;
}

/** Under the deck, a recessed engine and a ring of inset running lights. */
export function paintSkirt(g: Pen): void {
  disc(g, 0, 31, 35, 18, '#213451', 3);
  disc(g, 0, 39, 24, 11, '#63e5c7', 2);
  disc(g, -3, 43, 15, 5, '#d7fff0');
  disc(g, 0, 10, 56, 34, metal(g, 56), 3);
  disc(g, 0, 8, 57, 34, '#1b2945', 1.5);
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.39;
    g.save();
    g.translate(54 * Math.sin(a), 5 + 34 * Math.cos(a));
    g.rotate(Math.atan2(-34 * Math.sin(a), 54 * Math.cos(a)));
    disc(g, 0, 0, 7 * Math.cos(a * 0.8), 2.3, '#4d8da0');
    disc(g, 0, -0.5, 5.5 * Math.cos(a * 0.8), 1.7, '#acffdf');
    g.restore();
  }
}

/** Light falls over the paint and repair patch, leaving the pattern visible. */
export function paintDeckLight(g: Pen, w: number): void {
  const r = w / 2 - 3;
  const light = g.createRadialGradient(-26, -27, 4, 0, 0, r);
  light.addColorStop(0, 'rgba(255,255,255,0.65)');
  light.addColorStop(0.48, 'rgba(218,255,255,0.12)');
  light.addColorStop(0.78, 'rgba(12,21,60,0.2)');
  light.addColorStop(0.93, 'rgba(20,25,57,0.45)');
  light.addColorStop(1, 'rgba(184,239,250,0.32)');
  disc(g, 0, 0, r, r, light);
  disc(g, 5, 0, 39, 38, 'rgba(10,18,44,0.42)');
  g.lineCap = 'round';
  g.beginPath();
  g.arc(0, 0, r - 2, Math.PI * 1.02, Math.PI * 1.39);
  g.strokeStyle = '#defff5';
  g.lineWidth = 3.5;
  g.stroke();
}

function dome(g: Pen): void {
  g.beginPath();
  g.ellipse(0, BASE, R, HEIGHT, 0, Math.PI, TAU);
  g.ellipse(0, BASE, R, LIP, 0, 0, Math.PI);
  g.closePath();
}

export function paintCockpit(g: Pen): void {
  const well = g.createLinearGradient(0, BASE - HEIGHT, 0, BASE);
  well.addColorStop(0, '#4b98b0');
  well.addColorStop(0.52, '#244c6a');
  well.addColorStop(1, '#101632');
  dome(g);
  g.fillStyle = well;
  g.fill();
  g.lineWidth = 3;
  g.strokeStyle = C.ink;
  g.stroke();
  disc(g, 3, 5, 23, 21, 'rgba(8,13,38,0.42)');
}

export function paintGlass(g: Pen): void {
  const tint = g.createRadialGradient(-4, 5, 14, 0, 10, R);
  tint.addColorStop(0, 'rgba(120,240,255,0)');
  tint.addColorStop(0.62, 'rgba(110,225,250,0.08)');
  tint.addColorStop(1, 'rgba(168,255,239,0.56)');
  dome(g);
  g.fillStyle = tint;
  g.fill();
  g.beginPath();
  g.ellipse(0, BASE, R - 1, HEIGHT - 1, 0, Math.PI, TAU);
  g.strokeStyle = '#c1f8ff';
  g.lineWidth = 1.8;
  g.stroke();
  g.lineCap = 'round';
  g.beginPath();
  g.ellipse(0, BASE, R - 5, HEIGHT - 5, 0, Math.PI * 1.72, Math.PI * 1.94);
  g.strokeStyle = 'rgba(151,227,255,0.52)';
  g.lineWidth = 3;
  g.stroke();
  g.beginPath();
  g.ellipse(0, BASE, R + 1, LIP, 0, 0, Math.PI);
  g.ellipse(0, BASE + 5, R + 1, LIP + 4, 0, Math.PI, 0, true);
  g.closePath();
  g.fillStyle = metal(g, R);
  g.fill();
  g.strokeStyle = C.ink;
  g.lineWidth = 2;
  g.stroke();
}

export function paintGlint(g: Pen): void {
  g.rotate(0.52);
  disc(g, 0, 0, 4.1, 10, 'rgba(255,255,255,0.87)');
  disc(g, 1, 14, 2.2, 2.6, '#efffff');
}
