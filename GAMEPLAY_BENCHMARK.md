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
| A1 | Key to motion | after keydown his speed is above 0 on the first step; reaches 50% of walk speed within 100 ms of game time; after release he slides no more than 0.07 s x his speed (0.11 m walking, 0.32 m running) at 30, 60 and 120 fps | unit | open |
| A2 | Mouse look | pointer lock on click (Esc frees it); one mouse count turns the same angle at 30, 60 and 120 fps (frame-rate independent); a yaw applied by an event shows in the next frame (0 frames of lag); first movement after lock ignored if over 200 px (the browser's lock jump) | unit | open |
| A3 | Mouse sensitivity setting | settings > controls has look speed (0.25x-3x) and invert Y; saved; used by mouse, touch look and gamepad | unit + gate | open |
| A4 | Touch look | a finger drag turns the camera by the same angle at 30, 60 and 120 fps; 0 px of dead slop (one count moves the camera); the angle comes from the finger's latest position so no motion is lost at 120 Hz | unit | open |
| A5 | Stick is analog | stick magnitude maps to speed: deadzone 12%, creep to jog to run; at 50% push his speed is between 40% and 75% of run speed; no step jump at the deadzone edge larger than 10% of walk speed | unit | open |
| A6 | Gamepad | a controller (Bluetooth on iPad, USB on desktop): left stick moves, right stick looks, A uses, B jumps (or standard mapping), triggers brake and throttle on a vehicle; stick drift under 0.1 ignored; hot-plug works | unit | open |
| A7 | No stuck input | blur, visibilitychange, pagehide, orientation change, pointercancel and lost pointer capture all clear every held key, the stick and the look finger within 1 frame | unit + gate | open |
| A8 | Camera follow | camera yaw/pitch/dist changes are continuous: over a 60 s scripted walk, run and ride the largest frame-to-frame camera jump (position, not a scripted cut) is under 1.0 m and under 20 degrees of aim | gate | open |
| A9 | Camera never under the floor | over the scripted walk, run, ride, doorway and stair run, plus the wall-run fuzz in E5: camera y is at least ground + 0.25 outside, and the camera is never inside a solid box: 0 violations | gate | open |
| A10 | Steering camera (one hand) | in one-hand mode a held sideways push turns the camera at 1.9 rad/s toward that side (like steering a car); straight ahead never turns it; a finger looking overrides it; off in the other modes | unit + gate | open |

## B. Touch controls (iPad)

| id | criterion | pass when | check | status |
|---|---|---|---|---|
| B1 | Floating stick | the stick appears under the left thumb wherever it lands in the left 45% of the screen (bottom 70%); a faint ghost base shows the home spot when idle | gate | open |
| B2 | Two-handed play | one finger on the stick and one on the look area at the same time: he walks and the camera turns; the second touch never cancels the first; a third finger does nothing harmful | gate | open |
| B3 | Left-handed | settings > controls "hands": right (stick left), left (stick right, look left) | gate | open |
| B4 | One-handed | settings > controls "one hand": the stick opens under the right thumb (right 60% of the screen, lower 65%), the camera steers (A10), and every control a player needs (interact, jump, map, pause) is within 330 px of the lower corner of the screen | gate | open |
| B5 | Interact button | when a prompt is up (E, go in, ride, buy, sit) a 64 px round button sits next to the jump button; one tap does it; verb names are in the button; every prompt verb is a tap target | gate | open |
| B6 | Tap the world | a short tap on a door, vehicle, person or shop in view uses it (existing), now with a ring at the tap point as feedback | gate | open |
| B7 | Tap targets | every interactive element on screen in touch play (buttons, pills, links, map controls, settings controls, prompt buttons) is at least 44x44 CSS px, with at least 8 px between neighbours | gate | open |
| B8 | Browser gestures off | no page scroll, no pinch-zoom of the page, no double-tap zoom, no text selection, no long-press callout, no context menu, no pull-to-refresh; `touch-action: none` on the canvas and every touch control; gesturestart prevented | gate | open |
| B9 | Press feedback | every touch button shows its pressed state on the same frame as the touch | gate | open |
| B10 | Pause | a pause button (top right, 44 px) opens a menu: resume, settings, controls help, "stuck? take me out", sound | gate | open |

## C. HUD, menus and prompts at iPad sizes

| id | criterion | pass when | check | status |
|---|---|---|---|---|
| C1 | HUD fits | at every iPad size and both orientations, with the safe area on and every HUD piece up (place, clock, wallet, errand, needs, satchel, minimap, guide, person card, prompt, toast, stick, buttons): 0 overlaps, 0 pieces outside the safe area | gate | open |
| C2 | Text size | all HUD and menu text is at least 12 CSS px on touch (prompts and buttons at least 14) | gate | open |
| C3 | Contrast | text against its own background is at least 4.5:1 (WCAG AA) for every HUD and menu text node | gate | open |
| C4 | Menus fit | map, shop, person card, moves card, reading card, settings, pause: each opens fully inside the safe area at every size, scrolls inside itself if tall, closes with a 44 px control, and the stick stays usable (or the game is paused) | gate | open |
| C5 | Prompts by input | keyboard shows key caps, touch shows buttons, gamepad shows pad glyphs; switching input mid-game switches the hints within 1 s | gate | open |
| C6 | Orientation | rotating while playing relayouts with no overlap and no lost input; the stick and look finger are released | gate | open |

## D. Speed and load on an iPad-class profile

| id | criterion | pass when | check | status |
|---|---|---|---|---|
| D1 | Load time | from navigation to the first playable frame (the enter/curtain gone, input live) at most 20 s on the runner, cold cache; of which the first picture is shown within 3 s | perf | open |
| D2 | Frame rate | walking, standing and driving, each 30 s: median at least 30 fps and the 5th-percentile frame under 50 ms, at the iPad profile (2x CPU slowdown), with the game's own pixel-ratio governor allowed to act | perf | open |
| D3 | No hitches | during a 2 min walk through streaming chunks: 0 frames over 200 ms, at most 3 over 100 ms | perf | open |
| D4 | Memory | JS heap under 600 MB after 3 min of play; GPU textures + geometries counted by `renderer.info` stay flat (under 10% growth over the last minute) | perf | open |
| D5 | Context loss | a lost WebGL context (iPad Safari does this when the tab is backgrounded) comes back by itself: the game keeps going without a reload | gate | open |
| D6 | Input under load | touch-to-motion at the iPad profile is no more than 3 frames | perf | open |

## E. Gameplay checklist

| id | criterion | pass when | check | status |
|---|---|---|---|---|
| E1 | Onboarding | a fresh profile sees one short card for its input (touch or keys or pad), dismissable by a tap or any key; then the first walk, look and use each give one hint, shown once, saved; nothing blocks the controls | gate | open |
| E2 | Every verb by touch | each verb in the use set (door, ride, sit, buy, read, pick up, eat, drink, wave, dance, kick, crawl, map) is done with taps only (prompt button, tap on world, or moves card) and changes the state it should | gate | open |
| E3 | Feedback | every verb gives a visible change (toast, prompt change or animation state) and a sound event within 300 ms of game time | gate | open |
| E4 | No softlocks | a fuzz bot (random keys, taps, menus, doors, vehicles) for 5 minutes of game time in 3 places: after it, with all menus closed, he can still move 3 m in 5 s; every menu closes on Esc, on a tap outside, and by pause > resume | gate | open |
| E5 | No wall escapes | wall-run fuzz: from 40 starts, run, jump and crawl into building faces, fences, water, and the town edge for 20 s each: 0 times he ends inside a solid, below ground by more than 0.5 m, or outside the world edge | gate | open |
| E6 | Recovery | "stuck? take me out" (pause menu) and an auto rescue after 6 s of held input with no movement in a bad spot: put him on the nearest free ground (rings of 50 cm), camera cut; 0 failures from 30 spots inside solids (free ground within 15 m) and one in the sea (dry ground within 150 m) | gate | open |
| E7 | Vehicles | get on and off every vehicle kind by touch; steering and brake work with the stick and the brake button; the camera never ends under the road | gate | open |
| E8 | Errors | 0 page errors and 0 console errors over every gate run | gate | open |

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

(filled in as rows pass)
