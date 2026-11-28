import { paintedTexture } from '../core/gfx/textures';
import { gt } from '../i18n';
import { Container, Graphics } from 'pixi.js';
import { ART } from '../art-manifest';
import type { Assets } from '../contracts';
import { artSprite } from '../ui/views/art';
import type { RoamingApe } from './roam';
import { PickupLook } from './views/pickup-look';

const APE_KEY = 'flight/ape_roaming';

function apeShape(reed: boolean): Graphics {
  const g = new Graphics();
  return g.ellipse(-7, 16, 6, 7).ellipse(7, 16, 6, 7).fill('#553d49')
    .ellipse(0, 0, 16, 19).fill(reed ? '#d49283' : '#895e55')
    .ellipse(-19, 11, 7, 11).ellipse(19, 11, 7, 11).fill('#b48667')
    .ellipse(0, -12, 12, 13).fill(reed ? '#946e71' : '#533c47')
    .ellipse(0, -17, 8, 5).fill('#e0ac80');
}

function troopPose(assets: Assets, reed: boolean): Container {
  const sprite = artSprite(assets, APE_KEY);
  const pose = sprite ?? apeShape(reed);
  if (reed) {
    if (sprite) {
      const img = assets.get(APE_KEY)!;
      // Pixi tint multiplies. Lift the chestnut base before tinting it to Reed's lighter HUD fur.
      sprite.texture = paintedTexture('reed|' + APE_KEY, sprite.width, sprite.height, (g, w, h) => {
        g.save();
        g.filter = 'brightness(1.55)';
        g.drawImage(img, 0, 0, w, h);
        g.restore();
      });
    }
    pose.tint = 0xe1febc;
  }
  return pose;
}

/**
 * A roaming ape (L8): a town pickup like any other, drawn with the shared `PickupLook` (glint,
 * segmented lock ring, name tag near the saucer, gone at once when caught). Its own part is the ape
 * walking its trail: it turns to face its way, scratches at home and bolts from the saucer's shadow.
 */
export class RoamView {
  readonly look: PickupLook;
  private readonly body: Container;

  constructor(assets: Assets, private readonly ape: RoamingApe, troopName: string, light: boolean) {
    const { w, h } = ART[APE_KEY]!;
    this.look = new PickupLook(w, h, gt(troopName));
    this.body = troopPose(assets, light);
    this.look.body.addChild(this.body);
  }

  get root(): Container {
    return this.look.root;
  }

  /**
   * `shown`: not caught yet and on screen; `progress`: the hover lock on this ape (0 … 1); (sx, sy):
   * the saucer, for the name tag; `camX`: the view's left edge.
   */
  sync(shown: boolean, t: number, rm: boolean, progress: number, sx: number, sy: number, camX: number): void {
    const ape = this.ape;
    this.look.sync(shown, ape.x, ape.y, progress, false, t, rm, Math.hypot(sx - ape.x, sy - ape.y), camX);
    if (!shown) return;
    const scratch = !rm && ape.pose === 'scratch' ? Math.sin(t * 19) * 0.14 : 0;
    this.body.rotation = ape.facing + scratch;
    this.body.y = !rm && ape.pose === 'bolt' ? -4 * Math.abs(Math.sin(t * 30)) : 0;
  }
}
