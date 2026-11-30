#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
for f in ./*.sh tests/check.sh; do bash -n "$f"; done
node --check app/src/main/assets/inject.js
out=$(mktemp -d); trap 'rm -rf "$out"' EXIT
javac -encoding UTF-8 -d "$out" app/src/main/java/com/lingo/quora/TranslationProfile.java tests/TranslationProfileTest.java
java -cp "$out" com.lingo.quora.TranslationProfileTest
