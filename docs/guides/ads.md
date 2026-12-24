# Ads (Playgama)

Night Shift can show one kind of ad: a full-screen Playgama interstitial after a shift report. **It is off on every
host.** Nothing is asked, loaded or sent until a host is listed in `AD_HOSTS` (`src/ads/config.ts`).

## What the player gets

| | |
| --- | --- |
| When | On a delivered shift's report, once Vrell's comment has had its reading time. "An ad may follow" shows first, for its own reading time. |
| Never | Before a game, in flight, in a room, in the training or Field Check, after a failed shift, on a report that leads to a film, on returning to the tab. |
| How often | At most every second eligible report, and at least 8 minutes apart, reloads included. |
| Retry and Next | Always live. Pressing one drops the ad, even if it is loaded. An SDK load still under way stops before it asks for an ad. |
| A late ad | Once told to show, an ad can't be called back. If it draws after the player has moved on, the shift under it is paused. |
| Touching the screen | The ad waits for one quiet second, and is dropped if it is 3 s late. |
| Refusing | The same game with no ads. |

The council (Astra, Opus, Neon, 2026-12-23) chose the moment. Showing the ad when the report's animation ends would put
it under a tap that skips the animation.

## Two answers

1. **The game's question** asks whether the player wants ads at all. It comes once, before a memo, after the first real
   shift is delivered. A no is the end of it: no consent or ad service is ever contacted. The answer lasts six months and
   has its own storage key, so erasing progress keeps it.
2. **The consent platform** (CMP) loads only after a yes. It asks for consent in its own window, or confirms an answer it
   already holds. Its signal alone lets the SDK load. The game reads it through the standard IAB interface, `__tcfapi`,
   which Playgama's SDK also reads by itself. The game never makes a signal of its own.

The signal counts only with a consent string, GDPR marked as applying, and consent to purposes 1 (store and read data on
the device), 2 (choose ads with limited data) and 7 (measure ads). No signal, a blocked platform or a broken one means
no ads. The game waits 2.5 s at most for a platform that shows nothing. If its window comes later, the shift under it is
paused.

**Options › Ads** changes the answer, and the first Tab stop on the page opens the same question for keyboard users. A
no in the platform's window counts as a no here too. A yes after a no reloads the page on the menu, so that the platform
asks again in full.

Refusing stops ads at once. It also removes the names listed for the host in `AdHost.stored` from local storage, session
storage and the host's own cookies. It removes nothing else: other keys, the save and starbugstone.com's cookies stay.
The SDK already in the page goes with a reload, on the next menu and only if all progress is on disk.

## Code

| File | Job |
| --- | --- |
| `src/ads/config.ts` | The host list with each host's consent platform, the public client ID and the addresses |
| `src/ads/consent.ts`, `dialog.ts` | The game's own question and its answer |
| `src/ads/tcf.ts` | The consent platform's answer |
| `src/ads/ad-break.ts` | The one chance on one report |
| `src/ads/ads.ts` | How often, withdrawal, and when the game waits |
| `src/ads/playgama.ts` | The only file that talks to the SDK |
| `src/ads/forget.ts` | Removes what the platform and the SDK stored |
| `public/privacy.html` | The notice, in English and French |

The rules are guarded by `tests/ads-*.test.ts` (REGRESSIONS E31).

## Try it without a real ad

Open preprod with `?ads=preview`. The whole flow runs with a test consent window and a test card served by the
game, and nobody else is contacted. Deliver two shifts after the training to see one. Add `&ad=empty`, `&ad=error`, `&ad=slow` or `&ad=stuck` to
see the ad fail. Production ignores the parameter.

Never click a real ad, and never reload to see more of them: Playgama treats both as invalid traffic.

## What Playgama documents

Checked on 2026-12-24. Its terms (9.8) forbid taking the SDK apart, so anything not listed here is unknown.

| Point | Source |
| --- | --- |
| The Starter tier needs only the terms accepted in the account: no AdSense, no Google MCM, no separate agreement. The Quick Start page still lists the older conditions. | [FAQ](https://wiki.playgama.com/playgama-ad/integration/playgama-ad-mcp#consent-and-ad-categories), [announcement](https://playgama.com/blog/main/playgama-opens-its-ad-network-to-any-game-site-and-lets-owners-manage-it-from-their-ai-assistant/) |
| Starter ads are not personalised. That does not make them free of tracking: ad requests still carry the data listed in the data agreement. | FAQ, [data agreement](https://playgama.com/publisher-dpa) |
| Ad scripts wait for consent. The publisher asks, sends the signal before the first request, and lets players change their mind. | [Consent guide](https://playgama.com/blog/business-faqs/do-i-need-a-gdpr-consent-banner/), [terms 5.4](https://playgama.com/publisher-terms) |
| The SDK reads IAB TCF 2.x signals by itself. | [Policy page](https://wiki.playgama.com/playgama-ad/trust-and-safety/policy-and-compliance) |
| Publishers may bring their own certified consent platform. Playgama's comes only with MCM. | FAQ |
| Automatic web interstitials need Playgama to enable them for the site. Never ask for that. | [SDK](https://wiki.playgama.com/playgama-ad/integration/standalone-sdk#automatic-web-interstitials) |
| Not documented: a consent argument, a way to cancel an ad told to show, the names the SDK stores, its partner list. | SDK |

## Before real ads: an ad host

Today's code loads the SDK in the game page. That is fine for the preview and not for real ads: any script in the page has
the page's rights, so an ad could read or delete the save. The SDK also documents no way to cancel an ad. Real ads
therefore belong in a frame on their own subdomain, as [Prospect Hollow's guide](https://github.com/Starbugstone/Prospect-Hollow/blob/feature/ads-privacy-notice/docs/ad-breaks.md)
sets out:

- The save is out of the ad's reach.
- Removing the frame ends the ad, even one that is late.
- A withdrawal can clear everything on that host, because nothing else lives there.

Proposed hosts: `breaks.preprod.nightshift.starbugstone.com`, then `breaks.nightshift.starbugstone.com`. Neither exists.
Each needs an empty folder of its own outside the game's, a certificate, its own registration in Playgama (Ad SDK, same
client ID), its own `/ads.txt`, a `SUBDOMAIN=` line in the root file, and a page that only the matching game may frame.
It holds no login, save or other content. It stays part of starbugstone.com, so an ad could still set cookies for the
whole domain. Only a separate domain name avoids that.

## Before real ads: a consent platform

Real ads wait for this, on preprod too. **Playgama is not on the IAB vendor list** (version 190, 2026-12-17), so a
standard consent string can't name it. The platform must also be able to add Playgama as a vendor of our own.

| Platform | Fits? |
| --- | --- |
| Complianz, as on starbugstone.com | No. It is a WordPress plugin, the game is not WordPress, and its consent stays on the blog's host. The blog runs the free edition with TCF off. TCF is a paid feature, licensed per WordPress site ([pricing](https://complianz.io/pricing/)). |
| Google Privacy & messaging | Unlikely. It could use the existing AdSense account, but it needs the site in AdSense and Google's ad tag on the game ([help](https://support.google.com/adsense/answer/10960768)). Its documents don't cover other ad SDKs or a partner outside its lists. |
| InMobi CMP, free | No. It needs a new account, and supports only vendors on the IAB list ([plans](https://support.inmobi.com/choice/inmobi-cmp-premium/inmobi-cmp-premium)). |
| InMobi CMP, premium | The closest documented fit: any site, and vendors of our own. $20 per domain and month, or free with their ad integration. New account. |

Another registered platform works too if it runs on any site, sets `__tcfapi` and accepts our own vendors. The choice, a
new account and any subscription need Matthew's approval. If Playgama joins the IAB list, a free plan becomes enough.

Both games use the same reader, `src/ads/tcf.ts`, and the same rules. Keep the two copies identical.

## Turn on a host

Do every step for preprod first. Production also needs Matthew's word.

1. **Create the ad host** (above) and move `src/ads/playgama.ts` into its page.
2. **Choose the consent platform** (above). Set it to ask every visitor, wherever they are, and to list Playgama and its
   partners.
3. **Check that the platform reports the player's answer for Playgama itself** in `src/ads/tcf.ts`. The standard
   interface has no field for a vendor of our own, so this needs the platform's own call (InMobi:
   `getNonIABVendorConsents`). Add it, with its test, before listing the host.
4. **Rewrite `public/privacy.html`**: who receives which data, why, for how long, the publisher's legal identity, and a
   link to the platform's partner list. A test fails while a listed host still has the "ads are off" page. The last full
   draft is `git show a2538a2:public/privacy.html`. Raise `NOTICE_VERSION` if what players agree to has changed.
5. **Check the ad host in the Playgama dashboard**: the exact host registered, Ad SDK, ads.txt OK, banner refresh off. Both
   Night Shift game hosts are registered (Dot, 2026-12-24); the ad hosts are not.
6. **Add the host** to `AD_HOSTS`, with the platform's script and the names it documents for its own storage. Change the
   assertion in `tests/ads-consent.test.ts`.
7. **Check on that host, by hand.** Refuse, and see no request to the platform or to `playgama.com`. Accept, refuse in the
   platform's window, and see none to `playgama.com`. Accept both, deliver two shifts, and see at most one ad. Close it
   and press Next. Refuse again.
8. **List what was stored.** Note every cookie and storage name the SDK and its partners left in step 7 (browser tools,
   Application tab) and add them to `stored`. Production waits for this list.

To turn a host off, remove it from the list and deploy.

## ads.txt

`public/.htaccess` redirects `/ads.txt` to the list Playgama hosts for our account, so the list stays current. To sell
through anyone else as well, replace the redirect with a `public/ads.txt` file that holds Playgama's current lines and
the new seller's.

Buyers look for a subdomain's file only if the root domain names it. `https://starbugstone.com/ads.txt` belongs to the
blog and is not in this repository. It needs one extra line, next to its AdSense entry, which stays as it is:

```text
SUBDOMAIN=nightshift.starbugstone.com
```
