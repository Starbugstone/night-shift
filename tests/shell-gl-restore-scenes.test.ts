// REGRESSIONS E24, walked over the game: every level in LEVELS (its flight) and every room in ROOMS (its abduction),
// built headless (tests/pixi-headless.ts) and run for a few seconds, shows only sprites whose texture a context-loss
// restore can make again: a texture painted by src/core/gfx/textures.ts, or Pixi's own EMPTY and WHITE. A sprite
// on any other source (a canvas or image source made in a view, a `generateTexture` snapshot shown by default)
// fails here until it goes through textures.ts or registers an `onGraphicsRestore` restorer and is listed below.
// E27: each scene is then drawn while `renderer.prepare` reaches its Texts and disposed; no text texture may outlive it.
import './pixi-headless';
import { Container, Sprite, Texture } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { createAbductScene } from '../src/abduct';
import { ROOMS } from '../src/abduct/rooms';
import type { GameContext, RoomId } from '../src/contracts';
import { isPaintedSource } from '../src/core/gfx/textures';
import { DeepFlightScene } from '../src/flight/deep-scene';
import { LEVELS, workOrderNumber } from '../src/levels/levels';
import { DeepRun } from '../src/levels/run';
import type { LevelDef } from '../src/levels/types';
import { drawThenPrepare, textCacheRenderer } from './pixi-text-cache';

const DT = 1 / 60;
/** Frames run before the walk (the opening banners, first hazards and HUD come up). */
const FRAMES = 180;

function context(): GameContext {
  return {
    pointer: { x: 270, y: 480, down: false, pressed: false, released: false },
    assets: { get: () => undefined }, audio: { sfx() {}, speak() {}, hush() {} } as never, upgrades: new Set(),
    reducedMotion: false, firstPlay: false, time: 0,
  };
}

/** Every sprite in the tree whose texture a restore cannot make again. */
function unrestorable(root: Container, at: string): string[] {
  const out: string[] = [];
  const walk = (o: Container, path: string): void => {
    if (o instanceof Sprite) {
      const src = o.texture.source;
      if (src !== Texture.EMPTY.source && src !== Texture.WHITE.source && !isPaintedSource(src)) {
        out.push(`${at}: ${path}/${o.label || o.constructor.name} shows a texture source no restore repaints`);
      }
    }
    for (const c of o.children) walk(c as Container, `${path}/${o.label || o.constructor.name}`);
  };
  walk(root, '');
  return out;
}

/** E27: draw the scene while prepare reaches its Texts, dispose it, and list the text textures left behind. */
function leakedTexts(scene: { view: Container; dispose?(): void }, at: string): string[] {
  const r = textCacheRenderer();
  drawThenPrepare(r, scene.view);
  scene.dispose?.();
  return Object.entries(r.cache()).map(([key, n]) => `${at}: text texture "${key.slice(0, 40)}" outlived its scene (${n} refs)`);
}

function flight(level: LevelDef): string[] {
  const ctx = context();
  const shift = level;
  const scene = new DeepFlightScene({ ctx, level: shift, run: new DeepRun(shift, workOrderNumber(level.id) - 1), onLocked() {}, onSunrise() {}, onQuotaMet() {}, onQuit() {} });
  const out: string[] = [];
  for (let f = 0; f < FRAMES; f++) {
    ctx.time += DT;
    scene.update(DT);
    if (f % 60 === 0) {
      scene.render();
      out.push(...unrestorable(scene.view, `${level.id} t=${(f * DT).toFixed(0)} s`));
    }
  }
  out.push(...leakedTexts(scene, level.id));
  return out;
}

function room(id: RoomId): string[] {
  const ctx = context();
  const deep = Boolean(ROOMS[id].interior);
  const scene = createAbductScene(ctx, { levelId: 'level1', roomId: id, rules: { hard: deep, wakeFails: deep } }, () => {});
  const out: string[] = [];
  for (let f = 0; f < FRAMES; f++) {
    ctx.time += DT;
    scene.update(DT);
    if (f % 60 === 0) {
      scene.render();
      out.push(...unrestorable(scene.view, `${id} t=${(f * DT).toFixed(0)} s`));
    }
  }
  out.push(...leakedTexts(scene, id));
  return out;
}

describe('every scene shows only restorable textures', () => {
  it.each(LEVELS.map((l) => [l.id, l] as const))('flight %s', (_, level) => {
    expect(flight(level)).toEqual([]);
  });

  it.each(Object.keys(ROOMS).map((id) => [id] as const))('room %s', (id) => {
    expect(room(id as RoomId)).toEqual([]);
  });

  it('notices a sprite on a source no restore repaints', () => {
    const root = new Container();
    root.addChild(new Sprite(Texture.from({ resource: new Uint8Array(4), width: 1, height: 1 } as never)));
    expect(unrestorable(root, 'decoy')).toHaveLength(1);
  });
});
