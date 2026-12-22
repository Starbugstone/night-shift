// The cream rim every solid obstacle wears, in every room (REGRESSIONS A3). Both room stages draw their solid
// furniture through `SolidRims.wrap`: the interior building (src/abduct/views/building.ts `BuildingView`) and
// the single-screen rooms (src/abduct/views/single-screen.ts `SingleScreenStage`). Moving solids wear it too
// (2026-11-29 phone report: the swinging "No sleeping" sign had none): the single-screen fixtures (`RoomFixtures`)
// and every deep hazard that collides (src/abduct/views/hazards.ts) put their rim inside the container that moves
// their art, so it follows by transform with no per-frame work; `outline` and `frame` rim the solids drawn from
// shapes instead of one piece of art. Decor never goes through here.
// The L1 bedroom once drew its furniture with no rim because the training-room view drew straight from the art;
// `tests/abduct-solid-rims.test.ts` builds every room.
// Context loss: the traced rims are `paintedTexture`s (repainted after their source, in creation order), the others
// are Graphics and white boxes, so no rim needs a restorer of its own (docs/PIXI-MIGRATION.md rule 13).
import { Container, Graphics, Sprite as PixiSprite } from 'pixi.js';
import { paintedTexture } from '../../core/gfx/textures';
import type { Area, Sprite } from '../rooms/layout';
import { wallFaces } from '../solid-walls';
import { TAU, box, placeBox } from './pieces';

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

/** Whose rim a colliding hazard's is (`RimInfo.owner`): its place in the building's hazard list, and its name. */
export function hazardRimOwner(index: number, spec: { readonly name: string }): string {
  return `hazard:${index}:${spec.name}`;
}

/** Whose rim a wall's, floor's or ceiling's is (`RimInfo.owner`): its place in the list the simulation collides with. */
export function wallRimOwner(index: number): string {
  return `wall:${index}`;
}

/** Every rim `SolidRims.wrap` made, so a test can tell the shared rim from a hand-drawn look-alike. */
const made = new WeakSet<Container>();

/** True when `c` is a rim made by `SolidRims.wrap`. */
export function isSolidRim(c: Container): boolean {
  return made.has(c);
}

/** What a rim belongs to, readable from the display tree (tests). */
export interface RimInfo {
  /** The art it traces, in its parent's space (none for `outline` and `frame` rims). */
  readonly sprite?: Sprite;
  /** The solid it belongs to (`fixture:sign`, `hazard:<name>`, `wall:<index>`); none for still furniture. */
  readonly owner?: string;
  /** Outline width in logical px. */
  readonly width: number;
}

/** A rectangular rim round a panel that slides, grows or retracts (gates, pop-ups): `place` moves its edges. */
export class RimFrame {
  private readonly edges = [0, 1, 2, 3].map(() => box(0, 0, 1, 1, RIM));

  constructor(readonly root: Container) {
    root.addChild(...this.edges);
  }

  /** Trace the panel at x, y, w x h (parent space); a panel with no size hides its rim. */
  place(x: number, y: number, w: number, h: number): void {
    const on = w > 0.5 && h > 0.5;
    this.root.visible = on;
    if (!on) return;
    const r = RIM_WIDTH;
    const e = this.edges;
    placeBox(e[0]!, x - r, y - r, w + 2 * r, r);
    placeBox(e[1]!, x - r, y + h, w + 2 * r, r);
    placeBox(e[2]!, x - r, y, r, h);
    placeBox(e[3]!, x + w, y, r, h);
  }
}

const info = new WeakMap<Container, RimInfo>();

export function rimInfo(c: Container): RimInfo | undefined {
  return info.get(c);
}

export class SolidRims {
  private readonly rims: { root: Container; areas: readonly Area[] }[] = [];

  /**
   * A solid prop's art with a cream rim traced round it behind the art; `scan` fades the rim in as the
   * specimen nears `areas` (its colliders). `art` is the prop as drawn, in the same space as `s`. A moving solid
   * puts the result inside the container that moves it, names itself in `owner`, and hands in areas it keeps
   * up to date (its live collider, or a box its view moves).
   */
  wrap(art: Container, s: Sprite, areas: readonly Area[], owner?: string): Container {
    const root = this.rim(areas, s, owner);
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
    const both = new Container();
    both.addChild(root, art);
    return both;
  }

  /**
   * The rim of a solid drawn from shapes (a fan blade, a gear face), stroked along `path` in the caller's space.
   * The caller adds it directly behind the art, in the container that moves the art.
   */
  outline(owner: string, areas: readonly Area[], path: (g: Graphics) => Graphics): Container {
    const root = this.rim(areas, undefined, owner);
    root.addChild(path(new Graphics()).stroke({ color: RIM, width: RIM_WIDTH }));
    return root;
  }

  /** The rim of a panel that changes size (`RimFrame.place` each frame); add `root` directly behind the panel. */
  frame(owner: string, areas: readonly Area[]): RimFrame {
    return new RimFrame(this.rim(areas, undefined, owner));
  }

  /**
   * The rims of a room's own walls, floors and ceilings, on every face a body can touch (`wallFaces`,
   * src/abduct/solid-walls.ts), so each opening shows as the gap between two outlined ends (REGRESSIONS A16).
   * `walls` is the list the simulation collides with. Add the result over the wall paint.
   */
  walls(walls: readonly Area[], rooms: readonly Area[]): Container {
    const all = new Container();
    wallFaces(walls, rooms, RIM_WIDTH).forEach(({ strips }, i) => {
      if (strips.length === 0) return;
      const root = this.rim(strips, undefined, wallRimOwner(i));
      for (const { x, y, w, h } of strips) root.addChild(box(x, y, w, h, RIM));
      all.addChild(root);
    });
    return all;
  }

  private rim(areas: readonly Area[], sprite: Sprite | undefined, owner: string | undefined): Container {
    const root = new Container();
    root.label = SOLID_RIM_LABEL;
    root.alpha = RIM_REST;
    made.add(root);
    info.set(root, { sprite, owner, width: RIM_WIDTH });
    this.rims.push({ root, areas });
    return root;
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

/**
 * Fit `out` round a panel w x h hung from its top centre (x, y) and turned by `angle` (a swinging sign, lamp or
 * hinged gate), so its rim fades in as the specimen nears where the panel is now. Writes `out`, allocates nothing.
 */
export function fitSwing(out: Area, x: number, y: number, w: number, h: number, angle: number): Area {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const hx = Math.abs(cos) * w / 2 + Math.abs(sin) * h / 2;
  const hy = Math.abs(sin) * w / 2 + Math.abs(cos) * h / 2;
  out.x = x - sin * h / 2 - hx;
  out.y = y + cos * h / 2 - hy;
  out.w = hx * 2;
  out.h = hy * 2;
  return out;
}
