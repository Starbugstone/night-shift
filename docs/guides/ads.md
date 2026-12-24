# Ads (Playgama)

Night Shift can show one kind of ad: a full-screen Playgama interstitial after a shift report. **It is off on every
host.** Nothing is asked, loaded or sent until a host is listed in `AD_HOSTS` (`src/ads/config.ts`).

## What the player gets

| | |
| --- | --- |
| When | On a delivered shift's report, once Vrell's comment has had its reading time. "An ad may follow" shows first, for its own reading time. |
| Never | Before a game, in flight, in a room, in the training or Field Check, after a failed shift, on a report that leads to a film, on returning to the tab. |
| How often | At most every second eligible report, and at least 8 minutes apart, reloads included. |
| Retry and Next | Always live. Pressing one ends the ad at once, even while it loads. |
| An ad that never closes | A strip below it belongs to the game. After 30 s it offers a way back. |
| Touching the screen | The ad waits for one quiet second, and is dropped if it is 3 s late. |
| Refusing | The same game with no ads. |

The council (Astra, Opus, Neon, 2026-12-23) chose the moment. Showing the ad when the report's animation ends would put
it under a tap that skips the animation.

## Two answers

1. **The game's question** asks whether the player wants ads at all. It comes once, before a memo, after the first real
   shift is delivered. A no is the end of it: no consent or ad service is ever contacted. The answer lasts six months and
   has its own storage key, so erasing progress keeps it.
2. **The consent platform** (CMP) is contacted only after a yes. It asks for consent in its own window, or confirms an
   answer it already holds. Its signal alone lets Playgama's SDK load. The game never makes a signal of its own.

A yes that the browser can't store is a no for that visit, because a no in another tab couldn't take it back.

A no in the platform's window counts as a no here too. A missing, malformed, expired or unclear signal means no ad. The
game waits 4 s at most for a platform that shows nothing. If the platform wants to ask again later, it does so before the
next memo.

**Options › Ads** changes the answer, and the first Tab stop on the page opens the same question for keyboard users.
Refusing ends an ad at once, in every tab, and clears the ad host. If that fails, it is tried again on the next menu. A
later yes is asked in full. The save, the game's other keys and starbugstone.com's cookies are never touched.

## The ad host

Any script in a page has that page's rights, so an ad in the game's page could read or delete the save. The SDK also
documents no way to cancel an ad. The consent platform, the SDK and the ad therefore run in a frame on a subdomain of
their own:

- The save is out of their reach.
- Removing the frame ends an ad, even a late one.
- A withdrawal can clear everything on that host, because nothing else lives there.

## Code

The part that our games share is the public package
[playgama-consent](https://github.com/Starbugstone/playgama-consent). `package.json` pins one release file and the lock
file its hash. Change it there, release a version, then update each game. Its README explains what counts as consent and
what the ad host's page holds. The versions of the game and its ad
host must match in their first two numbers, or they don't hear each other and there is no ad.

Version 0.2 also has a consent window of our own for the ad host. It can't drive Playgama's SDK, which documents only the
IAB signal, so Night Shift doesn't use it. It also makes the ad host's page say who may be offered ads (`eligible`), and
anything but `true` means no ads. That age rule is still to be decided.

| File | Job |
| --- | --- |
| `src/ads/config.ts` | The list of game hosts, each with its ad host |
| `src/ads/dialog.ts` | The game's own question |
| `src/ads/ad-break.ts` | The one chance on one report |
| `src/ads/ads.ts` | How often, withdrawal, and when the game waits |
| `src/ads/frame.ts` | Where the ad host's frame sits, and the way out |
| `src/ads/index.ts` | Puts these together with the package |
| `public/privacy.html` | The notice, in English and French |

The rules are guarded by `tests/ads-*.test.ts` (REGRESSIONS E31) and by the package's own tests.

## Try it without a real ad

Open preprod with `?ads=preview`. The whole flow runs with a test consent window and a test card drawn by the game, and
nobody else is contacted. Deliver two shifts after the training to see one. Add `&ad=none` or `&ad=slow` to see the ad
fail. Production ignores the parameter.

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

## Before real ads: set up the ad host

| | Preprod, first | Production, later |
| --- | --- | --- |
| Game host | `preprod.nightshift.starbugstone.com` | `nightshift.starbugstone.com` |
| Ad host | `breaks.preprod.nightshift.starbugstone.com` | `breaks.nightshift.starbugstone.com` |

Neither ad host exists yet. Each one needs:

1. An empty folder of its own, outside the game's folders, and a certificate. It holds no login, save or other content.
2. The page from the package's README, built with the chosen consent platform's snippet, our public client ID
   `p_ec3f24d8-b7b1-4f3d-940e-56b2b819d71d` and the game ID `night-shift`.
3. The header `Content-Security-Policy: frame-ancestors https://<its game host>`, so that no other page can frame it.
4. Its own registration in Playgama: Ad SDK, same client ID, banner refresh off, automatic interstitials never requested.
5. Its own `/ads.txt`, redirected like the game's (below), and its line in the root file.

An ad there could still set cookies for the whole of starbugstone.com. Only a separate domain name avoids that.

## Before real ads: a consent platform

Real ads wait for this, on preprod too. **Playgama is not on the IAB vendor list** (version 190, 2026-12-17), so a
standard consent string can't name it. The platform must also be able to add Playgama as a vendor of our own, and to keep its
answer on the ad host only, not in a cookie of starbugstone.com.

| Platform | Fits? |
| --- | --- |
| Complianz, as on starbugstone.com | No. It is a WordPress plugin, the game is not WordPress, and its consent stays on the blog's host. The blog runs the free edition with TCF off. TCF is a paid feature, licensed per WordPress site ([pricing](https://complianz.io/pricing/)). |
| Google Privacy & messaging | Unlikely. It could use the existing AdSense account, but it needs the site in AdSense and Google's ad tag on the game ([help](https://support.google.com/adsense/answer/10960768)). Its documents don't cover other ad SDKs or a partner outside its lists. |
| InMobi CMP, free | No. It needs a new account, and supports only vendors on the IAB list ([plans](https://support.inmobi.com/choice/inmobi-cmp-premium/inmobi-cmp-premium)). |
| InMobi CMP, premium | The closest documented fit: any site, and vendors of our own. $20 per domain and month, or free with their ad integration. New account. |

Another registered platform works too if it runs on any site, sets `__tcfapi` and accepts our own vendors. The choice, a
new account and any subscription need Matthew's approval. If Playgama joins the IAB list, a free plan becomes enough.

## Turn on a host

Do every step for preprod first. Production also needs Matthew's word.

1. **Choose the consent platform** (above). Set it to ask every visitor, wherever they are, and to list Playgama and its
   partners.
2. **Connect it on the ad host's page.** The standard interface has no field for a vendor of our own, so the package asks
   for the platform's own call (InMobi: `getNonIABVendorConsents`). Without that answer it gives no ad.
3. **Set up the ad host** (above) and check it in the Playgama dashboard: the exact host registered, Ad SDK, ads.txt OK.
   All four game hosts are registered (Dot, 2026-12-24); the ad hosts are not. Playgama doesn't document whether it wants
   the frame's host or the game's.
4. **Rewrite `public/privacy.html`**: who receives which data, why, for how long, the publisher's legal identity, and a
   link to the platform's partner list. A test fails while a listed host still has the "ads are off" page. The last full
   draft is `git show a2538a2:public/privacy.html`. Raise `NOTICE_VERSION` (`src/ads/index.ts`) if what players agree to has
   changed.
5. **Add the game host** to `AD_HOSTS`, with its ad host's address. Change the assertion in `tests/ads-consent.test.ts`.
6. **Check on that game host, by hand.** Refuse, and see no request to the ad host. Accept, refuse in the platform's
   window, and see none to `playgama.com`. Accept both, deliver two shifts, and see at most one ad. Close it and press
   Next. Then refuse again.
7. **Check what was stored.** After the last refusal, the ad host's storage and cookies are empty (browser tools,
   Application tab), the game host holds only `night-shift-` keys, and nothing has set a cookie on starbugstone.com.
   Production waits for this.

To turn a host off, remove it from the list and deploy.

## ads.txt

`public/.htaccess` redirects `/ads.txt` to the list Playgama hosts for our account, so the list stays current. To sell
through anyone else as well, replace the redirect with a `public/ads.txt` file that holds Playgama's current lines and
the new seller's.

Buyers look for a subdomain's file only if the root domain names it. `https://starbugstone.com/ads.txt` belongs to the
blog and is not in this repository. It needs one extra line for each ad host in use, next to its AdSense entry, which
stays as it is:

```text
SUBDOMAIN=breaks.preprod.nightshift.starbugstone.com
SUBDOMAIN=breaks.nightshift.starbugstone.com
```
