import type { Human } from './rooms/layout';

// The Specimen Archive's masses, in kg. Keep translated display strings out of the simulation.
export const MASS_KG: Record<Human, number> = {
  doyle: 108, larry: 76, mabel: 71, nora: 73, len: 81, dave: 70, barb: 79, gary: 87,
  nigel: 82, kev: 72, mayor: 98, bubbles: 190, pete: 93, sal: 63, hank: 95, osei: 65,
  pemberton: 75, sterling: 92, marco: 89, greg: 101, flint: 67, reed: 61, echo: 57,
  doc: 78, buff: 97, marvin: 74, rodney: 71, black_knight: 91, tom_enchanter: 74,
  forester: 79, van_bell: 58, collier: 83, artie: 73, penny: 65, moe: 104,
};

// The beam compensates for most of the load. A little inertia remains in twists and quick lifts.
// Support against gravity and the force cap stay the same even for the dolphin.
export function responseFor(human: Human): number {
  return Math.max(0.8, Math.min(1.15, Math.sqrt(80 / MASS_KG[human])));
}
