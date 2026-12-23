// The ad question. A native <dialog>, not a canvas scene: the browser gives it the keyboard, focus and screen-reader
// support the canvas has none of. Both answers look the same and take one press (CNIL). Its class names never say "ad":
// blockers hide what does, and the game would wait behind a question nobody can see.
import { getLang, tr } from '../i18n';
import type { AdChoice } from './consent';

const CSS = `
.choice-card { box-sizing: border-box; width: min(92vw, 440px); max-height: 92vh; overflow: auto; touch-action: pan-y;
  padding: 20px; border: 3px solid #0b0820; border-radius: 18px; background: #f4eede; color: #2a2145;
  font: 16px/1.45 system-ui, -apple-system, "Segoe UI", sans-serif; }
.choice-card::backdrop { background: rgba(11, 8, 32, 0.82); }
.choice-card h2 { margin: 0 0 8px; font-size: 21px; line-height: 1.2; }
.choice-card h2:focus { outline: none; }
.choice-card p { margin: 0 0 10px; }
.choice-card a { color: #4b2fa0; font-weight: 700; }
.choice-card div { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 14px; }
.choice-card button { min-height: 52px; padding: 8px; border: 3px solid #0b0820; border-radius: 14px; background: #4b2fa0;
  color: #fff; font: 800 17px system-ui, -apple-system, "Segoe UI", sans-serif; cursor: pointer; }
.choice-card :is(a, button):focus-visible, .choice-key:focus { outline: 4px solid #d97a00; outline-offset: 2px; }
.choice-key { position: fixed; top: 8px; left: 8px; z-index: 1; padding: 12px 16px; border: 0; border-radius: 12px;
  background: #4b2fa0; color: #fff; font: 800 16px system-ui, sans-serif; }
.choice-key:not(:focus) { width: 1px; height: 1px; padding: 0; overflow: hidden; clip-path: inset(50%); }
`;

let styled = false;
function style(): void {
  if (styled) return;
  styled = true;
  const sheet = document.createElement('style');
  sheet.textContent = CSS;
  document.head.append(sheet);
}

function element<K extends keyof HTMLElementTagNameMap>(tag: K, text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  e.textContent = text;
  return e;
}

/** Null when closed without an answer (Escape, the browser's back gesture). Rejects, never throws, when it cannot open. */
export async function askAboutAds(current: AdChoice | null): Promise<AdChoice | null> {
  style();
  const words = tr().ads;
  const dialog = element('dialog');
  dialog.className = 'choice-card';
  dialog.lang = getLang();
  const title = element('h2', words.title);
  title.id = 'choice-title';
  title.tabIndex = -1;
  title.autofocus = true;
  dialog.setAttribute('aria-labelledby', title.id);
  const more = element('a', words.more);
  more.href = `${import.meta.env.BASE_URL}privacy.html#${getLang()}`;
  more.target = '_blank';
  more.rel = 'noopener';
  const link = element('p');
  link.append(more);
  dialog.append(title, ...words.body.map((line) => element('p', line)));
  if (current) dialog.append(element('p', current === 'granted' ? words.nowGranted : words.nowDenied));
  const answers = element('div');
  dialog.append(link, answers);

  return new Promise((resolve) => {
    let answer: AdChoice | null = null;
    for (const [choice, label] of [['denied', words.refuse], ['granted', words.accept]] as const) {
      const b = element('button', label);
      b.type = 'button';
      b.addEventListener('click', () => {
        answer = choice;
        dialog.close();
      });
      answers.append(b);
    }
    dialog.addEventListener('close', () => {
      dialog.remove();
      // closing gives the focus back to the keyboard entry, which would stay over the game and take its keys
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      resolve(answer);
    });
    document.body.append(dialog);
    dialog.showModal();
  });
}

/** A button only the keyboard finds: the first Tab stop on the page, invisible until it has focus. */
export function addKeyboardEntry(open: () => void): void {
  style();
  const b = element('button');
  b.type = 'button';
  b.className = 'choice-key';
  const label = (): void => {
    b.textContent = tr().ads.title;
    b.lang = getLang();
  };
  label();
  b.addEventListener('focus', label);
  b.addEventListener('click', open);
  // the canvas takes no focus, so a press on it must put the button away itself
  document.addEventListener('pointerdown', (e) => {
    if (e.target !== b) b.blur();
  }, true);
  document.body.prepend(b);
}
