// Zib in the cockpit, drawn from primitives (no art needed) and animated from `Pilot`
// (src/flight/pilot.ts). Built once; `sync` only moves, rotates, scales and toggles. Local
// coordinates have the dome's centre at the origin and fit inside the glass (radius DOME_R).
import { Container, Graphics } from 'pixi.js';
import { GLOW, glowTexture, Glow } from '../core/gfx/glow';
import { batched } from '../core/gfx/shapes';
import { C } from '../ui/theme';
import type { Pilot, PilotEyes, PilotMouth } from './pilot';

/** Radius of the cockpit glass the pilot sits under. */
export const DOME_R = 33;

const SKIN = '#76d3b0';
const SKIN_DARK = '#4d9d89';
const INK = C.ink;
const TONGUE = '#ff7aa8';
const MOUTH = '#3a1830';
const SCARF = '#cb7292';
const STRIPE = '#f3cd85';

const HEAD_Y = -3;
const WHEEL_Y = 22;
const WHEEL_R = 7;
const SHOULDER_X = 9;
const SHOULDER_Y = 12;
/** Grip angles on the wheel rim at ten-to-two. */
const GRIP_L = -Math.PI * 5 / 6;
const GRIP_R = -Math.PI / 6;
const ARM_LEN = 10;

class Eye {
  readonly root = new Container();
  private readonly white: Graphics;
  private readonly pupil = new Container();
  private readonly spiral = new Container();
  private readonly cross: Graphics;
  private readonly shut: Graphics;
  private readonly squeeze: Graphics;
  private readonly happy: Graphics;
  private readonly lid: Graphics;
  private readonly open = new Container();

  constructor(x: number, y: number, private readonly rx: number, private readonly ry: number, side: 1 | -1) {
    this.root.position.set(x, y);
    this.white = new Graphics().ellipse(0, 0, rx, ry).fill('#fff4dc').stroke({ color: INK, width: 1.35 });
    this.pupil.addChild(new Graphics().ellipse(0, 0, rx * 0.64, ry * 0.7).fill(INK).circle(-rx * 0.18, -ry * 0.32, rx * 0.23).fill(0xffffff));
    const sp = new Graphics();
    // a three-turn spiral, drawn once and spun
    sp.moveTo(0, 0);
    for (let i = 1; i <= 36; i++) {
      const a = i * 0.52;
      const r = (i / 36) * rx * 0.78;
      sp.lineTo(Math.cos(a) * r, Math.sin(a) * r * (ry / rx));
    }
    sp.stroke({ color: INK, width: 1.4, cap: 'round' });
    this.spiral.addChild(sp);
    const k = rx * 0.55;
    this.cross = new Graphics().moveTo(-k, -k).lineTo(k, k).moveTo(k, -k).lineTo(-k, k).stroke({ color: INK, width: 2.2, cap: 'round' });
    this.shut = new Graphics().moveTo(-rx * 0.9, 0).quadraticCurveTo(0, ry * 0.55, rx * 0.9, 0).stroke({ color: INK, width: 2.2, cap: 'round' });
    // > <  screwed shut
    this.squeeze = new Graphics().moveTo(-side * rx * 0.7, -ry * 0.5).lineTo(side * rx * 0.6, 0).lineTo(-side * rx * 0.7, ry * 0.5)
      .stroke({ color: INK, width: 2.2, cap: 'round', join: 'round' });
    this.happy = new Graphics().moveTo(-rx * 0.85, ry * 0.25).quadraticCurveTo(0, -ry * 0.75, rx * 0.85, ry * 0.25).stroke({ color: INK, width: 2.4, cap: 'round' });
    // heavy upper lid: skin over the top half of the eye
    this.lid = new Graphics().moveTo(-rx - 0.6, 0).arc(0, 0, rx + 0.6, Math.PI, 0).closePath().fill(SKIN_DARK)
      .moveTo(-rx - 0.6, 0).lineTo(rx + 0.6, 0).stroke({ color: INK, width: 1.8, cap: 'round' });
    this.lid.scale.y = ry / rx;
    this.open.addChild(this.white, this.pupil, this.spiral, this.lid);
    this.root.addChild(this.open, this.cross, this.shut, this.squeeze, this.happy);
  }

  sync(mode: PilotEyes, lookX: number, lookY: number, spin: number): void {
    const opened = mode === 'open' || mode === 'wide' || mode === 'spin' || mode === 'lid';
    this.open.visible = opened;
    this.cross.visible = mode === 'x';
    this.shut.visible = mode === 'shut';
    this.squeeze.visible = mode === 'squeeze';
    this.happy.visible = mode === 'happy';
    if (!opened) return;
    const wide = mode === 'wide';
    this.open.scale.set(wide ? 1.1 : 1);
    this.pupil.visible = mode !== 'spin';
    this.spiral.visible = mode === 'spin';
    this.spiral.rotation = spin;
    this.lid.visible = mode === 'lid';
    // council R10 (Fable): under the heavy lid a full pupil filled the open half of the eye and read as sunglasses
    this.pupil.scale.set(wide ? 0.75 : mode === 'lid' ? 0.6 : 1);
    this.pupil.position.set(lookX * this.rx * 0.28, lookY * this.ry * 0.25 + (mode === 'lid' ? this.ry * 0.25 : 0));
  }
}

/** Zib: head, cream eyes, wobbly antennae, a mouth for every mood and both hands on the wheel. */
export class PilotView {
  readonly root = new Container();
  private readonly body = new Container();
  private readonly head = new Container();
  private readonly antL = new Container();
  private readonly antR = new Container();
  // normal blend: an additive 7 px halo between the stalk and the bobble split the saucer's batch
  private readonly tipL = new Glow(glowTexture(GLOW.mint));
  private readonly tipR = new Glow(glowTexture(GLOW.mint));
  private readonly eyeL = new Eye(-7.2, -2.3, 6.5, 7.6, 1);
  private readonly eyeR = new Eye(7.1, -1.8, 6.7, 7.8, -1);
  private readonly scarfTail = new Graphics();
  private readonly mouths: Record<PilotMouth, Container>;
  private readonly tongueTip = new Container();
  private readonly openMouth = new Container();
  private readonly wheel = new Container();
  private readonly armL: Graphics;
  private readonly armR: Graphics;
  private readonly handL: Graphics;
  private readonly handR: Graphics;
  private readonly sweat: Graphics;
  private readonly note: Graphics;
  private readonly stars: Graphics[] = [];
  coverEars = false;
  private mouthOn: PilotMouth = 'tongue';

  constructor() {
    this.body.addChild(new Graphics().ellipse(0, 14, 12, 8).fill('#468c89').stroke({ color: INK, width: 2 })
      .poly([-7, 10, 0, 17, 7, 10]).fill('#f6e3b9').poly([0, 14, 3, 18, 1, 22, -2, 18]).fill('#74364f'));

    for (const [ant, tip, side] of [[this.antL, this.tipL, -1], [this.antR, this.tipR, 1]] as const) {
      ant.position.set(side * 5, -13);
      const stalk = new Graphics();
      for (const [width, color] of [[3.9, INK], [2, SKIN]] as const) {
        stalk.moveTo(0, 1).bezierCurveTo(side * 4, -9, side * 13, -15, side * 13, -8)
          .stroke({ color, width, cap: 'round' });
      }
      tip.place(side * 13, -8, 6, 6, 0.55);
      ant.addChild(stalk, tip, new Graphics().circle(side * 13, -8, 3.2).fill(C.mint)
        .stroke({ color: INK, width: 1.4 }).circle(side * 13 - 0.7, -9, 0.9).fill('#e8fff3'));
    }

    const skull = new Graphics().moveTo(-15.6, 3).bezierCurveTo(-17.8, -10, -10, -17.5, 0, -17.5)
      .bezierCurveTo(12, -18, 17.2, -9, 16, 2).bezierCurveTo(15, 11, 8, 16.5, 1, 16.5)
      .bezierCurveTo(-7, 16.5, -14, 12, -15.6, 3).closePath().fill(SKIN).stroke({ color: INK, width: 1.8 })
      .moveTo(-11, -10.5).quadraticCurveTo(-8, -14.2, -3, -14.6).stroke({ color: '#afebcd', width: 1.8, cap: 'round' })
      .moveTo(-11, -10.2).quadraticCurveTo(-9, -12.5, -6, -12.1)
      .moveTo(4.4, -11.8).quadraticCurveTo(7.4, -12.8, 10.2, -10.6).stroke({ color: '#346659', width: 1.2, cap: 'round' });

    // mouths
    const tongue = new Container();
    tongue.addChild(new Graphics().moveTo(-5, 0).quadraticCurveTo(0, 2.6, 5, 0).stroke({ color: INK, width: 1.8, cap: 'round' }));
    this.tongueTip.addChild(new Graphics().roundRect(-2.2, -0.5, 4.4, 5.6, 2.2).fill(TONGUE).stroke({ color: INK, width: 1.3 })
      .moveTo(0, 0.8).lineTo(0, 3.4).stroke({ color: '#d14f80', width: 0.9 }));
    tongue.addChild(this.tongueTip);
    const grin = new Container();
    grin.addChild(new Graphics().moveTo(-7.5, -0.5).quadraticCurveTo(0, 10, 7.5, -0.5).closePath().fill(MOUTH).stroke({ color: INK, width: 1.8, join: 'round' })
      .moveTo(-6.4, -0.1).quadraticCurveTo(0, 2, 6.4, -0.1).quadraticCurveTo(2, 3.3, -2, 2).closePath().fill('#fff4dc')
      .ellipse(0, 5, 3, 1.6).fill(TONGUE));
    this.openMouth.addChild(new Graphics().ellipse(0, 0, 4.2, 4.8).fill(MOUTH).stroke({ color: INK, width: 1.8 })
      .ellipse(0, 2.6, 2.6, 1.6).fill(TONGUE));
    const open = new Container();
    open.addChild(this.openMouth);
    const teeth = new Container();
    teeth.addChild(new Graphics().roundRect(-6.5, -2.6, 13, 5.2, 2).fill(0xffffff).stroke({ color: INK, width: 1.6 })
      .moveTo(-6, 0).lineTo(6, 0).moveTo(-3, -2.4).lineTo(-3, 2.4).moveTo(0, -2.4).lineTo(0, 2.4).moveTo(3, -2.4).lineTo(3, 2.4)
      .stroke({ color: INK, width: 0.9 }));
    const wavy = new Container();
    wavy.addChild(new Graphics().moveTo(-6, 0).quadraticCurveTo(-4.5, -2, -3, 0).quadraticCurveTo(-1.5, 2, 0, 0)
      .quadraticCurveTo(1.5, -2, 3, 0).quadraticCurveTo(4.5, 2, 6, 0).stroke({ color: INK, width: 1.7, cap: 'round' }));
    const whistle = new Container();
    whistle.addChild(new Graphics().circle(2, 0.5, 2).fill(MOUTH).stroke({ color: INK, width: 1.5 }));
    const puff = new Container();
    puff.addChild(new Graphics().moveTo(-2.5, 0.5).lineTo(2.5, 0.5).stroke({ color: INK, width: 1.8, cap: 'round' }));
    this.mouths = { tongue, grin, open, teeth, wavy, whistle, puff };
    const mouth = new Container();
    mouth.position.set(0, 6.5);
    for (const k of Object.keys(this.mouths) as PilotMouth[]) {
      const m = this.mouths[k];
      m.visible = k === this.mouthOn;
      mouth.addChild(m);
    }

    this.head.position.set(0, HEAD_Y);
    this.head.addChild(this.antL, this.antR, skull, this.eyeL.root, this.eyeR.root, mouth);
    const scarf = new Graphics().moveTo(-13, 7).quadraticCurveTo(-1, 14, 12.5, 7.5)
      .quadraticCurveTo(16, 11, 12, 15).quadraticCurveTo(0, 21, -13, 14).quadraticCurveTo(-16, 10, -13, 7)
      .closePath().fill(SCARF).stroke({ color: INK, width: 1.6 })
      .moveTo(-6, 11).lineTo(-7, 16).moveTo(6, 11.7).lineTo(7, 16).stroke({ color: STRIPE, width: 2.5 });
    this.scarfTail.moveTo(1, -3).bezierCurveTo(-10, -8, -16, 3, -28, -2)
      .lineTo(-29, 5).bezierCurveTo(-17, 11, -9, 0, 1, 4).closePath().fill(SCARF).stroke({ color: INK, width: 1.6 })
      .moveTo(-9, -3.7).lineTo(-8, 3).moveTo(-20, 0).lineTo(-20.5, 6.2).stroke({ color: STRIPE, width: 2.8 });
    for (let i = 0; i < 3; i++) {
      this.scarfTail.moveTo(-28.5, i * 2.4 - 1).lineTo(-32, i * 2.4 - 2).stroke({ color: SCARF, width: 1.4 });
    }
    this.scarfTail.label = 'zib-scarf-tail';
    this.scarfTail.position.set(-10, 11);
    this.body.addChild(this.head, this.scarfTail, scarf);

    // dizzy stars round the head
    for (let i = 0; i < 3; i++) {
      const s = new Graphics();
      for (let k = 0; k < 10; k++) {
        const a = -Math.PI / 2 + k * Math.PI / 5;
        const r = k % 2 === 0 ? 3.2 : 1.4;
        if (k === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      s.closePath().fill(C.amberHi).stroke({ color: INK, width: 1 });
      this.stars.push(s);
    }

    // sweat drop and a whistled note
    this.sweat = new Graphics().moveTo(0, -3.2).quadraticCurveTo(2.6, 0.6, 0, 2.2).quadraticCurveTo(-2.6, 0.6, 0, -3.2)
      .fill('#bfe8ff').stroke({ color: INK, width: 1.1 });
    this.note = new Graphics().ellipse(0, 0, 2, 1.5).fill(C.mint).moveTo(1.8, 0).lineTo(1.8, -6).lineTo(4.2, -4.6)
      .stroke({ color: C.mint, width: 1.3, cap: 'round', join: 'round' });

    // the steering wheel: rim, three spokes and a horn button
    this.wheel.position.set(0, WHEEL_Y);
    const rim = batched(new Graphics()).circle(0, 0, WHEEL_R).stroke({ color: INK, width: 4.4 }).circle(0, 0, WHEEL_R).stroke({ color: '#a06a4a', width: 2.4 })
      .moveTo(0, 0).lineTo(0, WHEEL_R).moveTo(0, 0).lineTo(-WHEEL_R * 0.87, -WHEEL_R * 0.5).moveTo(0, 0).lineTo(WHEEL_R * 0.87, -WHEEL_R * 0.5)
      .stroke({ color: INK, width: 2 })
      .circle(0, 0, 3).fill(C.amberHi).stroke({ color: INK, width: 1.4 });
    this.wheel.addChild(rim);

    const arm = (): Graphics => new Graphics().roundRect(0, -2.1, ARM_LEN, 4.2, 2.1).fill(SKIN).stroke({ color: INK, width: 1.5 });
    this.armL = arm();
    this.armR = arm();
    const hand = (): Graphics => new Graphics().circle(0, 0, 3.3).fill(SKIN).stroke({ color: INK, width: 1.6 })
      .circle(-1.4, -2.4, 1.4).fill(SKIN).stroke({ color: INK, width: 1 });
    this.handL = hand();
    this.handR = hand();
    this.handR.scale.x = -1;

    const dash = new Graphics().moveTo(-24, 14).quadraticCurveTo(0, 20, 24, 14)
      .quadraticCurveTo(16, 30, 0, 30).quadraticCurveTo(-16, 30, -24, 14).closePath()
      .fill('#2d4d56').stroke({ color: INK, width: 1.6 });
    this.root.addChild(this.body, dash, this.wheel, this.armL, this.armR, this.handL, this.handR, this.sweat, this.note, ...this.stars);
  }

  sync(p: Pilot, t: number, rm: boolean): void {
    const bx = p.lean * 3.2 + p.shake;
    const by = p.duck * 13 + p.hop;
    this.body.position.set(bx, by);
    this.body.scale.y = 1 - p.duck * 0.22;
    this.head.rotation = p.lean * 0.16;
    const sq = p.squash;
    // caught: the long face of a scream
    const long = p.palms * 0.16;
    this.head.scale.set(1 + sq * 0.14 - long * 0.5, 1 - sq * 0.1 + long);
    this.antL.rotation = -0.07 + p.antL;
    this.antR.rotation = 0.04 + p.antR;
    const glow = 0.35 + (rm ? 0 : 0.2 * Math.sin(t * 5));
    this.tipL.alpha = glow;
    this.tipR.alpha = glow;

    this.eyeL.sync(p.eyes, p.lookX, p.lookY, p.spin);
    this.eyeR.sync(p.eyes, p.lookX, p.lookY, -p.spin * 1.3);
    this.scarfTail.rotation = p.scarfAngle;

    if (p.mouth !== this.mouthOn) {
      this.mouths[this.mouthOn].visible = false;
      this.mouthOn = p.mouth;
      this.mouths[p.mouth].visible = true;
    }
    this.tongueTip.position.set(p.tongue * 3.2, 0.6);
    this.tongueTip.rotation = p.tongue * 0.35;
    this.openMouth.scale.set(1 - p.palms * 0.15, (0.2 + 0.8 * p.mouthOpen) * (1 + p.palms * 0.5));

    this.wheel.rotation = p.wheel;

    // hands: on the rim at ten-to-two (they turn with the wheel), up in the air, or reaching for the scarf
    const up = p.handsUp;
    let lx = Math.cos(GRIP_L + p.wheel) * WHEEL_R;
    let ly = WHEEL_Y + Math.sin(GRIP_L + p.wheel) * WHEEL_R;
    let rx = Math.cos(GRIP_R + p.wheel) * WHEEL_R;
    let ry = WHEEL_Y + Math.sin(GRIP_R + p.wheel) * WHEEL_R;
    const palms = p.palms;
    const wave = rm ? 0 : Math.sin(t * 18) * 1.5 * up;
    lx += (bx - 19 - lx) * up;
    ly += (by - 14 + wave - ly) * up;
    rx += (bx + 19 - rx) * up;
    ry += (by - 14 - wave - ry) * up;
    lx += (bx - 14.5 - lx) * palms;
    ly += (by + HEAD_Y + 5 - ly) * palms;
    rx += (bx + 14.5 - rx) * palms;
    ry += (by + HEAD_Y + 5 - ry) * palms;
    // Grip the moving cloth partway along its length.
    lx += (bx - 10 - Math.cos(p.scarfAngle) * 10 - lx) * p.scarfHand;
    ly += (by + 11 - Math.sin(p.scarfAngle) * 10 - ly) * p.scarfHand;
    if (this.coverEars) {
      lx = bx - 17; rx = bx + 17;
      ly = ry = by + HEAD_Y - 1;
    }
    this.handL.position.set(lx, ly);
    this.handR.position.set(rx, ry);
    this.handL.rotation = p.scarfHand * -0.6;
    this.reach(this.armL, bx - SHOULDER_X, by + SHOULDER_Y, lx, ly);
    this.reach(this.armR, bx + SHOULDER_X, by + SHOULDER_Y, rx, ry);

    this.sweat.visible = p.sweat >= 0;
    if (this.sweat.visible) {
      this.sweat.position.set(bx + 14, by + HEAD_Y - 8 + p.sweat * 9);
      this.sweat.alpha = 1 - p.sweat * 0.7;
    }
    this.note.visible = p.mouth === 'whistle';
    if (this.note.visible) {
      const k = rm ? 0.5 : (t * 0.9) % 1;
      this.note.position.set(bx + 11 + k * 6, by + HEAD_Y + 6 - k * 14);
      this.note.alpha = rm ? 1 : 1 - k;
    }
    const dizzy = p.mood === 'dizzy';
    for (let i = 0; i < 3; i++) {
      const s = this.stars[i]!;
      s.visible = dizzy;
      if (!dizzy) continue;
      const a = p.stars + i * (Math.PI * 2 / 3);
      s.position.set(bx + Math.cos(a) * 17, by + HEAD_Y - 13 + Math.sin(a) * 4);
      s.rotation = a;
    }
  }

  /** Stretch an arm from its shoulder (sx, sy) to the hand (hx, hy). */
  private reach(arm: Graphics, sx: number, sy: number, hx: number, hy: number): void {
    const dx = hx - sx;
    const dy = hy - sy;
    arm.position.set(sx, sy);
    arm.rotation = Math.atan2(dy, dx);
    arm.scale.x = Math.max(0.2, Math.hypot(dx, dy) / ARM_LEN);
  }
}
