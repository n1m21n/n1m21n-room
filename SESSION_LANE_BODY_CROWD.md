# Session log: shoes, cloth, hands, body parts, city lane, crowd, character creator

Status 2026-12-02. Everything runs locally in the dev preview (`room-vite`, port 5181).
**Nothing is deployed. Nothing is committed.**

Related docs made this session:
- [BODY_POSES.md](BODY_POSES.md): body-part audit, rig, drivers, gaps and rounds.
- [CHARACTER_CREATOR.md](CHARACTER_CREATOR.md): the pedestrian creator in full.

---

## 0. What was asked, in order

| # | Owner's ask | Result |
|---|---|---|
| 1 | Detailed walkable city lane (procedural textures and objects, exteriors only), plus fix the shoes, the cloth tearing and the glitchy hands | Done, in this order: character fixes, then body parts, then lane |
| 2 | "Wrist is not attached… figure out each important body part pose along with the character poses" | Wrists fixed; full body-part audit and 4 rounds of fixes |
| 3 | "Finish the body parts and then city lane" | Done |
| 4 | "Pedestrians are broken… versions of the same character… could be a generator" | Crowd generator built on his rig |
| 5 | "Why do they all have the same hair, eyes and face shape… like games: face shape, jaw shape, eye shape" | Game-style character creator |
| 6 | "Give me all the docs" | This file |

---

## 1. Character fixes: shoes, cloth, hands

All in `tools/build_man.py`. Rebuild the man with:

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python tools/build_man.py
```

It writes `site/public/media/man/man.glb`.

### Shoes (were broken, especially the sole)

They're now high-top sneakers, built from 4 pieces per foot:

| Piece | How it's made |
|---|---|
| Sole | Foot outline (heel, toe, real width curve, outer bulge), extruded 3.4 cm, rim bevelled, toe springs up |
| Upper (`boot.L/R`) | Loft of superellipse sections, subsurf 1 |
| Collar (`boot_collar`) | Ankle tube from 9 to 21.5 cm |
| Laces (`lace`) | 4 red bars (`#E8263F`) up the tongue |

- Weights: sole, upper and laces follow the foot rigidly. The collar blends foot → shin.
- `man.js` got a `lace` look; `outfits.js` lets outfits colour the laces.

### Cloth (tee tore when the arms moved)

- **Cause:** the old weights blended the nearest 2 bones by inverse distance, so cloth ripped at joints.
- **Fix:** a new `weight_fn(ob, rig, fn)` gives explicit, smooth blends.

| Part | Weights |
|---|---|
| Tee | Hips → spine → chest in height bands; shoulder caps go to the new shoulder bones; the hem goes to a new `hem` bone |
| Sleeves | 82–100% upper arm, the rest shoulder, so they stay attached |
| Arms | Upper arm → forearm blend at the elbow |

### Hands (glitchy, wrist detached)

- The palm and each finger and thumb were rebuilt as separate smooth pieces.
- **Wrist gap cause:** subsurf pulls each piece's end inward, so pieces that only touched left a gap.
- **Fix:** the palm root is buried in the forearm with forearm → hand blend weights, the arm is extended slightly, and finger roots go deeper.
- Checked in 20 act stills at full size. (I first claimed "hands clean" from a half-size sheet; the owner was right that they weren't.)

Backup of the man before this: `build-cache/man.before-clothfix.glb`.

---

## 2. Body parts: audit and 4 rounds

The full audit is in [BODY_POSES.md](BODY_POSES.md): every body part × every act and the walk, what drives it, and what's missing.

### Round 1: shoulders

- **Problem:** there was no shoulder (clavicle) bone, so a raised arm pivoted out of the tee and made sleeve "wings".
- **Fix:**
  - New `shoulder.L/R` bones between chest and upper arm.
  - `shrug()` in `acts.js` lifts the shoulder automatically as the hand target rises (up to 0.32).
  - The tee's shoulder caps follow the shoulder bones.
  - Sax left hand moved onto the upper keys (`acts.js`, `instruments/props.js`).
- Backups: `build-cache/build_man.before-shoulder.py`, `build-cache/man.before-shoulder.glb`.

### Round 2: walk polish (`player.js`)

| Added | What it does |
|---|---|
| Heel strike | Foot lands heel first, toe lifts on the swing |
| Wrist lag | Hands trail the arm swing |
| Hip roll and drop | Pelvis rolls with each step |
| Body bob | Lowest when the legs are apart |
| Start / stop lean | Leans into speed-ups, back on stops |
| Head steadying | Head counter-rotates so it stays level |

### Round 3: follow-through and blink

- **Hair and tee hem now spring:**
  - New `hair` and `hem` bones.
  - New `site/src/secondary.js`: a damped spring per bone, driven by how fast the bone moves. It swings on stops and turns and resets on teleports.
  - Backups: `build-cache/build_man.before-spring.py`, `build-cache/man.before-spring.glb`.
- **Blink:**
  - The toon shader (`look.js`) swaps in the closed-lid band of the face every 2.5–6 s, sometimes twice, for 0.12 s.
  - No blink while sleeping, drowsy or alarmed. See `man.blink(dt)` in `man.js`.

### Round 4: act fixes

- **Think:** the hand rested on his ear. It's now a fist under the jaw.
- **Guitar:** checked; no change needed.

### Still open from the audit

- Per-finger timing.
- Soft knees in standing acts.
- Easing in and out of acts.
- No toe bone.

### Dev tools added

| Tool | What it does |
|---|---|
| `dev.posed(act, {...})` | Poses him wherever he stands and saves a still |
| `dev.secondary` | The spring update, for capture scripts |
| `dev.city` | The lane object |

All stills save to `build-cache/review/stills/`.

---

## 3. City lane (`site/src/city.js`, rewritten)

A Delhi-style gali in the riso look, about 28 × 7 m: walkable, exteriors only.

- **Research basis:** 3–4 storey mixed-use buildings, shutters, flex signs, tangled wires, rooftop tanks, ACs, balconies with laundry, a chai stall, paan, a sabzi cart, scooters, a peepal tree, dogs, pigeons.
- **Interface unchanged**, so `main.js` wiring still works: `CITY`, `CITY_ENTRY` and `buildCity({solid})` → `{group, update, inside, venues, zone}`. It adds `setPhase()` and `seats`.
- Old version backed up in scratchpad as `city.before-lane.js` (temporary).

### Layout

| Thing | Value |
|---|---|
| Lane centre | x = 18 |
| Facades | west x = 14.6, east x = 21.4 |
| End wall | z = 24.4 (brick, "GALI No. 4" mural) |
| Entry | south mouth z = 52.2; he enters at z = 48.5 |
| Buildings | 6 per side; ground floor 3.2 m, upper floors 3.0 m |
| Venues | art shop (16.1, 31.8), cafe (16.0, 44.4), record shop (19.9, 36.2) |

### Procedural textures (canvas, no downloads)

- **Facades, day:** plaster mottling, grime, floor bands, framed windows with grilles, chajjas, rain streaks, jali parapets, shutters with posters and tags, shop openings with goods (chai jars, record sleeves, paper reams, boxes), doors with toran and meter box, flex signboards, drain pipes.
- **Facades, night:** lit windows and shop glow on an overlay.
- **Also:** pavers, the brick wall, the backdrop, blade signs, the sky dome.

### Objects

| Group | Items |
|---|---|
| Street | Open drains with slabs and grates, manhole, puddles, grass tufts, bollards |
| Buildings | Roof tanks, dishes, balconies (rails, pots, laundry), AC units, awnings, plinths |
| Overhead | 5 poles, sagging wire bundles, service drops, transformer, bracket lamps with light pools, bunting, string lights |
| Shops | Chai cart (stove flame, jars, kulhads, stools, bench), record crates and poster board, pigment table and paper rolls, paan kiosk, sabzi thela |
| Parked | 3 scooters, cycle, crates, gas cylinder, dustbin, pots |
| Landmark | Peepal tree on a chabutra with thread, bench |

### Life

- **Pedestrians:** see sections 4 and 5. They sidestep him and nod within 1.8 m.
- **Dogs:** one sleeps by the tree; one wanders, sniffs, sits and flees.
- **Animals:** a cat on an AC unit; 8 pigeons that flee to the wires and come back.
- **Cross-street traffic:** 2 autos and a scooter with a rider.
- **Motion:** laundry and bunting sway; string lights glow at night.

### Time of day

- The sky and lighting follow the real hour (dawn, day, dusk, night), or can be forced with `setPhase()`.
- A night tint was added to the toon shader (`uNight` in `look.js`); it only applies inside the lane.

### Numbers

- About 850 meshes (including ink outlines) and about 76k triangles.
- Static geometry is merged per material.

### Walk test

He walks the full lane and stops at the kiosk and bollards.

---

## 4. Crowd generator v1 (`site/src/crowd.js`, new)

Pedestrians used to be cylinder puppets. Now every pedestrian is **a seeded version of him**: his rigged model, cloned.

| Part | How it varies |
|---|---|
| Body | Height, build, belly, shoulders, head size, stoop; kid / young / mid / old |
| Skin | 9 tones inside the riso palette |
| Clothes | Tee, kurta, saree or dupatta; patterns (stripe, check, dots, block, liquid); pants and shoe colours |
| Carry | Jhola, phone, backpack, sabzi bag, chai cup, newspaper |
| Gait | Speed, bounce, arm swing; a saree shortens the stride |
| Mood | One of his face moods |

In the lane: 7 walkers, a chai wallah stirring, a man sipping chai on a stool, an old man reading the paper, and a scooter rider. When he walks past, people react with a nod, a sip or a look.

**Owner feedback:** they all had the same hair, eyes and face shape. That led to section 5.

---

## 5. Character creator (`site/src/creator.js`, new)

Game-style: **part → preset → sliders**. Full details are in [CHARACTER_CREATOR.md](CHARACTER_CREATOR.md).

| Part | Presets |
|---|---|
| Face shape (real geometry) | his, round, oval, square, heart, long, diamond, pear |
| Eyes | his, almond, round, narrow, droopy, upturned, hooded, big, dots |
| Brows | his, thick, arched, angled, soft, bushy, uni |
| Nose | his, button, straight, wide, pointy, roman, snub |
| Mouth | spiral (his), line, lips, small, wide |
| Hair (built from scratch) | his, crop, buzz, sidepart, spiky, slick, curly, afro, receding, horseshoe, bob, long, wavy, bun, ponytail, braid, bald, cap, turban, topi |
| Body | slim, average, broad, stocky, heavy, lanky |
| Marks | tache, beard, glasses, bindi, freckles, blush, wrinkles, mole |

- Each part has its own seed and sliders, weighted by sex and age.
- Any part can be pinned. "his" is always a preset.
- All his expressions (26 moods plus sleep) work on every face.
- Mouth fix: his spiral was low and small; it's now higher and bigger, and the other mouths moved up too.

---

## 6. Every file touched

| File | Change |
|---|---|
| `tools/build_man.py` | Shoes, hands, arms, sleeves, weights, shoulder / hair / hem bones |
| `site/public/media/man/man.glb` | Rebuilt |
| `site/src/man.js` | Lace look, blink, face tracking |
| `site/src/outfits.js` | Lace colour |
| `site/src/look.js` | Blink lid swap, night tint (`uNight`) |
| `site/src/acts.js` | `shrug()`, sax left hand, think pose |
| `site/src/instruments/props.js` | Sax hand position |
| `site/src/player.js` | Walk polish |
| `site/src/secondary.js` | **New:** hair and hem springs |
| `site/src/main.js` | `dev.posed`, secondary and blink in the loop, `dev.city` |
| `site/src/city.js` | **Rewritten:** the lane |
| `site/src/crowd.js` | **New:** pedestrians from his rig |
| `site/src/creator.js` | **New:** character creator |
| `BODY_POSES.md` | **New:** body-part audit |
| `CHARACTER_CREATOR.md` | **New:** creator doc |
| `SESSION_LANE_BODY_CROWD.md` | **New:** this file |

### Backups

| Kept in `build-cache/` | Temporary, in the session scratchpad |
|---|---|
| `man.before-clothfix.glb` | `acts.bak.js`, `acts.before-think.js` |
| `build_man.before-shoulder.py`, `man.before-shoulder.glb` | `props.bak.js`, `player.bak.js` |
| `build_man.before-spring.py`, `man.before-spring.glb` | `look.before-night.js`, `city.before-lane.js`, `crowd.js.bak` |

---

## 7. Review stills (`build-cache/review/stills/`)

| Area | Stills |
|---|---|
| Hands and shoes | `hands_1.png`, `hands_2.png`, `sheet_fix_a–d.png`, `h_<act>_<L/R>.png` |
| Body audit | `sheet_audit.png`, `sh_neck`, `sh_stretch`, `sh_keys`, `sh_guitar` |
| Body rounds | `sheet_walk.png`, `sheet_body_rounds.png` (walk, hair / hem on the stop, blink A/B, think A/B) |
| Lane | `lane_day_entry`, `lane_night_entry`, `lane_day_tree`, `lane_day_chai` |
| Creator | `cc_faces_a`, `cc_faces_b`, `cc_crowd_back` (actually the front view), `cc_crowd_front` (actually from behind), `cc_his_ab` |

---

## 8. Still to do

| Area | Item |
|---|---|
| Creator | Short hair looks the same from behind; needs shape or highlight variety |
| Creator | A real A/B of his preset next to him |
| Creator | Faces lineup lighting is dim |
| Crowd | Kurta and saree read boxy; turban shape |
| Crowd | Chai wallah's arm is stiff; check the nod goes down, not up |
| Crowd | About 10–15 ms per frame for ~11 people; needs distance LOD (drop ink outlines, hide far people) |
| Lane | Re-shoot shop goods after the variety change; foreground fps check |
| Body | Per-finger timing, soft knees, easing in and out of acts, toe bone |
| Optional | In-page creator panel with sliders; city soundscape (in the plan, not built) |

## Rules kept

- No deploy and no commit without the owner's OK.
- No downloads; everything is procedural.
- Stills checked at full size before calling something fixed.
