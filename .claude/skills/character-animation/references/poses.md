# Poses

A key pose is a sentence: one idea, read in silhouette, with weight that obeys gravity.
Angles are in degrees; offsets in % of head height (H) unless noted. Signs: spine lean + = forward,
head tilt + = chin down, head roll + = toward the near shoulder.

## Contents

- 1. Line of action
- 2. Weight and balance
- 3. Silhouette test
- 4. Twinning (avoid)
- 5. Pose library by intent (standing; seated variants in brackets)
- 6. Push the pose
- 7. Breakdown poses
- 8. Pose sheet checklist

## 1. Line of action

| Rule | Test |
|---|---|
| One C or S curve runs from the head through the spine to the support foot (or seat) | draw a single stroke over the key; every major part sits on or bends with it |
| C = one force (push, pull, recoil, slump) ; S = balance, grace, attitude | |
| Straight vertical line = stiff, neutral; only for "frozen", soldiers, machines | flagged on the pose sheet |
| Exaggerate along the line, not across it | push 20-40% more curve on the key |
| Reverse the curve between consecutive keys for big actions (C forward -> C back) | anticipation reads as the reversed curve |

## 2. Weight and balance

| Rule | Number / test |
|---|---|
| Centre of mass (about the navel, 55% of standing height) sits over the support polygon | plumb line from the pit of the neck lands inside the support foot (one leg) or between the feet (two legs) |
| Seated: weight on the sit bones; plumb line from the neck pit lands on the seat or forward of it when leaning in | |
| Off-balance = falling: must be caught within 4-8 f or the body falls | |
| Weight foot: knee locked or slightly bent, hip pushed out 3-8% H over it | |
| Free foot: toe or heel touches lightly, knee bent 10-25 | |
| Carrying weight: body leans AWAY from the load by 5-15 | |
| Pushing: body leans INTO it 20-45, back leg straight | |

### Contrapposto (weight shift)

```
weight on the left leg:
  hips   tilt down to the RIGHT  5-10    (high hip over the weight leg)
  shoulders tilt down to the LEFT 3-8    (opposite the hips)
  spine  a gentle S between them
  head   back over the weight foot, tilt 3-6 toward the low shoulder
```
Transition between weight sides takes 6-12 f; the hip moves first, shoulders follow 2-3 f.

## 3. Silhouette test

| Check | Pass |
|---|---|
| Fill the pose solid black at 64 px tall | action and emotion still read |
| Arms | at least one arm shows negative space against the torso (a gap or a clear overlap edge) |
| Hands | not lost inside the torso shape unless the pose is "hiding" |
| Head | profile or 3/4 of the face reads in silhouette for the key moment |
| Two characters | combined silhouette reads; no merged blob where they touch (scene-animation staging.md) |

## 4. Twinning (avoid)

Twins = left and right doing the same thing at the same angle at the same time.

| Part | Break it by |
|---|---|
| Arms | different elbow bend (>= 15 difference), one higher by 5-15% H |
| Hands | different shape (one open, one relaxed) or angle (>= 20) |
| Legs | one bears weight, one free; knee heights differ |
| Eyes | brows asymmetric 5-15% on any non-neutral expression |
| Timing | paired parts start 1-3 f apart |

Allowed twins: deliberate symmetry (prayer, military, a frozen shock frame, ritual). Mark it on the sheet.

## 5. Pose library by intent (standing; seated variants in brackets)

| Intent | Spine | Head | Shoulders | Arms / hands | Hips / legs | Weight |
|---|---|---|---|---|---|---|
| Confident | upright, chest out, lean back 3-5 | chin up 5-10, level gaze | back and down, square | open, hands on hips or loose, elbows out | stance 1.2-1.5 shoulder widths, toes out 15-25 | centred or on the back leg |
| Afraid | curl forward 10-20, shrink 5-10% height | chin down 5-10, eyes wide toward threat, body turned away 20-45 | up 8-15% H, forward | arms close to body, hands up near chest / face, fingers tense | knees bent 10-20, feet narrow, toes in | on the leg away from the threat |
| Tired | slump forward 15-25 (C curve) | forward and down 15-25 | dropped 5-10% H, rolled forward | hang, palms back, fingers curled loose | weight sunk, knees soft, feet shuffle | low centre of mass |
| Curious | lean toward the target 7-15 | tilt (roll) 8-15, chin forward | relaxed, slightly raised | one hand to chin / reaching, other relaxed | weight on the front foot | forward |
| Angry | lean forward 10-15, straight line of action | chin down 5-10, eyes up under the brow | up and forward, tense | fists, elbows bent 60-90, arms away from body | wide 1.3-1.6 shoulder widths, knees locked | forward, planted |
| Joyful | arch back 5-15, open | up 10-20 | up and back, open | arms up / out, open hands, fingers spread | one leg lifted or on toes | up (light) |
| Defeated | collapse forward 25-40 (seated: elbows on knees) | down 25-40 | dropped 10% H, forward | hang between knees or on thighs, palms up | knees together or splayed, toes in | sunk |
| Alarmed | jerk back 5-10, stiff | back 5-10 | snap up 10-15% H | hands off the support, fingers spread | weight to the back foot | back |
| Sly / predatory | low, level, coiled | level, steady, eyes lead | lowered | close, still | crouched | coiled, ready |

### Seated pose numbers (from a 2D rig case study, torso lean and head tilt in degrees)

| Pose | Torso lean | Rise (px, 1600 px canvas) | Head tilt | Head offset | Hands |
|---|---|---|---|---|---|
| seated (neutral) | 0 | 0 | 0 | 0 | on knees |
| curious lean | -7 (toward) | +4 | +8 | (-4, 8) | on knees, forward |
| freeze (scared) | 0 | 0 | +6 | (-6, 16) | lift off the knees, tense |
| grip (constrained) | 0 | 0 | -10 (chin up) | (0, -6) | both hands at the neck |
| struggle | -9 | -70 (rises off the seat) | -14 | (-6, -10) | grip, knees in |
| limp (defeated) | +6 | +14 (sinks) | +14 | (10, 22) | hang |
| dazed | +2 | 0 | -8 | (6, -4) | loose on knees |
Source: `~/music videos/ek-pinjare-mai/lib/man2d.py` `POSES`. Signs are that rig's; copy the deltas, not the axes.

## 6. Push the pose

| Step | Rule |
|---|---|
| 1 | Pose it "real" (reference or rig default) |
| 2 | Find the one idea (afraid, reaching, proud) |
| 3 | Push every angle that serves the idea 20-40% further; leave the rest |
| 4 | Remove anything that contradicts it (a relaxed hand in an afraid pose) |
| 5 | Silhouette test at 64 px; if two people would read two different ideas, push again |
| 6 | Check balance and anatomy limits (elbow 0-150, knee 0-150, neck turn +-80, spine lean -30..+60) |

Do not push in-betweens and breakdowns; they inherit the push from the keys.

## 7. Breakdown poses

The breakdown decides HOW the body travels between two keys: arc high or low, which part leads, overlap.
- Place it at 40-60% of the interval (favour the side that should be slower).
- It is not the average of the keys: it shows the lead part arrived (head turned) and the trailing part not yet.
- For a head turn the breakdown dips or lifts 3-6% H, and the eyes are already at the new target.

## 8. Pose sheet checklist

- Every key pose of the film on one sheet, labelled with shot and bar.beat, same scale.
- Each pose also shown in silhouette (or a black thumbnail beside it).
- Line of action drawn over each pose (debug overlay).
- Hands, face and props for each pose match the parts sheets (body-parts.md).
