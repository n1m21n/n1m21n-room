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
not run yet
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
test is the measurable form of the last one: the old recorded loop scores about 1.0, the granular beds must stay under 0.62.

## Not done yet / open

- Not heard by a person: the criteria are numbers. A blind listen of each room pair is still Naman's.
- Not measured on a real iPad or phone; F1 is software rendering in headless Chromium.
- Merging into the live game (`src/open/audio.js`) is behind the same switches; see `HANDOVER` notes at the end of this file.
