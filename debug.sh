#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
# Build on standard Linux runner; Termux orchestrates and receives the artifact.
branch=$(git branch --show-current)
sha=$(git rev-parse HEAD)
remote=$(git ls-remote origin "refs/heads/$branch" | cut -f1)
[ "$remote" = "$sha" ] || { echo "Push your current commit first."; exit 1; }
started=$(date -u +%Y-%m-%dT%H:%M:%SZ)
gh workflow run debug.yml --ref "$branch"
run=''
for i in $(seq 1 20); do
 run=$(gh run list --workflow debug.yml --branch "$branch" --event workflow_dispatch --limit 10 --json databaseId,headSha,createdAt --jq ".[] | select(.headSha == \"$sha\" and .createdAt >= \"$started\") | .databaseId" | head -n 1)
 [ -n "$run" ] && break
 sleep 3
done
[ -n "$run" ] || { echo 'Run not found. Ensure local commit is pushed.'; exit 1; }
if ! gh run watch "$run" --exit-status; then gh run view "$run" --log-failed; exit 1; fi
mkdir -p artifacts
# use a fresh location to avoid stale APKs
out="artifacts/$run"; mkdir -p "$out"
gh run download "$run" -n lingo-quora-debug -D "$out"
printf '\nAPK: %s/%s/app-debug.apk\n' "$PWD" "$out"
if command -v termux-open >/dev/null; then
 if [ -d "$HOME/storage/downloads" ] && cp "$out/app-debug.apk" "$HOME/storage/downloads/Lingo-AI-Quora-v0.12.0.apk"; then
  printf 'Downloads: %s/storage/downloads/Lingo-AI-Quora-v0.12.0.apk\n' "$HOME"
  termux-open "$HOME/storage/downloads/Lingo-AI-Quora-v0.12.0.apk" || true
 else
  termux-open "$out/app-debug.apk" || true
 fi
fi
