// Stands in for the certified consent platform when preprod is opened with ?ads=preview (src/ads/config.ts). It speaks
// the same CMP API v2 as a real one, asks in a test window, keeps the answer in this browser and contacts nobody.
(() => {
  const KEY = 'preview-cmp';
  const queue = window.__tcfapi?.() ?? [];
  const listeners = [];
  let answer = localStorage.getItem(KEY);
  let eventStatus = answer ? 'tcloaded' : 'cmpuishown';

  const data = (listenerId) => {
    const yes = answer === 'yes';
    return {
      tcString: 'preview', gdprApplies: true, isServiceSpecific: true, cmpStatus: 'loaded', eventStatus, listenerId,
      purpose: { consents: { 1: yes, 2: yes, 7: yes }, legitimateInterests: {} }, vendor: { consents: {}, legitimateInterests: {} },
    };
  };
  window.__tcfapi = (command, version, callback) => {
    if (command === 'ping') callback({ cmpLoaded: true, cmpStatus: 'loaded', gdprApplies: true, apiVersion: '2.2' }, true);
    else if (command === 'addEventListener') callback(data(listeners.push(callback) - 1), true);
    else callback(null, false);
  };

  if (!answer) {
    const card = document.createElement('div');
    card.id = 'preview-consent';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-label', 'Test consent window');
    card.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:grid;place-content:center;gap:16px;padding:24px;'
      + 'justify-items:center;background:#f4f1ff;color:#120d2b;font:700 20px system-ui,sans-serif;text-align:center';
    card.textContent = 'Test consent window. The real one will come from a certified consent platform.';
    for (const [label, value] of [['Refuse', 'no'], ['Accept', 'yes']]) {
      const b = document.createElement('button');
      b.textContent = label;
      b.style.cssText = 'min-width:200px;min-height:52px;font:inherit';
      b.addEventListener('click', () => {
        answer = value;
        localStorage.setItem(KEY, value);
        card.remove();
        eventStatus = 'useractioncomplete';
        listeners.forEach((fn, id) => fn(data(id), true));
      });
      card.append(b);
    }
    document.body.append(card);
    card.querySelector('button').focus();
  }
  queue.forEach((call) => window.__tcfapi(...call));
})();
