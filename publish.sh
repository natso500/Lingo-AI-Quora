#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
gh auth status || gh auth login --web --git-protocol https
bash push.sh "Lingo AI Quora v0.2.0 — local ChatGPT Token Sharing"
