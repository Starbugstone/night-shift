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

The question is asked once, before a memo, after the first real shift is delivered. The answer lasts six months. It has
its own storage key, so erasing progress keeps it. **Options › Ads** changes it, and the first Tab stop on the page
opens the same question for keyboard users.

Refusing stops ads at once. It also clears the site's local and session storage and this host's cookies, except the
game's own keys. The SDK already in the page goes with a reload, on the next menu and only if all progress is on disk.
IndexedDB, cookies on another path and cookies that belong to the parent domain are not cleared: check in step 6 whether
the SDK uses them.

## Code

| File | Job |
| --- | --- |
| `src/ads/config.ts` | The host list, the public client ID and the addresses |
| `src/ads/consent.ts`, `dialog.ts` | The answer and the question |
| `src/ads/ad-break.ts` | The one chance on one report |
| `src/ads/ads.ts` | How often, withdrawal, and when the game waits |
| `src/ads/playgama.ts` | The only file that talks to the SDK |
| `src/ads/forget.ts` | Removes what the SDK stored |
| `public/privacy.html` | The notice, in English and French |

The rules are guarded by `tests/ads-*.test.ts` (REGRESSIONS E31).

## Try it without a real ad

Open preprod with `?ads=preview`. The whole flow runs with a test card served by the game, and Playgama is never
contacted. Deliver two shifts after the training to see one. Add `&ad=empty`, `&ad=error`, `&ad=slow` or `&ad=stuck` to
see the ad fail. Production ignores the parameter.

Never click a real ad, and never reload to see more of them: Playgama treats both as invalid traffic.

## Turn on a host

Do every step for preprod first. Production also needs Matthew's word.

1. **Written answers from Playgama** (partners@playgama.com, quote the client ID). These block a launch in the EU:
   - Is our own question enough on the Starter tier, or do they need a certified consent platform (IAB TCF)? If our own
     is enough, how do we pass the answer to the SDK? Terms 5.4 require passing it, and the SDK documents no call for it.
   - Which partners receive data, and for how long? The notice must link an up-to-date list.
   - Can an ad told to show be cancelled while it is still loading? The SDK documents no call for it.
   - Are automatic web interstitials off for our client ID? They can be enabled on Playgama's side without a deploy.
   - Is the game's PG-13 humour acceptable? Their policy asks for content safe for general audiences.
2. **Complete `public/privacy.html`** with those answers and the publisher's legal identity. Have it checked. If what
   players agree to has changed, raise `NOTICE_VERSION`.
3. **Register the host** at https://ads.playgama.com/inventory. `preprod.nightshift.starbugstone.com` is not registered.
   Keep banner refresh off.
4. **Check ads.txt.** `https://<host>/ads.txt` must answer with one 301 to Playgama's list (below).
5. **Add the host** to `AD_HOSTS`, with the assertion in `tests/ads-consent.test.ts`. List a host that serves only this
   game: a withdrawal clears every storage key there except the game's own.
6. **Check on that host:** refuse and see no request to `playgama.com`; accept, deliver two shifts and see at most one
   ad; close it and press Next; refuse again and see what is left in the browser's storage.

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
