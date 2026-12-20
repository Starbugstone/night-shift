import './pixi-headless';
import { Glow } from '../src/core/gfx/glow';
import { Ambient } from '../src/flight/ambient';
import { AmbientView } from '../src/flight/views/ambient';
import { Downwash } from '../src/flight/views/downwash';
import { CameraView, PropLayer } from '../src/flight/views/world';
import { LEVEL5 } from '../src/levels/deep-pier';
import { LEVEL7 } from '../src/levels/deep-ship';
import { TRAINING_FARM } from '../src/levels/training';
import { expect, it } from 'vitest';

it('leans canopies away from the saucer and restores the original pose immediately with reduced motion', () => {
  const tree = { ...TRAINING_FARM.map.props.find(p => p.kind === 'tree')!, x: 200, y: 200, rot: 0.3 };
  const layer = new PropLayer({ get: () => undefined }, [tree]);
  const crown = layer.root.children[0]!;
  const cam = new CameraView();
  layer.sync(cam, 140, 200, 1, false);
  expect(crown.x).toBeGreaterThan(205);
  layer.sync(cam, 260, 200, 1, false);
  expect(crown.x).toBeLessThan(195);
  layer.sync(cam, 260, 200, 1, true);
  expect([crown.x, crown.y, crown.rotation]).toEqual([200, 200, 0.3]);
});

it('catches each side of the farmhouse in turn and parts the chimney smoke', () => {
  const map = TRAINING_FARM.map;
  const roof = map.targets[0].building;
  const view = new Downwash(map);
  expect(view.sea).toBeNull();
  const light = view.air.children.filter(child => child instanceof Glow).at(-1)!;
  view.sync(roof.x - 100, roof.y, 0, false, 0);
  expect(light.alpha).toBeGreaterThan(0.1);
  expect(light.x).toBeLessThan(roof.x);
  view.sync(roof.x + 100, roof.y, 1, false, 0);
  expect(light.x).toBeGreaterThan(roof.x);
  view.sync(map.start.x, map.start.y, 2, false, 0);
  expect(light.alpha).toBe(0);
  const a = new Ambient(map);
  expect(a.fireflies).toBe(true);
  expect(a.smoke.length).toBe(3);
  const ambient = new AmbientView(a);
  const cam = new CameraView();
  const puff = ambient.critters.children[0]!.children[0]!;
  ambient.sync(cam, 1, false, 0, 0, 0);
  const calm = puff.x;
  ambient.sync(cam, 1, false, 0, a.smoke[0]! - 60, a.smoke[1]!);
  expect(puff.x).toBeGreaterThan(calm);
  ambient.sync(cam, 1, true, 0, 0, 0);
  const still = puff.x;
  ambient.sync(cam, 3, true, 0, a.smoke[0]! - 60, a.smoke[1]!);
  expect(puff.x).toBe(still);
});

it.each([
  { map: LEVEL5.map, landX: 1225, landY: 900, waterX: 1710, waterY: 1300 },
  { map: LEVEL7.map, landX: 1100, landY: 1800, waterX: 360, waterY: 1600 },
])('leaves waves on the water, never across the $map.theme deck', ({ map, landX, landY, waterX, waterY }) => {
  const view = new Downwash(map);
  const children = view.sea!.root.children;
  const count = children.length;
  view.sync(landX, landY, 1, false, 0);
  expect(children.every(child => child.alpha === 0)).toBe(true);
  view.sync(waterX, waterY, 1.1, false, 0);
  view.sync(waterX + 30, waterY, 1.3, false, 0);
  const wake = children.find(child => child.x === waterX && child.y === waterY)!;
  expect(wake.alpha).toBeGreaterThan(0.05);
  view.sync(waterX, waterY, 1.4, true, 0);
  expect(wake.alpha).toBe(0);
  expect(children.some(child => child.alpha > 0.1 && child.y > waterY)).toBe(true);
  const frozen = children.map(child => [child.x, child.y, child.alpha, child.scale.x]);
  view.sync(waterX, waterY, 5, true, 0);
  expect(children.map(child => [child.x, child.y, child.alpha, child.scale.x])).toEqual(frozen);
  view.sync(landX, landY, 6, false, 0);
  expect(children.every(child => child.alpha === 0)).toBe(true);
  expect(children).toHaveLength(count);
});

it('fades wavelets before their expanding tips cross the edge of a boardwalk', () => {
  const view = new Downwash(LEVEL5.map);
  const walk = LEVEL5.map.ground!.find(p => p.key === 'flight/boardwalk_v')!;
  const x = walk.x + walk.w + 75;
  const y = walk.y + 250;
  view.sync(x, y, 0, false, 0);
  view.sync(x, y, 0.2, false, 0);
  const wake = view.sea!.root.children.find(c => c.y === y)!;
  expect(wake.alpha).toBeGreaterThan(0);
  view.sync(x, y, 0.5, false, 0);
  expect(wake.alpha).toBe(0);
});
