// The single-screen room stage (engine merge A3-A4, docs/ENGINE-MERGE.md): one backdrop with no camera, the room's
// moving fixtures, the beam from a fixed emitter, the parked saucer, the exit frame and the dream bubble. The one
// room view (DeepAbductView, src/abduct/deep-view.ts) draws a room without a building (`Room.interior`) on this
// stage: the L1 and L2 rooms.
import { Container, FillGradient, Graphics, type Sprite } from 'pixi.js';
import { ART } from '../../art-manifest';
import { VIEW_H, VIEW_W, type GameContext } from '../../contracts';
import { GLOW, PC, P_RING, P_STAR, type Particles, clamp01, easeOutBack } from '../../core/fx';
import { Glow, ScreenTint, glowTexture, lightTexture } from '../../core/gfx/glow';
import { onGraphicsRestore, repaintGradient } from '../../core/gfx/restore';
import { Shape, ellipseArc, keyOf } from '../../core/gfx/shapes';
import { clamp, Joint } from '../ragdoll';
import { CEILING, FLOOR, LEFT_WALL, RIGHT_WALL, SCREEN_SPACE, SCREEN_WALLS, type Area, type Room, type Sprite as RoomSprite } from '../rooms/layout';
import type { AbductSimulation } from '../simulation';
import { isSolidFurniture, rimAreas } from '../solid-props';
import { ExitChevrons, roundedZone, type AbductViewInput } from './effects';
import { INK, MINT, Segment, bitmap, box } from './pieces';
import { art, prop, roundBox } from './room-art';
import { SolidRims, fitSwing } from './solid-rim';
import type { RoomPieces, RoomStage } from './stage';

const DREAMS = ['ui/dream_sheep', 'ui/dream_sandwich', 'ui/dream_taxform'] as const;
const PARTICLE_COUNT = 32;
const BUBBLE = '#e9ddd2';
const SKY_STARS = [22, 14, 71, 96, 118, 30, 163, 104, 214, 12, 262, 88, 301, 22, 352, 110, 398, 8, 431, 92, 476, 34, 520, 100, 96, 60, 338, 58] as const;
const HULL_LIGHTS = 7;

/** The beam from a fixed emitter in the ceiling (or the roof exit) down to the chest. */
export class EmitterBeam {
  readonly root = new Container();
  private readonly passes = [new Shape(), new Shape()];
  private readonly dust: Sprite[] = [];
  private readonly landing = new Glow(lightTexture('124,255,203', 0.4), true);
  private readonly mouth = new Glow(lightTexture('124,255,203', 0.4), true);
  private readonly gradient = new FillGradient({
    start: { x: 0, y: CEILING },
    end: { x: 0, y: FLOOR },
    textureSpace: 'global',
    colorStops: [
      { offset: 0, color: 'rgba(124,255,203,0.42)' },
      { offset: 0.5, color: 'rgba(124,255,203,0.2)' },
      { offset: 1, color: 'rgba(124,255,203,0.1)' },
    ],
  });
  /** Its canvas comes back blank after a context loss (core/gfx/restore.ts). */
  private readonly unrestore = onGraphicsRestore(() => repaintGradient(this.gradient));
  private x = 0;
  private y = 0;
  private pull = 0;
  private readonly wide = (g: Graphics): void => this.cone(g, 1);
  private readonly narrow = (g: Graphics): void => this.cone(g, 0.42);

  constructor(private readonly emitter: number) {
    for (const pass of this.passes) {
      pass.blendMode = 'add';
      this.root.addChild(pass);
    }
    this.root.addChild(this.landing, this.mouth);
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const size = i % 4 === 0 ? 3 : 2;
      const mote = box(0, 0, size, size, i % 4 === 0 ? '#edffe7' : MINT);
      mote.blendMode = 'add';
      this.dust.push(mote);
      this.root.addChild(mote);
    }
  }

  private cone(g: Graphics, k: number): void {
    const x = this.x;
    const y = this.y;
    const e = this.emitter;
    const spread = 59 * this.pull * k;
    g.moveTo(e - 23 * k, CEILING).lineTo(e + 23 * k, CEILING)
      .lineTo(x + spread, y + 28 * this.pull).quadraticCurveTo(x, y + 46 * this.pull, x - spread, y + 28 * this.pull)
      .closePath().fill(this.gradient);
  }

  sync(sim: AbductSimulation, dragging: boolean, rm: boolean): void {
    const { body, elapsed, slurp, exitX, exitY } = sim;
    const p = slurp * slurp;
    this.pull = 1 - p;
    this.x = body.chestX + (exitX - body.chestX) * p;
    this.y = body.chestY + (exitY - body.chestY) * p;
    const key = keyOf(this.x, this.y, this.pull * 236);
    const power = this.pull * (dragging ? 1 : 0.72);
    this.passes[0]!.draw(key, this.wide).alpha = power;
    this.passes[1]!.draw(key, this.narrow).alpha = power * 0.55;
    this.landing.place(this.x, this.y + 8, 95, 62, power);
    this.mouth.place(this.emitter, CEILING, 60, 30, power);
    const phase = rm ? 0 : elapsed;
    for (let i = 0; i < this.dust.length; i++) {
      const mote = this.dust[i]!;
      mote.visible = !rm || i < 12;
      if (!mote.visible) continue;
      const k = ((i * 0.61803398875) % 1 + phase * (0.22 + (i % 3) * 0.025)) % 1;
      const offset = ((i * 0.38196601125 + i * i * 0.013) % 1 - 0.5) * (43 + (118 * this.pull - 43) * k);
      mote.position.set(this.emitter + (this.x - this.emitter) * k + offset, CEILING + (this.y - CEILING) * k);
      mote.alpha = (0.3 + (1 - k) * 0.5) * this.pull;
    }
  }

  dispose(): void {
    this.unrestore();
    this.gradient.destroy();
  }
}

/** Label of the parked saucer, for the HUD-overlap guard (tests/abduct-hud-clear.test.ts). */
export const ROOM_SAUCER_LABEL = 'room-saucer';

/** The saucer parked on the ceiling over the emitter. */
export class RoomSaucer {
  readonly root = new Container({ label: ROOM_SAUCER_LABEL });
  private readonly hull = new Container();
  private readonly nozzle = new Container();
  private readonly beam = new Glow(glowTexture(GLOW.mint), true);
  private readonly glows: Glow[] = [];
  private readonly lamps: Graphics[] = [];

  constructor(x: number) {
    this.root.position.set(x, CEILING);
    this.nozzle.addChild(new Graphics().poly([-15, -25, 15, -25, 25, -3, -25, -3])
      .fill('#56648c').stroke({ color: INK, width: 3, join: 'round' }));
    this.root.addChild(this.nozzle, new Graphics().ellipse(0, -4, 23, 5).fill(MINT).stroke({ color: INK, width: 3 }), this.hull, this.beam);
    const ship = new Graphics().ellipse(0, 0, 84, 15).fill('#9fb3d6').stroke({ color: INK, width: 3 });
    ellipseArc(ship, 0, 3, 76, 10, 0, Math.PI).closePath().fill('#7b8db3');
    ship.ellipse(0, -5, 58, 5).fill('rgba(255,255,255,0.28)');
    this.hull.addChild(ship);
    for (let i = 0; i < HULL_LIGHTS; i++) {
      const lx = (i - 3) * 22;
      const ly = 5 - Math.abs(i - 3) * 1.4;
      const lamp = new Graphics().circle(lx, ly, 4.2).fill(0xffffff);
      const light = new Glow(glowTexture(GLOW.amber), true).place(lx, ly, 13, 13, 0.7);
      this.lamps.push(lamp);
      this.glows.push(light);
    }
    // all lamps, then all glows: interleaved, each additive glow split the batch twice
    this.hull.addChild(...this.lamps, ...this.glows);
  }

  sync(t: number, dragging: boolean, rm: boolean): void {
    const bob = rm ? 0 : Math.sin(t * 2.1) * 1.8;
    this.nozzle.pivot.y = -3;
    this.nozzle.y = -3;
    this.nozzle.scale.y = 1 - bob / 22;
    this.hull.y = -31 + bob;
    const head = Math.floor(t * 7) % HULL_LIGHTS;
    for (let i = 0; i < HULL_LIGHTS; i++) {
      const on = rm ? i % 2 === 0 : i === head || (dragging && (i + 1) % HULL_LIGHTS === head);
      this.lamps[i]!.tint = on ? '#ffd27a' : '#4a4470';
      // blink with alpha: a visible flip rebuilds the render group
      this.glows[i]!.alpha = on ? 0.7 : 0;
    }
    this.beam.place(0, -2, 46, 16, dragging ? 0.9 : 0.6);
  }
}

/** The exit's mint frame: dashed ring, glow and chevrons, brighter as the specimen nears it. */
export class ExitFrame {
  readonly root = new Container();
  private readonly glow = new Glow(glowTexture(GLOW.mint), true);
  private readonly fill: Graphics;
  private readonly rings: Sprite[] = [];
  private readonly arrows = new ExitChevrons();

  constructor(private readonly sim: AbductSimulation) {
    const { x, y, w, h } = sim.room.exitZone;
    this.fill = roundedZone(sim.room.exitZone, 12);
    this.root.addChild(this.glow, this.fill);
    for (let i = 0; i < 4; i++) {
      const stroke = bitmap(`tutorial-exit|${w}|${h}|${i}`, x - 3, y - 3, w + 6, h + 6, (g) => {
        g.setLineDash([2, 8]);
        g.lineWidth = 2.5 + i / 3;
        g.strokeStyle = MINT;
        g.beginPath();
        g.roundRect(3, 3, w, h, 12);
        g.stroke();
      });
      this.rings.push(stroke);
      this.root.addChild(stroke);
    }
    this.root.addChild(this.arrows.root);
  }

  sync(rm: boolean): void {
    const { sim } = this;
    const { exitX: x, exitY: y, body } = sim;
    const { w, h } = sim.room.exitZone;
    const pulse = rm ? 0.5 : 0.5 + 0.5 * Math.sin(sim.elapsed * 3.2);
    const near = 1 - clamp01((Math.hypot(body.chestX - x, body.chestY - y) - 60) / 300);
    this.glow.place(x, y, w * 0.75, h * 0.75, (0.1 + pulse * 0.08) * (1 + near * 2.2));
    this.fill.alpha = 0.1 + pulse * 0.1 + near * 0.1;
    const stroke = Math.round(near * 3);
    for (let i = 0; i < this.rings.length; i++) {
      this.rings[i]!.visible = i === stroke;
      this.rings[i]!.alpha = 0.7 + pulse * 0.3;
    }
    this.arrows.root.position.set(x, y - pulse * (5 + near * 4));
  }
}

function paintBackdrop(g: CanvasRenderingContext2D, room: Room, image: HTMLImageElement | undefined): void {
  if (image) g.drawImage(image, 0, 0, VIEW_W, VIEW_H);
  else {
    g.fillStyle = room.human === 'doyle' ? '#2c233f' : '#232c45';
    g.fillRect(0, 0, VIEW_W, VIEW_H);
    g.fillStyle = room.human === 'doyle' ? '#362943' : '#28344c';
    for (let x = 25; x < VIEW_W; x += 44) g.fillRect(x, CEILING, 2, FLOOR - CEILING);
  }
  const sky = g.createLinearGradient(0, 0, 0, CEILING);
  sky.addColorStop(0, '#0b0820');
  sky.addColorStop(1, '#221a52');
  g.fillStyle = sky;
  g.fillRect(0, 0, VIEW_W, CEILING - 14);
  g.fillStyle = '#ffffff';
  g.globalAlpha = 0.6;
  for (let i = 0; i < SKY_STARS.length; i += 2) g.fillRect(SKY_STARS[i]!, SKY_STARS[i + 1]!, 2, 2);
  g.globalAlpha = 1;
  g.fillStyle = '#2b2242';
  g.fillRect(0, CEILING - 16, VIEW_W, 16);
  g.fillStyle = '#4a3d68';
  g.fillRect(0, CEILING - 16, VIEW_W, 3);

  g.fillStyle = 'rgba(17,15,34,0.48)';
  g.fillRect(0, CEILING, LEFT_WALL, FLOOR - CEILING);
  g.fillRect(RIGHT_WALL, CEILING, VIEW_W - RIGHT_WALL, FLOOR - CEILING);
  g.fillRect(0, FLOOR, VIEW_W, VIEW_H - FLOOR);
  g.fillStyle = '#514362';
  g.fillRect(LEFT_WALL - 4, CEILING, 4, FLOOR - CEILING);
  g.fillRect(RIGHT_WALL, CEILING, 4, FLOOR - CEILING);
  g.fillStyle = 'rgba(172,142,173,0.22)';
  g.fillRect(LEFT_WALL, CEILING - 3, RIGHT_WALL - LEFT_WALL, 3);
}

function suspension(g: CanvasRenderingContext2D, sprite: RoomSprite): void {
  g.strokeStyle = '#9f8c9e';
  g.lineWidth = 2;
  if (sprite.key === 'room/hanging_plant') {
    const x = sprite.x + sprite.w / 2;
    g.beginPath();
    g.moveTo(x, CEILING);
    g.lineTo(x, sprite.y + 5);
    g.stroke();
  } else if (sprite.key === 'room/pot_rack') {
    g.beginPath();
    for (let y = CEILING + 3; y < sprite.y + 7; y += 6) {
      g.moveTo(sprite.x + 31, y);
      g.ellipse(sprite.x + 29, y, 2, 4, 0, 0, Math.PI * 2);
      g.moveTo(sprite.x + 192, y);
      g.ellipse(sprite.x + 190, y, 2, 4, 0, 0, Math.PI * 2);
    }
    g.stroke();
  }
}

function masonry(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  g.lineWidth = 3;
  roundBox(g, x, y, w, h, 3, '#5b4357', '#372942');
  g.fillStyle = '#79596a';
  for (let dy = 15; dy < h - 3; dy += 23) g.fillRect(x + 2, y + dy, w - 4, 2);
}

/**
 * The room's moving fixtures: a towel cart that rolls, a cat that wakes when touched, a ceiling fan, a swinging sign.
 * Each one is solid, so each wears the cream rim (REGRESSIONS A3) inside the container that moves it.
 */
export class RoomFixtures {
  readonly root = new Container();
  private readonly catSleep: Container | undefined;
  private readonly catAwake: Container | undefined;
  private readonly cart: Container | undefined;
  private readonly blades: Container[] = [];
  private readonly sign: Container | undefined;
  /** Where the sign hangs now, for its rim's fade (`fitSwing`). */
  private readonly signArea: Area = { x: 0, y: 0, w: 0, h: 0 };
  private readonly chains: Segment[] = [];
  private seenCat: number;

  constructor(private readonly sim: AbductSimulation, private readonly ctx: GameContext, rims: SolidRims) {
    this.seenCat = sim.catSeq;
    const { room } = sim;
    const root = this.root;
    const local = (key: string, x: number, y: number, w: number, h: number): RoomSprite => ({ key, x, y, w, h });
    if (room.cart && sim.cart) {
      const { key, x, y, w, h } = room.cart.sprite;
      this.cart = rims.wrap(art(ctx, key, 0, 0, w, h), local(key, 0, 0, w, h), [sim.cart], 'fixture:cart');
      this.cart.position.set(x, y);
      root.addChild(this.cart);
    }
    if (room.cat) {
      const cat = room.cat;
      const awake = ART['room/cat_awake']!;
      this.catSleep = rims.wrap(art(ctx, cat.key, 0, 0, cat.w, cat.h), local(cat.key, 0, 0, cat.w, cat.h), [cat], 'fixture:cat');
      this.catSleep.position.set(cat.x, cat.y);
      this.catAwake = rims.wrap(art(ctx, 'room/cat_awake', 0, 0, awake.w, awake.h), local('room/cat_awake', 0, 0, awake.w, awake.h), [cat], 'fixture:cat');
      this.catAwake.position.set(cat.x, cat.y + cat.h - awake.h);
      root.addChild(this.catSleep, this.catAwake);
    }
    if (room.fan) {
      const { x, y, bladeLength } = room.fan;
      const sweep: Area = { x: x - bladeLength, y: y - bladeLength, w: bladeLength * 2, h: bladeLength * 2 };
      root.addChild(box(x - 3, CEILING, 6, y - CEILING, '#495374'));
      for (const b of sim.fanBlades) {
        const blade = new Container();
        const w = b.to + b.r;
        blade.addChild(rims.wrap(art(ctx, 'room/fan_blade', 0, -b.r, w, b.r * 2), local('room/fan_blade', 0, -b.r, w, b.r * 2), [sweep], 'fixture:fan'));
        this.blades.push(blade);
        root.addChild(blade);
      }
      root.addChild(rims.wrap(art(ctx, 'room/fan_hub', x - 25, y - 25, 50, 50), local('room/fan_hub', x - 25, y - 25, 50, 50), [sweep], 'fixture:fan'));
    }
    if (room.sign) {
      for (let i = 0; i < 2; i++) {
        const chain = new Segment(box(0, -1, 1, 2, '#9f8c9e'));
        this.chains.push(chain);
        root.addChild(chain.root);
      }
      const { key, w, h } = room.sign;
      this.sign = new Container();
      this.sign.addChild(rims.wrap(art(ctx, key, -w / 2, 0, w, h), local(key, -w / 2, 0, w, h), [fitSwing(this.signArea, room.sign.x + w / 2, room.sign.y, w, h, 0)], 'fixture:sign'));
      root.addChild(this.sign);
    }
  }

  sync(): void {
    const { sim } = this;
    const { elapsed, room } = sim;
    if (this.cart && sim.cart) this.cart.x = sim.cart.x - 5;
    if (this.catSleep && this.catAwake) {
      const awake = sim.catAwake > 0;
      this.catAwake.visible = awake;
      this.catSleep.visible = !awake;
      const cat = room.cat!;
      const rise = awake || this.ctx.reducedMotion ? 0 : (0.5 + 0.5 * Math.sin(elapsed * 1.9)) * 2.5;
      this.catSleep.y = cat.y - rise;
      this.catSleep.scale.y = 1 + rise / cat.h;
    }
    for (let i = 0; i < this.blades.length; i++) {
      const sprite = this.blades[i]!;
      const blade = sim.fanBlades[i]!;
      sprite.position.set(blade.x, blade.y);
      sprite.rotation = blade.angle;
    }
    if (this.sign && sim.sign && room.sign) {
      const { x, y, angle } = sim.sign;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const anchor = room.sign.w / 2 - 15;
      this.chains[0]!.sync(x - anchor, CEILING, x - anchor * cos - 16 * sin, y - anchor * sin + 16 * cos);
      this.chains[1]!.sync(x + anchor, CEILING, x + anchor * cos - 16 * sin, y + anchor * sin + 16 * cos);
      this.sign.position.set(x, y);
      this.sign.rotation = angle;
      fitSwing(this.signArea, x, y, room.sign.w, room.sign.h, angle);
    }
  }

  /** Red stars and a ring over the cat when it wakes. */
  burst(fx: Particles, rm: boolean): void {
    const { sim } = this;
    if (sim.catSeq === this.seenCat) return;
    this.seenCat = sim.catSeq;
    const cat = sim.room.cat;
    if (!cat) return;
    const x = cat.x + cat.w / 2;
    fx.burst(P_STAR, x, cat.y, rm ? 2 : 4, 140, 260, 0.6, 10, PC.red, 320, 1.4, -Math.PI / 2, Math.PI);
    fx.spawn(P_RING, x, cat.y + 10, 0, 0, 0.36, 70, PC.red);
  }
}

/** What the sleeper dreams of (a new dream on every bonk), in a thought bubble with a trail of dots. */
export class DreamBubble {
  readonly root = new Container();
  private readonly dream = new Container();
  private readonly dreams: Container[] = [];
  private readonly trail: Graphics[] = [];
  private lastDream = 0;
  private pop = 1;

  constructor(ctx: GameContext) {
    for (let i = 0; i < 3; i++) {
      const dot = new Graphics().ellipse(0, 0, 3 + i * 2.2, 2.6 + i * 1.9).fill(BUBBLE).stroke({ color: '#8b7597', width: 2 });
      dot.alpha = 0.93;
      this.trail.push(dot);
      this.root.addChild(dot);
    }
    this.dream.alpha = 0.93;
    this.dream.addChild(new Graphics().ellipse(0, 0, 36, 29).fill(BUBBLE).stroke({ color: '#8b7597', width: 2.5 }));
    for (const key of DREAMS) {
      const icon = art(ctx, key, -30, -25, 60, 50);
      this.dreams.push(icon);
      this.dream.addChild(icon);
    }
    this.root.addChild(this.dream);
  }

  /** `dreaming`: asleep and not talking in their sleep. */
  sync(sim: AbductSimulation, dreaming: boolean, dt: number, rm: boolean): void {
    this.pop = Math.min(1, this.pop + dt * 4.5);
    const { body, wake, elapsed } = sim;
    const x = body.x[Joint.Head]!;
    const y = body.y[Joint.Head]!;
    this.dream.visible = dreaming;
    if (!dreaming) {
      this.showTrail(false);
      return;
    }
    const dream = wake.bonks % DREAMS.length;
    if (dream !== this.lastDream) {
      this.lastDream = dream;
      this.pop = 0;
    }
    for (let i = 0; i < this.dreams.length; i++) this.dreams[i]!.visible = i === dream;
    const beside = y < 258;
    const direction = x < VIEW_W / 2 ? 1 : -1;
    const dreamX = clamp(x + (beside ? direction * 92 : 10), 56, VIEW_W - 56);
    const dreamY = clamp(y - (beside ? 22 : 98), CEILING + 31, FLOOR - 65) + (rm ? 0 : Math.sin(elapsed * 1.6) * 2.5);
    this.dream.position.set(dreamX, dreamY);
    this.dream.scale.set(rm ? 1 : easeOutBack(this.pop));
    const dx = dreamX - x;
    const dy = dreamY - y;
    const distance = Math.hypot(dx, dy) || 1;
    const to = distance - 31;
    // set once per frame to the final value: a visible flip rebuilds the render group
    this.showTrail(to >= 43);
    if (to < 43) return;
    for (let i = 0; i < this.trail.length; i++) {
      const k = (39 + (to - 39) * ((i + 0.6) / 3.2)) / distance;
      this.trail[i]!.position.set(x + dx * k, y + dy * k);
    }
  }

  private showTrail(on: boolean): void {
    for (const dot of this.trail) dot.visible = on;
  }
}

/**
 * The single-screen stage: the backdrop (it does not shake), then in the world the floor shadow, flue, masonry, the
 * exit and its frame, the furniture (solid props wear the shared cream rim, REGRESSIONS A3), the fixtures, the lamp,
 * fireplace and exit glows, the beam from its emitter and the parked saucer, then the specimen with its souvenir (a
 * copy stays behind if it isn't taken), clipped to the exit as it goes in, and its dream bubble.
 */
export class SingleScreenStage implements RoomStage {
  readonly aim = { x: 0, y: 0, hot: false };
  readonly fixtures: RoomFixtures;
  private readonly backdrop: Sprite;
  private readonly back = new Container();
  private readonly floorShadow = new Glow(glowTexture(GLOW.dark));
  private readonly lights: { glow: Glow; flicker: boolean }[] = [];
  private readonly exit: ExitFrame;
  private readonly rims = new SolidRims();
  private readonly beam: EmitterBeam;
  private readonly saucer: RoomSaucer;
  private readonly slurpMask = new Graphics().rect(0, 0, 1, 1).fill(0xffffff);
  private readonly leftItem: Container;
  private readonly dream: DreamBubble;
  /** The screen edge pulses red while the specimen is awake. */
  private readonly wakeAlarm = ScreenTint.edge(GLOW.red);
  private alarm = 0;

  constructor(private readonly sim: AbductSimulation, private readonly ctx: GameContext, private readonly p: RoomPieces) {
    const { room } = sim;
    // Read before consulting the texture cache so even a cached fallback registers a miss.
    const image = ctx.assets.get(room.backdrop);
    this.backdrop = bitmap(image ? room.backdrop : room.backdrop + '|fallback', 0, 0, VIEW_W, VIEW_H, g => paintBackdrop(g, room, image));
    this.exit = new ExitFrame(sim);
    this.beam = new EmitterBeam(sim.emitterX);
    this.saucer = new RoomSaucer(sim.emitterX);
    this.dream = new DreamBubble(ctx);
    const back = this.back;
    back.addChild(this.floorShadow);
    if (room.flue) {
      const { x, y, w, h } = room.flue;
      back.addChild(box(x, y, w, h, '#211c32'));
    }
    for (const { x, y, w, h } of room.masonry ?? []) {
      back.addChild(bitmap(`masonry|${w}|${h}`, x - 2, y - 2, w + 4, h + 4, g => masonry(g, 2, 2, w, h)));
    }
    // the same list, in the same order, as the simulation's first solids
    back.addChild(this.rims.walls([...SCREEN_WALLS, ...room.masonry ?? []], [SCREEN_SPACE]));
    back.addChild(prop(ctx, room.exit), this.exit.root);
    for (const f of room.furniture) {
      const s = f.sprite;
      if (s.key === 'room/hanging_plant' || s.key === 'room/pot_rack') {
        back.addChild(bitmap(`suspension|${s.key}|${s.y}`, s.x, CEILING, s.w, s.y + 10 - CEILING, g => {
          g.translate(-s.x, -CEILING);
          suspension(g, s);
        }));
      }
      // Solid props wear the shared cream rim, as in every interior room (REGRESSIONS A3); decor does not.
      const areas = isSolidFurniture(f, room.furniture) ? rimAreas(f) : undefined;
      const view = prop(ctx, s);
      back.addChild(p.response.add(areas ? this.rims.wrap(view, s, areas) : view, s, areas));
      if (s.key === 'room/lamp') this.light(s.x + s.w / 2, s.y + 26, 190, true, false);
      if (s.key === 'room/fireplace' || s.key === 'room/fireplace_narrow') this.light(s.x + s.w / 2, s.y + s.h - 50, 170, true, true);
    }
    this.light(room.exit.x + room.exit.w / 2, room.exit.y + room.exit.h / 2, 230, false, false);
    this.fixtures = new RoomFixtures(sim, ctx, this.rims);
    back.addChild(this.fixtures.root);
    for (const { glow } of this.lights) back.addChild(glow);

    const s = room.item.sprite;
    this.leftItem = art(ctx, s.key, 0, 0, s.w, s.h);
    p.subject.addChild(p.sparkle.root, p.item, p.specimen.root);
    this.slurpMask.renderable = false;
    p.world.addChild(back, p.response.light, this.beam.root, this.saucer.root, this.slurpMask, p.subject, this.leftItem, p.delivery.world,
      p.tether.root, this.dream.root, p.snore.root, p.speech.root, p.bang.root, p.turn.root, p.reticle.root, p.particles, p.souvenir.root, p.popup.root);
    p.root.addChild(this.backdrop, p.world, p.vignette, this.wakeAlarm, p.delivery.flash, p.hud, p.snooze.root, p.failure.root);
  }

  sync(dt: number, _cx: number, _cy: number, input: AbductViewInput): void {
    const { sim, ctx } = this;
    const { body, elapsed, delivered } = sim;
    const rm = ctx.reducedMotion;
    const height = clamp((FLOOR - body.chestY) / 560, 0, 1);
    this.floorShadow.place(body.chestX, FLOOR - 3, 96 - height * 40, 13 - height * 5, delivered ? 0 : 0.62 * (1 - height * 0.7));
    this.exit.sync(rm);
    this.rims.scan(body.x, body.y);
    this.fixtures.sync();
    for (const { glow, flicker } of this.lights) {
      glow.alpha = flicker && !rm ? 0.82 + 0.18 * Math.sin(elapsed * 9) * Math.sin(elapsed * 5.3) : 1;
    }
    this.beam.sync(sim, input.dragging, rm);
    this.saucer.sync(ctx.time, input.dragging, rm);
    this.aim.x = body.beamX;
    this.aim.y = body.beamY;
    if (delivered) {
      const { x, y, w, h } = sim.room.exit;
      const margin = VIEW_H * (1 - sim.slurp * sim.slurp);
      this.slurpMask.position.set(x - margin, y - margin);
      this.slurpMask.scale.set(w + 2 * margin, h + 2 * margin);
      if (!this.p.subject.mask) this.p.subject.mask = this.slurpMask;
    }
    const awake = sim.wake.awake > 0 && !delivered;
    this.alarm += ((awake ? 1 : 0) - this.alarm) * Math.min(1, dt * 7);
    this.wakeAlarm.strength = this.alarm * (rm ? 0.5 : 0.5 + 0.25 * Math.sin(ctx.time * 9));
  }

  placeItem(): boolean {
    const { sim } = this;
    const item = sim.room.item.sprite;
    this.leftItem.visible = sim.delivered && !sim.item.stolen;
    this.p.item.visible = !this.leftItem.visible;
    const view = this.leftItem.visible ? this.leftItem : this.p.item;
    view.position.set(sim.item.x - item.w / 2, sim.item.y - item.h / 2);
    return this.p.item.visible;
  }

  syncSpecimen(dt: number, _cx: number, _cy: number, dreaming: boolean): void {
    this.dream.sync(this.sim, dreaming, dt, this.ctx.reducedMotion);
  }

  burst(fx: Particles, rm: boolean): void {
    this.fixtures.burst(fx, rm);
  }

  dispose(): void {
    this.beam.dispose();
  }

  private light(x: number, y: number, r: number, warm: boolean, flicker: boolean): void {
    this.lights.push({ glow: new Glow(lightTexture(warm ? '255,189,104' : '150,170,255', warm ? 0.34 : 0.2), true).place(x, y, r), flicker });
  }
}
