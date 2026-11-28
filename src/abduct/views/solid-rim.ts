// The cream rim every solid prop wears, in every room (REGRESSIONS A3). Both room views draw their solid
// furniture through `SolidRims.wrap`: the interior building (src/abduct/views/building.ts `BuildingView`) and
// the training rooms (src/abduct/draw.ts `AbductView`). Decor never goes through here.
// 2026-11-28 player report: the L1 bedroom drew its shelf, bed and nightstand with no rim at all, because the
// training-room view drew furniture straight from the art. `tests/abduct-solid-rims.test.ts` builds every room.
import { Container, Graphics, Sprite as PixiSprite } from 'pixi.js';
import { paintedTexture } from '../../core/gfx/textures';
import type { Area, Sprite } from '../rooms/layout';
import { TAU } from './pieces';

/** Solid props wear a cream rim (neutral: outside the mint/amber/red tell colours); decor never does. */
export const RIM = '#fff0d2';
/** Rim width in logical px: 3 px is about 2 CSS px on a 375 px wide phone. */
export const RIM_WIDTH = 3;
/** Rim opacity with the specimen far away, and the distances (px) where it starts and finishes fading in. */
export const RIM_REST = 0.35;
const RIM_FAR = 260;
const RIM_NEAR = 50;
/** Label of every rim container, for tests and the inspector. */
export const SOLID_RIM_LABEL = 'solid-rim';

/** Every rim `SolidRims.wrap` made, so a test can tell the shared rim from a hand-drawn look-alike. */
const made = new WeakSet<Container>();

/** True when `c` is a rim made by `SolidRims.wrap`. */
export function isSolidRim(c: Container): boolean {
  return made.has(c);
}

/** What a rim belongs to, readable from the display tree (tests). */
export interface RimInfo {
  readonly sprite: Sprite;
  /** Outline width in logical px. */
  readonly width: number;
}

const info = new WeakMap<Container, RimInfo>();

export function rimInfo(c: Container): RimInfo | undefined {
  return info.get(c);
}

export class SolidRims {
  private readonly rims: { root: Container; areas: readonly Area[] }[] = [];

  /**
   * A solid prop's art with a cream rim traced round it behind the art; `scan` fades the rim in as the
   * specimen nears `areas` (its colliders). `art` is the prop as drawn, in the same space as `s`.
   */
  wrap(art: Container, s: Sprite, areas: readonly Area[]): Container {
    const root = new Container();
    root.label = SOLID_RIM_LABEL;
    // Trace the texture the prop actually shows (manifest art or its painted fallback).
    const shown = art instanceof PixiSprite ? art : art.children.find(child => child instanceof PixiSprite);
    const source = shown?.texture.source.resource as CanvasImageSource | undefined;
    if (shown && source) {
      const p = RIM_WIDTH + 2;
      const tex = paintedTexture(`rim|${shown.texture.source.uid}|${s.w}|${s.h}`, s.w + p * 2, s.h + p * 2, (g) => {
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * TAU;
          g.drawImage(source, p + Math.cos(a) * RIM_WIDTH, p + Math.sin(a) * RIM_WIDTH, s.w, s.h);
        }
        g.globalCompositeOperation = 'source-in';
        g.fillStyle = RIM;
        g.fillRect(0, 0, s.w + p * 2, s.h + p * 2);
        g.globalCompositeOperation = 'destination-out';
        g.drawImage(source, p, p, s.w, s.h);
        g.globalCompositeOperation = 'source-over';
      });
      const rim = new PixiSprite(tex);
      rim.position.set(s.x - p, s.y - p);
      root.addChild(rim);
    } else {
      const g = new Graphics();
      for (const { x, y, w, h } of areas) g.roundRect(x - 2, y - 2, w + 4, h + 4, Math.min(7, w / 3, h / 3)).stroke({ color: RIM, width: RIM_WIDTH });
      root.addChild(g);
    }
    root.alpha = RIM_REST;
    made.add(root);
    info.set(root, { sprite: s, width: RIM_WIDTH });
    this.rims.push({ root, areas });
    const both = new Container();
    both.addChild(root, art);
    return both;
  }

  /** Fade each rim in by how close the nearest joint of the specimen is to its prop's colliders. */
  scan(xs: ArrayLike<number>, ys: ArrayLike<number>): void {
    for (const rim of this.rims) {
      let best = Infinity;
      for (const a of rim.areas) {
        for (let i = 0; i < xs.length; i++) {
          const dx = Math.max(a.x - xs[i]!, 0, xs[i]! - a.x - a.w);
          const dy = Math.max(a.y - ys[i]!, 0, ys[i]! - a.y - a.h);
          const d = dx * dx + dy * dy;
          if (d < best) best = d;
        }
      }
      const near = Math.min(1, Math.max(0, (RIM_FAR - Math.sqrt(best)) / (RIM_FAR - RIM_NEAR)));
      rim.root.alpha = RIM_REST + (1 - RIM_REST) * near * near * (3 - 2 * near);
    }
  }
}
