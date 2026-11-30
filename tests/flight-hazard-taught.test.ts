// A flight hazard is taught where the player first meets it (the flight lessons
// in src/flight/views/progression-hint.ts are keyed by level id, so a new level that brings a new hazard kind,
// or that moves ahead of the level that used to teach one, could ship with nothing that explains it). This is
// the flight-side twin of tests/abduct-mechanic-taught.test.ts.
//
// Rule: walking LEVELS in play order, every flight hazard kind (and every optional behaviour field of a kind,
// such as a camera's `burst`) is classified. A mechanic is taught on the first level that uses it, by that
// level's FLIGHT_LESSONS entry for the same hazard, or by registered EN+FR strings (a memo line or a flight
// prompt) that still say the thing (`cue`). A variant that plays like a kind taught earlier names that kind.
//
// PENDING lists the hazards that shipped before this rule with nothing that teaches them. It only shrinks: move
// an entry to TAUGHT once its memo line or lesson exists (an id may not sit in both).
import { describe, expect, it } from 'vitest';
import { FLIGHT_LESSONS } from '../src/flight/views/progression-hint';
import { en } from '../src/i18n/en';
import { fr } from '../src/i18n/fr';
import { setLang } from '../src/i18n';
import { LEVELS } from '../src/levels/levels';
import type { LevelDef } from '../src/levels/types';
import { levelRuns } from './every-level';

interface Teach {
  key: string;
  cue?: { en: string; fr: string };
}

/** Taught by strings on its first level (a FLIGHT_LESSONS entry for the same hazard counts on its own). */
const TAUGHT: Readonly<Record<string, { level: string; teach: readonly Teach[] }>> = {
  'hazard.car': {
    level: 'level1',
    teach: [{ key: 'levels.level1.body', cue: { en: 'headlights', fr: 'phares' } }, { key: 'lessons.farmVerge' }],
  },
  'hazard.dog': { level: 'level1', teach: [{ key: 'levels.level1.body', cue: { en: 'yard dog', fr: 'chien' } }] },
  'hazard.neon': { level: 'level2', teach: [{ key: 'levels.level2.body', cue: { en: 'neon', fr: 'néon' } }] },
  'hazard.wire': {
    level: 'level2',
    teach: [{ key: 'levels.level2.body', cue: { en: 'Power lines are solid', fr: 'lignes électriques sont solides' } }, { key: 'lessons.wireGap' }],
  },
  'hazard.heli': { level: 'level4', teach: [{ key: 'levels.level4.body', cue: { en: 'police chopper', fr: 'hélico' } }] },
  'hazard.cow': { level: 'level10', teach: [{ key: 'levels.level10.joke', cue: { en: 'moos, move', fr: 'meugle' } }] },
  // v0.2 follow-up: the seven hazards that waited in PENDING
  'hazard.camera': { level: 'level3', teach: [{ key: 'levels.level3.body', cue: { en: 'rooftop cameras', fr: 'caméras sur les toits' } }] },
  'hazard.flock': { level: 'level3', teach: [{ key: 'levels.level3.body', cue: { en: 'solid flocks', fr: 'nuées compactes' } }] },
  'hazard.crane': { level: 'level4', teach: [{ key: 'levels.level4.body', cue: { en: 'crane', fr: 'grue' } }] },
  'hazard.window': { level: 'level4', teach: [{ key: 'levels.level4.body', cue: { en: 'Office windows flicker', fr: 'bureaux clignotent' } }] },
  'hazard.steward': { level: 'level7', teach: [{ key: 'levels.level7.body', cue: { en: 'Stewards patrol', fr: 'stewards font des rondes' } }] },
  'hazard.camera.burst': { level: 'level11', teach: [{ key: 'levels.level11.body', cue: { en: 'glows amber, then sneezes', fr: 'éternue' } }] },
};

/** Plays like a kind taught earlier: the variant is taught by that kind. */
const VARIANT_OF: Readonly<Record<string, { of: string; why: string }>> = {
  'hazard.squire': { of: 'hazard.steward', why: 'a steward in armour: same patrol path and torch cone (src/flight/grail.ts)' },
  'hazard.camera.spin': { of: 'hazard.camera', why: 'a radar: the same cone turning one way instead of sweeping' },
  // the training maps' fields (walked since R8 F3: L1 and L2 fly the one engine): the same kinds, met where they are taught
  'hazard.car.turnRate': { of: 'hazard.car', why: 'a car that waits at the start of its route and turns at a capped rate: the same headlight cone on the same route' },
  'hazard.car.turnLead': { of: 'hazard.car', why: 'the heading of a turnRate car runs ahead of its route into each turn: the same cone, turning a little sooner' },
  'hazard.car.noseLen': { of: 'hazard.car', why: 'a shorter or longer car: its headlight cone starts at its own nose, as every car\'s does' },
  'hazard.neon.flicker': { of: 'hazard.neon', why: 'the same on/off flicker, its clock offset so two signs stutter out of step' },
};

/** Hazards that shipped untaught: the level that introduces them, and what is missing. Only shrinks. */
const PENDING: Readonly<Record<string, { level: string; note: string }>> = {};

/** Kinds and fields that change nothing the player must do, with why. */
const NOT_A_MECHANIC: Readonly<Record<string, string>> = {
  'hazard.gag': 'jokes only: Zib comments when you fly close (src/flight/hazards.ts GagHazard)',
  'hazard.porch.mount': 'wall lamp or garden post: art only',
  'hazard.camera.mount': 'roof, pole or radar mast: art only',
  'hazard.camera.skin': 'era fixture at the cone origin: art only',
  'hazard.watcher.skin': 'era art for the watcher',
  'hazard.steward.skin': 'era art for the steward',
  'hazard.traffic.cruise': 'L9 Saturday-night cruisers: their own SPOTTED card, same lane rules',
  'hazard.dog.dozing': 'art only: a floating "z" and a "woof?" as the ring peaks (src/flight/views/detectors.ts); the same bark ring',
  'hazard.dog.barkEvery': 'sound only: seconds between bark sounds while the ring holds the saucer (src/flight/deep-scene.ts)',
  'hazard.dog.barkOnEntry': 'sound only: the bark sounds the moment the ring catches the saucer (src/flight/deep-scene.ts)',
  'hazard.neon.letters': 'art only: a small shop sign lit letter by letter instead of the roadside board',
};

/**
 * Each case family counts the levels its test bodies walked; an afterAll checks them against LEVELS (R9, R10 Sol P2).
 * `optional` counts the walk for the optional fields, the others the first-use walk of the case named after them.
 */
const runs = levelRuns({ optional: LEVELS, verdict: LEVELS, found: LEVELS, used: LEVELS });

/** The optional fields some hazard defs of a kind carry and others don't, over every level in LEVELS (call it inside a test). */
function optionalFields(): Set<string> {
  const count = new Map<string, number>();
  const fields = new Map<string, Map<string, number>>();
  // every level in LEVELS: L1 and L2 fly the one engine and list their hazards as every level does since the merge
  for (const l of LEVELS) runs.check('optional', l.id, (done) => {
    for (const h of l.map.hazards) {
      count.set(h.type, (count.get(h.type) ?? 0) + 1);
      const m = fields.get(h.type) ?? new Map<string, number>();
      fields.set(h.type, m);
      for (const [k, v] of Object.entries(h)) if (v !== undefined) m.set(k, (m.get(k) ?? 0) + 1);
    }
    done();
  });
  const out = new Set<string>();
  for (const [type, m] of fields) for (const [k, n] of m) if (n < count.get(type)!) out.add(`${type}.${k}`);
  return out;
}

/** Every hazard kind a level's map uses, and the optional fields it carries. */
function featuresOf(level: LevelDef, optional: ReadonlySet<string>): Set<string> {
  const out = new Set<string>();
  for (const h of level.map.hazards) {
    out.add(`hazard.${h.type}`);
    for (const [k, v] of Object.entries(h)) if (v !== undefined && optional.has(`${h.type}.${k}`)) out.add(`hazard.${h.type}.${k}`);
  }
  return out;
}

/** The level that first uses each feature, in play order; `family` counts each level walked (call it inside a test). */
function firstUse(levels: readonly LevelDef[], family?: 'verdict' | 'found' | 'used'): Map<string, string> {
  const optional = optionalFields();
  const first = new Map<string, string>();
  for (const l of levels) {
    const walk = (): void => { for (const f of featuresOf(l, optional)) if (!first.has(f)) first.set(f, l.id); };
    if (family) runs.check(family, l.id, (done) => { walk(); done(); });
    else walk();
  }
  return first;
}

function lookup(table: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined), table);
}

/** Does the level's flight lesson teach this hazard kind? */
const lessonTeaches = (feature: string, level: string): boolean => `hazard.${FLIGHT_LESSONS[level]?.hazard}` === feature;

/** Why a feature first used on `level` is fine, or an error. */
function verdict(feature: string, level: string, first: ReadonlyMap<string, string>): string {
  if (feature in NOT_A_MECHANIC) return '';
  const v = VARIANT_OF[feature];
  if (v) {
    const base = first.get(v.of);
    if (!base) return `${feature} is a variant of ${v.of}, which no level uses`;
    const order = LEVELS.map(l => l.id as string);
    return order.indexOf(base) <= order.indexOf(level) ? '' : `${feature} (${level}) comes before ${v.of} is met (${base})`;
  }
  if (lessonTeaches(feature, level)) return '';
  const r = TAUGHT[feature] ?? PENDING[feature];
  if (!r) return `${feature} first appears in ${level} with nothing that teaches it: add a FLIGHT_LESSONS entry for ${level}, or register its EN+FR memo line in TAUGHT`;
  return r.level === level ? '' : `${feature} first appears in ${level}, but is taught in ${r.level}`;
}

describe('a flight hazard is taught where it is first met', () => {
  it('classifies every hazard kind and optional hazard field, and teaches each on its first level', () => {
    const first = firstUse(LEVELS, 'verdict');
    const bad = [...first].map(([f, l]) => verdict(f, l, first)).filter(Boolean);
    expect(bad).toEqual([]);
  });

  it('finds the hazards (the walk still works)', () => {
    const first = firstUse(LEVELS, 'found');
    expect(first.get('hazard.porch')).toBe('birch_bakery');
    expect(first.get('hazard.camera.burst'), 'optional fields are found').toBe('level11');
    expect(first.get('hazard.car'), 'tutorial maps are walked').toBe('level1');
  });

  it('keeps the lists apart and every entry in use', () => {
    const first = firstUse(LEVELS, 'used');
    const lists = [TAUGHT, PENDING, VARIANT_OF, NOT_A_MECHANIC] as const;
    for (const [i, a] of lists.entries()) {
      for (const id of Object.keys(a)) {
        for (const b of lists.slice(i + 1)) expect(id in b, `${id} sits in two lists`).toBe(false);
        expect(first.has(id), `${id} is not used by any level any more: drop it`).toBe(true);
      }
    }
    for (const [id, { level }] of Object.entries(PENDING)) {
      expect(lessonTeaches(id, level), `${id} is taught by the ${level} flight lesson now: drop it from PENDING`).toBe(false);
    }
  });

  for (const [id, { level, teach }] of Object.entries(TAUGHT)) {
    it(`${id} (${level}) is taught in EN and FR`, () => {
      expect(teach.length).toBeGreaterThan(0);
      for (const { key, cue } of teach) {
        for (const [lang, table] of [['en', en], ['fr', fr]] as const) {
          const s = lookup(table, key);
          expect(typeof s === 'string' && s.trim().length > 0, `${lang}.${key} must be a non-empty string`).toBe(true);
          if (cue) expect(s as string, `${lang}.${key} no longer mentions "${cue[lang]}"`).toContain(cue[lang]);
        }
      }
    });
  }

  it('every flight lesson has its tip in EN and FR', () => {
    for (const lang of ['en', 'fr'] as const) {
      setLang(lang);
      for (const [id, lesson] of Object.entries(FLIGHT_LESSONS)) expect(lesson.tip().trim().length, `${lang} ${id}`).toBeGreaterThan(0);
    }
    setLang('en');
  });

  for (const [id, { level, note }] of Object.entries(PENDING)) {
    it(`${id} (${level}) still waits for its teaching: ${note}`, () => {
      expect(note.length).toBeGreaterThan(20);
    });
  }

  it('fails a new level that brings an untaught hazard (mutation check)', () => {
    // A copy of the first level with a hazard kind it does not teach, played first.
    const deep = LEVELS[0]!;
    const fake = { ...deep, id: 'new_level', map: { ...deep.map, hazards: [...deep.map.hazards, { type: 'crane', x: 0, y: 0, len: 1, rate: 1, a0: 0, width: 1 }] } };
    const f = firstUse([fake as LevelDef, ...LEVELS]);
    expect(verdict('hazard.crane', f.get('hazard.crane')!, f)).toMatch(/first appears in new_level, but is taught in level4/);
    const novel = { ...fake, map: { ...fake.map, hazards: [{ type: 'laser_fence' }] } } as unknown as LevelDef;
    const g = firstUse([...LEVELS, novel]);
    expect(verdict('hazard.laser_fence', g.get('hazard.laser_fence')!, g)).toMatch(/nothing that teaches it/);
  });
});
