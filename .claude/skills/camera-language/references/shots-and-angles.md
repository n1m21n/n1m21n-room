# Shots and angles

Sizes are defined by where the frame edge cuts a standing human (or the product). For non-human subjects,
scale by the subject's height: "MS of a bottle" = the bottle fills about 60% of frame height.

## Contents

- 1. Shot sizes
- 2. Camera height (power)
- 3. Angle (yaw around the subject)
- 4. Dutch (roll)
- 5. Lens and field of view
- 6. Shot vocabulary by story beat
- 7. Checks

## 1. Shot sizes

| Size | Frame edge (human) | Subject height in frame | Use | Typical hold |
|---|---|---|---|---|
| EWS extreme wide | subject tiny or absent | < 10% | world, scale, isolation, opening/ending | 2-4 bars / 3-6 s |
| WS wide / long | whole body + lots of space | 30-60% | geography, relationships, entrances | 2-4 bars |
| FS full | head to feet, little space | 75-90% | whole-body acting, dance, product full | 1-2 bars |
| MWS / cowboy | mid-thigh up | n/a | body + gesture, two-shots | 1-2 bars |
| MS medium | waist up | n/a | action + face both readable; dialogue default | 1-2 bars |
| MCU medium close | chest up | n/a | reaction, intimacy, presenter talk | 1-2 bars |
| CU close-up | head + top of shoulders | head 50-70% of height | emotion, decision | 2-8 beats |
| ECU extreme close | eyes / mouth / a detail | feature fills frame | peak, threat, tell, product detail | 1-4 beats |
| Insert | an object or hand action | object fills 50-80% | information, rhythm, cover a cut | 1-4 beats |

### Framing rules per size

| Size | Headroom (top of head to frame top) | Eye line | Notes |
|---|---|---|---|
| WS / FS | 10-20% | n/a | feet never cropped at the ankle; give 3-8% floor below feet |
| MS | 8-12% | ~1/3 from top | crop at waist/belt, never at the elbow or hip joint line exactly |
| MCU | 5-10% | ~1/3 from top | crop mid-chest |
| CU | 0-5% (may crop crown) | upper third line (0.333) | crop below chin + shoulders; never crop the chin |
| ECU | negative (forehead cropped) | centre or upper third | both eyes or one eye; the cut through the forehead is intentional |

- Do not crop at joints (neck, elbow, waist, knee, ankle): the limb looks amputated. Crop between joints.
- Eyes sit near the upper third line from MS to CU. The most common amateur error is too much headroom.
- Product: hero product's centre on a 0.382/0.618 line or dead centre for a symmetric pack shot; label faces
  the lens with yaw under 20 deg unless the angle is the idea.

### Size steps and cutting

Order: EWS - WS - FS - MS - MCU - CU - ECU. Cutting between angles of the same subject needs a size change of
2 steps or more, or an angle change of 30 deg or more (see `editing-grammar.md`). Sequences that walk in one step
at a time read as "cutting in" (fine for a build, boring if it never jumps).

## 2. Camera height (power)

| Height | Where | Reads as |
|---|---|---|
| Overhead / top-down (90 deg) | straight down | observer, map, trapped, god's eye, pattern; flattens depth |
| High angle (15-45 deg down) | above eye line | subject small, vulnerable, watched |
| Eye level | subject's eye height | neutral, equal, documentary |
| Shoulder level | slightly under eyes | heroic but natural (common for leads) |
| Low angle (15-45 deg up) | below the chin | subject dominant, threat, monument, product as hero |
| Ground / worm's eye | on the floor | danger from below, scale, speed (floor track) |

Rules:
- The dominant character gets the lower camera; when power shifts, the height shifts with it (on a cut or on a move).
- Seated subjects: eye level = their seated eye height, not the cameraperson's.
- Product films: slightly low (5-15 deg up) makes a product heroic; top-down for flat-lays and ingredient stories.
- Top-down needs strong shape design: depth cues vanish, so overlap and shadows do the work.

## 3. Angle (yaw around the subject)

| Angle | Reads as |
|---|---|
| Frontal (0 deg) | direct address, confrontation, symmetry, menace when calm |
| 3/4 (30-45 deg) | default for faces and products: shows volume |
| Profile (90 deg) | observation, two characters facing, motion across frame |
| 3/4 back / OTS | point of view of another character; intimacy before a confrontation |
| Rear (180 deg) | mystery, following, the subject faces what we face |

Over-the-shoulder (OTS): foreground shoulder/head takes 15-30% of the frame width, slightly out of the focal
value range (darker or lower contrast), subject on the opposite thirds line.

## 4. Dutch (roll)

| Roll | Meaning |
|---|---|
| 0 deg | stable |
| 3-6 deg | barely felt; often reads as a mistake: avoid |
| 8-15 deg | unease, instability, madness, intoxication |
| 20-30 deg | extreme, comic-book, action stingers |

- Use 8 deg+ so it reads as intent. Flip sign per cut (-8, +8, -11, +11) to escalate panic.
- Dutch over a push or dolly zoom = instability on top of pressure; still one camera idea if planned as one.
- Never dutch a frame carrying must-read text.

## 5. Lens and field of view

Full-frame (36x24 mm) equivalents. Vertical FOV = 2 atan(12 / f).

| Focal | Horizontal FOV | Vertical FOV | Character | Use |
|---|---|---|---|---|
| 14 mm | 104 deg | 81 deg | extreme wide, stretches edges | spaces, comedy, distortion as emotion |
| 18 mm | 90 deg | 67 deg | wide | environment, action close-wide |
| 24 mm | 74 deg | 53 deg | wide-normal | establishing, interiors |
| 35 mm | 54 deg | 38 deg | natural | walking, medium shots, documentary |
| 50 mm | 40 deg | 27 deg | normal | default for people and products |
| 85 mm | 24 deg | 16 deg | portrait | close-ups, flattering faces |
| 135 mm+ | 15 deg | 10 deg | long, compressed | menace from calm, crowds stacked, product isolation |

- Wide lens close = big nose, energy, distortion of space (pressure). Long lens far = flat, compressed, watched.
- Perspective comes from camera distance, not focal length. Changing focal at the same distance only crops.
- 2D and motion design have no lens: "long lens" means low parallax between layers and little scale difference
  fg-to-bg; "wide lens" means strong parallax and big fg/bg scale gaps (see `per-medium.md`).

## 6. Shot vocabulary by story beat

| Beat | Suggested shot |
|---|---|
| Open / hook | strongest composition at frame 0: ECU of a tell, or a striking EWS |
| Establish | WS/EWS master, eye level or high corner |
| Introduce character | MS -> CU, or a reveal (see `editing-grammar.md`) |
| Search / tension | alternating CU of the searcher + WS/insert of the space |
| Threat approaches | low angle on threat, high angle on victim, floor-level track |
| Peak | CU/ECU, cuts every 2 beats, or one long push |
| Release / breath | WS hold 2-4 bars, locked |
| Reveal | centred, frontal, long lens, still camera |
| Product hero | low 3/4, 50-85 mm, slow orbit or push, clean bg |
| End / loop | match frame 0 exactly |

## 7. Checks

- Every shot in the list has size, height, angle and a one-line reason.
- No two consecutive shots of the same subject at the same size and angle.
- Height changes line up with power changes in the act table.
- Dutch values are 0 or 8 deg+; nothing in between.
