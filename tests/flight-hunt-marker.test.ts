// The trophy hunt's marker on the flight map (docs/REGRESSIONS.md F19; user, 2026-11-28, with a capture of the L1 farm:
// "when trying to get a missing item just the stars are not very good [...] better sparkles and also have an icon of
// the object we are after by the access spot"). The old marker was three 16 px white stars round the entry ring.
//
// Builds the real flight view headless (tests/pixi-headless.ts) for every room in ROOMS, as "Go get it" opens it on that
// room's level, and for every level's town pickup, in English and French, and checks:
// - a souvenir hunt shows a badge beside the ring with that souvenir's picture, at the size `huntIconSize` gives: the
//   room item's art (its file is in public/art and in the manifest) and, with the art missing, its own painted fallback;
// - the glints and the badge are painted in the sparkle palette only: no amber, no red (the tell language);
// - the badge sits in the HUNT_MARKER layer, drawn under every detector tell it meets, and clear of the ring's lock arc;
// - at the launch frame the badge overlaps no route pill, no HUD box, not the top bar and not Zib's speech bubble;
// - with the saucer parked on the ring and at four spots round it, every rendered frame, the badge overlaps no shown
//   route pill (the badge is an obstacle for `EntryLabels`, as Zib's bubble is);
// - the glints twinkle (each one comes and goes, at more than one place), and with reduced motion nothing moves and
//   every glint shows;
// - a town-pickup hunt glitters on the pickup's own lock-ring circle, with no badge (the pickup is its own picture).
// The mutation checks put an amber fringe on the glint, drop the icon, lift the badge above the tells and switch the
// badge's pill obstacle off; each must fail.
import './pixi-headless';
import { Container, Sprite, type ContainerChild } from 'pixi.js';
import { afterAll, describe, expect, it } from 'vitest';
import { ROOMS } from '../src/abduct/rooms';
import { ART } from '../src/art-manifest';
import type { GameContext, RoomId } from '../src/contracts';
import { GLOW } from '../src/core/fx';
import { glowTexture } from '../src/core/gfx/glow';
import { GLINT_SIZE, SPARKLE_RGB, glintTexture, paintGlint } from '../src/core/gfx/sparkle';
import { DeepFlightScene } from '../src/flight/deep-scene';
import { HUNT_BADGE, huntMark, trophyHunt, type HuntMark, type HuntTarget } from '../src/flight/hunt';
import { pickupRingR } from '../src/flight/pickup-look';
import { PICKUP_SIZE } from '../src/flight/pickup-rig';
import { FlightScene } from '../src/flight/scene';
import { RING_R } from '../src/flight/sim';
import { DETECTOR_TELLS, ROUTE_PILLS } from '../src/flight/views/craft';
import { DeepFlightHud } from '../src/flight/views/deep-hud';
import { HUNT_BADGE_LABEL, HUNT_ICON, HUNT_MARKER, HUNT_SPARKLES, HuntMarker, huntIconSize, paintHuntBadge } from '../src/flight/views/hunt-marker';
import { FLIGHT_PLAYER, ZIB_BUBBLE } from '../src/flight/views/overlays';
import { getLang, LANGS, setLang } from '../src/i18n';
import { LEVELS, levelRooms } from '../src/levels/levels';
import { DeepRun } from '../src/levels/run';
import type { DeepLevelDef, LevelDef, TutorialLevelDef } from '../src/levels/types';
import { HUD_ROW } from '../src/ui/hud';
import { buildTownCatalog, buildTrophyCatalog } from '../src/ui/trophy-data';
import { paintTrophyFallback, trophyArtTexture } from '../src/ui/views/trophy-art';

declare const process: { stdout: { write(s: string): void } };
const DT = 1 / 60;
const VIEW = { x: 0, y: 0, w: 540, h: 960 };
const ASSETS = { get: () => undefined };
/** Every art file the game ships (the hunt's picture must be one of them). */
const ART_FILES = new Set(Object.keys(import.meta.glob('../public/art/**/*.svg')).map((path) => path.replace('../public/art/', '').replace(/\.svg$/, '')));

interface Rect { x: number; y: number; w: number; h: number }

function context(hunt: HuntTarget, reducedMotion: boolean): GameContext {
  return {
    pointer: { x: 270, y: 480, down: false, pressed: false, released: false },
    assets: ASSETS, audio: { sfx() {}, speak() {}, hush() {} } as never, upgrades: new Set(),
    reducedMotion, tutorial: false, time: 0, hunt,
  };
}

type Flight = FlightScene | DeepFlightScene;

function flight(level: LevelDef, hunt: HuntTarget, reducedMotion = false): { scene: Flight; ctx: GameContext } {
  const ctx = context(hunt, reducedMotion);
  const callbacks = { onLocked() {}, onSunrise() {}, onQuotaMet() {}, onQuit() {} };
  const scene = level.kind === 'deep'
    ? new DeepFlightScene({ ctx, level, run: new DeepRun(level as DeepLevelDef, LEVELS.indexOf(level)), ...callbacks })
    : new FlightScene({ ctx, level: level as TutorialLevelDef, spotted: 0, ...callbacks });
  return { scene, ctx };
}

const shown = (o: ContainerChild): boolean => {
  for (let c: Container | null = o as Container; c; c = c.parent) if (!c.visible || c.alpha <= 0.01 || c.renderable === false) return false;
  return true;
};

const meet = (a: Rect, b: Rect): boolean => a.w > 0 && a.h > 0 && b.w > 0 && b.h > 0 &&
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

function bounds(o: ContainerChild): Rect {
  const b = o.getBounds();
  return { x: b.x, y: b.y, w: b.width, h: b.height };
}

function find(o: Container, label: string): Container | null {
  if (o.label === label) return o;
  for (const c of o.children) {
    const hit = find(c as Container, label);
    if (hit) return hit;
  }
  return null;
}

function findAll(o: Container, label: string, out: Container[] = []): Container[] {
  if (o.label === label) out.push(o);
  for (const c of o.children) findAll(c as Container, label, out);
  return out;
}

/** The badge's disc on screen (its plate also carries a drop shadow, which may touch what the disc may not). */
function badgeDisc(badge: Container): Rect {
  const p = badge.getGlobalPosition();
  const k = badge.worldTransform.a;
  const r = HUNT_BADGE.r * k;
  return { x: p.x - r, y: p.y - r, w: 2 * r, h: 2 * r };
}

/** Every colour a painter uses, through a 2D context that records fill and stroke styles and gradient stops. */
function paintedColours(paint: (g: CanvasRenderingContext2D) => void): { colours: string[]; draws: number } {
  const colours: string[] = [];
  let draws = 0;
  const gradient = { addColorStop: (_at: number, colour: string): void => void colours.push(colour) };
  const g = new Proxy<Record<string | symbol, unknown>>({}, {
    get: (t, k) => {
      if (k in t) return t[k];
      if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => gradient;
      if (k === 'fill' || k === 'stroke' || k === 'fillRect' || k === 'strokeRect' || k === 'fillText' || k === 'drawImage') return () => void draws++;
      if (k === 'measureText') return () => ({ width: 10 });
      return typeof k === 'string' && /^[a-z]/.test(k) ? () => undefined : undefined;
    },
    set: (t, k, v) => {
      if ((k === 'fillStyle' || k === 'strokeStyle') && typeof v === 'string') colours.push(v);
      t[k] = v;
      return true;
    },
  });
  paint(g as unknown as CanvasRenderingContext2D);
  return { colours, draws };
}

/** r, g, b (0 … 255) of a CSS colour as the game writes them: #rgb, #rrggbb, rgb() or rgba(). */
function rgbOf(colour: string): [number, number, number] | null {
  const hex = colour.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)?.[1];
  if (hex) {
    const full = hex.length === 3 ? hex.replace(/./g, '$&$&') : hex;
    return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)];
  }
  const m = colour.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

/**
 * Whether a colour reads as amber (about to happen) or red (it has you): a warm hue (pink-red through orange to
 * yellow) with real saturation. White, paper, ink and mint are not.
 */
function warm(colour: string): boolean {
  const rgb = rgbOf(colour);
  if (!rgb) return true; // a colour this check cannot read is not allowed in a sparkle
  const [r, g, b] = rgb;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  if (max === 0 || (max - min) / max < 0.2) return false;
  const d = max - min;
  const hue = (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60;
  return hue >= 320 || hue <= 75;
}

/** Problems with the colours of the hunt marker's own paint (the glint and the badge). */
function paletteProblems(): string[] {
  const bad: string[] = [];
  const glint = paintedColours((g) => paintGlint(g, GLINT_SIZE));
  const badge = paintedColours(paintHuntBadge);
  if (glint.draws < 3) bad.push('the glint painter drew nothing');
  if (badge.draws < 4) bad.push('the badge painter drew nothing');
  for (const colour of glint.colours) if (warm(colour)) bad.push(`the glint is painted with ${colour} (amber or red)`);
  for (const colour of badge.colours) if (warm(colour)) bad.push(`the badge is painted with ${colour} (amber or red)`);
  return bad;
}

interface Hunt { label: string; level: LevelDef; target: HuntTarget }

/** Every hunt "Go get it" can start: each room's souvenir on that room's level, and each level's town pickup. */
function everyHunt(): Hunt[] {
  const hunts: Hunt[] = [];
  for (const room of Object.keys(ROOMS) as RoomId[]) {
    const level = LEVELS.find((l) => levelRooms(l).includes(room));
    if (!level) continue;
    hunts.push({ label: room, level, target: { kind: 'souvenir', room, itemId: ROOMS[room].item.name } });
  }
  for (const level of LEVELS) {
    const pickup = level.map.collectible;
    if (pickup) hunts.push({ label: `${level.id} ${pickup.id}`, level, target: { kind: 'town', id: pickup.id } });
  }
  return hunts;
}

interface Stats { launchOnScreen: number; pillFrames: number; frames: number }
interface Tamper {
  /** Changes the built view before the first frame. */
  view?: (view: Container) => void;
  /** Changes the hunt's mark (the scene's own object) before the view is built. */
  mark?: (mark: HuntMark, level: LevelDef, hunt: HuntTarget) => void;
}

/** Shown route pills on screen this frame. */
function pillBoxes(view: Container): Rect[] {
  const layer = find(view, ROUTE_PILLS);
  if (!layer) throw new Error('no route-pill layer');
  const out: Rect[] = [];
  for (const root of layer.children) {
    const pill = root.children[0];
    if (!pill || !shown(pill)) continue;
    const b = bounds(pill);
    if (meet(b, VIEW)) out.push(b);
  }
  return out;
}

/** Shown detector tells drawn before (under) `mark` in the tree that meet `box`. */
function tellsUnder(view: Container, mark: Container, box: Rect): number {
  let k = 0;
  let at = -1;
  const tells: { o: ContainerChild; k: number }[] = [];
  const walk = (o: ContainerChild, inTells: boolean): void => {
    const here = k++;
    if (o === mark) at = here;
    const tell = inTells || o.label === DETECTOR_TELLS;
    if (tell && o.children.length === 0 && shown(o)) tells.push({ o, k: here });
    for (const c of o.children) walk(c, tell);
  };
  walk(view, false);
  return tells.filter((t) => t.k < at && meet(bounds(t.o), box)).length;
}

/** Puts the saucer at world (x, y), stopped and unseen, for the frames that follow. */
function park(scene: Flight, x: number, y: number): void {
  if (scene instanceof DeepFlightScene) scene.sim.place(x, y, 3);
  else {
    Object.assign(scene.saucer, { x, y, vx: 0, vy: 0, stun: 0 });
    scene.sus.value = 0;
  }
}

/** Problems of one hunt's marker in the current language. */
function checkHunt(hunt: Hunt, stats: Stats, tamper: Tamper = {}): string[] {
  const bad: string[] = [];
  const at = `${getLang()} ${hunt.label}`;
  const { scene, ctx } = flight(hunt.level, hunt.target);
  const mark = scene.huntMark;
  if (!mark) return [`${at}: no hunt mark`];
  tamper.mark?.(mark, hunt.level, hunt.target);
  const view = scene.view;
  tamper.view?.(view);
  const layer = find(view, HUNT_MARKER);
  const sparkles = find(view, HUNT_SPARKLES);
  if (!layer || !sparkles) return [`${at}: the view has no hunt marker`];
  const badge = find(layer, HUNT_BADGE_LABEL);
  const glints = sparkles.children.flatMap((c) => c instanceof Sprite ? [c] : (c.children.filter((g) => g instanceof Sprite) as Sprite[]));
  if (glints.length < 5) bad.push(`${at}: only ${glints.length} glints`);
  for (const g of glints) {
    if (g.texture !== glintTexture()) bad.push(`${at}: a glint that is not the sparkle kit's texture`);
    if (g.tint !== 0xffffff) bad.push(`${at}: a glint tinted #${g.tint.toString(16)}`);
  }
  const halo = layer.children.find((c) => c instanceof Sprite) as Sprite | undefined;
  if (halo?.texture !== glowTexture(GLOW.mint) || halo.tint !== 0xffffff) bad.push(`${at}: the halo is not the mint glow`);

  // the layers: the marker under every detector layer, the glints under the player
  const siblings = layer.parent!.children;
  const tells = siblings.filter((c) => c.label === DETECTOR_TELLS);
  if (!tells.length) bad.push(`${at}: no detector layer beside the hunt marker`);
  if (tells.some((t) => siblings.indexOf(t) < siblings.indexOf(layer))) bad.push(`${at}: the hunt badge is drawn above a detector layer`);
  const players = findAll(view, FLIGHT_PLAYER);
  if (!players.length || players.some((p) => p.parent === sparkles.parent && p.parent!.children.indexOf(p) < p.parent!.children.indexOf(sparkles)))
    bad.push(`${at}: the glints are drawn above the saucer`);

  if (hunt.target.kind === 'town') {
    if (badge) bad.push(`${at}: a town pickup's hunt shows a badge (the pickup is its own picture)`);
    const [w, h] = PICKUP_SIZE[hunt.target.id];
    if (mark.r !== pickupRingR(w, h)) bad.push(`${at}: the glints are not on the pickup's lock-ring circle`);
  } else {
    const room = ROOMS[hunt.target.room];
    const art = room.item.sprite;
    if (room.item.name !== hunt.target.itemId) bad.push(`${at}: the room holds ${room.item.name}, not ${hunt.target.itemId}`);
    const icon = badge ? find(badge, HUNT_ICON) as Sprite | null : null;
    if (!badge || !icon) bad.push(`${at}: no badge with the souvenir's picture`);
    else {
      const size = { w: 0, h: 0 };
      huntIconSize(art.w, art.h, size);
      if (icon.texture !== trophyArtTexture(ASSETS, art.key, size.w, size.h)) bad.push(`${at}: the badge does not show ${art.key}`);
      if (Math.abs(icon.width - size.w) > 0.5 || Math.abs(icon.height - size.h) > 0.5) bad.push(`${at}: the picture is ${icon.width} × ${icon.height}, not ${size.w} × ${size.h}`);
      // it reads at 1×: the longer side at least 60 px (41 CSS px on a 375 px phone), all of it on the disc
      if (Math.max(size.w, size.h) < 60) bad.push(`${at}: ${art.key} is only ${size.w} × ${size.h} on the badge`);
      if (Math.hypot(size.w, size.h) / 2 > HUNT_BADGE.r + 0.75) bad.push(`${at}: ${art.key} at ${size.w} × ${size.h} reaches past the badge`);
      if (Math.abs(size.w / size.h - art.w / art.h) > 0.05 * (art.w / art.h)) bad.push(`${at}: ${art.key} is stretched on the badge`);
    }
    if (!ART_FILES.has(art.key) || !ART[art.key]) bad.push(`${at}: no art file or manifest entry for ${art.key}`);
    const fallback = paintedColours((g) => paintTrophyFallback(g, art.key, 80, 80));
    if (fallback.draws < 1) bad.push(`${at}: the fallback of ${art.key} draws nothing`);
    if (Math.hypot(mark.dx, mark.dy) - HUNT_BADGE.r < RING_R + 15) bad.push(`${at}: the badge covers the ring's lock arc`);
  }

  // the launch frame
  ctx.time += DT;
  scene.update(DT);
  scene.render();
  const spot = scene.huntPosition;
  if (!spot) return [...bad, `${at}: nothing to mark at the launch`];
  if (badge && shown(badge) && meet(badgeDisc(badge), VIEW)) {
    stats.launchOnScreen++;
    const disc = badgeDisc(badge);
    for (const pill of pillBoxes(view)) if (meet(disc, pill)) bad.push(`${at}: at the launch the badge overlaps a route pill`);
    if (disc.y < HUD_ROW.y + HUD_ROW.h) bad.push(`${at}: at the launch the badge is under the top bar`);
    const zib = find(view, ZIB_BUBBLE);
    if (zib && shown(zib) && meet(disc, bounds(zib))) bad.push(`${at}: at the launch the badge is under Zib's speech bubble`);
    const hud = scene instanceof DeepFlightScene ? new DeepFlightHud(scene).avoid : [];
    for (const box of hud) if (meet(disc, box)) bad.push(`${at}: at the launch the badge is under a HUD box at (${box.x}, ${box.y})`);
  }

  // on the ring and round it: the badge and the pills, every frame
  const spots: [number, number][] = [[0, 0], [0, -190], [190, 0], [0, 190], [-190, 0]];
  for (const [dx, dy] of spots) {
    const map = hunt.level.map;
    park(scene, Math.min(map.w - 60, Math.max(60, spot.x + dx)), Math.min(map.h - 60, Math.max(60, spot.y + dy)));
    for (let f = 0; f < 40; f++) {
      ctx.time += DT;
      if (!(scene instanceof DeepFlightScene)) scene.sus.value = 0;
      scene.update(DT);
      if (scene.state !== 'fly') break;
      scene.render();
      stats.frames++;
      if (!badge) continue;
      if (!shown(badge)) continue;
      const disc = badgeDisc(badge);
      const pills = pillBoxes(view);
      if (pills.length) stats.pillFrames++;
      for (const pill of pills) {
        if (meet(disc, pill)) bad.push(`${at}: saucer at ring ${dx >= 0 ? '+' : ''}${dx}, ${dy >= 0 ? '+' : ''}${dy}, frame ${f}: the badge overlaps a route pill at (${Math.round(pill.x)}, ${Math.round(pill.y)})`);
      }
      const under = tellsUnder(view, badge, disc);
      if (under) bad.push(`${at}: ${under} detector tell(s) drawn under the badge`);
    }
  }
  return bad;
}

/** Problems with the twinkle: it must move without reduced motion, and hold still and show with it. */
function checkMotion(hunt: Hunt): string[] {
  const bad: string[] = [];
  for (const reduced of [false, true]) {
    const { scene, ctx } = flight(hunt.level, hunt.target, reduced);
    const sparkles = find(scene.view, HUNT_SPARKLES)!;
    const badge = find(scene.view, HUNT_BADGE_LABEL);
    const glints = sparkles.children.flatMap((c) => c instanceof Sprite ? [c] : (c.children.filter((g) => g instanceof Sprite) as Sprite[]));
    const seen = glints.map(() => ({ on: 0, off: 0, places: new Set<string>(), sizes: new Set<string>() }));
    const badgeAt = new Set<string>();
    scene.update(DT);
    const spot = scene.huntPosition!;
    for (let f = 0; f < 300; f++) {
      ctx.time += DT;
      // parked beside the ring, so the camera holds the marker on screen
      park(scene, spot.x + 150, spot.y - 150);
      scene.update(DT);
      scene.render();
      if (f < 60) continue; // the camera settles
      if (!shown(sparkles)) {
        bad.push(`${hunt.label}: the glints hide with the saucer beside the ring`);
        break;
      }
      glints.forEach((g, i) => {
        const s = seen[i]!;
        if (g.alpha > 0.5) {
          s.on++;
          s.places.add(`${Math.round(g.x)},${Math.round(g.y)}`);
          s.sizes.add(g.scale.x.toFixed(2));
        } else s.off++;
      });
      if (badge) badgeAt.add(`${badge.x.toFixed(1)},${badge.y.toFixed(1)},${badge.scale.x.toFixed(3)}`);
    }
    const who = `${hunt.label}${reduced ? ' (reduced motion)' : ''}`;
    if (reduced) {
      if (seen.some((s) => s.off > 0)) bad.push(`${who}: a glint is hidden`);
      if (seen.some((s) => s.places.size !== 1 || s.sizes.size !== 1)) bad.push(`${who}: a glint moves or changes size`);
      if (badgeAt.size > 1) bad.push(`${who}: the badge moves`);
    } else {
      if (seen.some((s) => s.on === 0 || s.off === 0)) bad.push(`${who}: a glint never twinkles (always on, or always off)`);
      if (seen.some((s) => s.sizes.size < 4)) bad.push(`${who}: a glint blinks without growing and shrinking`);
      if (seen.some((s) => s.places.size < 2)) bad.push(`${who}: a glint always twinkles at the same place`);
      if (badge && badgeAt.size < 4) bad.push(`${who}: the badge is still`);
    }
  }
  return bad;
}

function inLangs<T>(run: () => T[]): T[] {
  const lang = getLang();
  const out: T[] = [];
  try {
    for (const l of LANGS) {
      setLang(l);
      out.push(...run());
    }
  } finally {
    setLang(lang);
  }
  return out;
}

describe('the hunt marker: a badge with the souvenir and sparkles in the tell language', () => {
  const HUNTS = everyHunt();
  const stats: Stats = { launchOnScreen: 0, pillFrames: 0, frames: 0 };
  afterAll(() => process.stdout.write(`[hunt-marker] ${HUNTS.length} hunts, ${stats.frames} frames checked, ${stats.pillFrames} with the badge and a route pill on screen, ${stats.launchOnScreen} badges on screen at a launch\n`));

  it('walks every room and every town pickup "Go get it" can target', () => {
    const rooms = Object.keys(ROOMS) as RoomId[];
    expect(HUNTS.filter((h) => h.target.kind === 'souvenir').map((h) => h.label).sort()).toEqual([...rooms].sort());
    expect(HUNTS.filter((h) => h.target.kind === 'town').length).toBe(LEVELS.filter((l) => l.map.collectible).length);
    // and the trophy room's own launch lands on a hunt this test walks, for every slot
    for (const slot of buildTrophyCatalog().flatMap((section) => section.slots)) {
      const launch = trophyHunt(slot, () => true)!;
      expect(launch.target.kind).toBe('souvenir');
      expect(HUNTS.some((h) => h.target.kind === 'souvenir' && launch.target.kind === 'souvenir' && h.target.room === launch.target.room && h.target.itemId === launch.target.itemId), slot.itemId).toBe(true);
      expect(huntMark(LEVELS[launch.index]!, launch.target)?.art?.key).toBe(slot.artKey);
    }
    for (const slot of buildTownCatalog()) {
      const launch = trophyHunt(slot, () => true)!;
      expect(huntMark(LEVELS[launch.index]!, launch.target)).toMatchObject({ kind: 'town', art: null });
    }
    expect(LANGS).toEqual(expect.arrayContaining(['en', 'fr']));
  });

  it('paints the glint and the badge in mint, white, paper and ink only: no amber, no red', () => {
    expect(paletteProblems()).toEqual([]);
    expect(Object.values(SPARKLE_RGB).filter((rgb) => warm(`rgb(${rgb})`))).toEqual([]);
    // the check knows the tell colours
    expect(['#FFB347', '#FFD27A', '#FF5D73', `rgb(${GLOW.amber})`, `rgba(${GLOW.red},0.5)`, 'gold'].filter((c) => !warm(c))).toEqual([]);
    expect(['#7CFFCB', '#ffffff', '#F4EFE2', '#1b1433', 'rgba(124,255,203,0.5)'].filter(warm)).toEqual([]);
  });

  for (const level of LEVELS) {
    const hunts = HUNTS.filter((h) => h.level === level);
    it(`${level.id}: every hunt (${hunts.length}) shows its marker clear of the pills, the HUD and the tells (EN, FR)`, () => {
      expect(inLangs(() => hunts.flatMap((h) => checkHunt(h, stats))).slice(0, 8)).toEqual([]);
    }, 240_000);
  }

  it('the glints twinkle, and hold still with reduced motion, on every level', () => {
    const bad: string[] = [];
    for (const level of LEVELS) {
      // one souvenir hunt and the town hunt of each level
      const souvenir = HUNTS.find((h) => h.level === level && h.target.kind === 'souvenir');
      const town = HUNTS.find((h) => h.level === level && h.target.kind === 'town');
      for (const h of [souvenir, town]) if (h) bad.push(...checkMotion(h));
    }
    expect(bad.slice(0, 8)).toEqual([]);
  }, 240_000);

  it('the badge was exercised: on screen with a route pill, on every level', () => {
    // runs after the walks above: a check that never saw the badge beside a pill would prove nothing
    expect(stats.pillFrames).toBeGreaterThan(HUNTS.length * 20);
  });

  // mutation checks: each rule switched off must fail the same check
  const FARM = HUNTS.find((h) => h.label === 'farm_chimney')!;
  const DEEP = HUNTS.find((h) => h.level.kind === 'deep' && h.target.kind === 'souvenir')!;
  const scratch: Stats = { launchOnScreen: 0, pillFrames: 0, frames: 0 };

  it('mutation: an amber fringe on the glint fails', () => {
    const palette = SPARKLE_RGB as { fringe: string };
    const keep = palette.fringe;
    palette.fringe = GLOW.amber;
    try {
      expect(paletteProblems().some((b) => /amber or red/.test(b))).toBe(true);
    } finally {
      palette.fringe = keep;
    }
    expect(paletteProblems()).toEqual([]);
  });

  it('mutation: a badge without the souvenir, or with another one, fails', () => {
    const drop = (view: Container): void => {
      const icon = find(view, HUNT_ICON);
      icon?.parent?.removeChild(icon);
    };
    expect(checkHunt(FARM, scratch, { view: drop }).some((b) => /no badge with the souvenir/.test(b))).toBe(true);
    const other = (mark: HuntMark): void => {
      (mark as { art: HuntMark['art'] }).art = { key: 'room/coffee_mug', w: 30, h: 30 };
    };
    expect(checkHunt(FARM, scratch, { mark: other }).some((b) => /does not show room\/prize_marrow/.test(b))).toBe(true);
  });

  it('mutation: the badge drawn above the detectors fails', () => {
    const lift = (view: Container): void => {
      const layer = find(view, HUNT_MARKER)!;
      layer.parent!.addChild(layer);
    };
    for (const hunt of [FARM, DEEP]) expect(checkHunt(hunt, scratch, { view: lift }).some((b) => /above a detector layer/.test(b)), hunt.label).toBe(true);
  });

  it('mutation: a badge the route pills do not keep off fails', () => {
    // the badge moved onto its ring's pill: the pill must give way, as it does for a ring
    const onPill = (mark: HuntMark, level: LevelDef, hunt: HuntTarget): void => {
      if (hunt.kind !== 'souvenir') return;
      const entries = level.kind === 'deep' ? level.map.targets.flatMap((t) => t.entries) : level.map.entries;
      const entry = entries.find((e) => e.roomId === hunt.room)!;
      Object.assign(mark, { dx: 0, dy: (entry.labelSide === 'above' ? -1 : 1) * HUNT_BADGE.reach });
    };
    const lang = getLang();
    setLang('en');
    const avoid = HuntMarker.prototype.avoid;
    try {
      for (const hunt of [FARM, DEEP]) {
        const pills = (b: string): boolean => /overlaps a route pill/.test(b);
        expect(checkHunt(hunt, scratch, { mark: onPill }).filter(pills), `${hunt.label}: the pill gives way`).toEqual([]);
        HuntMarker.prototype.avoid = () => false;
        expect(checkHunt(hunt, scratch, { mark: onPill }).some(pills), `${hunt.label}: with the obstacle off`).toBe(true);
        HuntMarker.prototype.avoid = avoid;
      }
    } finally {
      HuntMarker.prototype.avoid = avoid;
      setLang(lang);
    }
  }, 120_000);
});
