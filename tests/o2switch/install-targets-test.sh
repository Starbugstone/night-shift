#!/usr/bin/env bash
set -euo pipefail
fixture=$(mktemp -d "$HOME/night-shift-install-XXXXXX")
trap 'rm -rf -- "$fixture"' EXIT
export HOME="$fixture"
php_bin=$(command -v php)
for target in preprod production; do
  root="$HOME/apps/night-shift-$target"
  mkdir -p "$HOME/repositories/night-shift-$target"
  bash scripts/o2switch/install.sh "$target" "$php_bin"
  [[ -L "$root/current" && -r "$root/current/public/index.html" && ! -e "$root/state/enabled" ]]
  [[ $(stat -c %a "$root/control/config.json") == 600 && $(stat -c %a "$root/shared") == 700 ]]
  # shellcheck disable=SC2016 # PHP variables
  php -r '
    require "scripts/o2switch/deploy.php";
    $root=$argv[1];
    $config=HostingDeployer::readJson("$root/control/config.json");
    new HostingDeployer($config);
    if ($config["root"] !== $root || $config["token_file"] !== "$root/shared/github-token"
        || $config["repository_path"] !== getenv("HOME")."/repositories/night-shift-".$argv[2]) {
        throw new RuntimeException("Path escapes target");
    }
  ' "$root" "$target"
  printf 'fixture\n' > "$root/shared/github-token"
  touch "$root/state/enabled"
  cp "$root/control/config.json" "$fixture/config.before"
  bash scripts/o2switch/install.sh "$target" "$php_bin"
  cmp "$fixture/config.before" "$root/control/config.json"
  [[ $(cat "$root/shared/github-token") == fixture && -f "$root/state/enabled" ]]
  bash "$root/control/run.sh" "$php_bin" status
  grep -q '"enabled": true' "$root/logs/cron.log"
  sed -i 's/"branch": ".*"/"branch": "wrong"/' "$root/control/config.json"
  printf 'preserve\n' > "$root/control/deploy.php"
  if bash scripts/o2switch/install.sh "$target" "$php_bin" >"$fixture/rejection.log" 2>&1; then exit 1; fi
  grep -Fq 'does not match this target' "$fixture/rejection.log"
  [[ $(cat "$root/control/deploy.php") == preserve ]]
done
echo 'Both installations passed.'
