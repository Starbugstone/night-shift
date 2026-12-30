# Night Shift deployment

GitHub Pages serves the game until the [cutover](#switch-github-pages-to-redirects).
Pushing this setup creates no domains, enables no polling and changes no redirect destinations.

| Target | Branch | HTTPS host | Directory name |
| --- | --- | --- | --- |
| preprod | `develop` | `preprod.nightshift.starbugstone.com` | `night-shift-preprod` |
| production | `main` | `nightshift.starbugstone.com` | `night-shift-production` |

Each target has its own checkout under `~/repositories`, installation under `~/apps`,
token file, cron entry and release history. Keep the clones separate because each fetch
updates `FETCH_HEAD`. Both serve the same relative-path Vite build at the domain root.
Only the preprod host and the legacy Pages preprod path expose the testing options.

[CI](../.github/workflows/ci.yml) runs the existing pinned game tests, 20-seed sweep,
case counts and build plus the deployment and Apache tests. While both hosting paths
are in service, [Pages](../.github/workflows/pages.yml) also runs the game checks for
its combined site. A Pages failure cannot block the independent o2switch gate.

The host polls GitHub for a successful **push** run of `ci.yml` for its branch and exact
commit. It builds privately with Node 24, `npm ci` and `npm run build`, checks the branch
and CI again, then switches `current` to a release containing the contents of `dist/`.
If the public HTTPS page and `/release.txt` fail readiness, the previous release returns.
The controller retains three releases. No server credentials go into GitHub Actions.

## Install on o2switch

Start with preprod. Repeat in a new cPanel terminal with `target=production` and
`branch=main` after preprod works. Use the same variable assignments when reconnecting.

```bash
target=preprod
branch=develop
project_php=/opt/alt/php83/usr/bin/php
project_root="$HOME/apps/night-shift-$target"
project_checkout="$HOME/repositories/night-shift-$target"
mkdir -p "$HOME/repositories"
git clone --branch "$branch" --single-branch https://github.com/Starbugstone/night-shift.git "$project_checkout"
bash "$project_checkout/scripts/o2switch/install.sh" "$target" "$project_php"
```

1. Install **before** creating the cPanel domain so the installer can create the
   `current` symlink. Check `control/config.json` against the table and verify
   `/opt/alt/alt-nodejs24/root/usr/bin` contains Node and npm. The static game needs
   neither a database nor a PHP web application.
2. Create the matching domain with a separate document root at
   `$project_root/current/public` (expand the variable to the actual path). Issue its
   certificate with HTTP-01. Verify HTTPS shows **Awaiting first deployment**.
   [Apache rules](../public/.htaccess) handle HTTPS after deployment and allow renewal.
   They also redirect `/ads.txt` to the ad seller list ([ads guide](guides/ads.md#adstxt)).
3. Create a fine-grained GitHub token restricted to `Starbugstone/night-shift` with
   read-only Actions access. Record its expiry. Store it privately on the host.

```bash
set +x
(umask 077
 read -rsp 'GitHub Actions read token: ' token && printf '%s\n' "$token" > "$project_root/shared/github-token")
chmod 600 "$project_root/shared/github-token"
```

4. Verify the branch's **Night Shift CI** push run has passed. Check access, deploy
   once and inspect the release before enabling automation.

```bash
control() { "$project_php" "$project_root/control/deploy.php" "$project_root/control/config.json" "$@"; }
control check
bash "$project_root/control/run.sh" "$project_php" deploy
control status
tail -n 40 "$project_root/logs/cron.log"
```

Expect `passed` from the check and a successful release ID beginning with the
branch SHA. Compare it with the host's `/release.txt`. Load the game, start a shift
and reload to check progress. Confirm the preprod-only switch appears in Options
on preprod and is absent on production. Then add the printed command to cPanel
Cron Jobs for every minute, once per target.

```bash
control enable
printf '/bin/bash %s/control/run.sh %s poll\n' "$project_root" "$project_php"
```

## Switch GitHub Pages to redirects

**Leave this off during setup.** Browser saves belong to their original origin.
The redirect neither copies nor deletes them. Decide how to handle existing player
progress before switching. Players on a new origin otherwise start fresh.

1. Verify both domains above on HTTPS, including the game, art, sound and
   `/how-its-made.html`. Confirm both branch tips contain this workflow setup.
   Let any older Pages runs finish.
2. Set the GitHub Actions repository variable `NIGHT_SHIFT_PAGES_REDIRECT` to
   `true`. This stops new game publications to Pages. The last site stays up.
3. Run **Switch GitHub Pages to redirects** manually from `main`. It checks both
   domains for the current branch SHA and game HTML before publishing any files.
   If a check fails, the existing Pages site stays live. Fix the issue and rerun.
4. Verify `/night-shift/` goes to production, `/night-shift/preprod/` and
   `/night-shift/pixi/` go to preprod, and the explainer links still work.
   Update the README links. Keep Pages enabled and the variable set.

The project Pages site serves static HTML. These lasting redirects use
`location.replace` to retain queries and fragments, a zero-delay refresh and a
canonical link. They do not return HTTP 301. For an emergency return to Pages,
remove the variable and run **Test and publish game** from `main`. Check the
restored site's `/deployed.json` against both branches.

## Maintain a target

Use `control disable` to pause. Confirm polling stopped with `control status`.
Inspect `logs/cron.log` and the per-release log on failure. After fixing the cause,
run `bash "$project_root/control/run.sh" "$project_php" retry`. A failed SHA is
only attempted once automatically. For rollback use `control rollback FULL_RELEASE_ID`
with a retained ID from status. Rollback pauses polling. Resume with `control enable`
when ready.

The installed controller is separate from application releases. To update it,
pause polling, run `git -C "$project_checkout" pull --ff-only origin "$branch"`,
repeat the installer command, run `control check` and resume polling.
The controller and wrapper come from Starbugstone/test-auto-deploy at `9e94f20`,
as used by Tumbleworks, with later fixes for links and log files: a commit with a
link that leads outside the repository or to nothing isn't deployed.
The target isolation follows Prospect Hollow.
Run `bash tests/o2switch/site-test.sh` from a committed checkout to exercise the
real build, release marker, Apache rules and readiness locally with PHP, Node and Docker.
