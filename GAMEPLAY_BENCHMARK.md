# GAMEPLAY BENCHMARK: does it play like a professional open-world game, on desktop and on iPad

Goal (Naman, 2026-12-11): "improve the gameplay on desktop and my iPad, including the UI UX, and just doing gameplay
checks overall so that it matches the GTA 6 style and it matches a professional game."

Lane: input, camera feel, touch controls, HUD and menus at iPad sizes, speed on an iPad-class profile, and a gameplay
checklist. Not touched: building generation, the sim, the look (lighting branch is parked, see `Collation`).

Every row has a number and the check that decides it. A row is **pass** only when that check ran and met the number.
Never rounded up: a row that has not run says `open`. Checks:

| tag | what | where it can run |
|---|---|---|
| `unit` | `site/tests/gameplay-input.mjs`: the input module as pure functions, a manual clock, no browser | anywhere (cloud machine too) |
| `gate` | `site/tests/play/gameplay.mjs`: the real game in headless Chrome, manual clock, touch and iPad viewport | cloud machine (software GL) for logic and layout; GitHub Mac for anything timed |
| `perf` | `site/tests/play/gameplay-perf.mjs`: real clock, iPad-class profile (CPU throttle, iPad viewport) | GitHub Mac only (needs a GPU) |

Run on GitHub: put `gameplay` and/or `gameplay-perf` in `.github/game-run`, push. Reports: `build-cache/review/play/<gate>/report.json`.

## iPad profile used for every `perf` and `gate` row

| thing | value | why |
|---|---|---|
| viewports (CSS px) | portrait 744x1133, 768x1024, 820x1180, 834x1194; landscape 1024x768, 1133x744, 1180x820, 1194x834, 1366x1024 | every iPad size on sale (mini, 9th gen, Air, Pro 11, Pro 13) |
| safe area | landscape: left/right 0, top 24, bottom 20; portrait: top 24, bottom 20 (Chrome `Emulation.setSafeAreaInsetsOverride`). The cloud machine has no GPU and cannot download artifacts: GitHub runs print every number to the job log (`gh api repos/n1m21n/n1m21n-room/actions/jobs/<id>/logs`) | iPad Safari home bar and status bar |
| pixel ratio | 2, then whatever the game's own governor picks | retina |
| CPU | 2x slowdown against the runner (an M-class Mac) | an A14/A15 iPad is slower than an M1 per core |
| input | touch events with `hasTouch` and `isMobile`, `?touch=1` not set: the game must find touch itself | iPad Safari asks for the desktop site |

## A. Input latency and camera feel

| id | criterion | pass when | check | status |
|---|---|---|---|---|
| A1 | Key to motion | after keydown his speed is above 0 on the first step; reaches 50% of walk speed within 100 ms of game time; after release he slides no more than 0.07 s x his speed (0.11 m walking, 0.32 m running) at 30, 60 and 120 fps | unit | pass |
| A2 | Mouse look | drag to look; mouse capture is a choice (settings > controls, Esc frees it); one mouse count turns the same angle at 30, 60 and 120 fps (frame-rate independent); a yaw applied by an event shows in the next frame (0 frames of lag); first movement after lock ignored if over 200 px (the browser's lock jump) | unit | pass |
| A3 | Mouse sensitivity setting | settings > controls has look speed (0.25x-3x) and invert Y; saved; used by mouse, touch look and gamepad | unit + gate | pass |
| A4 | Touch look | a finger drag turns the camera by the same angle at 30, 60 and 120 fps; 0 px of dead slop (one count moves the camera); the angle comes from the finger's latest position so no motion is lost at 120 Hz | unit | pass |
| A5 | Stick is analog | stick magnitude maps to speed: deadzone 12%, creep to jog to run; at 50% push his speed is between 40% and 75% of run speed; no step jump at the deadzone edge larger than 10% of walk speed | unit | pass |
| A6 | Gamepad | a controller (Bluetooth on iPad, USB on desktop): left stick moves, right stick looks, A uses, B jumps (or standard mapping), triggers brake and throttle on a vehicle; stick drift under 0.1 ignored; hot-plug works | unit | pass |
| A7 | No stuck input | blur, visibilitychange, pagehide, orientation change, pointercancel and lost pointer capture all clear every held key, the stick and the look finger within 1 frame | unit + gate | pass |
| A8 | Camera follow | camera yaw/pitch/dist changes are continuous: over a 60 s scripted walk, run and ride the largest frame-to-frame camera jump (position, not a scripted cut) is under 1.0 m and under 20 degrees of aim | gate | pass |
| A9 | Camera never under the floor | over the scripted walk, run, ride, doorway and stair run, plus the wall-run fuzz in E5: camera y is at least ground + 0.25 outside, and the camera is never inside a solid box: 0 violations | gate | pass |
| A10 | Steering camera (one hand) | in one-hand mode a held sideways push turns the camera at 1.9 rad/s toward that side (like steering a car); straight ahead never turns it; a finger looking overrides it; off in the other modes | unit + gate | pass |

## B. Touch controls (iPad)

| id | criterion | pass when | check | status |
|---|---|---|---|---|
| B1 | Floating stick | the stick appears under the left thumb wherever it lands in the left 45% of the screen (bottom 70%); a faint ghost base shows the home spot when idle | gate | pass |
| B2 | Two-handed play | one finger on the stick and one on the look area at the same time: he walks and the camera turns; the second touch never cancels the first; a third finger does nothing harmful | gate | pass |
| B3 | Left-handed | settings > controls "hands": right (stick left), left (stick right, look left) | gate | pass |
| B4 | One-handed | settings > controls "one hand": the stick opens under the right thumb (right 60% of the screen, lower 65%), the camera steers (A10), and every control a player needs (interact, jump, map, pause) is within 330 px of the lower corner of the screen | gate | pass |
| B5 | Interact button | when a prompt is up (E, go in, ride, buy, sit) a 64 px round button sits next to the jump button; one tap does it; verb names are in the button; every prompt verb is a tap target | gate | pass |
| B6 | Tap the world | a short tap on a door, vehicle, person or shop in view uses it (existing), now with a ring at the tap point as feedback | gate | pass |
| B7 | Tap targets | every interactive element on screen in touch play (buttons, pills, links, map controls, settings controls, prompt buttons) is at least 44x44 CSS px, with at least 8 px between neighbours | gate | pass |
| B8 | Browser gestures off | no page scroll, no pinch-zoom of the page, no double-tap zoom, no text selection, no long-press callout, no context menu, no pull-to-refresh; `touch-action: none` on the canvas and every touch control; gesturestart prevented | gate | pass |
| B9 | Press feedback | every touch button shows its pressed state on the same frame as the touch | gate | pass |
| B10 | Pause | a pause button (top right, 44 px) opens a menu: resume, settings, controls help, "stuck? take me out", sound | gate | pass |

## C. HUD, menus and prompts at iPad sizes

| id | criterion | pass when | check | status |
|---|---|---|---|---|
| C1 | HUD fits | at every iPad size and both orientations, with the safe area on and every HUD piece up (place, clock, wallet, errand, needs, satchel, minimap, guide, person card, prompt, toast, stick, buttons): 0 overlaps, 0 pieces outside the safe area | gate | pass |
| C2 | Text size | all HUD and menu text is at least 12 CSS px on touch (prompts and buttons at least 14) | gate | pass |
| C3 | Contrast | text against its own background is at least 4.5:1 (WCAG AA) for every HUD and menu text node | gate | pass |
| C4 | Menus fit | map, shop, person card, moves card, reading card, settings, pause: each opens fully inside the safe area at every size, scrolls inside itself if tall, closes with a 44 px control, and the stick stays usable (or the game is paused) | gate | pass |
| C5 | Prompts by input | keyboard shows key caps, touch shows buttons, gamepad shows pad glyphs; switching input mid-game switches the hints within 1 s | gate | pass |
| C6 | Orientation | rotating while playing relayouts with no overlap and no lost input; the stick and look finger are released | gate | pass |

## D. Speed and load on an iPad-class profile

| id | criterion | pass when | check | status |
|---|---|---|---|---|
| D1 | Load time | from navigation to the first playable frame (the enter/curtain gone, input live) at most 20 s on the runner, cold cache; of which the first picture is shown within 3 s | perf | **fail** (22-36 s by runner speed; was 97.6 s) |
| D2 | Frame rate | walking, standing and driving, each 30 s: median at least 30 fps and the 5th-percentile frame under 50 ms, at the iPad profile (2x CPU slowdown), with the game's own pixel-ratio governor allowed to act | perf | **fail** (15-19 fps) |
| D3 | No hitches | during a 2 min walk through streaming chunks: 0 frames over 200 ms, at most 3 over 100 ms | perf | **fail** (10 over 200 ms) |
| D4 | Memory | live JS heap (after a garbage collection) under 600 MB after a 2 min walk; GPU geometries + textures at the same spot before and after the walk within 10% | perf | pass (113 MB live; GPU count 2457 then 2413, -1.8%) |
| D5 | Context loss | a lost WebGL context (iPad Safari does this when the tab is backgrounded) comes back by itself: the game keeps going without a reload | gate | pass |
| D6 | Input under load | touch-to-motion at the iPad profile is no more than 3 frames, counted from the move event reaching the page | perf | pass (1 frame) |

## E. Gameplay checklist

| id | criterion | pass when | check | status |
|---|---|---|---|---|
| E1 | Onboarding | a fresh profile sees one short card for its input (touch or keys or pad), dismissable by a tap or any key; then the first walk, look and use each give one hint, shown once, saved; nothing blocks the controls | gate | pass |
| E2 | Every verb by touch | each verb in the use set (door, ride, sit, buy, read, pick up, eat, drink, wave, dance, kick, crawl, map) is done with taps only (prompt button, tap on world, or moves card) and changes the state it should | gate | pass |
| E3 | Feedback | every verb gives a visible change (toast, prompt change or animation state) and a sound event within 300 ms of game time | gate | pass |
| E4 | No softlocks | a fuzz bot (random keys, taps, menus, doors, vehicles) for 5 minutes of game time in 3 places: after it, with all menus closed, he can still move 3 m in 5 s; every menu closes on Esc, on a tap outside, and by pause > resume | gate | pass |
| E5 | No wall escapes | wall-run fuzz: from 40 starts, run, jump and crawl into building faces, fences, water, and the town edge for 20 s each: 0 times he ends inside a solid, below ground by more than 0.5 m, or outside the world edge | gate | pass |
| E6 | Recovery | "stuck? take me out" (pause menu) and an auto rescue after 6 s of held input with no movement in a bad spot: put him on the nearest free ground (rings of 50 cm), camera cut; 0 failures from 30 spots inside solids (free ground within 15 m) and one in the sea (dry ground within 150 m) | gate | pass |
| E7 | Vehicles | get on and off every vehicle kind by touch; steering and brake work with the stick and the brake button; the camera never ends under the road | gate | pass |
| E8 | Errors | 0 page errors and 0 console errors over every gate run | gate | pass |

## F. Played as a player (added after the 1/10 preview test, 2026-12-12)

Gate: `tests/play/player-walk.mjs` (headless Chrome, SwiftShader colour stills and the master's real output level; run it with `--rain=1` and `--rain=0`). Stills go to `build-cache/review/play/player-walk-<rain>/`. Timing is not judged here.

| id | What the player said | Criterion | How | State |
|---|---|---|---|---|
| F1 | rain and music far too loud | Heavy rain in the street adds at most about 4 dB over the dry street (gate: street level in rain at or under -24 dBFS; measured -26.8 against -29.6 dry); jukebox element volume 0.22 (was 0.5) | gate + code | pass (rain); music by code only: the playlist files are not in the repo, so its level can't be measured here |
| F2 | rain audible inside the town hall | In the hall, rain is at least 2 dB under the street (gate; measured -30.8 in, -26.8 out) and the music is halved indoors. The hall is a streamed site, not a "lot interior", so shelter now comes from the room's wall share in `places.json` | gate | pass |
| F3 | only bikes, no cars | Cars on a main street on a weekday morning. Cause: a car was never cheaper than a two-wheeler for any household, so the fleet had 774 motorbikes, 192 bicycles, 0 cars. A driver's own work vehicle (taxi) now runs while the driver is at work. Seen: 26 taxis and 2 bikes among 28 vehicles near the hall at 10:10 | probe + still | pass (seen in a still; the mix leans to taxis, to retune with the owner) |
| F4 | glitched into the hall | No way in but a door: a grid walk from the square, doorways stopped up, reaches 0 cells inside (15296 reached outside; with doors open the same walk gets 4774 cells in, so the probe sees the hall) | gate | pass for walking and stepping up (0.5 m). I could not reproduce a glitch in; jumping or riding in was not covered |
| F5 | empty hall, one person buried in the stage | At show night (day 4, 19:36) bodies are inside (24 walking or posted, 483 seated) and every standing body's feet are within 25 cm of the floor. Before: stage and house posts stood 0.8 to 1.7 m under it | gate + still | pass (one body 10 cm low by the organ) |
| F6 | graphics bad on laptop and iPad | Not solved by a merge. The lighting (`zen-hypatia`) and materials (`materials-riso`) branches change the room scene (`site/src/main.js`, `post.js`; 19 conflict hunks in 5 files) and nothing in the open world calls them; the open world already has its own sun shadow, bloom, grade and shafts (stills above show the riso look). Likely cause of a plain picture on his devices: auto quality dropped the open world to level 2-4 (no sun shadow, 1x pixels, one ring of streets) during start-up hitches. Now: no drops in the first 20 s and three slow windows, not two, before a drop | code | open: needs his eyes on a real device; no measurement possible in the cloud |

## Collation (what is in this build)

Integration branch `integration/gameplay-collate` (made from `main` 924e33a on 2026-12-11) holds:

| branch | taken | note |
|---|---|---|
| `sound/resample` | yes, clean merge | 3 commits, sound only |
| `claude/happy-shannon-icg172` | yes, clean merge (its head at the time: d8a7ea9) | another session still works on it; **take its latest again when finishing** |
| `world/p23-a` | already in `main` | 0 commits ahead |
| `claude/zen-hypatia-mr4exz` (lighting) | **left out** | conflicts in `site/src/look.js` (4 places) and `site/src/main.js` (2). Not a text clash: both lines built their own sun shadow map, bloom, grade and fog (`uSun`, `uShadowOn` mean different things in each), so a merge would draw them twice and cost frame time that the speed rows above need. Needs one owner decision on which lighting stack stays |
| `claude/confident-curie-z2neyl`, `project-thread-*`, `world/society`, `world/spiral`, `world/music-player` | not taken | older or not asked for |

## Scoreboard

Updated at the end of each work block. Evidence: see `build-cache/review/play/gameplay/report.json` and the GitHub run named beside the row.

Last measured: GitHub run 48919228625 (Mac runner, branch `claude/busy-hopper-azcdza`), plus `node tests/gameplay-input.mjs`.

| group | rows | result |
|---|---|---|
| A input and camera | A1-A10 | 10 of 10 pass (`gameplay` gate 89 checks, 0 fail; unit check all pass) |
| B touch | B1-B10 | 10 of 10 pass |
| C screen | C1-C6 | 6 of 6 pass (C5, pad glyphs, passed in the cloud gate only; not yet on the Mac) |
| D speed | D5 | pass |
| D speed | D4, D5, D6 | pass |
| D speed | D1, D2, D3 | **fail on the runner**, need a real iPad run (see the update below) |
| E checklist | E1-E8 | 8 of 8 pass (the wall-run and teleport fuzz runs at 0.4 size on the Mac, see D4) |

### Update 2026-12-12 (runs 3 to 6, Mac runner)

- D1: the 5-year town is now a build-time file (`settled-town.bin.gz`, see STATE.md) and the town is the same on every JS
  engine (that was why it could not be saved before). Load went from 97.6 s to 22 s in-page on a fast runner and 36 s on a
  slow one (the runner's CPU speed changed by 1.6x between two runs). Still over 20 s: the rest is world build (7-12 s),
  streets (5-11 s), the 1966-on society replay (2.5-5 s), cars (1.4-4 s), all under a 2x CPU slowdown. The town keeps
  settling in the background while the player plays (`livetown.js`), so more can move out of the start-up.
- D2 / D3: 12-23 fps with 700-1050 draw calls and 1.5 M triangles. The same view at half the pixels is not faster
  (14.8 against 12.5 fps), so the frame is bound by work per frame (calls and CPU), not by fill. Level 4 of the quality
  governor (one ring of streets instead of two) is added; it did not move the number on the virtual GPU. A quarter of
  the calls are the riso outline pass. These two cannot be judged on this runner: its speed swings by 1.6x between runs
  and it is a virtual GPU. They need one run on a real iPad (Naman). Left **fail**, not rounded up.
- D4: was measuring uncollected garbage (1 GB); the live heap after a collection is 113 MB. The GPU count wobbled with
  streaming; the gate now compares the same spot before and after the walk (2457 to 2413).
- D6: the old figure counted the test tool's own round trip; counted from the event reaching the page it is 1 frame.

### What D measured (first run, kept for the record; runner: Apple virtual GPU, 2x CPU slowdown, 1180x820) (runner: Apple virtual GPU, 2x CPU slowdown, 1180x820)

- D1 load: 97.6 s (first picture 1.6 s). Target 20 s. The time is the town build: `restDays` (the 5-year social
  sim in `open/agents/together.js`, about 21 s of a 24 s unthrottled load) and `laws.js`. I fixed two other
  start-up costs (road lookups, 50 s down to under 5 s). The rest changes the sim itself, so I left it.
  Speed-up block 2 (Naman's OK): the work-length choice in `restDays` and `predict` now compute what does not change
  between options once. The sim's output hash is identical before and after (felt totals, daily share, every worker's
  hours, pay, strain and belonging), so the town is the same. Cloud load went from about 41 s to 37 s under the
  profiler. That is nowhere near 5x: the cost is 5 years x 1,212 people x every option each day, spread over the
  whole loop, so micro-steps can't reach 20 s. Ways that can: ship the settled result as a build-time file (needs a
  stable save format for `townRest`), or run the sim in a worker while the world builds (saves about the world build
  time only). Both need a design decision, so D1 stays failed.
- D2 frame rate: standing 18.9, walking 14.7, driving 18.9 fps; p95 frame 119-154 ms. Target 30 fps.
- D3 hitches: 10 frames over 200 ms in 2 min. Target 0.
- D4 memory: JS heap 1.1 GB (target 600 MB); GPU geometry plus texture count still grew 16% in the last minute.
  In the cloud I teleported between two spots 8 times and counted: textures at the same spot went 97, 129, 161, 170 and geometries 429, 502, 555, 570, so it slows and levels off. I read it as a cache filling, not a runaway leak, but the 600 MB heap and the 10% rule are still not met. The full-size teleport fuzz ran out of memory on the Mac.
- D6 touch to first step: 6 frames at about 15 fps (the input path itself adds 0 frames, per A1).

These numbers come from a virtual GPU in a CI machine, not an iPad. They show what to fix, not how an M-series iPad
will feel. They are not passes and I have not rounded them up.
