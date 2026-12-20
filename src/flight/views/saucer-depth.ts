// Orthographic layers for the saucer. Only the horizontal deck is foreshortened.
// The raised cupola, the pilot and the engine under the lip each have their own depth.
import { C } from '../../ui/theme';
import { DOME_R } from '../pilot-view';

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

/** The capsule sits proud of the deck on a bevelled chrome collar. */
export function paintCockpit(g: Pen): void {
  const r = DOME_R;
  disc(g, 0, 16, r + 5, 20, metal(g, r + 5), 2.6);
  const well = g.createRadialGradient(-8, -9, 3, 0, 0, r);
  well.addColorStop(0, '#568e9d');
  well.addColorStop(0.68, '#204260');
  well.addColorStop(0.94, '#0f172f');
  well.addColorStop(1, '#35516d');
  disc(g, 0, 0, r, r, well, 3);
  disc(g, 3, 2, 24, 25, 'rgba(8,13,38,0.45)');
}

/** Fresnel edge and soft reflected sky. The clear centre leaves all of Zib's expressions readable. */
export function paintGlass(g: Pen): void {
  const r = DOME_R;
  const tint = g.createRadialGradient(-4, -6, 12, 0, 0, r);
  tint.addColorStop(0, 'rgba(120,240,255,0)');
  tint.addColorStop(0.5, 'rgba(110,225,250,0.04)');
  tint.addColorStop(0.84, 'rgba(94,205,252,0.22)');
  tint.addColorStop(1, 'rgba(168,255,239,0.62)');
  disc(g, 0, 0, r, r, tint);
  g.lineCap = 'round';
  g.beginPath();
  g.arc(0, 0, r - 0.5, Math.PI * 0.92, Math.PI * 1.91);
  g.strokeStyle = '#c1f8ff';
  g.lineWidth = 1.6;
  g.stroke();
  g.beginPath();
  g.arc(0, 0, r - 4, Math.PI * 1.74, Math.PI * 2.12);
  g.strokeStyle = 'rgba(151,227,255,0.46)';
  g.lineWidth = 3;
  g.stroke();
}

export function paintGlint(g: Pen): void {
  g.rotate(0.52);
  disc(g, 0, 0, 4.1, 10, 'rgba(255,255,255,0.87)');
  disc(g, 1, 14, 2.2, 2.6, '#efffff');
}
