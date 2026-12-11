# Value structure

Value (lightness) does most of the work: form, depth, focus and readability. Measure it as OKLab L (0-1),
which tracks perceived lightness far better than HSV V or mean RGB.

## 1. Value groups

- Organise each frame into 3-5 value groups (notan): dark, mid-dark, mid, light, (accent light).
- Each group spans L <= 0.1 internally; groups are separated by >= 0.15.
- Large shapes get the group; detail lives inside a group and does not break it
  (texture within L +-0.05).

| Key | Mean L | Use |
|---|---|---|
| Low key | 0.15-0.35 | night, threat, mystery, rooms lit by one lamp |
| Mid key | 0.35-0.65 | general |
| High key | 0.65-0.90 | clean product, comedy, paper/light themes |

## 2. Focal contrast

| Rule | Number |
|---|---|
| Focal vs immediate surround | OKLab L difference >= 0.3 |
| Small accents vs ground | L difference >= 0.3 to read at all |
| Background internal contrast | 30-50% lower than the focal area's |
| Darkest dark and lightest light | placed at or next to the focal point |
| Edge contrast | the hardest edge in the frame belongs to the focal point |

- Local contrast = (L_max - L_min) inside a disc of radius 5% of frame width; the focal disc must have the highest
  local contrast in the frame (or within 10% of it).
- Value leads, hue follows: a saturated accent with the same L as its ground disappears in greyscale and
  for colour-blind viewers.

## 3. Tests

| Test | How | Pass |
|---|---|---|
| Squint | shrink the still to 64 px wide (or blur by 2% of width) | the focal point is the single dominant blob |
| Greyscale | convert with OKLab L (not mean RGB) | hierarchy survives; subject separates from bg |
| Value histogram | L histogram of the frame | 2-3 clear peaks (groups), not one mid-grey hump |
| Thumbnail strip | greyscale row of the colour script | value arc visible across the film |
| Threshold | binarise at the median L | the subject's silhouette is readable |

```python
L = oklab[..., 0]                          # see transitions.md for rgb -> oklab
small = L[::k, ::k]                        # squint: k = w // 64
local = maximum_filter(L, r) - minimum_filter(L, r)   # scipy.ndimage, r = 0.05 * w
focus_ok = local[fy, fx] >= 0.9 * local.max()
```

## 4. Value and depth

- Atmospheric perspective: far planes move toward the ambient/sky value and lose contrast (10-40% per depth step).
- Night: far planes go darker toward the ground colour; day: lighter toward the sky.
- Separate subject from bg with a value gap or a rim of light/dark (see light-2d.md), not with an outline alone.
- See `compositing/references/depth-cues.md` for full depth recipes.

## 5. Value in motion

- Keep the focal value relationship stable across a shot; a bg that brightens behind the subject steals focus.
- Beat pulses: L +0.05 to +0.12 on the accent, attack 40-80 ms, release 200-400 ms.
- Focus by dimming: non-focus L moved 30-50% toward the ground and chroma x0.3 over 300-500 ms.
- Global dimming (lights out): mix all swatches toward the night colour; keep the subject 0.1-0.2 L above the
  ground, or it vanishes.

## 6. Checks

- Every key still passes squint, greyscale and threshold tests.
- Focal L gap >= 0.3; bg contrast 30-50% lower.
- Value groups 3-5, separated by >= 0.15.
