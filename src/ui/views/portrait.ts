import { Container, Graphics, Sprite, type Texture } from 'pixi.js';
import type { Assets } from '../../contracts';
import { isBlinking } from '../draw';
import { C } from '../theme';
import { artTex } from './art';

/** Even without an image, keep Vrell's long face, sleepy eyes, low readers and clipboard. */
function vrellFallback(size: number): Graphics {
  const g = new Graphics();
  g.scale.set(size / 200);
  g.roundRect(-67, -86, 134, 220, 65).fill('#be84b7').stroke({ color: C.ink, width: 5 });
  for (const x of [-26, 28]) {
    g.circle(x, -19, 23).fill('#ffebd4').stroke({ color: C.ink, width: 3 });
    g.circle(x + 5, -12, 7).fill(C.ink);
    g.moveTo(x - 23, -20).quadraticCurveTo(x, -61, x + 23, -20).fill('#b478a7').stroke({ color: C.ink, width: 3 });
    g.roundRect(x - 20, 4, 40, 19, 3).fill('#70557e').stroke({ color: C.ink, width: 4 });
  }
  g.moveTo(-7, 11).lineTo(8, 11).moveTo(-13, 43).lineTo(22, 39).stroke({ color: C.ink, width: 4 });
  g.rect(20, 56, 55, 60).fill('#c99a5b').rect(26, 63, 43, 48).fill('#f4efe2');
  return g;
}

/** One registered set of expressions. A blink takes precedence over a syllable. */
export function vrellPose(t: number, reduced: boolean, speaking: boolean): 'blink' | 'speaking' | 'rest' {
  if (reduced) return 'rest';
  if (isBlinking(t, 1.25)) return 'blink';
  return speaking && Math.sin(t * 19) + 0.45 * Math.sin(t * 31) > 0.04 ? 'speaking' : 'rest';
}

export class VrellPortrait {
  readonly root = new Container();
  private readonly face: Sprite | Graphics;
  private readonly rest: Texture | null;
  private readonly blink: Texture | null;
  private readonly speaking: Texture | null;

  constructor(assets: Assets, x: number, y: number, private readonly size: number, furious = false) {
    this.root.position.set(x, y);
    const r = size / 2;
    const clip = new Graphics().circle(0, 0, r).fill('#ffffff');
    const contents = new Container();
    contents.mask = clip;
    this.root.addChild(clip, contents);
    contents.addChild(new Graphics().circle(0, 0, r).fill('#28334e'));
    const angry = furious ? artTex(assets, 'ui/vrell_furious', size, size) : null;
    this.rest = angry ?? artTex(assets, 'ui/vrell_portrait', size, size);
    this.blink = angry ? null : artTex(assets, 'ui/vrell_blink', size, size);
    this.speaking = angry ? null : artTex(assets, 'ui/vrell_speaking', size, size);
    if (this.rest) {
      this.face = new Sprite(this.rest);
      this.face.anchor.set(0.5);
      this.face.width = this.face.height = size;
    } else {
      this.face = vrellFallback(size);
    }
    contents.addChild(this.face);
    this.root.addChild(new Graphics().circle(0, 0, r).stroke({ color: C.ink, width: 4 }));
  }

  sync(t: number, reduced: boolean, speaking = false): void {
    const pose = vrellPose(t, reduced, speaking);
    if (this.face instanceof Sprite && this.rest) {
      this.face.texture = (pose === 'blink' ? this.blink : pose === 'speaking' ? this.speaking : null) ?? this.rest;
    }
    this.face.y = reduced ? 0 : (Math.sin(t * 2) + (speaking ? Math.sin(t * 7) * 0.8 : 0)) * this.size / 100;
    this.face.rotation = reduced ? 0 : Math.sin(t * 1.7) * 0.026;
  }
}
