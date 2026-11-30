import { en } from '../../i18n/en';
import { building, type Building, type Checkpoint, type Hazard, type InteriorRoom, type Opening, type Sleeper } from './interior';
import { BED_POSE, EASED_BED_POSE, prop, shelfProp, sprite, type Area, type Furniture, type Room, type Sprite } from './layout';

const box = (x: number, y: number, w: number, h: number): Area => ({ x, y, w, h });
const art = (key: string, x: number, y: number): Sprite => sprite('room/' + key, x, y);
const fit = (key: string, x: number, y: number, w: number, h: number): Sprite => ({ key: 'room/' + key, ...box(x, y, w, h) });
const point = (x: number, y: number, cross?: string, speed?: number): Checkpoint => ({ x, y, cross, speed });
const hatch = (y: number, from: number, to: number): Opening => ({ axis: 'horizontal', at: y, from, to, trim: 'shaft' });
const door = (x: number, from: number, to: number): Opening => ({ axis: 'vertical', at: x, from, to, trim: 'door' });
const section = (name: string, backdrop: string, area: Area, supports: Furniture[] = [], decor: Sprite[] = []): InteriorRoom =>
  ({ ...area, name, backdrop: 'room/bg_' + backdrop + '55', supports, decor, furniture: [], mounts: [] });
const swing = (name: string, sprite: Sprite, amplitude: number, speed: number, mountY: number): Hazard =>
  ({ kind: 'swing', name, sprite, amplitude, speed, mountY, phase: 0.6 });
const gate = (name: string, area: Area, axis: 'x' | 'y', period: number, open: number, phase = 0.8): Hazard =>
  ({ kind: 'gate', name, area, axis, cycle: { period, open, phase } });
const patrol = (name: string, sprite: Sprite, dx: number, dy: number): Hazard =>
  ({ kind: 'patrol', name, sprite, dx, dy, speed: 1.1, phase: 0.6 });
const sleeper = (name: string, key: string, x: number, y: number, radius: number): Sleeper => ({
  name, radius,
  asleep: fit(key + '_asleep', x, y, 90, 122),
  awake: fit(key + '_awake', x, y - 8, 90, 130),
});
const floor = (key: string, x: number, y: number, w: number, depth = 24): Furniture =>
  prop(art(key, x, y), [box(x, y, w, depth)]);
const shelf = (x: number, y: number, w = 100): Furniture => shelfProp(x, y, w, 20);

const SUBJECTS = {
  doc: { ...en.crestValley.sleepers.doc, pose: { ...EASED_BED_POSE, neckX: 130, neckY: 548 } },
  // Buff naps full length on the booth cushion (sitting, his shins went through it; REGRESSIONS A13)
  buff: { ...en.crestValley.sleepers.buff, pose: { ...EASED_BED_POSE, neckX: 122, neckY: 558 } },
  marvin: { ...en.crestValley.sleepers.marvin, pose: { ...BED_POSE, neckX: 162, neckY: 558 } },
};

function route(
  home: Building, human: keyof typeof SUBJECTS, exitName: string, exit: Sprite, exitZone: Area,
  checkpoints: Checkpoint[], itemKey: string, itemName: string, itemX: number, itemBottom: number, roofExit = false,
): Room {
  const { pose, caption, mumbles } = SUBJECTS[human];
  const item = art(itemKey, 0, 0);
  item.x = itemX - item.w / 2;
  item.y = itemBottom - item.h;
  return {
    human, pose, item: { sprite: item, name: itemName }, exit, exitZone, roofExit, par: 90,
    backdrop: home.rooms[0]!.backdrop, furniture: home.rooms.flatMap(s => s.supports), route: [],
    interior: { building: home, checkpoints, caption, mumbles, exitName },
  };
}

export const CLOCK_FACE_55 = fit('clock_face_back', 221, 306, 194, 194);
export const TRUNK_55 = art('trunk_body_low55', 45, 546);
export const GYM_DOORS_55 = art('gym_doors55', 530, 498);

const clockBay = section('Clock ledge', 'tower', box(0, 0, 740, 700), [
  floor('tower_ledge55', 36, 580, 322),
  prop(fit('gear_big', 350, 394, 194, 192)),
], [fit('tower_cable55', 85, 175, 438, 56)]);

// The two approaches share their ledge, then branch into the riser or winch gallery.
const balcony = art('exit_roof_hatch', 520, -604);
const towerUpper = building([
  clockBay,
  section('Clock riser', 'tower', box(390, -620, 350, 620), [shelf(665, -377, 61)], [balcony]),
], [hatch(0, 488, 708), hatch(-620, 500, 700)], [
  gate('Lightning shutter', box(390, -79, 350, 23), 'x', 20, 4.6, 16),
  { kind: 'draft', name: 'Tower draft', area: box(468, -235, 237, 200), ax: 105, ay: 0 },
  swing('Lightning cable', art('lightning_cable55', 528, -320), 0.35, 1.2, -358),
  { kind: 'gear', name: 'Clock gear', sprite: fit('gear_small', 430, -510, 110, 110), speed: 0.9 },
]);

const service = fit('door_frame', 1370, 335, 120, 210);
const towerSide = building([
  clockBay,
  section('Winch gallery', 'tower', box(740, 0, 760, 700), [shelf(850, 510, 120)], [
    service, art('counterweight_guide55', 959, 386),
  ]),
], [door(740, 217, 545), door(1500, 335, 545)], [
  patrol('Counterweight', art('counterweight_block55', 969, 519), 0, 50),
  gate('Service gate', box(1130, 150, 32, 536), 'y', 16, 4.2, 7),
  swing('Service bell', art('service_bell55', 1010, 99), 0.4, 1.45, 40),
]);

const boothBay = section("Lyle's booth", 'cafe', box(0, 0, 740, 700), [
  // the cushion is solid as far as it is drawn (it stopped at x 210, and Buff's knee hit that unseen edge)
  prop(art('booth55', 42, 502), [box(60, 590, 278, 34)]),
  prop(art('counter_tall55', 355, 403)),
  prop(art('counter_plinth55', 361, 591)),
], [art('stool55', 573, 607)]);

const jukebox: Hazard = { kind: 'speaker', name: 'Jukebox', sprite: art('jukebox55', 575, 483), radius: 135, period: 2.4 };
const transom = fit('exit_skylight', 803, -800, 200, 80);
const cafeUpper = building([
  { ...boothBay, supports: [...boothBay.supports, shelf(349, 365, 105)] },
  { ...section('Awning gallery', 'cafe', box(355, -455, 385, 455)), wallOnly: true },
  section('Pie loft', 'cafe', box(355, -815, 680, 360),
    [prop(fit('pie_case55', 709, -562, 126, 93))], [transom]),
], [hatch(0, 465, 685), hatch(-455, 440, 695), hatch(-815, 799, 1009)], [
  jukebox,
  { kind: 'fan', name: 'Ceiling fan', x: 693, y: 155, length: 46, speed: 1.9, phase: 0.6, duct: false, mountY: 28 },
  // v0.2 difficulty: phase 16.6 (was 16): under the touch speed cap the casual median was 27.3 s, band 19–27 s.
  gate('Hinged sash', box(369, -210, 357, 25), 'x', 20, 4.4, 16.6),
]);

const kitchen = fit('door_frame', 1380, 260, 120, 210);
const cafeSide = building([
  boothBay,
  section('Back kitchen', 'cafe', box(740, 0, 770, 700), [
    shelf(1115, 490, 130), prop(fit('counter_tall55', 1022, 584, 115, 116), [box(1026, 584, 108, 116)]),
  ], [kitchen, art('gingham_table55', 1191, 566)]),
], [door(740, 230, 530), door(1510, 260, 470)], [
  jukebox,
  gate('Kitchen swing door', box(740, 230, 24, 300), 'y', 16, 4.3, 10),
  patrol('Bus cart', art('bus_cart55', 865, 472), 50, 0),
  { kind: 'fragile', name: 'Pie case', sprite: art('pie_case55', 1030, 520) },
  // v0.2 difficulty: 20 px taller (was y 328, h 334) so the capped casual drag still stirs Lyle (20-seed median was 0).
  { kind: 'creak', name: 'Loose kitchen tiles', area: box(1040, 308, 348, 354) },
], [sleeper('Lyle', 'lyle55', 1235, 452, 365)]);

const trunkBay = section('Trunk bay', 'dance_lot', box(0, 0, 740, 700), [
  prop(TRUNK_55, [box(64, 590, 267, 44), box(331, 563, 39, 77)]),
  prop(art('amp_stack55', 427, 457)),
  prop(art('amp_crate55', 427, 610)),
], [art('trunk_lid55', 33, 432), GYM_DOORS_55]);

const bandstand = fit('exit_roof_hatch', 492, -504, 198, 87);
const danceUpper = building([
  { ...trunkBay, supports: [...trunkBay.supports, shelf(389, 410, 110)] },
  section('Stage rigging', 'dance_lot', box(390, -520, 350, 520), [], [bandstand]),
], [hatch(0, 480, 700), hatch(-520, 480, 700)], [
  gate('Stage hatch', box(480, 0, 220, 24), 'x', 20, 4.5, 16),
  swing('Microphone stand', art('mic_stand55', 494, -240), 0.35, 1.32, -290),
  { kind: 'pop', name: 'Party balloons', artKey: 'room/party_balloons55', area: box(659, -408, 66, 104),
    cycle: { period: 5.2, open: 3.3, phase: 1.3 } },
]);

const canopy = fit('door_frame', 1390, 290, 120, 215);
const danceSide = building([
  trunkBay,
  section('Loading bay', 'dance_lot', box(740, 0, 780, 700), [shelf(1118, 520, 116)], [canopy, art('dock55', 1194, 580)]),
], [door(740, 255, 535), door(1520, 290, 505)], [
  gate('Loading door', box(740, 255, 24, 280), 'y', 16, 4.3, 9),
  patrol('Amp trolley', art('amp_trolley55', 987, 450), 65, 0),
  { kind: 'creak', name: 'Canopy floorboards', area: box(1050, 265, 375, 335) },
], [sleeper('Chaperone', 'chaperone55', 1250, 460, 350)]);

export const ROOMS_1955 = {
  inventor_balcony: route(towerUpper, 'doc', 'CLOCK BALCONY', balcony, box(519, -594, 161, 66), [
    point(194, 300), point(315, 283), point(600, 279), point(599, 150),
    point(599, -227, 'Lightning shutter', 190), point(601, -343), point(601, -566),
  ], 'flex_capacitor', 'spare flex capacitor', 687, -377, true),
  inventor_service: route(towerSide, 'doc', 'SERVICE DOOR', service, box(1392, 367, 92, 133), [
    point(184, 254), point(326, 234), point(597, 229), point(657, 317), point(863, 312), point(1030, 304),
    point(1270, 304, 'Service gate', 200), point(1440, 420),
  ], 'hazmat_suit', 'yellow hazmat suit', 910, 510),
  bully_transom: route(cafeUpper, 'buff', 'AWNING TRANSOM', transom, box(823, -778, 160, 67), [
    point(173, 255), point(311, 180), point(575, 185), point(575, -98),
    point(572, -349, 'Hinged sash', 200), point(572, -595),
    point(658, -717), point(850, -717), point(903, -747),
  ], 'retro_skateboard', 'retro skateboard', 405, 365, true),
  bully_kitchen: route(cafeSide, 'buff', 'KITCHEN DOOR', kitchen, box(1405, 278, 90, 135), [
    point(175, 270), point(320, 218), point(580, 223), point(650, 290),
    point(885, 296, 'Kitchen swing door', 190), point(1060, 280),
    point(1298, 271, undefined, 33), point(1450, 341),
  ], 'clock_flyer', 'clock-tower flyer', 1180, 490),
  band_hatch: route(danceUpper, 'marvin', 'BANDSTAND HATCH', bandstand, box(510, -485, 160, 65), [
    point(216, 316), point(365, 247), point(594, 235), point(600, -168, 'Stage hatch', 190),
    point(603, -330, 'Microphone stand', 160), point(590, -451),
  ], 'cherry_guitar', 'cherry electric guitar', 440, 410, true),
  band_canopy: route(danceSide, 'marvin', 'LOADING CANOPY', canopy, box(1413, 312, 98, 133), [
    // climb once through the loading door so the hanging legs clear the amp trolley's top
    point(214, 310), point(365, 234), point(596, 228), point(650, 304), point(885, 311, 'Loading door', 190),
    point(975, 240), point(1110, 250), point(1320, 284, undefined, 33), point(1460, 373),
  ], 'puffy_vest', 'red puffy vest', 1170, 520),
} satisfies Record<string, Room>;
