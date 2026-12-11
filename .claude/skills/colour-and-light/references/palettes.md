# Palettes

## 1. Building a palette from references

1. Save every ref to `<project>/assets/refs/` with a descriptive name (`cover_album.png`, `style_ref_03_ink.webp`).
2. Extract: downsample to ~200 px wide, convert to OKLab, k-means with k = 8-16, drop clusters under 1% of pixels.
3. Sort by L; label each swatch by role, not by hue: `ground`, `ground_d`, `surface`, `ink`, `skin`, `skin_sh`,
   `accent`, `accent_hi`, `glow`.
4. Check the spread: at least 3 clear value steps (L gaps >= 0.15) among the main swatches; if the ref is all
   mid-values, add a dark (L <= 0.25) and a light (L >= 0.9) partner.
5. Pick the accent: the highest-chroma swatch that is rare in the ref (it is rare for a reason).
6. A/B two palettes (e.g. faithful vs pushed) on the same still; owner picks; record the hex table in code.

```python
# extraction sketch (numpy only, after converting RGB -> OKLab, see transitions.md)
px = oklab.reshape(-1, 3)
# simple k-means: 10 iterations is enough for a palette
cent = px[np.random.default_rng(0).choice(len(px), k, replace=False)]
for _ in range(10):
    lab = np.argmin(((px[:, None] - cent[None]) ** 2).sum(-1), 1)
    cent = np.array([px[lab == i].mean(0) if (lab == i).any() else cent[i] for i in range(k)])
```

## 2. Palette structure

| Part | Count | Chroma (OKLCH C) | Notes |
|---|---|---|---|
| Ground / neutrals | 2-3 | < 0.02 (tinted neutrals up to 0.05) | 60% of the frame |
| Surfaces / secondary | 2-4 | 0.04-0.12 | 30% |
| Accent | 1 (+1 highlight) | 0.12-0.20 | 10% or less; the "look here" |
| Ink / line | 1 | ~0 | near-black, not pure #000 (e.g. #0B0B0B) |
| Light/shadow partners | 1 per material | shadow: lower L, hue shifted toward the ambient | see light-2d.md |

- Shadow partner: L -0.15 to -0.30, hue rotated 10-40 deg toward the ambient/sky colour (often toward blue/violet),
  chroma kept or raised slightly. Never pure black or plain desaturation.
- Light partner: L +0.08 to +0.15, hue rotated toward the key light colour (warm key -> toward yellow/orange).
- Store palettes as one dict per world family; derive per-scene variants by rule (dim, flush), not new hexes.

### Limited palettes

| Size | Use | Notes |
|---|---|---|
| 2 (+paper) | duotone posters, riso 2-plate | values carried by tints/halftone |
| 3-5 | product ads, explainers, brand films | brand colour = accent |
| 6-8 | short films, single world | one family |
| 8-12 | multi-world films | shared core + 1 accent per world |

## 3. Ink / plate palettes (print looks)

Print styles model each colour as an ink plate laid on paper. Approximate screen hexes for common riso inks
(physical inks vary; sample a real print when matching):

| Ink | Approx hex | Notes |
|---|---|---|
| Black | #000000-#1A1A1A | use as the line plate |
| Blue | #0078BF | strong cool, overprints to deep violet with pink |
| Fluorescent pink | #FF48B0 | out of sRGB in print; screen approximations look duller |
| Yellow | #FFE800 | weak over dark grounds |
| Bright red | #F15060 | |
| Teal | #00838A | |
| Orange | #FF6C2F | |
| Green | #00A95C | |
| Purple | #765BA7 | |

- 2-3 plates + paper is the classic look; overprints (multiply) create the extra colours for free.
- Paper colour is part of the palette (cream #F4EFE4-#FBF8E8, newsprint #E8E2D0, black paper for night looks).
- A code-drawn riso look can also be: a fill plate (all flat colours) + an ink plate (black lines), the fill plate
  misregistered by a few px. See `compositing/references/blending.md` and `texture-and-grain.md`.

## 4. Accessibility contrast

WCAG relative luminance: linearise sRGB (`c/12.92` if c <= 0.04045 else `((c+0.055)/1.055)^2.4`),
`Y = 0.2126 R + 0.7152 G + 0.0722 B`, ratio `(Y1 + 0.05) / (Y2 + 0.05)`.

| Content | Minimum ratio | Aim |
|---|---|---|
| Body text, captions | 4.5:1 | 7:1 over moving bg |
| Large text (>= 24 px at 1080p, or bold >= 19 px) | 3:1 | 4.5:1 |
| Key graphics / icons carrying meaning | 3:1 | |
| Decorative | none | |

Measured examples: cream #FBF8E8 on deep #140B52 = 16.4:1; coral #F07A86 on indigo #2A1A9E = 4.5:1 (borderline);
red #FF2E4A on indigo #2A1A9E = 3.3:1 (large only); coral #F5866B on navy #151930 = 7.0:1.

### Colour-blind checks

- About 8% of men have red-green deficiency. Simulate deuteranopia/protanopia on key frames (Machado or Brettel matrices).
- Pairs that carry meaning (good/bad, A/B characters, data series) differ in L by >= 0.2 or by shape/pattern.
- Avoid red-on-green and green-on-red text entirely.

## 5. Checks

- Palette table in code with role names; no inline hex in drawing code except through the table.
- 3+ value steps; accent rare; neutrals near C 0.
- Contrast ratios computed for every text/background pair actually used (including mid-transition frames).
- Greyscale version of the key still keeps the hierarchy (see value.md).
