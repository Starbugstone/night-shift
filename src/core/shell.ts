import type { HuntTarget } from '../flight/hunt';
import type { TrophyRoomTab } from '../ui/trophy-data';
import type { AidId, GameContext, HelperId } from '../contracts';
import type { SaveData, SaveStatus } from '../levels/save';
import type { Economy } from '../levels/economy';
import type { Lang } from '../i18n';
import type { SynthAudio } from '../audio/sfx';
import type { PointerInput } from './input';
import type { AssetLoader } from './assets';

export interface MutableContext extends GameContext {
  upgrades: Set<AidId>;
}

/** What UI / flight scenes may use from the game shell. */
export interface Shell {
  readonly ctx: MutableContext;
  readonly save: SaveData;
  readonly audio: SynthAudio;
  readonly input: PointerInput;
  readonly assets: AssetLoader;
  /** Running on the preprod deploy (/night-shift/preprod/): testing tools show. */
  readonly preprod: boolean;
  /** Preprod's "open all levels" switch: off on every load, session only, never saved; always false in production. */
  readonly openAllLevels: boolean;
  /** Turn preprod's "open all levels" switch on or off (does nothing in production). */
  setOpenAllLevels(on: boolean): void;
  /** Replace the save (and persist). */
  setSave(s: SaveData): void;
  toggleMute(): void;
  toggleVibration(): void;
  /** Switch the display language (saved; clears a `?lang=` override). */
  setLanguage(lang: Lang): void;
  /** v4 reset: erase all progress (a fresh save), keeping sound and language. True when the fresh save persisted. */
  resetProgress(): boolean;
  /** v0.2 damaged save: what the loader found at boot ('ok' once progress is saved, the file reset or the notice dismissed). */
  readonly saveStatus: SaveStatus;
  /** v0.2 damaged save: the player read the notice; hidden for this session, nothing written. */
  dismissSaveNotice(): void;

  // v0.2 helpers & bay (docs/GDD-15-helpers-and-saucer-bay.md)
  /** Which economy runs (`ECONOMY`, src/levels/economy.ts): helpers in Options, or the old Beam Shop. */
  readonly economy: Economy;
  /** Switch a helper on or off (a setting, stored like sound and language). */
  setHelper(id: HelperId, on: boolean): void;
  /** Store a setting-like change (a cosmetic equipped, the refund note read) without touching the damaged-file status. */
  setSetting(s: SaveData): void;
  /** Options (sound, language, helpers); `back` returns where it was opened from (Work Orders by default). */
  toOptions(back?: () => void): void;
  /** Ads exist on this host (src/ads/config.ts), so Options shows their entry. */
  readonly adsOffered: boolean;
  /** The ad question with the answer in force, to change it. */
  openAdChoice(): void;
  /** The Saucer Bay; `from` picks where its back button goes. */
  toBay(from?: 'workorders' | 'shop'): void;

  toTitle(): void;
  toWorkOrders(): void;
  /** The Beam Shop (shop economy only). */
  toUpgrades(): void;
  /** `view`: preprod's preview of every exhibit, and the room to open on. */
  toTrophies(from?: 'title' | 'workorders', view?: { preview: boolean; room: TrophyRoomTab }): void;
  toMemo(levelIndex: number, hunt?: HuntTarget): void;
  toFlight(levelIndex: number, spotted?: number, hunt?: HuntTarget): void;
}
