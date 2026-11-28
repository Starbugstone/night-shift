// Decor critters and detector animals read differently, and every reaction pays off (docs/REGRESSIONS.md F20).
//
// The user (2026-11-28, Birch Lane on a phone): "dogs or cats get a question mark but that's it, no barks or
// anything. Is that normal?" The town cats are decor: they stopped and stared with a bare "?" and nothing else, so
// the reaction looked like a detector tell that never fired. Now a cat that notices the saucer says "mrrp?" in a paper
// speech pill (the houses' quip style) held for readSeconds(), trills softly (at most once per CAT_MRRP_GAP), and
// bolts if the saucer hovers right over it. Detector animals keep their honest tells: a dog's ring, its WOOF and its
// bark; a Grail cow's amber landing ring and its moo. Flocks are solid obstacles: they bump, they never see you.
//
// For every level in LEVELS (the tutorial flights included), in English and French, with the real views built headless:
// - every cat reacts (stare, bubble, mrrp) without ever changing suspicion, draws no tell colour and no ring, and its
//   bubble is in the flight's bubble layer with EN/FR text, shown for at least readSeconds() of its line;
// - every dog fills the fuse, barks, shows its ring and its WOOF while the saucer is in the ring, alone and in the
//   level as it ships;
// - every cow moos within earshot, shows its amber ring before it lands, and fills the fuse when it lands on you;
// - every flock bumps the saucer and never fills the fuse.
import './pixi-headless';
import { Color, Container, Graphics, Text, type ContainerChild } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import type { Audio, GameContext, SfxName } from '../src/contracts';
import { readSeconds } from '../src/core/read-time';
import { CAT_MRRP_GAP, CAT_NOTICE, CAT_REARM, catPos } from '../src/flight/ambient';
import { DeepFlightScene } from '../src/flight/deep-scene';
import { COW, COW_EARSHOT } from '../src/flight/grail';
import { HazardField, type HazardDef } from '../src/flight/hazards';
import { FlightScene } from '../src/flight/scene';
import { CAT_BUBBLE, CAT_CRITTER, catLine } from '../src/flight/views/ambient';
import { DETECTOR_TELLS } from '../src/flight/views/craft';
import { FLIGHT_BUBBLES } from '../src/flight/views/overlays';
import { RED } from '../src/flight/views/tells';
import { getLang, LANGS, setLang, tr } from '../src/i18n';
import { en } from '../src/i18n/en';
import { fr } from '../src/i18n/fr';
import { isDeep, LEVELS, workOrderNumber } from '../src/levels/levels';
import { DeepRun } from '../src/levels/run';
import type { DeepLevelDef, TutorialLevelDef } from '../src/levels/types';
import { C } from '../src/ui/theme';

declare const process: { stdout: { write(s: string): void } };
const DT = 1 / 60;

/** Every colour a detector tell uses (mint = you and your goals, amber = about to, red = it has you). */
const TELL_COLOURS = new Map([C.mint, C.amber, C.amberHi, C.red, RED, '#ff8c3c', '#ffaa5a', '#ff6e82']
  .map((c) => [new Color(c).toNumber(), c]));

class Recorder implements Audio {
  readonly plays: SfxName[] = [];
  constructor(private readonly drop: readonly SfxName[] = []) {}
  sfx(name: SfxName, volume = 1): void {
    if (volume > 0 && !this.drop.includes(name)) this.plays.push(name);
  }
  speak(): void {}
  hush(): void {}
  count(name: SfxName): number {
    return this.plays.filter((n) => n === name).length;
  }
}

function context(audio: Audio): GameContext {
  return {
    pointer: { x: 270, y: 480, down: false, pressed: false, released: false },
    assets: { get: () => undefined }, audio, upgrades: new Set(), reducedMotion: false, tutorial: false, time: 0,
  };
}

function inLangs(check: () => void): void {
  const lang = getLang();
  try {
    for (const l of LANGS) {
      setLang(l);
      check();
    }
  } finally {
    setLang(lang);
  }
}

const shown = (o: ContainerChild): boolean => {
  for (let c: Container | null = o as Container; c; c = c.parent) if (!c.visible || c.alpha <= 0.01) return false;
  return true;
};

function findAll(root: Container, test: (o: Container) => boolean, out: Container[] = []): Container[] {
  if (test(root)) out.push(root);
  for (const c of root.children) findAll(c as Container, test, out);
  return out;
}

function inside(o: Container, label: string): boolean {
  for (let c: Container | null = o.parent; c; c = c.parent) if (c.label === label) return true;
  return false;
}

/** Every colour drawn by `root`'s Graphics, Text fills and strokes, and tints. */
function colours(root: Container): number[] {
  const out: number[] = [];
  for (const o of findAll(root, () => true)) {
    if (o.tint !== 0xffffff) out.push(o.tint);
    if (o instanceof Graphics) {
      for (const step of o.context.instructions) {
        const style = (step.data as { style?: { color?: number } }).style;
        if (style?.color !== undefined) out.push(style.color);
      }
    }
    if (o instanceof Text) {
      const st = o.style as unknown as { fill?: unknown; stroke?: { color?: unknown } | unknown };
      for (const c of [st.fill, (st.stroke as { color?: unknown } | undefined)?.color]) {
        if (typeof c === 'string' || typeof c === 'number') out.push(new Color(c).toNumber());
      }
    }
  }
  return out;
}

/** A Graphics shown at `at` (world px) whose world bounds are a ring of radius within [rMin, rMax]. */
function ringShown(view: Container, world: Container, x: number, y: number, rMin: number, rMax: number): boolean {
  for (const g of findAll(view, (o) => o instanceof Graphics && inside(o, DETECTOR_TELLS))) {
    if (!shown(g)) continue;
    const b = g.getBounds();
    const a = world.toLocal({ x: b.x, y: b.y });
    const z = world.toLocal({ x: b.x + b.width, y: b.y + b.height });
    const r = (z.x - a.x) / 2;
    if (Math.abs((a.x + z.x) / 2 - x) < 12 && Math.abs((a.y + z.y) / 2 - y) < 12 && r >= rMin - 8 && r <= rMax + 8) return true;
  }
  return false;
}

/** The container the tells are drawn in: world coordinates (deep: upperWorld; tutorial: its upper world). */
function worldOf(view: Container): Container {
  const tells = findAll(view, (o) => o.label === DETECTOR_TELLS)[0];
  expect(tells?.parent, 'the detector tells layer').toBeTruthy();
  return tells!.parent!;
}

/** Build the view (lazily made on first use) and sync it to the scene. */
function draw(scene: { view: Container; render(): void }): Container {
  const view = scene.view;
  scene.render();
  return view;
}

type Hazards = (hazards: readonly HazardDef[]) => HazardDef[];

function deepScene(level: DeepLevelDef, audio: Audio, hazards?: Hazards): DeepFlightScene {
  const lv: DeepLevelDef = hazards ? { ...level, map: { ...level.map, hazards: hazards(level.map.hazards) } } : level;
  const run = new DeepRun(lv, workOrderNumber(level.id) - 1);
  const scene = new DeepFlightScene({ ctx: context(audio), level: lv, run, onLocked() {}, onSunrise() {}, onQuotaMet() {}, onQuit() {} });
  scene.update(DT);
  return scene;
}

/** Hold the saucer at (x, y) for one frame. */
function hold(scene: DeepFlightScene, x: number, y: number): void {
  const s = scene.debug.sim.saucer;
  s.x = x;
  s.y = y;
  s.vx = s.vy = 0;
  scene.update(DT);
}

// ------------------------------------------------------------------ cats (decor)

const POS = { x: 0, y: 0, a: 0 };
function catAt(scene: DeepFlightScene, i: number): { x: number; y: number } {
  const c = scene.ambient.cats;
  catPos(c[i * 7]!, c[i * 7 + 1]!, c[i * 7 + 2]!, c[i * 7 + 3]!, c[i * 7 + 4]!, POS);
  return { x: POS.x, y: POS.y };
}

interface CatCheck { cats: number; problems: string[] }

/**
 * Every cat on `level`, each in a fresh scene with the detectors taken away: hover 100 px off it, then back off past
 * CAT_REARM, then right over it. `tamper` may break the scene (the mutation checks).
 */
function checkCats(level: DeepLevelDef, out: CatCheck, tamper?: (scene: DeepFlightScene) => void, keep: Hazards = () => []): void {
  const count = new DeepFlightScene({ ctx: context(new Recorder()), level, run: new DeepRun(level, 0), onLocked() {}, onSunrise() {}, onQuit() {} }).ambient.catCount;
  for (let i = 0; i < count; i++) {
    const at = `${level.id} ${getLang()} cat ${i}`;
    const audio = new Recorder();
    const scene = deepScene(level, audio, keep);
    tamper?.(scene);
    out.cats++;
    const start = catAt(scene, i);
    scene.debug.sim.place(start.x, start.y + 100, 0);
    let sus = 0;
    // notice: hover 100 px south of the cat, longer than the read time: the bubble stays while it stares
    const staring = Math.ceil((readSeconds(catLine(i)) + 1) / DT);
    for (let f = 0; f < staring; f++) {
      const p = catAt(scene, i);
      hold(scene, p.x, p.y + 100);
      sus = Math.max(sus, scene.debug.sim.suspicion);
    }
    const stare = scene.ambient.cats[i * 7 + 5]!;
    if (stare < 0.6) out.problems.push(`${at}: did not stop and stare (stare ${stare.toFixed(2)})`);
    if (scene.ambient.catSay[i]! <= 0) out.problems.push(`${at}: noticed the saucer without a bubble`);
    if (audio.count('mrrp') !== 1) out.problems.push(`${at}: ${audio.count('mrrp')} mrrps on noticing (want 1)`);
    for (const name of ['bark', 'alert', 'spotted'] as const) if (audio.count(name)) out.problems.push(`${at}: played the detector cue '${name}'`);
    const view = draw(scene);
    const body = findAll(view, (o) => o.label === CAT_CRITTER)[i];
    const bubble = findAll(view, (o) => o.label === CAT_BUBBLE)[i];
    if (!body || !bubble) {
      out.problems.push(`${at}: the view has no cat ${i} or no bubble for it`);
      continue;
    }
    // decor draws no tell colour and no ring
    for (const part of [body, bubble]) {
      for (const c of colours(part)) {
        const tell = TELL_COLOURS.get(c);
        if (tell) out.problems.push(`${at}: the ${part.label} draws the tell colour ${tell}`);
      }
    }
    const b = body.getLocalBounds();
    if (b.width > 90 || b.height > 90) out.problems.push(`${at}: the cat draws something ${Math.round(b.width)}×${Math.round(b.height)} px wide (a ring?)`);
    if (inside(body, DETECTOR_TELLS) || inside(bubble, DETECTOR_TELLS)) out.problems.push(`${at}: drawn in the detector tells layer`);
    if (!inside(bubble, FLIGHT_BUBBLES)) out.problems.push(`${at}: its bubble is not in the flight's bubble layer`);
    const words = findAll(bubble, (o) => o instanceof Text).map((t) => (t as Text).text).join(' ');
    if (words !== catLine(i) || !words.trim()) out.problems.push(`${at}: the bubble says "${words}", not "${catLine(i)}"`);
    if (!shown(bubble)) out.problems.push(`${at}: the bubble is not shown while the cat stares`);
    // back off past CAT_REARM (still on screen): the bubble stays up for its whole read time
    const need = readSeconds(words);
    let up = 0;
    for (let f = 0; f < (need + 2) / DT; f++) {
      const p = catAt(scene, i);
      hold(scene, p.x, p.y + CAT_REARM + 30);
      sus = Math.max(sus, scene.debug.sim.suspicion);
      draw(scene);
      if (!shown(bubble)) break;
      up += DT;
    }
    if (up < need - DT) out.problems.push(`${at}: the bubble showed ${up.toFixed(2)} s, under readSeconds() ${need.toFixed(2)} s`);
    // right over it: it bolts, still harmless
    const before = scene.ambient.cats[i * 7 + 4]!;
    for (let f = 0; f < 60; f++) {
      const p = catAt(scene, i);
      hold(scene, p.x, p.y);
      sus = Math.max(sus, scene.debug.sim.suspicion);
    }
    if (scene.ambient.catBolt[i]! <= 0 && scene.ambient.cats[i * 7 + 4]! === before) out.problems.push(`${at}: did not bolt when the saucer hovered right over it`);
    if (sus > 0) out.problems.push(`${at}: suspicion rose to ${sus.toFixed(2)} near a decor cat`);
  }
}

// ------------------------------------------------------------------ dogs, cows and flocks

interface AnimalCheck { animals: number; problems: string[] }

/** Hover on a dog: within 0.8 s it barks, fills the fuse, and shows its ring and its WOOF. */
function checkDeepDog(level: DeepLevelDef, k: number, alone: boolean, out: AnimalCheck, drop: readonly SfxName[] = []): void {
  const dogs = level.map.hazards.filter((h) => h.type === 'dog');
  const d = dogs[k]!;
  const at = `${level.id} ${getLang()} dog ${k}${alone ? ' (alone)' : ''}`;
  const audio = new Recorder(drop);
  const scene = deepScene(level, audio, alone ? (hz) => hz.filter((h) => h === d) : undefined);
  out.animals++;
  scene.debug.sim.place(d.x, d.y, 0);
  let sus = 0;
  let ring = false;
  let woof = false;
  for (let f = 0; f < 48 && scene.state === 'fly'; f++) {
    hold(scene, d.x, d.y);
    sus = Math.max(sus, scene.debug.sim.suspicion);
    if (f % 6 === 5) {
      const view = draw(scene);
      ring ||= ringShown(view, worldOf(view), d.x, d.y, d.rMin, d.rMax);
      woof ||= findAll(view, (o) => o instanceof Text && o.text === tr().flight.woof && shown(o) && inside(o, FLIGHT_BUBBLES)).length > 0;
    }
  }
  if (audio.count('bark') < 1) out.problems.push(`${at}: no bark while the saucer sat in its ring`);
  if (sus <= 0 && scene.state !== 'spotted') out.problems.push(`${at}: its ring never raised suspicion`);
  if (!ring) out.problems.push(`${at}: no ring drawn round it`);
  if (!woof) out.problems.push(`${at}: no WOOF shown`);
}

function checkTutorialDog(level: TutorialLevelDef, k: number, out: AnimalCheck, drop: readonly SfxName[] = []): void {
  const d = level.map.dogs[k]!;
  const at = `${level.id} ${getLang()} dog ${k}`;
  const audio = new Recorder(drop);
  const scene = new FlightScene({ ctx: context(audio), level, spotted: 0, onLocked() {}, onQuit() {} });
  out.animals++;
  let sus = 0;
  let ring = false;
  let woof = false;
  for (let f = 0; f < 48 && scene.state === 'fly'; f++) {
    scene.saucer.x = d.x;
    scene.saucer.y = d.y;
    scene.saucer.vx = scene.saucer.vy = 0;
    scene.update(DT);
    sus = Math.max(sus, scene.sus.value);
    if (f % 6 === 5) {
      const view = draw(scene);
      ring ||= ringShown(view, worldOf(view), d.x, d.y, d.rMin, d.rMax);
      woof ||= findAll(view, (o) => o instanceof Text && o.text === tr().flight.woof && shown(o)).length > 0;
    }
  }
  if (audio.count('bark') < 1) out.problems.push(`${at}: no bark while the saucer sat in its ring`);
  if (sus <= 0 && scene.state !== 'spotted') out.problems.push(`${at}: its ring never raised suspicion`);
  if (!ring) out.problems.push(`${at}: no ring drawn round it`);
  if (!woof) out.problems.push(`${at}: no WOOF shown`);
}

/** A cow: from inside earshot (outside its ring) it moos and shows its amber ring each throw; landing on you fills the fuse. */
function checkCow(level: DeepLevelDef, k: number, out: AnimalCheck): void {
  const d = level.map.hazards.filter((h) => h.type === 'cow')[k]!;
  if (d.type !== 'cow') return;
  const at = `${level.id} ${getLang()} cow ${k}`;
  const audio = new Recorder();
  const scene = deepScene(level, audio, (hz) => hz.filter((h) => h === d));
  out.animals++;
  const ex = d.x;
  const ey = d.y + COW.radius + 90;
  expect(Math.hypot(ex - d.x, ey - d.y)).toBeLessThan(COW_EARSHOT);
  scene.debug.sim.place(ex, ey, 0);
  let amber = false;
  for (let f = 0; f < (COW.cycle + 0.5) / DT; f++) {
    hold(scene, ex, ey);
    if (f % 6 === 0) {
      const view = draw(scene);
      for (const g of findAll(view, (o) => o instanceof Graphics && inside(o, DETECTOR_TELLS) && shown(o))) {
        if (colours(g).includes(new Color(C.amber).toNumber()) && ringShown(view, worldOf(view), d.x, d.y, COW.radius, COW.radius)) amber = true;
      }
    }
  }
  if (audio.count('moo') < 1) out.problems.push(`${at}: no moo within earshot over a whole throw`);
  if (!amber) out.problems.push(`${at}: no amber ring before it lands`);
  let sus = 0;
  for (let f = 0; f < (COW.cycle + 0.5) / DT && scene.state === 'fly'; f++) {
    hold(scene, d.x, d.y);
    sus = Math.max(sus, scene.debug.sim.suspicion);
  }
  if (sus <= 0 && scene.state !== 'spotted') out.problems.push(`${at}: landing on the saucer never raised suspicion`);
}

/** A flock: held on its route for a lap, it bumps the saucer (bonk) and never fills the fuse. */
function checkFlock(level: DeepLevelDef, k: number, out: AnimalCheck): void {
  const d = level.map.hazards.filter((h) => h.type === 'flock')[k]!;
  if (d.type !== 'flock') return;
  const at = `${level.id} ${getLang()} ${d.kind} flock ${k}`;
  const audio = new Recorder();
  const scene = deepScene(level, audio, (hz) => hz.filter((h) => h === d));
  out.animals++;
  const p = d.path[0]!;
  const q = d.path[1]!;
  const x = (p.x + q.x) / 2;
  const y = (p.y + q.y) / 2;
  let lap = 0;
  for (let i = 0; i < d.path.length; i++) {
    const a = d.path[i]!;
    const b = d.path[(i + 1) % d.path.length]!;
    lap += Math.hypot(b.x - a.x, b.y - a.y);
  }
  scene.debug.sim.place(x, y, 0);
  let sus = 0;
  for (let f = 0; f < Math.min(40, lap / d.speed + 1) / DT && audio.count('bonk') === 0; f++) {
    hold(scene, x, y);
    sus = Math.max(sus, scene.debug.sim.suspicion);
  }
  if (audio.count('bonk') < 1) out.problems.push(`${at}: never bumped the saucer sitting on its route`);
  if (sus > 0) out.problems.push(`${at}: raised suspicion (${sus.toFixed(2)}): flocks are obstacles, not detectors`);
}

function checkAnimals(level: (typeof LEVELS)[number], out: AnimalCheck): void {
  if (!isDeep(level)) {
    const t = level as TutorialLevelDef;
    for (let k = 0; k < t.map.dogs.length; k++) checkTutorialDog(t, k, out);
    return;
  }
  const hz = level.map.hazards;
  const count = (type: HazardDef['type']): number => hz.filter((h) => h.type === type).length;
  for (let k = 0; k < count('dog'); k++) {
    checkDeepDog(level, k, true, out);
    checkDeepDog(level, k, false, out);
  }
  for (let k = 0; k < count('cow'); k++) checkCow(level, k, out);
  for (let k = 0; k < count('flock'); k++) checkFlock(level, k, out);
}

describe('decor critters and detector animals (F20)', () => {
  it('walks every level, EN and FR, and every animal kind is met somewhere', () => {
    expect(LEVELS.filter(isDeep).length).toBeGreaterThan(10);
    expect(LANGS).toEqual(expect.arrayContaining(['en', 'fr']));
    const deep = LEVELS.filter(isDeep);
    expect(deep.some((l) => new DeepFlightScene({ ctx: context(new Recorder()), level: l, run: new DeepRun(l, 0), onLocked() {}, onSunrise() {}, onQuit() {} }).ambient.catCount > 0)).toBe(true);
    for (const type of ['dog', 'cow', 'flock'] as const) expect(deep.some((l) => l.map.hazards.some((h) => h.type === type)), type).toBe(true);
    expect(LEVELS.some((l) => !isDeep(l) && (l as TutorialLevelDef).map.dogs.length > 0)).toBe(true);
  });

  it('every cat line has EN and FR text', () => {
    expect(en.flight.catMrrp.length).toBeGreaterThan(0);
    expect(fr.flight.catMrrp.length).toBe(en.flight.catMrrp.length);
    for (const line of [...en.flight.catMrrp, ...fr.flight.catMrrp]) expect(line.trim().length).toBeGreaterThan(0);
    // the mrrp never repeats like a loop: one per CAT_MRRP_GAP at most (docs/REGRESSIONS.md E11 allows 16 a minute)
    expect(60 / CAT_MRRP_GAP).toBeLessThanOrEqual(16);
    expect(CAT_REARM).toBeGreaterThan(CAT_NOTICE);
  });

  for (const level of LEVELS) {
    it(`${level.id}: cats react harmlessly, animals that see you bark (EN, FR)`, () => {
      const cats: CatCheck = { cats: 0, problems: [] };
      const animals: AnimalCheck = { animals: 0, problems: [] };
      inLangs(() => {
        if (isDeep(level)) checkCats(level, cats);
        checkAnimals(level, animals);
      });
      process.stdout.write(`[critters ${level.id}] ${cats.cats} cat checks, ${animals.animals} animal checks, ${cats.problems.length + animals.problems.length} problems\n`);
      expect([...cats.problems, ...animals.problems].slice(0, 8)).toEqual([]);
    }, 240_000);
  }

  describe('mutation checks', () => {
    const birch = LEVELS.filter(isDeep).find((l) => l.map.theme === 'suburb' && !l.map.hazards.some((h) => h.type === 'dog'))!;
    const dogLevel = LEVELS.filter(isDeep).find((l) => l.map.hazards.some((h) => h.type === 'dog'))!;

    it('catches a cat that is really a detector (a bark ring on its walk)', () => {
      const out: CatCheck = { cats: 0, problems: [] };
      const c = new DeepFlightScene({ ctx: context(new Recorder()), level: birch, run: new DeepRun(birch, 0), onLocked() {}, onSunrise() {}, onQuit() {} }).ambient.cats;
      catPos(c[0]!, c[1]!, c[2]!, c[3]!, c[4]!, POS);
      const ring: HazardDef = { type: 'dog', x: POS.x, y: POS.y, rMin: 160, rMax: 200, period: 2, phase: 0 };
      checkCats(birch, out, undefined, () => [ring]);
      expect(out.problems.some((p) => p.includes('suspicion rose'))).toBe(true);
    });

    it('catches a cat drawn with a tell ring', () => {
      const out: CatCheck = { cats: 0, problems: [] };
      checkCats(birch, out, (scene) => {
        const cat = findAll(draw(scene), (o) => o.label === CAT_CRITTER)[0]!;
        cat.addChild(new Graphics().circle(0, 0, 170).stroke({ color: C.amber, width: 3 }));
      });
      expect(out.problems.some((p) => p.includes('tell colour'))).toBe(true);
      expect(out.problems.some((p) => p.includes('a ring?'))).toBe(true);
    });

    it('catches a bubble cut short of its read time, and a silent cat', () => {
      const out: CatCheck = { cats: 0, problems: [] };
      checkCats(birch, out, (scene) => {
        (scene.ambient as unknown as { sayFor: number }).sayFor = 1;
        (scene.ctx as { audio: Audio }).audio = new Recorder(['mrrp']);
      });
      expect(out.problems.some((p) => p.includes('under readSeconds()'))).toBe(true);
      expect(out.problems.some((p) => p.includes('mrrps on noticing'))).toBe(true);
    });

    it('catches a dog that does not bark', () => {
      const out: AnimalCheck = { animals: 0, problems: [] };
      checkDeepDog(dogLevel, 0, true, out, ['bark']);
      const tut = LEVELS.find((l) => !isDeep(l)) as TutorialLevelDef;
      checkTutorialDog(tut, 0, out, ['bark']);
      expect(out.problems.filter((p) => p.includes('no bark')).length).toBe(2);
    });

    it('catches the old rule: only the detector that saw the saucer first barks (L11 desk dog under the spotter)', () => {
      const proto = HazardField.prototype;
      const { barks, barkingDog } = proto;
      const lit = new Float64Array(64);
      try {
        proto.barks = () => false;
        proto.barkingDog = function (this: HazardField, x: number, y: number): number {
          const c = this.detect(x, y, lit);
          return c >= 0 && this.defs[c]!.type === 'dog' ? c : -1;
        };
        for (const level of LEVELS.filter(isDeep)) {
          const dogs = level.map.hazards.filter((h) => h.type === 'dog').length;
          for (let k = 0; k < dogs; k++) {
            const alone: AnimalCheck = { animals: 0, problems: [] };
            const shipped: AnimalCheck = { animals: 0, problems: [] };
            checkDeepDog(level, k, true, alone);
            checkDeepDog(level, k, false, shipped);
            expect(alone.problems, `${level.id} dog ${k} alone`).toEqual([]);
            if (level.id === 'level11') expect(shipped.problems.some((p) => p.includes('no bark'))).toBe(true);
          }
        }
      } finally {
        proto.barks = barks;
        proto.barkingDog = barkingDog;
      }
    });
  });
});
