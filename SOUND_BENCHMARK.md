# SOUND_BENCHMARK: the scoreboard for the resampled sound language

Goal (Naman, 2026-12): richer sound by **resampling recordings into a large procedural sound language**, with a distinct ambient
texture for every kind of room and building, held to a professional AAA+ bar. Every criterion below is an automated test with a
number and a threshold. Nothing is "done" until its row says PASS.

```
cd site
python3 tools/resample/fetch.py        # more CC0 recordings from Freesound (licence checked on each sound's page)
python3 tools/resample/slicer.py       # cut, sharpen, tag and pack the slice banks into public/media/slices/
node tests/sound/calibrate.mjs         # land every place on its loudness target (writes src/sound/levels.js)
node tests/sound-bench.mjs --write     # run every criterion in headless Chromium and refresh the table below
node tests/sound-bench.mjs --only=B1,C2 --full
```

## Scoreboard

<!-- scoreboard:start -->
**24 / 26 criteria pass** (last run 2026-12-12T01:58Z)

| ID | Criterion | Threshold | Measured | Status |
|---|---|---|---|---|
| A1 | Every room and building has a texture | 100 % | 89/89 | PASS |
| A2 | Size of the sound language | >= 900 slices, >= 200 sources, >= 18 materials | 1009 / 308 / 48 | PASS |
| A3 | Every slice is tagged | 100 % | 1009/1009 | PASS |
| A4 | Licences and credits | 100 % | 308/308 | PASS |
| B1 | Each room differs from its neighbours | all >= 2.6, neighbours >= 3.4 | 2.49 / 4.36 | FAIL |
| B2 | No audible loop repeat | granular < 0.5, control > 0.8 | 0.21 vs 0.93 | PASS |
| B3 | Time of day changes every place | >= 80 % differ by >= 1.8 | 93 % | PASS |
| B4 | Bed levels sit on their targets | within 4 LU | 2.1 LU | PASS |
| C1 | No two consecutive hits identical; many variants | 0 equal; >= 12 slice sets; correlation < 0.97 | 0 / 13 / 0.92 | PASS |
| C2 | Mass drives the sound | centroid <= -0.7, decay >= 0.6, level >= 0.8 | -0.93 / 0.86 / 1.00 | PASS |
| C3 | Speed drives the sound | level range >= 12 dB, centroid >= 0.6 | 20.7 dB / 0.82 | PASS |
| C4 | Materials are told apart | >= 70 % | 76 % | PASS |
| C5 | Steps are heel and toe, per surface | 7 of 7 surfaces | 7/7 | PASS |
| C6 | Contact vocabulary | >= 12 kinds, >= 20 materials | 12 / 22 | PASS |
| D1 | Wind: gusts, speed, no loop | >= 12 dB, std >= 2 dB, repeat < 0.5 | 36.0 dB / 3.0 / 0.15 | PASS |
| D2 | Rain: density follows intensity, no loop | >= 10 dB, drops x3, repeat < 0.5 | 13.7 dB / x3.1 / 0.10 | PASS |
| D3 | Thunder rolls and darkens with distance | far low-share >= near, tail >= 3 s | 0.90 -> 0.95 | PASS |
| D4 | Deterministic by seed, different by seed | identical (< 0.01 dB), other seed >= 0.8 | 0.000 dB / 3.29 | PASS |
| E1 | The mix never clips | peak <= -1.0 dBFS, 0 clipped | -3.78 dBFS / 0 | PASS |
| E2 | Voice limit holds and keeps what matters | peak <= limit (set to 12), 0 doors dropped, steals > 0 | 12/12 / 0 / 108 | PASS |
| E3 | Loudness sits in a game-mix range | LUFS in [-30, -18], peak <= -1 dBFS | -22.9 LUFS / -5.3 | PASS |
| F1 | CPU: renders faster than real time | typical >= 4x, worst >= 2x | 2.6x / 1.6x | FAIL |
| F2 | Download and memory budget | total <= 6 MB, bank <= 1.2 MB, place <= 2.6 MB, decoded <= 60 MB | 4.10 / 0.94 / 2.55 MB / 56 MB | PASS |
| G1 | A new sound type is one data entry | audible, distance >= 2.6, plan has parts | 11.92 / 3 | PASS |
| G2 | Every feature has a URL switch that works | 7 of 7 | 7/7 | PASS |
| G3 | Switches parse and fall back | all cases right | ok | PASS |
<!-- scoreboard:end -->

## How the language is built

**Offline** (`site/tools/resample/`): `fetch.py` pulls CC0 recordings (search with the CC0 licence filter, then the sound's own page
must say Creative Commons 0 before it is kept; licence, page and author go to `sources/freesound.json`). `slicer.py` cuts every
source (the 95 Freesound loops and one-shots already in the game, the Kenney and Infinite foley, and the new downloads) into:
**transient** slices at onsets (spectral flux, then a transient shaper sharpens the attack), **tail** slices (the body under another
hit's attack), **grains** (steady 0.25-0.7 s), **long** stretches (1.5-3 s) and **tonal** slices (with f0). Each slice is tagged by
character, material, centroid, flatness, level, attack, decay, f0 and bright/dark, and packed into ten banks (one mp3 + one table each).

**Runtime** (`site/src/sound/`): `bank.js` loads banks and finds slices; `beds.js` is the granular bed (grains with a random or scanning
offset, pitch spread, reversal, pan, filter, echo taps; every level, density and filter on its own random walk, every layer following the
hour); `contact.js` builds a contact sound from a kind, two materials, a mass and a speed (`materials.js` is the data); `weather.js` is
wind, rain and thunder; `voices.js` is the voice limit and the master chain (compressor, soft clip, ceiling); `recipes.js` has one entry
per place; `flags.js` has the URL switches. Infinite's technology is used where it fits: Resonator Bank and Metallic (the ring of a struck
body), Wind, Field Synth (mains hum, blade beat), Audio Filter, EQ and Drive, as Web Audio graphs. Credit line in code and credits:
Infinite, by Naman Soni (n1m21n), https://infinitedevices.org.

URL switches (default on): `?snd=0` all off, or per part `?grain=0 ?contact=0 ?weather=0 ?tod=0 ?verb=0 ?mix=0`, `?voices=N`, `?sndseed=N`.
With a part off the game's own sound carries on.

**Adding a sound type is one data entry**: a place or building kind is one object in `recipes.js`; a material or a kind of contact is one object
in `materials.js`. G1 proves it with a new room, material and contact kind added as data only.

## Criteria

| Group | What it demands |
|---|---|
| A Language | every place has a recipe; >= 1000 tagged slices from >= 250 sources and >= 18 materials; every slice tagged; every source CC0 or our own and credited |
| B Rooms | each room differs from its neighbours (measured: band spectrum, onset rate, modulation); no audible loop repeat (granular beds vs the recorded loop as control); time of day changes every place; every bed on its LUFS target |
| C Contact | no two consecutive identical hits, >= 12 slice sets per sound; mass, speed and material drive level, pitch/brightness and decay; steps have heel and toe on every surface |
| D Weather | wind with gusts, speed and no loop; rain whose density follows intensity; thunder that rolls and darkens with distance; same seed same sound |
| E Mix | never clips (worst scene <= -1 dBFS); voice limit holds and keeps doors over rustles; a typical scene sits in the game loudness range |
| F Cost | renders faster than real time; download and decoded memory inside budget |
| G Extension | a new sound type is data only; every URL switch works |

## References (what the numbers are compared with)

Measured, from sources checked on 2026-12-11:

- **Loudness**: console games target -24 LUFS integrated (+-2 LU), portable/handheld -18 LUFS, max true peak -1 dBTP: Audiokinetic,
  [Mastering a Game with Wwise, part 1](https://audiokinetic.com/en/mastering-a-game-with-wwise-part1); the same figures are in
  [ITU-R BS.2434](https://www.itu.int/dms_pub/itu-r/opb/rep/R-REP-BS.2434-2018-PDF-E.pdf). E1 and E3 use the -1 dBFS ceiling and a mix range around these.
- **No repeats**: Wwise's Random/Shuffle container with "Avoid repeating last N played" is the standard tool; a typical footstep set in
  community setups is 15 variations avoiding the last 10 ([Audiokinetic Q&A](https://www.audiokinetic.com/qa/1668/avoid-repeating-individual-asset-at-global-level)).
  C1 asks for >= 12 slice sets and no consecutive repeat, and the slices combine (hit + tail + pitch), so the variants multiply instead of being 15 files.
- **Rooms and portals**: Wwise Spatial Audio; GTA V and RDR2 interiors are the bar for the street-to-room shift (see `research/open-world/18-room-acoustics.md`).
  The room bus there carries the reverb; these textures are the dry content that goes into it.

Stated design practice in shipped games, not measured by us and not verified against their audio: surface-dependent footsteps layered from
shoe and ground, procedural wind driven by gusts, and ambience built from short elements scattered at random rather than long loops. Our B2
test is the measurable form of the last one: the old recorded loop scores about 1.0, the granular beds must stay under 0.5. The repeat score is the mean similarity (mean-removed, blurred mel frames) along the best lag over at least 40 s of overlap; a loop scores about 0.93, the granular beds about 0.2.

## Not done yet / open

- Not heard by a person: the criteria are numbers. A blind listen of each room pair is still Naman's.
- Not measured on a real iPad or phone; F1 is software rendering in headless Chromium.
- Merging into the live game (`src/open/audio.js`) is behind the same switches; see the Handover notes at the end of this file.

## Handover

- **Hooks in the game.** `site/src/open/audio.js` gets six one-line hooks (import, `rsm` variable, `attachResample(...)` after `tex = texture()`,
  `rsm?.tick(s)`, a step branch, `rsm?.fx(...)` at the start of fx) and the legacy beds drop to 0.3 while the granular bed runs. All the rest is in
  new files: `site/src/open/audio-resample.js`, `site/src/sound/*`, `site/tools/resample/*`, `site/tests/sound/*`, `site/public/media/slices/*`.
  The page itself has not been run in a browser; the lab (OfflineAudioContext in headless Chromium) is what was measured.
- **Switches.** `?snd=0` all off; `?grain=0 ?contact=0 ?weather=0 ?tod=0 ?verb=0 ?mix=0` one off; `?voices=N` (4..128); `?sndseed=N`.
- **Adding a sound.** A room is one entry in `recipes.js`, a material one entry in `materials.js`, a contact kind one entry in `KINDS`
  (G1 proves it with no code). New recordings: add to `tools/resample/sources/*.json`, run `tools/resample/fetch.py` then `slicer.py`.
- **Re-calibrate** after changing a recipe: `node tests/sound/calibrate.mjs --only=name`, then `node tests/sound-bench.mjs --write`.
- **Infinite.** The Infinite tools were not reachable from this session, so Field Synth, Resonator Bank, Metallic, Wind, Filter, Drive are native
  Web Audio versions of the same ideas in `src/sound/dsp.js`, credited in the files.
- **Autocompact.** Naman asked for autocompact at 250k tokens; no setting for it was reachable from here, so it is not set.
- **Open.** Timing of F1 varies by about 10 % between runs; blind listening is still Naman's; `node tests/sound/tour.mjs` renders an audio tour
  (`build-cache/sound/tour.wav`) to listen through.
