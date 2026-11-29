// room/bakery_flour_imprint (190x64): the flour Mabel slept in, left on her bench once the beam lifts her.
//
// What it must say, cold, at 1x phone size: powder spilt along the bench top, with a clean baker-shaped patch in
// it. So the flour is the bright shape and Mabel is the gap. The two versions before this one drew her as the
// bright shape (two pale blobs, then a chalk line) and both read as a ghost; the chalk line also looked like the
// cream rim that marks solid obstacles (docs/REGRESSIONS.md A3).
//
// Rules for this piece (tests/abduct-solid-rims.test.ts pins them):
// - no stroke anywhere: powder has no line, and a pale line round a shape is the solid-obstacle tell;
// - every flour shape is feathered by a blur, a mask or a gradient; only loose grains (r under 2) are crisp;
// - the patch lies on the bench top in the same flattened view the print uses, its front edge on the cushion's lip.
//
// The room is a side view, so the bench top is drawn the way a rug is: a flat band seen from a little above.
// The band fills the canvas; its front edge is the bottom of the art.
//
// `node scripts/art-birch/flour-imprint.mjs` writes this one file. `scripts/art-birch/build.mjs` calls `flourImprint`.
import { fileURLToPath } from 'node:url';
import { el, G, r1, rng, write } from '../art-l9/lib.mjs';

export const FLOUR_W = 190;
export const FLOUR_H = 64;

/** Warm flour: the lit powder, its heaped highlights, the thin dust round it, and the bare bench where she lay. */
const FLOUR = '#fff3df';
const HEAP = '#fffaf0';
const DUST = '#efd9bd';
const BARE = '#7f6066';

/** The band the bench top takes on the canvas: far edge, middle and front lip. */
const FAR = 15;
const MID = 37;
const LIP = 58;
/** How flat the top-down print is drawn (1 = seen from straight above). */
const FLAT = 0.54;

const blob = (cx, cy, rx, ry, fill, a = {}) => el('ellipse', { cx: r1(cx), cy: r1(cy), rx: r1(rx), ry: r1(ry), fill, ...a });

/** A limb from (x1, v1) to (x2, v2) in the top-down view (v runs across the bench), w1 to w2 wide, drawn flattened. */
function limb(x1, v1, x2, v2, w1, w2 = w1) {
  const n = Math.max(2, Math.ceil(Math.hypot(x2 - x1, v2 - v1) / 3));
  let out = '';
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const w = w1 + (w2 - w1) * t;
    out += blob(x1 + (x2 - x1) * t, MID + (v1 + (v2 - v1) * t) * FLAT, w / 2, (w / 2) * FLAT, '#000');
  }
  return out;
}

/**
 * Mabel as a cookie-cutter shape, flat on her back with her head by the armrest: bun, big head, apron, arms flung
 * wide, legs apart. Kept bold: at 1x phone size the whole figure is about 100 x 30 CSS px.
 */
function baker() {
  return (
    limb(20, -9, 20, -9, 13) + // her bun
    limb(36, 0, 36, 0, 29) + // head
    limb(52, 0, 60, 0, 13, 26) + // neck and shoulders
    limb(60, 0, 98, 0, 28, 31) + // apron
    limb(60, -11, 50, -31, 10.5, 9.5) + // far arm, up by her head
    limb(62, 11, 76, 32, 10.5, 9.5) + // near arm, out over the front
    limb(98, -8, 150, -24, 13, 10.5) + limb(153, -25, 153, -25, 13) + // far leg and shoe
    limb(98, 8, 156, 21, 13, 10.5) + limb(159, 22, 159, 22, 13) // near leg and shoe
  );
}

/**
 * The spilt powder, placed by hand so no edge runs straight: banked up against the armrest, bulging round her
 * arms, thinning past her feet into loose dabs, and running over the cushion's lip in three places.
 */
const SPILL = [
  // the mass
  [92, MID + 0.5, 70, 15.5], [60, MID - 0.5, 45, 17.5], [124, MID + 2, 41, 14.5],
  // far edge
  [30, FAR + 6, 14, 4.6], [52, FAR + 2.5, 15, 5], [78, FAR + 6, 13, 4], [103, FAR + 4.5, 16, 4.6], [129, FAR + 7.5, 12, 3.6], [149, FAR + 11, 9, 3.4],
  // near edge, on the lip
  [27, LIP - 3.5, 13, 4.4], [51, LIP - 1.5, 16, 4], [80, LIP - 0.8, 15, 3.6], [108, LIP - 1.2, 17, 4], [135, LIP - 2, 13, 3.6], [156, LIP - 5, 10, 4],
  // banked against the armrest
  [12, MID + 2, 7.5, 12], [9.5, MID + 9, 5.5, 8],
  // trailing off past her feet
  [169, MID + 5, 7, 5.2], [179.5, MID + 11, 3.4, 2], [176, MID - 5, 3, 1.7], [184, MID + 3, 2, 1.3],
  // over the lip
  [43, LIP + 2.4, 7.5, 2.1], [97, LIP + 2.8, 11, 2.2], [139, LIP + 2.2, 6.5, 1.9],
];

function powder(rnd) {
  let out = '';
  for (const [x, y, rx, ry] of SPILL) out += blob(x + (rnd() - 0.5) * 2, y + (rnd() - 0.5), rx, ry, FLOUR);
  return out;
}

/** Where the flour lies thinner: faint warm patches that keep the powder from reading as one flat sheet. */
function thin(rnd) {
  let out = '';
  for (const [x, y, rx, ry] of [[24, MID - 6, 9, 3], [86, FAR + 9, 14, 2.6], [142, MID - 3, 10, 2.6], [118, LIP - 5, 13, 2.2], [64, LIP - 5, 9, 2], [160, MID + 9, 6, 2.2]]) {
    out += blob(x + (rnd() - 0.5) * 3, y, rx, ry, DUST);
  }
  return out;
}

/** Loose grains: most at the two ends and along the lip, a few past the far edge, none in a row. */
function grains(rnd) {
  let out = '';
  for (let i = 0; i < 40; i++) {
    const where = rnd();
    const away = rnd() ** 2;
    let x;
    let y;
    if (where < 0.34) { // past her feet
      x = 160 + rnd() * 26;
      y = MID - 12 + rnd() * 30;
    } else if (where < 0.58) { // on the lip and just over it
      x = 14 + rnd() * 158;
      y = LIP + 1 + away * 4.5;
    } else { // past the far edge
      x = 16 + rnd() * 150;
      y = FAR + 4 - away * 7;
    }
    const r = 0.5 + rnd() * 0.85;
    if (y - r < 0.5 || y + r > FLOUR_H - 0.5 || x + r > FLOUR_W - 0.5) continue;
    out += blob(x, y, r, r * (0.7 + rnd() * 0.3), HEAP, { opacity: r1(0.9 - away * 0.45) });
  }
  return out;
}

/** The art: `defs` and `body` for `write`. */
export function flourImprint() {
  const box = (pad) => `x="-${pad}%" y="-${pad * 2}%" width="${100 + pad * 2}%" height="${100 + pad * 4}%"`;
  const whole = `maskUnits="userSpaceOnUse" x="0" y="0" width="${FLOUR_W}" height="${FLOUR_H}"`;
  const defs =
    `<filter id="fi-soft" ${box(8)}><feGaussianBlur stdDeviation="1.5"/></filter>` +
    `<filter id="fi-haze" ${box(12)}><feGaussianBlur stdDeviation="3.2"/></filter>` +
    `<filter id="fi-edge" ${box(6)}><feGaussianBlur stdDeviation="0.8"/></filter>` +
    // the print, cut out of the powder with a soft edge
    `<mask id="fi-gap" ${whole}><rect width="${FLOUR_W}" height="${FLOUR_H}" fill="#fff"/><g filter="url(#fi-edge)">${baker()}</g></mask>` +
    // and the same shape, to tint the bench she left bare
    `<mask id="fi-print" ${whole}><g filter="url(#fi-edge)">${baker().replaceAll('#000', '#fff')}</g></mask>`;
  // flour pushed up beside her: brighter heaps along the near side of the print, between her legs and at the armrest
  let ridge = '';
  for (const [x, y, rx, ry] of [[33, LIP - 4.5, 9, 2.3], [104, LIP - 3, 15, 2.3], [128, MID + 1, 11, 2.2], [108, FAR + 4.5, 12, 2.2], [13, MID + 4, 4.5, 7], [169, MID + 5, 4, 3]]) {
    ridge += blob(x, y, rx, ry, HEAP);
  }
  const body =
    // thin dust that drifted wider than the spill
    G(blob(92, MID + 1, 82, 19, DUST) + blob(46, MID - 2, 34, 17, DUST) + blob(144, MID + 4, 34, 15, DUST), { filter: 'url(#fi-haze)', opacity: 0.45 }) +
    // where she lay: the bench left bare, dim under the room's light
    G(el('rect', { x: 0, y: 0, width: FLOUR_W, height: FLOUR_H, fill: BARE }), { mask: 'url(#fi-print)', opacity: 0.66 }) +
    // the powder, with her shape left out of it
    G(G(powder(rng(4021)), { filter: 'url(#fi-soft)' }), { mask: 'url(#fi-gap)', opacity: 0.97 }) +
    G(G(thin(rng(311)), { filter: 'url(#fi-soft)' }), { mask: 'url(#fi-gap)', opacity: 0.5 }) +
    G(G(ridge, { filter: 'url(#fi-edge)' }), { mask: 'url(#fi-gap)', opacity: 0.95 }) +
    // a pinch of flour left inside the print, so it reads as a pressed patch and not as a hole
    G(blob(80, MID + 2, 12, 2.2, FLOUR) + blob(37, MID + 2.5, 5.5, 1.7, FLOUR) + blob(124, MID + 9.5, 9, 1.4, FLOUR), { filter: 'url(#fi-soft)', opacity: 0.3 }) +
    grains(rng(19880412));
  return { defs, body };
}

export function writeFlourImprint() {
  const { defs, body } = flourImprint();
  return write('room/bakery_flour_imprint', FLOUR_W, FLOUR_H, body, defs);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const svg = writeFlourImprint();
  console.log(`room/bakery_flour_imprint ${FLOUR_W}x${FLOUR_H} ${svg.length} bytes`);
}
