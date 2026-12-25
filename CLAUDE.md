# n1m21n room

Two things live here: the website (naman.infinitedevices.org: the 3D room, music, art) and an open-world town game
built on it.

**"Pursue the plan" or "pursue the goal" means [research/open-world/37-one-game-plan.md](research/open-world/37-one-game-plan.md)**:
the only live plan. Open it first, follow its "How to run this plan", take the first open step and keep going.
[38-review-2026-12-25.md](research/open-world/38-review-2026-12-25.md) says what is broken and why.
[STATE.md](STATE.md) is the history and the scores.

## Start here on a fresh cloud machine

Everything needed to continue is in this repository. Clone, then:

```bash
bash tools/cloud-setup.sh
```

(Node 22+. It runs `npm ci`, generates the music pages and runs one quick check. About a minute.)

| You can, on a Linux cloud machine | You can't |
|---|---|
| edit all code; run every node check in `site/tests/*.mjs` | run the play tests locally (they need a GPU): push and let GitHub run them |
| bundle the site: `cd site && node music/build.mjs && npx vite build` | `npm run build` to the end: its last checks need the download MP3s on the owner's Mac |
| run play tests on GitHub and download their screenshots | deploy the website (needs the owner's Mac and OK) |
| use the 3D and animation skills in `.claude/skills/` | see gallery pictures, full TV episodes or playlist audio (see "Not in the repository") |

The game loads without the missing media: the gallery walls stay empty and those sounds and videos don't play.

`.claude/skills/` holds model-3d, sim-3d, anim-3d, environment-design, camera-language, colour-and-light,
character-design, character-animation, scene-animation and design-style. Where one names another skill that isn't
there (such as film-studio), carry on without it.

## Layout

- `site/`: the web app (three.js, Vite). `site/catalog/` is the source of the music pages.
- `site/src/open/`: the open world (`main.js` is the loop, `townlife.js` the traffic and walkers, `open/agents/` the sim).
- `site/src/social/`: who people are, their day, their bonds.
- `site/tests/`: node checks. `site/tests/play/`: whole-game checks that need a browser with a GPU.
- `research/open-world/`: plans and system cards. `systems/<name>.md` is one card each.
- `tools/`: asset pipelines.

## Working rules (the owner's)

- Run long checks and GitHub play runs only when absolutely necessary (for example once before asking to merge), not after
  each change. While any check or run is going, work on other parts in parallel. Never end a turn, or poll, just to wait
  for one. (The owner has said this many times: it is a standing rule.)
- Keep working while tests run. Start a run, take the next open item, look at the run between items.
- Don't end a turn while steps in plan 37 are open, unless a decision is the owner's.
- Cloud first: browser tests run on GitHub, not on the owner's laptop. Keep laptop load light. Do not start the game
  in a browser on the laptop.
- Build more than you test. `node --check` and the one check you affected; no new test per feature.
- Every sim step gets its built 3D counterpart. Split work evenly between the two.
- Keep replies short and plain. The owner often reads on a phone: send screenshots.
- Deploy only with the owner's OK for that deploy. Push is fine; deploy is not.
- Commit as `n1m21n` (`git -c user.name=n1m21n commit`), with no Claude or Co-Authored-By lines.
- This repository is public. Never commit secrets, private notes (`handover/`) or personal details.

## Licensing

No commercial use; the split is in `LICENSING.md`. Code: PolyForm Noncommercial 1.0.0. Art, characters, video: CC BY-NC 4.0.
Music: CC BY-NC-ND 4.0. Third-party pieces keep their own licences: add each to `THIRD_PARTY_NOTICES.md` as it comes in,
and take nothing whose terms forbid non-commercial projects from using it or require the whole project to be relicensed.

## Game rules

- Behaviour comes from what agents want. No per-case rules. Fix the want or the shared rule, not the spot.
- Nothing hardcoded without a reason: every constant has an allow row in `site/tests/lab/hardcode-allow.mjs`.
  Check with `cd site && node tests/lab/tools/hardcode.mjs`.
- No averages, medians or national figures as inputs or tuning targets. No national or culture-specific names.
  Tha is the only currency. Real-world figures are only checks afterwards.
- A system passes when all 17 pillars score 2 or more and the average is 2.5 or more. Rubric:
  `research/open-world/17-quality-pillars.md`. Never round up; score only what was seen or measured.

## Tests on GitHub

`.github/workflows/game-tests.yml` runs play gates on a GitHub Mac (it has a GPU).

1. Edit `.github/game-run`: one gate name per line (a file `site/tests/play/<name>.mjs`), `#` for comments.
2. Commit and push to `main`, `world/p23-a` or any `claude/*` branch. The run starts when `game-run` changed.
3. `gh run list --limit 5`, then `gh run view <id>`; stills: `gh run download <id> -n <gate> -D <empty folder>`.

Usual gates: `profile` (frame rate, 5 min), `markets`, `nature`, `cinema`, `couple`, `debris`, `counters` (2-5 min),
`rooms-walk` (20 min), `tour` (every building, front and rooms, 25-40 min).

- A new push does not cancel earlier runs.
- GitHub's Mac queue can be long. A job marked cancelled with no steps never got a machine:
  `gh run rerun <id> --failed`.
- Without `gh`, use the repository's Actions tab or the GitHub tools your session has.
- Runner speed varies a lot: compare frame times only within one run; compare draw calls across runs.
- Logs are readable only after a job ends.
- Artifacts can't be downloaded from a cloud session (blocked). A gate with 500 stills or fewer (a tour) prints them, small, into
  its job log between `STILL <name>` and `END STILL` (base64 JPEG): read the log with `gh api .../actions/jobs/<id>/logs`.
- The art pictures are not in the repo; the workflow swaps in an empty art list.

## Review page

After a `tour` run: `TOUR=<downloaded>/play/tour python3 -I site/tests/play/review_page.py` builds
`build-cache/review/page`. It is published as a Claude artifact:
https://claude.ai/artifact/8z3VidSKzDLuVcGKhkaXkh (only the account that owns it can republish; from another account,
publish a new private one and note its link in STATE.md).

## Branches

- `main`: the combined, tested state. Merge into it only after the play gates pass.
- `world/p23-a`: where open-world work happens.
- `world/music-player`: the website branch (links, TV pages). Merged into the above on 2026-12-11.
- Other `world/*` and `claude/*` branches are older and kept for history.

## Not in the repository

| what | why | to get it back |
|---|---|---|
| `site/public/media/art/` (110 MB), `art-thumb/` | large | `tools/export_art.py` on the owner's Mac |
| `site/public/media/tv/*.mp4` full episodes (76 MB) | large | owner's Mac (posters and previews are here) |
| `site/public/media/playlist/*.m4a` (100 MB) | large, other artists' music | owner only; never commit it |
| `assets/third_party/` (160 MB) | downloadable packs | see `assets/third_party/README.md` |
| `handover/` | private notes | owner's Mac only |
| `fwa-submission/` (90 MB), `game-reels/*.mp4` | large outputs | regenerate (`game-reels/tool/`) |
| `build-cache/`, `.venv/`, `data/raw/` | generated or 9 GB of raw data | rebuild (download MP3s are in `build-cache/dl` on the Mac) |
| `site/public/music/`, `bio/`, `art/index.html` | generated | `node site/music/build.mjs` |

## Website build and deploy

```bash
cd site && npm ci && npm run dev
```

Deploy (only with the owner's OK, and from the owner's Mac, which has the media):
`cd site && npm run build && npx wrangler@4 pages deploy dist --project-name naman-room --branch main`
