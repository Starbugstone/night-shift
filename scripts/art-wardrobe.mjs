// Rebuild the costume and articulated limbs after running any of the original era art scripts.
// No game-side painters. All shapes face screen right. 5 px down from top centre is the joint.
// Bright details sit toward the right seam so that the near arm can swing across the chest.
import { writeFileSync } from 'node:fs';

const ink = '#1b1433', cream = '#fff2ca', gold = '#ffbf54', sea = '#65d4ce', berry = '#e45765', navy = '#323251';
const path = (d, fill, width = 0, stroke = ink) =>
  `<path d="${d}" fill="${fill}"${width ? ` stroke="${stroke}" stroke-width="${width}"` : ''}/>`;
const line = (d, stroke = ink, width = 2) => path(d, 'none', width, stroke);
const dot = (x, y, r, fill, width = 0) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"${width ? ` stroke="${ink}" stroke-width="${width}"` : ''}/>`;
const box = (x, y, w, h, fill, width = 2, rx = 2) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"${width ? ` stroke="${ink}" stroke-width="${width}"` : ''}/>`;
const shift = (x, y, shape, angle = 0) => `<g transform="translate(${x} ${y}) rotate(${angle})">${shape}</g>`;
const layer = (opacity, body) => `<g opacity="${opacity}">${body}</g>`;
const shade = shape => layer(.32, path(shape, '#25143d'));
const shine = shape => layer(.33, path(shape, '#fff5db'));
const repeat = (n, fn) => Array.from({length: n}, (_, i) => fn(i)).join('');
const outlines = (d, color, surface, width = 3) =>
  path(d, color) + `<defs><clipPath id="cut"><path d="${d}"/></clipPath></defs><g clip-path="url(#cut)">${surface}</g>` + line(d, ink, width);

const sizes = { torso: [80,120], upper_arm: [26,60], lower_arm: [24,60], upper_leg: [32,70], lower_leg: [30,72] };
function save(name, part, body, [w, h] = sizes[part]) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><g stroke-linecap="round" stroke-linejoin="round">${body}</g></svg>\n`;
  writeFileSync(new URL(`../public/art/human/${name}_${part}.svg`, import.meta.url), svg);
}

// Width of shoulder, waist, hip. Top, trousers, trim, complexion. Sleeve and shoe finish.
// The profiles deliberately differ even among people in the same uniform.
const cast = {
  doyle:         [29,37,35, 'e44e53','cd404e','ffe0aa','ffc9a1','rib','bare'],
  larry:         [33,23,30, '477bc0','c18d65','82e0d7','ebaa89','polo','sport'],
  mabel:         [34,30,37, '48a4a0','554366','df87a9','da9c80','puff','clog'],
  nora:          [31,27,34, '8499b8','535d7a','fc995e','b67e62','stripe','boot'],
  len:           [35,33,34, '428486','4774ab','efb555','d8a383','plaid','boot'],
  dave:          [32,26,32, '3b9c9b','337f88','ffeac0','ffc9a1','stripe','slipper'],
  barb:          [37,31,36, 'c34564','963a58','ffb773','b98369','track','sport'],
  gary:          [32,29,37, '5c456a','574566','ffbb43','ebaa89','stripe','boot'],
  nigel:         [35,25,30, '384d77','333a5d','ffa749','c39776','uniform','dress'],
  kev:           [37,33,36, '9960b5','455882','59e1d6','ab735a','rib','sport'],
  mayor:         [35,36,37, '374872','374872','ffcb64','ffc9a1','suit','dress'],
  pete:          [37,34,35, 'e9bc84','394b72','f9a93e','ffc9a1','knit','wellie'],
  sal:           [32,27,35, 'bd546a','79495a','ffc477','ebaa89','turned','dress'],
  hank:          [34,35,36, '674153','8196b9','c89772','ffc9a1','knit','slipper'],
  osei:          [32,27,32, '278b88','226373','8be3db','986451','polo','clog'],
  pemberton:     [33,32,36, 'b1a1d3','aca0c6','f5d4ec','ebaa89','puff','sock'],
  sterling:      [37,31,34, 'fff3d4','31426a','ffb443','ffc9a1','uniform','dress'],
  marco:         [33,36,36, 'fff1cd','495571','d14847','e2a77e','turned','clog'],
  greg:          [34,37,33, 'ef686a','437dad','ffca56','f4ab90','polo','sandal'],
  doc:           [31,25,36, 'e0d4b8','794e3b','48b7bb','ffc9a1','turned','boot'],
  buff:          [38,26,34, '563f66','445b86','a889b0','f5bd97','rib','dress'],
  marvin:        [34,22,32, '753a66','492d50','ffcf73','9a6548','suit','dress'],
  rodney:        [32,32,37, '809749','675165','ecbf65','efbd94','mail','boot'],
  black_knight:  [38,29,36, '474253','5c586b','bc474b','efbd94','plate','plate'],
  tom_enchanter: [33,25,38, '7b4b81','594053','eaa44f','efbd94','robe','boot'],
  forester:      [32,27,35, 'e6d9cd','614b60','659fc7','e4b091','suit','dress'],
  van_bell:      [35,23,37, '7064a7','514573','fc947d','a97560','turned','dress'],
  collier:       [31,29,37, '48445e','39384e','e6cd93','cd9b81','suit','dress'],
  artie:         [32,31,36, '8e4d7b','b4bfd9','e9a29e','deaf8c','robe','slipper'],
  penny:         [34,26,34, 'ac7940','89633e','f4cf67','ad775f','puff','boot'],
  moe:           [36,33,34, '8195b4','7589a4','ecaf4e','c2ced6','mech','mech'],
  echo:          [35,33,34, '586e98','586e98','abbdde','d3b9d1','fur','ape'],
  flint:         [38,31,34, '875041','875041','c88e54','bb9161','fur','ape'],
  reed:          [32,29,34, 'bc8453','bc8453','ffdfa4','ebaa89','fur','ape'],
};

const placket = (x, y, n, fill = gold, dy = 15) =>
  repeat(n, i => dot(x, y + i * dy, 3, fill, 1.6) + dot(x + .8, y + i * dy - 1, 1, cream));
const collar = (fill = cream) => path('M17 8L34 2L50 17L56 2L68 12L62 30L50 21L39 33Z', fill, 2.4);
const tie = fill => path('M46 21L55 21L60 66L52 76L44 65Z', fill, 2) + path('M43 17H57L54 27H48Z', fill, 2);
const bow = fill => path('M50 20L37 13Q34 19 36 28L50 23L63 28L62 13Z', fill, 2.5) + dot(50,21,4,fill,2);
const buckle = (fill = '#633c38', y = 88) => shift(0,y,
  path('M4 0Q35 8 77 -1V11Q44 20 4 12Z',fill,2) + box(47,2,16,13,gold,2) + box(51,5,8,7,fill,0));
const badge = (x,y,color) => shift(x,y,
  box(-12,-7,24,16,cream) + dot(-6,0,3.8,color) + line('M1 -2H8M1 2H5',navy,1.8),-8);
const blazer = (fill,lapels) => path('M20 5H66L52 85Z',fill,2)
  + path('M25 5L13 24L28 30L19 38L52 85L65 42L60 33L71 27L63 7L52 68Z',lapels,2.4)
  + line('M52 85L49 117',ink,2) + placket(54,91,2);
const ribbon = (d, color, width = 7) => line(d,ink,width+4) + line(d,color,width);
const zip = (d, color) => line(d,ink,4) + line(d,color,1.5);
const pocket = (x,y,fill) => shift(x,y,path('M-10 -9H10V5L0 10L-10 5Z',fill,2)+line('M-9 -4H9')+dot(0,-2,2,gold));
const star = (x,y,fill) => shift(x,y,path('M0 -10L3 -3L10 -3L5 2L6 10L0 6L-7 9L-6 2L-10 -3L-3 -4Z',fill,1.8));
const flowers = (x,y) => shift(x,y,repeat(5,i=>shift(0,0,dot(0,-4,4,cream),72*i)) + dot(0,0,3,berry));
const cuff = (fill,y = 32) => shift(0,y,path('M3 0Q10 4 21 0L21 7Q10 11 3 7Z',fill,2));
const check = color => layer(.53, line('M8 5L10 66M21 7L23 67M0 13H33M0 29H33M0 45H33M0 61H33',color,6));

// Costume fronts carry one big, recognisable prop, insignia or pattern. Keep the two
// moving fastenings in views/loose-detail.ts aligned at Doyle (19,84) and Mabel (19,61).
const outfit = {
  doyle: c =>
    path('M26 3Q40 15 60 8L64 17Q48 25 25 14Z',cream,2.5)
    + ribbon('M50 18Q71 48 69 84','#ad354e',5)
    + [[55,27],[61,40],[66,55],[68,70]].map(([x,y])=>dot(x,y,4,cream,2)+dot(x+1,y-1,1.3,gold)).join('')
    + path('M5 77Q20 81 29 86L27 102Q12 104 5 96Z','#a73049',2) + dot(19,84,3,cream)
    + line('M9 85L22 91M8 90L19 95','#ff9e7a',2)
    + line('M70 84Q66 90 55 93M62 88L55 89','#a32f48',2.5),
  larry: c => collar(c.trim)+line('M50 22L49 42')+dot(49,34,2,cream)+badge(56,51,sea)
    + line('M14 74L28 83M66 86L49 92',navy,2.5)+buckle('#493045',95)
    + line('M22 100L20 111',gold,3)+dot(20,110,5,gold,2),
  mabel: c => path('M16 7L26 5L39 36H58L61 8L68 10L65 58L78 111Q35 121 3 103L20 63L31 57Z','#b64b79',2.8)
    + ribbon('M12 60Q45 67 72 56',c.trim,8)+dot(19,61,6,c.trim,2)
    + pocket(54,81,c.trim)+path('M42 79Q42 69 49 74Q55 65 61 74Q68 73 66 79Z',cream,1.8)
    + dot(41,49,3,cream)+dot(52,44,2,cream)+dot(28,85,4,cream),
  nora: c => path('M13 8L30 5L44 37L60 5L72 8L70 108Q30 121 5 101Z','#c86046',2.5)
    + repeat(4,i=>shift(0,i*18,line('M10 24L43 40L74 21','#853444',2.4)))
    + zip('M44 37L47 112',cream)+dot(47,45,4,gold,2)
    + dot(23,75,7,gold,2)+ribbon('M23 82L26 97L31 96',gold,4),
  len: c => check(navy)+path('M7 67L25 61L26 36H65L67 72L76 76V118H4Z',c.pants,2)
    + ribbon('M21 6L31 43M61 6L59 42',c.pants,8)+dot(31,42,3,gold,1.5)+dot(59,42,3,gold,1.5)
    + ribbon('M58 44L51 68',cream,4)+dot(58,45,5,cream,2)+pocket(52,65,c.pants)
    + buckle('#804630',90)+box(12,86,19,23,'#b56338'),
  dave: c => repeat(6,i=>shift(i*12,0,line('M3 6Q14 39 5 112','#8ed8ca',3)))
    + collar(cream)+placket(50,32,4,cream)+shift(57,65,
      path('M0 -6C-13 -16 -12 1 -7 8Q-4 14 -2 5Q0 0 3 7Q8 17 10 0Q13 -15 0 -6Z',cream,2.2))
    + line('M10 100Q38 108 70 100',cream,4),
  barb: c => path('M7 8H74L80 26L44 50L1 26Z',c.trim,2)
    + path('M14 5L41 34L70 8L68 1Z','#742340',2)
    + zip('M45 47L45 113',cream)+line('M9 75L25 89M69 72L54 87',cream,4)
    + line('M27 8L55 61L65 17',ink,3)
    + dot(55,61,8,'#94aec4',2.8)+box(60,55,11,7,cream)+dot(56,61,3,navy),
  gary: c => collar(c.trim)+path('M6 17L26 6L45 64L61 9L73 15L78 96L52 100L42 88L30 101L5 96Z','#f69939',2.5)
    + ribbon('M10 102Q47 107 72 100','#c38e6c',4)+ribbon('M53 103L50 115','#c38e6c',4)
    + line('M8 75Q42 81 72 71',cream,9)+line('M22 9L47 55L59 9',ink,3)
    + shift(50,54,[-9,9].map(x=>box(x-8,-10,16,29,navy)+dot(x,18,8,'#75b6c8',3)+dot(x+1,16,3,cream)).join(''),-10),
  nigel: c => collar(cream)+tie(navy)+star(55,43,gold)+pocket(24,49,'#556992')
    + ribbon('M12 17L28 11M59 10L72 17',gold,5)+buckle(navy,89)
    + box(12,83,16,26,navy)+line('M20 85L17 68',ink,4)+line('M16 91H24',sea),
  kev: c => path('M13 3Q40 29 68 4L59 29H25Z',navy,3)
    + ribbon('M16 12Q12 52 63 36L64 14',navy,7)
    + [22,62].map(x=>box(x-9,24,18,27,navy,3,6)+line(`M${x} 30v13`,sea,4)).join('')
    + path('M50 52L35 76L47 73L42 87L63 61L52 65L58 52Z',sea,2)
    + path('M8 101L19 86L60 85L72 101Q44 109 8 101Z','#754687',2),
  mayor: c => blazer(cream,'#52638a')+tie(berry)
    + ribbon('M19 11Q16 57 53 73Q76 48 67 16',gold,5)
    + repeat(5,i=>dot(20+i*4,17+11*i,4,cream,1.6))
    + dot(52,74,14,gold,3)+star(52,74,'#a04934'),
  pete: c => repeat(4,i=>shift(i*16+11,18,repeat(3,j=>shift(0,j*26,line('M0 0C18 12 -5 16 0 26','#b77852',4)+line('M9 0C-6 13 14 14 9 26',cream,3)))))
    + path('M17 3Q40 7 62 3L69 21Q42 29 18 21Z','#aa693e',2.4)
    + repeat(6,i=>line('M'+(21+i*7)+' 7l2 11',cream,3))+path('M2 91Q45 101 77 91V107Q29 115 2 103Z','#ac744c',2)
    + dot(55,46,13,navy,2)+anchor(55,46,cream),
  sal: c => path('M21 7L42 61L60 5Z',cream,2.4)+bow(sea)+placket(42,65,3,cream)
    + line('M53 39L55 67M61 35L59 65',ink,6)+line('M53 39L55 67M61 35L59 65',gold,2.4)
    + pocket(55,61,c.top)+shift(22,70,line('M0 9V-7Q5 -15 10 -7V14Q6 21 3 12V-3',cream,3),-15)
    + ribbon('M10 98Q45 105 72 97','#8d3759',6),
  hank: c => path('M21 3H63L47 76Z',c.pants,2)+line('M38 5L43 50M51 4L50 40',cream,3)
    + ribbon('M18 5L48 73L63 6',c.trim,8)+placket(49,81,2,cream)
    + shift(25,65,box(-16,-11,32,26,cream)+line('M-12 -6h6l-4 4q8 2 -1 6M2 -6l-4 7h6m-2 -4v8M6 -6h6l-4 11',ink,1.8),-10)
    + pocket(24,86,c.top),
  osei: c => path('M17 2L47 37L65 3Z',c.trim,2)+path('M25 2L47 25L58 2Z',c.skin,2)
    + line('M24 7C-6 68 51 84 39 29M60 7Q76 40 56 69',navy,5)
    + dot(56,70,9,'#94bfce',2.7)+dot(56,70,4,cream,2)+badge(29,78,berry)+line('M12 96L32 100',sea,4),
  pemberton: c => repeat(4,i=>repeat(3,j=>shift(19+j*19+(i%2)*6,31+i*23,path('M0 -4L4 0L0 4L-4 0Z','#7f6aa9'))))
    + path('M13 6Q30 34 66 8L60 3H20Z',c.trim,2.5)+line('M21 23Q12 71 20 112','#665583',3)
    + ribbon('M18 34L22 59M18 35L9 49',cream,3.8)
    + path('M18 34C-2 38 5 16 18 31C39 12 41 39 18 34Z',cream,2)
    + line('M7 101Q39 113 72 102',c.trim,4),
  sterling: c => collar(navy)+tie(navy)+placket(28,38,4,gold)+placket(62,38,4,gold)
    + ribbon('M8 16L26 9M56 8L72 15',gold,9) + buckle(navy,96)
    + line('M17 18Q23 50 42 46',gold,3)+pocket(52,46,cream)+anchor(52,46,navy),
  marco: c => placket(39,37,4,navy)+placket(63,37,4,navy)
    + path('M24 4L45 13L62 3L66 18L54 21L60 40L42 23L26 26Z',berry,2.4)
    + ribbon('M3 78Q41 88 77 74',cream,7)
    + shift(20,66,path('M-7 32Q-9 24 -5 16Q0 3 -5 -11H5Q1 3 6 16L9 32Z','#a3603c',2.5)+dot(0,-18,9,'#aa513b',2.5)
      + box(-8,-11,16,6,gold)+box(-9,21,18,7,gold)+dot(2,-21,3,cream),11),
  greg: c => path('M3 77L75 72V119H3Z',cream,2.7)+line('M9 97Q33 105 72 94',gold,6)
    + path('M22 4H62L45 69Z',c.skin,2)+line('M25 6L46 58L58 8','#cced4b',6)
    + repeat(3,i=>flowers(17+i%2*4,25+i*21)+flowers(61-i%2*5,25+i*20))
    + path('M21 5L11 15L37 29L45 68L45 27L58 4L69 12L55 36L45 68Z','#b53853',2)
    + ribbon('M20 6Q41 14 46 64',cream,10)+line('M38 55L50 52M39 61L50 58',sea,2),
  doc: c => blazer('#a9aacf',cream)+tie(sea)+pocket(55,76,cream)
    + shift(52,64,line('M-5 5L-9 -11M0 5L2 -15M5 5L10 -10',ink,4)+line('M-5 4L-9 -11M0 4L2 -15M5 4L10 -10',berry,2))
    + shift(20,56,path('M-2 -11H9L2 -2H9L-8 13L-3 3H-10Z',gold,2)),
  buff: c => blazer(cream,'#41314b')+path('M34 4L39 26L47 70L50 95L56 97L62 6Z',cream,2)
    + line('M35 10Q48 18 61 10','#db8e59',3)
    + zip('M26 8L43 109M65 15L59 98',cream)+buckle(navy,97)
    + ribbon('M13 71L23 80',navy,5)+dot(22,24,3,gold,2)+dot(64,27,3,gold,2),
  marvin: c => blazer(cream,gold)+placket(49,34,2,navy)+bow(berry)
    + path('M55 46L57 34L63 40L68 38L65 49Z',cream,2)+line('M54 49L66 47',ink,3)
    + shift(22,58,dot(-3,6,5,gold)+line('M1 6V-10L10 -4',gold,3)),
  rodney: c => path('M3 1H78L68 23L48 35L16 22Z','#816350',2)
    + ribbon('M13 10L47 28L68 14',gold,5)
    + path('M30 37Q46 42 66 35Q69 61 51 74Q33 67 30 37Z','#f0c76b',3)
    + line('M41 47Q41 65 51 63Q60 60 58 45',navy,5)+buckle('#7a473e',81)
    + line('M9 105L29 98L45 113L61 99L74 109',gold,4),
  black_knight: c => path('M5 6L17 2L43 17L65 3L78 25L69 52L46 63L10 50Z','#655a71',3)
    + path('M43 17L61 11L48 55L44 45Z','#b9acb4')+ribbon('M16 9L46 23L68 11',c.trim,6)
    + repeat(3,i=>shift(0,51+i*13,path('M9 0L46 9L71 0V12L47 22L5 12Z','#575266',2.7)
      + dot(17,9,2,cream)+dot(63,9,2,cream)))
    + buckle('#4a3245',91)+path('M41 35L36 52L47 48L42 39L54 33L43 28Z',berry,1.8),
  tom_enchanter: c => path('M7 4L44 21L73 4L71 22L45 38L9 25Z','#4a304e',2)
    + ribbon('M13 15L44 31L69 16',gold,5)+dot(45,28,7,berry,2)
    + path('M55 68Q30 69 44 44Q46 53 53 50L55 34Q82 65 55 68Z',berry,2.3)
    + path('M54 68Q42 65 53 54L55 50Q68 64 54 68Z',gold)
    + buckle('#713f45',74)+star(23,94,gold)+star(51,105,cream),
  forester: c => blazer('#9ab7d7','#f7f1df')+tie(navy)
    + shift(55,53, path('M0 -10L5 -12L7 -4L14 7Q9 14 -6 11L-3 -2Z',cream,2)
      + path('M-2 2H10L12 8L-4 9Z',sea))+pocket(57,68,c.top)+line('M13 83L28 87','#8f7891',3),
  van_bell: c => blazer('#e6ab8d','#bba1d9')
    + path('M20 1Q42 14 64 5L69 20L57 24L68 53L54 62L42 25L18 21Z',c.trim,2.6)
    + dot(48,21,7,'#cd526a',2)+buckle('#423058',75)
    + line('M27 92L19 110M45 95L50 114M59 91L65 110','#4b416e',4),
  collier: c => path('M20 5H60L62 21H18Z',navy,2)+box(38,5,16,14,cream,2)
    + line('M22 16Q22 45 52 52Q64 37 61 18',gold,2)
    + ribbon('M52 51V73M45 59H59',gold,3.8)+placket(49,81,3,navy)
    + line('M16 82L12 105M29 91L26 114M56 91L61 112','#605f79',4),
  artie: c => path('M20 6H61L47 58Z',c.pants,2.5)+ribbon('M19 5L44 64L61 5',c.trim,10)
    + ribbon('M7 68Q29 75 71 68',c.trim,9)+ribbon('M40 75L30 110M40 75L48 94',c.trim,7)
    + dot(40,74,7,c.trim,2)+shift(57,52,dot(8,0,6,cream,2)+box(-9,-7,18,15,cream,2,5)+line('M-4 -5H6','#8f5643',3)),
  penny: c => path('M19 5Q42 35 65 3L62 26L48 39L26 27Z',gold,2)
    + zip('M46 35L49 112',cream)+ribbon('M22 6L61 84','#61384c',9)
    + star(55,33,cream)+shift(53,91,box(-18,-16,35,28,'#914f3e',2.6,6)+box(-18,-16,35,14,'#dc834e')
      + box(-4,-7,9,11,gold),-8),
  moe: c => repeat(3,i=>shift(0,77+i*10,path('M6 0L72 0L67 14L10 14Z',navy,2)+line('M15 5H59','#95a9c5',3)))
    + path('M4 23L21 6H60L75 25L68 75L12 75Z','#afc9df',3)
    + box(15,26,51,39,navy,2,7)+dot(31,43,11,berry,2)+line('M31 34V42',cream,3)
    + line('M48 38H59M48 48H54',sea,4)+dot(34,40,2,cream)+line('M23 15H55',cream,3),
  echo: c => fur(c)+shift(46,57,ribbon('M-16 -46L3 -5L18 -48','#684456',5)
    + path('M-13 2L9 -4L14 26L-8 28Z',cream,2.5)+box(-6,-4,9,7,'#897081')
    + line('M-5 9L7 6M-4 15L5 13',navy,2)+dot(6,21,4,berry,1.6),-4),
  flint: c => fur(c)+shift(42,53,path('M-12 -5C-21 -23 -33 -11 -24 -2C-35 6 -20 17 -13 5L14 5C21 19 34 5 25 -2C34 -13 18 -19 14 -5Z',cream,3),-31),
  reed: c => fur(c)+[30,-28].map(a=>shift(40,59,ribbon('M0 -24V25','#dfa05c',5)+dot(0,-25,7,cream,2.4),a)).join(''),
};

function anchor(x,y,color) {
  return shift(x,y,dot(0,-6,3,color,1.5)+line('M0 -4V8M-5 -2H5M-8 3Q0 14 8 3',color,2.8));
}
function fur(c) {
  return path('M45 11L49 21L54 14Q77 29 70 70L66 63Q64 104 43 99L46 94Q20 89 21 57L28 63L26 33L32 40Z',c.trim)
    + path('M4 75L15 86L21 80L20 94L30 89L28 105L44 105L27 114L10 106Z',c.trim)
    + line('M24 22L20 30L15 26M44 85L48 88L53 82',ink,2.3);
}

// Defining contours for garments worn loosely over the hips, tucked waistbands, and hard shells.
function profile({name,shoulder:s, waist:w, hip:h, sleeve}) {
  if (sleeve === 'fur') {
    return `M30 6Q43 1 54 7Q${38+s} 9 ${39+s} 32L${36+s} 28Q79 47 76 74Q77 96 67 109Q51 119 30 116Q13 114 8 99Q4 82 9 62L4 69L6 55Q1 45 5 28Q10 10 30 6Z`;
  }
  if (sleeve === 'mech') return 'M22 4H55L75 21L72 72L64 78L68 106L58 116H20L9 106L14 76L7 71L5 22Z';
  if (sleeve === 'plate') return 'M21 5H55L77 17L76 49L69 63L72 82L68 90L76 108L64 116H13L4 107L12 87L6 61L4 47L3 15Z';
  if (name === 'doyle') return 'M27 5Q44 0 57 10C70 20 68 39 74 52Q85 89 60 109C40 124 7 117 6 93C3 73 13 66 10 45Q6 16 27 5Z';
  // Gary sits upright on a camping chair. Let the bathrobe spread across its seat.
  if (name === 'gary') return 'M25 6Q43 1 57 8Q71 12 73 28L67 51Q68 78 76 109Q56 120 31 117L4 112L11 77Q16 59 8 38Q1 14 25 6Z';
  const rounded = w > 32;
  const full = ['mabel','van_bell','collier','tom_enchanter','artie','rodney','pemberton','doc','forester'].includes(name);
  const start = `M23 7Q40 0 55 6Q${40+s} 11 ${40+s} 29`;
  const chest = rounded ? `Q${39+w} 41 ${40+w} 61` : `C${40+s} 40 ${36+w} 49 ${40+w} 65`;
  const hem = full ? `L${40+h} 106Q45 125 ${40-h} 108L${40-w} 68`
    : `Q${41+h} 72 ${37+h} 83Q${40+h} 90 ${39+h} 98C${37+h} 124 ${42-h} 124 ${40-h} 99Q${39-h} 88 ${43-h} 82L${40-w} 64`;
  return start + chest + hem + `Q${40-s} 39 ${40-s} 27Q${40-s} 14 23 7Z`;
}

function torso(c) {
  const {name, waist:w, shoulder:s, hip:h} = c;
  const d = profile(c);
  const tucked = ['larry','barb','gary','nigel','pete','sal','sterling','buff'].includes(name);
  const waistline = tucked ? path('M7 95Q37 105 74 94V117H7Z',c.pants,2.4) : '';
  const folded = shade(`M23 7Q${40-s} 13 ${40-s} 26L${40-w} 67L${40-h} 104Q32 125 ${38+h} 106Q40 114 23 98L36 94Q18 93 17 81Q22 75 29 74Q${54-w} 72 20 58Q18 42 21 32Q12 23 23 7Z`);
  const light = shine(`M37 5Q${38+s} 2 ${39+s} 33Q${35+s} 17 37 5Z M${38+w} 54Q${40+h} 68 ${34+h} 84Q${35+h} 69 ${31+w} 65Z`);
  const highNeck = ['artie','moe','penny'].includes(name)
    ? path('M24 7Q27 2 32 2H50Q55 2 58 7L52 11H31Z',name==='moe'?navy:c.trim,2.7) : '';
  return outlines(d,c.top,waistline+outfit[name](c)+folded+light,3.7)+highNeck;
}


// The end of one segment always overlaps the next. Wrinkles wrap around the elbow and
// knee rather than crossing the pivots, so the two pieces read as one bent limb.
const wool = () => repeat(2,i=>shift(0,i*17,line('M10 6C20 12 3 19 12 23','#a66e46',2.5)+line('M16 6C7 12 24 19 15 23',cream,2)));
const track = color => line('M6 4Q10 19 7 62M11 5Q15 20 12 63',color,2.4);
const tufts = (x,y) => shift(x,y,layer(.48,path('M-6 -4L0 0L2 -6L6 2L5 6L1 3L-2 7Z',navy)));
const rolled = (y,fill) => shift(0,y,path('M2 0Q11 4 22 0V10Q11 15 2 10Z',fill,2.2)+line('M5 6L14 7','#664461',1.7));
const metal = (d,fill) => path(d,fill,2.6)+line('M15 12L17 24',cream,2);
function mechanicalArm(upper) {
  if (upper) return box(5,6,16,50,'#899ab8',3,6)+line('M16 18V42',cream,3)+dot(13,13,11,gold,3)
    + dot(13,13,6,'#99574e',1.8)+dot(15,10,2,cream)+dot(13,48,9,navy,3)+dot(13,48,4,sea);
  return path('M7 29L2 52L6 57L11 46L15 56L21 53L19 30Z','#94a7ba',3)
    + box(3,3,18,36,'#6d799a',3,6)+box(6,7,12,22,navy)+line('M12 12V24',sea,4)
    + box(2,30,20,8,gold,2.5)+line('M4 35H13',cream,1.8);
}

function upperArm(c) {
  const {name, sleeve:s, top, trim} = c;
  if (s === 'mech') return mechanicalArm(true);
  const short = ['polo','puff'].includes(s);
  const smooth = 'M3 12C3 0 21 -3 23 12L21 28L22 34L20 42Q24 58 13 58Q2 58 4 47L3 41L6 37Q1 33 3 12Z';
  const d = (s === 'fur') ? 'M3 15Q4 2 13 2Q24 4 23 22L20 19L24 36L20 33Q24 55 15 57Q2 60 4 38L2 41L5 22L3 25Z'
    : (s === 'puff') ? 'M3 12Q7 -4 21 6Q26 15 21 28L18 33L21 48Q21 60 11 57Q4 55 5 42L7 35Q0 24 3 12Z'
    : (s === 'plate' || s === 'mail') ? 'M2 14L9 3H18L24 14L20 44L23 49Q20 58 12 58L4 53L5 36L2 23Z'
    : (s === 'track' || name === 'buff') ? 'M3 11Q12 -6 22 9Q26 18 21 25Q25 37 21 44Q23 58 12 58Q1 58 5 42L2 34L4 27Q1 21 3 11Z'
    : smooth;
  let detail = '';
  if (short) detail = path('M2 26H24V58H2Z',c.skin)+cuff(trim,24);
  if (s==='knit') detail = name==='pete' ? wool() : line('M6 9L8 38',trim,3);
  if (s==='stripe') detail = name==='dave' ? track(sea) : line('M3 19L24 16M2 29L23 26',trim,4);
  if (s==='track') detail = track(cream);
  if (s==='plaid') detail = check(navy);
  if (s==='mail') detail = path('M0 22H24V59H2Z','#67647b')+cuff(gold,18)
    + repeat(3,i=>shift(0,29+i*7,line('M5 0Q9 6 13 0Q17 6 21 0','#b6aac0',2)));
  if (s==='uniform') detail = cuff(gold,10)+(name==='nigel' ? star(13,29,gold) : line('M5 22L21 22M6 27L20 27',navy,2.5));
  if (s==='plate') detail = path('M1 22L24 17L22 35L5 41Z','#71677b',2)+ribbon('M4 19L22 14',berry,4)+dot(12,30,3,cream,2);
  if (s==='robe') detail = line('M4 34L21 31M3 38L21 35',trim,2);
  if (s==='fur') detail = tufts(12,31)+tufts(13,48);
  if (name==='greg') detail += flowers(12,14);
  if (name==='pemberton') detail += path('M12 7L16 11L12 15L8 11Z','#705d9e');
  if (name==='kev') detail += path('M14 9L6 21L11 20L8 30L21 15L15 17L18 9Z',trim,1.6);
  if (name==='buff') detail += box(4,17,14,16,'#7c6582')+dot(11,21,2.2,cream);
  if (name==='doyle') detail += path('M2 33L12 35L11 46L2 49Z','#9a3946',1.8)+line('M5 35L6 43',cream,1.6);
  return outlines(d,top,detail + shade('M2 7L2 57L20 58L17 50Q8 53 9 44L14 42L8 38L8 31Q3 22 7 10Z')
    + shine('M10 6Q22 1 21 21Q18 8 10 6Z') + line('M5 44Q12 48 17 45','#462443',1.8));
}

function lowerArm(c) {
  const {name, sleeve:s, top, skin, trim} = c;
  if (s==='mech') return mechanicalArm(false);
  const short = s==='polo'||s==='puff';
  const d = s==='fur' ? 'M3 11Q4 1 12 2Q22 2 21 18L18 16L21 34L17 31Q24 41 22 50Q20 57 16 56Q13 60 9 57Q3 58 2 49L4 32L2 35L5 19L2 23Z'
    : 'M3 11Q3 2 12 2Q20 2 21 13L18 34L18 39Q25 48 20 51Q19 57 15 56Q12 59 9 57Q4 57 4 52Q1 49 6 39L4 23Z';
  let detail = '';
  if (!short) {
    detail = path('M2 1H22V37Q9 41 2 36Z',top,1.8);
    if (s==='knit') detail += name==='pete'? wool() : line('M6 8L8 28',trim,3);
    if (s==='track'||name==='dave') detail += line('M6 5L8 32M11 5L13 32',name==='dave'?sea:cream,2.4);
    if (s==='plaid') detail += layer(.53,line('M9 5V31M20 5V31M0 13H24M3 29H23',navy,6));
    if (s==='robe') detail += line('M6 17L20 14',trim,2.5);
    if (s==='fur') detail += tufts(12,15) + path('M2 29L9 38L12 32L16 38L20 29V42H4Z',skin);
    else if (s==='mail'||s==='plate') detail += metal('M2 11L19 8L20 33L5 37Z','#77748b')+cuff(navy,30);
    else if (s==='turned') detail += path('M2 25H21V40H4Z',skin) + rolled(16,name==='van_bell'?trim:cream);
    else if (s==='uniform') detail += line('M4 20L20 17M4 26L21 23M4 32L21 29',gold,3.8);
    else if (s==='suit') detail += cuff(cream,32)+dot(14,29,2.6,gold,1.5);
    else detail += cuff(s==='rib'?navy:trim,31);
  }
  if (name==='pemberton'||name==='greg') detail += cuff(name==='pemberton'?cream:gold,30)+dot(13,35,2.4,berry);
  if (name==='larry'||name==='osei'||name==='penny') detail += cuff(navy,31)+dot(11,36,5,cream,2)+line('M11 33V36H14',ink,1.5);
  if (name==='marvin') detail += path('M2 39L20 36L21 49L2 46Z',cream,2)+line('M7 38L15 47M13 38L20 44','#c78371',1.5);
  return outlines(d,s==='plate'?'#757182':skin,detail
    + shade('M3 5L3 53L13 58L19 53Q8 55 8 48L11 40L8 29L11 26Q6 26 7 7Z')
    + shine('M11 5Q21 3 18 22Q16 8 11 5ZM11 43Q19 39 20 47L16 45Z')
    + line('M20 50Q15 51 15 46M14 56L13 52M9 56L8 52',ink,1.8));
}

// Leg details follow the trousers, with the workwear's scuffs, jogging stripes and
// pyjama patterns continuing across the knee.
function trouserPrint({name,trim,top}, upper) {
  switch (name) {
    case 'marco': return check('#c5cee1');
    case 'dave': case 'artie': case 'hank':
      return line('M8 3L11 66M17 1L20 65M25 3L28 63',name==='dave'?sea:cream,2.4);
    case 'barb': return track(cream);
    case 'marvin': case 'sterling': case 'nigel': case 'mayor':
      return line('M9 5Q12 33 8 68',name==='nigel'?'#8799bc':trim,name==='sterling'?4:2.4);
    case 'greg': return repeat(3,i=>dot(10+i*3,11+i*12,3,cream)+dot(22-i*5,8+i*12,2,gold));
    case 'len': case 'gary': case 'penny': case 'kev':
      return upper ? pocket(15,31,top) : '';
    case 'pemberton': return repeat(3,i=>shift(17,9+i*13,path('M0 -4L4 0L0 4L-4 0Z','#7f6aa9')));
    case 'echo': case 'flint': case 'reed': return tufts(14,17)+tufts(11,35)+tufts(18,45);
    case 'black_knight': return repeat(3,i=>shift(0,12+i*13,path('M3 0L30 -5V5L5 12Z','#746f7d',2)))
      + dot(17,55,10,navy,2.8)+dot(17,55,4,berry);
    case 'doyle': return upper ? line('M7 18Q21 27 26 10','#8e3344',2) : path('M7 0H19L15 21L5 19Z','#a13247',2);
    default: return upper ? line('M7 16Q17 19 23 10',navy,2.2) : '';
  }
}

function upperLeg(c) {
  if (c.sleeve==='mech') return box(4,4,24,55,c.pants,3,10)+box(8,15,16,29,navy,2,4)
    +line('M16 21V36',sea,4)+dot(16,56,11,gold,3)+dot(16,56,6,navy,2)+dot(18,53,2,cream);
  const shorts = c.name==='greg'||c.name==='pemberton';
  const narrow = c.waist < 30;
  const d = c.sleeve==='fur' ? 'M2 19Q2 3 16 2Q32 3 29 22L26 19L29 37L24 35L27 57Q27 69 14 67Q4 65 6 47L3 51L6 31L3 33Z'
    : c.name==='gary' ? 'M16 2Q29 2 30 16L28 38L30 49Q31 67 18 68Q4 69 3 52L4 43L2 17Q1 3 16 2Z'
    : narrow ? 'M5 10Q11 -2 23 4Q31 10 27 30L23 45Q28 64 18 67Q6 70 6 57L8 49Q3 46 5 38Q2 20 5 10Z'
    : 'M3 13Q4 0 19 2Q30 4 30 22Q29 36 25 43L27 51L25 61Q17 75 6 63Q3 59 6 49L4 45L5 35Q1 23 3 13Z';
  let details = trouserPrint(c,true);
  if (shorts) details += path('M3 37Q15 43 29 38V68H4Z',c.skin,2.4)+line('M4 32Q15 38 29 33',c.trim,3);
  if (c.name==='buff'||c.name==='len') details += shift(18,49,box(-8,-7,15,14,'#678caf',1.8)+line('M-6 -4L-3 -5M3 4L6 3',cream,1.5),12);
  return outlines(d,c.pants,details
    +shade('M6 4Q5 27 16 41L9 42Q11 46 20 47L11 49Q9 63 24 61L20 67L6 68L3 34L2 12Z')
    +shine('M17 6Q31 3 24 33Q24 13 17 6ZM17 55Q17 51 24 51L23 58Z')
    +line('M6 54Q12 49 18 52',navy,1.9));
}

const shoeColor = {
  larry:'#365477', barb:'#a82150', kev:'#774886', len:'#784838', nora:'#753c39',
  gary:'#4d394b', nigel:'#292341', pete:'#faae3e', mayor:'#532f38', marvin:'#8e413b',
  mabel:'#5e3350', osei:'#b1dacf', marco:'#494664', dave:'#f9ce89', hank:'#8d573f',
  artie:'#a56180', sal:'#863b53', sterling:'#262846', buff:'#301c36', doc:'#89502b',
  van_bell:'#883653', collier:'#433344', forester:'#61414c', penny:'#70473f',
  rodney:'#7d4330', tom_enchanter:'#54314c', black_knight:'#5f5a70',
};
function boot(c) {
  const {name,shoe,trim} = c;
  const fill = shoeColor[name];
  const high = shoe==='boot'||shoe==='wellie'||shoe==='plate';
  const shaft = shoe==='wellie' ? 13 : shoe==='plate' ? 20 : 32;
  const rim = 'M3 '+shaft+'Q12 '+(shaft+4)+' 23 '+shaft;
  const leg = high ? rim+'L20 50' : 'M4 49Q10 55 18 46L22 53';
  const d = leg+'Q28 55 28 64Q28 70 18 70L5 69Q1 67 3 58Z';
  let detail = path(d,fill,3)+path('M3 62Q20 66 28 62L27 68Q22 71 3 68Z',shoe==='dress'?navy:cream,2.2);
  if (high) {
    detail += line(rim,ink,6)+line(rim,shoe==='wellie'?gold:trim,2.6);
    if (shoe==='boot') detail += line('M12 42L19 40M13 47L18 45M14 52L19 50',cream,2.2)+dot(8,41,2,trim);
    if (shoe==='wellie') detail += line('M18 22L17 43',cream,2.6);
    if (shoe==='plate') detail += line('M5 33L21 29M4 44L21 40M3 55L20 50',ink,2.5)+dot(13,28,5,navy,2);
  } else if (shoe==='sport') {
    detail += path('M4 51L12 56L21 53L25 59L17 62L4 57Z',trim,1.6)+line('M14 51L20 49M18 55L23 53',cream,1.8);
  } else if (shoe==='clog') {
    detail += line('M5 57L18 53',trim,3)+dot(15,59,1.6,navy)+dot(20,58,1.6,navy);
  } else if (shoe==='slipper') {
    detail += path('M4 47Q2 43 6 42Q9 39 13 43Q19 39 20 46Q25 51 18 53L14 51Q7 55 6 51Q1 51 4 47Z',cream,2.2);
    if (name==='dave') detail += path('M17 54Q23 50 26 55L23 61L20 58L17 61Z',cream,1.8);
  } else {
    detail += path('M4 64L4 69H12L14 64Z',ink)+line('M10 56L19 53',trim,2);
    if (name==='marvin'||name==='buff') detail += path('M13 53L19 49L25 56L17 62Z',cream,1.8);
  }
  return detail+line('M21 57L24 59',cream,1.8);
}

function bareFoot(c) {
  return path('M5 39L18 39L18 50L26 56Q30 60 26 63Q27 70 19 68Q16 70 12 68Q2 70 3 61Z',c.skin,3)
    + shade('M5 45L8 46L8 57Q10 64 24 63L23 66L6 67L4 61Z')
    + line('M26 63L21 61M20 68L18 64M13 68L12 65',ink,1.9)
    + shine('M11 53Q18 49 25 60Z');
}
function lowerLeg(c) {
  const {name,shoe,sleeve,skin,pants} = c;
  if (sleeve==='mech') return box(5,2,18,53,pants,3,8)+box(8,12,12,22,navy)
    + line('M12 17H16M12 23H16M12 29H16',sea,2)
    + path('M3 46H21L28 57V67L5 69L2 60Z',pants,3)+box(3,47,19,8,gold)+line('M7 62L25 61',navy,3);
  const bare = shoe==='ape'||shoe==='bare'||shoe==='sandal';
  const shorts = name==='greg'||name==='pemberton';
  const d = 'M4 10Q4 2 13 2Q24 1 24 11L21 26L19 47L22 52L17 60L6 58L6 42Q0 21 4 10Z';
  let detail = shorts ? '' : trouserPrint(c,false);
  if (bare || shoe==='sock') detail += path('M1 37H23V62H2Z',skin);
  if (shoe==='sock'||shoe==='sandal'||shoe==='sport') {
    detail += path('M3 28H23V62H4Z',cream,2.3)+line('M4 34H22M5 39H21',c.trim,2.3);
  } else if (shoe==='ape') {
    detail += path('M4 33L11 41L13 34L17 38L22 31V43H4Z',skin);
  } else if (shoe!=='wellie' && shoe!=='plate') {
    detail += cuff(shoe==='bare'?'#98213e':pants,shoe==='boot'?25:35);
  }
  const shin = outlines(d,shorts?skin:pants,detail+
    shade('M4 6Q2 15 4 41L7 56L13 57L9 44L13 34L9 35Q4 23 10 9Z')+
    shine('M12 6Q21 5 20 20Q16 8 12 6Z'));
  if (shoe==='sock') return shin+path('M5 46Q12 50 20 46L19 52L26 57Q32 68 19 69L5 68Q2 61 5 46Z',cream,2.8)
    + path('M21 55Q31 60 25 67L18 68Q12 59 21 55Z',c.trim,2.1);
  if (shoe==='sandal') return shin+bareFoot(c)+path('M2 63L27 65V69H3Z',navy,2.3)+ribbon('M5 58L18 50M12 54L18 64',gold,4);
  return shin+(bare?bareFoot(c):boot(c));
}

for (const [name,[shoulder,waist,hip,top,pants,trim,skin,sleeve,shoe]] of Object.entries(cast)) {
  const c = {name,shoulder,waist,hip,top:'#'+top,pants:'#'+pants,trim:'#'+trim,skin:'#'+skin,sleeve,shoe};
  save(name,'torso',torso(c));
  save(name,'upper_arm',upperArm(c));
  save(name,'lower_arm',lowerArm(c));
  save(name,'upper_leg',upperLeg(c));
  save(name,'lower_leg',lowerLeg(c));
}

// Bubbles has a horizontal spine. In the 100 × 84 chest drawing the stock starts at
// (8,42) and the head at (92,42). The tail's right edge rotates down to become the belly.
const slate = '#647899', denim = '#495374', mist = '#a7b7ce', surf = '#899fbc', ice = '#c4f6e8';
const dorsal = path('M29 27Q33 14 24 6Q22 1 32 3Q51 4 63 22Z',denim,3.5)
  + path('M30 5Q47 6 56 20L44 20Q42 11 30 5Z',surf)
  + line('M36 7Q43 8 48 13',ice,2.4);
const chest = 'M3 35C15 22 42 17 61 17Q87 16 97 23Q99 49 95 68C66 81 37 75 20 64Q6 58 2 50Z';
save('bubbles','torso',dorsal + outlines(chest,slate,
  path('M3 39Q27 29 44 31Q59 33 84 21Q90 19 96 24Q74 38 51 35Q27 34 3 39Z',surf)
  + path('M3 44Q31 54 46 49Q70 42 98 50L97 76H4Z',denim)
  + path('M3 49C17 50 31 64 54 60Q76 55 96 56V76H18Z',mist)
  + path('M21 61Q57 81 89 60L98 65Q65 84 21 66Z',surf)
  + path('M30 28Q54 16 83 21Q65 21 57 27Q44 25 30 28Z',surf)
  + line('M45 24Q55 21 67 22',ice,3) + dot(38,26,1.8,ice)
  + dot(26,42,3,surf) + dot(36,45,2,mist) + dot(19,39,1.5,mist)
  + line('M57 64Q68 63 75 60','#d4e5e9',2.4),3.5),[100,84]);

save('bubbles','tail',outlines('M3 14Q6 2 20 2Q35 2 37 13C38 38 26 44 30 64Q28 74 20 74Q11 74 10 64C13 39 3 34 3 14Z',slate,
  path('M23 3C32 29 18 42 25 71L32 66L38 8Z',denim)
  + path('M32 6C37 31 21 47 28 70L38 38V9Z',mist)
  + path('M6 17Q11 2 20 5C12 15 13 32 15 47Z',surf)
  + line('M10 15Q10 25 13 33',ice,2.4)
  + line('M12 59Q16 65 23 62',denim,2.3),3.5),[40,76]);

save('bubbles','fluke',outlines('M38 2Q46 2 49 9C64 11 73 24 74 34Q74 39 68 36Q52 25 44 28L38 25L30 30Q17 29 7 37Q1 39 3 32C7 17 18 11 28 9Q30 2 38 2Z',slate,
  path('M2 32Q21 17 33 21L38 14L43 21Q59 19 75 33V39H2Z',denim)
  + path('M10 24Q20 11 34 10L32 16Q19 17 10 24ZM43 10Q57 13 66 23Q51 16 45 17Z',surf)
  + line('M14 21L22 16M50 14Q56 15 60 19',ice,2.6)
  + line('M38 8L38 18',denim,2.5),3.4),[76,40]);

save('bubbles','flipper',outlines('M4 13Q5 2 14 2Q22 2 23 12C26 27 19 43 7 48Q2 49 3 43Q9 30 4 13Z',denim,
  path('M5 8Q18 0 21 12Q23 29 7 42Q14 21 5 8Z',slate)
  + path('M5 44Q20 32 22 16Q23 37 5 49Z','#353956')
  + path('M8 9Q16 5 18 14Q17 26 12 30Q14 17 8 9Z',surf)
  + line('M13 9Q16 12 15 17',ice,2.6),3.2),[26,50]);
