import type { KeyValueStore } from '../levels/save';
import { Ads } from './ads';
import { PLAYGAMA_SDK, PREVIEW_SDK, adMode } from './config';
import { ConsentStore, choiceKey } from './consent';
import { askAboutAds } from './dialog';
import { forgetTrackers } from './forget';
import { PlaygamaSource } from './playgama';

export { addKeyboardEntry } from './dialog';
export type { AdBreak } from './ad-break';
export type { Ads } from './ads';

/** Not `browserStorage()`: that gives up on a full store, where an earlier yes can still be read and must be removed. */
function answers(): KeyValueStore | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** The game's ads for this page. `testBuild`: a dev or e2e build. `saved`: a reload would lose no progress. */
export function createAds(testBuild: boolean, onHold: (held: boolean) => void, saved: () => boolean): Ads {
  const mode = adMode(window.location, testBuild);
  const storage = mode === 'off' ? null : answers();
  return new Ads({
    mode,
    consent: new ConsentStore(storage, choiceKey(mode)),
    storage,
    source: new PlaygamaSource(mode === 'live' ? PLAYGAMA_SDK : import.meta.env.BASE_URL + PREVIEW_SDK),
    ask: askAboutAds,
    onHold,
    hidden: () => document.hidden,
    forget: () => {
      if (mode === 'live') forgetTrackers(window);
    },
    reload: () => {
      if (saved()) window.location.reload();
    },
  });
}
