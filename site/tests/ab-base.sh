#!/bin/bash
# A/B baseline: serve a commit (default HEAD) from a throwaway worktree, with the files git does not hold
# (node_modules, generated data, media) linked in from this checkout, so "before" renders on the same GL backend as "after".
#   tests/ab-base.sh [commit] [port]     -> serves http://127.0.0.1:<port> (default 5288) until killed
#   node tests/mat-ab.mjs --tag=before --url=http://127.0.0.1:5288
set -e
SITE="$(cd "$(dirname "$0")/.." && pwd)"; REPO="$(cd "$SITE/.." && pwd)"
REV="${1:-HEAD}"; PORT="${2:-5288}"; WT="${TMPDIR:-/tmp}/n1m21n-ab-base"
git -C "$REPO" worktree remove --force "$WT" 2>/dev/null || true
git -C "$REPO" worktree add --detach "$WT" "$REV" >/dev/null
ln -s "$SITE/node_modules" "$WT/site/node_modules"
rm -rf "$WT/build-cache"; ln -s "$REPO/build-cache" "$WT/build-cache"   # stills land with this checkout's, for the sheet
# every untracked or ignored path under public/ that the commit lacks (git lists ignored dirs collapsed)
git -C "$SITE" status --porcelain --ignored=matching --untracked-files=normal -- public | sed -n 's/^[?!][?!] site\///p' | while read -r p; do
  p="${p%/}"; [ -e "$WT/site/$p" ] && continue
  mkdir -p "$(dirname "$WT/site/$p")"; ln -s "$SITE/$p" "$WT/site/$p"
done
trap 'git -C "$REPO" worktree remove --force "$WT"' EXIT
cd "$WT/site" && npx vite --port "$PORT" --strictPort --host 127.0.0.1
