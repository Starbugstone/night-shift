// Rebuild the human portraits for the ragdolls, map chips, archive and reports.
// node scripts/art-abductee-heads.mjs
// All poses look right. Keep the neck at bottom centre even when a hat moves.
// The archive blink is the awake drawing with just the eyes closed. Sleep gets its own performance.
import { writeFileSync } from 'node:fs';

const ink = '#1b1433';
const cream = '#fff3d4';
const pink = '#ed8185';
const gold = '#ffbd68';
const silver = '#a7b7ce';
const line = (d, color = ink, w = 2.4) => path(d, 'none', w, color);
const stroke = (w, c) => w ? ` stroke="${c}" stroke-width="${w}"` : '';
const path = (d, color, w = 0, c = ink) => `<path d="${d}" fill="${color}"${stroke(w, c)}/>`;
const shape = (d, color, w = 3.2) => path(d, color, w);
const dot = (x, y, rx, ry, color, w = 0) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${color}"${stroke(w, ink)}/>`;
const group = (transform, content) => `<g transform="${transform}">${content}</g>`;
const eyeLayer = (blink, open, closed) => `<g id="eyes">${blink ? closed : open}</g>`;

function tint(hex, amount, to = '#ffeac2') {
  return '#' + [1, 3, 5].map(i => {
    const channel = s => parseInt(s.slice(i, i + 2), 16);
    return Math.round(channel(hex) * (1 - amount) + channel(to) * amount).toString(16).padStart(2, '0');
  }).join('');
}

const jaws = {
  round: 'M9 33Q10 7 34 8Q57 6 59 32L59 41Q68 57 56 66Q47 75 29 69Q6 64 9 33Z',
  lean: 'M11 35Q10 9 34 8Q58 8 58 32L57 45Q60 57 54 68Q49 75 39 71L19 58Q11 54 11 35Z',
  square: 'M10 31Q10 5 35 9Q56 7 58 28L61 59Q63 70 52 71Q29 73 16 60Q8 49 10 31Z',
  heart: 'M9 32Q8 8 33 8Q55 6 58 28L59 39Q68 51 51 66Q43 73 35 69Q8 58 9 32Z',
  double: 'M8 32Q7 6 33 7Q56 6 58 30L59 40Q70 58 56 64Q54 74 40 73Q6 70 8 32Z',
  long: 'M11 32Q9 9 31 8Q56 6 57 26L57 45L61 62Q64 73 50 72L37 70L17 58Q10 55 11 32Z',
};

function face(skin, jaw) {
  const shadow = tint(skin, 0.28, '#5e2446');
  const light = tint(skin, 0.43);
  return shape('M22 51L45 56L45 77H24Z', shadow)
    + shape(jaws[jaw], skin)
    + path('M13 29Q15 18 29 14L52 21L54 28Q33 22 27 38Q21 60 47 67Q27 67 15 53Z', shadow)
    + line('M49 18Q54 21 55 29', light, 3.5)
    + dot(34, 49, 6, 3.7, tint(skin, 0.45, '#d55760'))
    + (jaw === 'double' ? line('M35 64Q41 69 51 65', shadow, 2.4) : '');
}

function ear(skin, size) {
  return group(`translate(17 45) scale(${size})`,
    shape('M7 3Q4 -11 -4 -8C-13 -6 -7 11 2 9Q6 9 7 6', skin, 2.6)
    + line('M-4 -1Q-2 -5 2 0L0 3', tint(skin, 0.52, '#712543'), 2)
    + line('M-5 -4Q-4 -7 0 -6', tint(skin, 0.55), 1.8));
}

const noses = {
  blunt: 'M52 39Q56 37 63 40Q71 46 61 50Q54 52 50 47',
  pointed: 'M52 35L67 45L51 48',
  button: 'M50 41Q58 37 62 42Q65 49 54 49L50 47',
  crooked: 'M52 37Q64 36 66 44Q68 54 60 50L50 47',
  hook: 'M53 37Q57 44 66 41Q68 48 59 49L51 47',
};
function nose(skin, form) {
  const end = form === 'button' ? 58 : 61;
  return path(noses[form], tint(skin, .28, '#d45761'), 2.6)
    + dot(end - 2, form === 'pointed' ? 43 : 42, 2.6, 1.4, tint(skin, .64));
}

function eyes(awake, blink, { gaze = 2, brow = '#634350', lashes, bags, heavy, eye = 0, mood }) {
  const look = (x, y, radius) => dot(x, y, radius - 1, radius, cream, 2.5)
    + dot(x + gaze, y - 1, 3.3, 4.2, ink)
    + dot(x + gaze + .7, y - 2.5, 1.3, 1.3, '#fff');
  const eyelids = (!awake && bags ? path('M30 38Q36 58 49 40L49 37Z', '#683b4e') : '')
    + line('M31 38Q38 47 45 37M50 36Q53 41 57 36', ink, 3.3)
    + (lashes ? line('M33 40L28 40M35 42L30 44M56 37L59 34', ink, 2) : '');
  const above = awake ? 'M29 26Q33 19 41 23M51 23Q55 19 59 25'
    : eye < 0 ? 'M31 28L43 32M51 31L56 28' : 'M31 32Q36 27 43 30M51 29L56 30';
  const brows = !brow || (awake && mood === 'clench') ? '' : line(above, brow, heavy ? 5.3 : 3.2);
  const reaction = look(53, 35, 8.6) + look(38, 37, mood === 'squeak' ? 9.2 : 10.8)
    + (lashes ? line('M30 33L26 30M29 36L25 35M58 31L61 28', ink, 2.4) : '');
  const creases = brow && mood === 'clench' ? line('M28 24L44 30M51 29L59 24', brow, 4.2)
    : bags ? line('M32 46Q37 50 42 48', '#793d4c', 2) : '';
  return group(`translate(0 ${eye})`, brows + (awake ? eyeLayer(blink, reaction, eyelids) + creases : eyelids));
}

function mouth(awake, style, mood) {
  if (awake && mood === 'squeak') return dot(49, 56, 5.3, 5.9, ink) + dot(50, 58, 3, 1.5, pink);
  if (awake && mood === 'clench') return shape('M34 61Q33 49 49 52Q58 52 57 62Q44 59 34 61Z', cream, 2.4)
    + line('M42 53V59M49 53V59', '#8d7988', 1.5);
  if (awake && mood === 'grin') return shape('M32 52Q48 56 56 51Q54 65 44 64Q37 63 32 52Z', ink, 2.5)
    + path('M36 54Q46 56 54 53L52 57L39 58Z', cream) + line('M41 62Q45 61 48 62', pink, 2);
  if (awake && mood === 'yawn') return shape('M35 58Q35 50 47 50Q57 51 56 63Q52 70 41 65Z', ink, 1.8)
    + path('M38 54Q45 51 51 53L53 56L39 57Z', cream) + dot(46, 63, 5, 2.7, pink);
  if (style === 'tray') {
    // Dave never takes the whitening tray out. The pink gums show in a panic.
    return shape(awake ? 'M30 51Q41 53 53 52L57 65Q38 71 30 51Z' : 'M31 50Q47 56 57 52Q55 68 39 62Z', '#c4f9fa', 2.4)
      + line('M36 56L55 58M42 54L41 58M50 54L49 58', '#459eb3', 1.5)
      + (awake ? line('M40 63L54 62', pink, 3) : '');
  }
  if (!awake && style === 'smile') return line('M36 53Q42 62 54 54M35 55L38 51', ink, 2.8);
  if (!awake && style === 'frown') return line('M41 59Q46 53 54 57', ink, 3.6);
  if (!awake && style === 'sniff') return dot(50, 56, 3.8, 3.5, ink) + dot(51, 57, 1.6, 1, pink);
  const x = style === 'small' ? 51 : 47;
  const y = style === 'moustache' ? 61 : 57;
  const w = awake ? 8.3 : style === 'snore' ? 6.8 : 5;
  return dot(x, y, w, w + 1, ink)
    + (awake ? path(`M${x-5} ${y-5}q4 -3 10 -1l-1 3h-8Z`, cream) : '')
    + dot(x, y + w * .5, w * .59, w * .29, pink);
}

function locks(contour, base, ridge, highlights, gloss = .42) {
  return shape(contour, base) + path(ridge, tint(base, gloss * .51)) + line(highlights, tint(base, gloss), 2.5);
}
function earrings(color) {
  return dot(16, 54, 3.6, 3.6, color, 1.8) + dot(17, 53, 1.4, 1.3, cream);
}
const silverStache = (color) => shape('M50 48Q40 41 34 50Q29 54 25 52Q28 63 43 58L50 54Q61 61 66 51Q60 53 57 49Q54 46 50 48Z', color, 2.5)
  + line('M34 54Q39 48 45 50M53 50L58 53', tint(color, .6), 2);
const scruff = line('M29 59l1 -3M34 62l1 -3M40 64v-3M35 55l-1 -2', '#8a5053', 1.7);
const freckles = dot(29, 48, 1.3, 1.3, '#833d45') + dot(33, 51, 1.3, 1.3, '#833d45') + dot(37, 48, 1.3, 1.3, '#833d45');
const drool = shape('M51 60Q58 61 56 69Q50 73 51 66Z', '#95d8ed', 1.5);
const pencil = line('M20 39L8 13', ink, 6) + line('M20 39L8 13', gold, 3.7) + line('M9 15L8 13', '#faabab', 4);
function specs(rim, lens, shine) {
  return path('M27 29Q33 25 47 28Q50 28 48 39Q47 48 38 48Q30 47 27 29ZM49 31Q55 27 62 28Q66 44 55 44Q51 44 49 31Z', lens, 2.7, rim)
    + line('M27 32L13 35', rim, 3)
    + line('M31 34L34 31M35 33L38 30M54 33L57 30', shine, 2);
}
const whiteBeard = (shapePath) => shape(shapePath, cream, 2.9)
  + path('M23 52Q26 65 43 73Q21 71 19 50Z', '#c1c3cf')
  + line('M29 57Q31 63 36 64M27 63L30 66M39 62L41 65', '#a7afc9', 2);
const pomp = (color) => locks('M9 47Q0 24 11 13Q21 3 35 6Q54 0 64 12Q70 26 52 24L43 20Q25 19 24 42L19 47Z', color,
  'M8 31Q11 5 44 9Q57 6 62 17Q55 12 44 16Q17 10 8 31Z', 'M21 14Q27 11 35 12M46 11Q54 9 58 13', .35)
  + line('M50 15Q61 11 60 18Q59 21 55 19', tint(color, .35), 2.2);
const shield = (x, y) => group(`translate(${x} ${y})`,
  shape('M-6 -4L0 -6L6 -4L5 3L0 7L-5 3Z', gold, 2) + line('M-3 -2L0 -3', cream, 1.6));

// Layers behind the skull, over the scalp, over the lower jaw and in front of the expression.
const portraits = {
  doyle: {
    skin: '#ffc9a1', jaw: 'double', nose: 'blunt', mouth: 'moustache', heavy: true, brow: '#606482',
    hair: shape('M6 48Q2 36 9 25Q10 33 19 29L19 47Z', silver, 2.6)
      + path('M15 27Q16 10 36 10Q19 13 15 27', cream)
      + dot(41, 15, 5.8, 3.2, cream) + dot(49, 19, 2, 1.7, cream),
    detail: () => silverStache(silver),
  },
  larry: {
    mood: 'yawn', skin: '#ebaa89', jaw: 'lean', nose: 'pointed', mouth: 'snore', bags: true, gaze: -2,
    hair: locks('M13 50L5 42L9 36L3 27L13 26L4 14L19 15L12 5L31 11Q42 0 53 3L45 12L65 9L55 20L63 21L46 28L42 20L27 29L22 44Z',
      '#594050', 'M10 18L25 20L21 12L30 15L43 8L38 16L52 14L34 20L19 25Z', 'M17 25L27 21M35 13L41 10'),
    detail: awake => scruff + (awake ? '' : drool),
  },
  mabel: {
    mood: 'grin', skin: '#da9c80', jaw: 'round', mouth: 'smile', lashes: true,
    back: dot(13, 18, 11, 13, '#613d56', 3),
    hair: locks('M10 49Q-1 16 25 7Q48 -3 62 19Q60 26 49 23Q43 21 38 16Q38 22 24 30L22 49Z',
      '#613d56', 'M10 31Q14 5 44 9Q55 13 56 19Q38 5 10 31Z', 'M14 22Q20 11 32 11M44 12L51 16') + pencil,
    detail: () => earrings(gold) + path('M27 47L35 44L42 48L36 52L28 51Z', cream) + dot(32, 54, 1.6, 1.6, cream),
  },
  nora: {
    mood: 'squeak', skin: '#b67e62', jaw: 'heart', mouth: 'sniff', gaze: -2, lashes: true,
    back: shape('M7 31L45 18Q34 63 40 69Q15 73 3 61Q7 54 7 31Z', '#3f3349'),
    hair: locks('M7 50Q1 23 14 12Q27 1 43 6Q58 3 63 22L57 26L47 16Q38 26 25 32L22 48Z',
      '#3f3349', 'M10 37Q13 8 43 10Q34 19 21 21ZM47 10Q57 10 59 19Z', 'M18 19L27 13M21 22L33 14'),
    detail: () => earrings('#87ddd5') + line('M22 29L29 24', '#a1dee5', 3) + freckles,
  },
  len: {
    mood: 'clench', skin: '#d8a383', jaw: 'square', nose: 'crooked', mouth: 'frown', heavy: true, brow: '#70616b',
    hair: shape('M6 34Q4 6 29 5Q58 1 61 26L9 40Z', '#667f82')
      + line('M14 28L17 16M24 24L28 10M35 21L39 10M47 20L48 13', '#9cbbb8', 3)
      + shape('M6 31Q32 17 61 21L62 28Q29 24 7 39Z', '#a5b8b3', 2.7)
      + shape('M8 30L19 26L21 34L10 38Z', gold, 1.7),
    detail: () => scruff + line('M28 52Q31 58 38 56M25 51Q22 51 22 47', '#84787b', 3.3),
  },
  dave: {
    skin: '#ffc9a1', jaw: 'long', nose: 'pointed', mouth: 'tray', brow: '#895e55', gaze: 1,
    hair: shape('M7 46Q3 22 17 12Q33 0 57 10Q30 7 22 41Z', '#bb9161', 2.8)
      + line('M12 30Q22 0 58 16M14 35Q29 9 53 21', '#a3694c', 3)
      + line('M20 20Q30 8 46 12M29 20L40 17', '#ffe9b6', 2),
    detail: () => path('M33 53L30 59L29 54L24 52L29 50L31 45L33 50L37 51Z', '#fff'),
  },
  barb: {
    mood: 'clench', skin: '#b98369', jaw: 'square', nose: 'button', mouth: 'sniff', gaze: -3, lashes: true, heavy: true, brow: '#524c6e',
    hair: shape('M10 48Q1 48 5 35Q0 24 8 21Q6 11 19 11Q23 3 31 7Q41 0 48 6Q60 2 62 12Q70 21 58 26Q50 29 44 23Q36 27 32 22Q31 33 23 32L21 48Z', silver)
      + path('M9 35Q4 29 12 23Q14 15 21 20Q18 27 25 25Q29 30 18 34L14 44L10 41Z', '#7986a9')
      + line('M34 14Q33 6 42 11M52 11Q59 7 58 15M11 23Q9 15 19 16', cream, 3)
      + line('M42 20Q47 15 42 12M28 22Q19 22 24 15M54 19Q54 22 49 22', '#636e96', 2.4),
    detail: () => earrings(gold) + line('M33 58Q35 54 38 53', '#86474e', 1.8),
  },
  gary: {
    skin: '#ebaa89', jaw: 'square', nose: 'blunt', mouth: 'moustache', heavy: true, brow: '#784655', gaze: -3,
    hair: locks('M8 42Q3 32 9 23L4 24Q7 6 26 11Q33 4 54 7L64 5Q64 15 56 19L27 24L19 49Z',
      '#895e55', 'M12 18Q17 12 23 15L13 28ZM27 15Q37 6 55 11L43 14Z', 'M35 12L47 10M13 18L17 16'),
    detail: () => silverStache('#7a4344') + line('M14 38L7 9', ink, 4)
      // The tinfoil hat itself is a separate collectible. He also wraps his radio aerial.
      + shape('M7 23L3 15L5 5L12 12L15 10L18 21Z', silver, 2.3)
      + path('M7 20L5 12L11 17L15 13L13 19Z', cream) + dot(16, 45, 6, 7, '#3f415f', 2.3) + dot(17, 44, 2.6, 3, '#93fee9'),
  },
  nigel: {
    mood: 'squeak', skin: '#c39776', jaw: 'lean', nose: 'crooked', mouth: 'small', ear: 1.53, bags: true, brow: '#6f4a50',
    hair: guardCap(false) + path('M13 40L14 26L26 26L23 38Z', silver),
    detail: () => line('M29 52L34 50M32 55L36 53M44 65H51', '#8b5a56', 1.8),
  },
  kev: {
    mood: 'grin', skin: '#ab735a', jaw: 'lean', nose: 'hook', mouth: 'sniff', brow: '#342538', gaze: 1,
    hair: locks('M10 51Q0 45 6 34Q0 23 9 20Q7 8 20 10Q24 1 36 6Q45 0 51 9Q64 6 61 24L32 27L23 39L20 50Z',
      '#50364b', 'M9 26Q13 11 27 13L35 11L23 18L16 17L11 29Z', 'M29 12Q33 8 37 12M41 10Q47 6 50 13M15 17L20 15'),
    detail: () => group('translate(3 -10) rotate(-8 19 29) scale(.92 .79)', specs(gold, '#333057', '#c4f5ff'))
      + earrings('#b1ffff') + path('M42 65Q48 62 53 64L49 71L44 70Z', '#493343'),
  },
  mayor: {
    mood: 'clench', skin: '#ffc9a1', jaw: 'double', nose: 'blunt', mouth: 'frown', brow: null, gaze: 0,
    hair: locks('M6 48Q8 31 4 25L14 26Q-1 16 6 8Q16 18 28 9Q51 -2 65 15Q57 23 35 21Q23 24 22 43Z',
      silver, 'M13 17Q25 16 33 10Q50 4 60 14Q44 11 27 23L15 25Z', 'M26 18Q41 9 54 13M13 28L22 24', .86),
    detail: awake => group(awake ? 'translate(0 -7)' : 'translate(0 0)',
      shape('M25 35L30 24L49 28L45 33L33 30Z', cream, 2.2)
      + shape('M49 28L59 24L63 21L60 30L51 33Z', cream, 2.1)),
  },
  pete: {
    skin: '#ffc9a1', jaw: 'round', mouth: 'moustache', brow: silver, heavy: true, nose: 'crooked',
    hair: shape('M4 40Q2 13 20 7Q49 -4 57 21L64 20Q69 23 66 27Q31 22 5 49Z', gold)
      + path('M6 34L25 16L20 30L6 44Z', '#b96a42')
      + line('M10 32Q28 19 60 22', '#915655', 2.3)
      + line('M32 8L34 18', '#b16c46', 2.6) + line('M38 9L46 12M14 27Q31 17 50 20', cream, 3),
    beard: whiteBeard('M15 45Q27 43 31 52L48 54L59 48Q70 68 51 74Q12 78 15 45Z'),
    detail: () => silverStache('#fff8e4') + dot(14, 55, 3.6, 4.7, ink, 2) + dot(14, 55, 3.3, 4.4, gold) + dot(14, 55, 1.9, 2.4, ink),
  },
  sal: {
    mood: 'clench', skin: '#ebaa89', jaw: 'heart', mouth: 'smile', nose: 'button', lashes: true, gaze: -2,
    back: dot(13, 30, 11, 12, '#594050', 2.8),
    hair: locks('M10 48Q0 16 25 7Q52 -1 61 23L34 20L22 40Z', '#594050',
      'M11 28Q18 8 36 9L20 16Z', 'M22 13Q36 4 50 13')
      + shape('M8 23Q24 15 57 16L66 21L66 25L34 23L8 30Z', '#468c89', 2.7)
      + path('M34 18L52 17L63 22L39 21Z', '#9ae2ce') + pencil,
    detail: () => line('M14 46Q18 66 37 49', gold, 2.2) + earrings(gold)
      + shape('M32 43L46 42Q46 56 32 43ZM49 42L61 40Q60 51 49 42Z', '#9de4d9', 2.2),
  },
  hank: {
    skin: '#ffc9a1', jaw: 'long', nose: 'crooked', mouth: 'moustache', gaze: -1,
    hair: locks('M7 42Q0 34 8 23Q6 14 17 13Q32 0 54 8Q61 10 62 20Q56 24 45 19L21 30L20 41Z',
      silver, 'M10 27Q8 19 20 16Q38 4 55 13L22 22Z', 'M22 16Q34 7 49 12', .9),
    detail: () => shape('M30 59Q31 46 55 49L61 57L53 54L40 55Z', silver, 2)
      + specs('#5a3751', 'none', '#ffedc9'),
  },
  osei: {
    mood: 'yawn', skin: '#986451', jaw: 'heart', mouth: 'snore', nose: 'button', bags: true, lashes: true, gaze: -2, brow: ink,
    back: dot(12, 27, 10, 13, '#313043', 2.8),
    hair: shape('M7 39Q-2 22 10 16Q11 7 25 9Q36 0 44 6Q56 3 61 19L55 24L15 31Z', '#829eb3')
      + line('M13 21L20 17M28 15Q35 8 41 13M48 11L55 14', '#dae6ea', 2.7)
      + shape('M5 31Q25 15 61 19L60 26Q37 22 8 40Z', '#468c89', 2.6)
      + line('M28 25Q35 21 49 22', '#80e3d3', 1.9),
    detail: awake => earrings(silver) + line(awake ? 'M32 47Q37 51 42 49' : 'M33 44Q41 49 47 42', '#603646', 2.6),
  },
  pemberton: {
    mood: 'grin', skin: '#ebaa89', jaw: 'round', nose: 'blunt', mouth: 'smile', brow: '#8c7b88', gaze: -1,
    hair: shape('M8 47Q4 31 9 16L3 10Q10 10 16 13Q21 3 31 8Q34 3 40 4Q45 11 53 8L57 22L23 34L22 46Z', '#dadbe4')
      + shape('M5 21L27 12Q40 6 47 12Q59 5 63 17Q65 26 56 29L47 25Q40 30 30 26L9 34Z', '#65456e')
      + line('M13 24L33 17M38 15L42 16M52 15L57 14', '#d5a5ce', 3),
    detail: () => line('M36 64Q41 67 49 64M29 51L32 49', '#b36961', 1.9),
  },
  sterling: {
    skin: '#ffc9a1', jaw: 'square', mouth: 'moustache', nose: 'hook', heavy: true, gaze: 1,
    hair: guardCap(true) + shape('M9 42L8 28L23 27L22 47Z', silver, 2),
    beard: whiteBeard('M15 45Q24 39 28 49Q44 58 60 46L61 59Q60 76 41 76L22 67Z'),
    detail: () => silverStache('#faf6ec'),
  },
  marco: {
    skin: '#e2a77e', jaw: 'round', nose: 'blunt', mouth: 'moustache', eye: 2, brow: '#503447', gaze: -2,
    hair: shape('M10 41L10 21Q-1 16 6 8Q10 4 18 8Q23 1 33 6Q42 1 48 7Q62 1 65 12Q67 17 59 22L59 27Q33 23 10 35Z', cream)
      + path('M10 21L17 10L18 22L26 20Q23 13 26 8L30 20L45 19L45 10L50 19L57 18L57 22L13 30Z', '#e7c99e')
      + line('M11 27Q33 17 59 21', ink, 2.7) + line('M14 29Q25 24 40 23', '#fff', 2.5),
    detail: () => shape('M50 51Q42 46 37 51C28 61 20 55 26 49C14 52 26 70 50 55Q64 64 67 50Q64 55 58 51Z', '#523244', 2.7)
      + line('M30 57Q35 57 41 52', '#a77565', 2.2),
  },
  greg: {
    mood: 'grin', skin: '#f4ab90', jaw: 'double', nose: 'blunt', mouth: 'small', brow: '#996357',
    hair: pomp('#f2d5a1') + line('M13 21Q22 7 40 12M47 11L54 13', '#fff9de', 3.3),
    detail: awake => scruff + (awake ? group('translate(3 -11) scale(.95 .75)', specs(ink, '#262445', silver)) :
      specs(ink, '#262445', silver) + drool),
  },
  doc: {
    mood: 'yawn', skin: '#ffc9a1', jaw: 'long', nose: 'pointed', mouth: 'snore', brow: null,
    hair: locks('M14 52L3 48L8 42L2 36L9 32L2 19L13 22L5 7L22 15L19 3L33 13Q47 6 57 17L61 10L63 21L57 25Q43 10 29 21L21 42Z',
      '#c9cadd', 'M9 29L15 30L15 18L22 23L24 12L30 20L19 35Z', 'M28 17L24 11M19 23L14 17M15 31L9 27', .97),
    detail: awake => group(awake ? 'translate(0 -5)' : 'translate(0 1)',
      shape('M27 29L24 21L36 24L33 20L46 27L44 31L33 27Z', cream, 1.9)
      + shape('M50 28L63 20L60 27L66 25L60 31L52 31Z', cream, 1.9)),
  },
  buff: {
    mood: 'clench', skin: '#f5bd97', jaw: 'square', nose: 'blunt', mouth: 'frown', eye: -1, heavy: true, brow: ink,
    hair: pomp('#31243d') + path('M17 29L29 21L25 44L21 41Z', ink),
    detail: () => line('M46 66L47 63M34 53L38 51', '#b6715a', 2.4),
  },
  marvin: {
    skin: '#9a6548', jaw: 'lean', nose: 'button', mouth: 'moustache', gaze: -2, brow: ink,
    hair: locks('M9 42Q2 33 7 28Q2 18 13 14Q13 4 25 8Q28 0 42 6Q54 0 61 11Q70 19 61 24Q49 29 40 21L29 24L23 43Z',
      '#442a41', 'M11 25Q8 19 18 18Q20 9 28 13Q32 6 45 11L32 17L24 16Z', 'M16 20L22 18M31 12Q34 7 41 11M51 11Q65 15 55 19', .38),
    detail: () => line('M34 54Q40 49 48 52L52 54Q57 50 61 52', ink, 3.8)
      + shape('M41 69L48 67L53 70L47 74Z', ink, 1.9),
  },
  rodney: {
    mood: 'yawn', skin: '#efbd94', jaw: 'heart', mouth: 'sniff', gaze: -2,
    hair: shape('M7 51Q-1 14 29 10Q54 5 61 22L65 26L26 30L22 53Z', '#427568')
      + shape('M17 14Q11 3 3 21Q7 -3 25 5L35 11Z', '#dd715e', 2.6)
      + path('M34 12Q50 9 57 21L42 22Z', '#90b981')
      + shape('M5 32L7 24Q37 17 64 21L66 27Q33 24 5 32Z', gold, 2.4)
      + line('M37 22H57', cream, 2.3) + shield(17, 30),
    detail: () => freckles + line('M28 58L34 55', '#af655a', 2.2),
  },
  black_knight: {
    custom: (awake, blink) => shape('M22 51L45 56L45 77H24Z', '#585575')
      + shape('M8 62L6 23Q12 2 38 6Q61 5 62 25L26 28L24 63Z', '#41405d')
      + path('M25 14Q48 0 59 20H39Z', '#797b9b')
      + line('M37 10L46 9L55 15M14 20L20 14', silver, 2.4)
      + shape('M7 33L5 26Q25 19 63 21L64 27L51 28L55 42L66 45L64 64L45 74L8 63Z', '#41405d', 3)
      + shape('M24 32L47 29L50 44L25 46Z', '#efbd94', 2)
      + shape('M52 29L60 28L62 41L55 42Z', '#efbd94', 2)
      + (awake ? eyeLayer(blink, dot(37, 37, 8, 8.3, cream, 2.4) + dot(37, 36, 3.8, 4, ink) + dot(36, 35, 1.2, 1.2, cream)
        + dot(57, 35, 5, 6.8, cream, 2.1) + dot(57, 35, 2.5, 3.6, ink), line('M29 38L44 36M55 35L59 34', ink, 3.1))
        : line('M29 36Q35 42 44 36M55 35L59 34', ink, 3.1))
      + path('M8 30L6 52L11 62L39 70L25 49L20 29Z', '#34314c')
      + path('M52 46L65 46L62 62L50 69Z', '#686886')
      + line('M31 52L33 59M39 52L41 61M47 51L47 63M55 51L54 59', ink, 3.4)
      + dot(15, 35, 6.6, 6.6, '#7b7998', 2.5) + dot(15, 35, 2.5, 2.5, cream)
      + line('M24 25L45 23M56 47L62 47', silver, 2.2),
  },
  tom_enchanter: {
    skin: '#efbd94', jaw: 'long', nose: 'hook', mouth: 'moustache', brow: ink, heavy: true,
    hair: shape('M11 48Q4 17 24 9Q48 -1 61 24Q41 18 22 33L21 51Z', '#73574e')
      + shape('M23 15Q7 11 8 3Q-2 23 14 33Q26 38 26 24Z', '#d4b28d', 2.7)
      + shape('M52 13Q63 10 62 4Q68 15 62 23L54 24Z', '#d4b28d', 2.7)
      + line('M10 19L17 14M13 25L22 20M18 29L22 26M57 18L63 14', '#885b4d', 2.2),
    beard: shape('M19 44L33 50L59 49L56 61L63 57L58 70L51 67L55 78L41 74L34 77L20 61Z', '#77677a')
      + line('M29 56L39 70L40 64M51 66L54 63', silver, 2),
    detail: () => silverStache('#716175'),
  },
  forester: {
    mood: 'squeak', skin: '#e4b091', jaw: 'square', nose: 'pointed', gaze: -2, brow: '#59364a', mouth: 'sniff',
    hair: locks('M11 49Q0 21 15 16Q17 5 39 5Q64 3 62 19L58 22Q43 18 31 16L24 28L22 42Z',
      '#774652', 'M12 28Q11 20 19 20L19 16L32 10L22 26ZM33 12Q55 6 59 18L53 16Z', 'M13 26L17 21M32 11Q45 7 53 12'),
    detail: () => specs(ink, 'none', '#fdf6cf') + line('M31 53L35 50M40 65L51 65', '#a2645d', 2),
  },
  van_bell: {
    mood: 'squeak', skin: '#a97560', jaw: 'heart', nose: 'button', mouth: 'sniff', gaze: -1, lashes: true, brow: ink,
    back: shape('M17 14Q5 11 6 36Q-2 47 7 53Q-1 63 13 68Q22 75 29 63Q41 68 51 59L41 17Z', '#2e223b'),
    hair: locks('M8 36Q-1 27 9 19Q9 9 22 9Q30 -1 42 6Q59 2 62 18Q60 28 50 20L29 22L21 39Z',
      '#352640', 'M6 32L9 22Q14 15 22 17L18 23L13 25Z', 'M11 27Q12 19 19 21M22 13Q30 6 39 11M13 57Q6 62 13 64'),
    detail: awake => shape('M14 12L39 10L42 22L26 25Z', '#ea6572', 2.5)
      + shape('M41 11L63 7L58 20L46 22Z', '#5ddedc', 2.5) + line('M30 14L26 19M50 13L48 16', cream, 2)
      + earrings(cream) + dot(30, 52, 1.6, 1.6, ink)
      + (awake ? line('M42 66Q48 69 53 65', '#e9627c', 2.6) : shape('M41 55L47 53L50 54L54 53L57 55Q48 65 41 55Z', '#e3546d', 1.8)),
  },
  collier: {
    mood: 'squeak', skin: '#cd9b81', jaw: 'long', nose: 'crooked', mouth: 'frown', brow: '#5e576b', bags: true, gaze: -2,
    hair: locks('M9 46Q4 19 11 14Q18 6 32 6Q57 3 59 15L49 18L27 14L22 25L25 41Z',
      '#72718a', 'M11 29L13 18L19 16L16 32ZM26 10L44 8L53 14L35 11Z', 'M14 32L18 18M31 10L49 13', .78),
    detail: () => line('M34 54L37 51M38 61L44 63M34 19L41 20', '#85545b', 2),
  },
  artie: {
    mood: 'yawn', skin: '#deaf8c', jaw: 'round', nose: 'hook', mouth: 'small', bags: true, brow: '#5d3d45',
    hair: locks('M10 44Q1 39 7 22L3 21Q10 10 19 13L10 4L28 9L33 3L42 8Q57 1 65 8L59 12L66 19Q59 17 55 25L44 18L38 26L33 17L24 29L20 43Z',
      '#7d4942', 'M12 24Q16 17 22 16L22 12L32 17L23 21L18 30L16 21ZM38 11L52 8L60 15L49 13Z', 'M16 18L22 16M39 11L47 10'),
    detail: awake => scruff + (awake ? '' : drool),
  },
  penny: {
    mood: 'grin', skin: '#ad775f', jaw: 'heart', nose: 'button', mouth: 'smile', lashes: true, gaze: -3, brow: '#512744',
    back: shape('M19 13Q3 16 6 38Q0 61 6 68Q22 76 41 62L40 24Z', '#4a3041'),
    hair: locks('M7 46Q0 10 27 6Q54 -2 65 21L54 24L43 17Q35 28 22 31L19 44Z',
      '#69404c', 'M8 32Q12 12 28 10L19 22L13 25ZM37 10Q54 7 60 17L52 16Z', 'M16 18L22 14M49 10L55 14'),
    detail: () => shape('M10 37L15 21Q22 1 49 5L43 12Q26 13 19 40Z', '#ffba62', 2.7)
      + dot(15, 43, 11.4, 11.4, '#615978', 2.7) + dot(15, 43, 7.3, 7.3, '#5bcecc', 2.2)
      + line('M13 47L17 39M14 40L16 45', cream, 2.4) + freckles,
  },
  moe: { custom: robot },
  bubbles: { custom: dolphin },
  flint: {
    custom: (awake, blink) => ape(awake, blink, {
      fur: '#895e55', skin: '#bb9161', brow: '#594050', muzzle: '#e5cc9f', eyesOffset: 2,
      tuft: 'L14 9L25 12L27 3L35 9L44 5L48 13', crest: '',
      prop: line('M10 27L48 13', ink, 6) + line('M10 27L48 13', cream, 2.8)
        + shape('M32 12L49 5L66 13L62 22L42 20Z', '#647899', 2.6)
        + path('M36 12L49 7L59 12L40 15Z', silver)
        + line('M50 14L48 19M56 14L54 19', ink, 1.8),
      expression: awake => awake ? dot(51, 58, 8, 6, ink) + dot(50, 60, 4, 2, pink)
        : shape('M38 52Q49 56 62 53Q53 70 38 52Z', ink, 2.4) + dot(53, 61, 4.7, 4.2, pink, 1.9),
    }),
  },
  reed: {
    custom: (awake, blink) => ape(awake, blink, {
      fur: '#bb9161', skin: '#ebaa89', brow: cream, eyesOffset: -1,
      tuft: 'Q28 8 47 13',
      crest: shape('M18 22L14 7L25 12L31 2L38 10L50 4L47 12L56 10L53 20Q35 16 18 22Z', '#a35645', 2.6)
        + line('M26 17L22 14M34 14L32 8M40 14L45 10', gold, 2.2),
      prop: line('M15 44L6 10', ink, 5.2) + line('M15 43L6 10', '#65c3ba', 2.8)
        + dot(6, 10, 4, 6.7, '#594050', 2.3),
      expression: awake => awake ? dot(55, 58, 6, 6.5, pink, 2.3) + dot(55, 58, 3.2, 3.7, ink)
        : line('M40 56Q48 59 57 56', ink, 2.8) + dot(60, 56, 4.3, 4.5, pink, 2.3) + dot(60, 56, 1.7, 2.1, ink),
    }),
  },
  echo: {
    custom: (awake, blink) => ape(awake, blink, {
      fur: '#647899', skin: '#d3b9d1', brow: '#495374', eyesOffset: -2,
      tuft: 'Q28 8 47 13', prop: '',
      crest: locks('M12 30Q8 14 20 9Q41 -3 56 13L60 17L48 17L52 22Q35 16 26 26Z',
        '#495374', 'M17 25Q18 7 47 12L28 15Z', 'M21 16Q29 9 39 11'),
      glasses: line('M15 34L29 37', ink, 4) + dot(38, 36, 10.4, 11, 'none', 5.5) + dot(55, 34, 8.8, 10, 'none', 5.5)
        + line('M30 40Q24 27 38 25Q47 25 48 36M48 34Q48 23 57 25Q66 26 63 36', silver, 2.8) + line('M31 34L35 30M52 31L55 28', cream, 2),
      expression: awake => awake ? shape('M41 59Q51 49 62 56L62 61L44 62Z', cream, 2.4)
        : line('M41 59Q51 54 62 57M48 64H54', ink, 2.6),
    }),
  },
};

function guardCap(captain) {
  return shape('M8 33Q-4 18 9 12Q41 0 56 6Q71 11 59 22L25 29Z', captain ? '#fff1cb' : '#4c5376')
    + path('M8 18L19 13L15 27L7 26Z', captain ? '#bcbcc5' : '#343754')
    + line('M29 10Q45 5 55 9', captain ? '#fff' : '#9296b9', 3.3)
    + shape('M8 29Q27 17 58 16L66 20L66 24Q27 23 9 36Z', '#323350', 2.6)
    + line('M27 24L51 20', captain ? gold : silver, 2.4)
    + (captain ? dot(42, 14, 7, 7, gold, 2.4) + line('M42 10V18M39 15L42 18L45 14', ink, 1.8) : shield(42, 14));
}

function robot(awake, blink) {
  return shape('M23 55L47 53L46 77H23Z', '#627383') + line('M26 73H44', silver, 2)
    + shape('M7 43Q2 7 34 7Q63 4 64 33L63 57Q60 71 37 69Q6 67 7 43Z', '#9dafb5')
    + path('M9 35Q13 59 53 65Q9 72 9 35Z', '#627383') + line('M32 12Q51 9 57 24', '#dceddf', 4)
    + shape('M19 35Q26 21 61 26Q69 30 64 47Q47 57 24 50Z', '#2b2944', 3)
    + (awake ? eyeLayer(blink, dot(36, 38, 7.8, 9.3, '#acf9ef') + dot(56, 36, 6.1, 7.3, '#acf9ef')
      + dot(35, 37, 2.7, 4, ink) + dot(55, 35, 2.4, 3.8, ink), line('M29 39H43M51 36H61', '#acf9ef', 3))
      : line('M29 39Q36 44 43 39M52 37Q57 41 60 36', '#acf9ef', 3))
    + dot(14, 39, 11, 12, '#dfaa55', 3.3) + dot(14, 39, 6, 6, '#856658', 2)
    + line('M10 34L14 31', '#ffeea7', 2.2) + line('M37 61Q47 54 56 59', ink, 3)
    + line('M7 22L14 13L25 13', ink, 2.2) + dot(25, 13, 3.3, 3.3, pink, 2);
}

function ape(awake, blink, { fur, skin, brow, muzzle = cream, tuft, crest, prop, expression, glasses, eyesOffset = 0 }) {
  const shade = tint(fur, .4, ink);
  const eyelids = line('M32 36Q38 44 43 36M48 35Q53 41 57 35', ink, 3.2);
  const eyes = dot(53, 34, 6.6, 8, cream, 2.4) + dot(53+eyesOffset, 34, 2.6, 3.8, ink)
    + dot(38, 35, 8.7, 9.7, cream, 2.5) + dot(38+eyesOffset, 35, 3.6, 4.6, ink) + dot(39+eyesOffset, 34, 1.3, 1.3, cream);
  return shape('M23 77V53L45 56L45 77Z', shade)
    + shape('M13 57Q2 35 14 19' + tuft + 'Q59 14 58 38Q64 61 46 69Q22 73 13 57Z', fur)
    + path('M7 39L25 40Q22 62 47 67L32 69L22 64L20 66L10 54Z', shade)
    + line('M16 28L22 20M25 19L28 16', tint(fur, .5), 2.6)
    + crest + prop + dot(13, 40, 10, 11, skin, 3) + dot(13, 40, 6, 6.4, shade)
    + line('M10 41L14 38L16 43', skin, 2.2)
    + shape('M28 52Q20 21 41 24Q59 17 60 41L58 52Q42 68 28 52Z', skin, 2.4)
    + (awake ? eyeLayer(blink, eyes, eyelids) : eyelids)
    + group(awake ? 'translate(0 -5)' : 'translate(0 1)', shape('M25 30Q29 19 46 23Q55 18 61 26L57 29L46 28L28 33Z', brow, 2.4))
    + shape('M33 53Q34 43 51 42Q66 39 67 52Q69 69 50 69Q31 70 33 53Z', muzzle, 2.6)
    + path('M36 58Q41 67 62 62Q48 73 36 61Z', tint(muzzle, .3, fur))
    + line('M45 47Q55 43 62 46', cream, 2.5)
    + dot(53, 48, 1.9, 2.3, ink) + dot(60, 48, 1.9, 2.3, ink)
    + expression(awake) + (glasses ?? '');
}

function dolphin(awake, blink) {
  // A bottlenose dolphin sleeps with just one half of her brain. Keep one eye open.
  const profile = awake
    ? 'Q88 27 88 33Q88 38 81 38L62 40L80 50Q85 59 74 58L54 51Q45 57 28 57'
    : 'Q88 27 88 35Q88 43 80 45L62 49Q50 57 28 57';
  const pupils = awake
    ? eyeLayer(blink, dot(59, 22, 6, 7.5, cream, 2.3) + dot(60, 22, 2.7, 3.4, ink)
      + dot(45, 24, 9.2, 10.2, cream, 2.5) + dot(48, 24, 3.9, 5, ink) + dot(49, 22, 1.5, 1.5, '#fff'),
      line('M36 24Q44 32 52 24M56 22Q60 27 64 22', ink, 3.3))
      + line('M31 13Q36 8 44 10', ink, 2.4)
    : dot(45, 25, 8.4, 7.7, cream, 2.5) + dot(47, 28, 3.7, 4.1, ink) + dot(48, 27, 1.2, 1.2, '#fff')
      + shape('M36 25Q36 14 46 17Q54 18 54 25Z', '#50567b', 2.4)
      + line('M55 25Q59 30 63 24M34 16Q40 12 46 14', ink, 2.5)
      + line('M15 5L24 4L17 14L26 13', ink, 5.3) + line('M15 5L24 4L17 14L26 13', cream, 2.6);
  // The head pivots over the chest. Let the slate, shadow and belly taper into it
  // and ink only the outer profile, leaving the back of the neck open.
  const outline = 'M6 13Q24 5 40 5Q58 6 63 19Q72 19 80 23' + profile + 'Q17 57 8 55';
  return path(outline + 'C-1 48 0 24 6 13Z', '#647899')
    + path('M2 32Q28 44 52 38L48 50L4 49Z', '#495374')
    + path('M3 46Q22 42 39 44' + (awake ? 'Q52 43 56 40L79 53Q82 59 54 49L45 53' : 'Q56 42 86 37Q83 43 62 47L45 53')
      + 'Q23 58 8 55Q4 52 3 46Z', silver)
    + line(outline, ink, 3.5)
    + path('M18 18Q44 -4 60 18Q40 12 29 24Z', '#899fbc')
    + line('M22 14Q28 10 42 11M69 24L79 27', '#c4f6e8', 3)
    + dot(30, 8, 4, 1.9, ink) + dot(33, 36, 6.2, 3, '#c894ab')
    + line('M43 41Q43 37 48 36', ink, 2.2)
    + (awake ? shape('M45 38Q48 42 85 37L67 43L77 50Q55 42 45 38Z', '#b25768', 2.2)
      + line('M68 40L69 42M74 39L75 41M79 39L80 40', cream, 2.1)
      : line('M45 38Q50 45 86 35', ink, 2.9))
    + pupils;
}

function draw(id, p, awake, blink = false) {
  const small = ['artie', 'penny', 'moe'].includes(id);
  const [w, h] = small ? [64, 66] : id === 'bubbles' ? [90, 60] : [70, 80];
  const body = p.custom ? p.custom(awake, blink) : (p.back ?? '') + face(p.skin, p.jaw) + (p.hair ?? '')
    + ear(p.skin, p.ear ?? 1) + (p.beard ?? '') + eyes(awake, blink, p) + nose(p.skin, p.nose ?? 'button')
    + mouth(awake, p.mouth, p.mood) + (p.detail?.(awake) ?? '');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><g stroke-linecap="round" stroke-linejoin="round">${small ? group('translate(3 0) scale(.825)', body) : body}</g></svg>\n`;
}

for (const [id, p] of Object.entries(portraits)) {
  for (const state of ['', '_awake', '_blink']) {
    const file = `../public/art/human/${id}_head${state}.svg`;
    writeFileSync(new URL(file, import.meta.url), draw(id, p, state !== '', state === '_blink'));
  }
}
