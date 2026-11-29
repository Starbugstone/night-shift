// Engine merge A2 (docs/ENGINE-MERGE.md): a level's room tips are lesson data (`LevelBase.lessons`), read by
// `RoomLessons` in src/abduct/room-lessons.ts, not a tutorial flag. "Point the beam" shows on a level's first play
// until the first drag moves the beam; the souvenir hint shows from SOUVENIR_HINT.delay after the first lift for
// SOUVENIR_HINT.seconds, until the item is grabbed. Before the merge, L1's first play turned the first on through
// `ctx.firstPlay`, and the training-room view showed the second in every single-screen room.
//
// Walks every level in LEVELS and every room it plays, through the real room scene, played by the room's own
// autopilot finger, on a first play and a replay.
import './pixi-headless';
import { Container, Text } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { createAbductScene } from '../src/abduct';
import { LESSONS } from '../src/abduct/room-lessons';
import { SOUVENIR_HINT } from '../src/abduct/souvenir';
import type { GameContext, PointerState, RoomId } from '../src/contracts';
import { LEVELS, levelRooms, roomRulesOf } from '../src/levels/levels';
import type { LessonId } from '../src/levels/types';
import { SIM_BUDGET } from './budget';

const DT = 1 / 60;
const raw = import.meta.glob('../src/abduct/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

/** Every text on screen, in the view the scene draws. */
function textsOn(root: Container, out: string[] = []): string[] {
  if (!root.visible) return out;
  if (root instanceof Text && root.alpha > 0) out.push(root.text);
  for (const c of root.children) textsOn(c as Container, out);
  return out;
}

/** Which room tip the room's view shows on each frame of an autopilot play, and the first lift time. */
function play(levelId: string, roomId: RoomId, firstPlay: boolean) {
  const pointer: PointerState = { x: 270, y: 480, down: false, pressed: false, released: false, kind: 'mouse' };
  const ctx = {
    pointer, assets: { get: () => undefined }, audio: { sfx() {}, speak() {}, hush() {} }, upgrades: new Set(),
    // the room must not read the flight's tutorial flag: set it the wrong way round
    tutorial: !firstPlay, time: 0, reducedMotion: true,
  } as unknown as GameContext;
  const level = LEVELS.find(l => l.id === levelId)!;
  const scene = createAbductScene(ctx, { levelId, roomId, rules: roomRulesOf(level), firstPlay }, () => {});
  const sim = scene.debug;
  // mount the view as the scene manager does before the first render
  const root = scene.view;
  const texts = Object.fromEntries((Object.keys(LESSONS) as LessonId[]).map(id => [LESSONS[id].text(), id])) as Record<string, LessonId>;
  const tips: (LessonId | null)[] = [];
  let liftAt = -1;
  // 25 s: past the first lift and the whole souvenir-hint window on every route
  for (let f = 0; f < 25 * 60 && !sim.complete; f++) {
    const finger = f < 30 || sim.delivered ? null : sim.autopilotFinger(DT);
    pointer.pressed = finger !== null && !pointer.down;
    pointer.released = finger === null && pointer.down;
    pointer.down = finger !== null;
    if (finger) {
      pointer.x = finger.x;
      pointer.y = finger.y;
    }
    ctx.time += DT;
    scene.update(DT);
    scene.render();
    if (liftAt < 0 && sim.moved) liftAt = sim.elapsed;
    const shown = textsOn(root).map(t => texts[t]).filter(Boolean);
    expect(shown.length).toBeLessThanOrEqual(1);
    tips.push(shown[0] ?? null);
  }
  scene.dispose?.();
  return { tips, liftAt };
}

describe('room tips are level lesson data (engine merge A2)', () => {
  it('every lesson has EN and FR text and says when it shows', () => {
    for (const id of Object.keys(LESSONS) as LessonId[]) {
      expect(LESSONS[id].text().length, id).toBeGreaterThan(5);
      expect(typeof LESSONS[id].firstPlay, id).toBe('boolean');
    }
  });

  for (const level of LEVELS) {
    for (const roomId of levelRooms(level)) {
      for (const firstPlay of [true, false]) {
        it(`${level.id} ${roomId} (${firstPlay ? 'first play' : 'replay'})`, () => {
          const lessons = level.lessons ?? [];
          const { tips, liftAt } = play(level.id, roomId, firstPlay);
          const pointBeam = lessons.includes('pointBeam') && (firstPlay || !LESSONS.pointBeam.firstPlay);
          const souvenir = lessons.includes('souvenirHint');
          // point the beam: from the first frame until the drag, never again
          if (pointBeam) {
            expect(tips[0]).toBe('pointBeam');
            const last = tips.lastIndexOf('pointBeam');
            expect(tips.slice(0, last + 1).every(t => t === 'pointBeam')).toBe(true);
          } else expect(tips).not.toContain('pointBeam');
          // the souvenir hint: only inside its window after the first lift
          if (souvenir && liftAt >= 0) {
            const first = tips.indexOf('souvenirHint');
            expect(first, 'the souvenir hint never showed').toBeGreaterThanOrEqual(0);
            const shownAt = (first + 1) * DT;
            expect(shownAt).toBeGreaterThanOrEqual(liftAt + SOUVENIR_HINT.delay - 1e-6);
            expect(tips.lastIndexOf('souvenirHint') + 1).toBeLessThanOrEqual(Math.ceil((liftAt + SOUVENIR_HINT.delay + SOUVENIR_HINT.seconds) / DT) + 1);
          } else if (!souvenir) expect(tips).not.toContain('souvenirHint');
        }, SIM_BUDGET);
      }
    }
  }

  it('the room never reads the flight\'s tutorial flag', () => {
    const readers = Object.entries(raw).filter(([, src]) => /\bctx\.tutorial\b|\binput\.tutorial\b/.test(src)).map(([p]) => p);
    expect(readers).toEqual([]);
  });
});
