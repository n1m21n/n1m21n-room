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
<!-- scoreboard:end -->
