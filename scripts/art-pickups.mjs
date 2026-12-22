// Town pickup art that is easier to generate than to write by hand:
//   - the two people (L3 astronomer, L8 Krix): one whole still figure `flight/pickup_<id>.svg` plus
//     the layers that move, cut from the same drawing with the boxes in src/flight/pickup-rig.ts
//   - the L7 shrimp tower (rows of shrimp round three tiers)
// The other pickups (flyer, photo board, crate, defibrillator) are hand-written SVGs.
//   node scripts/art-pickups.mjs
import { writeFileSync } from 'node:fs';
import { PERSON_RIGS, PICKUP_SIZE } from '../src/flight/pickup-rig.ts';

const INK = '#1b1433';
const out = (name) => new URL(`../public/art/flight/${name}.svg`, import.meta.url);
const n = (v) => String(Math.round(v * 100) / 100);
const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><g stroke-linecap="round" stroke-linejoin="round">${body}</g></svg>\n`;
/** A line with an ink outline: the same path stroked twice. */
const pipe = (d, color, w, edge = 3.8) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${n(w + edge)}"/><path d="${d}" fill="none" stroke="${color}" stroke-width="${n(w)}"/>`;
const el = (cx, cy, rx, ry, fill, stroke = 0, extra = '') => `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(rx)}" ry="${n(ry)}" fill="${fill}"${stroke ? ` stroke="${INK}" stroke-width="${n(stroke)}"` : ''}${extra}/>`;
const rect = (x, y, w, h, r, fill, stroke = 0, extra = '') => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${n(r)}" fill="${fill}"${stroke ? ` stroke="${INK}" stroke-width="${n(stroke)}"` : ''}${extra}/>`;
const path = (d, fill, stroke = 0, extra = '') => `<path d="${d}" fill="${fill}"${stroke ? ` stroke="${INK}" stroke-width="${n(stroke)}"` : ''}${extra}/>`;
const line = (d, color, w, extra = '') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${n(w)}"${extra}/>`;

/** Write the whole figure and one SVG per rig layer. `layers[key suffix]` is drawn in figure px. */
function person(id, layers, face) {
  const rig = PERSON_RIGS[id];
  const [w, h] = PICKUP_SIZE[id];
  let whole = '';
  for (const part of rig.parts) {
    const suffix = part.key.slice(`flight/pickup_${id}_`.length);
    const art = layers[suffix];
    if (!art) throw new Error(`${id}: no drawing for layer ${suffix}`);
    whole += art + (part.face ? face : '');
    writeFileSync(out(`pickup_${id}_${suffix}`), svg(part.w, part.h, `<g transform="translate(${n(-part.x)} ${n(-part.y)})">${art}</g>`));
  }
  writeFileSync(out(`pickup_${id}`), svg(w, h, whole));
}

// L3 volunteer astronomer
{
  const PARKA = '#ffbd68';
  const SKIN = '#ffc9a1';
  const body = [
    el(64, 100, 58, 10, INK, 0, ' opacity="0.38"'),
    // tripod and its mount (the dish layer sits on it)
    pipe('M38 60L20 100M38 60L38 104M38 60L56 100', '#a7b7ce', 2.8),
    rect(32, 54, 12, 11, 3, '#495374', 2.5),
    // camping chair: crossed legs, canvas back, seat
    pipe('M79 76L117 106M117 76L79 106', '#a7b7ce', 2.8),
    rect(76, 38, 44, 40, 7, '#468c89', 3),
    line('M80 45Q80 42 84 42H98', '#64c5a1', 2.4),
    path('M74 76H122L119 86H77Z', '#28575c', 3),
    // boots, jeans
    el(88, 101, 8, 5.5, '#594050', 2.6),
    el(108, 101, 8, 5.5, '#594050', 2.6),
    rect(82, 74, 13, 24, 5, '#495374', 2.8),
    rect(101, 74, 13, 24, 5, '#495374', 2.8),
    // parka
    path('M80 57Q82 53 98 53Q114 53 116 57L114 80Q98 84 82 80Z', PARKA, 3),
    line('M98 55V81', '#b56b49', 2),
    path('M83 75Q98 79 113 75L114 80Q98 84 82 80Z', '#b56b49', 0, ' opacity="0.55"'),
    // far arm, hand on the knee
    pipe('M113 60Q120 68 113 76', PARKA, 6.5, 5.5),
    el(111.5, 78.5, 4.8, 4.6, SKIN, 2.2),
    // near upper arm (the forearm and cup are their own layer)
    pipe('M84 60Q79 64 80 70', PARKA, 6.5, 5.5),
    // thermos on the grass
    rect(59, 82, 12, 22, 3.5, '#dc6866', 2.6),
    rect(60, 75, 10, 9, 2.5, '#a7b7ce', 2.4),
    line('M62.5 88V99', '#ebaa89', 2),
  ].join('');
  const dish = [
    `<g transform="rotate(-24 36 36)">${el(36, 38, 31, 25, '#a7b7ce', 3.2)}${el(36, 35, 30, 23, '#ffedc9', 3)}${el(37, 36, 22, 16, '#e5cc9f')}<ellipse cx="38" cy="37" rx="12" ry="8.5" fill="none" stroke="#bb9161" stroke-width="1.8"/></g>`,
    line('M22 22L58 12M48 54L58 12M24 46L58 12', INK, 2),
    pipe('M38 38L58 12', '#a7b7ce', 2.4, 3.1),
    el(58.5, 11.5, 6, 6, '#dc6866', 2.6),
    el(57, 10, 1.8, 1.8, '#ffedc9'),
    // the signal he is sure he is getting
    line('M68 6q5 3 4 9M74 2q8 5 6 15', '#7CFFCB', 2.2),
  ].join('');
  const head = [
    el(98, 40, 15.5, 15, SKIN, 3),
    // teal beanie, headphones over it, pom-pom
    path('M82.5 40Q82 24 98 24Q114 24 113.5 40Q98 33 82.5 40Z', '#468c89', 2.8),
    line('M84 38Q98 31 112 38', '#64c5a1', 2.6),
    pipe('M82 40Q81 19 98 19Q115 19 114 40', '#647899', 2, 3),
    el(98, 17.5, 5.5, 5, '#ffedc9', 2.4),
    rect(77.5, 35, 8, 14, 3.5, '#495374', 2.4),
    rect(110.5, 35, 8, 14, 3.5, '#495374', 2.4),
    el(88.5, 48, 2.6, 1.7, '#d3827c', 0, ' opacity="0.7"'),
    el(107.5, 48, 2.6, 1.7, '#d3827c', 0, ' opacity="0.7"'),
  ].join('');
  const arm = [
    // thermos cup with a wisp of steam, forearm, hand
    line('M91 59q-2 -3 0 -5M97 59q2 -3 0 -6', '#a7b7ce', 1.7),
    rect(88, 62, 12, 13, 2.5, '#ffedc9', 2.4),
    line('M90.5 66H97.5', '#e5cc9f', 1.8),
    pipe('M80 70Q84 77 90 77', PARKA, 6, 5),
    el(92, 76, 4.8, 4.6, SKIN, 2.2),
  ].join('');
  const face = [
    el(92.5, 43.5, 1.9, 2.4, INK),
    el(103.5, 43.5, 1.9, 2.4, INK),
    line('M93 49.5Q98 53.5 103 49.5', INK, 2.2),
  ].join('');
  person('astronomer', { body, dish, head, arm }, face);
}

// L8 Krix and his toaster. The films set his look (cast sheet in docs/story/films.md, REGRESSIONS C40): an adult, tall
// and slim, a big cranium tapering to a narrow chin, pointed ears, sleepy eyes behind round gold glasses, one arched
// brow, a crooked grin, charcoal turtleneck, dark trousers, a wristwatch and the scorched toaster. Never a round baby face.
{
  const JADE = '#64c5a1';
  const SHADE = '#468c89';
  const KNIT = '#303149';
  const RIM = '#66708f';
  const GOLD = '#ffbd68';
  const body = [
    el(48, 125, 27, 4.4, INK, 0, ' opacity="0.42"'),
    // long dark trousers and shoes
    path('M36 101L37 122H46.5L48.5 108L51 122H60.5L61 101Z', '#262640', 2.8),
    line('M39.6 104L40.4 119M57.8 104L57.4 119', RIM, 1.8),
    path('M46.5 121V125.6H33Q32.6 121.6 38 121Z', '#1f1c33', 2.4),
    path('M51 121V125.6H64.5Q64.9 121.6 59.5 121Z', '#1f1c33', 2.4),
    // slim turtleneck, a slate rim so it reads on dark ground
    path('M30.5 82Q32 73.5 42 72H55Q65 73.5 66 82L61.5 104H35.5Z', KNIT, 3),
    line('M34.6 84Q35.6 77.6 41 76', RIM, 2.2),
    rect(41, 63, 15, 11.5, 4, KNIT, 2.6),
    line('M43.6 69.6H53', RIM, 1.8),
  ].join('');
  const head = [
    // pointed ears, behind the head
    path('M30 37L10.5 31.5Q14 46 31 49Z', JADE, 3, ' data-part="ear"'),
    path('M66 37L84 30.5Q82 45 65 48.5Z', JADE, 3, ' data-part="ear"'),
    line('M17 36Q21 42 28 43.5M78 35Q75 41 68 43', SHADE, 2),
    // antennae with mint bulbs
    pipe('M40 17Q38 6 27.5 6', JADE, 2.6, 3.2),
    pipe('M56 17Q59 5 70.5 7.5', JADE, 2.6, 3.2),
    el(26, 6.4, 4.2, 4.2, '#7CFFCB', 2.2),
    el(72, 8, 4.2, 4.2, '#7CFFCB', 2.2),
    // big cranium, hollow cheeks, narrow chin
    path('M25.5 34Q25.5 13.5 48 13.5Q70.5 13.5 70.5 34Q70.5 46 61.5 52.5Q60.5 65 51.5 67.5Q43 67 39 55Q25.5 47 25.5 34Z', JADE, 3.2),
    path('M30.5 27Q33.5 18 45 17Q35.5 21 34 28Z', '#7CFFCB'),
    path('M42 58Q46 64.6 51.5 65.4Q58.6 63 60 54.5Q56 61.6 51 61.8Q46 62 42 58Z', SHADE, 0, ' opacity="0.75"'),
    // one level brow, one arched
    line('M31 25.6Q37 22.6 43.5 25.4', INK, 3),
    line('M52.6 23.6Q58.6 17.6 64.4 21.8', INK, 3),
    // eye whites and round gold glasses
    el(38, 36.5, 7, 7.4, '#ffedc9', 2.2),
    el(58.6, 36, 7, 7.4, '#ffedc9', 2.2),
    `<circle cx="38" cy="36.5" r="9.4" fill="none" stroke="${INK}" stroke-width="4"/><circle cx="58.6" cy="36" r="9.4" fill="none" stroke="${INK}" stroke-width="4"/>`,
    `<circle cx="38" cy="36.5" r="9.4" fill="none" stroke="${GOLD}" stroke-width="2"/><circle cx="58.6" cy="36" r="9.4" fill="none" stroke="${GOLD}" stroke-width="2"/>`,
    pipe('M46.6 34.6Q48.3 33.2 50 34.4', GOLD, 1.8, 1.8),
    // a thin pointed nose
    line('M49.6 43.5L55 49Q52.6 51 49.8 50', INK, 2),
  ].join('');
  const toast = [
    path('M36.5 83Q36.5 78.5 41.4 78.5Q46.3 78.5 46.3 83V100H36.5Z', GOLD, 2.3),
    path('M50 82Q50 77.5 54.9 77.5Q59.8 77.5 59.8 82V100H50Z', GOLD, 2.3),
    line('M38.8 83Q38.8 80.7 41.4 80.7Q44 80.7 44 83M52.3 82Q52.3 79.7 54.9 79.7Q57.5 79.7 57.5 82', '#b56b49', 1.6),
  ].join('');
  const front = [
    // the scorched chrome two-slot toaster
    rect(32.5, 84, 31, 20, 5, '#c3cfdf', 2.8),
    path('M35 98.5H61V99.5Q61 102 58 102H38Q35 102 35 99.5Z', '#647899', 0, ' opacity="0.5"'),
    path('M38 90Q41 86.6 45 89.4Q49.6 89 48.6 93.6Q50 98.4 44.6 98Q39.6 100 39.4 95.4Q35.8 93 38 90Z', '#495374', 0, ' opacity="0.85"'),
    path('M41 91.6Q44 90 45.6 92.8Q46.4 96 43 96Q40 95 41 91.6Z', INK, 0, ' opacity="0.7"'),
    line('M50 87.8H57', '#fff7e1', 2),
    rect(36, 82.4, 24, 4, 1.8, '#222440', 1.8),
    rect(55.4, 90.6, 3.8, 7.6, 1.8, '#222440', 1.6),
    // slim sleeves, the wristwatch and both hands on the toaster
    pipe('M33 80Q23.5 88 28.4 95', KNIT, 5, 4.2),
    pipe('M63.5 80Q73 88 67.8 95', KNIT, 5, 4.2),
    line('M30.4 83Q26.4 87.4 27 91', RIM, 1.6),
    pipe('M65.4 92.6L70.6 94.4', GOLD, 2.6, 2.4),
    el(31.5, 97.4, 4.9, 4.4, JADE, 2.4),
    el(64.6, 97.4, 4.9, 4.4, JADE, 2.4),
    line('M30.4 96.4q2 -1 4 0M61.6 96.4q2 -1 4 0', SHADE, 1.4),
  ].join('');
  /** The still face: pupils under half-shut lids and the grin, as `Face` (src/flight/views/collectible.ts) draws them. */
  const lid = (x, y) => `<path d="M${n(x - 7.2)} ${n(y - 0.4)}A7.2 7.6 0 0 1 ${n(x + 7.2)} ${n(y - 0.4)}Z" fill="${SHADE}" stroke="${INK}" stroke-width="2"/>`;
  const face = [
    el(39.6, 38.4, 3.1, 3.9, INK),
    el(60.2, 37.9, 3.1, 3.9, INK),
    lid(38, 36.5),
    lid(58.6, 36),
    path('M43.8 54.6Q52.6 57.6 59.2 51Q59 58.4 52.6 59.4Q46.4 59.8 43.8 54.6Z', '#fff7e1', 2),
  ].join('');
  person('krix', { body, head, toast, front }, face);
}

// L7 shrimp tower on its buffet cart
{
  const [w, h] = PICKUP_SIZE.shrimp_tower;
  const SHRIMP = 'M-5.5 -1Q-6 -8 0.5 -8Q7 -8 6.5 -1Q6 5 0.5 6.5';
  /** One curled shrimp hooked over a rim, tail out. */
  const shrimp = (x, y, turn) => `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(turn)})">`
    + `<path d="${SHRIMP}" fill="none" stroke="${INK}" stroke-width="6.6"/><path d="M-1 6L-4.5 10.5L2.5 10Z" fill="#dc6866" stroke="${INK}" stroke-width="1.8"/>`
    + `<path d="${SHRIMP}" fill="none" stroke="#ff9478" stroke-width="3.6"/><path d="M-3.6 -5.6L-1.6 -3.2M1 -6.8L1 -3.6M5 -4.6L3 -2.6" fill="none" stroke="#dc6866" stroke-width="1.3"/></g>`;
  /** A silver tier with crushed ice and a row of shrimp over its front rim. */
  const tier = (cy, rx, ry, count) => {
    let s = el(52, cy + 3, rx, ry, '#647899', 2.8) + el(52, cy, rx, ry, '#c3cfdf', 3) + el(52, cy - 0.5, rx - 5, ry - 2.6, '#d8ffdf');
    s += line(`M${n(52 - rx + 7)} ${n(cy - 1)}q4 -3 9 -3`, '#fff7e1', 1.8);
    for (let i = 0; i < count; i++) {
      const a = Math.PI * (0.1 + (0.8 * i) / (count - 1));
      s += shrimp(52 + Math.cos(a) * (rx - 3), cy + Math.sin(a) * (ry - 1) + 3, (Math.PI / 2 - a) * 28);
    }
    return s;
  };
  const art = [
    el(52, 108, 46, 6.5, INK, 0, ' opacity="0.42"'),
    el(22, 106, 5, 5, '#222440', 2.4),
    el(82, 106, 5, 5, '#222440', 2.4),
    // plum tablecloth with a brass hem
    path('M8 80L11 101Q52 110 93 101L96 80Z', '#604569', 3.2),
    line('M12.5 97.5Q52 106 91.5 97.5', '#ffbd68', 2.2),
    line('M24 86V95M40 88V98M64 88V98M80 86V95', '#4a3352', 2),
    el(52, 80, 44, 11, '#a387b1', 3.2),
    el(52, 79.5, 37, 8, '#d3b9d1', 0, ' opacity="0.45"'),
    // centre pole, three tiers, sauce bowl and lemon on top
    pipe('M52 18V76', '#a7b7ce', 2.8),
    tier(71, 35, 9.5, 6),
    tier(48, 26, 7.5, 5),
    tier(28, 17, 5.5, 3),
    path('M43.5 16H60.5Q60 23.5 52 23.5Q44 23.5 43.5 16Z', '#c3cfdf', 2.6),
    el(52, 16, 8.5, 3.6, '#dc6866', 2.4),
    el(50, 15.2, 3, 1.1, '#ebaa89'),
    path('M57 13.5Q60 5 67.5 7.5Q66 14.5 57 13.5Z', '#ffe49b', 2.2),
    el(52, 8, 3, 3, '#ffbd68', 2.2),
  ].join('');
  writeFileSync(out('pickup_shrimp_tower'), svg(w, h, art));
}

console.log('wrote the astronomer, Krix (whole + layers) and the shrimp tower to public/art/flight/');
