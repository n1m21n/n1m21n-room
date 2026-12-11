# The 12 principles, in numbers (24 fps)

Each principle as settings you can type into code and test on a contact strip.
f = frames at 24 fps. Percentages are of the moving part's size or travel.

## Contents

- 1. Squash and stretch
- 2. Anticipation
- 3. Staging
- 4. Straight ahead vs pose to pose
- 5. Follow-through and overlapping action
- 6. Slow in and slow out
- 7. Arcs
- 8. Secondary action
- 9. Timing
- 10. Exaggeration
- 11. Solid drawing (in code: solid construction)
- 12. Appeal
- Pose checklist (full rules and pose library: poses.md)

## 1. Squash and stretch

| Material | Squash on impact (height) | Stretch in fast travel | Notes |
|---|---|---|---|
| Rigid (wood, metal, skull, snake body) | 1.00 | 1.00 | bends or rotates instead |
| Face / cheeks | 0.95-0.97 | 1.03-1.08 | on takes and chews only |
| Muscle / torso | 0.92-0.97 | 1.03-1.06 | breathing in = 1.5-3% chest |
| Soft body (belly, blob, cloth bag) | 0.85-0.95 | 1.05-1.15 | |
| Cartoon ball | 0.60-0.75 | 1.25-1.50 | stretch only in the 1-2 fastest frames |

- Volume: `sx = 1 / sy` (2D area constant). Squash along the motion axis, stretch perpendicular.
- Squash lasts 1-2 f at contact, recovers over 2-4 f with a 2-5% overshoot.
- Stretch only on frames where travel per frame > 1/3 of the object's length; otherwise it reads as a shape change.

## 2. Anticipation

| Action size | Anticipation frames | Size (opposite direction) | Hold at the extreme |
|---|---|---|---|
| Blink-sized (eye dart, finger) | 0-2 | 5-10% | 0 |
| Small (head turn, reach) | 2-4 | 10-15% | 0-2 |
| Medium (stand up, throw) | 4-8 | 15-25% | 2-4 |
| Big (jump, take, punch) | 8-12 | 20-30% | 2-6 |
| Strike (snake, whip) | 12-24 coil-back | 10-20% pull-back | 2-6 (the stare) then 2-3 f hit |

- Faster action = longer, clearer anticipation (the eye must be told where to look first).
- Music: the anticipation sits on the beat before; the action lands on the downbeat.

## 3. Staging

One action read at a time, in the clearest silhouette (profile or 3/4). See `scene-animation/references/staging.md`.

## 4. Straight ahead vs pose to pose

| Use | For |
|---|---|
| Pose to pose (keys -> breakdowns -> in-betweens) | acting, interaction, anything that must land on a beat or stay legal against another body |
| Straight ahead (simulation / procedural in code) | fire, water, hair, tongues, cloth, a slither wave, particle dust |
| Hybrid | keyed body + procedural secondary layer on top (the default in code) |

## 5. Follow-through and overlapping action

| Part | Lag behind the driver | Overshoot past rest | Settle |
|---|---|---|---|
| Hair, ears, tail tip | 2-4 f | 3-8% | 6-10 f |
| Sleeve, loose cloth | 3-5 f | 2-5% | 8-12 f |
| Belly, cheeks | 1-2 f | 2-4% | 4-6 f |
| Arm after a body turn | 2-3 f | 2-5% | 6-8 f |
| Snake neck after head stops | 3-6 f | 0-2% (no wobble) | 8-12 f |

Chain rule: each link lags the previous by 1-2 f, so a 4-link tail tip lags the root by 4-8 f.
Code: `angle_i(t) = angle_root(t - i * lag)` or a critically damped spring per link (`motion-animation`).

## 6. Slow in and slow out

| Curve | Use | Code (x in 0..1) |
|---|---|---|
| smoothstep | default between keys | `x*x*(3-2x)` |
| ease-out cubic | landings, arrivals, hits settle | `1-(1-x)^3` |
| ease-in cubic | departures, falls start | `x^3` |
| ease-out expo | snaps, camera crashes | `1-2^(-10x)` |
| linear | strikes, machines, constant travel | `x` |

### Spacing charts (in-between positions as % of the travel)

```
slow in + slow out, 5 in-betweens:   K1 |  3   13   50   87   97 | K2
ease-out (fast start, lands soft):   K1 | 33   58   77   90   98 | K2
ease-in (soft start, hits hard):     K1 |  2   10   23   42   67 | K2
linear strike, 2 frames:             K1 |     50      | K2  (+ 1 overshoot frame at 105%)
favour K2 (thirds):                  K1 |  33  67 89 96 | K2
```
Rule of thumb: in-betweens that bunch near a key = slow there; spread out = fast.

## 7. Arcs

- Organic travel bows 8-15% of the travel distance off the straight line.
- Head turns dip 3-6% of head height at the middle of the turn (the "down in the middle" arc), or lift for a proud turn.
- Hands reaching travel on an arc from the shoulder; check by plotting the wrist path on the contact strip.
- Test: overlay 6-12 frames of the tip of the moving part; the dots must form a smooth curve with even or eased spacing.

## 8. Secondary action

- Amplitude about 30% of the primary; starts 2-6 f after the primary, never on the same beat.
- Never more than one secondary per character at a time (two compete with the primary).

## 9. Timing

See `timing.md`. Default twos for characters, ones for fast action, threes for dreamy.

## 10. Exaggeration

- Keys 20-40% past real; in-betweens never exaggerated (they inherit it).
- Exaggerate the idea, not every axis: one dominant line of action per key (C or S curve through the spine).

## 11. Solid drawing (in code: solid construction)

- 2D: parts drawn from parameters (lengths, widths, pivots) that never change between shots. Proportions are named constants.
- 2.5D / 3D: volumes turn in 3D; see `anim-25d`, `anim-3d`.
- Test: the same pose on 3 cameras / scales stays on model.

## 12. Appeal

- Clear silhouette, confident shapes, asymmetric poses, a readable line of action.
- Menace is appeal too: calm, slow, precise, unblinking. Never cute features on the threat.

## Pose checklist (full rules and pose library: poses.md)

| Check | Pass |
|---|---|
| Line of action | one C or S curve from head to weight-bearing foot |
| Weight | centre of mass over the support (foot / seat / hands); else it must be falling |
| Shoulders vs hips | tilt in opposite directions 5-15 deg when standing on one leg |
| Twins | no mirrored arms, legs, hands or eyes |
| Tangents | no limb edge kissing another edge; overlap clearly or separate by >= 1 line width x 3 |
