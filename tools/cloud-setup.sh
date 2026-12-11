#!/usr/bin/env bash
# Set up a fresh Linux (or Mac) checkout: install, make the generated pages, run a quick check.
#   bash tools/cloud-setup.sh
# Needs Node 22 or newer. Browser tests need a GPU, so they run on GitHub (see CLAUDE.md).
set -euo pipefail
cd "$(dirname "$0")/../site"
npm ci
node music/build.mjs          # public/music, bio, art pages: generated, not in the repo
node tests/civic-face.mjs     # quick proof that the world code loads and builds
echo "ready: edit under site/, check with 'cd site && node tests/<name>.mjs', bundle with 'npx vite build'"
