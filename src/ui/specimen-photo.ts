// Archive photos keep the awake face and clothes from the abduction, even while blinking. One detail
// from each file is pinned beside the sitter, independent of which souvenirs were taken.
import { humanPartKey } from '../abduct/human-parts';
import { ROOMS } from '../abduct/rooms';
import type { Human } from '../abduct/rooms/layout';
import { ART } from '../art-manifest';
import type { SpecimenSlotState } from './trophy-data';

const props: Readonly<Record<string, string>> = {
  doyle: 'portrait_cow', larry: 'washer', mabel: 'bakery_roll_bag',
  nora: 'house_sitting_checklist', len: 'power_tools',
  dave: 'demo_dentures', barb: 'coach_whistle', gary: 'tinfoil_hat',
  nigel: 'dino_skull', kev: 'vinyl_12inch', mayor: 'toupee',
  bubbles: 'beach_ball', pete: 'ship_bottle', sal: 'cash_tin',
  hank: 'prep_jug', osei: 'coffee_mug', pemberton: 'hospital_sock',
  sterling: 'ships_wheel', marco: 'pepper_mill', greg: 'mankini',
  flint: 'practice_bone', reed: 'stone_chime', echo: 'uplift_slab',
  doc: 'flex_capacitor', buff: 'jukebox55', marvin: 'cherry_guitar',
  rodney: 'coconut_halves', black_knight: 'black_knight_shield', tom_enchanter: 'enchanter_horns',
  forester: 'invasion_meteor_fragment', van_bell: 'invasion_reel', collier: 'invasion_clapper_souvenir',
  artie: 'spare_robe2199', penny: 'electronic_guide2199', moe: 'complaint_stamp2199',
} satisfies Record<Human, string>;

/** The 2199 cast use a 64×66 head instead of the usual 70×80. Keep that shape while blinking. */
export function specimenHeadWidth(key: string, height: number): number {
  const spec = ART[key] ?? { w: 70, h: 80 };
  return height * spec.w / spec.h;
}

export function specimenPhoto({ slot, entry }: SpecimenSlotState) {
  const { id } = slot;
  const room = entry?.room && slot.rooms.includes(entry.room) ? entry.room : slot.rooms[0];
  const head = slot.headKey;
  const height = id === 'bubbles' ? 52 : 84;
  return {
    id,
    head,
    awake: humanPartKey(id, 'head_awake'),
    blink: head + '_blink',
    torso: humanPartKey(id, 'torso'),
    width: specimenHeadWidth(head, height),
    height,
    prop: `room/${props[id]}`,
    // Outdoor specimens have the archive's night-sky background.
    backdrop: room ? ROOMS[room].backdrop : null,
  };
}

export type SpecimenPhoto = ReturnType<typeof specimenPhoto>;
