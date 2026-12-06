# 18 · Room acoustics: every space sounds like its size and its materials

Owner, 2026-12-06 (voice): the sound should follow the space and depth of the room. Use Infinite's convolution
reverb, so some sounds ring, some are harsh and some are dulled by the room's size and materials. Plan it now and
build it after the town hall. Infinite's sample generator, pad generator and audio effects may be used wherever they fit.

**One line:** each room, street and open place gets a reverb designed from its real size and surfaces, with
Infinite's Convolution Reverb design ported to the web. Sounds pick up the room they are in and are heard through
doors and walls from the rooms next door.

**Part of the architecture, not added after** (owner, 2026-12-06): acoustics is now part of pillar 5 in
`17-quality-pillars.md`. Every spec card lists each of its rooms and outdoor spaces with size, surface materials, the
solver's RT60 and the reference range, and the kit declares those same rooms to the engine. Materials are picked for
the look and the sound together: a terrazzo foyer is chosen knowing it will ring. The town plan does the same for
the streets: each road kind's width, facade height and facing material are fixed in the plan, and the street's sound
comes from them. The buildings already built (the town hall) get their acoustics rows added to their cards when their rooms are declared (step 3 below).

## What we have today (read 2026-12-06)

- `site/src/spatial.js` ports Infinite's BinauralKernel: ITD, head shadow, air absorption, a per-source occlusion
  lowpass and Doppler. Every source sends to **one shared reverb**, a 2.2 s decaying-noise impulse at a fixed level.
  It sounds the same in a bathroom, the auditorium and the open square.
- `site/src/open/audio.js` has synth beds, recorded CC0 places (`/media/amb`, `places.json`) on an outside bus
  and an inside bus, footsteps per surface, shop speakers muffled through doors, and a per-place micro texture.
- The recorded beds (cafe, street, market) already **carry their own room**. Adding reverb to them would double it.
  The designed room belongs on the dry sounds: steps, doors, voices, hits, speakers, the hero's actions, and
  anything Infinite renders dry.

## Infinite's technology this uses

| Need | Infinite source | How we use it |
|---|---|---|
| Room reverb | `src/audio/dsp/ConvolutionKernel.cpp`, `DesignImpulse`: a shoebox from size and shape, wall absorption from the decay by Eyring's formula, image-source early reflections (Allen & Berkley), a Gaussian late field (Moorer), per-band decay from material and air (Kuttruff) | Ported line for line to `site/src/world/acoustics.js`, like the BinauralKernel port. The browser's ConvolverNode runs it. The design is deterministic (fixed RNG seeds), so the same room always gives the same impulse |
| Parity | `wasm/parity_dump.js` (the web build designs impulses inline) | A test renders Infinite's impulse and ours for the same design and compares them. No local app builds |
| Room tone and practice sounds | Field Synth, Audio Filter, EQ, Resonator Bank, Metallic, Wind, String | Rendered **dry** through the infinite MCP tools (headless) to `/media/amb`: ceiling-fan whirr, tube-light hum (100 Hz), the school's tabla and harmonium practice, the stage show |
| Pads and loops | Generate Samples (Part = pads / plucks / percussion, a seed, -14 LUFS loops) | Only where a speaker is really playing music in the world (a radio, a stage rehearsal), never as background score. Each new use needs the owner's yes |
| Grit and wear | Drive, Bitcrush, Audio Filter | Old PA horn at the hall, a transistor radio in a home, the tannoy at the bus stand |

Credit line in code and credits: Infinite, by Naman Soni (n1m21n), https://infinitedevices.org.

## How it works

1. **Materials table** (`acoustics.js`): absorption per octave band (125 Hz–4 kHz) for concrete, brick, plaster,
   terrazzo, glass, wood floor, carpet, durrie, curtain, upholstered seat (empty / with a person), people standing,
   soil and grass. An open doorway or window counts as fully absorbing.
2. **Room solver**: dimensions + surfaces (+ openings, furniture, people) → RT60 per band (Sabine; Eyring when the
   average absorption is above 0.2) → Infinite's design: `size` from the longest side, `shape` from the proportions,
   `material` from how fast the highs die against the mids, `decay` = mid RT60, `spread` 1. Sizes are never
   picked by ear: the room's numbers decide.
3. **Rooms in the world**, declared like `userData.lights`:
   - kits push `userData.rooms = [{ box, dims, surfaces, openings }]` (the town hall: auditorium, stage, foyer,
     school rooms, office);
   - lot interiors get theirs from the interior builder (the room's rect and height, the fit's floor and furniture);
   - outside, zones by street kind: a gali (walls about 3 m apart: flutter, a 17 ms bounce), the main street (a
     slapback off facades 15–20 m apart), the square (a late echo off the town hall's front), fields and beach (no
     walls, only the ground bounce).
4. **Engine** (`spatial.js`): the one fixed reverb becomes a room bus with two convolvers that crossfade over
   0.4 s when the listener moves into another room. Sends are per source: dry sources send fully, recorded beds
   send nothing.
5. **Portals** (stage 2, after Wwise's rooms and portals): a source in another room is heard through the nearest
   open door or window. Its dry sound comes from the opening (bent round the frame, so darker), and its own room's
   reverb comes out of the opening too. A shut door blocks most of it, an open one little. This replaces the
   one-number occlusion where a portal exists.
6. **Harsh, soft, dull**: the impulse's per-band decay makes tiled and concrete rooms bright and ringing, and
   curtained or carpeted rooms dull and short. Footsteps already change by surface; their echo now follows the room.
7. **Time and state**: people absorb. A full house on show night is drier than the empty hall, and a crowded
   market drier than a dawn one. Doors opening and shutting change the portal level. Rain adds its own bed (already
   there), and wet ground does not change the reverb.

## Targets (each must land inside its reference range; measured from our own impulses)

| Space | Size | Target RT60 (mid) | Reference |
|---|---|---|---|
| Town hall auditorium, empty | 24 × 20 × 11 m | 1.2–1.5 s | music: 1.0–1.5 s for chamber/solo (NRC Canada CBD-92) |
| Same, full house | | 0.9–1.2 s | speech: "about one second or less" (CBD-92) |
| Foyer | 22 × 6 × 5 m, terrazzo, glass | 1.5–2.5 s, bright | a hard, lively hall: the solver's own number, checked by ear |
| School practice room | 6 × 8 × 3.6 m | 0.6–0.9 s | classrooms under 283 m³: at most 0.6 s (ANSI/ASA S12.60); bare brick runs a little longer |
| Home room, furnished | about 4 × 4 × 3 m | 0.4–0.5 s | furnished domestic rooms |
| Shop | lot size | 0.5–0.8 s | goods on shelves absorb |
| Gali | 3 m between walls | flutter, about 17 ms bounces, short tail | two parallel walls 3 m apart |
| Square | about 60 m to the hall front | a slap echo near 0.35 s | the hall's facade |
| Fields, beach | open | no tail | |

Absorption values from the Sengpiel and pyroomacoustics tables: concrete about 0.02 and unglazed brick 0.03 at
500 Hz, carpet on concrete 0.14–0.21, empty fabric seats about 0.80, heavy curtain about 0.5.

## Order of work (each step ends with a proof in `build-cache/review/fundamentals/`)

1. **Port and parity**: `acoustics.js` `designImpulse()` + `tests/acoustics.mjs`. Our impulse matches Infinite's for
   5 designs; RT60 measured by Schroeder integration is within 5 % of the asked decay.
2. **Materials and solver**: the table above computed for every target space, checked against its reference range.
3. **Room bus**: two crossfading convolvers in `spatial.js`, per-source sends (dry 1, recorded 0), and outdoor zones by
   street kind. The town hall's rooms are declared first.
4. **Interiors**: lots and shops get rooms from the interior builder.
5. **Portals**: doors and windows carry sound and reverb between rooms; this replaces the flat occlusion there.
6. **Content from Infinite**: dry room tone (fan, tube hum), the school's practice sounds and the stage show, each
   rendered dry so the room adds the space. Every new sound goes in `sound-list.md` for approval first.
7. **Performance and tablet**: impulses designed off the frame in an idle callback and cached (at most 8). Two
   convolvers live, impulses capped at 3 s. Measured on the tablet tier (Safari).

**Proof for the ear**: an offline render (OfflineAudioContext, headless, no screen capture) of the same scripted
walk with room sound off and on: the square → the hall steps → foyer → auditorium → school → a gali → a home.
Footsteps, a door and a clap at each stop. Delivered as one short video (a still per stop, with the audio) plus one
sheet: each space's impulse envelope and RT60 beside its reference range.

## Pillars (plan score, 0–3)

| # | Pillar | Plan | Evidence |
|---|---|---|---|
| 1 | Dimensions | 3 | every room's reverb comes from its real size and surfaces, nothing set by ear |
| 2 | Location | 3 | every space kind covered: hall rooms, homes, shops, gali, main street, square, open land |
| 3 | Look | n/a | sound only; the settings row is under 17 |
| 4 | Interaction | 2 | doors change what you hear through them; the hero's steps, claps and door sounds take the room. A clap/shout action would be new work |
| 5 | Sound | 3 | the pillar itself: room, harshness, dullness, through-wall sound, all from one model |
| 6 | Society | n/a | no needs, prices or jobs |
| 7 | Seeds | 3 | impulses are deterministic per design; rooms come from seeded buildings, so the same town sounds the same |
| 8 | Time/state | 3 | audience absorption on show nights, door states, crowd size |
| 9 | Life | 2 | crowds change absorption; the sim people's own voices and actions are not in the mix yet |
| 10 | Systems | 3 | kits declare rooms like lights; the interior builder feeds rooms; the existing buses, speakers, occlusion and settings carry on |
| 11 | Collision | n/a | no bodies; portals use door positions, not S3 |
| 12 | Performance | 2 | the budget is planned (2 convolvers, a 3 s cap, cached designs, off-frame); the Safari tablet cost is unmeasured until step 7 |
| 13 | Readability | 3 | the blind test: from the audio alone, can you tell foyer from auditorium from gali? |
| 14 | Meaning | 3 | the town's places differ by how they hold sound: the echo of the hall, the hush of a home, the clatter of the gali |
| 15 | Edge cases | 2 | the list below; each needs its test |
| 16 | References | 3 | ANSI/ASA S12.60, NRC CBD-92, absorption tables, Wwise rooms and portals, Infinite's own kernel |
| 17 | UI/UX | 2 | a "room sound" switch next to the existing spatial mode setting, the same on laptop and iPad; headphones vs speakers already handled |

Plan average 2.64 over 14 scored pillars, none under 2. It may be built once the owner says yes.

## Built (2026-12-06, branch world/acoustics)

What is in: the DesignImpulse port (parity −67 to −80 dB), the solver, the room bus (2 crossfading convolvers, a worker,
8 cached), rooms for the hall, the school, homes, shops, every street kind and open land, portals at the hall's and
school's doors, two Infinite room tones (hall air with mains hum, school fan with tube buzz) and how much each room's
walls dull the street, and a "room sound: real / plain" switch in the world's sound settings.

Proof: `build-cache/review/fundamentals/acoustics-proof.jpg` (each space's decay against its target, all 8 inside,
and the walk off beside on) and `build-cache/acoustics/walk_ab.wav` (each space off then on).
`node tests/acoustics-walk.mjs && python3 tools/acoustics_sheet.py` makes both.

| # | Pillar | Built | Evidence |
|---|---|---|---|
| 1 | Dimensions | 3 | measured RT60 inside the target for all 8 walk spaces |
| 2 | Location | 3 | hall, school, home, shop, gali, lane, main street, square, fields |
| 4 | Interaction | 2 | portals blend rooms at doors; steps and bells take the room |
| 5 | Sound | 3 | one model for room, dullness through walls and room tone; room tones in `sound-list.md`; off/on clip `walk_ab.wav` |
| 7 | Seeds | 3 | impulses deterministic per design key |
| 8 | Time/state | 2 | rooms follow where he is live; show-night audience absorption waits for town-hall step 5 |
| 9 | Life | 2 | as planned |
| 10 | Systems | 3 | kits declare boxes and portals; interiors and streets resolve without new code per place |
| 12 | Performance | 2 | `tests/acoustics-perf.mjs`, audio thread on this Mac: old reverb 3.0 %, one room 2.5 %, the worst doorway (foyer and house) 4.1 %; tails cut at −60 dB and the idle convolver unplugged. Impulse designed in 90 ms (390 ms at 4x throttle) in the worker. A tablet taken as 3x slower: 12 %. Not measured on a real iPad. Glitch run: the same 2 failures (jungle chunk hitches, 0.39 % pixel flicker) on the build before acoustics, so not ours |
| 13 | Readability | 2 | decays differ by 0.4–2 s between spaces; the owner's blind listen is still to come |
| 14 | Meaning | 3 | the square's 0.35 s echo off the hall front, the gali's flutter, the hush of a home |
| 15 | Edge cases | 2 | doorway, teleport, open land, the settings switch and a slow design are handled; the show-through-the-doors case waits for the show and door states (town-hall step 5); the tone lingers ~3.5 s after leaving |
| 16 | References | 3 | as planned |
| 17 | UI/UX | 2 | `acoustics-ui.jpg`: the switch on laptop and on a 375 px touch screen; every settings switch is now 44 px tall on touch and the 3-way switch no longer clips on phones. Not tried on a real iPad |

Built average 2.50 (35 / 14) over 14 scored pillars, none under 2: passes, with no margin. Reviewed a second time on
2026-12-06 against each pillar's proof column; the gaps found then (no frame numbers, no laptop/touch shot, room tones
missing from the sound list, touch targets 25 px) were fixed before this score.

## Edge cases

| Case | What happens |
|---|---|
| Standing in a doorway | both rooms mixed by how far through the door he is (no hard switch) |
| Teleport or fast travel | the new room's impulse is designed before the crossfade; until it's ready the old one holds |
| Very small room (a toilet, a lift) | bright, very short; the shortest impulse is 0.15 s |
| Huge open space | no convolver, only the ground bounce: costs nothing |
| A recorded bed that already has a room | no send (marked wet in `places.json`) |
| Settings "spatial off" | the room still applies, in mono-compatible stereo |
| Tablet slow to design an impulse | the design runs in idle time; the fallback is the current generic reverb |
| A show in the hall while he's outside | heard through the open foyer doors (portal), muffled when they shut |

## Game references

- Wwise Spatial Audio, rooms and portals (Audiokinetic): a portal "takes the shape of an oriented bounding box".
  Geometry drives the early part of the sound, a reverb bus the late part.
- GTA V and RDR2 interiors: the shift in reverb as you step from street to saloon is the bar for pillar 3 of the ear.

Sources: [ANSI/ASA S12.60 summary (Armstrong)](https://www.armstrong.com/en-us/articles/classroom-acoustics-ansi-standard.html) ·
[NRC CBD-92](https://web.mit.edu/parmstr/Public/NRCan/CanBldgDigests/cbd092_e.html) ·
[Sengpiel absorption table](https://sengpielaudio.com/calculator-RT60Coeff.htm) ·
[pyroomacoustics materials](https://pyroomacoustics.readthedocs.io/en/stable/pyroomacoustics.materials.database.html) ·
[Wwise rooms and portals](https://audiokinetic.com/en/blog/rooms-and-portals-with-wwise-spatial-audio)
