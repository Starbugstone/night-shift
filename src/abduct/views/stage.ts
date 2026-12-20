// The stage of the one room view (engine merge A4, docs/ENGINE-MERGE.md): what a room draws around the pieces every
// room shares. `DeepAbductView` (src/abduct/deep-view.ts) picks it from the room data: a room with a building
// (`Room.interior`) gets the building stage there, a single-screen room the one in ./single-screen.ts.
import type { Container } from 'pixi.js';
import type { ParticleView } from '../../core/gfx/particles';
import type { Particles } from '../../core/fx';
import type { ScreenTint } from '../../core/gfx/glow';
import type { SpecimenArt } from '../draw';
import type { SouvenirMarker, SouvenirPop } from '../souvenir';
import type { TurnTell } from '../turn-draw';
import type { AbductViewInput, DeliveryView, Reticle, SnoozeView, SnoreView, SpeechBubble, WakeBurst } from './effects';
import type { FailureView } from './failure';
import type { RoomResponse, Tether } from './room-response';
import type { ItemSparkle } from './item-sparkle';

/** How the pieces every room shares look on a stage. */
export interface RoomLook {
  /** The building look of the speech bubble, wake burst, snore and reticle (their `deep` flag). */
  readonly deep: boolean;
  /** Screen shake, px per unit of `sim.shake`. */
  readonly shakeX: number;
  readonly shakeY: number;
  /** Squash on a bonk, per unit of bonk power. */
  readonly squash: number;
  /** How much the specimen shrinks into the exit. */
  readonly shrink: number;
  /** The turn tell's radius. */
  readonly turnRadius: number;
  /** Life of the bonk stars, s. */
  readonly starLife: number;
  /** Strength of the vignette. */
  readonly vignette: number;
  /** The chest stops breathing once delivered. */
  readonly restsOnDelivery: boolean;
  /** Every wake event starts the wake burst again. */
  readonly wakeRestartsBurst: boolean;
}

/** The pieces every room shares, built by the view and laid out by the stage. */
export interface RoomPieces {
  /** The view's root: under the HUD the stage puts the world, its own screen layers and the shared overlays. */
  readonly root: Container;
  /** Moves with the camera and the shake. */
  readonly world: Container;
  /** The specimen and what travels with it into the exit. */
  readonly subject: Container;
  readonly specimen: SpecimenArt;
  readonly item: Container;
  readonly sparkle: ItemSparkle;
  readonly speech: SpeechBubble;
  readonly bang: WakeBurst;
  readonly snore: SnoreView;
  readonly turn: TurnTell;
  readonly reticle: Reticle;
  readonly tether: Tether;
  readonly response: RoomResponse;
  readonly delivery: DeliveryView;
  readonly particles: ParticleView;
  readonly souvenir: SouvenirMarker;
  readonly popup: SouvenirPop;
  readonly snooze: SnoozeView;
  readonly vignette: ScreenTint;
  readonly hud: Container;
  readonly failure: FailureView;
}

export interface RoomStage {
  /** Where the reticle and turn tell sit this frame (world px), and whether the beam strains (amber). */
  readonly aim: { x: number; y: number; hot: boolean };
  /** The stage's own layers, once per frame before the shared pieces; `cx, cy` is the camera. */
  sync(dt: number, cx: number, cy: number, input: AbductViewInput): void;
  /** Shows the souvenir item at slurp progress `p` (0 until delivered); returns whether it is on screen. */
  placeItem(p: number, cx: number, cy: number): boolean;
  /** The specimen's own extras after it is placed (sleep talk twitch, the dream bubble...). */
  syncSpecimen(dt: number, cx: number, cy: number, dreaming: boolean): void;
  /** Particles for the stage's own events (a cat waking). */
  burst(fx: Particles, rm: boolean): void;
  dispose(): void;
}
