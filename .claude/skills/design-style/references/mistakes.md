# Style mistakes

Symptom | root cause | fix | which check catches it. Ordered roughly by how often they happen.

| # | Symptom | Root cause | Fix | Caught by |
|---|---|---|---|---|
| 1 | Looks generic, "clip-art", "AI vector" | family picked from mood words; no structure read from refs | per-ref structure table (outline, weight, fills, shading, texture); one signature shape per character | ref vs still A/B |
| 2 | Characters look worse than the refs | designed in the engine's primitives (hulls, capsules) instead of drawn shapes | design in 2D as drawn shapes first, rig after (character-design) | ref vs sheet A/B |
| 3 | Everything has the same line | no hierarchy | silhouette 1.0 / internal 0.6 / detail 0.35; A 1.0 / B 0.7 / C 0.45 | line weight sample |
| 4 | Outlines too thick on small parts, blobs | absolute width on small or distant objects | width scales with object screen size, floor ~1.2 px; max 1/4 of the part width | 100% crop of hands / wide shot |
| 5 | Outlines broken, not round at folds | jitter on tight curves; inner offset self-intersects | no jitter on sides, clamp curvature, taper inner line out where the fold radius < ~10 px | zoom crop at folds |
| 6 | Grain crawls / "ants" | screen grain re-seeded every frame | twos cadence, or static paper tooth | 2-frame diff |
| 7 | Texture slides on moving characters | screen texture clipped to a moving object | anchor to the object | swim test |
| 8 | Wide shots lose the style | brush width in world units shrinks to 1 px | screen-px width with floor; more texture in wide shots | wide-shot still |
| 9 | Too noisy, cannot read | hatching + grain + halftone + misregistration all on | max 2 texture layers at once; hatching only in shade | 25% thumbnail |
| 10 | Dream / insert sequence looks like another film | new palette AND new line AND new motif | change one axis only; shared motif and rim | sequence contact sheet |
| 11 | Pure black lines look digital on paper | #000 line, white paper | near-black line (#0B0B0B) on a tinted paper | bible palette check |
| 12 | Mirrored shading (left hand lit right) | shading drawn per part, mirrored with the part | light direction is a film constant; shade planes computed from it | hands-in-poses sheet |
| 13 | Highlights everywhere | highlight on every volume | highlights only on the lit side of A-focus volumes | 25% thumbnail |
| 14 | Logo / text unreadable | full grain + misregistration over type | reduce texture on type to <= 50%; never misregister small text | phone test |
| 15 | Moire on phone | halftone pitch too fine, plates at the same angle | pitch >= 6 px at 1080, plate angles differ by 30 deg | phone downscale |
| 16 | Look decided, then changed again 3 rounds later | decided in words or one option only | A/B sheet with NOW marked; log the pick | bible A/B record |
| 17 | A/B taught nothing | 2+ variables changed per variant | one variable, fixed seed, same frame | sheet review |
| 18 | Style cannot be animated in time | painterly or pencil picked without cost check | cost column; simplify characters, keep the rich style for backgrounds | schedule vs cost |
| 19 | Loop seam flickers | boil / grain seed differs at the loop point | freeze or reset clocks at the loop frames | loop frame diff |
| 20 | Rim lights / cream edges on everything | one rim treatment applied globally | rims only on one class (e.g. portal, sky bodies) | bible "accent only on" row |

## Case notes (ek-pinjare-mai, examples)

- r3: flat looked like a cartoon; owner wanted hand-drawn ink. A/B flat vs sketch on 5 identical cameras
  (`tools/style_test.py`), sketch picked in one round.
- r9: characters weaker than a 2D reference character; root cause = designed inside the 2.5D rig. Fix =
  2D redesign (r10). See character-design `design-for-rig.md`.
- r11 notes: tee "white lines" (cream rims) removed - rims had become a global habit.
- r11g: "outlines break, not round, too big" on the snake -> unjittered sides, curvature clamp, inner line
  tapers out at folds tighter than 10 px; wobble scales with object size.
- r11f: grain A-D sheet (pixel / paper / film / ink); pixel kept.

## Triage order when "the look feels off"

Fix in this order; later fixes are wasted if an earlier one is wrong.

| Step | Question | Tool |
|---|---|---|
| 1 | Is it the right family for the refs? | ref structure table vs still, side by side |
| 2 | Does the value structure read (squint / greyscale)? | colour-and-light value check |
| 3 | Is the line hierarchy right (A > B > C, silhouette > internal > detail)? | line weight sample on a 100% crop |
| 4 | Are line widths right for on-screen size (wides, small parts)? | wide-shot still + hand crop |
| 5 | Is the palette inside its budget, accent only where listed? | colour count |
| 6 | Is texture anchored and on twos? | swim + crawl tests |
| 7 | Is the frame too busy (> 2 texture layers, highlights everywhere)? | 25% thumbnail |
| 8 | Does it survive the delivery size (phone)? | 375 px downscale |

## Measuring, not guessing

| Measurement | How |
|---|---|
| Outline width | crop at 100%, count dark px across the stroke at 3 places, average |
| Colour count | quantise the frame to the bible palette; count fills with > 0.5% area |
| Contrast of focal vs bg | mean luminance difference in a box round the subject vs the frame |
| Grain amplitude | std of a flat-colour patch before and after the grain pass |
| Boil cadence | hash consecutive frames: pairs equal, pairs differ |
| Misregistration | offset between a fill edge and its ink edge on a crop (px) |

Write the measured values into the bible; a review comment like "lines too thick" then maps to a number.
