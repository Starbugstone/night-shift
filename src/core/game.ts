import type { HuntTarget } from '../flight/hunt';
import { SLOWEST_HONEST_PACE } from '../abduct/autopilot';
import { Container } from 'pixi.js';
import type { AbductResult, FlightResult, HelperId, PointerState, RoomId } from '../contracts';
import { createAbductScene, emitterPoint } from '../abduct';
import { SynthAudio } from '../audio/sfx';
import { DeepFlightScene } from '../flight/deep-scene';
import { FIELD_CHECK, FIELD_CHECK_INDEX, FIELD_CHECK_ROOM, FIELD_CHECK_RULES } from '../levels/field-check';
import { LEVELS, deepSlot, isRoomId, isTraining, levelIndexForRoom, levelRooms, roomRulesOf } from '../levels/levels';
import { applyDeepRun, backfillSpecimens, continueIndex, isLevelUnlocked, preprodOpenAllOn, setPreprodOpenAll } from '../levels/progress';
import { DeepRun, runOfAttempt, type ChoiceRecord } from '../levels/run';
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
import { addKeyboardEntry, createAds, type Ads } from '../ads';
import { PauseScene, type PauseActions, type PausedAt } from '../ui/pause';
import { ECONOMIES, ECONOMY, activeAids, setHelper, settleEconomy, type Economy } from '../levels/economy';
import { lookOf } from '../levels/cosmetics';
import { WorkOrdersScene } from '../ui/workorders';
import { AssetLoader } from './assets';
import { withBuzz } from './haptics';
import art from 'virtual:night-shift-art';
import { captureFrame, type GraphicsRestore, type RenderHost } from './gfx/host';
import type { Viewport } from './viewport';
import { PointerInput } from './input';
import { startLoop } from './loop';
import { SceneManager, type Transition } from './scenes';
import type { MutableContext, Shell } from './shell';
import { browserStorage, isPreprodSite, preprodStorage, watchReducedMotion } from './storage';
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
  /** What the last context-loss restore re-made (null before one ran). */
  readonly gfxLastRestore: GraphicsRestore | null;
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
  readonly assets = new AssetLoader(import.meta.env.BASE_URL, art);
  readonly scenes: SceneManager;
  private storage: KeyValueStore | null;
  readonly preprod: boolean;
  /** v0.2 damaged save: the save and what the loader found (src/core/save-session.ts). */
  private readonly saves: SaveSession;
  /** Live flight scene (for debug/tests). */
  flight: DeepFlightScene | null = null;
  /** The shift in progress, if any. */
  run: DeepRun | null = null;
  /** What this shift set out for (the trophy room's "Go get it"), kept for Retry shift: `ctx.hunt` ends once it is aboard. */
  private shiftHunt: HuntTarget | undefined;
  /** v0.2 helpers & bay: ECONOMY, or `?economy=shop|helpers` in dev and e2e builds (docs/guides/economy-switch.md). */
  readonly economy: Economy;
  /** Off unless this host is listed in src/ads/config.ts (docs/guides/ads.md). */
  private readonly ads: Ads;

  /**
   * @param gfx The Pixi renderer (its canvas also takes the pointer input).
   * @param viewport The shared letterbox mapping, kept current by `watchViewport`.
   */
  constructor(
    private readonly gfx: RenderHost,
    viewport: Viewport,
  ) {
    this.input = new PointerInput(gfx.canvas, viewport);
    // Preprod: its own save. Levels unlock in order there too (hard rule, user 2026-11-29; REGRESSIONS C27).
    this.preprod = isPreprodSite(window.location);
    // preprod's "open all levels" switch is off on every load (session only, never saved; Options turns it on)
    setPreprodOpenAll(false);
    this.storage = this.preprod ? preprodStorage(browserStorage()) : browserStorage();
    this.saves = new SaveSession(this.storage);
    // C27: `allUnlocked` is the dev/e2e `?unlock=1` fixture; a player's save never keeps it (levels unlock in order)
    if (!TEST_FIXTURES && this._save.allUnlocked) this.saves.writeSettings({ ...this._save, allUnlocked: false });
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
      audio: withBuzz(this.audio, () => this._save.vibration),
      upgrades: activeAids(this._save, this.economy),
      saucerLook: lookOf(this._save.cosmetics),
      firstPlay: false,
      time: 0,
      reducedMotion: watchReducedMotion((r) => (this.ctx.reducedMotion = r)),
    };
    const layer = new Container();
    const cover = new Container();
    gfx.root.addChild(layer, cover);
    this.scenes = new SceneManager(this.input.state, () => this.ctx.reducedMotion, layer, cover, gfx.renderer.prepare ? viewUploader(gfx.renderer.prepare) : null);
    this.ads = createAds(TEST_FIXTURES, (held) => this.adHold(held), () => this.saves.stored);
    if (this.ads.offered) addKeyboardEntry(() => this.openAdChoice());
    this.input.onAnyDown(() => {
      this.ads.gamePressed();
      this.audio.unlock();
    });
  }

  get save(): SaveData {
    return this.saves.save;
  }

  private get _save(): SaveData {
    return this.saves.save;
  }

  /** Progress: written, and the damaged-file notice has nothing left to report. */
  setSave(s: SaveData): boolean {
    const persisted = this.saves.writeProgress(s);
    this.applySave(s);
    return persisted;
  }

  /** Sound and language: never written over an unreadable file the player has not shredded. */
  private setSettings(s: SaveData): void {
    this.saves.writeSettings(s);
    this.applySave(s);
  }

  /** A story mark (film seen, Field Check offer, 2199 epilogue): stored like a setting. */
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

  get adsOffered(): boolean {
    return this.ads.offered;
  }

  /** An ad or the ad question is on top of the game, or has gone. A shift under it comes back paused, never live. */
  private adHold(held: boolean): void {
    if (held) {
      this.input.forceRelease();
      this.audio.suspend();
      this.pauseIfPlaying();
    } else if (!document.hidden) this.audio.resume();
  }

  openAdChoice(): void {
    void this.ads.review().then(() => {
      if (!this.run && ['title', 'workorders', 'options'].includes(this.scenes.name)) this.ads.settle();
    });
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

  toggleVibration(): void {
    this.setSettings({ ...this._save, vibration: !this._save.vibration });
  }

  resetProgress(): boolean {
    // v4 reset: through the session, so preprod's store writes only its own key. Live progress is replaced only when
    // the fresh save was stored; a jammed erase keeps it all
    if (!this.saves.reset()) return false;
    this.run = null;
    this.applySave(this._save);
    return true;
  }

  get saveStatus(): SaveStatus {
    return this.saves.status;
  }

  dismissSaveNotice(): void {
    // hidden for this session only; the damaged value stays until a shred or progress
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

  // boot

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
        if (!this.assets.done) this.scenes.watchLateArt(this.assets);
        if (TEST_FIXTURES) this.routeFromParams(params);
        else this.toTitle();
      }, () => this.ctx.reducedMotion, this._save), // v4 story
      true,
    );
    startLoop(
      (dt) => this.frame(dt),
      (visible) => {
        if (visible) {
          if (!this.ads.holding) this.audio.resume();
        } else {
          this.ads.tabHidden();
          this.audio.suspend();
          this.input.forceRelease();
          this.pauseIfPlaying();
        }
      },
      () => this.gfx.lost || this.ads.holding,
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
      this.openFlight(clampLevel(Number(flight) - 1));
    } else if (level && Number(level) >= 1) {
      this.openMemo(clampLevel(Number(level) - 1));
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

  // navigation

  toTitle(): void {
    this.ads.settle();
    this.ctx.hunt = undefined;
    this.flight = null;
    this.scenes.go('title', () => new TitleScene(this));
  }

  toWorkOrders(): void {
    this.ads.settle();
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

  /**
   * Every player route into a level comes through here or `toFlight`: Work Orders, the trophy room's "Go get it",
   * the report's Next and Retry, the memo's Start. A locked level goes back to Work Orders (hard rule, user
   * 2026-11-29: levels unlock in order; REGRESSIONS C27). Only the dev/e2e fixtures open one directly.
   */
  toMemo(levelIndex: number, hunt?: HuntTarget): void {
    const i = clampLevel(levelIndex);
    if (!isLevelUnlocked(this._save, i)) return this.toWorkOrders();
    this.openMemo(i, hunt);
  }

  /** The ad question waits until the player knows the game: past the training, with a real shift delivered. */
  private askAboutAdsBefore(i: number): boolean {
    return this.ads.unanswered && !isTraining(LEVELS[i]!)
      && LEVELS.some((level) => !isTraining(level) && this._save.levels[level.id].delivered);
  }

  private openMemo(i: number, hunt?: HuntTarget): void {
    const id = LEVELS[i]!.id;
    // v4 films: a story film plays once before this level's first memo
    const before = FILM_BEFORE[id];
    if (before && !hunt && !filmSeen(this.save, before) && !this.save.levels[id].delivered) {
      return this.playFilm(before, () => this.toMemo(i));
    }
    if (this.askAboutAdsBefore(i)) return void this.ads.askFirst().then(() => this.toMemo(i, hunt));
    const finale = id === 'level12';
    // a drill or a replay opened from the memo comes back to it with its trophy hunt (council R9, Sol P2; REGRESSIONS C29)
    const practice = finale ? () => this.practiceRecital(i, hunt) : i === FIELD_CHECK_INDEX ? () => this.toFieldCheck(() => this.toMemo(i, hunt)) : undefined;
    // the level's story film, once seen (2199: the season finale, which took over the Bureau epilogue)
    const film = filmOfLevel(id);
    // (a delivered level is past its film's moment: older saves can watch it too)
    const replay: MemoReplay | undefined = film && (filmSeen(this.save, film) || this.save.levels[id].delivered)
      ? { label: tr().films.replay, open: () => this.playFilm(film, () => this.toMemo(i, hunt)) } : undefined;
    this.scenes.go('memo', () => new MemoScene(this, i, practice, replay, hunt));
  }

  private practiceRecital(i: number, hunt?: HuntTarget): void {
    this.ctx.hunt = undefined;
    const level = LEVELS[i]!;
    const run = new DeepRun(level, i);
    const finish = () => this.toMemo(i, hunt);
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

  /**
   * The Field Check drill. `back` is where it ends, played or skipped: the memo it was opened from, or the season
   * flow of the report that offered it (that report's `continueAfter`, REGRESSIONS C29).
   */
  private toFieldCheck(back: () => void): void {
    this.flight = null;
    this.run = null;
    this.scenes.go('field-check', () => new FieldCheckCard(this.ctx, 'memo', () => this.startFieldCheck(back), () => this.leaveFieldCheck(back)));
  }

  /** Debug: the Field Check card in one phase, wired as the drill wires it. */
  private debugFieldCheck(phase: 'memo' | 'retry' | 'done'): void {
    const back = () => this.toMemo(FIELD_CHECK_INDEX);
    if (phase === 'memo') return this.toFieldCheck(back);
    const advance = phase === 'retry' ? () => this.startFieldCheck(back) : () => this.leaveFieldCheck(back);
    this.scenes.go('field-check', () => new FieldCheckCard(this.ctx, phase, advance, () => this.leaveFieldCheck(back)));
  }

  private startFieldCheck(back: () => void): void {
    this.ctx.hunt = undefined;
    const practice = new DeepRun(FIELD_CHECK, FIELD_CHECK_INDEX);
    this.scenes.go('flight', () => {
      this.ctx.firstPlay = false;
      this.flight = new DeepFlightScene({
        ctx: this.ctx, level: FIELD_CHECK, run: practice, practice: true,
        onLocked: (target, entry) => {
          practice.startAbduct(target, entry);
          this.fieldCheckRoom(practice, back);
        },
        onSunrise: () => this.leaveFieldCheck(back),
        onQuit: () => this.leaveFieldCheck(back),
      });
      return this.flight;
    });
  }

  private fieldCheckRoom(practice: DeepRun, back: () => void): void {
    const { roomId } = practice.current!;
    this.scenes.go('abduct', () => {
      this.flight = null;
      const inner = createAbductScene(this.ctx, { levelId: 'level3', roomId, rules: FIELD_CHECK_RULES }, (result) => {
        if (practice.finishAbduct(result) === 'done') {
          this.markFieldCheckSeen();
          this.audio.sfx('checkpoint');
          this.scenes.go('field-check', () => new FieldCheckCard(this.ctx, 'done', () => this.leaveFieldCheck(back), () => this.leaveFieldCheck(back)), false, { style: 'flash' });
        } else {
          this.scenes.go('field-check', () => new FieldCheckCard(this.ctx, 'retry', () => {
            practice.retry();
            this.fieldCheckRoom(practice, back);
          }, () => this.leaveFieldCheck(back)));
        }
      }, FIELD_CHECK_ROOM);
      return new FieldCheckAbduction(inner, this.ctx);
    });
  }

  private leaveFieldCheck(back: () => void): void {
    this.flight = null;
    this.markFieldCheckSeen();
    back();
  }

  private markFieldCheckSeen(): void {
    if (!this.save.fieldCheckSeen) this.setStoryMark({ ...this.save, fieldCheckSeen: true });
  }

  /** Every level flies the one engine: a fresh shift (the training shifts in their deep form, docs/ENGINE-MERGE.md F6). */
  toFlight(levelIndex: number, _spotted = 0, hunt?: HuntTarget): void {
    const i = clampLevel(levelIndex);
    if (!isLevelUnlocked(this._save, i)) return this.toWorkOrders();
    this.openFlight(i, hunt);
  }

  private openFlight(i: number, hunt?: HuntTarget): void {
    this.ctx.hunt = hunt;
    this.shiftHunt = hunt;
    this.run = new DeepRun(LEVELS[i]!, i);
    this.toDeepFlight(this.run);
  }

  /**
   * Debug: the report of one flight and room played into a fresh shift (`runOfAttempt`). Saved only with `persist`,
   * through the one report route.
   */
  private demoReport(levelIndex: number, abduct: AbductResult, flight: FlightResult, persist: boolean): void {
    const i = clampLevel(levelIndex);
    const run = runOfAttempt(LEVELS[i]!, i, abduct, flight);
    if (persist) {
      this.run = run;
      this.toDeepReport(run);
      return;
    }
    const outcome = applyDeepRun(this._save, run.level.id, run.summary());
    this.scenes.go('report', () => new ReportScene(this, i, deepReport(run, outcome), outcome));
  }

  /**
   * The practice a first delivery offers before the season flow goes on (`practiceAfter`: the L2 → Field Check
   * hand-off), unless it was played or skipped. Its card ends where this report's Next would have gone (`continueAfter`
   * of `levelIndex`), not on a fixed memo.
   */
  private practiceAfter(level: LevelDef, levelIndex: number, delivered: boolean, save: SaveData): (() => void) | undefined {
    if (!delivered || save.fieldCheckSeen) return undefined;
    return level.practiceAfter === 'fieldCheck' ? () => this.toFieldCheck(() => this.continueAfter(levelIndex)) : undefined;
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

  // shifts

  /** Jump straight into a room (?room=, debug), with a fresh shift around it. */
  startRoom(room: RoomId): void {
    this.ctx.hunt = undefined;
    this.shiftHunt = undefined;
    const li = levelIndexForRoom(room);
    const level = LEVELS[li]!;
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
        // the level's first play shows its first-play lessons (the L1 steering steps, the farm verge)
        this.ctx.firstPlay = !this._save.levels[level.id].delivered;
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
            this.abandonShift();
          },
          onPause: () => this.pause('flight', run, { abandon: () => this.abandonShift() }),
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
        this.ctx.firstPlay = false;
        let done = false;
        let again = false;
        const inner = createAbductScene(this.ctx, { levelId: level.id, roomId: cur.roomId, rules: roomRulesOf(level), firstPlay: !this._save.levels[level.id].delivered }, (res) => {
          if (done) return;
          done = true;
          if (res.delivered && this.ctx.hunt?.kind === 'souvenir' && res.itemsStolen.includes(this.ctx.hunt.itemId)) this.ctx.hunt = undefined;
          const next = run.finishAbduct(res);
          if (next === 'done') this.toDeepReport(run, { style: 'flash' });
          else if (next === 'flight') {
            this.audio.sfx('checkpoint');
            this.toDeepFlight(run, { style: 'flash' });
          } else if (next === 'choice') {
            if (!again) return this.toDeepChoice(run);
            run.retry();
            this.toDeepAbduct(run);
          }
        }, undefined, () => this.pause('room', run, {
          restart: () => {
            again = true;
            inner.giveUp();
          },
          leave: () => inner.giveUp(),
        }));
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
      // leaving asks first: the specimens already delivered this shift would go home (U1)
      quit: () => this.pause('leaving', run, { abandon: () => this.abandonShift() }, false),
    });
  }

  /** Work Orders, with nothing of this shift kept. */
  private abandonShift(): void {
    this.run = null;
    this.toWorkOrders();
  }

  /** Freeze the live scene under the pause card. Options opens over it and comes back to the card. */
  private pause(at: PausedAt, run: DeepRun, ways: Pick<PauseActions, 'restart' | 'leave' | 'abandon'>, options = true): void {
    const lang = getLang();
    const resume = () => {
      this.scenes.cover(null);
      if (getLang() !== lang) this.scenes.rebuildView(); // Options switched the language under the frozen scene
    };
    const uncovered = (way?: () => void) => way && (() => {
      this.scenes.cover(null);
      way();
    });
    const card = (): void => this.scenes.cover(new PauseScene(this, at, run.specimenCount, {
      resume,
      ...(options ? { options: () => this.scenes.cover(new OptionsScene(this, card)) } : {}),
      restart: uncovered(ways.restart),
      // from the launch again, still after the souvenir this shift set out for
      retryShift: uncovered(() => this.toFlight(run.levelIndex, 0, this.shiftHunt)),
      leave: uncovered(ways.leave),
      abandon: uncovered(ways.abandon),
    }));
    card();
  }

  /** Coming back to the tab must not drop the player into live traffic: a shift in play waits on the pause card. */
  private pauseIfPlaying(): void {
    const { active, over, transitioning } = this.scenes;
    if (over || transitioning || !this.run) return;
    if (active instanceof DeepFlightScene && active.pausable) active.pause();
    else if (active instanceof DeepAbductScene && active.pausable) active.pause();
  }

  toDeepReport(run: DeepRun, transition?: Transition): void {
    const outcome = applyDeepRun(this._save, run.level.id, run.summary());
    this.setSave(outcome.save);
    this.run = null;
    const advance = this.practiceAfter(run.level, run.levelIndex, run.phase === 'done', outcome.save);
    // v4 films: a first delivery rolls its story film (2199: the season finale) after the report
    const film = this.filmAfter(run.level.id, run.phase === 'done');
    const finale = film ? () => this.playFilm(film, advance ?? (() => this.continueAfter(run.levelIndex))) : undefined;
    // an ad never follows a failed shift or a training one, and never comes between a report and its film or practice
    const adBreak = run.phase === 'done' && !isTraining(run.level) && !finale && !advance ? this.ads.forReport() : undefined;
    this.scenes.go('report', () => new ReportScene(this, run.levelIndex, deepReport(run, outcome), outcome, advance, finale,
      film ? tr().films.watch : undefined, adBreak), false, transition);
  }

  // debug

  /** Debug: the room choice after abandoning `room` 10 s into the night. */
  private abandonedRoom(room: RoomId): void {
    this.ctx.hunt = undefined;
    const li = levelIndexForRoom(room);
    const level = LEVELS[li]!;
    const res: AbductResult = { delivered: false, woke: false, timeSec: 6, bonks: 0, dignity: 100, snores: 0, itemsStolen: [], aborted: true };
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
        // 'tutorial': a training shift, flown along the fixed approaches of scripts/tutorial-approaches.cjs
        id: level.id, kind: isTraining(level) ? 'tutorial' : 'deep', num: i + 1,
        rings: level.map.targets.flatMap(t => t.entries).map(e => e.roomId),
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
      get gfxLastRestore() {
        return game.gfx.lastRestore;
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
          // dev/e2e fixtures jump to any level (TEST_FIXTURES builds only)
          case 'memo':
            return game.openMemo(lvl);
          case 'flight':
            return game.openFlight(lvl);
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
              return game.demoReport(li, a, f, o.persist ?? false);
            }
            const room = firstRoom(lvl);
            return game.demoReport(lvl, demoAbduct(true), { roomId: room, timeSec: 14.2, spotted: 1 }, false);
          }
          case 'field-check':
            // arg: 'memo' (the offer), 'retry' or 'done': the Field Check card in that phase
            return game.debugFieldCheck(arg === 'retry' || arg === 'done' ? arg : 'memo');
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

  /** Preprod's "open all levels" switch (Options, preprod build only): on for this session, never saved. */
  get openAllLevels(): boolean {
    return this.preprod && preprodOpenAllOn();
  }

  /** Production never has the switch: there this does nothing. */
  setOpenAllLevels(on: boolean): void {
    if (!this.preprod) return;
    setPreprodOpenAll(on);
  }

  /** Exposed for the debug panel / tests. */
  levelUnlocked(i: number): boolean {
    return isLevelUnlocked(this._save, i);
  }
}
