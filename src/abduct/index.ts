import { VIEW_H, VIEW_W, type AbductResult, type AbductStart, type GameContext, type RoomId, type Scene, type Vec2 } from '../contracts';
import { ViewSlot } from '../core/gfx/scene';
import { tr } from '../i18n';
import { DeepAbductView } from './deep-view';
import { BeamCue } from './beam-cue';
import { RESTART } from './draw';
import { ROOMS } from './rooms';
import { FOLLOW } from './ragdoll';
import { CEILING } from './rooms/layout';
import { AbductSimulation } from './simulation';
import { RoomLessons } from './room-lessons';
import type { AbductViewInput } from './views/effects';

export { POINT, pointReach, pointSpeed } from './point';
import { TURN_BUTTONS_DEEP, TURN_BUTTONS_ROOM, TurnControl } from './turn';

const TAP_LENGTH = 0.24;
const DOUBLE_TAP = 0.32;
const TAP_TRAVEL = 22;
/** The turn hint stays up this long after the first drag, until the player turns once. */
const TURN_HINT_SECONDS = 7;

interface AbductScene extends Scene {
  debug: AbductSimulation;
  /** The room this scene plays, for test scripts (the e2e runner checks it is the ring it flew to). */
  readonly roomId: RoomId;
  /** Still being played: neither delivered nor failed. */
  readonly pausable: boolean;
  /** Open the pause card, as the HUD's button does. */
  pause(): void;
  /** The player gives this attempt up. */
  giveUp(): void;
}

/** Screen-space origin for the shell's iris transition. */
export function emitterPoint(roomId: RoomId): Vec2 {
  const room = ROOMS[roomId];
  if (room.interior) return { x: VIEW_W / 2, y: VIEW_H * 0.49 };
  return { x: room.roofExit ? room.exit.x + room.exit.w / 2 : VIEW_W / 2, y: CEILING };
}

export function createAbductScene(ctx: GameContext, start: AbductStart, onDone: (result: AbductResult) => void, room = ROOMS[start.roomId],
  /** The HUD's button pauses the shift (a drill has no shift: there it restarts the room). */
  onPause?: () => void): AbductScene {
  const simulation = new AbductSimulation(room, ctx.upgrades, ctx.audio, Math.random, start.rules);
  // the level's room tips and the first-encounter hazard prompts (engine merge A2)
  const lessons = RoomLessons.forStart(room, start);
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let pressAt = 0;
  let travel = 0;
  let firstTapAt = -Infinity;
  let firstTapX = 0;
  let firstTapY = 0;
  let clock = 0;
  let finished = false;
  const turn = new TurnControl(simulation.interior ? TURN_BUTTONS_DEEP : TURN_BUTTONS_ROOM);
  const input: AbductViewInput = { dragging: false, turn, lessons, pauses: onPause !== undefined };
  // one room view: it picks the building or the single-screen stage from the room data
  const look = new ViewSlot(() => new DeepAbductView(simulation, ctx, input));
  let twisted = false;
  let turnHintUntil = -1;
  // A room with the souvenir hint shows it first; the turn hint gets its full time after it.
  const turnHintWait = lessons.turnHintWait;
  /** This press steers by pointing (touch, mouse, pen: see ./point.ts); headless input keeps the 1:1 drag. */
  let pointing = false;
  const beamCue = new BeamCue();

  function endDrag(): void {
    if (!dragging) return;
    dragging = false;
    if (beamCue.release(clock)) ctx.audio.sfx('beam_off');
  }

  const playing = (): boolean => !finished && !simulation.delivered && !simulation.failure;

  function giveUp(): void {
    if (!playing()) return;
    finished = true;
    endDrag();
    onDone(simulation.result(true));
  }

  return {
    get view() {
      return look.get().root;
    },
    get pausable() {
      return onPause !== undefined && playing();
    },
    pause() {
      endDrag();
      onPause?.();
    },
    giveUp,
    update(dt) {
      if (finished) return;
      clock += dt;
      const { pointer } = ctx;
      const playable = !simulation.delivered && !simulation.failure;
      if (playable && pointer.pressed) {
        if (pointer.x >= RESTART.x && pointer.x <= RESTART.x + RESTART.w &&
            pointer.y >= RESTART.y && pointer.y <= RESTART.y + RESTART.h) {
          return onPause ? this.pause() : giveUp();
        }
        if ((pointer.down || pointer.released) && !turn.pressPrimary(pointer.x, pointer.y)) {
          dragging = true;
          lastX = pointer.x;
          lastY = pointer.y;
          twisted = false;
          pressAt = clock;
          travel = 0;
          // A mouse or pen aims with the eye: the body has to stop where the cursor stops.
          simulation.body.follow = pointer.kind === 'mouse' || pointer.kind === 'pen' ? FOLLOW.mouse : FOLLOW.touch;
          pointing = pointer.kind !== undefined;
          if (beamCue.grab(clock)) ctx.audio.sfx('beam_on');
        }
      }

      if (playable) {
        const radians = turn.update(pointer, dt);
        if (radians !== 0) simulation.body.rotate(radians);
      } else {
        turn.reset();
      }

      if (playable && dragging && (pointer.down || pointer.released)) {
        // Two fingers twisting: the midpoint drags the beam, so the twist itself does not.
        const second = pointer.second;
        const twist = turn.twisting && second !== undefined;
        const refX = twist ? (pointer.x + second.x) / 2 : pointer.x;
        const refY = twist ? (pointer.y + second.y) / 2 : pointer.y;
        if (twist !== twisted) {
          twisted = twist;
          lastX = refX;
          lastY = refY;
        }
        const dx = refX - lastX;
        const dy = refY - lastY;
        if (dx !== 0 || dy !== 0) {
          lessons.drag();
          if (turnHintUntil < 0) turnHintUntil = clock + TURN_HINT_SECONDS + turnHintWait;
          if (!pointing) simulation.moveBeam(simulation.body.beamX + dx, simulation.body.beamY + dy);
          travel += Math.hypot(dx, dy);
          lastX = refX;
          lastY = refY;
        }
        // Pointing: head for the world point under the finger. A twist turns in place.
        if (pointing && !twist && pointer.down && simulation.pointAt(pointer.x, pointer.y, dt)) {
          lessons.drag();
          if (turnHintUntil < 0) turnHintUntil = clock + TURN_HINT_SECONDS + turnHintWait;
        }
        if (pointer.released && simulation.snoozeOwned && travel <= TAP_TRAVEL && clock - pressAt <= TAP_LENGTH) {
          if (clock - firstTapAt <= DOUBLE_TAP && Math.hypot(pointer.x - firstTapX, pointer.y - firstTapY) <= 80) {
            simulation.snooze();
            firstTapAt = -Infinity;
          } else {
            firstTapAt = clock;
            firstTapX = pointer.x;
            firstTapY = pointer.y;
          }
        } else if (travel > TAP_TRAVEL) {
          firstTapAt = -Infinity;
        }
      }
      if (!pointer.down || pointer.released) endDrag();

      simulation.update(dt);
      lessons.step(simulation);
      if (simulation.delivered || simulation.failure) endDrag();
      if (simulation.complete) {
        finished = true;
        onDone(simulation.result());
      }
    },
    render() {
      const view = look.peek();
      if (!view) return;
      const playable = !simulation.delivered && !simulation.failure;
      input.hint = playable && !turn.used && !simulation.body.gripActive && clock < turnHintUntil
        ? (ctx.pointer.kind === 'mouse' || ctx.pointer.kind === 'pen' ? tr().abduct.turnHintMouse : tr().abduct.turnHintTouch)
        : undefined;
      input.dragging = dragging;
      view.sync();
    },
    dispose() {
      endDrag();
      turn.reset();
      look.destroy();
    },
    debug: simulation,
    roomId: start.roomId,
  };
}
