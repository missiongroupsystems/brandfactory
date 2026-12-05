#!/usr/bin/env bash
# Encrypts and decrypts the export of production's people (export-users.ts) for its trip from the
# Production workflow to the Staging workflow as an artifact, which anyone can download from a
# public repository. Never upload the plain file.
#
#   STAGING_DB_PASSWORD=… users-crypt.sh encrypt <plain> <sealed>
#   STAGING_DB_PASSWORD=… users-crypt.sh decrypt <sealed> <plain>
#
# AES-256-CBC with PBKDF2 (openssl enc), under a key derived from STAGING_DB_PASSWORD by
# HMAC-SHA256 of a label of its own, so it is no other derived value. In GitHub Actions the key is
# masked before it is used. A sealed file starts with openssl's "Salted__"; encrypt refuses to
# leave anything else, and decrypt refuses to read anything else.
set -euo pipefail
mode=${1:-}
in=${2:-}
out=${3:-}
[ -n "$mode" ] && [ -n "$in" ] && [ -n "$out" ] || { echo "users-crypt: encrypt|decrypt <in> <out>" >&2; exit 2; }
[ -n "${STAGING_DB_PASSWORD:-}" ] || { echo "users-crypt: set STAGING_DB_PASSWORD" >&2; exit 1; }
key=$(printf 'brandbase-staging/export-users' | openssl dgst -sha256 -hmac "$STAGING_DB_PASSWORD" -r | cut -d' ' -f1)
if [ -n "${GITHUB_ACTIONS:-}" ]; then echo "::add-mask::$key"; fi
export USERS_KEY=$key
sealed() { [ "$(head -c 8 "$1")" = "Salted__" ]; }
umask 077
case $mode in
  encrypt)
    openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass env:USERS_KEY -in "$in" -out "$out"
    sealed "$out" || { rm -f "$out"; echo "users-crypt: the output is not sealed" >&2; exit 1; }
    ;;
  decrypt)
    sealed "$in" || { echo "users-crypt: the input is not a sealed file" >&2; exit 1; }
    openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass env:USERS_KEY -in "$in" -out "$out" ||
      { rm -f "$out"; echo "users-crypt: it does not open with this STAGING_DB_PASSWORD" >&2; exit 1; }
    ;;
  *)
    echo "users-crypt: encrypt or decrypt, not $mode" >&2
    exit 2
    ;;
esac
