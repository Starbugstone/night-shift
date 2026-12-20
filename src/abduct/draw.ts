// The specimen's look in every room: one sprite per body part from its art family (a painted fallback when the art is
// missing), posed on the ragdoll's joints each frame. The room view itself is src/abduct/deep-view.ts.
import { ApeLimbProjection, apeFallback } from './monolith-art';
import { Container, Sprite } from 'pixi.js';
import { ART, type ArtSpec } from '../art-manifest';
import type { GameContext } from '../contracts';
import { HUD_ROW } from '../ui/views/hud';
import { artSprite } from '../ui/views/art';
import { humanPartKey } from './human-parts';
import { clamp, Joint, type Ragdoll } from './ragdoll';
import { addDetail, type LooseDetail } from './views/loose-detail';
import { type Human } from './rooms/layout';
import { INK, bitmap } from './views/pieces';
import { ellipse, roundBox } from './views/room-art';

/** The room's restart button (the room scene hit-tests it). */
export const RESTART = { x: 422, y: HUD_ROW.y, w: 104, h: HUD_ROW.h };

interface Part extends ArtSpec {
  key: string;
  color: string;
}

function part(key: string, color: string): Part {
  return { key, color, ...ART[key]! };
}

const SHIRTS: Record<Human, string> = {
  mabel: '#8f567a', nora: '#b46a52', len: '#53749f',
  doyle: '#ac5961', larry: '#6482a6', dave: '#a284be', barb: '#dd6269',
  gary: '#e9b258', nigel: '#416790', kev: '#ae73bd', mayor: '#575783',
  // L5 pier code (bubbles is drawn by src/abduct/dolphin-art.ts)
  bubbles: '#6f86a8', pete: '#3f5b7a', sal: '#8a6f9a',
  // v4 L8
  flint: '#855944', reed: '#a87e56', echo: '#62617d',
  // L7 cruise code
  sterling: '#eef0f4', marco: '#f4f1ea', greg: '#e36a8c',
  // L6 clinic code
  hank: '#b98b5e', osei: '#4f8f8a', pemberton: '#c9cfe0',
  // v4 L9 1955
  rodney: '#8a9254', black_knight: '#4e3e48', tom_enchanter: '#815e7b',
  artie: '#965b78', penny: '#a57d48', moe: '#90a5ab',
  doc: '#e0d6b1', buff: '#533752', marvin: '#88516c',
  // v4 1953
  forester: '#e1dcd1', van_bell: '#776b9b', collier: '#474253',
};
const PANTS: Record<Human, string> = {
  mabel: '#514965', nora: '#555b71', len: '#53749f',
  doyle: '#904951', larry: '#b4977f', dave: '#76569c', barb: '#744451',
  gary: '#926861', nigel: '#374e6c', kev: '#62496d', mayor: '#443d5c',
  // L5 pier code
  bubbles: '#dfe8f0', pete: '#e2c25a', sal: '#4c4a62',
  // v4 L8
  flint: '#855944', reed: '#a87e56', echo: '#62617d',
  // L7 cruise code
  sterling: '#2c3550', marco: '#3a3a44', greg: '#5aa6c8',
  // L6 clinic code
  hank: '#7f8aa8', osei: '#3f7773', pemberton: '#c9cfe0',
  // v4 L9 1955
  rodney: '#634a43', black_knight: '#574657', tom_enchanter: '#554353',
  artie: '#784960', penny: '#415063', moe: '#54576a',
  doc: '#8b7258', buff: '#5b536b', marvin: '#39304e',
  // v4 1953
  forester: '#594f69', van_bell: '#3f415f', collier: '#463e55',
};

export interface SpecimenArt {
  readonly root: Container;
  sync(body: Ragdoll, awake: boolean, breath: number): void;
}

function boneArt(ctx: GameContext, p: Part, head: boolean, awake: boolean): Sprite {
  const image = artSprite(ctx.assets, p.key, p.w, p.h) ?? apeFallback(p.key, p.w, p.h);
  if (image) {
    image.anchor.set(0.5, head ? 1 : 5 / p.h);
    return image;
  }
  const top = head ? -p.h : -5;
  return bitmap(p.key, -p.w / 2, top, p.w, p.h, (g) => {
    g.translate(p.w / 2, -top);
    g.lineWidth = 3;
    roundBox(g, -p.w / 2 + 2, top + 2, p.w - 4, p.h - 4, head ? 26 : 12, p.color, INK);
    if (head) {
      if (p.key.startsWith('human/doc_')) {
        ellipse(g, -19, -63, 13, 14, '#e8ddcc', INK);
        ellipse(g, 14, -67, 15, 11, '#f1e5d3', INK);
        ellipse(g, 0, -72, 14, 7, '#f1e5d3');
      } else if (p.key.startsWith('human/buff_') || p.key.startsWith('human/marvin_')) {
        ellipse(g, -4, -66, 25, 11, INK);
        ellipse(g, 11, -69, 15, 9, p.key.startsWith('human/marvin_') ? '#4a303c' : '#474258');
      }
      ellipse(g, -12, -47, 4, awake ? 6 : 1.2, INK);
      ellipse(g, 12, -47, 4, awake ? 6 : 1.2, INK);
      ellipse(g, 6, -27, 6, awake ? 8 : 4, '#76434c');
    }
  });
}

export class HumanArt implements SpecimenArt {
  readonly root = new Container();
  private readonly bones: { joint: Joint; end: Joint; arm: boolean; torso: boolean; far: boolean; sprite: Container; flex: number }[] = [];
  private readonly details: LooseDetail[] = [];
  private lastTime = -1;
  private readonly ape: ApeLimbProjection | null; // v4 L8
  private readonly sleeping: Sprite;
  private readonly awake: Sprite;

  constructor(human: Human, private readonly ctx: GameContext) {
    const skin = human === 'marvin' ? '#9e6047' : '#d5a182';
    const head = part(humanPartKey(human, 'head'), skin);
    const awakeHead = part(humanPartKey(human, 'head_awake'), skin);
    const torso = part(humanPartKey(human, 'torso'), SHIRTS[human]);
    const upperArm = part(humanPartKey(human, 'upper_arm'), SHIRTS[human]);
    const lowerArm = part(humanPartKey(human, 'lower_arm'), human === 'marvin' ? skin : '#c18b77');
    const upperLeg = part(humanPartKey(human, 'upper_leg'), PANTS[human]);
    const lowerLeg = part(humanPartKey(human, 'lower_leg'), PANTS[human]);
    this.ape = human === 'echo' || human === 'flint' || human === 'reed' ? new ApeLimbProjection() : null; // v4 L8
    const parts = [
      [upperArm, Joint.Neck, Joint.FarElbow], [lowerArm, Joint.FarElbow, Joint.FarHand],
      [upperLeg, Joint.Pelvis, Joint.FarKnee], [lowerLeg, Joint.FarKnee, Joint.FarFoot],
      [upperLeg, Joint.Pelvis, Joint.NearKnee], [lowerLeg, Joint.NearKnee, Joint.NearFoot],
      [torso, Joint.Neck, Joint.Pelvis], [upperArm, Joint.Neck, Joint.NearElbow],
      [lowerArm, Joint.NearElbow, Joint.NearHand],
    ] as const;
    for (const [p, joint, end] of parts) {
      // labelled with its art key: tests/abduct-sleeper-rest.test.ts reads where each part is drawn
      const sprite = new Container({ label: p.key });
      sprite.addChild(boneArt(ctx, p, false, false));
      const far = this.bones.length < 4;
      if (far && this.ape) sprite.tint = 0x9c9bb2; // v4 L8
      else if (far) sprite.alpha = 0.73;
      this.bones.push({ joint, end, arm: p === upperArm, torso: p === torso, far, sprite, flex: 0 });
      this.root.addChild(sprite);
    }
    this.sleeping = boneArt(ctx, head, true, false);
    this.awake = boneArt(ctx, awakeHead, true, true);
    const neck = new Container({ label: head.key });
    neck.addChild(this.sleeping, this.awake);
    this.bones.push({ joint: Joint.Neck, end: Joint.Head, arm: false, torso: false, far: false, sprite: neck, flex: 0 });
    this.root.addChild(neck);
    for (const bone of this.bones) {
      const detail = addDetail(human, bone.end, bone.sprite);
      if (detail) this.details.push(detail);
    }
  }

  sync(body: Ragdoll, awake: boolean, breath: number): void {
    this.awake.visible = awake;
    this.sleeping.visible = !awake;
    this.ape?.sync(body); // v4 L8
    const rm = this.ctx.reducedMotion;
    const dt = this.lastTime < 0 ? 0 : clamp(this.ctx.time - this.lastTime, 0, 0.05);
    this.lastTime = this.ctx.time;
    for (const bone of this.bones) {
      const { joint, end, arm, torso, far, sprite } = bone;
      let x = body.x[joint]!;
      let y = body.y[joint]!;
      if (arm) {
        x += (body.x[Joint.Pelvis]! - x) * 0.15;
        y += (body.y[Joint.Pelvis]! - y) * 0.15;
      }
      if (this.ape && !torso && end !== Joint.Head) { // v4 L8
        this.ape.place(sprite, joint, end, far, x, y, body.x[end]!, body.y[end]!);
        continue;
      }
      sprite.position.set(x, y);
      sprite.rotation = Math.atan2(body.y[end]! - y, body.x[end]! - x) + (end === Joint.Head ? Math.PI / 2 : -Math.PI / 2);
      if (torso) sprite.scale.set(1 + breath * 0.07, 1 - breath * 0.012);
      // Cloth bunches at a snagged cuff or ankle, then springs back as the limb comes free.
      if (end === Joint.NearHand || end === Joint.FarHand || end === Joint.NearFoot || end === Joint.FarFoot) {
        const strain = body.touching(end) ? clamp((Math.hypot(body.beamX - body.chestX, body.beamY - body.chestY) - 24) / 55, 0, 1) : 0;
        bone.flex = rm ? 0 : bone.flex + (strain - bone.flex) * Math.min(1, dt * 18);
        sprite.scale.set(1 + 0.065 * bone.flex, 1 - 0.035 * bone.flex);
        // A drowsy wrist or toe twitch at the top of a snore. Keep planted feet planted.
        if (!rm && !awake && !body.touching(end)) sprite.rotation += (far ? -0.055 : 0.055) * breath ** 5;
      }
    }
    for (const detail of this.details) detail.sync(body, dt, rm);
  }
}
