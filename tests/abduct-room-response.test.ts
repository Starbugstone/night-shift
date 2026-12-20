import './pixi-headless';
import { expect, it } from 'vitest';
import { Container } from 'pixi.js';
import { createAbductScene } from '../src/abduct';
import { ROOMS } from '../src/abduct/rooms';
import { RoomResponse } from '../src/abduct/views/room-response';
import { SOLID_RIM_LABEL } from '../src/abduct/views/solid-rim';
import type { GameContext, RoomId } from '../src/contracts';
import { Particles } from '../src/core/fx';

function room(roomId: RoomId) {
  const ctx: GameContext = {
    pointer: { x: 0, y: 0, down: false, pressed: false, released: false },
    assets: { get: () => undefined }, audio: { sfx() {} }, upgrades: new Set(), firstPlay: false, reducedMotion: false, time: 0,
  };
  const scene = createAbductScene(ctx, { levelId: 'headless', roomId }, () => {});
  const { body } = scene.debug;
  const root = scene.view;
  return { ctx, scene, root, body };
}

it.each(Object.keys(ROOMS) as RoomId[])('%s: the tether starts at the chest, points to the aim and fades out while slack', id => {
  const { scene, root, body, ctx } = room(id);
  const tether = root.getChildByLabel('beam-tether', true)!;
  body.beamX = body.chestX;
  body.beamY = body.chestY;
  scene.render();
  expect(tether.alpha).toBe(0);
  body.beamY -= 96;
  ctx.reducedMotion = true;
  scene.render();
  expect(tether.alpha).toBe(1);
  expect(tether.x).toBeCloseTo(body.chestX);
  expect(tether.y).toBeCloseTo(body.chestY);
  expect(tether.rotation).toBeCloseTo(-Math.PI / 2);
  expect(body.beamY).toBeCloseTo(body.chestY - 96);
  scene.dispose?.();
});

it.each(['farm_chimney', 'mabel_vent', 'laundry_skylight'] as const)('%s: a cushion rebounds only after lift, keeping its rim', id => {
  const { scene, ctx, body, root } = room(id);
  const support = ROOMS[id].furniture[0]!;
  const sprite = root.getChildByLabel('reactive-' + support.sprite.key, true)!;
  expect(sprite.getChildByLabel(SOLID_RIM_LABEL, true)).toBeTruthy();
  const hip = body.plan.pelvis;
  const seat = support.colliders![0]!;
  body.x[hip] = seat.x + seat.w / 2;
  body.y[hip] = seat.y - body.radii[hip]!;
  scene.render();
  expect(sprite.scale.y).toBe(1);
  body.y[hip] = body.y[hip]! - 50;
  ctx.time += 1 / 60;
  scene.render();
  expect(sprite.scale.y).toBeGreaterThan(1);
  expect((sprite.scale.y - 1) * support.sprite.h).toBeLessThan(3);
  ctx.reducedMotion = true;
  scene.render();
  expect(sprite.scale.y).toBe(1);
  scene.dispose?.();
});

it('a suspended solid sways within its rim, while cloth has more play and both stop under reduced motion', () => {
  const { body, scene } = room('farm_chimney');
  const response = new RoomResponse();
  const fx = new Particles(8);
  const area = { x: body.chestX - 10, y: body.chestY - 40, w: 200, h: 80 };
  const rack = response.add(new Container(), { ...area, key: 'room/pot_rack' }, [area]);
  const cloth = response.add(new Container(), { ...area, key: 'room/privacy_curtain' });
  for (let i = 0; i < 30; i++) response.sync(body, 1 / 60, i / 60, false, fx);
  expect(rack.skew.x).toBeLessThan(0);
  expect(Math.abs(rack.skew.x * area.h)).toBeLessThan(3);
  expect(cloth.skew.x).toBeLessThan(rack.skew.x);
  response.sync(body, 1 / 60, 1, true, fx);
  expect([cloth.skew.x, rack.skew.x]).toEqual([0, 0]);
  scene.dispose?.();
});
