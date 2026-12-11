# Scene animation mistakes

Symptom | root cause | fix | which sheet / check catches it. Generic rows first; the round tag (r11b etc.)
shows where the lesson was learned in `~/music videos/ek-pinjare-mai/BRIEF.md` §8 (rounds 9-11h).
Single-character mistakes (stiff, floaty, twins): `character-animation/references/mistakes.md`.

## 1. Layering and wraps

| # | Symptom | Root cause | Fix | Caught by | Round |
|---|---|---|---|---|---|
| 1 | Guest body goes through the host (arm, tee, shoe) | layer swap inside the host's silhouette | crossing rule: swap only outside the outline; one layer per limb segment | interaction sheet + z overlay | r11 |
| 2 | Guest is under the hand but over the same forearm | swap between hand and forearm | keep one layer along the whole limb; add an `over_hands` hook if it must cross over | interaction sheet | r11 |
| 3 | Layer swaps land in the wrong place (body over his chest where it should be behind) | z attached per point index; resampling moved it | map z by arc length | z overlay after any path edit | r11b |
| 4 | Tail peeks between arm and torso | tail routed through a gap in the host silhouette while on the behind layer | route the tail down the middle of the back (inside the silhouette) or clearly outside | interaction sheet | r11b |
| 5 | Body rising from behind shows inside the host's outline | behind section crosses the torso area | rise behind, visible only above the shoulder line, then lift to front | interaction sheet | r11b |
| 6 | Cut ends where the coil goes behind a leg | z chunk cut in mid-air beside the leg | draw back sections after the leg, clipped to OUTSIDE the leg outline | close-up of the wrap | r11b |
| 7 | Leg loop lands on the other leg | no clearance on the loop's far side | pose the host with room (knees apart); check loop half-width vs gap | interaction sheet | r11b |
| 8 | Guest appears to come out of the host's arm when he rises / leans | wrap hooks drawn in screen space while the torso transformed | torso-space hooks; build the wrap in host-local coordinates | key strip at the host's biggest move | r11c |
| 9 | Rise toward the head pops through the under-arm layer | z ramp from a low layer to front crosses intermediate layers over the host | jump from the neck edge straight to front (z 2.5) where outside; or stay low until clear | key strip | r11c |
| 10 | Back pass of a neck coil is cut by the shoulder line | back pass outside the neck drawn behind the torso | outside the neck's outline the back pass LIES ON the shoulders (small +z, under the front pass) | close-up | r11g |
| 11 | Visible edge where the rise lifts over the coil | lift to front while still overlapping the front pass | stay on the lower layer until >= 1 body width clear of the front pass | close-up | r11g |
| 12 | Seams / notches every few samples along the body | each chunk drawn as its own shape with its own outline | merge equal-depth chunks into runs (spread < 0.35); depth jumps are chunk edges | snake sheet, zoom 200% | r11f |
| 13 | Body "breaks" at a prop / wall | chunk cut at a depth jump not aligned to a run edge; jittered outlines | cut at the steepest dz; unjittered shared edges | room sheet | r11g |
| 14 | Curls / hooks / blobs in the outline at coil ends | flat ellipse ends bend tighter than half the body width | stadium coil; clamp inner offset to bend radius; taper the inner line at folds < ~10 px | snake sheet, tightest pose | r11f, r11g |
| 15 | Head looks flat / body looks cut at the choke | head drawn in a layer that does not match the body section next to it; bad angle | head in the same layer as its neck section; cheat the angle | close-up of the choke | r6 |
| 16 | Coils stop overlapping the neck from some camera angles | wrap built for one view | check the wrap from every camera of the sequence; cheat with cuts | camera / angle sheet | r7 |

## 2. Depth and the set

| # | Symptom | Root cause | Fix | Caught by | Round |
|---|---|---|---|---|---|
| 17 | Creature floats over the window / guitar / props | no foot-line occlusion; wrong surface scale | foot-line test per prop, redraw whole prop; rest on surfaces at that surface's scale | room sheet with the path drawn | r11e, r11f |
| 18 | Prop clip seam cuts the body | partial clip of a prop over a long body | all-or-nothing prop redraw; never straddle a foot line next to the prop | room sheet | r11f |
| 19 | Guest too big / small vs the host in some frames | per-shot scale, no SIZE constant | one SIZE relation (e.g. body width = forearm, head = half his head); scene scales both | scale QC sheet (every shot) | r4, r11 |
| 20 | Path turns into a hairpin in a wall corner | track waypoint in the corner | wide U-turn on open floor | room sheet | r11g |
| 21 | Body kinks on track turns | serpentine wave at full amplitude through the turn | damp the wave by path curvature | room sheet | r11g |
| 22 | V shape where the body enters | lead-in tangent mismatched | lead-in continues the path's first segment | key strip u = 0.3 | r11g |

## 3. Keys and in-betweens

| # | Symptom | Root cause | Fix | Caught by | Round |
|---|---|---|---|---|---|
| 23 | In-between passes through a cuff / arm although both keys are legal | point lerp between keys | generate in-betweens: follow-the-leader travel, wrap_between, rig-parameter lerp | strip at u = .25 .5 .75 | r11c |
| 24 | First key already crosses the host | lead-in u too high at the first key | move the first key's u back (past the cuff) | key strip | r11c |
| 25 | Ring enters from the wrong side and crosses the boots | lead direction vs the ring's back / front halves | enter from the side where the first pass is behind | key strip | r11c |
| 26 | Hand shape pops mid-move | discrete switch at an arbitrary t | switch at body clock 0.5 inside a hold or a fast frame | scrub | r11c |

## 4. Staging and readability

| # | Symptom | Root cause | Fix | Caught by | Round |
|---|---|---|---|---|---|
| 27 | Guest head sits on the edge of the host's face | head path not checked vs the face | route beside the face, clear by >= 1 head width | key strip | r11c |
| 28 | Guest head covers the face at the key moment | camera angle / path | move the camera or the path; the face must read | film / camera sheet | r4 polish |
| 29 | Impossible turn visible (head flips 180 deg in view) | the move was animated on screen | hide it inside a cut (cheat cut) or behind an occluder | key strip, animatic | r7 |
| 30 | Opening has no build-up; action before the space is known | no establishing shots | establish the room, key places, both characters' eyes before contact | film sheet | r11e |
| 31 | POV shots confuse / owner rejects | POV of a non-human breaks the observer idea | ECU inserts of each character's eyes instead | film sheet | r11e |
| 32 | Hands look different across interaction poses | separate hand drawings per pose | one parametric hand construction for every hand kind | parts sheet | r11b, r11c |
| 33 | Shade flips between the two hands | shade mirrored with the hand | shade from the key light side in screen space | parts sheet | r11c |
| 34 | Tail dangles in front of the host | tail placement not ruled | tail always on the floor beside him or behind him | interaction sheet rules panel | r11 |

## 5. FX and finish (project preferences that became rules)

| # | Symptom | Root cause | Fix | Caught by | Round |
|---|---|---|---|---|---|
| 35 | Owner: "no FX" after smears / impact rings / shake / speed lines were built | FX added before asking | ask in the brief; when off, carry hits with cuts and camera (movement-tricks.md §10) | fx sheet A/B | r11c |
| 36 | Owner: no lens distortion / no blur | lens and focus passes on by default | default sharp and flat; lens / blur only on request | film sheet | r11e |

## How to catch them (sheet order)

| Sheet | Catches |
|---|---|
| Parts sheet (every part's poses) | 32, 33 |
| Interaction sheet (every contact pose, story order, rules panel) | 1-7, 15, 34 |
| z overlay (chunks coloured by hook + host outline) | 1-3, 9, 12 |
| Snake / long-body sheet at its tightest poses | 12, 14 |
| Key strips + in-betweens at u = .25 .5 .75 | 8, 9, 11, 22-27 |
| Room sheet with the path drawn | 13, 17, 18, 20, 21 |
| Scale QC (both characters, every shot) | 19 |
| Camera / film sheet (one row per shot) | 16, 28-31, 35, 36 |
