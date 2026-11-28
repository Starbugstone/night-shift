// v0.2 helpers & bay: the Options gear, painted once through the texture kit.
import type { Texture } from 'pixi.js';
import { paintedTexture } from '../../core/gfx/textures';
import { C } from '../theme';

/** An eight-tooth gear with a hole, in `color`, inked like the other menu icons. */
export function gearTexture(size: number, color: string = C.text): Texture {
  return paintedTexture(`icon|gear|${size}|${color}`, size, size, (g, w) => {
    const c = w / 2;
    const outer = w * 0.44;
    const inner = w * 0.33;
    const teeth = 8;
    g.beginPath();
    for (let i = 0; i < teeth * 2; i++) {
      const a0 = (i / (teeth * 2)) * Math.PI * 2 - Math.PI / 2;
      const a1 = ((i + 1) / (teeth * 2)) * Math.PI * 2 - Math.PI / 2;
      const r = i % 2 === 0 ? outer : inner;
      g.arc(c, c, r, a0, a1);
    }
    g.closePath();
    g.moveTo(c + w * 0.14, c);
    g.arc(c, c, w * 0.14, 0, Math.PI * 2, true);
    g.fillStyle = color;
    g.fill('evenodd');
    g.lineJoin = 'round';
    g.lineWidth = Math.max(1.5, w * 0.05);
    g.strokeStyle = C.ink;
    g.stroke();
  });
}
