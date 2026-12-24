// The player's answer to the game's own question: whether they want ads at all. A yes is not yet consent to any ad
// service; that comes from the consent platform (tcf.ts). It has its own key: the save never holds it, and resetting progress never changes it.
import type { KeyValueStore } from '../levels/save';
import type { AdMode } from './config';

export type AdChoice = 'granted' | 'denied';

/** Raise when the notice changes what players agree to (new partners, new purposes): everyone is asked again. */
export const NOTICE_VERSION = 1;

/** The CNIL recommends asking again after six months, for a yes and for a no. */
export const CHOICE_LASTS_MS = 182 * 24 * 60 * 60 * 1000;

/** A preview answer never counts as consent to real ads. */
export const choiceKey = (mode: AdMode): string => `night-shift-ad-choice${mode === 'preview' ? '-preview' : ''}`;

interface Answer {
  readonly choice: AdChoice;
  readonly at: number;
}

export class ConsentStore {
  /** The answer when it could not be stored (private mode): it lasts until the page closes. */
  private unstored: Answer | null = null;

  constructor(
    private readonly storage: KeyValueStore | null,
    private readonly key: string,
    private readonly now: () => number = Date.now,
  ) {}

  /** Null until the player answers, and again once the answer is too old or the notice has changed. Read afresh each
   *  time, so a refusal in another tab counts here too. */
  get choice(): AdChoice | null {
    const answer = this.unstored ?? this.stored();
    if (!answer) return null;
    const age = this.now() - answer.at;
    return age >= 0 && age < CHOICE_LASTS_MS ? answer.choice : null;
  }

  choose(choice: AdChoice): void {
    const answer: Answer = { choice, at: this.now() };
    this.unstored = answer;
    if (!this.storage) return;
    try {
      this.storage.setItem(this.key, JSON.stringify({ ...answer, notice: NOTICE_VERSION }));
      this.unstored = null;
    } catch {
      // full: kept for this visit, and an older yes must not come back after a refusal
      try {
        this.storage.removeItem(this.key);
      } catch {
        /* blocked: nothing can be read back either */
      }
    }
  }

  private stored(): Answer | null {
    try {
      const v: unknown = JSON.parse(this.storage?.getItem(this.key) ?? 'null');
      if (typeof v !== 'object' || v === null) return null;
      const { choice, at, notice } = v as Record<string, unknown>;
      if (notice !== NOTICE_VERSION || typeof at !== 'number') return null;
      return choice === 'granted' || choice === 'denied' ? { choice, at } : null;
    } catch {
      return null;
    }
  }
}
