// What a building stands on: the cutaway under the lowest floor (soil, sewers, sea, rock, crypts, conduits) and the
// building's own footing. Scenery only, painted once per kind. Nothing here wears the cream rim of a solid, a hard
// pool of light or a tell colour, so it never reads as a room to enter or a thing to avoid.
import { Container, type Sprite } from 'pixi.js';
import type { Human } from '../rooms/layout';
import { INK, TAU, bitmap } from './pieces';

type Brush = CanvasRenderingContext2D;
export type GroundKind = 'garden' | 'city' | 'pier' | 'ship' | 'rock' | 'crypt' | 'future';

/** Who sleeps over what. A new sleeper does not compile without an answer. */
export const GROUND_UNDER: Record<Human, GroundKind> = {
  doyle: 'garden', larry: 'city',
  mabel: 'garden', nora: 'garden', len: 'garden',
  dave: 'garden', barb: 'garden', gary: 'garden',
  nigel: 'city', kev: 'city', mayor: 'city',
  bubbles: 'pier', pete: 'pier', sal: 'pier',
  hank: 'city', osei: 'city', pemberton: 'city',
  sterling: 'ship', marco: 'ship', greg: 'ship',
  flint: 'rock', reed: 'rock', echo: 'rock',
  doc: 'city', buff: 'city', marvin: 'city',
  rodney: 'crypt', black_knight: 'crypt', tom_enchanter: 'crypt',
  forester: 'garden', van_bell: 'garden', collier: 'crypt',
  artie: 'future', penny: 'future', moe: 'future',
};

const TILE_W = 720;
const TILE_H = 520;
const FOOT_W = 240;
const FOOT_H = 64;

function shape(g: Brush, fill: string | null, points: readonly number[], close = true): void {
  g.beginPath();
  g.moveTo(points[0]!, points[1]!);
  for (let i = 2; i < points.length; i += 2) g.lineTo(points[i]!, points[i + 1]!);
  if (close) g.closePath();
  if (fill) { g.fillStyle = fill; g.fill(); }
  g.stroke();
}

function oval(g: Brush, fill: string, x: number, y: number, rx: number, ry: number, turn = 0): void {
  g.beginPath();
  g.ellipse(x, y, rx, ry, turn, 0, TAU);
  g.fillStyle = fill;
  g.fill();
  g.stroke();
}

function block(g: Brush, fill: string, x: number, y: number, w: number, h: number, r = 5): void {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fillStyle = fill;
  g.fill();
  g.stroke();
}

function line(g: Brush, color: string, width: number, points: readonly number[]): void {
  g.save();
  g.strokeStyle = color;
  g.lineWidth = width;
  shape(g, null, points, false);
  g.restore();
}

/** A pipe with an ink outline, a highlight and a collar at each bend. */
function pipe(g: Brush, color: string, light: string, width: number, points: readonly number[]): void {
  line(g, INK, width + 6, points);
  line(g, color, width, points);
  g.save();
  g.translate(0, -width * 0.22);
  line(g, light, width * 0.18, points);
  g.restore();
  for (let i = 2; i < points.length - 2; i += 2) block(g, color, points[i]! - width * 0.7, points[i + 1]! - width * 0.7, width * 1.4, width * 1.4, 6);
}

/** Bands of ground, each with a wavy top that meets itself at the tile's edge. */
function strata(g: Brush, bands: readonly (readonly [y: number, color: string, wave: number])[]): void {
  for (const [y, color, wave] of bands) {
    g.beginPath();
    g.moveTo(0, TILE_H);
    for (let x = 0; x <= TILE_W; x += 12) g.lineTo(x, y + Math.sin(x / TILE_W * TAU * 2 + y) * wave + Math.sin(x / TILE_W * TAU * 5 + y * 2) * wave * 0.4);
    g.lineTo(TILE_W, TILE_H);
    g.closePath();
    g.fillStyle = color;
    g.fill();
  }
}

function pebbles(g: Brush, colors: readonly string[], from: number, count: number): void {
  g.save();
  g.lineWidth = 2;
  for (let i = 0; i < count; i++) {
    const x = 20 + (i * 0.61803398875 % 1) * (TILE_W - 40);
    const y = from + (i * 0.41421356 % 1) * (TILE_H - from - 20);
    oval(g, colors[i % colors.length]!, x, y, 5 + i % 4 * 2, 4 + i % 3 * 1.5, i);
  }
  g.restore();
}

function bone(g: Brush, x: number, y: number, length: number, turn: number, color = '#c9b795'): void {
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  for (const end of [-1, 1]) for (const side of [-1, 1]) oval(g, color, end * length / 2, side * 5, 7, 6);
  block(g, color, -length / 2, -5, length, 10, 3);
  g.fillStyle = color;
  g.fillRect(-length / 2 - 3, -3.5, length + 6, 7);
  g.restore();
}

function skull(g: Brush, x: number, y: number, size: number): void {
  g.save();
  g.translate(x, y);
  g.scale(size, size);
  block(g, '#b9a88c', -11, 8, 22, 14, 4);
  oval(g, '#c9b795', 0, 0, 19, 16);
  g.fillStyle = INK;
  for (const side of [-1, 1]) { g.beginPath(); g.ellipse(side * 7, 2, 5, 6, 0, 0, TAU); g.fill(); }
  line(g, INK, 2, [-4, 14, -4, 21]);
  line(g, INK, 2, [4, 14, 4, 21]);
  g.restore();
}

function ammonite(g: Brush, x: number, y: number, r: number): void {
  oval(g, '#8c7a86', x, y, r, r * 0.94);
  g.save();
  g.lineWidth = 2.6;
  g.beginPath();
  for (let a = 0; a < TAU * 2.6; a += 0.15) g.lineTo(x + Math.cos(a) * r * (1 - a / 17), y + Math.sin(a) * r * 0.94 * (1 - a / 17));
  g.stroke();
  g.restore();
}

/** A long-buried dinosaur, head to the right. */
function dinosaur(g: Brush, x: number, y: number): void {
  g.save();
  g.translate(x, y);
  line(g, INK, 11, [-86, 12, -50, -4, 0, -14, 44, -20, 74, -44]);
  line(g, '#c9b795', 5.5, [-86, 12, -50, -4, 0, -14, 44, -20, 74, -44]);
  for (let i = 0; i < 6; i++) {
    const rx = -24 + i * 13, drop = 32 - Math.abs(i - 2.5) * 6;
    line(g, INK, 8, [rx, -12, rx + 6, drop * 0.4, rx, drop]);
    line(g, '#c9b795', 3.6, [rx, -12, rx + 6, drop * 0.4, rx, drop]);
  }
  bone(g, -36, 26, 34, 1.2);
  bone(g, 52, 6, 26, 1.0);
  shape(g, '#c9b795', [66, -58, 88, -66, 118, -54, 122, -42, 96, -38, 70, -38]);
  oval(g, INK, 86, -53, 4, 4);
  for (let t = 98; t < 120; t += 7) shape(g, '#efe2c4', [t, -40, t + 3, -31, t + 6, -41]);
  g.restore();
}

function fish(g: Brush, x: number, y: number, size: number, color: string, facing = 1): void {
  g.save();
  g.translate(x, y);
  g.scale(size * facing, size);
  shape(g, color, [-14, 0, -29, -11, -25, 0, -29, 11]);
  oval(g, color, 0, 0, 18, 10);
  oval(g, '#e8e2ee', 9, -2, 3.4, 3.4);
  g.restore();
}

function weed(g: Brush, x: number, height: number, color: string): void {
  for (const [dx, k] of [[-9, 0.7], [0, 1], [10, 0.8]] as const) {
    const path: number[] = [];
    for (let s = 0; s <= 6; s++) path.push(x + dx + Math.sin(s * 1.3 + dx) * 7, TILE_H - 40 - s / 6 * height * k);
    line(g, INK, 10, path);
    line(g, color, 5, path);
  }
}

function sea(g: Brush): void {
  strata(g, [[0, '#24506b', 0], [110, '#1f4460', 7], [235, '#1b3853', 9], [365, '#182d47', 7]]);
  g.save();
  g.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    const x = 20 + (i * 0.618 % 1) * 640, y = 44 + (i * 0.414 % 1) * 260;
    line(g, '#35647e', 3, [x, y, x + 14, y - 4, x + 30, y]);
  }
  g.restore();
  strata(g, [[TILE_H - 62, '#3a3550', 8]]);
  weed(g, 60, 120, '#3f7a63');
  weed(g, 505, 90, '#4a7f6a');
}

const PAINT: Record<GroundKind, (g: Brush) => void> = {
  garden(g) {
    strata(g, [[0, '#4b3a4e', 0], [90, '#40314a', 9], [220, '#352a45', 12], [370, '#2a2340', 9]]);
    pebbles(g, ['#6b5a68', '#5c4d63', '#77646b'], 60, 26);
    g.fillStyle = '#3f6b50';
    g.fillRect(0, 0, TILE_W, 12);
    for (let x = 4; x < TILE_W; x += 18) shape(g, '#4c7d5b', [x, 13, x + 5, -7 - x % 5, x + 11, 13]);
    // roots of the garden hedge
    for (const x of [150, 470]) {
      line(g, INK, 11, [x, 12, x - 8, 46, x - 32, 76]);
      line(g, INK, 11, [x, 12, x + 6, 58, x + 26, 98]);
      line(g, '#8a6a55', 5, [x, 12, x - 8, 46, x - 32, 76]);
      line(g, '#8a6a55', 5, [x, 12, x + 6, 58, x + 26, 98]);
    }
    pipe(g, '#7d8aa3', '#b6c2d4', 20, [0, 124, 250, 124, 250, 300, 720, 300]);
    pipe(g, '#7d8aa3', '#b6c2d4', 20, [0, 300, 40, 300, 40, 520]);
    // the drip nobody has called the plumber about
    oval(g, '#7fb3cc', 194, 152, 5, 8);
    bone(g, 60, 92, 40, -0.4);
    dinosaur(g, 520, 212);
    // a lost toy saucer
    oval(g, '#b9a5d6', 340, 200, 13, 14);
    oval(g, '#8d79ad', 340, 208, 32, 10);
    for (const dx of [-17, 0, 17]) oval(g, '#e3c98b', 340 + dx, 209, 3, 3);
    // the mole, home for the night
    g.save();
    g.translate(-216, -124);
    oval(g, '#231b36', 330, 330, 66, 34);
    oval(g, '#7a6276', 330, 344, 38, 19);
    oval(g, '#d59a9a', 366, 344, 7, 6);
    line(g, INK, 2.6, [346, 337, 352, 340, 358, 337]);
    line(g, '#a78ba1', 3, [306, 338, 316, 332, 328, 330]);
    g.restore();
    // worm
    line(g, INK, 11, [318, 128, 332, 118, 346, 128, 360, 118]);
    line(g, '#c98a8f', 5.5, [318, 128, 332, 118, 346, 128, 360, 118]);
  },
  city(g) {
    strata(g, [[0, '#3f3a55', 0], [84, '#37324d', 5], [320, '#2b2742', 8]]);
    pebbles(g, ['#5c5673', '#4f4a68'], 60, 20);
    for (let x = 0; x < TILE_W; x += 90) block(g, '#6a6680', x + 1, 0, 88, 22, 3);
    // cables in their tray, with a splice box
    for (const [y, c] of [[52, '#8d6a86'], [62, '#6c8aa0'], [72, '#a58b63']] as const) { line(g, INK, 8, [0, y, 720, y]); line(g, c, 4, [0, y, 720, y]); }
    block(g, '#5a6a80', 536, 40, 58, 46);
    line(g, '#8fa2b8', 3, [546, 52, 584, 52]);
    pipe(g, '#8a6f62', '#b99a86', 22, [0, 128, 104, 128, 104, 520]);
    // the sewer: brick vault, slow water and its resident
    g.save();
    g.translate(112, 26);
    g.scale(0.72, 0.72);
    g.beginPath();
    g.moveTo(190, 340); g.lineTo(190, 236); g.arc(370, 236, 180, Math.PI, 0); g.lineTo(550, 340); g.closePath();
    g.fillStyle = '#6d5564'; g.fill(); g.stroke();
    g.save();
    g.lineWidth = 2;
    for (let i = 0; i <= 14; i++) {
      const a = Math.PI + i / 14 * Math.PI;
      shape(g, null, [370 + Math.cos(a) * 154, 236 + Math.sin(a) * 154, 370 + Math.cos(a) * 180, 236 + Math.sin(a) * 180], false);
    }
    g.restore();
    g.beginPath();
    g.moveTo(216, 340); g.lineTo(216, 236); g.arc(370, 236, 154, Math.PI, 0); g.lineTo(524, 340); g.closePath();
    g.fillStyle = '#221d38'; g.fill(); g.stroke();
    block(g, '#3f6470', 216, 296, 308, 44, 2);
    line(g, '#6c97a2', 3, [240, 308, 290, 308]);
    line(g, '#6c97a2', 3, [430, 318, 494, 318]);
    shape(g, '#5f8a68', [300, 300, 312, 282, 336, 280, 346, 288, 402, 288, 412, 300]);
    oval(g, '#5f8a68', 326, 280, 10, 9);
    oval(g, '#e8dcae', 327, 278, 5, 5);
    oval(g, INK, 328, 278, 1.2, 2.6);
    oval(g, '#5f8a68', 404, 288, 6, 5);
    for (let t = 346; t < 400; t += 11) shape(g, '#e9e0cf', [t, 299, t + 4, 307, t + 8, 299]);
    g.restore();
    pipe(g, '#7d8aa3', '#b6c2d4', 18, [508, 196, 640, 196, 640, 404, 720, 404]);
    pipe(g, '#7d8aa3', '#b6c2d4', 18, [0, 404, 30, 404]);
    oval(g, '#b07a5c', 640, 256, 19, 19);
    oval(g, '#6d4b45', 640, 256, 6, 6);
    // a rat with somewhere to be
    oval(g, '#7a7189', 262, 398, 23, 12);
    oval(g, '#7a7189', 286, 391, 11, 9);
    oval(g, '#b9a0ae', 281, 382, 5, 5);
    line(g, INK, 6, [240, 400, 220, 392, 204, 402]);
    line(g, '#b98f97', 2.6, [240, 400, 220, 392, 204, 402]);
    block(g, '#4b4563', 190, 410, 170, 10, 2);
  },
  pier(g) {
    sea(g);
    for (const x of [90, 330, 570]) {
      block(g, '#6b5262', x, -4, 38, TILE_H, 3);
      line(g, '#8f7180', 4, [x + 10, 10, x + 10, TILE_H - 60]);
      block(g, '#4d5f62', x - 4, 120, 46, 26, 9);
      for (let i = 0; i < 5; i++) oval(g, i % 2 ? '#b9b0b4' : '#9c97a4', x + 4 + i * 8, 158 + i % 3 * 15, 6, 5);
    }
    line(g, INK, 14, [128, 40, 330, 200]);
    line(g, '#7b6070', 8, [128, 40, 330, 200]);
    line(g, INK, 14, [608, 40, 720, 129]);
    line(g, '#7b6070', 8, [608, 40, 720, 129]);
    line(g, INK, 14, [0, 129, 90, 200]);
    line(g, '#7b6070', 8, [0, 129, 90, 200]);
    fish(g, 226, 196, 1.25, '#b98a63');
    fish(g, 270, 236, 0.95, '#b98a63');
    fish(g, 470, 120, 1.1, '#7f8fc0', -1);
    // one boot, one owner still looking
    shape(g, '#7a6a52', [212, 396, 240, 396, 240, 430, 270, 438, 272, 456, 212, 456]);
    line(g, '#a8946f', 4, [214, 404, 238, 404]);
    oval(g, '#b06a5c', 455, 446, 24, 15);
    for (const s of [-1, 1]) { line(g, INK, 5, [455 + s * 20, 442, 455 + s * 36, 428]); oval(g, '#b06a5c', 455 + s * 40, 424, 9, 7); }
    for (const s of [-1, 1]) oval(g, '#efe6da', 455 + s * 8, 430, 4, 4);
  },
  ship(g) {
    sea(g);
    fish(g, 90, 130, 1.2, '#7f8fc0');
    fish(g, 140, 162, 0.9, '#7f8fc0');
    fish(g, 46, 172, 0.9, '#7f8fc0');
    // the whale, unimpressed by the noise
    g.save();
    g.translate(0, -112);
    g.beginPath();
    g.moveTo(250, 300);
    g.quadraticCurveTo(290, 226, 410, 236);
    g.quadraticCurveTo(500, 246, 540, 300);
    g.lineTo(588, 266); g.lineTo(604, 300); g.lineTo(640, 296); g.lineTo(604, 336); g.lineTo(552, 330);
    g.quadraticCurveTo(480, 384, 350, 372);
    g.quadraticCurveTo(262, 362, 250, 300);
    g.fillStyle = '#4d6f92'; g.fill(); g.stroke();
    g.beginPath();
    g.moveTo(254, 322); g.quadraticCurveTo(330, 330, 440, 372); g.quadraticCurveTo(330, 384, 280, 356); g.closePath();
    g.fillStyle = '#9db0c4'; g.fill(); g.stroke();
    line(g, INK, 3, [306, 300, 314, 304, 324, 300]);
    shape(g, '#446485', [400, 340, 436, 398, 446, 346]);
    g.restore();
  },
  rock(g) {
    strata(g, [[0, '#57485a', 0], [70, '#4a3d52', 10], [180, '#3f3450', 14], [310, '#332b47', 12], [420, '#28223d', 8]]);
    pebbles(g, ['#75636f', '#665569'], 40, 24);
    for (const [x, y] of [[70, 110], [590, 330], [300, 60]] as const) {
      shape(g, '#6d5b6c', [x, y, x + 44, y - 22, x + 92, y - 8, x + 84, y + 30, x + 24, y + 34]);
      line(g, '#8b7786', 3, [x + 18, y + 2, x + 46, y - 10]);
    }
    ammonite(g, 208, 214, 34);
    ammonite(g, 648, 372, 22);
    dinosaur(g, 420, 224);
    bone(g, 110, 330, 54, 0.5);
    bone(g, 500, 124, 38, -0.7);
    // a first draft of the wheel
    oval(g, '#8c7a86', 634, 190, 32, 30);
    oval(g, '#28223d', 634, 190, 8, 8);
  },
  crypt(g) {
    strata(g, [[0, '#454058', 0], [80, '#3a354f', 8], [250, '#302b45', 10], [400, '#27223b', 7]]);
    pebbles(g, ['#656079', '#57516c'], 60, 18);
    for (let x = 0; x < TILE_W; x += 72) block(g, '#676179', x + 1, 0, 70, 24, 4);
    // burial niches
    for (const [x, y] of [[70, 110], [420, 150]] as const) {
      g.beginPath();
      g.moveTo(x, y + 90); g.lineTo(x, y + 34); g.quadraticCurveTo(x + 95, y - 26, x + 190, y + 34); g.lineTo(x + 190, y + 90); g.closePath();
      g.fillStyle = '#6d667f'; g.fill(); g.stroke();
      g.beginPath();
      g.moveTo(x + 14, y + 80); g.lineTo(x + 14, y + 42); g.quadraticCurveTo(x + 95, y - 6, x + 176, y + 42); g.lineTo(x + 176, y + 80); g.closePath();
      g.fillStyle = '#231e36'; g.fill(); g.stroke();
      skull(g, x + 46, y + 56, 1);
      bone(g, x + 112, y + 68, 62, 0);
      bone(g, x + 126, y + 54, 44, 0.1);
    }
    // roots, a lost crown and a sword somebody will want back
    line(g, INK, 11, [330, 24, 322, 70, 344, 120]);
    line(g, '#7d6a5c', 5, [330, 24, 322, 70, 344, 120]);
    shape(g, '#b99a5c', [316, 210, 312, 176, 328, 192, 340, 170, 352, 192, 368, 176, 364, 210]);
    line(g, '#e2c98c', 3, [320, 204, 360, 204]);
    g.save();
    g.translate(668, 128);
    g.rotate(0.5);
    block(g, '#9aa3b8', -8, -56, 16, 100, 3);
    block(g, '#8a6f52', -30, 42, 60, 12, 5);
    block(g, '#6b4f5c', -6, 54, 12, 30, 4);
    g.restore();
    skull(g, 160, 330, 0.9);
    bone(g, 120, 366, 44, -0.3);
  },
  future(g) {
    strata(g, [[0, '#39345a', 0], [80, '#312c50', 0], [250, '#292544', 0], [400, '#221e3a', 0]]);
    for (let x = 0; x < TILE_W; x += 120) block(g, '#5c5886', x + 1, 0, 118, 20, 3);
    for (let x = 0; x < TILE_W; x += 180) {
      block(g, '#454070', x + 8, 38, 164, 84, 8);
      line(g, '#5f5992', 3, [x + 22, 54, x + 118, 54]);
      for (let k = 0; k < 4; k++) oval(g, k % 2 ? '#8f86d8' : '#6f8fd0', x + 34 + k * 22, 96, 6, 6);
    }
    // luggage chute with somebody's case still in it
    pipe(g, '#7a83b4', '#b3bbe2', 56, [0, 196, 720, 196]);
    for (const x of [110, 330, 600]) block(g, '#59629a', x, 158, 18, 76, 4);
    block(g, '#a8745f', 420, 176, 58, 40, 6);
    line(g, INK, 5, [438, 176, 438, 167, 460, 167, 460, 176]);
    line(g, '#d0a184', 3, [430, 188, 468, 188]);
    for (const [y, c] of [[272, '#8f86d8'], [286, '#6f8fd0'], [300, '#a47fc0']] as const) { line(g, INK, 9, [0, y, 720, y]); line(g, c, 4.5, [0, y, 720, y]); }
    // a retired cleaning robot
    block(g, '#8a93b8', 232, 356, 74, 54, 14);
    block(g, '#2b2648', 244, 368, 50, 20, 9);
    line(g, '#8f86d8', 3, [254, 379, 264, 379]);
    line(g, '#8f86d8', 3, [274, 379, 284, 379]);
    line(g, INK, 5, [269, 356, 269, 340]);
    oval(g, '#6f8fd0', 269, 337, 6, 6);
    for (const x of [248, 290]) oval(g, '#4d4a72', x, 414, 10, 9);
    pipe(g, '#6a6399', '#9b93cc', 20, [520, 300, 520, 400, 720, 400]);
    pipe(g, '#6a6399', '#9b93cc', 20, [0, 400, 90, 400, 90, 520]);
  },
};

const FOOTING: Record<GroundKind, (g: Brush) => void> = {
  garden(g) {
    for (let row = 0; row < 3; row++) for (let x = row % 2 ? -30 : 0; x < FOOT_W; x += 60) block(g, (x + row) % 4 ? '#7a5a63' : '#8a6670', x + 1, row * 21, 58, 20, 3);
  },
  city(g) {
    block(g, '#6f6b88', -4, 0, FOOT_W + 8, 44, 0);
    for (const x of [30, 150]) block(g, '#5d5977', x, 40, 60, 24, 3);
    line(g, '#8d89a6', 4, [0, 12, FOOT_W, 12]);
  },
  pier(g) {
    for (let x = 0; x < FOOT_W; x += 48) block(g, x % 96 ? '#80646c' : '#735a66', x + 1, 0, 46, 24, 3);
    block(g, '#5e4959', -4, 24, FOOT_W + 8, 18, 0);
  },
  ship(g) {
    block(g, '#4b5273', -4, 0, FOOT_W + 8, 40, 0);
    block(g, '#7c5a68', -4, 38, FOOT_W + 8, 24, 0);
    g.save();
    g.lineWidth = 1.6;
    for (let x = 15; x < FOOT_W; x += 30) oval(g, '#8791b4', x, 13, 3.4, 3.4);
    g.restore();
    line(g, INK, 3, [120, 0, 120, 62]);
  },
  rock(g) {
    for (let x = 0; x < FOOT_W; x += 80) shape(g, x % 160 ? '#7a6876' : '#6b5a6b', [x + 2, 0, x + 78, 0, x + 74, 40, x + 46, 54, x + 8, 44]);
  },
  crypt(g) {
    for (let row = 0; row < 2; row++) for (let x = row ? -40 : 0; x < FOOT_W; x += 80) block(g, x % 160 ? '#6f6984' : '#7b7590', x + 1, row * 31, 78, 30, 6);
  },
  future(g) {
    block(g, '#6a6399', -4, 0, FOOT_W + 8, 14, 0);
    for (let x = 0; x < FOOT_W; x += 60) { line(g, INK, 10, [x, 52, x + 30, 14, x + 60, 52]); line(g, '#8f86c4', 5, [x, 52, x + 30, 14, x + 60, 52]); }
    block(g, '#6a6399', -4, 48, FOOT_W + 8, 12, 0);
  },
};

function painter(paint: (g: Brush) => void): (g: Brush) => void {
  return (g) => {
    g.lineWidth = 3.2;
    g.lineJoin = g.lineCap = 'round';
    g.strokeStyle = INK;
    paint(g);
  };
}

/** Screen-space ground under a building whose floor slab spans `left`..`right` in the world. */
export class Underground {
  readonly root = new Container();
  private readonly tiles: Sprite[] = [];
  private readonly footing = new Container();

  constructor(kind: GroundKind, left: number, right: number) {
    for (let i = 0; i < 2; i++) {
      const tile = bitmap(`ground-${kind}`, 0, -8, TILE_W, TILE_H + 8, (g) => { g.translate(0, 8); painter(PAINT[kind])(g); });
      this.tiles.push(tile);
      this.root.addChild(tile);
    }
    const count = Math.max(1, Math.round((right - left) / FOOT_W));
    const width = (right - left) / count;
    for (let i = 0; i < count; i++) {
      const foot = bitmap(`footing-${kind}`, left + i * width, 13, FOOT_W, FOOT_H, painter(FOOTING[kind]));
      foot.width = width + 0.5;
      this.footing.addChild(foot);
    }
    this.root.addChild(this.footing);
  }

  sync(cx: number): void {
    const shift = -((cx % TILE_W + TILE_W) % TILE_W);
    this.tiles[0]!.x = shift;
    this.tiles[1]!.x = shift + TILE_W;
    this.footing.x = -cx;
  }
}
