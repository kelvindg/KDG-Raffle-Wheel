#!/usr/bin/env bash
# Deploy KDG Raffle Wheel to Cloudflare Pages.
#
# index.html is the entire site and lives at the repo root, so we stage the
# shippable files into .deploy/ rather than uploading .git, README and tooling.
#
# Usage: ./deploy.sh
# Auth: wrangler OAuth (~/.wrangler/config/default.toml). Do NOT export
# CLOUDFLARE_API_TOKEN -- it overrides OAuth and breaks the deploy.
set -euo pipefail

PROJECT="kdg-raffle-wheel"
BRANCH="main"
STAGE=".deploy"

cd "$(dirname "$0")"
rm -rf "$STAGE"
mkdir -p "$STAGE"
cp index.html "$STAGE/"
[ -f _headers ] && cp _headers "$STAGE/"

echo "Staged:"; ls -1 "$STAGE"

npx --yes wrangler pages deploy "$STAGE" \
  --project-name "$PROJECT" \
  --branch "$BRANCH" \
  --commit-dirty=true
