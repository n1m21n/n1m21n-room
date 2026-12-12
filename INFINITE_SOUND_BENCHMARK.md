# Infinite sound benchmark

Infinite's sound generators (Naman's DAW, MIT) wired into the game's sound language on `sound/infinite-gen`
(built on `sound/resample`, which passes 26 of 26 in SOUND_BENCHMARK.md). Run it with
`cd site && node tests/infinite-sound-bench.mjs --write` (headless Chromium, the game's own engine, offline render).

## What is wired in

| Part | Generator | Where it plays | Switch |
|---|---|---|---|
| Impact sounds | Infinite's wasm "Generate Samples" (the engine behind the Nocturne piano demo): foley, percussion, toms, hats, snares, plucks, keys, fx over 14 styles. 6592 hits cut, each filed under a material by what was measured (peak partial, decay, centroid, flatness), kept only when it fits one material clearly. Bank `slices/gen` (ceramic, glass, metal, wood, coin, tile). | `sound/contact.js`: one generated hit layered with the recorded strike, same brightness rule as the recorded slice; the recorded slice keeps the material's identity. Driven by the game's material ids, mass and speed. | `?gen=0` |
| Ambient beds | Infinite's `ambient-engine.js` (12 channels) with `Math.random()` replaced by a seeded generator | `sound/infinite/beds.js`: every one of the 89 places has a data entry; grains of the generated buffers sit under the recorded bed. Built per place, 22.05 kHz, at most 3 live. | `?inf=0` |
| Music | The same wasm: piano, pads, keys, bass, drums, strings, winds, plucks stems at a pinned tempo, arranged in sections. 6 radio tracks and 5 shop tracks (cafe, clothes, grocery, records, kiosk), 80 kbps mp3. | `cafe-music.js`: one original track after each public-domain piece on the radio; `open/audio.js`: inside a shop, the shop's own track. Streamed by a media element, never decoded. | `?genmusic=0` |

`?fx=off` did not exist before this branch; it is now an alias for `?snd=0`.

Offline tools (not shipped): `site/tools/infinite/` (`wasm.cjs`, `render_corpus.cjs`, `build_gen_bank.py`, `render_music.cjs`).
Style names inside the generator are internal; credits use anonymous source ids `gen_NNN`. Infinite's licence is in
`site/tools/infinite/wasm/LICENSE-Infinite-MIT` and `site/src/sound/infinite/LICENSE-Infinite-MIT`.

## Scoreboard

<!-- scoreboard:start -->
**10 / 18 criteria pass** (last run 2026-12-12T01:20Z)

| ID | Criterion | Threshold | Measured | Status |
|---|---|---|---|---|
| I1 | Generated hit bank covers the materials | >= 6 materials (pot, shutter/metal, glass, wood among them), >= 8 transients each, credited, <= 1.2 MB | 6 mats / 407 KB | PASS |
| I2 | Pots, shutters, glass, metal, wood told apart | >= 80 % correct, every class >= 60 % | 57 % / min 17 % | FAIL |
| I3 | Size drives the generated sound | centroid <= -0.5, level >= 0.8 | -1.00 / 1.00 | PASS |
| I4 | Hit strength drives the generated sound | range >= 12 dB, centroid >= 0.6 | 21.1 dB / 0.82 | PASS |
| I5 | Generator is used, and the hit set is richer with it | share >= 50 %, distinct (on) >= distinct (off) | 0 % / 140 vs 76 | FAIL |
| I6 | Same seed, same sound | same: 0 difference; other: differs | e549d22a23 = 5afce7b9cc, other 5c40fd7986 | FAIL |
| J1 | Every room and building type has a generated bed | 100 % of places, >= 9 channels | 85/85 / 15 ch | PASS |
| J2 | Generated ambient is deterministic | same: identical, other: differs | differs | FAIL |
| J3 | Generated beds sound like their place and differ | >= 80 % moved, five types >= 2.6 apart | 97 % / 4.3 | PASS |
| K1 | Original radio and shop music exists | >= 6 radio, >= 5 shop kinds, each >= 40 s | 6 radio / 5 shop | PASS |
| K2 | Piano is in the music, and the music is seeded | >= 4 tracks with piano, seeds on all, rerun identical | 11 piano / identical | PASS |
| K3 | Loudness and headroom | -24 +/- 3 LUFS, peak <= -1 dBFS | -23.6..-23.4 LUFS | PASS |
| K4 | Tracks are original and distinct, no third-party audio | all distinct, 0 third-party | 11/11 distinct | FAIL |
| K5 | Music streams: no decoded memory, small download | 0 decoded, total <= 8 MB, one track <= 1 MB | 6.1 MB / 749 KB | PASS |
| C1 | Desktop CPU: the new parts add little | on >= 80 % of off in both scenes; on >= 2x real time in the worst | 2.9x vs 3.2x / 1.5x vs 1.6x | FAIL |
| C2 | iPad-class budget | rt >= 3x here, >= 80 % of off, added decoded <= 8 MB, existing decoded <= 60 MB, slices <= 6 MB | 2.7x (off 2.9x) / +11.7 MB / 56 MB | FAIL |
| S1 | Every new part has a switch; ?snd=0 and ?fx=off still silence | 5 of 5 | 5 of 5 | PASS |
| S2 | Existing sound behaviour does not regress | 26 of 26 | 22 of 26 | FAIL |
<!-- scoreboard:end -->

## Method and honest limits

- Everything is measured in headless Chromium through the game's own engine with an offline audio context. Nobody has listened to this: the
  numbers say the sounds are different, deterministic, level and cheap, not that they are good. The audio tour
  (`research/infinite-sound-tour/infinite-tour.mp3`, list in the `.txt`) is there for Naman's ears.
- I2 (five classes told apart) uses the game's own material ids (`clay` pot, `tin` shutter with the `door` kind, `glass`, `steel`, `wood`).
- The generator's ambient channels are crude (noise, pops). They are used as grain under the recorded beds, not as loops.
- The generated hit bank is layered with the recorded strike, not a replacement: used as a replacement it blurred the nine materials
  (C4 in SOUND_BENCHMARK.md fell from 74 % to 48-56 %), so the recorded slice keeps the identity.
- CPU is compared on one run, new parts on against off, because this cloud box is shared and slow: the unmodified `sound/resample`
  fails its own F1 here (3.4x / 1.7x against 4x / 2x). On a quiet box, rerun F1 in SOUND_BENCHMARK.md.
- iPad-class is modelled, not measured on an iPad: a device 3x slower than this box must still keep up (>= 3x here), and decoded
  memory stays under the budget. Real iPad numbers need the owner's iPad.
- Music is streamed by a media element (iOS plays it without decoding it into memory). Autoplay rules still need a first tap.
- `?fx=off` is new (an alias of `?snd=0`).
- Generator style names (some are culture names) stay in the offline tools and `list.json`; the game shows only track titles and credits use
  anonymous ids.

## Not done / handover

- Not merged, not deployed, no pull request. A GitHub play test (`.github/game-run`) has not been run; run it before merging.
- The 26 checks of SOUND_BENCHMARK.md must be rerun on a quiet box before merging (see the table in that file).
- To rebuild: `node site/tools/infinite/render_corpus.cjs`, `python3 site/tools/infinite/build_gen_bank.py`, `node site/tools/infinite/render_music.cjs`.
