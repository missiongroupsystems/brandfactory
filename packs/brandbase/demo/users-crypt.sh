#!/usr/bin/env bash
# Encrypts and decrypts the exports of production's people (export-users.ts) and brands
# (export-brands.ts) for their trip from the Production workflow to the Staging workflow as
# artifacts, which anyone can download from a public repository. Never upload a plain file.
#
#   STAGING_DB_PASSWORD=… users-crypt.sh encrypt <plain> <sealed> users|brands    writes <sealed> and <sealed>.tag
#   STAGING_DB_PASSWORD=… users-crypt.sh decrypt <sealed> <plain> users|brands    checks <sealed>.tag first
#
# The kind is part of each key's label, so each export has keys of its own: a users file renamed
# as a brands file (or the reverse) fails its tag and never opens as the other.
#
# AES-256-CBC with PBKDF2 (openssl enc), then an HMAC-SHA256 tag of the sealed bytes: CBC alone
# has no integrity, and a wrong key could open to garbage. Each key is HMAC-SHA256 of a label of
# its own keyed by STAGING_DB_PASSWORD, derived in node from the environment, so neither the
# password nor a key is ever on a command line; in GitHub Actions each key is masked before use.
# A sealed file starts with openssl's "Salted__": encrypt refuses to leave anything else, and
# decrypt refuses anything else, or a tag that does not match.
set -euo pipefail
mode=${1:-}
in=${2:-}
out=${3:-}
kind=${4:-}
[ -n "$mode" ] && [ -n "$in" ] && [ -n "$out" ] || { echo "users-crypt: encrypt|decrypt <in> <out> users|brands" >&2; exit 2; }
case $kind in
  users|brands) ;;
  *) echo "users-crypt: the kind is users or brands" >&2; exit 2 ;;
esac
[ -n "${STAGING_DB_PASSWORD:-}" ] || { echo "users-crypt: set STAGING_DB_PASSWORD" >&2; exit 1; }

# HMAC-SHA256 keyed by $HMAC_KEY of the label given, or of a file's bytes with --file.
hmac() {
  node -e '
    const { createHmac } = require("node:crypto")
    const [what, value] = process.argv.slice(1)
    const data = what === "--file" ? require("node:fs").readFileSync(value) : value
    process.stdout.write(createHmac("sha256", process.env.HMAC_KEY).update(data).digest("hex"))' -- "$@"
}
derive() { HMAC_KEY=$STAGING_DB_PASSWORD hmac --label "$1"; }
USERS_KEY=$(derive "brandbase-staging/export-$kind")
mac_key=$(derive "brandbase-staging/export-$kind-mac")
if [ -n "${GITHUB_ACTIONS:-}" ]; then
  echo "::add-mask::$USERS_KEY"
  echo "::add-mask::$mac_key"
fi
[ "${#USERS_KEY}" = 64 ] && [ "${#mac_key}" = 64 ] || { echo "users-crypt: the keys did not derive" >&2; exit 1; }
export USERS_KEY
tag_of() { HMAC_KEY=$mac_key hmac --file "$1"; }
sealed() { [ "$(head -c 8 "$1")" = "Salted__" ]; }
umask 077
case $mode in
  encrypt)
    openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass env:USERS_KEY -in "$in" -out "$out"
    sealed "$out" || { rm -f "$out"; echo "users-crypt: the output is not sealed" >&2; exit 1; }
    tag_of "$out" > "$out.tag"
    ;;
  decrypt)
    sealed "$in" || { echo "users-crypt: the input is not a sealed file" >&2; exit 1; }
    [ -f "$in.tag" ] || { echo "users-crypt: no tag beside the sealed file" >&2; exit 1; }
    want=$(cat "$in.tag")
    got=$(tag_of "$in")
    # A constant-time comparison.
    WANT=$want GOT=$got node -e '
      const { timingSafeEqual } = require("node:crypto")
      const a = Buffer.from(process.env.WANT), b = Buffer.from(process.env.GOT)
      process.exit(a.length === b.length && timingSafeEqual(a, b) ? 0 : 1)' ||
      { echo "users-crypt: the tag does not match: another STAGING_DB_PASSWORD, or a changed file" >&2; exit 1; }
    openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass env:USERS_KEY -in "$in" -out "$out" ||
      { rm -f "$out"; echo "users-crypt: it does not open with this STAGING_DB_PASSWORD" >&2; exit 1; }
    ;;
  *)
    echo "users-crypt: encrypt or decrypt, not $mode" >&2
    exit 2
    ;;
esac
