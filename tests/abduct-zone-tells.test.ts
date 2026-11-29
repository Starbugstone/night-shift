// REGRESSIONS A12: a tell that points the wrong way, or a mechanic shown but not explained.
//
// 2026-11-29, phone, Coach Barb's fireplace flue: the prompt said "The chimney draught pushes up. Ride it." in a
// flue whose draught pushes down (`ay: 310`; y grows downward), over arrows that pointed down. And the creaky
// floors of the later levels drew a 16%-opaque outline until they had already creaked, with no prompt at all.
//
// Every room in ROOMS that has a building is built headless (tests/pixi-headless.ts), and its real display tree is
// read:
// 1. every draught, creaky floor and speaker of the room is drawn as a zone tell (src/abduct/views/zones.ts), and
//    nothing else is;
// 2. a draught's arrows, streaks and the arrows beside the specimen all point the way its force pushes, drift that
//    way at a speed in proportion to the force, stand still under reduced motion, wear the air colour (never mint,
//    amber or red), read at 1x phone size, and the zone answers the specimen entering it;
// 3. a draught's prompt names the way its force pushes, in EN and FR, and no other way; a draught pushes mostly
//    one way, so one word is true of it;
// 4. a noisy floor shows its edge, its marks and its name before anything creaks, in the sound colour; inside it
//    the gauge follows `HazardState.level`, and the rings and the caption show only on a creak; a speaker's dashed
//    ring sits on its radius, and the specimen is ringed only by a thump the simulation heard;
// 5. the gauge is honest: on a rushed run of every room with a noisy floor, `level` is 0 outside the floor and over
//    1 on every step that creaks;
// 6. every sound zone has a prompt in EN and FR that says its rule.
// The mutation checks at the end break each rule and expect the guard to say so.
import './pixi-headless';
import { Color, Container } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { createAbductScene } from '../src/abduct';
import { ROOM_HAZARD_LESSONS, hazardReach, lessonTopic } from '../src/abduct/room-lessons';
import { ROOMS } from '../src/abduct/rooms';
import type { Hazard } from '../src/abduct/rooms/interior';
import type { Room } from '../src/abduct/rooms/layout';
import { AbductSimulation } from '../src/abduct/simulation';
import { AMBER, MINT, RED } from '../src/abduct/views/pieces';
import {
  ZONE_EDGE, ZONE_REST_ALPHA, ZONE_TELL_LABEL, zoneTellInfo,
  type CreakTellInfo, type DraftTellInfo, type SpeakerTellInfo, type ZoneTellInfo,
} from '../src/abduct/views/zones';
import { AIR, DRAFT_FLOW, SOUND, draftAngle, draftFlow, draftWay, type DraftWay } from '../src/abduct/zone-tells';
import type { GameContext, RoomId } from '../src/contracts';
import { setLang, type Lang } from '../src/i18n';
import { en } from '../src/i18n/en';
import { fr } from '../src/i18n/fr';
import { ROOM_ENTRIES } from './abduct-guard-helpers';
import { SIM_BUDGET } from './budget';

const PHONE_SCALE = 375 / 540;
const MIN_CSS_WIDTH = 2;
/** Arrow opacity with nothing going on. */
const MIN_ARROW_ALPHA = 0.5;
/** A draught names one way: its push across that way stays under this share of the push along it. */
const MAX_OFF_AXIS = 0.6;
const DT = 1 / 60;
const tint = (c: string): number => new Color(c).toNumber();

type Force = { ax: number; ay: number };
type Zone = Extract<Hazard, { kind: 'draft' | 'creak' | 'speaker' }>;

const isZone = (h: Hazard): h is Zone => h.kind === 'draft' || h.kind === 'creak' || h.kind === 'speaker';
const BUILDINGS = ROOM_ENTRIES.filter(([, r]) => r.interior);
const zonesOf = (room: Room): Zone[] => (room.interior?.building.hazards ?? []).filter(isZone);

function context(): GameContext {
  return {
    pointer: { x: 270, y: 480, down: false, pressed: false, released: false },
    assets: { get: () => undefined }, audio: { sfx() {}, speak() {}, hush() {} } as never, upgrades: new Set(),
    reducedMotion: false, firstPlay: false, time: 0,
  };
}

interface Built {
  id: string;
  ctx: GameContext;
  scene: ReturnType<typeof createAbductScene>;
  sim: AbductSimulation;
  room: Room;
}

function build(id: string, room: Room = ROOMS[id as RoomId]): Built {
  const ctx = context();
  const scene = createAbductScene(ctx, { levelId: 'level1', roomId: id as RoomId, rules: { hard: true, wakeFails: true } }, () => {}, room);
  void scene.view;
  scene.update(DT);
  return { id, ctx, scene, sim: scene.debug, room };
}

function tells(root: Container): { root: Container; info: ZoneTellInfo }[] {
  const out: { root: Container; info: ZoneTellInfo }[] = [];
  const walk = (o: Container): void => {
    const info = o.label === ZONE_TELL_LABEL ? zoneTellInfo(o) : undefined;
    if (info) out.push({ root: o, info });
    for (const c of o.children) walk(c as Container);
  };
  walk(root);
  return out;
}

/** Moves the specimen so its chest is at (x, y), without a simulation step. */
function place(b: Built, x: number, y: number): void {
  const { body } = b.sim;
  const dx = x - body.chestX;
  const dy = y - body.chestY;
  for (let i = 0; i < body.x.length; i++) {
    body.x[i] = body.x[i]! + dx;
    body.y[i] = body.y[i]! + dy;
  }
}

/** Renders the room at room time `t` with the camera on (x, y). */
function show(b: Built, x: number, y: number, t: number): void {
  b.sim.camera.x = x - 270;
  b.sim.camera.y = y - 520;
  b.sim.elapsed = t;
  b.scene.render();
}

/** Renders a few frames around `t` so eased values (the zone's answer, the gauge) arrive. */
function settle(b: Built, x: number, y: number, t: number): void {
  for (let i = 40; i >= 0; i--) show(b, x, y, t - i * 0.1);
}

const at = (o: Container): { x: number; y: number } => ({ x: o.position.x, y: o.position.y });
const shown = (o: Container): boolean => o.visible;

/** Rule 2 on one draught, against `force` (its own, unless a mutation check passes another). */
function inspectDraft(b: Built, info: DraftTellInfo, force: Force = info.spec): string[] {
  const bad: string[] = [];
  const name = `${b.id} "${info.spec.name}"`;
  const strength = Math.hypot(force.ax, force.ay);
  const ux = force.ax / strength;
  const uy = force.ay / strength;
  const { area } = info.spec;
  const mx = area.x + area.w / 2;
  const my = area.y + area.h / 2;
  const along = (o: Container): number => Math.cos(o.rotation) * ux + Math.sin(o.rotation) * uy;

  // at rest, the specimen far away
  place(b, area.x - 900, area.y - 900);
  b.ctx.reducedMotion = false;
  settle(b, mx, my, 20);
  const air = tint(AIR);
  for (const [what, parts] of [['the edge', [info.edge]], ['an arrow', info.arrows], ['a streak', info.streaks]] as const) {
    const off = parts.find(p => p.tint !== air);
    if (off) bad.push(`${name}: ${what} is #${off.tint.toString(16)}, not the air colour`);
  }
  for (const [what, parts] of [['an arrow', info.arrows], ['a streak', info.streaks], ['an arrow beside the specimen', info.pushArrows]] as const) {
    const worst = Math.min(...parts.map(along));
    if (worst < 0.999) bad.push(`${name}: ${what} points ${worst < 0 ? 'against' : 'off'} the force (cos ${worst.toFixed(2)})`);
  }
  const visible = info.arrows.filter(shown);
  if (visible.length < 4) bad.push(`${name}: ${visible.length} arrows on screen with the zone framed`);
  const faint = visible.filter(a => a.alpha >= 0.99 * MIN_ARROW_ALPHA).length;
  if (faint < 4) bad.push(`${name}: only ${faint} arrows at or over ${MIN_ARROW_ALPHA} opacity at rest`);
  if (info.edge.alpha < ZONE_REST_ALPHA) bad.push(`${name}: edge alpha ${info.edge.alpha.toFixed(2)} at rest`);
  if (info.push.visible) bad.push(`${name}: the air streams past a specimen that is not in the zone`);
  const restEdge = info.edge.alpha;

  // drift: along the force, at draftFlow
  const step = 0.05;
  const before = [...info.arrows, ...info.streaks].map(at);
  show(b, mx, my, 20 + step);
  let moved = 0;
  [...info.arrows, ...info.streaks].forEach((o, i) => {
    const dx = o.position.x - before[i]!.x;
    const dy = o.position.y - before[i]!.y;
    const d = Math.hypot(dx, dy);
    // one that wrapped round its edge, or is hidden and so not moved
    if (!o.visible || d > 40 || d === 0) return;
    moved++;
    if ((dx * ux + dy * uy) / d < 0.999) bad.push(`${name}: a mark drifts ${dx.toFixed(1)},${dy.toFixed(1)}, not along the force`);
    if (i < info.arrows.length && Math.abs(d / step - strength * DRAFT_FLOW) > 1) {
      bad.push(`${name}: arrows drift at ${(d / step).toFixed(0)} px/s for a ${strength.toFixed(0)} push (${(strength * DRAFT_FLOW).toFixed(0)} expected)`);
    }
  });
  if (moved < 8) bad.push(`${name}: only ${moved} marks drift`);

  // reduced motion: a still picture
  b.ctx.reducedMotion = true;
  show(b, mx, my, 20);
  const still = [...info.arrows, ...info.streaks].map(at);
  show(b, mx, my, 20.4);
  if ([...info.arrows, ...info.streaks].some((o, i) => o.position.x !== still[i]!.x || o.position.y !== still[i]!.y)) {
    bad.push(`${name}: marks move under reduced motion`);
  }
  if (info.arrows.filter(shown).length < 4) bad.push(`${name}: no still arrows under reduced motion`);
  b.ctx.reducedMotion = false;

  // the specimen enters
  place(b, mx, my);
  settle(b, mx, my, 30);
  if (!info.push.visible || info.push.alpha < 0.9) bad.push(`${name}: nothing answers the specimen entering the zone`);
  if (info.edge.alpha <= restEdge) bad.push(`${name}: the zone does not brighten with the specimen inside`);
  return bad;
}

/** Rule 4 on one noisy floor, as the tree is after `frameCreak`. */
function inspectCreakAtRest(b: Built, info: CreakTellInfo): string[] {
  const bad: string[] = [];
  const name = `${b.id} "${info.spec.name}"`;
  const sound = tint(SOUND);
  for (const [what, part] of [['edge', info.edge], ['marks', info.marks]] as const) {
    if (part.tint !== sound) bad.push(`${name}: its ${what} are #${part.tint.toString(16)}, not the sound colour`);
    if (!part.visible) bad.push(`${name}: its ${what} are hidden at rest`);
  }
  if (info.edge.alpha < ZONE_REST_ALPHA) bad.push(`${name}: edge alpha ${info.edge.alpha.toFixed(2)} at rest`);
  if (info.marks.alpha < 0.3) bad.push(`${name}: marks alpha ${info.marks.alpha.toFixed(2)} at rest`);
  if (!info.sign.visible || info.sign.alpha < 0.6) bad.push(`${name}: its name is not shown`);
  if (info.sign.text.trim().length < 3) bad.push(`${name}: its name is empty`);
  if (info.gauge.visible) bad.push(`${name}: the gauge shows with the specimen outside`);
  if (info.rings.visible) bad.push(`${name}: rings with no creak`);
  return bad;
}

function frameCreak(b: Built, info: CreakTellInfo, state: { level: number; pulse: number }, inside: boolean, level: number, pulse: number): void {
  const { area } = info.spec;
  const mx = area.x + area.w / 2;
  const my = area.y + area.h / 2;
  if (inside) place(b, mx, my);
  else place(b, area.x - 900, area.y - 900);
  state.level = inside ? level : 0;
  state.pulse = pulse;
  settle(b, mx, my, 20);
}

function inspectCreak(b: Built, info: CreakTellInfo): string[] {
  const state = b.sim.interior!.hazards.find(h => h.spec === info.spec)!;
  const name = `${b.id} "${info.spec.name}"`;
  frameCreak(b, info, state, false, 0, 0);
  const bad = inspectCreakAtRest(b, info);
  const heights: number[] = [];
  for (const level of [0.2, 0.6, 1.3]) {
    frameCreak(b, info, state, true, level, 0);
    if (!info.gauge.visible) bad.push(`${name}: no gauge with the specimen inside`);
    if (info.rings.visible) bad.push(`${name}: rings at level ${level} with no creak`);
    heights.push(info.fill.height);
  }
  if (!(heights[0]! > 2 && heights[0]! < heights[1]! && heights[1]! < heights[2]!)) {
    bad.push(`${name}: the gauge reads ${heights.map(h => h.toFixed(0)).join(' / ')} px for 0.2 / 0.6 / 1.3 of creaking speed`);
  }
  frameCreak(b, info, state, true, 1.3, 1);
  if (!info.rings.visible) bad.push(`${name}: a creak shows no rings`);
  frameCreak(b, info, state, false, 0, 0);
  return bad;
}

function inspectSpeaker(b: Built, info: SpeakerTellInfo): string[] {
  const bad: string[] = [];
  const name = `${b.id} "${info.spec.name}"`;
  const state = b.sim.interior!.hazards.find(h => h.spec === info.spec)!;
  const { sprite, radius } = info.spec;
  const mx = sprite.x + sprite.w / 2;
  const my = sprite.y + sprite.h / 2;
  place(b, mx - radius - 900, my);
  state.pulse = 0;
  state.detecting = false;
  show(b, mx, my, 20);
  if (info.edge.tint !== tint(SOUND)) bad.push(`${name}: its ring is #${info.edge.tint.toString(16)}, not the sound colour`);
  if (!info.edge.visible || info.edge.alpha < ZONE_REST_ALPHA) bad.push(`${name}: ring alpha ${info.edge.alpha.toFixed(2)} at rest`);
  const drawn = info.edge.getLocalBounds().width / 2;
  if (Math.abs(drawn - radius) > 6) bad.push(`${name}: ring drawn at ${drawn.toFixed(0)} px for a ${radius} px radius`);
  if (info.hit.visible) bad.push(`${name}: the specimen is ringed with no thump`);
  // a thump the specimen was out of reach of, then one that reached it
  state.pulse = 1;
  show(b, mx, my, 20);
  if (info.hit.visible) bad.push(`${name}: the specimen is ringed by a thump it was out of reach of`);
  place(b, mx + radius * 0.5, my);
  state.detecting = true;
  show(b, mx, my, 20);
  if (!info.hit.visible) bad.push(`${name}: a thump that reached the specimen shows nothing on it`);
  state.pulse = 0;
  state.detecting = false;
  return bad;
}

/** Words that name each way in each language; a prompt must use its own way's and none of another's. */
const WAY_WORDS: Record<Lang, Record<DraftWay, RegExp>> = {
  en: { up: /\b(up|upwards?|rises?|rising)\b/i, down: /\b(down|downwards?|sinks?|falls?)\b/i, left: /\bleft\b/i, right: /\bright\b/i },
  fr: { up: /(\bhaut\b|\bmonte)/i, down: /(\bbas\b|\bdescend)/i, left: /\bgauche\b/i, right: /\bdroite\b/i },
};
const WAYS: readonly DraftWay[] = ['up', 'down', 'left', 'right'];

/** Rule 3 on one string. */
function wayFaults(text: string, lang: Lang, way: DraftWay): string[] {
  const bad: string[] = [];
  if (!WAY_WORDS[lang][way].test(text)) bad.push(`${lang} "${text}" does not say ${way}`);
  for (const other of WAYS) if (other !== way && WAY_WORDS[lang][other].test(text)) bad.push(`${lang} "${text}" says ${other} for a draught that pushes ${way}`);
  return bad;
}

function promptOf(h: Hazard, lang: Lang): string {
  setLang(lang);
  const text = ROOM_HAZARD_LESSONS[lessonTopic(h)]?.() ?? '';
  setLang('en');
  return text;
}

/** Rule 3 on one draught. */
function draftLessonFaults(where: string, h: Extract<Hazard, { kind: 'draft' }>): string[] {
  const bad: string[] = [];
  const way = draftWay(h);
  const main = Math.max(Math.abs(h.ax), Math.abs(h.ay));
  const off = Math.min(Math.abs(h.ax), Math.abs(h.ay));
  if (off > main * MAX_OFF_AXIS) bad.push(`${where}: pushes ${h.ax},${h.ay}, too far off one way for a one-word prompt`);
  for (const lang of ['en', 'fr'] as const) {
    const text = promptOf(h, lang);
    if (text.trim().length < 10) bad.push(`${where}: no ${lang} prompt for a draught that pushes ${way} (${lessonTopic(h)})`);
    else bad.push(...wayFaults(text, lang, way).map(f => `${where}: ${f}`));
  }
  return bad;
}

/** Words a sound zone's prompt must keep: its cause and what to do. */
const SOUND_RULE: Record<'creak' | 'speaker', Record<Lang, readonly RegExp[]>> = {
  creak: { en: [/rush|hurr|fast/i, /slow/i], fr: [/fonce|vite/i, /doucement|lentement/i] },
  speaker: { en: [/ring/i, /wake/i], fr: [/anneau/i, /réveil/i] },
};

function soundLessonFaults(where: string, h: Extract<Hazard, { kind: 'creak' | 'speaker' }>): string[] {
  const bad: string[] = [];
  for (const lang of ['en', 'fr'] as const) {
    const text = promptOf(h, lang);
    if (text.trim().length < 10) bad.push(`${where}: no ${lang} prompt for a ${h.kind} zone`);
    else for (const word of SOUND_RULE[h.kind][lang]) if (!word.test(text)) bad.push(`${where}: ${lang} "${text}" no longer says ${word.source}`);
  }
  if (!Number.isFinite(hazardReach(h, 0, 0))) bad.push(`${where}: its prompt can never come up (no reach)`);
  return bad;
}

/** Rules 1, 2 and 4 on one room. */
function inspectRoom(id: string): string[] {
  const b = build(id);
  const found = tells(b.scene.view);
  const bad: string[] = [];
  const zones = zonesOf(b.room);
  for (const z of zones) {
    const mine = found.filter(t => t.info.spec === z);
    if (mine.length !== 1) bad.push(`${id} "${z.name}" (${z.kind}): drawn as ${mine.length} zone tells`);
  }
  for (const t of found) if (!zones.includes(t.info.spec)) bad.push(`${id}: a zone tell for "${t.info.spec.name}", which is not a zone of this room`);
  for (const { info } of found) {
    if (info.kind === 'draft') bad.push(...inspectDraft(b, info));
    else if (info.kind === 'creak') bad.push(...inspectCreak(b, info));
    else bad.push(...inspectSpeaker(b, info));
  }
  b.scene.dispose?.();
  return bad;
}

describe('a zone says what it does before the specimen is in it', () => {
  it('finds draughts that push each way but left, creaky floors and speakers (the walk is not empty)', () => {
    const ways = new Set(BUILDINGS.flatMap(([, r]) => zonesOf(r)).filter(z => z.kind === 'draft').map(z => draftWay(z as Force)));
    expect([...ways].sort()).toEqual(['down', 'right', 'up']);
    const kinds = BUILDINGS.flatMap(([, r]) => zonesOf(r)).map(z => z.kind);
    expect(kinds.filter(k => k === 'creak').length).toBeGreaterThan(20);
    expect(kinds.filter(k => k === 'speaker').length).toBeGreaterThan(5);
  });

  it.each(BUILDINGS.filter(([, r]) => zonesOf(r).length > 0).map(([id]) => [id] as const))('room %s draws every zone honestly', (id) => {
    expect(inspectRoom(id)).toEqual([]);
  }, SIM_BUDGET);

  it('a room without a zone draws no zone tell', () => {
    for (const [id, room] of BUILDINGS) {
      if (zonesOf(room).length > 0) continue;
      const b = build(id);
      expect(tells(b.scene.view), id).toEqual([]);
      b.scene.dispose?.();
    }
  }, SIM_BUDGET);

  it('reads at 1x phone size, in colours that are no tell', () => {
    expect(ZONE_EDGE * PHONE_SCALE).toBeGreaterThanOrEqual(MIN_CSS_WIDTH);
    for (const c of [AIR, SOUND]) expect([MINT, AMBER, RED].map(tint)).not.toContain(tint(c));
    expect(tint(AIR)).not.toBe(tint(SOUND));
  });

  it('the drawn angle and speed come from the force', () => {
    for (const [, room] of BUILDINGS) {
      for (const z of zonesOf(room)) {
        if (z.kind !== 'draft') continue;
        expect(Math.cos(draftAngle(z)) * z.ax + Math.sin(draftAngle(z)) * z.ay).toBeCloseTo(Math.hypot(z.ax, z.ay), 6);
        expect(draftFlow(z)).toBeCloseTo(Math.hypot(z.ax, z.ay) * DRAFT_FLOW, 6);
      }
    }
    // y grows downward: Barb's flue pushes down, Kev's vent up
    expect(draftWay({ ax: -105, ay: 310 })).toBe('down');
    expect(draftWay({ ax: 45, ay: -385 })).toBe('up');
    expect(draftWay({ ax: 105, ay: 0 })).toBe('right');
    expect(draftWay({ ax: -105, ay: 0 })).toBe('left');
  });
});

describe('a zone prompt says what the zone really does', () => {
  it("every draught's prompt names the way its force pushes, in EN and FR", () => {
    const bad: string[] = [];
    for (const [id, room] of BUILDINGS) for (const z of zonesOf(room)) if (z.kind === 'draft') bad.push(...draftLessonFaults(`${id} "${z.name}"`, z));
    expect([...new Set(bad)]).toEqual([]);
  });

  it('every sound zone has a prompt that says its rule, in EN and FR', () => {
    const bad: string[] = [];
    for (const [id, room] of BUILDINGS) for (const z of zonesOf(room)) if (z.kind !== 'draft') bad.push(...soundLessonFaults(`${id} "${z.name}"`, z));
    expect([...new Set(bad)]).toEqual([]);
  });

  it("every noisy floor's name has its French", () => {
    const data = fr.data as Readonly<Record<string, string>>;
    const missing = BUILDINGS.flatMap(([, r]) => zonesOf(r)).filter(z => z.kind === 'creak' && !data[z.name]).map(z => z.name);
    expect([...new Set(missing)]).toEqual([]);
    expect(Object.keys(en.lessons)).toEqual(Object.keys(fr.lessons));
  });
});

describe('the creak gauge is honest', () => {
  it('on a rushed run of every room with a noisy floor, the level is 0 outside it and over 1 on every creak', () => {
    const bad: string[] = [];
    let creaks = 0;
    for (const [id, room] of BUILDINGS) {
      if (!zonesOf(room).some(z => z.kind === 'creak')) continue;
      const sim = new AbductSimulation(room, new Set(), { sfx() {} }, () => 0.5, { wakeFails: false, hard: true });
      const floors = sim.interior!.hazards.filter(h => h.spec.kind === 'creak');
      for (let f = 0; f < 45 * 60 && !sim.complete; f++) {
        const { dx, dy } = sim.autopilot();
        // a hurried thumb: three times the autopilot's step
        sim.moveBeam(sim.body.beamX + dx * 3, sim.body.beamY + dy * 3);
        sim.update(DT);
        const { chestX: x, chestY: y } = sim.body;
        for (const h of floors) {
          const a = (h.spec as Extract<Hazard, { kind: 'creak' }>).area;
          const inside = x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h;
          if (!inside && h.level !== 0) bad.push(`${id} "${h.spec.name}": level ${h.level.toFixed(2)} with the chest outside`);
          if (h.pulse === 1) {
            creaks++;
            if (!(h.level > 1)) bad.push(`${id} "${h.spec.name}": creaked at level ${h.level.toFixed(2)}`);
          }
        }
      }
    }
    expect([...new Set(bad)]).toEqual([]);
    expect(creaks, 'the rushed runs made floors creak').toBeGreaterThan(10);
  }, SIM_BUDGET);
});

describe('the zone guard catches each break (mutation checks)', () => {
  const draftOf = (b: Built): DraftTellInfo => tells(b.scene.view).map(t => t.info).find((i): i is DraftTellInfo => i.kind === 'draft')!;
  const creakOf = (b: Built): CreakTellInfo => tells(b.scene.view).map(t => t.info).find((i): i is CreakTellInfo => i.kind === 'creak')!;

  it('the reported prompt: "pushes up" in a flue that pushes down', () => {
    const barb = zonesOf(ROOMS.barb_chimney).find(z => z.kind === 'draft') as Extract<Hazard, { kind: 'draft' }>;
    expect(draftWay(barb)).toBe('down');
    expect(wayFaults('The chimney draught pushes up. Ride it.', 'en', draftWay(barb)).join('\n')).toMatch(/says up for a draught that pushes down/);
    expect(wayFaults('Le courant d’air monte. Laissez-vous porter.', 'fr', draftWay(barb)).join('\n')).toMatch(/says up for a draught that pushes down/);
    expect(wayFaults('The air pushes sideways here.', 'en', 'down').join('\n')).toMatch(/does not say down/);
  });

  it('a draught that pushes a way nobody wrote a prompt for', () => {
    const left = { kind: 'draft', name: 'Test', area: { x: 0, y: 0, w: 300, h: 300 }, ax: -200, ay: 0 } as const;
    expect(draftLessonFaults('test', left).join('\n')).toMatch(/no en prompt for a draught that pushes left \(draftLeft\)/);
    const slanted = { ...left, ax: -200, ay: 190 } as const;
    expect(draftLessonFaults('test', slanted).join('\n')).toMatch(/too far off one way/);
  });

  it("arrows, drift and the specimen's arrows against the force (Barb's flue read as an updraught)", () => {
    const b = build('barb_chimney');
    const info = draftOf(b);
    const bad = inspectDraft(b, info, { ax: -info.spec.ax, ay: -info.spec.ay }).join('\n');
    expect(bad).toMatch(/an arrow points against the force/);
    expect(bad).toMatch(/a streak points against the force/);
    expect(bad).toMatch(/an arrow beside the specimen points against the force/);
    expect(bad).toMatch(/not along the force/);
    // and against a draught twice as strong, the drift is too slow to be honest
    expect(inspectDraft(b, info, { ax: info.spec.ax * 2, ay: info.spec.ay * 2 }).join('\n')).toMatch(/arrows drift at \d+ px\/s for a \d+ push/);
  });

  it('a draught in a tell colour', () => {
    const b = build('kev_vent');
    const info = draftOf(b);
    for (const a of info.arrows) a.tint = MINT;
    expect(inspectDraft(b, info).join('\n')).toMatch(/an arrow is #7cffcb, not the air colour/);
  });

  it('a noisy floor that shows nothing until it creaks (the old look), and one with no name', () => {
    const b = build('dave_patio');
    const info = creakOf(b);
    const state = b.sim.interior!.hazards.find(h => h.spec === info.spec)!;
    frameCreak(b, info, state, false, 0, 0);
    expect(inspectCreakAtRest(b, info)).toEqual([]);
    info.edge.alpha = 0.16;
    info.marks.alpha = 0.16;
    info.sign.visible = false;
    const bad = inspectCreakAtRest(b, info).join('\n');
    expect(bad).toMatch(/edge alpha 0\.16 at rest/);
    expect(bad).toMatch(/marks alpha 0\.16 at rest/);
    expect(bad).toMatch(/its name is not shown/);
  });

  it('a zone drawn by something else', () => {
    const b = build('pemberton_chute');
    for (const t of tells(b.scene.view)) if (t.info.kind === 'creak') t.root.label = 'plain';
    const zones = zonesOf(b.room);
    const found = tells(b.scene.view);
    expect(zones.filter(z => !found.some(t => t.info.spec === z)).map(z => z.kind)).toContain('creak');
  });

  it('a sound prompt that drops its rule', () => {
    const floor = zonesOf(ROOMS.dave_patio).find(z => z.kind === 'creak') as Extract<Hazard, { kind: 'creak' }>;
    expect(soundLessonFaults('dave_patio', floor)).toEqual([]);
    const words = en.lessons as { creak: string };
    const kept = words.creak;
    words.creak = 'Mind the floor.';
    try {
      expect(soundLessonFaults('dave_patio', floor).join('\n')).toMatch(/no longer says rush/);
    } finally {
      words.creak = kept;
    }
  });
});
