# Character animation: benchmark and round log

Goal: the puppet's locomotion and posing should hold up against what shipped AAA games do, within a rig of 41 bones, no toe bone and a 0.815 m leg. This file says what we measured ourselves against, what is built, how it is tested, and what is next.

## References studied (what each taught us)

| Source | Idea taken |
|---|---|
| Ubisoft, [Fitting the World: A Biomechanical Approach to Foot IK](https://gdcvault.com/play/1023009/Fitting-the-World-A-Biomechanical) (GDC) | foot IK should preserve the authored motion; the pelvis moves first, then the leg is solved |
| Guerrilla, [Player traversal mechanics in Horizon Zero Dawn](https://www2.slideshare.net/guerrillagames/player-traversal-mechanics-in-the-vast-world-of-horizon-zero-dawn) | animation decides WHEN a foot moves, code decides WHERE it goes; two-bone IK plus a pelvis adjustment |
| Valve, [The Right Foot in the Wrong Place](https://history.siggraph.org/wp-content/uploads/2022/06/2021-Talks-Heuvel_The-Right-Foot-in-the-Wrong-Place.pdf) (Half-Life: Alyx) | predict each coming footstep's position from the motion, then correct it |
| Rune Skovbo Johansen, [Dynamic Walking with Semi-Procedural Animation](https://blog.runevision.com/2009/03/) (GDC 2009) | planted feet in world space, swing foot arcs from lift to a predicted landing, gait clock tied to speed |
| Clavet, [Motion Matching and the Road to Next-Gen Animation](https://www.gdcvault.com/play/1022985/Motion-Matching-and-The-Road) (For Honor) | the target quality: start, stop and turn transitions that need no hand-built clips. We have no mocap database, so the same outcome is built procedurally (start with the rear foot, finish the swing on a stop, step in to turn) |
| Meta, [Character animation in Dead and Buried](https://developers.meta.com/horizon/blog/developer-perspectives-character-animation-in-dead-and-buried/) | footstep-driven procedural locomotion: feet stay planted until a step is triggered |

Only abstracts and summaries of these were read, not the talks themselves; the implementation is our own, written from those ideas.

## What a high-end locomotion layer has, and where we are

| Feature | Status |
|---|---|
| Gait clock on distance, not time (no skating) | done: `loco.js`, steps/s grows with speed |
| Feet locked in the world through stance | done: ankle target fixed, legs solved by two-bone IK |
| Heel strike, flat, heel lift (roll about heel then toe tip); toe-first peel and clearance arc in swing | done |
| Landing predicted from velocity | done |
| Pelvis height solved from leg reach (dips at double support, soft knees) | done |
| Pelvis yaw / roll, chest counter-twist, lateral sway over the stance foot, banking into curves | done |
| Start with the rear foot, finish the swing on a stop, closing step | done |
| Turn on the spot with steps | done |
| Idle weight shift (contrapposto) | done |
| Ease out of an act (stand-up) | done: 0.45 s blend |
| Footstep sound on heel strike | unchanged: `sfx.js` reads the gait phase, which now touches down on the heel |
| Toe bone, per-finger timing | open (rig / acts) |
| Soft knees and weight shift inside standing acts (fridge, tea, wardrobe) | open |
| Crowd people use the new gait | open: `crowd.js` still has the old sine walk (scaled bodies, needs `loco.js` made scale-aware) |
| Terrain / stair foot placement | not needed yet: floors are flat |

## The benchmark: `node tests/gait.mjs`

Measured on the live rig in a browser; 20 checks.

| Measure | Bar | Round 1 |
|---|---|---|
| Foot reaches its locked target (walk) | worst < 20 mm, mean < 4 mm | 6.5 mm / 1.1 mm |
| Same at a run | worst < 30 mm | 10.6 mm |
| Pelvis bob in a walk | 3-12 cm | 7.5 cm |
| Soles under the floor | none (> -6 mm) | 4 mm clear |
| Cadence / step length at walk | 1.8-3.2 steps/s, 0.5-1.0 m | 2.5 steps/s, 0.78 m |
| Run is faster in both | yes | 3.1 steps/s, 1.34 m |
| Foot lifts after the key | < 300 ms | 33 ms |
| After a stop: both feet down, square to the body | yes | 0.07 rad |
| Turn 120 degrees on the spot | >= 2 steps, feet square and under the body | 3 steps, 0.07 rad, 0.10 m |
| Idle pelvis stays within 5 cm, weight shifts | yes | yes |
| Largest one-frame bone turn leaving an act | < 20 degrees | 13 degrees |

## Notes for the next round

- The leg is short for the speed (0.815 m at 1.7 m/s), so the cadence is brisk and the pelvis bob is on the high side of natural. Lowering `WALK` in `player.js` would settle it, but it changes how long every trip takes, so it was left alone.
- The first stand-up frame can still turn a bone 13 degrees; a longer blend or an act-specific exit pose would remove it.
- Running the suite needs a Chrome (`CHROME=...`) and a stub `site/public/data/art.json` (the real one comes from `tools/export_art.py`).

## Clip pipeline and library (steps 1-2 of the scale-up plan)

Animations as data: `site/src/clips/` (format, tags, licence rules in its README), played by `site/src/anim/clips.js` (blend,
additive layer, bone mask, lazy loading from a small bundled index). `acts.js` accepts `{ clip }` and turns `category: "act"`
clips into acts. `site/src/anim/bvh.js` + `site/tools/bvh2clip.mjs` retarget BVH mocap onto the puppet (auto facing/up, leg-length
scale, T-pose -> rest, heading removed, FK grounding). `site/tools/video2bvh.py` is the video route (~10 cm mean error, depth is
the weak axis, so mocap is the library source).

Library: 74 CMU clips (walks and mood walks, run/jog, turns, stairs, jumps, sit/stand/lie, bend/lift/pick up, wash, sweep, mop,
drink, ladder, reach, stretch, gestures) from `cmu.manifest.json`, 8.3 MB lazy keyframes, 18 KB index. Each has source + licence.

Importer steps and what each fixed (measured by `tools/clip_check.mjs --all` on the puppet):

| step | what it fixed |
|---|---|
| retarget as world motion (`c_parent * R * c^-1`) | arms hung 84 deg out from the body in every clip (the old formula kept the file's T-pose angle); a walk's arm is now ~27 deg from vertical |
| despike | one-frame ankle flips of up to 180 deg (and junk first/last frames); the largest leg jump per frame fell from 180 to 44 deg |
| ground (`--ground track` for walks) | hips floating or sinking where the capture floor drifts; locomotion float warnings gone |
| contact IK (`pinFeet`) | planted feet skated and soles sank: median skate 10 cm -> 4 cm, median penetration 1.8 -> 0.3 cm |

Whole library: warnings 67 of 74 clips before, 18 after (56 clean). Left: `climb_ladder` (8.6 cm penetration: the feet climb rungs, so the
floor fit does not suit it and it needs its own handling), a few gesture/wash/mop clips that pivot or shuffle their feet (skate 6-9 cm),
seated clips flagged "float" (feet dangle by design), and "balance" on some mood walks (lean/hips outside the feet's support).
Contact sheets: `clip_check --sheet` (the camera travels with him).
Still to do from the plan: tagged layers (breathing / mood), props and seats through IK (hands to the bottle, hips to the stool), a state graph with
automatic blends. Library growth: dressing, carrying, doors, more transitions and mood variants; repo size at a few hundred clips (~30 MB).


## Goal and done criteria (the owner's standing goal: keep going until it is perfect)

Character animation, interaction and posing in the room at a professional AAA+ benchmark, with adding animations easy and cheap.
Each criterion has a number or a test; a box is ticked only when the check passes. Worked in this order.

- [x] **C1 Clean clips.** `node tools/clip_check.mjs --all` reports 0 warnings and 0 hard failures on every clip, `climb_ladder`, pivots and mood walks included (no loosening thresholds to get there; skate <= 6 cm, penetration <= 4 cm, float, balance as defined in the tool).
- [x] **C2 Layers.** A breathing layer and a mood posture layer, additive, on top of any clip or act; test: layer on/off changes only the intended bones, weight 0 is a no-op, no pop when switched (max per-frame bone step < 5 deg).
- [x] **C3 Props and seats through IK.** Hand-to-prop (cup, broom, bag) and hips/feet-to-seat solved at runtime on clips; test: hand within 2 cm of the prop grip and hips within 2 cm of the seat for the whole contact; feet stay planted.
- [x] **C4 State graph.** One graph drives idle / walk / run / turn / stop / sit / stand / interact with automatic, authored-length blends; test: across every legal edge, max joint angle step per frame < 25 deg, root speed continuous, feet never skate > 6 cm during a blend.
- [x] **C5 Library.** >= 300 distinct actions counting variants (movement, transitions, daily life, mood variants), each with source and licence, each passing C1.
- [x] **C6 Repo size.** keyframe data within a stated budget (<= 20 MB in git, lazy-loaded, nothing loaded until used), enforced by a test.
- [x] **C7 Easy to add.** One manifest line + one command imports, grounds, pins feet, checks and indexes a clip; `src/clips/README.md` shows it in 5 lines; a non-CMU source (video or another BVH) goes through the same checks.
- [x] **C8 In the game.** Real play uses the graph: walking, running, stopping, sitting, standing and bending to pick up go through the state graph (`player.js`, `?nograph` keeps the old path), with feet planted through the transitions. `tests/play.mjs` drives the real page (skate < 6 cm, bone step < 25° per frame, ends idle) and writes contact sheets to `tests/sheets/`. Run speed is 3.4 m/s so the run cycle is not played far above its authored speed. Crowd walkers use the same mocap walk cycles (`crowd.js person.gait`, `tests/crowd.mjs`); the breathing/exertion layer runs in the player (walking and in every seated act, so he pants after a run). Seated soles never sink into the floor: when a sole is below the floor the foot pitch is tipped and its IK target lifted (physics P8 floor fails went from ~10 to 3 warnings under 8 mm). Still open: acts keep their own hand/foot IK instead of `holdPatch`/`seatPatch`; the painting stool still takes a sole 20 mm into its leg (paint review stage; moving the feet shifts the arm collisions instead).
