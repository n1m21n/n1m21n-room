# Body-part poses: audit (2026-12-02)

What moves each body part, in which acts, and what is missing. The source is acts.js (36 acts), player.js (walk / run / idle), beats.js (small beats laid over acts) and sim/posture.js (emotion -> body).

## Rig today

| Group | Bones | Note |
|---|---|---|
| Core | hips, spine, chest, neck, head | no separate pelvis tilt |
| Arms | shoulder, upperarm, forearm, hand (L/R) | shoulder bone added (round 1) |
| Fingers | idx, mid, rng, pky, thb: 2 bones each | grips: flat, relax, type, cup, hold, fist, pick |
| Legs | thigh, shin, foot (L/R) | **no toe bone** |
| Face | none: texture swap (27 faces) | blink: eye band swapped for closed lids (round 3) |
| Hair, tee hem | hair, hem bones | spring follow-through, secondary.js (round 3) |

## Who drives each part

| Part | Acts (fk / ik) | Walk / run | Emotion (posture.js) | Beats |
|---|---|---|---|---|
| Head | all 36 | small bob, idle look-around | fatigue droop, gaze to POIs | yes |
| Neck | 30 | run lean | slump, shoulder-lift proxy | yes |
| Spine / chest | 28 | counter-twist, run lean | slump, chest expand, breath | yes |
| Hips | 8 (think, guitar, loo, wardrobe ...) | yaw sway | weight shift sway | some |
| Upper arm / elbow | IK in 33 | swing | arm lift (stress) | yes |
| Wrist / hand | IK + palm frame in 33 | fixed -0.1 | none | yes |
| Fingers | grip in 24; others default 'relax' | relax / fist | curl with stress | yes |
| Thigh / knee | fk or IK in 11 (seated) | stride | none | no |
| Foot | IK in 10 | toe-off only | none | no |
| Face | per act + mood | posture face | 8 expressions | yes |

## Gaps, by body part

| Part | Missing | Effect on screen | Fix |
|---|---|---|---|
| Shoulders | no clavicle: a raised arm pivots out of the tee | sleeve funnel / "wings" on stretch, reach-up, wardrobe top shelf | add clavicle bones (rig), auto-lift with arm elevation > 60 deg |
| Wrist | no lag / follow-through in walk; constant bend | hands look stuck on in walk | wrist drag = -0.4 x forearm angular velocity |
| Fingers | no individual finger timing (all press together) | keys, sax read mechanical | per-finger offsets on note onsets |
| Hips | no pelvic drop or vertical bob tied to stride | walk reads flat, "sliding" | hip roll + drop on the planted side |
| Feet | no heel strike, toe roll or toe bone | feet slap flat | heel-strike pitch at contact; toe bone in the rig |
| Knees | standing acts lock legs straight | stiff, mannequin stance | soft knee + weight shift in long standing acts |
| Head | no head stabilisation in walk; no anticipation in turns | head bobs with body; turns look robotic | head counter-rotates; eyes / head lead the turn |
| Eyes | no blink, no saccade on the face | face looks frozen | blink texture or lid layer every 3-6 s |
| Breath | only when posture.js is off in walk; acts own their own | chest stops in some acts | one breath layer applied after every act |
| Hair / tee hem | rigid | no overlap on stops, turns, runs | spring on hair tips and hem (cheap 2nd-order) |
| Transitions | 0.4 s ease from walk into an act only | pops when leaving an act | ease out of acts too (stand-up anticipation) |
| Start / stop | none | instant walk start, dead stop | lean into start, settle on stop |

## Per-act pose bugs found

| Act | Problem | Status |
|---|---|---|
| sax | left hand floated beside the horn, palm up | **fixed**: hand wraps the upper keys (acts.js SAX_HAND, props.js SAX_HANDS) |
| stretch | sleeves fan out as arms go up | **fixed**: shoulder bones + auto shrug |
| think | right palm covers the ear instead of the cheek / jaw | **fixed**: chin on the fist at the jaw |
| guitar | fretting hand hidden behind the neck from the front | checked: visible from the front, no change |
| wrists (all) | gap between forearm and hand | **fixed** earlier: 20 act stills checked |

## Order to do it in (one change per round)

1. Clavicle bones and auto shoulder lift: fixes stretch, reach, wardrobe. **Done.**
2. Walk polish: hip drop, heel strike, wrist drag, head stabilise, start / stop. **Done.**
3. Secondary: hair tips and tee hem spring; blink. **Done** (hair / hem bones in build_man.py, springs in secondary.js, blink in man.js).
4. Act polish: think cheek, guitar fretting view. **Done.** Per-finger timing: **open** (needs per-finger offsets in applyAct grips).

5. Planted-foot gait (`site/src/loco.js`, round 5): distance-driven clock, locked feet with two-bone IK, heel / toe roll, pelvis height from leg reach, start / stop / turn on the spot, idle weight shift, ease out of acts. Measured by `tests/gait.mjs`; see `ANIMATION_BENCHMARK.md`. **Done.**

Still open: per-finger timing, soft knees in long standing acts, toe bone, crowd on the new gait.
