// One engine per phase (user, 2026-11-28, hard rule): "Merge them into one engine and a hard rule to not duplicate
// engines, add to the existing engine if extra elements or gameplay needs something." (docs/REGRESSIONS.md E25,
// docs/ENGINE-MERGE.md.)
//
// Fixes kept landing in one engine only: the cream rim was missing in the tutorial rooms, the tutorial flight's route
// pills ignore Zib's bubble (F16), the trophy-hunt marker lives in both flight views. So each phase of play has one
// scene, one view, one simulation and one report builder. A level that needs new gameplay extends that engine with
// level data or a module the engine calls; it never gets a scene, view or simulation of its own.
//
// How the phases are found, from the code itself:
// - phase names: every `scenes.go('<name>', …)` in src/ maps to a phase in PHASE_OF ('choice' is what happens after a
//   room fails or is abandoned; the retired 'abort' stays listed in that phase, so routing it again is a second name);
// - scenes: the `Scene` classes and `create…Scene` factories each `scenes.go` builds, or, when no route builds them,
//   a phase word in the name (a second flight scene that nobody routes yet still counts);
// - views: the `SceneView` classes a phase scene builds through its `ViewSlot`, or a phase word in the name;
// - simulations: the `…Sim` / `…Simulation` classes a phase scene constructs (a part another simulation builds, like
//   InteriorSimulation, is not a second engine), or a phase word in the name;
// - report models and run outcomes: exported functions returning `ReportModel` / `RunOutcome`;
// - level shapes: interfaces extending `LevelBase`.
// A wrapper scene (it takes an `inner` scene and runs `this.inner.update`) dresses the phase's one engine, like the
// deep shift clock over a room; it and the views it builds are not a second engine.
//
// The tutorial engine (L1, L2) is still waiting to be merged: its modules sit in PENDING_ENGINE, which only shrinks.
import { describe, expect, it } from 'vitest';

const RAW = import.meta.glob('../src/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

type Phase = 'loading' | 'title' | 'workorders' | 'upgrades' | 'bay' | 'options' | 'trophies' | 'memo' | 'film' | 'field-check'
  | 'flight' | 'room' | 'room-choice' | 'report' | 'level';
type Role = 'scene-name' | 'scene' | 'view' | 'sim' | 'model' | 'outcome' | 'shape';

/** Every SceneManager name in the game and the phase it plays. A new name must be placed here. */
const PHASE_OF: Readonly<Record<string, Phase>> = {
  loading: 'loading', title: 'title', workorders: 'workorders', upgrades: 'upgrades', trophies: 'trophies',
  // menus from the helpers economy (docs/GDD-15): the Saucer Bay and Options
  bay: 'bay', options: 'options',
  memo: 'memo', film: 'film', 'field-check': 'field-check',
  flight: 'flight', abduct: 'room', report: 'report',
  choice: 'room-choice',
  // retired by docs/ENGINE-MERGE.md G1 (the training rooms' own choice screen): a route to it is a second name
  abort: 'room-choice',
};

/** Unrouted classes are placed by a phase word in their name. */
const NAME_PHASE: readonly (readonly [RegExp, Phase])[] = [
  [/Flight/, 'flight'], [/Abduct/, 'room'], [/Report/, 'report'], [/Abort|Choice/, 'room-choice'],
];

/** The one engine of each phase with more than a menu: what everything else merges into. */
const ENGINE: Readonly<Partial<Record<`${Phase}/${Role}`, string>>> = {
  'flight/scene-name': 'flight',
  'flight/scene': 'DeepFlightScene',
  'flight/view': 'DeepFlightView',
  'flight/sim': 'DeepFlightSim',
  'room/scene-name': 'abduct',
  'room/scene': 'createAbductScene',
  'room/view': 'DeepAbductView',
  'room/sim': 'AbductSimulation',
  'room-choice/scene-name': 'choice',
  'room-choice/scene': 'DeepChoiceScene',
  'room-choice/view': 'DeepChoiceView',
  'report/scene-name': 'report',
  'report/scene': 'ReportScene',
  'report/view': 'ReportView',
  'report/model': 'deepReport',
  'report/outcome': 'applyDeepRun',
  'level/shape': 'DeepLevelDef',
};

interface Pending {
  phase: Phase;
  role: Role;
  name: string;
  /** Path under src/ ('' for a scene name). */
  file: string;
  /** The unit of docs/ENGINE-MERGE.md that deletes it. */
  unit: string;
}

/**
 * The tutorial engine (L1 Farmer Doyle, L2 Larry's laundry), still waiting to be merged into the engine above.
 * Only shrinks: an entry whose module is gone fails until it is taken off; nothing new may be added.
 */
const PENDING_ENGINE: readonly Pending[] = [
  { phase: 'room', role: 'view', name: 'AbductView', file: 'abduct/draw.ts', unit: 'A4' },
  { phase: 'flight', role: 'scene', name: 'FlightScene', file: 'flight/scene.ts', unit: 'F7' },
  { phase: 'flight', role: 'view', name: 'TutorialFlightView', file: 'flight/views/tutorial.ts', unit: 'F7' },
  { phase: 'level', role: 'shape', name: 'TutorialLevelDef', file: 'levels/types.ts', unit: 'G2' },
];

interface Found {
  phase: Phase;
  role: Role;
  name: string;
  file: string;
  /** How it was placed in its phase. */
  by: string;
}

/** Source without comments (strings kept). */
function code(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
}

/** Index just past the `)` that closes the `(` at `open`, skipping string and template contents. */
function closeParen(src: string, open: number): number {
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    const c = src[i]!;
    if (c === '\'' || c === '"' || c === '`') {
      for (i++; i < src.length && src[i] !== c; i++) if (src[i] === '\\') i++;
      continue;
    }
    if (c === '(') depth++;
    else if (c === ')' && --depth === 0) return i + 1;
  }
  return src.length;
}

/** `text` with every nested `scenes.go(…)` call cut out. */
function withoutNestedRoutes(text: string): string {
  let out = '';
  let at = 0;
  for (const m of text.matchAll(/\bscenes\.go\(/g)) {
    if (m.index! < at) continue;
    out += text.slice(at, m.index);
    at = closeParen(text, m.index! + m[0].length - 1);
  }
  return out + text.slice(at);
}

/** Top-level class and function declarations, by position. */
function declarations(src: string): { name: string; at: number }[] {
  return [...src.matchAll(/^(?:export\s+)?(?:abstract\s+)?(?:class|function)\s+(\w+)/gm)].map(m => ({ name: m[1]!, at: m.index! }));
}

/** The top-level class or function a position in the source sits in. */
function ownerAt(decls: readonly { name: string; at: number }[], at: number): string | undefined {
  let owner: string | undefined;
  for (const d of decls) if (d.at <= at) owner = d.name;
  return owner;
}

function namePhase(name: string): Phase | undefined {
  return NAME_PHASE.find(([re]) => re.test(name))?.[1];
}

/** Every engine module the sources hold, placed in its phase and role, plus what needs placing. */
export function inventory(raw: Readonly<Record<string, string>>): { found: Found[]; unplaced: string[] } {
  const files = Object.entries(raw).map(([p, src]) => ({ file: p.replace(/^\.\.\/src\//, ''), src: code(src) }));
  const found: Found[] = [];
  const unplaced: string[] = [];
  const scenes = new Map<string, string>();
  const wrappers = new Set<string>();
  const views = new Map<string, string>();
  const sims = new Map<string, string>();
  for (const { file, src } of files) {
    for (const m of src.matchAll(/class\s+(\w+)[^{]*\bimplements\b([^{]*)\{/g)) {
      const iface = m[2]!;
      if (/\bScene\b/.test(iface)) scenes.set(m[1]!, file);
      if (/\bSceneView\b/.test(iface)) views.set(m[1]!, file);
    }
    for (const m of src.matchAll(/^export\s+function\s+(create\w*Scene)\s*\(/gm)) scenes.set(m[1]!, file);
    for (const m of src.matchAll(/class\s+(\w+(?:Sim|Simulation))\b/g)) sims.set(m[1]!, file);
    for (const m of src.matchAll(/^export\s+function\s+(\w+)\s*\(/gm)) {
      const ret = /^\s*:\s*(ReportModel|RunOutcome)\b/.exec(src.slice(closeParen(src, m.index! + m[0].length - 1)));
      if (ret) found.push({ phase: 'report', role: ret[1] === 'ReportModel' ? 'model' : 'outcome', name: m[1]!, file, by: 'return type' });
    }
    for (const m of src.matchAll(/interface\s+(\w+)\s+extends\s+LevelBase\b/g)) {
      found.push({ phase: 'level', role: 'shape', name: m[1]!, file, by: 'extends LevelBase' });
    }
  }
  // a wrapper dresses the phase's engine: it takes an inner scene and runs it
  for (const { src } of files) {
    for (const d of declarations(src)) {
      if (!scenes.has(d.name)) continue;
      const end = src.indexOf('\n}', d.at);
      const body = src.slice(d.at, end < 0 ? undefined : end);
      if (/\binner\s*:/.test(body) && /this\.inner\.update\(/.test(body)) wrappers.add(d.name);
    }
  }

  // routes: what each scenes.go builds
  const scenePhase = new Map<string, { phase: Phase; by: string }>();
  for (const { file, src } of files) {
    for (const m of src.matchAll(/\bscenes\.go\(\s*(['"`])([\w-]+)\1/g)) {
      const name = m[2]!;
      const phase = PHASE_OF[name];
      if (!phase) {
        unplaced.push(`${file}: scene name '${name}' has no phase in PHASE_OF`);
        continue;
      }
      if (!found.some(f => f.role === 'scene-name' && f.name === name)) found.push({ phase, role: 'scene-name', name, file: '', by: 'SceneManager name' });
      const call = withoutNestedRoutes(src.slice(m.index! + 'scenes.go('.length, closeParen(src, m.index! + 'scenes.go'.length) - 1));
      for (const n of call.matchAll(/\bnew\s+(\w+)\s*\(|\b(create\w*Scene)\s*\(/g)) {
        const cls = n[1] ?? n[2]!;
        if (!scenes.has(cls) || wrappers.has(cls)) continue;
        const prev = scenePhase.get(cls);
        if (prev && prev.phase !== phase) unplaced.push(`${cls} is built for two phases (${prev.phase}, ${phase})`);
        scenePhase.set(cls, { phase, by: `scenes.go('${name}')` });
      }
    }
  }
  for (const [cls, file] of scenes) {
    if (wrappers.has(cls)) continue;
    const routed = scenePhase.get(cls);
    const phase = routed?.phase ?? namePhase(cls);
    if (!phase) continue;
    if (!routed) scenePhase.set(cls, { phase, by: 'name' });
    found.push({ phase, role: 'scene', name: cls, file, by: routed?.by ?? 'name' });
  }

  // views a scene builds through its ViewSlot, and simulations a scene constructs
  const viewPhase = new Map<string, { phase?: Phase; by: string }>();
  const simPhase = new Map<string, { phase?: Phase; by: string }>();
  for (const { src } of files) {
    const decls = declarations(src);
    for (const m of src.matchAll(/new\s+ViewSlot\s*\(/g)) {
      const owner = ownerAt(decls, m.index!);
      if (!owner || !scenes.has(owner)) continue;
      const slot = src.slice(m.index!, closeParen(src, m.index! + m[0].length - 1));
      for (const n of slot.matchAll(/\bnew\s+(\w+)\s*\(/g)) {
        if (n[1] === 'ViewSlot' || !views.has(n[1]!)) continue;
        viewPhase.set(n[1]!, wrappers.has(owner) ? { by: `wrapper ${owner}` } : { phase: scenePhase.get(owner)?.phase, by: `ViewSlot of ${owner}` });
      }
    }
    for (const m of src.matchAll(/\bnew\s+(\w+(?:Sim|Simulation))\s*\(/g)) {
      const owner = ownerAt(decls, m.index!);
      if (!owner || !sims.has(m[1]!)) continue;
      if (scenes.has(owner) && !wrappers.has(owner)) simPhase.set(m[1]!, { phase: scenePhase.get(owner)?.phase, by: `built by ${owner}` });
      else if (!simPhase.has(m[1]!)) simPhase.set(m[1]!, { by: `part of ${owner}` });
    }
  }
  for (const [kind, all, placed] of [['view', views, viewPhase], ['sim', sims, simPhase]] as const) {
    for (const [cls, file] of all) {
      const at = placed.get(cls);
      const phase = at ? at.phase : namePhase(cls);
      if (phase) found.push({ phase, role: kind, name: cls, file, by: at?.by ?? 'name' });
    }
  }
  return { found, unplaced };
}

/** What breaks the one-engine rule. */
export function problems(raw: Readonly<Record<string, string>>, pending: readonly Pending[] = PENDING_ENGINE): string[] {
  const { found, unplaced } = inventory(raw);
  const out = [...unplaced];
  const groups = new Map<string, Found[]>();
  for (const f of found) {
    const key = `${f.phase}/${f.role}`;
    groups.set(key, [...(groups.get(key) ?? []), f]);
  }
  const isPending = (f: Found): boolean => pending.some(p => p.phase === f.phase && p.role === f.role && p.name === f.name && p.file === f.file);
  for (const [key, members] of groups) {
    const live = members.filter(f => !isPending(f));
    const engine = ENGINE[key as keyof typeof ENGINE];
    if (live.length > 1) {
      out.push(`${key}: ${live.map(f => `${f.name} (${f.file || 'scene name'}, ${f.by})`).join(', ')} — one engine per phase: ` +
        `extend ${engine ?? live[0]!.name} with data or a module instead (docs/ENGINE-MERGE.md)`);
    }
    if (engine && live.length === 1 && live[0]!.name !== engine) out.push(`${key}: the engine is ${engine}, found ${live[0]!.name}`);
  }
  for (const [key, engine] of Object.entries(ENGINE)) {
    if (!groups.get(key)?.some(f => f.name === engine)) out.push(`${key}: the engine ${engine} is missing (update ENGINE if it was renamed)`);
  }
  for (const p of pending) {
    const at = found.find(f => f.phase === p.phase && f.role === p.role && f.name === p.name && f.file === p.file);
    if (!at) out.push(`PENDING_ENGINE: ${p.name} (${p.phase}/${p.role}, ${p.file || 'scene name'}) is gone: take it off the list`);
  }
  return out;
}

describe('one engine per phase (E25)', () => {
  it('scans the whole game', () => {
    const { found } = inventory(RAW);
    expect(Object.keys(RAW).length).toBeGreaterThan(100);
    for (const engine of Object.values(ENGINE)) expect(found.map(f => f.name)).toContain(engine);
  });

  it('every phase has one scene, view, simulation and report builder (the tutorial engine waits in PENDING_ENGINE)', () => {
    expect(problems(RAW)).toEqual([]);
  });

  it('PENDING_ENGINE only names the tutorial engine, once each, with the unit that removes it', () => {
    const keys = PENDING_ENGINE.map(p => `${p.phase}/${p.role}/${p.name}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const p of PENDING_ENGINE) {
      expect(p.unit, p.name).toMatch(/^[RAFG]\d$/);
      expect(Object.values(ENGINE), p.name).not.toContain(p.name);
    }
    expect(PENDING_ENGINE.length).toBeLessThanOrEqual(4);
  });

  describe('mutation checks', () => {
    it('a second flight scene file fails, routed or not', () => {
      const fake = 'import type { Scene } from "../contracts";\nimport { ViewSlot } from "../core/gfx/scene";\n' +
        'export class RocketFlightScene implements Scene {\n  private readonly look = new ViewSlot(() => new RocketFlightView(this));\n' +
        '  update(dt: number): void {}\n  get view() { return this.look.get().root; }\n  render(): void {}\n}\n' +
        'class RocketFlightView implements SceneView {\n  readonly root = null;\n  sync(): void {}\n}\n';
      const bad = problems({ ...RAW, '../src/flight/rocket-scene.ts': fake });
      expect(bad.some(p => p.startsWith('flight/scene:') && p.includes('RocketFlightScene'))).toBe(true);
      expect(bad.some(p => p.startsWith('flight/view:') && p.includes('RocketFlightView'))).toBe(true);
    });

    it('a scene with no phase word that a route builds for the flight fails', () => {
      const game = RAW['../src/core/game.ts']!;
      const fake = 'export class ArcadeMode implements Scene {\n  update(dt: number): void {}\n  render(): void {}\n}\n';
      const routed = `${game}\nfunction arcade(this: Game) { this.scenes.go('flight', () => new ArcadeMode()); }\n`;
      const bad = problems({ ...RAW, '../src/core/game.ts': routed, '../src/levels/arcade.ts': fake });
      expect(bad.some(p => p.startsWith('flight/scene:') && p.includes('ArcadeMode'))).toBe(true);
    });

    it('a second room simulation built by the room scene fails; a part of the simulation does not', () => {
      const index = RAW['../src/abduct/index.ts']!;
      const sim = 'export class RagdollRoomSim {}\n';
      const extra = index.replace('const simulation = new AbductSimulation(', 'const other = new RagdollRoomSim();\n  const simulation = new AbductSimulation(');
      expect(extra).not.toBe(index);
      const bad = problems({ ...RAW, '../src/abduct/index.ts': extra, '../src/abduct/room-sim.ts': sim });
      expect(bad.some(p => p.startsWith('room/sim:') && p.includes('RagdollRoomSim'))).toBe(true);
      // InteriorSimulation is built by AbductSimulation, not by a scene: one engine
      expect(inventory(RAW).found.some(f => f.name === 'InteriorSimulation')).toBe(false);
    });

    it('a new scene name with no phase fails, and so does a second name for a phase', () => {
      const game = RAW['../src/core/game.ts']!;
      const unknown = problems({ ...RAW, '../src/core/game.ts': `${game}\nfunction x(this: Game) { this.scenes.go('flight2', () => new TitleScene(this)); }\n` });
      expect(unknown.some(p => p.includes("'flight2' has no phase"))).toBe(true);
      const alias = problems({ ...RAW, '../src/core/game.ts': `${game}\nfunction y(this: Game) { this.scenes.go('abort', () => new TitleScene(this)); }\n` });
      expect(alias.some(p => p.startsWith('room-choice/scene-name:') && p.includes('abort'))).toBe(true);
    });

    it('a second room-choice screen fails, routed or not (G1 merged the training one)', () => {
      const fake = 'import type { Scene } from "../contracts";\nimport { ViewSlot } from "../core/gfx/scene";\n' +
        'export class AbortScene implements Scene {\n  private readonly look = new ViewSlot(() => new AbortView(this));\n' +
        '  update(dt: number): void {}\n  get view() { return this.look.get().root; }\n  render(): void {}\n}\n' +
        'class AbortView implements SceneView {\n  readonly root = null;\n  sync(): void {}\n}\n';
      const bad = problems({ ...RAW, '../src/ui/abort.ts': fake });
      expect(bad.some(p => p.startsWith('room-choice/scene:') && p.includes('AbortScene'))).toBe(true);
      expect(bad.some(p => p.startsWith('room-choice/view:') && p.includes('AbortView'))).toBe(true);
    });

    it('a second report builder fails', () => {
      const report = RAW['../src/ui/report.ts']!;
      const bad = problems({ ...RAW, '../src/ui/report.ts': `${report}\nexport function arcadeReport(run: DeepRun): ReportModel { return deepReport(run, null!); }\n` });
      expect(bad.some(p => p.startsWith('report/model:') && p.includes('arcadeReport'))).toBe(true);
    });

    it('a pending module that is gone but still listed fails (the list only shrinks)', () => {
      const draw = RAW['../src/abduct/draw.ts']!;
      const merged = draw.replace(/export class AbductView implements SceneView/, 'export class RetiredRoomPainter');
      expect(merged).not.toBe(draw);
      const bad = problems({ ...RAW, '../src/abduct/draw.ts': merged });
      expect(bad).toContain('PENDING_ENGINE: AbductView (room/view, abduct/draw.ts) is gone: take it off the list');
    });

    it('taking a live duplicate off the list fails', () => {
      const bad = problems(RAW, PENDING_ENGINE.filter(p => p.name !== 'FlightScene'));
      expect(bad.some(p => p.startsWith('flight/scene:') && p.includes('FlightScene'))).toBe(true);
    });

    it('a wrapper around the room engine is not a second engine', () => {
      const { found } = inventory(RAW);
      for (const name of ['DeepAbductScene', 'FieldCheckAbduction', 'DeepShiftView', 'FieldCheckRoomView']) {
        expect(found.some(f => f.name === name), name).toBe(false);
      }
    });
  });
});
