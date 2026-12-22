// What the pull does to the room. All positions are in world space, including the display reticle
// (clamped to the viewport in a building). No decorative movement feeds back into the colliders.
import { Container } from 'pixi.js';
import { GLOW, PC, P_PUFF, type Particles } from '../../core/fx';
import { Glow, glowTexture } from '../../core/gfx/glow';
import { clamp, type Ragdoll } from '../ragdoll';
import type { AbductSimulation } from '../simulation';
import type { Area, Sprite } from '../rooms/layout';
import { AMBER, MINT, bitmap, box } from './pieces';

/** Twin filaments draw taut as the chest lags. A moving bead shows the direction of pull. */
export class Tether {
  readonly root = new Container({ label: 'beam-tether' });
  private readonly core = box(0, -1.25, 1, 2.5, MINT);
  private readonly bead = new Glow(glowTexture('240,255,255'));
  private readonly strands = bitmap('beam-strands', 0, 0, 128, 24, g => {
    g.lineWidth = 2.5;
    g.strokeStyle = '#ffffff';
    for (const sign of [-1, 1]) {
      g.beginPath();
      g.moveTo(0, 12);
      g.bezierCurveTo(48, 12 + sign * 11, 80, 12 + sign * 11, 128, 12);
      g.stroke();
    }
  });

  constructor() {
    this.strands.anchor.y = 0.5;
    this.root.addChild(this.strands, this.core, this.bead);
  }

  sync(body: Ragdoll, aim: { x: number; y: number; hot: boolean }, time: number, rm: boolean): void {
    const dx = aim.x - body.chestX;
    const dy = aim.y - body.chestY;
    const distance = Math.hypot(dx, dy);
    // When the aim is clamped, draw to the visible marker but measure the true stretch.
    const stretch = aim.x === body.beamX && aim.y === body.beamY
      ? distance : Math.hypot(body.beamX - body.chestX, body.beamY - body.chestY);
    const tension = clamp((stretch - 21) / 86, 0, 1);
    this.root.alpha = Math.min(1, tension * 4);
    if (!tension) return;
    this.root.position.set(body.chestX, body.chestY);
    this.root.rotation = Math.atan2(dy, dx);
    this.core.width = this.strands.width = distance;
    this.core.alpha = tension * 0.9;
    this.core.tint = this.strands.tint = aim.hot ? AMBER : MINT;
    this.strands.alpha = 0.47 + tension * 0.42;
    this.strands.scale.y = 0.98 - 0.61 * tension;
    const k = rm ? 0.5 : (time * 2.1) % 1;
    this.bead.place(distance * k, 0, 13, 7, 1);
    this.bead.alpha = Math.sin(k * Math.PI) * 0.95;
  }
}

const SOFT = new Set([
  'room/bed', 'room/double_bed', 'room/bunk_bed', 'room/booth55', 'room/hospital_bed', 'room/couch', 'room/folding_cot',
  'room/office_chair', 'room/mayor_chair', 'room/dj_throne', 'room/waiting_chairs', 'room/captains_chair', 'room/rocking_chair', 'room/camping_chair',
  'room/bakery_bench', 'room/lounger', 'room/invasion_daybed', 'room/robe_sofa_wide2199', 'room/transit_bench2199',
]);

interface Spring {
  art: Container;
  spec: Sprite;
  seat?: Area;
  limit: number;
  loaded: boolean;
  offset: number;
  speed: number;
}

/** All solid props move with their rim. Excursions stay inside the 3 px rim and come to rest at
 * the exact authored pose. The freely hanging decor can move farther than a solid fixture. */
export class RoomResponse {
  private readonly springs: Spring[] = [];
  private readonly surfaces: Area[] = [];
  readonly light = new Container({ label: 'contact-light' });
  private readonly shade = new Glow(glowTexture(GLOW.dark));
  private readonly wash = new Glow(glowTexture(GLOW.mint));

  constructor() {
    this.light.addChild(this.shade, this.wash);
  }

  /** Register stationary scenery only. A swing hazard already has its own moving collider. */
  add(art: Container, spec: Sprite, areas?: readonly Area[]): Container {
    if (areas) for (const area of areas) if (area.w >= 42) this.surfaces.push(area);
    const seat = SOFT.has(spec.key) ? areas?.[0] : undefined;
    if (!seat && spec.key !== 'room/pot_rack' && spec.key !== 'room/hanging_plant' &&
        spec.key !== 'room/hanging_pans' && spec.key !== 'room/privacy_curtain') return art;
    const root = new Container({ label: 'reactive-' + spec.key });
    root.addChild(art);
    root.pivot.y = root.y = spec.y + (seat ? spec.h : 0);
    this.springs.push({ art: root, spec, seat, limit: areas ? 2.8 : 16, loaded: false, offset: 0, speed: 0 });
    return root;
  }

  sync(sim: AbductSimulation, dt: number, rm: boolean, fx: Particles): void {
    const { body, elapsed: time, delivered } = sim;
    // The seat darkens immediately below the hips, with a broader mint reflection as they lift.
    const hip = body.plan.pelvis;
    const x = hip < 0 ? body.chestX : body.x[hip]!;
    const bottom = hip < 0 ? body.chestY : body.y[hip]! + body.radii[hip]!;
    let under: Area | undefined;
    let gap = 128;
    for (const s of this.surfaces) {
      const d = s.y - bottom;
      if (x >= s.x && x <= s.x + s.w && d >= -5 && d < gap) {
        under = s;
        gap = d;
      }
    }
    // During extraction the joints stay frozen as the view draws the body into the exit.
    this.light.visible = !delivered && !!under;
    if (!delivered && under) {
      const near = 1 - Math.max(0, gap) / 128;
      const span = Math.min(under.w * 0.5, 76);
      const cx = clamp(x, under.x + span * 0.5, under.x + under.w - span * 0.5);
      this.shade.place(cx, under.y + 6, span, 9 + 6 * near, 0.62 * near * near);
      this.wash.place(cx, under.y - 3, span * 1.5, 28, 0.28 * near);
    }
    for (const spring of this.springs) {
      const { spec, seat, limit, art } = spring;
      if (rm) {
        spring.offset = spring.speed = art.skew.x = 0;
        art.scale.y = 1;
        spring.loaded = false;
        continue;
      }
      let target = 0;
      if (delivered) {
        spring.loaded = false;
      } else if (seat) {
        // Start at the loaded contour. The upholstered top springs back only when the hips clear it.
        const loaded = seat === under && gap < (spring.loaded ? 30 : 8);
        if (spring.loaded && !loaded) {
          spring.speed = 102;
          // BirchRoomDecor supplies the bakery bench's flour puff and imprint.
          if (spec.key !== 'room/bakery_bench') {
            fx.burst(P_PUFF, clamp(x, seat.x, seat.x + seat.w), seat.y, 4, 36, 90, 0.5, 9, PC.dust, -20, 1.3, -Math.PI / 2, 2.5);
          }
        }
        spring.loaded = loaded;
      } else {
        const dx = body.chestX - (spec.x + spec.w / 2);
        const dy = body.chestY - (spec.y + spec.h / 2);
        const pull = clamp(1 - Math.hypot(dx, dy) / (180 + spec.h * 0.5), 0, 1);
        target = (clamp(dx / 80, -1, 1) + 0.4 * Math.sin(time * 8)) * pull * limit * 1.25;
      }
      const stiffness = seat ? 430 : 62;
      spring.speed += ((target - spring.offset) * stiffness - spring.speed * (seat ? 10 : 4)) * dt;
      spring.offset += spring.speed * dt;
      const response = clamp(spring.offset, -limit, limit) / spec.h;
      if (seat) art.scale.y = 1 + clamp(response, -0.04, 0.04);
      else art.skew.x = response;
    }
  }
}
