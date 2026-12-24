// Stands in for Playgama's SDK when preprod is opened with ?ads=preview (src/ads/config.ts). It has the same shape as
// v0.3, draws a test card and contacts nobody. Add &ad=empty, &ad=error, &ad=slow (ready too late) or &ad=stuck (closes
// without saying so) to see those cases.
(() => {
  const outcome = new URLSearchParams(location.search).get('ad') ?? 'fill';
  const wait = outcome === 'slow' ? 20000 : 400;

  class TestAd extends EventTarget {
    state = 'loading';

    to(state) {
      this.state = state;
      this.dispatchEvent(new Event(state));
    }

    show() {
      if (this.state !== 'ready') throw new Error('The ad is not ready');
      this.state = 'showing';
      const card = document.createElement('div');
      card.id = 'preview-card';
      card.setAttribute('role', 'dialog');
      card.setAttribute('aria-modal', 'true');
      card.setAttribute('aria-label', 'Test ad');
      card.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:grid;place-content:center;gap:16px;'
        + 'justify-items:center;background:#f4f1ff;color:#120d2b;font:700 22px system-ui,sans-serif;text-align:center';
      card.textContent = 'Test ad. Nothing was requested.';
      const close = document.createElement('button');
      close.textContent = 'Close ✕';
      close.style.cssText = 'position:absolute;top:16px;right:16px;min-width:96px;min-height:48px;font:inherit;font-size:18px';
      close.addEventListener('click', () => {
        card.remove();
        if (outcome !== 'stuck') this.to('closed');
      });
      card.append(close);
      document.body.append(card);
      close.focus();
      this.dispatchEvent(new Event('rendered'));
    }
  }

  window.pgAds = {
    async init() {
      localStorage.setItem('preview-sdk', '1'); // so a withdrawal has something to remove
    },
    async requestOutOfPageAd() {
      if (outcome === 'error') throw new Error('Test ad request refused');
      const ad = new TestAd();
      setTimeout(() => ad.to(outcome === 'empty' ? 'empty' : 'ready'), wait);
      return ad;
    },
  };
  const waiting = window.pgAdsCallbacks ?? [];
  window.pgAdsCallbacks = { push: (fn) => fn() };
  waiting.forEach((fn) => fn());
})();
