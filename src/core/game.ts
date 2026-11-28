import type { HuntTarget } from '../flight/hunt';
import { SLOWEST_HONEST_PACE } from '../abduct/autopilot';
import { Container } from 'pixi.js';
import type { AbductResult, FlightResult, HelperId, PointerState, RoomId } from '../contracts';
import { createAbductScene, emitterPoint } from '../abduct';
import { SynthAudio } from '../audio/sfx';
import { DeepFlightScene } from '../flight/deep-scene';
import { FlightScene } from '../flight/scene';
import { FIELD_CHECK, FIELD_CHECK_INDEX, FIELD_CHECK_ROOM, FIELD_CHECK_RULES } from '../levels/field-check';
import { LEVELS, deepSlot, isDeep, isRoomId, levelIndexForRoom, levelRooms, roomRulesOf } from '../levels/levels';
import { applyDeepRun, backfillSpecimens, continueIndex, isLevelUnlocked, setUnlockEverything, summaryOfAttempt } from '../levels/progress';
import { DeepRun, choiceOfAttempt, recordOfAttempt, type ChoiceRecord } from '../levels/run';
import type { DeepLevelDef, LevelDef } from '../levels/types';
import { clearSave, loadSave, type KeyValueStore, type SaveData, type SaveStatus } from '../levels/save';
import { SaveSession } from './save-session';
import { getLang, resolveLang, setLang, tr, type Lang } from '../i18n';
import { DeepAbductScene } from '../ui/deep-abduct';
import { DeepChoiceScene, type DeepChoiceActions } from '../ui/deep-choice';
import { FieldCheckAbduction, FieldCheckCard } from '../ui/field-check';
import { LoadingScene } from '../ui/loading';
import { FilmScene } from '../ui/film';
import { preloadFilm } from '../ui/film-art';
import { FILM_AFTER, FILM_BEFORE, FILM_IDS, filmOfLevel, filmSeen, markFilmSeen, type FilmId } from '../ui/films';
import { MemoScene, type MemoReplay } from '../ui/memo';
import { ReportScene, deepReport } from '../ui/report';
import { TitleScene } from '../ui/title';
import { TrophiesScene, type TrophyReturnTarget } from '../ui/trophies';
import type { TrophyRoomTab } from '../ui/trophy-data';
import { UpgradesScene } from '../ui/upgrades';
import { BayScene } from '../ui/bay';
import { OptionsScene } from '../ui/options';
import { ECONOMIES, ECONOMY, activeAids, setHelper, settleEconomy, type Economy } from '../levels/economy';
import { lookOf } from '../levels/cosmetics';
import { WorkOrdersScene } from '../ui/workorders';
import { AssetLoader } from './assets';
import { captureFrame, type GraphicsRestore, type RenderHost } from './gfx/host';
import type { Viewport } from './viewport';
import { PointerInput } from './input';
import { startLoop } from './loop';
import { SceneManager, type Transition } from './scenes';
import type { MutableContext, Shell } from './shell';
import { browserStorage, isPreprodPath, preprodStorage, watchReducedMotion } from './storage';
import { viewUploader } from './gfx/prepare';

export type SceneName =
  | 'loading'
  | 'title'
  | 'workorders'
  | 'upgrades'
  | 'options'
  | 'bay'
  | 'trophies'
  | 'dispatch-finale'
  | 'memo'
  | 'field-check'
  | 'flight'
  | 'abduct'
  | 'report'
  | 'choice';

export interface DebugHook {
  /** Every order in play order, with its entry rings' rooms in ring order (scripts/e2e-playthrough.cjs checks its fixtures). */
  readonly workOrders: readonly { id: string; kind: string; num: number; rings: readonly string[] }[];
  /** The slowest drag pace a browser bot may play rooms at (SLOWEST_HONEST_PACE; scripts/e2e-playthrough.cjs reads it). */
  readonly honestPace: number;
  readonly scene: string;
  /** A scene transition is running: taps are swallowed until it ends (bots must wait for false). */
  readonly transitioning: boolean;
  /** The deep shift in progress, if any. */
  readonly run: DeepRun | null;
  /** Live pointer state in logical px (test scripts). */
  readonly pointer: PointerState;
  readonly save: SaveData;
  /** v0.2 helpers & bay: the economy this build runs ('helpers' or 'shop'; `?economy=` in dev and e2e builds). */
  readonly economy: Economy;
  /** The live scene object, for automated test scripts only. */
  readonly active: unknown;
  /** Display language in use ('en' | 'fr'). */
  readonly lang: Lang;
  goto(name: string, arg?: unknown): void;
  /** PNG data URL of the frame on screen (renders it first, so the WebGL buffer is fresh). */
  capture(): string;
  /**
   * Render the current frame again without advancing the game. The WebGL canvas keeps its pixels
   * only until the browser composites, so a script that reads `canvas#game` (drawImage,
   * toDataURL) must call this first, in the same task.
   */
  redraw(): void;
  /** False skips the scene sync and the Pixi render each frame (video time-lapse fast path); the game still updates. */
  drawing: boolean;
  /** Milliseconds of main-thread work (update + sync + Pixi render) for the last 240 frames, a ring. */
  readonly frameMs: Float32Array;
  /** Next write index into `frameMs`. */
  readonly frameAt: number;
  /** Frames so far whose Pixi render rebuilt the whole display list (see `RenderHost.rebuilds`). */
  readonly rebuilds: number;
  /** The Pixi stage (draw-call and batching diagnostics, `scripts/pixi/batches.mjs`). */
  readonly stage: unknown;
  /** Context-loss checks (`scripts/pixi/gl-restore.mjs`): the GPU or a painted canvas is lost right now. */
  readonly gfxLost: boolean;
  /** Restores run after context losses so far. */
  readonly gfxRestores: number;
  /** Run a restore now (what a context loss triggers), returning what it re-made. */
  gfxRestore(): GraphicsRestore;
}

declare global {
  interface Window {
    __nightShift?: DebugHook;
  }
}

const TEST_FIXTURES = import.meta.env.DEV || import.meta.env.MODE === 'e2e';

function firstRoom(li: number): RoomId {
  const l = LEVELS[li]!;
  return levelRooms(l)[0]!;
}

function clampLevel(i: number): number {
  return Math.max(0, Math.min(LEVELS.length - 1, Math.floor(i)));
}

export class Game implements Shell {
  readonly ctx: MutableContext;
  readonly audio = new SynthAudio();
  readonly input: PointerInput;
  readonly assets = new AssetLoader();
  readonly scenes: SceneManager;
  private storage: KeyValueStore | null;
  readonly preprod: boolean;
  /** v0.2 damaged save: the save and what the loader found (src/core/save-session.ts). */
  private readonly saves: SaveSession;
  /** Live flight scene (for debug/tests). */
  flight: FlightScene | DeepFlightScene | null = null;
  /** The deep shift in progress (L3+), if any. */
  run: DeepRun | null = null;
  /** v0.2 helpers & bay: ECONOMY, or `?economy=shop|helpers` in dev and e2e builds (docs/guides/economy-switch.md). */
  readonly economy: Economy;

  /**
   * @param gfx The Pixi renderer (its canvas also takes the pointer input).
   * @param viewport The shared letterbox mapping, kept current by `watchViewport`.
   */
  constructor(
    private readonly gfx: RenderHost,
    viewport: Viewport,
  ) {
    this.input = new PointerInput(gfx.canvas, viewport);
    // Preprod: its own save and every level open; production keeps the player's save and unlocks.
    this.preprod = isPreprodPath(window.location.pathname);
    setUnlockEverything(this.preprod);
    this.storage = this.preprod ? preprodStorage(browserStorage()) : browserStorage();
    this.saves = new SaveSession(this.storage);
    const asked = TEST_FIXTURES ? new URLSearchParams(window.location.search).get('economy') : null;
    this.economy = ECONOMIES.find((e) => e === asked) ?? ECONOMY;
    // v0.2 helpers & bay: upgrades bought under the shop economy become helpers, refunded once (src/levels/economy.ts)
    const settled = settleEconomy(this._save, this.economy);
    if (settled !== this._save) this.saves.writeSettings(settled);
    backfillSpecimens(this._save); // v4 specimens: older saves get their archive from past deliveries
    this.audio.setMuted(this._save.muted);
    this.ctx = {
      pointer: this.input.state,
      assets: this.assets,
      audio: this.audio,
      upgrades: activeAids(this._save, this.economy),
      saucerLook: lookOf(this._save.cosmetics),
      tutorial: false,
      time: 0,
      reducedMotion: watchReducedMotion((r) => (this.ctx.reducedMotion = r)),
    };
    const layer = new Container();
    const cover = new Container();
    gfx.root.addChild(layer, cover);
    this.scenes = new SceneManager(this.input.state, () => this.ctx.reducedMotion, layer, cover, gfx.renderer.prepare ? viewUploader(gfx.renderer.prepare) : null);
    this.input.onAnyDown(() => this.audio.unlock());
  }

  get save(): SaveData {
    return this.saves.save;
  }

  private get _save(): SaveData {
    return this.saves.save;
  }

  /** Progress: written, and (v0.2 council round 4, Neon 4) the damaged-file notice has nothing left to report. */
  setSave(s: SaveData): boolean {
    const persisted = this.saves.writeProgress(s);
    this.applySave(s);
    return persisted;
  }

  /** Sound and language: never written over an unreadable file the player has not shredded (Sol P2). */
  private setSettings(s: SaveData): void {
    this.saves.writeSettings(s);
    this.applySave(s);
  }

  /** A story mark (film seen, Field Check offer, 2199 epilogue): stored like a setting (council round 7, Opus F1). */
  private setStoryMark(s: SaveData): void {
    this.saves.writeStoryMark(s);
    this.applySave(s);
  }

  private applySave(s: SaveData): void {
    this.ctx.upgrades = activeAids(s, this.economy);
    this.ctx.saucerLook = lookOf(s.cosmetics);
    this.audio.setMuted(s.muted);
  }

  // v0.2 helpers & bay
  setHelper(id: HelperId, on: boolean): void {
    this.setSettings(setHelper(this._save, id, on));
  }

  setSetting(s: SaveData): void {
    this.setSettings(s);
  }

  toOptions(back?: () => void): void {
    this.scenes.go('options', () => new OptionsScene(this, back ?? (() => this.toWorkOrders())));
  }

  toBay(from: 'workorders' | 'shop' = 'workorders'): void {
    this.scenes.go('bay', () => new BayScene(this, from));
  }

  toggleMute(): void {
    this.setSettings({ ...this._save, muted: !this._save.muted });
  }

  resetProgress(): boolean {
    // v4 reset: through the session, so preprod's store writes only its own key. v0.2 council round 6 (Sol P2): live
    // progress is replaced only when the fresh save was stored; a jammed erase keeps it all
    if (!this.saves.reset()) return false;
    this.run = null;
    this.applySave(this._save);
    return true;
  }

  get saveStatus(): SaveStatus {
    return this.saves.status;
  }

  dismissSaveNotice(): void {
    // v0.2 council round 4 (Sol P2): hidden for this session only; the damaged value stays until a shred or progress
    this.saves.dismiss();
  }

  /** `?lang=fr|en` for testing: beats the saved choice until the player picks one. */
  private langOverride: string | null = null;

  setLanguage(lang: Lang): void {
    this.langOverride = null;
    this.setSettings({ ...this._save, lang });
    this.applyLanguage();
  }

  private applyLanguage(): void {
    const nav = typeof navigator !== 'undefined' ? navigator.language : undefined;
    setLang(resolveLang(this._save.lang, nav, this.langOverride));
    document.title = tr().meta.docTitle;
    document.documentElement.lang = getLang();
  }

  // ---------------------------------------------------------------- boot

  boot(): void {
    const params = new URLSearchParams(window.location.search);
    if (TEST_FIXTURES) {
      if (params.get('reset') === '1') {
        clearSave(this.storage);
        this.setSave(loadSave(this.storage));
      }
      if (params.get('unlock') === '1') {
        this.setSave({ ...this._save, allUnlocked: true, glorbs: Math.max(this._save.glorbs, 999) });
      }
      this.installDebugHook();
    }
    this.langOverride = params.get('lang');
    this.applyLanguage();
    this.scenes.go(
      'loading',
      () => new LoadingScene(this.assets, () => {
        if (TEST_FIXTURES) this.routeFromParams(params);
        else this.toTitle();
      }, () => this.ctx.reducedMotion, this._save), // v4 story
      true,
    );
    startLoop(
      (dt) => this.frame(dt),
      (visible) => {
        if (visible) this.audio.resume();
        else {
          this.audio.suspend();
          this.input.forceRelease();
        }
      },
      () => this.gfx.lost,
    );
  }

  private routeFromParams(params: URLSearchParams): void {
    const room = params.get('room');
    const flight = params.get('flight');
    const level = params.get('level');
    const film = params.get('film');
    if (film && (FILM_IDS as readonly string[]).includes(film)) {
      // v4 films: `?film=<id>` plays one story film, then the title (testing and review)
      this.playFilm(film as FilmId, () => this.toTitle(), false);
    } else if (room && isRoomId(room)) {
      this.startRoom(room);
    } else if (flight && Number(flight) >= 1) {
      this.toFlight(clampLevel(Number(flight) - 1));
    } else if (level && Number(level) >= 1) {
      this.toMemo(clampLevel(Number(level) - 1));
    } else this.toTitle();
  }

  /** Debug hook switch: false skips drawing (scripts/capture fast-forward). */
  private drawing = true;

  /** Main-thread cost of the last 240 frames (debug hook / scripts/pixi/bench-frames.mjs). */
  private readonly frameMs = new Float32Array(240);
  private frameAt = 0;

  private frame(dt: number): void {
    const t0 = TEST_FIXTURES ? performance.now() : 0;
    this.input.beginFrame();
    this.ctx.time += dt;
    this.scenes.update(dt);
    if (this.drawing) {
      this.scenes.render();
      this.gfx.render();
    }
    if (TEST_FIXTURES) {
      this.frameMs[this.frameAt] = performance.now() - t0;
      this.frameAt = (this.frameAt + 1) % this.frameMs.length;
    }
  }

  // ---------------------------------------------------------------- navigation

  toTitle(): void {
    this.ctx.hunt = undefined;
    this.flight = null;
    this.scenes.go('title', () => new TitleScene(this));
  }

  toWorkOrders(): void {
    this.ctx.hunt = undefined;
    // v4 films: the intro plays before the first Route 9 memo, so its frames start loading here
    if (!this.save.levels.level1.delivered && !filmSeen(this.save, 'opening')) preloadFilm('opening');
    this.flight = null;
    this.scenes.go('workorders', () => new WorkOrdersScene(this));
  }

  toUpgrades(): void {
    // v0.2 helpers & bay: the Beam Shop exists only in the shop economy; nothing gameplay is sold otherwise
    if (this.economy !== 'shop') return this.toBay();
    this.scenes.go('upgrades', () => new UpgradesScene(this));
  }

  toTrophies(from: TrophyReturnTarget = 'title', view?: { preview: boolean; room: TrophyRoomTab }): void {
    this.scenes.go('trophies', () => new TrophiesScene(this, from, view), view !== undefined);
  }

  toMemo(levelIndex: number, hunt?: HuntTarget): void {
    const i = clampLevel(levelIndex);
    const id = LEVELS[i]!.id;
    // v4 films: a story film plays once before this level's first memo
    const before = FILM_BEFORE[id];
    if (before && !hunt && !filmSeen(this.save, before) && !this.save.levels[id].delivered) {
      return this.playFilm(before, () => this.toMemo(i));
    }
    const finale = id === 'level12';
    const practice = finale ? () => this.practiceRecital(i) : i === FIELD_CHECK_INDEX ? () => this.toFieldCheck() : undefined;
    // the level's story film, once seen (2199: the season finale, which took over the Bureau epilogue)
    const film = filmOfLevel(id);
    // (a delivered level is past its film's moment: older saves can watch it too)
    const replay: MemoReplay | undefined = film && (filmSeen(this.save, film) || this.save.levels[id].delivered)
      ? { label: tr().films.replay, open: () => this.playFilm(film, () => this.toMemo(i)) } : undefined;
    this.scenes.go('memo', () => new MemoScene(this, i, practice, replay, hunt));
  }

  private practiceRecital(i: number): void {
    this.ctx.hunt = undefined;
    const level = LEVELS[i]!;
    if (!isDeep(level)) return;
    const run = new DeepRun(level, i);
    const finish = () => this.toMemo(i);
    this.scenes.go('flight', () => new DeepFlightScene({ ctx: this.ctx, level, run, practice: true,
      onLocked: finish, onSunrise: finish, onQuit: finish }));
  }

  /** v4 films: play a story film (marking it seen, except from the `?film=` review URL), then `then`. */
  playFilm(id: FilmId, then: () => void, mark = true): void {
    if (mark && !this.save.filmsSeen.includes(id)) this.setStoryMark(markFilmSeen(this.save, id));
    this.scenes.go('film', () => new FilmScene(this, id, then));
  }

  /**
   * Season flow (user, 2026-11-28, hard rule): after a delivered shift and its story film, straight on to the next
   * open order's memo, as the report's Next does; Work Orders only once nothing is left (after the finale).
   */
  private continueAfter(levelIndex: number): void {
    const next = continueIndex(this.save, levelIndex);
    if (next === null) this.toWorkOrders();
    else this.toMemo(next);
  }

  /** The film a first delivery of this level unlocks, if it hasn't played yet (it starts loading). */
  private filmAfter(levelId: string, delivered: boolean): FilmId | undefined {
    const film = FILM_AFTER[levelId as keyof typeof FILM_AFTER];
    if (!film || !delivered || filmSeen(this.save, film)) return undefined;
    preloadFilm(film);
    return film;
  }

  private toFieldCheck(): void {
    this.flight = null;
    this.run = null;
    this.scenes.go('field-check', () => new FieldCheckCard(this.ctx, 'memo', () => this.startFieldCheck(), () => this.leaveFieldCheck()));
  }

  private startFieldCheck(): void {
    this.ctx.hunt = undefined;
    const practice = new DeepRun(FIELD_CHECK, FIELD_CHECK_INDEX);
    this.scenes.go('flight', () => {
      this.ctx.tutorial = false;
      this.flight = new DeepFlightScene({
        ctx: this.ctx, level: FIELD_CHECK, run: practice, practice: true,
        onLocked: (target, entry) => {
          practice.startAbduct(target, entry);
          this.fieldCheckRoom(practice);
        },
        onSunrise: () => this.leaveFieldCheck(),
        onQuit: () => this.leaveFieldCheck(),
      });
      return this.flight;
    });
  }

  private fieldCheckRoom(practice: DeepRun): void {
    const { roomId } = practice.current!;
    this.scenes.go('abduct', () => {
      this.flight = null;
      const inner = createAbductScene(this.ctx, { levelId: 'level3', roomId, rules: FIELD_CHECK_RULES }, (result) => {
        if (practice.finishAbduct(result) === 'done') {
          this.markFieldCheckSeen();
          this.audio.sfx('checkpoint');
          this.scenes.go('field-check', () => new FieldCheckCard(this.ctx, 'done', () => this.leaveFieldCheck(), () => this.leaveFieldCheck()), false, { style: 'flash' });
        } else {
          this.scenes.go('field-check', () => new FieldCheckCard(this.ctx, 'retry', () => {
            practice.retry();
            this.fieldCheckRoom(practice);
          }, () => this.leaveFieldCheck()));
        }
      }, FIELD_CHECK_ROOM);
      return new FieldCheckAbduction(inner, this.ctx);
    });
  }

  private leaveFieldCheck(): void {
    this.flight = null;
    this.markFieldCheckSeen();
    this.toMemo(FIELD_CHECK_INDEX);
  }

  private markFieldCheckSeen(): void {
    if (!this.save.fieldCheckSeen) this.setStoryMark({ ...this.save, fieldCheckSeen: true });
  }

  /** `resume`: back to flight from the room choice, at that attempt's ring (L1/L2; a deep shift keeps its run). */
  toFlight(levelIndex: number, spotted = 0, hunt?: HuntTarget, resume?: FlightResult): void {
    this.ctx.hunt = hunt;
    const i = clampLevel(levelIndex);
    const level = LEVELS[i]!;
    if (isDeep(level)) {
      // a deep level always starts a fresh shift
      this.run = new DeepRun(level, i);
      this.toDeepFlight(this.run);
      return;
    }
    this.run = null;
    this.scenes.go('flight', () => {
      this.ctx.tutorial = i === 0 && !this._save.levels.level1.delivered;
      let done = false;
      const scene = new FlightScene({
        ctx: this.ctx,
        level,
        spotted,
        resume,
        onLocked: (r) => {
          if (done) return;
          done = true;
          // dive in: the iris closes on the saucer and opens from the beam emitter in the room
          const from = scene.screenFocus();
          const to = emitterPoint(r.roomId);
          this.toAbduct(i, r.roomId, r, { style: 'iris', x: from.x, y: from.y, toX: to.x, toY: to.y });
        },
        onQuit: () => {
          if (done) return;
          done = true;
          this.toWorkOrders();
        },
      });
      this.flight = scene;
      return scene;
    });
  }

  toAbduct(levelIndex: number, room: RoomId, flight: FlightResult, transition?: Transition): void {
    const i = clampLevel(levelIndex);
    const level = LEVELS[i]!;
    if (isDeep(level)) {
      // abort screen's "Retry room" on a deep route, or a debug jump: run it as a deep shift
      this.startRoom(room);
      return;
    }
    this.scenes.go(
      'abduct',
      () => {
        this.flight = null;
        let done = false;
        const firstPlay = !this._save.levels[level.id].delivered;
        return createAbductScene(this.ctx, { levelId: level.id, roomId: room, rules: roomRulesOf(level), firstPlay }, (res) => {
          if (done) return;
          done = true;
          // a failed or abandoned room: the room choice, as on every level (docs/ENGINE-MERGE.md G1, Q4)
          if (res.aborted || !res.delivered) this.toAttemptChoice(i, room, flight, res);
          // the specimen leaves in a flash of beam light, which carries over into the report
          else this.toReport(i, res, flight, true, { style: 'flash' });
        });
      },
      false,
      transition,
    );
  }

  toReport(levelIndex: number, abduct: AbductResult, flight: FlightResult, persist = true, transition?: Transition): void {
    const i = clampLevel(levelIndex);
    const level = LEVELS[i]!;
    const outcome = applyDeepRun(this._save, level.id, summaryOfAttempt(level, abduct, flight));
    if (persist) this.setSave(outcome.save);
    const advance = persist ? this.practiceAfter(level, outcome.stars[0] === true, outcome.save) : undefined;
    const film = persist ? this.filmAfter(LEVELS[i]!.id, outcome.stars[0] === true) : undefined;
    const watch = film ? () => this.playFilm(film, advance ?? (() => this.continueAfter(i))) : undefined;
    this.scenes.go('report', () => new ReportScene(this, i, deepReport(recordOfAttempt(level, i, abduct, flight), outcome), outcome,
      advance, watch, watch && tr().films.watch), false, transition);
  }

  /**
   * The practice a first delivery offers before the season flow goes on (`practiceAfter`: the L2 → Field Check
   * hand-off), unless it was played or skipped. Its card ends on the next order's memo.
   */
  private practiceAfter(level: LevelDef, delivered: boolean, save: SaveData): (() => void) | undefined {
    if (!delivered || save.fieldCheckSeen) return undefined;
    return level.practiceAfter === 'fieldCheck' ? () => this.toFieldCheck() : undefined;
  }

  /** The room choice after a failed or abandoned room: every level's card, Options coming back to it. */
  private toChoice(record: ChoiceRecord, actions: Omit<DeepChoiceActions, 'options'>): void {
    this.scenes.go('choice', () =>
      new DeepChoiceScene(this, record, {
        ...actions,
        // v0.2 helpers & bay: Options and straight back to this choice (the shift waits)
        options: () => this.toOptions(() => this.toChoice(record, actions)),
      }),
    );
  }

  /**
   * An L1/L2 room failed or was abandoned (docs/ENGINE-MERGE.md G1, Q4): Retry runs the room again on the same flight,
   * Back to flight hovers at that ring with the attempt's clock, sightings and pickup kept, Abandon goes to Work Orders.
   * Nothing is saved. Until F6 these attempts fly outside a `DeepRun`.
   */
  toAttemptChoice(levelIndex: number, room: RoomId, flight: FlightResult, res: AbductResult): void {
    const i = clampLevel(levelIndex);
    this.toChoice(choiceOfAttempt(LEVELS[i]!, res, flight), {
      retry: () => this.toAbduct(i, room, flight),
      backToFlight: () => this.toFlight(i, flight.spotted, this.ctx.hunt, flight),
      quit: () => this.toWorkOrders(),
    });
  }

  // ---------------------------------------------------------------- deep shifts (L3+)

  /** Jump straight into a room (?room=, debug). Deep routes get a fresh shift around them. */
  startRoom(room: RoomId): void {
    this.ctx.hunt = undefined;
    const li = levelIndexForRoom(room);
    const level = LEVELS[li]!;
    if (!isDeep(level)) {
      this.run = null;
      this.toAbduct(li, room, { roomId: room, timeSec: 0, spotted: 0 });
      return;
    }
    const slot = deepSlot(level, room)!;
    const run = new DeepRun(level, li);
    this.run = run;
    run.startAbduct(slot.target, slot.entry);
    this.toDeepAbduct(run);
  }

  toDeepFlight(run: DeepRun, transition?: Transition): void {
    const level = run.level;
    this.scenes.go(
      'flight',
      () => {
        this.ctx.tutorial = false;
        let done = false;
        const scene = new DeepFlightScene({
          ctx: this.ctx,
          level,
          run,
          onLocked: (target, entry) => {
            if (done) return;
            done = true;
            const room = run.startAbduct(target, entry);
            const from = scene.screenFocus();
            const to = emitterPoint(room);
            this.toDeepAbduct(run, { style: 'iris', x: from.x, y: from.y, toX: to.x, toY: to.y });
          },
          onQuotaMet: () => {
            if (done) return;
            done = true;
            this.toDeepReport(run, { style: 'flash' });
          },
          onSunrise: () => {
            if (done) return;
            done = true;
            // the sun comes up over everything
            this.toDeepReport(run, { style: level.id === 'level12' ? 'demolition' : level.id === 'level9' ? 'fade' : 'sunrise' });
          },
          onQuit: () => {
            if (done) return;
            done = true;
            this.run = null;
            this.toWorkOrders();
          },
        });
        this.flight = scene;
        return scene;
      },
      false,
      transition,
    );
  }

  toDeepAbduct(run: DeepRun, transition?: Transition): void {
    const cur = run.current!;
    const level: DeepLevelDef = run.level;
    this.scenes.go(
      'abduct',
      () => {
        this.flight = null;
        this.ctx.tutorial = false;
        let done = false;
        const inner = createAbductScene(this.ctx, { levelId: level.id, roomId: cur.roomId, rules: roomRulesOf(level), firstPlay: !this._save.levels[level.id].delivered }, (res) => {
          if (done) return;
          done = true;
          if (res.delivered && this.ctx.hunt?.kind === 'souvenir' && res.itemsStolen.includes(this.ctx.hunt.itemId)) this.ctx.hunt = undefined;
          const next = run.finishAbduct(res);
          if (next === 'done') this.toDeepReport(run, { style: 'flash' });
          else if (next === 'flight') {
            this.audio.sfx('checkpoint');
            this.toDeepFlight(run, { style: 'flash' });
          } else if (next === 'choice') this.toDeepChoice(run);
        });
        return new DeepAbductScene(inner, run, this.assets, () => this.ctx.reducedMotion, () => {
          if (done) return;
          done = true;
          this.toDeepReport(run, { style: level.id === 'level12' ? 'demolition' : level.id === 'level9' ? 'fade' : 'sunrise' });
        });
      },
      false,
      transition,
    );
  }

  toDeepChoice(run: DeepRun): void {
    this.toChoice(run, {
      retry: () => {
        run.retry();
        this.toDeepAbduct(run);
      },
      backToFlight: () => {
        run.backToFlight();
        this.toDeepFlight(run);
      },
      quit: () => {
        this.run = null;
        this.toWorkOrders();
      },
    });
  }

  toDeepReport(run: DeepRun, transition?: Transition): void {
    const outcome = applyDeepRun(this._save, run.level.id, run.summary());
    this.setSave(outcome.save);
    this.run = null;
    const advance = this.practiceAfter(run.level, run.phase === 'done', outcome.save);
    // v4 films: a first delivery rolls its story film (2199: the season finale) after the report
    const film = this.filmAfter(run.level.id, run.phase === 'done');
    const finale = film ? () => this.playFilm(film, advance ?? (() => this.continueAfter(run.levelIndex))) : undefined;
    this.scenes.go('report', () => new ReportScene(this, run.levelIndex, deepReport(run, outcome), outcome, advance, finale,
      film ? tr().films.watch : undefined), false, transition);
  }

  // ---------------------------------------------------------------- debug

  /** Debug: the room choice after abandoning `room` 10 s into the night. */
  private abandonedRoom(room: RoomId): void {
    this.ctx.hunt = undefined;
    const li = levelIndexForRoom(room);
    const level = LEVELS[li]!;
    const res: AbductResult = { delivered: false, woke: false, timeSec: 6, bonks: 0, dignity: 100, snores: 0, itemsStolen: [], aborted: true };
    if (!isDeep(level)) return this.toAttemptChoice(li, room, { roomId: room, timeSec: 10, spotted: 0 }, res);
    const slot = deepSlot(level, room)!;
    const run = new DeepRun(level, li);
    this.run = run;
    run.startAbduct(slot.target, slot.entry);
    run.tick(10);
    run.finishAbduct(res);
    this.toDeepChoice(run);
  }

  private installDebugHook(): void {
    const game = this;
    const demoAbduct = (delivered: boolean): AbductResult => ({
      delivered,
      woke: !delivered,
      timeSec: 27.4,
      bonks: delivered ? 3 : 7,
      dignity: delivered ? 41 : 12,
      snores: 12,
      itemsStolen: delivered ? ['slipper'] : [],
      aborted: false,
    });
    window.__nightShift = {
      workOrders: LEVELS.map((level, i) => ({
        id: level.id, kind: level.kind, num: i + 1,
        rings: (level.kind === 'tutorial' ? level.map.entries : level.map.targets.flatMap(t => t.entries)).map(e => e.roomId),
      })),
      honestPace: SLOWEST_HONEST_PACE,
      get scene() {
        return game.scenes.name;
      },
      get transitioning() {
        return game.scenes.transitioning;
      },
      get economy() {
        return game.economy;
      },
      get save() {
        return game._save;
      },
      get lang() {
        return getLang();
      },
      get active() {
        return game.scenes.active;
      },
      get run() {
        return game.run;
      },
      get pointer() {
        return game.input.state;
      },
      capture() {
        return captureFrame() ?? '';
      },
      redraw() {
        game.scenes.render();
        game.gfx.render();
      },
      get drawing() {
        return game.drawing;
      },
      set drawing(on: boolean) {
        game.drawing = on;
      },
      get frameMs() {
        return game.frameMs;
      },
      get frameAt() {
        return game.frameAt;
      },
      get rebuilds() {
        return game.gfx.rebuilds;
      },
      get stage() {
        return game.gfx.stage;
      },
      get gfxLost() {
        return game.gfx.lost;
      },
      get gfxRestores() {
        return game.gfx.restores;
      },
      gfxRestore() {
        return game.gfx.restore();
      },
      goto(name: string, arg?: unknown) {
        const n = typeof arg === 'number' ? arg : Number(arg);
        const lvl = Number.isFinite(n) && n >= 1 ? clampLevel(n - 1) : 0;
        switch (name as SceneName) {
          case 'title':
            return game.toTitle();
          case 'workorders':
            return game.toWorkOrders();
          case 'upgrades':
            return game.toUpgrades();
          case 'options':
            return game.toOptions(arg === 'title' ? () => game.toTitle() : undefined);
          case 'bay':
            return game.toBay(arg === 'shop' ? 'shop' : 'workorders');
          case 'trophies':
            return game.toTrophies(arg === 'workorders' ? 'workorders' : 'title');
          case 'memo':
            return game.toMemo(lvl);
          case 'flight':
            return game.toFlight(lvl);
          case 'abduct': {
            const room = typeof arg === 'string' && isRoomId(arg) ? arg : 'farm_window';
            return game.startRoom(room);
          }
          case 'report': {
            // arg: level number, or { level, abduct, flight, persist }
            if (arg && typeof arg === 'object') {
              const o = arg as { level?: number; abduct?: Partial<AbductResult>; flight?: Partial<FlightResult>; persist?: boolean };
              const li = clampLevel((o.level ?? 1) - 1);
              const room = firstRoom(li);
              const a = { ...demoAbduct(true), ...o.abduct };
              const f: FlightResult = { roomId: room, timeSec: 14.2, spotted: 1, ...o.flight };
              return game.toReport(li, a, f, o.persist ?? false);
            }
            const room = firstRoom(lvl);
            return game.toReport(lvl, demoAbduct(true), { roomId: room, timeSec: 14.2, spotted: 1 }, false);
          }
          case 'choice': {
            // arg: level number or room id; the card after abandoning that room
            const room = typeof arg === 'string' && isRoomId(arg) ? arg : firstRoom(lvl);
            return game.abandonedRoom(room);
          }
          default:
            console.warn(`[night-shift] unknown scene "${name}"`);
        }
      },
    };
  }

  /** Exposed for the debug panel / tests. */
  levelUnlocked(i: number): boolean {
    return isLevelUnlocked(this._save, i);
  }
}
