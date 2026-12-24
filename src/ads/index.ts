import { BreakFrame, StoredPreference, type Breaks, type KeyValueStore } from 'playgama-consent';
import { PretendBreaks } from 'playgama-consent/pretend';
import { Ads } from './ads';
import { adSetup, type AdMode, type AdSetup } from './config';
import { askAboutAds } from './dialog';
import { FramePlace } from './frame';

export { addKeyboardEntry } from './dialog';
export type { AdBreak } from './ad-break';
export type { Ads } from './ads';

/** Raise when the notice changes what players agree to (new partners, new purposes): everyone is asked again. */
export const NOTICE_VERSION = 1;

/** The CNIL recommends asking again after six months, for a yes and for a no. */
const CHOICE_LASTS_MS = 182 * 24 * 60 * 60 * 1000;

/** How long the game waits for an ad host that shows nothing. An ad break ends itself sooner than this. */
const PATIENCE_MS = 4000;

/** It has its own key: the save never holds it, and resetting progress never changes it. A preview answer never counts as
 *  an answer to real ads. */
export const choiceKey = (mode: AdMode): string => `night-shift-ad-choice${mode === 'preview' ? '-preview' : ''}`;

export const createPreference = (storage: KeyValueStore | null, mode: AdMode, now?: () => number): StoredPreference => new StoredPreference({
  storage, key: choiceKey(mode), notice: NOTICE_VERSION, lastsMs: { granted: CHOICE_LASTS_MS, denied: CHOICE_LASTS_MS }, ...(now && { now }),
});

/** Not `browserStorage()`: that gives up on a full store, where an earlier yes can still be read and must be removed. */
function answers(): KeyValueStore | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** The game's ads for this page. `testBuild`: a dev or e2e build. */
export function createAds(testBuild: boolean, onHold: (held: boolean) => void): Ads {
  const setup = adSetup(window.location, testBuild);
  const storage = setup.mode === 'off' ? null : answers();
  const preference = createPreference(storage, setup.mode);
  const place = new FramePlace(() => ads.resume());
  const ads = new Ads({
    mode: setup.mode,
    preference,
    breaks: breaksFor(setup, preference.yes, storage, place),
    storage,
    ask: askAboutAds,
    onAd: place.open,
    onHold: (held) => {
      if (!held) place.close();
      onHold(held);
    },
    hidden: () => document.hidden,
  });
  return ads;
}

function breaksFor(setup: AdSetup, yes: () => string | null, storage: KeyValueStore | null, place: FramePlace): Breaks {
  if (setup.mode === 'live') return new BreakFrame({ url: setup.frame, yes, mount: place.mount, patienceMs: PATIENCE_MS });
  const outcome = new URLSearchParams(window.location.search).get('ad');
  return new PretendBreaks({
    yes, storage, key: 'night-shift-ad-pretend', outcome: outcome === 'none' || outcome === 'slow' ? outcome : 'fill',
    words: {
      consent: 'Test consent window. The real one will come from a certified consent platform.', refuse: 'Refuse', accept: 'Accept',
      break: 'Test ad. Nothing was requested.', close: 'Close ✕',
    },
  });
}
