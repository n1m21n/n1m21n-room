# Line

## 1. Weight hierarchy

Three tiers per object, three tiers per frame.

| Tier (per object) | Ratio | 1080p example (character) | What it draws |
|---|---|---|---|
| Silhouette | 1.0 | 5-6 px | the outer contour, the shape you would cut out |
| Internal | 0.55-0.65 | 3-3.5 px | overlaps inside the silhouette: arm over torso, jaw over neck, collar |
| Detail | 0.3-0.4 | 1.5-2 px | wrinkles, knuckles, scale lines, stitching |

| Tier (per frame) | Multiplier | Example |
|---|---|---|
| A focus (characters, product) | 1.0 | 6 px |
| B (props, interactive objects, portal rims) | 0.65-0.75 | 4-4.5 px |
| C (walls, floors, distant world) | 0.4-0.5 | 2.6 px |

Rules:
- An internal line never outweighs the silhouette of the same object.
- Overlap lines are drawn at internal weight on the *front* object only (the back object's line stops at the overlap).
- Detail lines stop short of the silhouette by 2-4 px (do not touch the contour); touching reads as a crack.
- Max line width = 1/4 of the narrowest part it outlines (a 20 px finger gets <= 5 px total ink, i.e. 2.5 per side visible).

## 2. Screen size scaling

- Specify widths at the delivery resolution (1080p) and scale with output: 1440p = x1.33, 4K = x2.
- Scale with the object's on-screen size relative to its design size: `w = w_design * clamp(size_on_screen / size_design, 0.12, 2.0)`.
  A room-scale character at 0.34 of its sheet size gets about 0.34 x the ink, floored so it stays visible
  (floor about 1.2 px).
- Camera zoom on the whole frame: decide once. Either line scales with zoom (a push-in feels like a
  magnifier) or stays brush-sized (a push-in feels like re-drawn). Brush-sized is the default for
  illustration; write it in the bible.

## 3. Taper and pressure

| Feature | Value | Use |
|---|---|---|
| End taper | last 10-20% of a stroke goes to 0-30% width | every open stroke (hair, wrinkles, hatching) |
| Swell | widest at 40-60% of the stroke, 110-140% of base | brush ink look |
| Shadow-side weight | +30-60% on the side away from the key light | ink / sketch styles; gives volume without shading |
| Overshoot | 8-14 px past a corner, at internal weight | hand-drawn feel; never on the silhouette of small parts |
| Join | round joins and caps for brush; miter for flat/tech | |

## 4. Boil and wobble

Boil = the line jitters between drawings, like hand-drawn frames.

| Parameter | Default | Notes |
|---|---|---|
| Cadence | on twos (12 fps at 24 fps) | on ones = vibration/nervous; on threes = stop-motion |
| Amplitude | 0.15-0.25 x line width | > 0.3 reads as broken |
| Segment length | 10-16 px (scale with object size) | shorter = fuzz |
| Seed | changes per held drawing, frozen on a hold if the style says "hold" | a frozen boil on a hold = dead frame; a boil on a hold = moving hold |
| Small parts | no wobble under ~40 px object size | otherwise blobs and spikes |
| Tight curves | no jitter on outline sides; clamp curvature on inner offsets | stops kinks and bubbles at folds |

Loop films: the boil clock must land on the same seed at the loop point (freeze or reset the seed).

## 5. Line colour

| Option | Look | When |
|---|---|---|
| Near-black (#0B0B0B - #141026) | comic, print | default; pure #000 looks digital next to paper |
| Coloured line (darker, more saturated shade of the fill, value -35 to -50%) | soft, picture book | children's, gentle, painterly-adjacent |
| Self-coloured (no line; edges by value) | flat vector, painterly | needs >= 20% value step between neighbouring fills |
| Light line on dark (cream rim) | neon / night | only for one class (e.g. portal rims), never everything |
| Line takes the light (lighter on the lit side) | advanced, 3D toon | needs a light direction per shot |

Rule: one line colour family per film. Coloured line on characters + black on props = two films.

## 6. Line placement checks

| Check | Pass |
|---|---|
| Silhouette closed | outer contour has no gaps > 2x line width (except deliberate "broken" style) |
| Tangents | no two lines touch tangentially (kiss); overlap clearly or separate by >= 2x width |
| Parallel lines | not equal length and equal weight next to each other (vary one) |
| Hatching | clipped to the shade shape, one direction per surface, spacing >= 2x hatch width |
| Moving parts | lines on parts that rotate in 2D (hands, head) keep the same width through the rotation |

## 7. Engine notes

- skia: stroke paint with `StrokeJoin=kRound`, `StrokeCap=kRound`; boil with `DiscretePathEffect(seg, dev, seed)`;
  re-seed per held drawing. Taper requires drawing the stroke as a filled outline (offset left/right by w(s)/2).
- Blender: Grease Pencil thickness by pressure; Line Art modifier with thickness by camera distance;
  inverted hull outline (solidify, flipped normals, back-face culling) width in object units, scaled by
  distance driver for constant screen width.
