#!/usr/bin/env bash
# Builds the current commit with the real hosting controller, serves the release
# with Apache and checks what a player's browser receives. Needs PHP, Node and Docker.
set -euo pipefail
cd "$(dirname "$0")/../.."

work=$(mktemp -d)
root="$work/root"
source_dir="$PWD"
site="night-shift-apache-$$"
cleanup() {
  docker rm -f "$site" >/dev/null 2>&1 || true
  rm -rf "$work"
}
trap cleanup EXIT
mkdir "$root"
sha=$(git rev-parse HEAD)
id="$sha-20261101000000-aaaaaaaa"

php tests/o2switch/site-build.php build "$source_dir" "$root" "$id" || { tail -n 40 "$root/logs/control.log"; exit 1; }
public="$root/releases/$id/public"

fail() { echo "FAIL: $*" >&2; exit 1; }
[[ -s "$public/index.html" && -s "$public/release.txt" ]] || fail 'release is missing its page or marker'
cmp -s public/.htaccess "$public/.htaccess" || fail 'the release must keep public/.htaccess, not the controller fallback'
[[ "$(ls -A "$root/releases/$id")" == public ]] || fail 'a static release must hold only public/'

token=check-http01
mkdir -p "$public/.well-known/acme-challenge"
printf 'http01-verification\n' > "$public/.well-known/acme-challenge/$token"
chmod -R a+rX "$public/.well-known"

cat > "$work/httpd.conf" <<'CONF'
ServerRoot /usr/local/apache2
ServerName localhost
Listen 80
LoadModule mpm_event_module modules/mod_mpm_event.so
LoadModule unixd_module modules/mod_unixd.so
LoadModule authz_core_module modules/mod_authz_core.so
LoadModule dir_module modules/mod_dir.so
LoadModule mime_module modules/mod_mime.so
LoadModule rewrite_module modules/mod_rewrite.so
LoadModule headers_module modules/mod_headers.so
User www-data
Group www-data
TypesConfig conf/mime.types
ErrorLog /proc/self/fd/2
DocumentRoot /site
<Directory /site>
  AllowOverride All
  Require all granted
</Directory>
CONF
docker run --rm -d --name "$site" -p 127.0.0.1::80 \
  -v "$public:/site:ro" -v "$work/httpd.conf:/usr/local/apache2/conf/httpd.conf:ro" httpd:2.4 >/dev/null
base="http://$(docker port "$site" 80/tcp)"
for _ in {1..30}; do
  curl --silent --output /dev/null "$base/" && break
  sleep 1
done

status() { curl --silent --output /dev/null --write-out '%{http_code}' "$base$1"; }
header() { curl --silent --head "$base$1" | tr -d '\r' | sed -n "s/^$2: //Ip"; }
expect_status() { [[ "$(status "$2")" == "$1" ]] || fail "$2 should answer $1, got $(status "$2")"; }

bundles=("$public"/assets/index-*.js)
bundle=$(basename "${bundles[0]}")
expect_status 200 /
expect_status 200 "/assets/$bundle"
[[ "$(header / Cache-Control)" == no-cache ]] || fail 'the page must be rechecked on every visit'
[[ "$(header "/assets/$bundle" Cache-Control)" == *immutable* ]] || fail 'hashed bundles must be cached for good'
[[ "$(header "/assets/$bundle" Content-Type)" == *javascript* ]] || fail 'the bundle must be served as JavaScript'
for asset in "$public"/assets/*; do
  [[ "$(header "/assets/$(basename "$asset")" Cache-Control)" == *immutable* ]] || fail "$(basename "$asset") must be cached for good"
done

# A removed bundle must fail as a 404, without a long cache life and without HTML.
expect_status 404 /assets/index-AAAAAAAA.js
[[ -z "$(header /assets/index-AAAAAAAA.js Cache-Control)" ]] || fail 'a 404 must not carry a cache lifetime'
for path in /level/3 /package.json /src/main.ts /node_modules/; do expect_status 404 "$path"; done

[[ "$(curl --silent "$base/.well-known/acme-challenge/$token")" == http01-verification ]] || fail 'HTTP-01 token must be served'
expect_status 404 /.well-known/acme-challenge/missing-token
for path in /.htaccess /.env /.git/config /.well-known/private /.well-known/acme-challenge/ /.well-known/acme-challenge/.env; do
  expect_status 403 "$path"
done

for path in /release.txt /how-its-made.html /art/flight/saucer_top.svg; do
  expect_status 200 "$path"
  [[ "$(header "$path" Cache-Control)" == no-cache ]] || fail "$path must revalidate"
done
redirect() { curl --silent --output /dev/null --write-out '%{http_code} %{redirect_url}' --header "Host: $host" "$@"; }
sellers=https://ads.playgama.com/ads-txt/p_ec3f24d8-b7b1-4f3d-940e-56b2b819d71d.txt
for host in nightshift.starbugstone.com preprod.nightshift.starbugstone.com; do
  [[ "$(redirect "$base/level?x=1%20y")" == "301 https://$host/level?x=1%20y" ]] || fail "Wrong HTTPS redirect for $host"
  [[ "$(redirect --header 'X-Forwarded-Proto: https' "$base/")" == '200 ' ]] || fail 'HTTPS redirect loop'
  [[ "$(redirect "$base/.well-known/acme-challenge/$token")" == '200 ' ]] || fail 'HTTP-01 redirect'
  [[ "$(redirect "$base/ads.txt")" == "301 $sellers" ]] || fail "ads.txt over HTTP must be one redirect on $host"
  [[ "$(redirect --header 'X-Forwarded-Proto: https' "$base/ads.txt")" == "301 $sellers" ]] || fail "ads.txt must be one redirect on $host"
done

php tests/o2switch/site-build.php ready "$source_dir" "$root" "$id" "$base" || { tail -n 10 "$root/logs/control.log"; exit 1; }
tail -n 1 "$root/logs/control.log" | grep -q '"result":"ready"' || fail 'static readiness did not report ready'
echo 'Hosting build and Apache checks passed.'
