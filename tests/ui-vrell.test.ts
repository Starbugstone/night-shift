import './pixi-headless';
import { type Container, Sprite, type Texture } from 'pixi.js';
import { afterEach, assert, expect, it } from 'vitest';
import type { Shell } from '../src/core/shell';
import { Label } from '../src/core/gfx/text';
import { LANGS, setLang, tr } from '../src/i18n';
import { LEVELS } from '../src/levels/levels';
import { defaultSave } from '../src/levels/save';
import { MemoScene } from '../src/ui/memo';
import { artTex } from '../src/ui/views/art';
import art from 'virtual:night-shift-art';

it('ships five distinct expressions at the portrait size', () => {
  const frames = ['portrait', 'blink', 'speaking', 'pleased', 'furious'].map(name => art['ui/vrell_' + name]);
  expect(frames.every(frame => frame?.includes('viewBox="0 0 200 200"'))).toBe(true);
  expect(new Set(frames).size).toBe(frames.length);
  // Speech toggles several times per second. Vrell's gaze and brows must stay put.
  const mouth = /<g id="mouth">.*?<\/g>/;
  expect(art['ui/vrell_speaking']!.replace(mouth, '')).toBe(art['ui/vrell_portrait']!.replace(mouth, ''));
});

function findFace(node: Container, rest: Texture): Sprite | undefined {
  if (node instanceof Sprite && node.texture === rest) return node;
  for (const child of node.children) {
    const face = findFace(child, rest);
    if (face) return face;
  }
}

afterEach(() => setLang('en'));

it.each(LANGS)('stops Vrell talking after each %s memo and keeps him still with reduced motion', lang => {
  setLang(lang);
  const images = new Map(['portrait', 'blink', 'speaking'].map(name =>
    ['ui/vrell_' + name, { complete: true, naturalWidth: 200, naturalHeight: 200 } as HTMLImageElement]));
  const assets = { get: (key: string) => images.get(key) };
  const rest = artTex(assets, 'ui/vrell_portrait', 112, 112)!;
  const blink = artTex(assets, 'ui/vrell_blink', 112, 112)!;
  const speaking = artTex(assets, 'ui/vrell_speaking', 112, 112)!;
  const ctx = { pointer: { x: 270, y: 450, pressed: false }, reducedMotion: false };
  const shell = { ctx, assets, audio: { speak() {}, hush() {} }, save: defaultSave() } as unknown as Shell;
  for (const [i, level] of LEVELS.entries()) {
    const memo = new MemoScene(shell, i);
    const face = findFace(memo.view, rest);
    assert.isDefined(face, level.id);
    const cursor = memo.view.getChildByLabel('memo-cursor', true);
    assert.isNotNull(cursor, level.id);
    const goals = cursor.parent!.children.find(child => child instanceof Label && child.text === tr().memo.goals);
    assert.isDefined(goals, level.id);
    const poses = new Set<Texture>();
    let movedWhenReduced = false;
    for (let frame = 0; frame < 240; frame++) {
      memo.update(1 / 60);
      memo.render();
      poses.add(face.texture);
      ctx.reducedMotion = true;
      memo.render();
      movedWhenReduced ||= face.texture !== rest || face.y !== 0 || face.rotation !== 0;
      if (memo.chars < memo.totalChars && (cursor.alpha === 0 || cursor.y + cursor.height >= goals.y - goals.height / 2)) {
        throw new Error(`${level.id} lost its typing cursor or drew it over the goals`);
      }
      ctx.reducedMotion = false;
    }
    expect(poses.size === 3 && poses.has(rest) && poses.has(blink) && poses.has(speaking), level.id).toBe(true);
    expect(movedWhenReduced, level.id).toBe(false);
    // A tap finishes even the longest memo. Blinking may continue, speech must stop.
    ctx.pointer.pressed = true;
    for (let frame = 0; frame < 240; frame++) {
      memo.update(1 / 60);
      ctx.pointer.pressed = false;
      memo.render();
      if (face.texture === speaking) throw new Error(`${level.id} kept speaking after the memo finished`);
    }
    expect(cursor.alpha, level.id).toBe(0);
    memo.dispose();
  }
});
