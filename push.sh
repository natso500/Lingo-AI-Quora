#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
gh auth status
if [ ! -d .git ]; then git init -b main; fi
if ! git config user.email >/dev/null; then git config user.email "$(gh api user --jq .id)+$(gh api user --jq .login)@users.noreply.github.com"; fi
if ! git config user.name >/dev/null; then git config user.name "$(gh api user --jq .login)"; fi
git add .
if ! git diff --cached --quiet; then git commit -m "${1:-Update Lingo AI Quora}"; fi
if git remote get-url origin >/dev/null 2>&1; then git push -u origin HEAD; else gh repo create Lingo-AI-Quora --private --source=. --remote=origin --push; fi
