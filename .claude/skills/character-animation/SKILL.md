---
name: character-animation
description: "Character and creature animation for code-rendered films (2D puppets, 2.5D rigs, 3D): the 12 principles in numbers (squash ratios, anticipation frames, overshoot, arcs, spacing), poses (line of action, weight, silhouette, pose library by emotion), per-body-part expression vocabulary, acting (eyes > brows > head > body offsets, thought beats, moving holds, gesture), timing on ones / twos / threes, locomotion (walk, run, jump, turn, sit, stand), acting to music bars, and creatures (snake travel, coil, wrap, strike; quadrupeds; birds). Use whenever a character or creature moves or poses, before animating any character shot, or when a character \"feels stiff / lifeless / floaty / robotic / off-model / cute instead of scary\". Design lives in character-design; two bodies in one frame lives in scene-animation."
---

# Character animation

Part of the film library; hub = `film-studio`. This skill = how ONE character poses, moves and thinks.
Two characters in one frame (z-order, wraps, contact, safe in-betweens) = `scene-animation`.
Who the character is (shapes, model sheet) = `character-design`. Code rigs = `anim-2d` / `anim-25d` / `anim-3d`.

## Core rules (24 fps unless the project says otherwise)

| # | Rule | Number / test |
|---|---|---|
| 1 | No animation without a signed-off model sheet and a pose sheet | every key pose exists on a sheet before it moves |
| 2 | Silhouette reads before detail | key pose filled black still reads at 64 px tall |
| 3 | One line of action per key, weight over the support | C or S curve head -> support foot; centre of mass over the support or it is falling |
| 4 | Thought before action: eyes > brows > head > body | eyes lead brows 1-2 f, brows lead head 1-2 f, head leads body 2-4 f; settle 6-12 f after |
| 5 | Anticipation scales with the action, opposite direction | small 2-4 f, medium 4-8 f, big 8-12 f, strike coil-back 12-24 f; size 10-30% of the action |
| 6 | Overlap and follow-through | appendages lag 2-5 f, overshoot 2-5% (soft) or 5-15% (cartoony), settle 6-12 f; never all parts stop on one frame |
| 7 | Slow in / slow out by default | ease-in-out between keys; ease-out into landings; linear only for strikes, machines, falls |
| 8 | Arcs | heads, hands, tails, snake heads travel on arcs bowed 8-15% of the travel |
| 9 | Squash and stretch keeps volume | sx * sy = 1; faces 3-8%, soft bodies 5-15%, cartoon balls 20-40%; rigid things and snake bodies 0 |
| 10 | Characters on twos, camera and FX on ones | poses step at 12 fps; ones for fast action (strike, flinch, take) |
| 11 | Never fully still | moving hold: breath 1 cycle / 2.5-4 s calm (1-1.5 s scared), drift 0.5-1%, blink every 2-6 s; dead hold only as a deliberate shock |
| 12 | Exaggerate keys, not in-betweens; no twins | keys 20-40% past real; paired limbs offset 1-3 f and 10-20% in pose |
| 13 | Act to the music, not on it | max 1 beat-locked body part per character; new pose on phrase downbeats; breakdowns = no beat lock |
| 14 | One focus per moment | the thinking character moves; the other is in a moving hold |
| 15 | Creatures move by their own mechanics | snake body follows the head's path; quadrupeds by gait order; birds by wing cycle |
| 16 | Every motion is a pure function of t | `pose = state(t)`; no accumulation, so any frame renders alone |

## Adapt to the project

Read first: project `BRIEF.md` §7 preferences (style, mood, "no FX", lip-sync or not), tempo (BPM),
medium (2D / 2.5D / 3D) and the rig's parameter names.

| Default | Value | A project may override |
|---|---|---|
| Frame rate | 24 fps | 25 / 30; scale frame counts by fps/24 |
| Character timing | twos | ones for slick motion design; threes for dreamy sections |
| Squash range | 3-15% | 0% for realistic; 30%+ for rubber-hose |
| Overshoot | 2-5% | 10-20% for cartoony brands |
| Lip-sync | none (mouth = emotion) | visemes for dialogue |
| Beat lock | 1 body part on the kick | 0 in a "no beat-locked motion" film |
| Blinks | 4 f, every 2-6 s | creatures with no eyelids never blink |

Bars to frames: `frames_per_beat = 24 * 60 / BPM` (120 BPM = 12 f, 153 BPM = 9.41 f). Snap keys to whole
frames (even frames on twos). Tables in `references/timing.md`.

## Workflow (one shot)

```
1 acting table   per beat: thought -> eyes -> brows -> head -> body -> settle, on the music grid
2 key poses      extremes from the pose sheet (poses.md); silhouette at 64 px
3 face per key   per-part values (body-parts.md combo table)
4 breakdowns     the pose that decides the arc / overlap between two keys
5 timing         frame numbers per key; ones/twos per part; anticipation + settle frames
6 key strip      3-5 keys per shot side by side, labelled bar.beat (scene-animation keys-and-inbetweens.md)
7 in-betweens    state(t) interpolates rig PARAMETERS with eyes/head/body offsets
8 life layer     breath, blink, drift, secondary (tongue, hair, cloth) over the keyed pose
9 review         contact strip of 6-12 frames + the clip with the track; mistakes.md
```

Gate: owner reviews the pose / parts sheets and the key strip before any motion render.

## Common mistakes

| Symptom | Root cause | Fix | Caught by |
|---|---|---|---|
| Stiff, robotic | all parts start and stop on one frame | offset eyes > head > body; overlap 2-5 f | contact strip |
| Floaty | ease-in-out everywhere, no holds or contact frames | ease-out into landings, hold 4-8 f | clip at speed |
| Twitchy | one part mixes ones and twos; noise too fast | one rate per part; drift < 0.5 Hz | frame scrub |
| Dead | hold with no breath or blink | moving hold | any 2 s hold |
| Weak pose | straight spine, weight between feet, twins | line of action, weight shift, asymmetry (poses.md) | pose sheet in silhouette |
| Face reads wrong | parts disagree (smiling mouth, worried brows) | combo table per emotion (body-parts.md) | expression sheet |
| Cute instead of scary | round eyes, smile, bouncy squash on the menace | calm, slow, unblinking, no squash | expression sheet |
| Off-model mid-move | raw point lerp between drawings | interpolate rig parameters | middle in-between |

Full list: `references/mistakes.md`.

## Related skills

Pairs with character-design, scene-animation, motion-animation, film-direction, anim-2d, anim-25d, anim-3d.

## References

| File | Read when |
|---|---|
| `references/principles.md` | numbers for the 12 principles: squash, anticipation, overshoot, arcs, spacing charts, ease curves |
| `references/poses.md` | building key poses: line of action, contrapposto, balance, silhouette, twinning, pose library by emotion with joint numbers |
| `references/body-parts.md` | per-part vocabulary (eyes, brows, mouth, head, neck, shoulders, spine, hands, hips, legs) and the emotion combo table |
| `references/acting.md` | planning a performance: thought beats, lead offsets, holds, gesture, lip choices, acting to bars |
| `references/timing.md` | ones/twos/threes, frame counts (blinks, takes, turns), BPM-to-frame tables |
| `references/locomotion.md` | walks, runs, jumps, turns, sit / stand; weight and personality in a walk |
| `references/creatures.md` | snakes (travel, serpentine, coil, wrap, strike, tongue), quadrupeds, birds |
| `references/mistakes.md` | reviewing a character shot: symptom -> cause -> fix -> check |

Related: `scene-animation` (layers, depth, contact, key strips), `character-design` (model sheets),
`motion-animation` (easing, springs), `anim-2d` / `anim-25d` / `anim-3d` (rigs in code).

## Case studies (examples, not rules)

- `~/music videos/ek-pinjare-mai/` (153 BPM music video, 2D riso): man on twos, camera on ones. `lib/man2d.py`
  `POSES` (seated, bob, glance_down, curious_lean, freeze, grip_neck, struggle, limp, dazed, curled) and
  `act(a, b, te, th, tb)` = eyes > head > body; `film2d.keyed()` uses te = `smooth(u/0.55)`,
  th = `smooth((u-0.1)/0.6)`, tb = `smooth((u-0.25)/0.75)`. Clocks in `lib/fx2d.py`: `stepped`, `blink`, `breath`.
- Same film: snake = follow-the-leader `snake2d.travel()` on a checked path, wave damped on track turns
  (`film2d.room_snake`), tongue bursts on the off-beat; one parametric hand for all 9 hand kinds (owner r11c).
- Owner r11g: the eyes-only opening searches with 3-frame darts on the half bar, then holds; head drifts after.
