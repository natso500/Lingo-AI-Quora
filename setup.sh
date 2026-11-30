#!/usr/bin/env bash
set -euo pipefail
pkg update -y
pkg install -y git gh nodejs-lts unzip android-tools
printf '\nGitHub login: gh auth login --web --git-protocol https\n'
