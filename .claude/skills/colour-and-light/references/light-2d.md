# Light in 2D

Flat 2D light is design, not simulation: decide the key direction, then paint planes that agree with it.

## 1. Per-shot light spec

Write in the shot list for each shot:

| Field | Example |
|---|---|
| Key direction | screen-left, 45 deg up (light travels left -> right, down) |
| Key colour | warm cream #FBF8E8 / lamp sun #F6E27A |
| Ambient / shadow colour | deep indigo #140B52 |
| Practicals | lamp (pool + cone), window (moon glow) |
| Rim | none / screen-right cool |
| Global level | dim 0.0-0.9 |

- One key direction per shot. Neighbouring shots in one space keep the same world direction (it may flip
  on screen when the camera turns around, consistently).
- Mirrored parts (left/right hands, arms, eyes) do NOT mirror the shade side: both shade away from the key.

## 2. Light and shadow planes

| Plane | How | Numbers |
|---|---|---|
| Base | flat local colour of the material | palette swatch |
| Shadow plane | shape clipped to the part, on the side away from the key | either a shadow swatch per material, or one ambient colour at 35-50% alpha over everything (consistent hue shift) |
| Light plane | shape clipped to the part on the key side | light partner swatch, or cream/sun at 15-30% alpha |
| Core / fold shadow | small solid ink or dark shapes in folds and contacts | darkest value, used sparingly |
| Highlight | small hard shapes or dry-brush streaks on the lit side | lightest value; 1-3 per part |
| Rim | thin band (1-3% of the part width) on the side opposite the key | separates a dark subject from a dark bg |
| Occlusion | darker band where parts touch (neck under chin, under arms) | shadow colour at 50-70% alpha |

- Clip every plane to its part's silhouette path (`clipPath`), so planes never leak.
- Cel shadow shapes: design them as clean graphic shapes (2-5 points or one curve), offset away from the light by
  10-25% of the part width; they follow form (round on round parts, straight on boxes).
- One shadow plane per part is enough for flat styles; two (shadow + core) for illustrative; more = painterly.
- Shadow shapes stay on model: animate them with the part (same transform), never re-derive per frame with noise.

## 3. Cast and contact shadows

| Shadow | Recipe |
|---|---|
| Contact shadow | ellipse under the feet/object base, width 1.0-1.3x the footprint, height 15-25% of width, shadow colour 30-50% alpha |
| Cast shadow on floor | the silhouette (or a simplified blob) projected away from the key, skewed and squashed to 30-60% height |
| Cast shadow on wall | the silhouette offset away from the key, softer value step (closer to wall colour) |
| Height cue | an object off the ground: shadow stays on the ground, shrinks and fades as the object rises (alpha x (1 - h/h_max)) |

- Contact shadows are the cheapest grounding trick: without them characters float.
- Cast shadow direction comes from the key spec, not from the part's local orientation.

## 4. Practical lights (lamps, windows, screens)

- Lamp: a light pool on the floor (ellipse, key colour at ~0.25-0.30 alpha) + a cone (polygon, ~0.10-0.15 alpha);
  objects inside the pool get their light plane.
- Window: a lighter wall patch or glow shape around it; light shapes on the floor skewed by the perspective.
- Screen: cool rim on faces turned toward it.
- Switch practicals on/off with the light level, not just the bulb colour.

## 5. Glow without blur

When the style or the owner bans blur, build glows as flat stepped halos:

| Halo ring | Radius (x object radius) | Alpha |
|---|---|---|
| Core | 1.0 | 1.0 (object) |
| Ring 1 | 1.3 | 0.35-0.45 |
| Ring 2 | 1.7 | 0.18-0.25 |
| Ring 3 | 2.3 | 0.08-0.12 |

- Rings are the glow colour (lighter, warmer than the object), flat-filled, optionally with grain on top.
- 2-4 rings; more starts to look like a gradient (allowed if the style is gradient-friendly).
- Pulses: scale ring radii by 1.0-1.08 and alpha by 1.0-1.3 on the beat.
- Bloom on highlights: a single flat ring 1.2x at 0.3 alpha.
- With blur allowed: gaussian sigma 2-6% of object size, alpha 0.3-0.45; never blur text.

## 6. Global light level (dimming, lights out, time of day)

- Mix every palette swatch toward the night/ambient colour by `u`: `col = mix(c, night, 0.9 * dim)`.
  Driving it from the palette function keeps all parts consistent.
- Keep a floor: the subject stays 0.1-0.2 L above the ground at full dim (raise its light plane or add a rim).
- sRGB mixing toward near-black is acceptable (hue barely matters); for mixes between saturated colours use OKLab
  (`transitions.md`).
- Flush/heat on a character (skin to magenta under stress): lerp the skin, skin-light, skin-shadow swatches
  together with one parameter.

## 7. Checks

- Light-direction overlay: draw an arrow for the key on the stills sheet; every shade plane is on the far side.
- Mirrored parts shade the same side.
- Every grounded object has a contact shadow.
- Glows are flat rings (if blur banned) and the focal point still has the highest contrast.
