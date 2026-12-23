import { browserStorage } from '../core/storage';
import { Ads } from './ads';
import { PLAYGAMA_SDK, PREVIEW_SDK, adMode } from './config';
import { ConsentStore, choiceKey } from './consent';
import { addKeyboardEntry, askAboutAds } from './dialog';
import { forgetTrackers } from './forget';
import { PlaygamaSource } from './playgama';

export type { AdBreak } from './ad-break';
export type { Ads } from './ads';

/** The game's ads for this page. `testBuild`: a dev or e2e build. */
export function createAds(testBuild: boolean, onHold: (held: boolean) => void): Ads {
  const mode = adMode(window.location, testBuild);
  const ads = new Ads({
    mode,
    consent: new ConsentStore(browserStorage(), choiceKey(mode)),
    source: new PlaygamaSource(mode === 'live' ? PLAYGAMA_SDK : import.meta.env.BASE_URL + PREVIEW_SDK),
    ask: askAboutAds,
    onHold,
    hidden: () => document.hidden,
    forget: () => {
      if (mode === 'live') forgetTrackers(window);
      window.location.reload();
    },
  });
  if (ads.offered) addKeyboardEntry(() => void ads.review());
  return ads;
}
