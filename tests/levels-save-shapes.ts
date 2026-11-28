// v0.2 damaged save (2026-11-27): stored values that are not a save, generated from the save's own field tables the
// way tests/levels-save-fallback.test.ts builds them, plus this build's own save with one field damaged.
import { resetSave } from '../src/core/reset';
import { PREPROD_SAVE_KEY, preprodStorage } from '../src/core/storage';
import { en } from '../src/i18n/en';
import { LEVELS, ROOM_IDS } from '../src/levels/levels';
import { LEGACY_SAVE_KEY, LEVEL_IDS, SAVE_FIELD_TYPES, SAVE_KEY, V2_SAVE_KEY, defaultSave, isStoredSave, type KeyValueStore, type LevelProgress, type SaveStatus } from '../src/levels/save';

export function memStore(init: Record<string, string> = {}): KeyValueStore & { data: Record<string, string> } {
  const data = { ...init };
  return { data, getItem: (k) => (k in data ? data[k]! : null), setItem: (k, v) => void (data[k] = v), removeItem: (k) => void delete data[k] };
}

const cleared = { stars: [true, false, true], delivered: true, bestTimeSec: 50, attempts: 1 };
export const V1 = JSON.stringify({ version: 1, glorbs: 321, levels: { level1: cleared, level2: cleared }, reports: 2 });
export const V2 = JSON.stringify({ version: 2, glorbs: 140, reports: 5, levels: { level1: cleared, level2: cleared, level3: cleared } });

const SAMPLES: unknown[] = [null, 'x', '', 0, 1.5, -1, true, false, [], [1], {}, { a: 1 }];

/** Unreadable, empty, mistyped and well-typed-but-empty values: none of them is a save. */
export function notSaveShapes(): string[] {
  const out = new Set<string>(['{not json', 'null', '[1,2]', '{}', '"save"', '42', '', ' ', '{"version":3']);
  // every recognised field with every wrong JSON type, alone and beside valid fields
  for (const [field, valid] of Object.entries(SAVE_FIELD_TYPES)) {
    for (const value of SAMPLES.filter(v => !valid(v))) {
      out.add(JSON.stringify({ version: 3, [field]: value }));
      out.add(JSON.stringify({ version: 2, glorbs: 9, reports: 1, [field]: value }));
    }
  }
  // well-typed records with no usable value, per field and per level-record field, for every level id
  const emptyLevelFields: Record<string, unknown[]> = {
    stars: [null, 'broken', [], [null], ['x'], {}],
    delivered: [null, 'yes', 1, []],
    attempts: [null, '3', -1, [], {}],
    bestTimeSec: [null, '50', 0, -5, []],
    mapCollectible: [null, 'not-a-pickup', 3, {}],
  };
  const emptyRecords: unknown[] = [null, 0, 'x', [], {}, ...Object.entries(emptyLevelFields).flatMap(([f, vs]) => vs.map(v => ({ [f]: v })))];
  const emptyValues: Record<string, unknown[]> = {
    version: [1, 2, 3, 0],
    levels: [{}, ...[...LEVEL_IDS, 'level99'].flatMap(id => emptyRecords.map(r => ({ [id]: r })))],
    upgrades: [[], [null], ['warp_drive'], [1, {}]],
    // v0.2 helpers & bay: no known helper on, nothing bought, no readable refund note
    helpers: [[], [null], ['warp_drive'], [1, {}]],
    cosmetics: [{}, { owned: [] }, { owned: [null, 3] }, { owned: 'moon_chrome' }, { equipped: { paint: 'moon_chrome' } }],
    economyNote: [{}, { glorbs: -1, helpers: [] }, { glorbs: 'x', helpers: [] }, { glorbs: 25 }, { glorbs: 25, helpers: [3] }],
    filmsSeen: [[], [null], [1, {}]],
    lang: ['', 'broken', 'EN'],
    trophies: [{}, { 'Not an item': { count: 1, room: 'bedroom' } }, { x: null }],
    specimens: [{}, { 'Not a specimen': { count: 1, first: 0, probed: false } }, { x: null }],
  };
  for (const [field, values] of Object.entries(emptyValues)) for (const value of values) out.add(JSON.stringify({ [field]: value }));
  const fields = Object.keys(emptyValues);
  for (const a of fields) for (const b of fields) if (a < b) out.add(JSON.stringify({ [a]: emptyValues[a]!.at(-1), [b]: emptyValues[b]!.at(-1) }));
  return [...out].filter(s => !isStoredSave(s));
}

/** This build's save with real progress and one top-level field of the wrong type: the loader repairs it. */
export function damagedProgressShapes(): string[] {
  const v3 = defaultSave();
  v3.glorbs = 500;
  v3.reports = 40;
  v3.levels.level10 = { stars: [true, true, false, false], delivered: true, bestTimeSec: 140, attempts: 3 };
  const out: string[] = [];
  for (const [field, valid] of Object.entries(SAVE_FIELD_TYPES)) {
    if (field === 'levels') continue;
    for (const value of SAMPLES.filter(v => !valid(v))) out.push(JSON.stringify({ ...v3, [field]: value }));
  }
  return out;
}

/** A level record some build wrote, with real progress. */
const SOUND_RECORD = { stars: [true, true, false, false], delivered: true, bestTimeSec: 140, attempts: 3 };

/**
 * v0.2 council round 4 (Sol P1): damage inside a recognised field, built by hand and never filtered through the
 * loader's own checks: for every level in LEVELS and LEVEL_IDS, a malformed record (not an object, or one recognised
 * field malformed) beside sound records for every other level; then malformed upgrade, trophy and specimen entries
 * beside sound ones. Each also comes with no other progress at all.
 */
export function nestedDamageShapes(): { name: string; value: string; progress: boolean }[] {
  const ids = [...new Set<string>([...LEVELS.map(l => l.id), ...LEVEL_IDS])];
  const badRecords: unknown[] = [null, 0, 7, 'x', [], [SOUND_RECORD], true];
  const badFields: Record<string, unknown[]> = {
    stars: [[true, null], [true, 'x', false, false], [true, 1], [{}], 'broken', {}, true],
    delivered: ['yes', 1, null, []],
    attempts: ['3', -1, null, [], {}],
    bestTimeSec: ['50', 0, -5, [], {}],
    bestTime: ['40', 0],
    mapCollectible: [3, {}, [], true],
  };
  const out: { name: string; value: string; progress: boolean }[] = [];
  const save = (levels: Record<string, unknown>, extra: Record<string, unknown> = {}) => JSON.stringify({ ...defaultSave(), glorbs: 420, reports: 9, levels, ...extra });
  for (const id of ids) {
    const others = Object.fromEntries(ids.filter(o => o !== id).map(o => [o, SOUND_RECORD]));
    const broken = [
      ...badRecords.map(r => [`levels.${id} = ${JSON.stringify(r)}`, r] as const),
      ...Object.entries(badFields).flatMap(([f, vs]) => vs.map(v => [`levels.${id}.${f} = ${JSON.stringify(v)}`, { ...SOUND_RECORD, [f]: v }] as const)),
    ];
    for (const [name, record] of broken) {
      out.push({ name: `${name} beside sound records`, value: save({ ...others, [id]: record }), progress: true });
      out.push({ name: `${name} alone`, value: JSON.stringify({ version: 3, glorbs: 0, levels: { [id]: record } }), progress: false });
    }
  }
  const item = Object.keys(en.items)[0]!;
  const specimen = Object.keys(en.trophies.specimens.entries)[0]!;
  const room = ROOM_IDS[0]!;
  const levels = Object.fromEntries(ids.map(o => [o, SOUND_RECORD]));
  const shelves: [string, Record<string, unknown>][] = [
    ['upgrades with a number', { upgrades: ['hush_drive', 7] }],
    ['upgrades with null', { upgrades: [null, 'beam_dampener'] }],
    // v0.2 helpers & bay: a broken helper, purchase or refund note beside sound values
    ['helpers with a number', { helpers: ['hush_drive', 7] }],
    ['helpers with null', { helpers: [null, 'low_detection'] }],
    ['cosmetics owned not a list', { cosmetics: { owned: 'moon_chrome', equipped: {} } }],
    ['cosmetics owned with a number', { cosmetics: { owned: ['moon_chrome', 3], equipped: {} } }],
    ['cosmetics owned with an empty id', { cosmetics: { owned: ['moon_chrome', ''], equipped: {} } }],
    ['cosmetics equipped not an object', { cosmetics: { owned: ['moon_chrome'], equipped: ['moon_chrome'] } }],
    ['cosmetics wearing a number', { cosmetics: { owned: ['moon_chrome'], equipped: { paint: 3 } } }],
    ['cosmetics wearing what it never bought', { cosmetics: { owned: ['moon_chrome'], equipped: { paint: 'deep_space' } } }],
    ['cosmetics wearing a paint as a trail', { cosmetics: { owned: ['moon_chrome'], equipped: { trail: 'moon_chrome' } } }],
    ['economy note with a broken refund', { economyNote: { glorbs: 'x', helpers: ['hush_drive'] } }],
    ['economy note with a broken list', { economyNote: { glorbs: 35, helpers: 'hush_drive' } }],
    // Season 1 films (2026-11-28): the seen list keeps unique strings, at most 32
    ['films seen with a number', { filmsSeen: ['opening', 7] }],
    ['films seen with a repeat', { filmsSeen: ['opening', 'opening'] }],
    ['films seen past 32', { filmsSeen: Array.from({ length: 33 }, (_, i) => `film${i}`) }],
    ...[null, 3, 'x', [], { count: 0, room, first: 0 }, { count: 1, room: 7, first: 0 }].map(e => [`trophy ${JSON.stringify(e)}`, { trophies: { [item]: e } }] as [string, Record<string, unknown>]),
    ...[null, 3, [], { count: 'x', first: 0, probed: true, probes: 1 }, { count: 1, first: 0, probes: -1 }].map(e => [`specimen ${JSON.stringify(e)}`, { specimens: { [specimen]: e } }] as [string, Record<string, unknown>]),
    // v0.2 council round 5 (Sol P3): a kept entry with a mistyped field (see shelfFieldDamageShapes)
    [`trophy with first "broken"`, { trophies: { [item]: { count: 1, room, first: 'broken' } } }],
    [`specimen with first "broken"`, { specimens: { [specimen]: { count: 1, room, first: 'broken', probed: false, probes: 0 } } }],
  ];
  for (const [name, extra] of shelves) {
    out.push({ name: `${name} beside sound records`, value: save(levels, extra), progress: true });
    out.push({ name: `${name} alone`, value: JSON.stringify({ version: 3, glorbs: 0, ...extra }), progress: false });
  }
  // v0.2 council round 5 (Neon 4): a negative count is a number, so it passed the type check, and the reader clamped it
  // to 0 while reporting 'ok' and leaving it on disk
  for (const [field, v] of [['glorbs', -5], ['glorbs', -0.5], ['reports', -1]] as const) {
    out.push({ name: `${field} = ${v} beside sound records`, value: save(levels, { [field]: v }), progress: true });
  }
  return out;
}

/**
 * v0.2 council round 5 (Sol P3): every known souvenir and specimen with a sound shelf entry, then each of its fields
 * given every wrong value in turn. The reader either keeps the exhibit (defaulting the field) or drops it; both are
 * damage. `kept` is the sound entry, to check what a kept exhibit still holds.
 */
export function shelfFieldDamageShapes(): { name: string; value: string; shelf: 'trophies' | 'specimens'; id: string; field: string; kept: Record<string, unknown> }[] {
  const room = ROOM_IDS[0]!;
  const wrong: Record<string, unknown[]> = {
    count: ['3', null, true, [], {}, -1, 0],
    room: [7, null, 'not-a-room', {}, []],
    first: ['broken', null, -1, [], {}, true],
    probed: ['yes', 1, null, []],
    probes: ['2', -1, null, true, {}],
  };
  const sound = {
    trophies: { count: 2, room, first: 3 },
    specimens: { count: 2, room, first: 3, probed: true, probes: 1 },
  } as const;
  const ids = { trophies: Object.keys(en.items), specimens: Object.keys(en.trophies.specimens.entries) };
  const out: { name: string; value: string; shelf: 'trophies' | 'specimens'; id: string; field: string; kept: Record<string, unknown> }[] = [];
  for (const shelf of ['trophies', 'specimens'] as const) {
    for (const id of ids[shelf]) {
      for (const field of Object.keys(sound[shelf])) {
        for (const v of wrong[field]!) {
          const entry = { ...sound[shelf], [field]: v };
          out.push({ name: `${shelf}.${id}.${field} = ${JSON.stringify(v)}`, value: JSON.stringify({ ...defaultSave(), glorbs: 30, [shelf]: { [id]: entry } }), shelf, id, field, kept: sound[shelf] });
        }
      }
    }
  }
  return out;
}

/**
 * v0.2 council round 5 (Sol P2): truly sparse damaged saves, with no `glorbs` and no other usable top-level field, so
 * the level record alone decides whether the file loads. For every level in LEVELS and LEVEL_IDS: a mixed star list
 * holding earned stars, and one broken field beside one valid one. `keep` is what the reader must keep of it.
 */
export function sparseLevelShapes(): { name: string; id: string; value: string; keep: Partial<LevelProgress> }[] {
  const ids = [...new Set<string>([...LEVELS.map(l => l.id), ...LEVEL_IDS])];
  const pickup = Object.keys(en.mapCollectibles.items)[0]!;
  const records: [unknown, Partial<LevelProgress>][] = [
    [{ stars: [true, true, null, false] }, { stars: [true, true, false, false], delivered: true }],
    [{ stars: [true, 'x', false, false] }, { stars: [true, false, false, false], delivered: true }],
    [{ stars: [null, true] }, { stars: [false, true, false, false], delivered: false }],
    [{ stars: [false, false, false, true, 'x'] }, { stars: [false, false, false, true] }],
    [{ stars: [true, false, false, false], delivered: 'yes' }, { stars: [true, false, false, false], delivered: true }],
    [{ stars: [true, true, null, true], bestTimeSec: 0 }, { stars: [true, true, false, true], bestTimeSec: null }],
    [{ attempts: 2, bestTimeSec: '50' }, { attempts: 2, bestTimeSec: null }],
    [{ delivered: true, attempts: -1 }, { delivered: true, attempts: 0 }],
    [{ bestTimeSec: 90, stars: 'broken' }, { bestTimeSec: 90, stars: [false, false, false, false] }],
    [{ mapCollectible: pickup, attempts: '3' }, { mapCollectible: pickup as LevelProgress['mapCollectible'], attempts: 0 }],
  ];
  const out: { name: string; id: string; value: string; keep: Partial<LevelProgress> }[] = [];
  for (const id of ids) {
    for (const [record, keep] of records) {
      out.push({ name: `{levels:{${id}:${JSON.stringify(record)}}}`, id, value: JSON.stringify({ levels: { [id]: record } }), keep });
      out.push({ name: `{version:3,levels:{${id}:${JSON.stringify(record)}}}`, id, value: JSON.stringify({ version: 3, levels: { [id]: record } }), keep });
    }
  }
  return out;
}

/** Every key a sparse damaged save can sit under, alone: this build's own key and each older key, production and preprod. */
export const SPARSE_PLACES: readonly { where: string; key: string; preprod: boolean }[] = [
  { where: 'current key', key: SAVE_KEY, preprod: false },
  { where: 'v2 key', key: V2_SAVE_KEY, preprod: false },
  { where: 'v1 key', key: LEGACY_SAVE_KEY, preprod: false },
  { where: 'preprod key', key: PREPROD_SAVE_KEY, preprod: true },
  { where: 'production key under preprod', key: SAVE_KEY, preprod: true },
  { where: 'preprod v2 key', key: 'night-shift-save-preprod', preprod: true },
  { where: 'v2 key under preprod', key: V2_SAVE_KEY, preprod: true },
];

/**
 * v0.2 council round 4 (Opus O2): a v0.1 save under the older v2 key with one top-level field of the wrong type and
 * real level progress (420 Glorbs, L3 starred). Not a save, but salvageable: it loads `recovered`.
 */
export function damagedOlderShapes(): string[] {
  const v01 = { version: 2, glorbs: 420, reports: 6, levels: { level1: SOUND_RECORD, level2: SOUND_RECORD, level3: { ...SOUND_RECORD, stars: [true, true, true] } }, upgrades: ['hush_drive'] };
  const out: string[] = [];
  for (const [field, valid] of Object.entries(SAVE_FIELD_TYPES)) {
    if (field === 'levels') continue;
    for (const value of SAMPLES.filter(v => !valid(v))) out.push(JSON.stringify({ ...v01, [field]: value }));
  }
  return out;
}

const PREPROD_V2_KEY = 'night-shift-save-preprod';
const PROD = JSON.stringify({ ...defaultSave(), glorbs: 77 });

/**
 * v0.2 council round 5 (Opus 2): a salvageable save (damagedOlderShapes: 420 Glorbs, L3 starred) under a newer key and
 * a sound older save (5 Glorbs, L1 only) under an older one, for every pair of keys the loader reads, production and
 * preprod. The newer one must load: from this build's own key it is repaired, from an older key recovered.
 */
export function salvageableOverSoundCases(): DamageCase[] {
  const older = JSON.stringify({ version: 1, glorbs: 5, levels: { level1: { stars: [true, false, false], delivered: true } } });
  const pairs: { where: string; newer: string; older: string; preprod: boolean; want: SaveStatus }[] = [
    { where: 'current over v2', newer: SAVE_KEY, older: V2_SAVE_KEY, preprod: false, want: 'repaired' },
    { where: 'current over v1', newer: SAVE_KEY, older: LEGACY_SAVE_KEY, preprod: false, want: 'repaired' },
    { where: 'v2 over v1', newer: V2_SAVE_KEY, older: LEGACY_SAVE_KEY, preprod: false, want: 'recovered' },
    { where: 'preprod over production', newer: PREPROD_SAVE_KEY, older: SAVE_KEY, preprod: true, want: 'repaired' },
    { where: 'preprod v2 over production', newer: PREPROD_V2_KEY, older: SAVE_KEY, preprod: true, want: 'recovered' },
    { where: 'production over v2, preprod', newer: SAVE_KEY, older: V2_SAVE_KEY, preprod: true, want: 'recovered' },
    { where: 'production over v1, preprod', newer: SAVE_KEY, older: LEGACY_SAVE_KEY, preprod: true, want: 'recovered' },
    { where: 'v2 over v1, preprod', newer: V2_SAVE_KEY, older: LEGACY_SAVE_KEY, preprod: true, want: 'recovered' },
  ];
  return damagedOlderShapes().flatMap(bad => pairs.map(p => ({
    name: `salvageable ${p.where}: ${bad}`, init: { [p.newer]: bad, [p.older]: older }, preprod: p.preprod, want: [p.want] as const,
  })));
}

export interface DamageCase {
  name: string;
  init: Record<string, string>;
  preprod: boolean;
  /** The statuses this case may load with (which one depends on whether the shape can be repaired). */
  want: readonly SaveStatus[];
}

/** Every damaged shape in every place a damaged value can sit, with the statuses each may load with. */
export function damageCases(): DamageCase[] {
  const out: DamageCase[] = [];
  for (const bad of notSaveShapes()) {
    const add = (where: string, init: Record<string, string>, preprod: boolean, want: readonly SaveStatus[]) =>
      out.push({ name: `${where}: ${JSON.stringify(bad)}`, init, preprod, want });
    add('current key alone', { [SAVE_KEY]: bad }, false, ['repaired', 'unreadable']);
    add('current key over v2 and v1', { [SAVE_KEY]: bad, [V2_SAVE_KEY]: V2, [LEGACY_SAVE_KEY]: V1 }, false, ['repaired', 'recovered']);
    add('v2 over v1', { [V2_SAVE_KEY]: bad, [LEGACY_SAVE_KEY]: V1 }, false, ['recovered']);
    add('v2 alone', { [V2_SAVE_KEY]: bad }, false, ['unreadable']);
    add('v1 alone', { [LEGACY_SAVE_KEY]: bad }, false, ['unreadable']);
    add('preprod key over production', { [PREPROD_SAVE_KEY]: bad, [SAVE_KEY]: PROD }, true, ['repaired', 'recovered']);
    add('preprod v2 key over production', { [PREPROD_V2_KEY]: bad, [SAVE_KEY]: PROD }, true, ['recovered']);
    add('production key under preprod, over v2', { [SAVE_KEY]: bad, [V2_SAVE_KEY]: V2 }, true, ['recovered']);
    add('production key under preprod, alone', { [SAVE_KEY]: bad }, true, ['unreadable']);
  }
  for (const n of nestedDamageShapes()) {
    out.push({ name: `nested damage: ${n.name}`, init: { [SAVE_KEY]: n.value }, preprod: false, want: ['repaired'] });
    out.push({ name: `nested damage over v2: ${n.name}`, init: { [SAVE_KEY]: n.value, [V2_SAVE_KEY]: V2 }, preprod: false, want: ['repaired'] });
    out.push({ name: `nested damage, preprod: ${n.name}`, init: { [PREPROD_SAVE_KEY]: n.value, [SAVE_KEY]: PROD }, preprod: true, want: ['repaired'] });
  }
  for (const n of sparseLevelShapes()) {
    for (const p of SPARSE_PLACES) out.push({ name: `sparse damage, ${p.where}: ${n.name}`, init: { [p.key]: n.value }, preprod: p.preprod, want: ['repaired'] });
  }
  for (const bad of damagedOlderShapes()) {
    out.push({ name: `damaged v2 alone: ${bad}`, init: { [V2_SAVE_KEY]: bad }, preprod: false, want: ['recovered'] });
    out.push({ name: `damaged v2 under a broken current key: ${bad}`, init: { [SAVE_KEY]: '{not json', [V2_SAVE_KEY]: bad }, preprod: false, want: ['recovered'] });
    out.push({ name: `damaged v1 alone: ${bad}`, init: { [LEGACY_SAVE_KEY]: bad }, preprod: false, want: ['recovered'] });
    out.push({ name: `damaged production save under preprod: ${bad}`, init: { [SAVE_KEY]: bad }, preprod: true, want: ['recovered'] });
    out.push({ name: `damaged v2 under preprod: ${bad}`, init: { [V2_SAVE_KEY]: bad }, preprod: true, want: ['recovered'] });
  }
  out.push(...salvageableOverSoundCases());
  for (const bad of damagedProgressShapes()) {
    out.push({ name: `damaged progress: ${bad}`, init: { [SAVE_KEY]: bad, [V2_SAVE_KEY]: V2 }, preprod: false, want: ['repaired'] });
    out.push({ name: `damaged progress, preprod: ${bad}`, init: { [PREPROD_SAVE_KEY]: bad, [SAVE_KEY]: PROD }, preprod: true, want: ['repaired'] });
  }
  return out;
}

/** Stores that load cleanly: nothing stored, sound saves, migrations and a reset record over older saves. */
export function okCases(): { name: string; init: Record<string, string>; preprod: boolean }[] {
  const full = JSON.stringify({ ...defaultSave(), glorbs: 12, lang: 'fr', muted: true });
  const reset = JSON.stringify(resetSave({ ...defaultSave(), muted: true, lang: 'fr' }));
  const cases: { name: string; init: Record<string, string>; preprod: boolean }[] = [
    { name: 'nothing stored', init: {}, preprod: false },
    { name: 'a full current save', init: { [SAVE_KEY]: full }, preprod: false },
    { name: 'a full current save over broken older keys', init: { [SAVE_KEY]: full, [V2_SAVE_KEY]: '{not json', [LEGACY_SAVE_KEY]: '{}' }, preprod: false },
    { name: 'the reset record over older saves', init: { [SAVE_KEY]: reset, [V2_SAVE_KEY]: V2, [LEGACY_SAVE_KEY]: V1 }, preprod: false },
    { name: 'v2 migrated', init: { [V2_SAVE_KEY]: V2 }, preprod: false },
    { name: 'v2 migrated over a broken v1', init: { [V2_SAVE_KEY]: V2, [LEGACY_SAVE_KEY]: 'null' }, preprod: false },
    { name: 'v1 migrated', init: { [LEGACY_SAVE_KEY]: V1 }, preprod: false },
    { name: 'preprod, nothing stored', init: {}, preprod: true },
    { name: 'preprod copies production', init: { [SAVE_KEY]: PROD }, preprod: true },
    { name: 'preprod copies production over a broken v2', init: { [SAVE_KEY]: PROD, [V2_SAVE_KEY]: '{}' }, preprod: true },
    { name: 'preprod reset record', init: { [PREPROD_SAVE_KEY]: reset, [SAVE_KEY]: PROD }, preprod: true },
  ];
  for (const sparse of ['{"glorbs":0}', '{"muted":true}', '{"lang":"fr"}', '{"levels":{"level2":{"attempts":4}}}']) {
    cases.push({ name: `sparse ${sparse}`, init: { [SAVE_KEY]: sparse, [V2_SAVE_KEY]: V2 }, preprod: false });
  }
  return cases;
}

export function storeFor(c: { init: Record<string, string>; preprod: boolean }): { disk: ReturnType<typeof memStore>; storage: KeyValueStore } {
  const disk = memStore(c.init);
  return { disk, storage: c.preprod ? preprodStorage(disk)! : disk };
}

/** The key this build writes, as seen on disk. */
export const ownKey = (preprod: boolean): string => (preprod ? PREPROD_SAVE_KEY : SAVE_KEY);

