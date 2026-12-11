# Grading

Colour correction and grading for code-rendered or captured frames: tonal ranges, wheels, curves, secondaries,
looks, LUTs, shot matching and scopes. Pass order inside finishing: `compositing/references/finishing.md` §1.
Theory: `colour-theory.md`. Spaces and encode tags: `colour-management.md`. Flat/toon styles: bake the look into
the palette first; a grade that moves palette hexes must be signed off.

## Contents

- 1. Tonal ranges
- 2. Primary controls
- 3. Curves
- 4. Colour wheels, split toning, white balance, saturation
- 5. Secondaries
- 6. Looks and film emulation
- 7. LUTs
- 8. Grade order
- 9. Shot matching
- 10. Scopes for QC
- 11. Numpy reference
- 12. Common mistakes

## 1. Tonal ranges

Luma Y' = 0.2126 R' + 0.7152 G' + 0.0722 B' on display-encoded 0-1 values (BT.709 weights).

| Range | Core | Soft extent | Weight in code (y = luma) | Typical content |
|---|---|---|---|---|
| Shadows | 0-0.2 | 0-0.45 | (1 - y)^2 | blacks, cast shadows, hair, night ground |
| Midtones | 0.3-0.7 | 0.15-0.85 | 4 y (1 - y) | skin (0.4-0.7), most surfaces, grey card 0.46 |
| Highlights | 0.8-1.0 | 0.55-1.0 | y^2 | sky, speculars, lamps, white paper |

- Ranges overlap by design (weights sum to 1); hard splits create contour lines. 
  Clipped = luma <= 1/255 or >= 254/255; budget <= 0.5% of pixels outside lamps/sky.

## 2. Primary controls

| Control | Formula (0-1) | Moves most | Pivot / fixed point |
|---|---|---|---|
| Lift | out = x + lift (1 - x) | blacks | white fixed |
| Gamma | out = x^(1/g) | mids | black and white fixed |
| Gain | out = gain x | whites | black fixed |
| Offset | out = x + o | everything equally | none (printer lights, log grading) |
| ASC CDL | out = (x slope + offset)^power | interchange format (.cdl/.cc) | |
| Contrast | out = (x - p) c + p | spread around p | p = 0.461 (18% grey sRGB) or the shot's mean luma |

- Per-channel values make a colour wheel: a lift wheel toward blue = lift (0, 0, +0.03).
- Typical ranges: lift +-0.02-0.05, gamma 0.85-1.2, gain 0.9-1.1, contrast 1.05-1.3. Beyond these = a look.
- Balance first with offset/gain until neutrals are neutral on the parade; then shape contrast.

## 3. Curves

### Master luma curve

| Shape | Points (in -> out) | Effect |
|---|---|---|
| Gentle S | 0.25 -> 0.21, 0.75 -> 0.79 | contrast, mids unchanged |
| Strong S | 0.25 -> 0.17, 0.75 -> 0.84 | punch; watch skin and clipping |
| Fade / matte | 0 -> 0.04-0.08 | lifted milky blacks, film/print feel |
| Crush | 0.05 -> 0 | inky blacks; hides noise and detail |
| Highlight roll-off | 0.9 -> 0.88, 1 -> 0.96 | soft whites, no hard clip |
| Inverse S | 0.25 -> 0.29 | flatter, dreamy, low contrast |

- A curve on luma (adding the delta to all channels) keeps saturation; the same curve on each RGB channel raises
  saturation in the mids with an S. Choose deliberately.
- Keep curves monotonic: a curve that dips inverts tones and posterises.

### Per-channel RGB curves

| Move | Result |
|---|---|
| Blue up in shadows, down in highlights | cool shadows, warm highlights (split tone via curves) |
| Red down in shadows | teal shadows |
| Green up in mids | green-yellow cast (fluorescent, sick, old film) |
| Cross-process: R and G S-curve, B inverse S, B black lifted | yellow highlights, blue/cyan shadows, high contrast |
| Neutralise a cast | move each channel so a known neutral reads R = G = B on the parade |

### Hue / lum curves (secondaries without a mask)

| Curve | Typical use | Limit |
|---|---|---|
| Hue vs hue | push greens toward teal or yellow; move a prop to the palette | +-15-30 deg; more breaks gradients |
| Hue vs sat | desaturate blues/greens in the bg; protect skin hues | |
| Hue vs lum | darken a sky, brighten skin | 8-bit sources band and get noisy beyond +-0.1 |
| Lum vs sat | lower C in deep shadows and near-white highlights (x0.5-0.8) | film-like; hides coloured noise |

## 4. Colour wheels, split toning, white balance, saturation

| Tool | Recipe | Notes |
|---|---|---|
| Split tone | shadows tinted one hue, highlights another, luma unchanged | tint C 0.01-0.04 at the extremes |
| Teal / orange | shadows toward h ~200-220, highlights/skin toward h ~50-70 | skin sits orange; its complement in the bg maximises separation. Overused; kills blue skies and greenery |
| Warm / cool split | warm highlights, cool shadows | mimics sun + sky light; the most natural split |
| White balance | temperature (blue <-> amber) + tint (green <-> magenta) | correct in linear: scale channels so a neutral reads grey (von Kries) |
| Saturation | scale C uniformly | 0.9-1.1 for correction |
| Vibrance | scale low-C pixels more than high-C | lifts dull areas, protects skin and already-vivid colours |

- A cast is felt only against a neutral (white shirt, paper, skin): keep one in frame when the look is the cast.

## 5. Secondaries

| Kind | Key on | In code |
|---|---|---|
| HSL qualifier | OKLCH h centre +- width, C >= cmin, L range | mask = hue term x chroma term x L term, each a soft ramp |
| Luma key | L range | smoothstep on L |
| Power window | shape: ellipse, polygon, gradient | distance field -> smoothstep feather (5-15% of the window size) |
| Matte from render | id/object pass, alpha | exact, preferred for code renders (`compositing/references/layers-and-passes.md`) |
| Combined | key x window | isolates "the red saree in the left half" |

- Soften masks with smoothstep feathers; a hard key chatters frame to frame.
- Moving subject: window follows the subject's transform (code knows it). Check the mask as a B/W still, then 200%.

## 6. Looks and film emulation

| Look | Recipe |
|---|---|
| Print film feel | S-curve with soft shoulder, black lift 0.02-0.04, slight warm highlights / cool shadows, sat 0.9 |
| Subtractive saturation | denser = darker: lower L by 0.02-0.06 on high-C colours |
| Halation | red-orange glow around hard highlights (screen, 2-6 px); skip if blur is banned |
| Bleach bypass | sat x0.4-0.6, contrast 1.3, slightly lifted blacks |
| Day for night | exposure -1.5 to -2.5 stops, sat x0.4-0.6, cool WB (h ~240-260), sky darker than ground, keep one warm practical |
| Faded memory | fade 0.06-0.10, sat x0.6-0.8, warm or green cast |

## 7. LUTs

| Type | Job | Examples |
|---|---|---|
| Technical | convert one space/transfer to another | log -> Rec.709, camera -> ACES, display calibration |
| Creative | a look | film print, teal/orange, house look |

- `.cube`: header `LUT_3D_SIZE N` (17/33/65), optional `DOMAIN_MIN/MAX`, then N^3 lines `R G B`, red fastest.
- Apply: `ffmpeg -i in.mov -vf lut3d=file=look.cube:interp=tetrahedral ...` (quote paths with spaces).
- A LUT only maps colour per pixel: no windows, grain, blur or anything spatial. Inputs outside 0-1 clip.
- Feed a LUT the space it was built for (a log LUT on sRGB frames is wrong). Creative LUT after technical.
- Bake any per-pixel grade from code with `write_cube` below, so the same look runs in ffmpeg or an NLE.

## 8. Grade order

1. Technical: input transform / LUT, exposure, white balance (per shot).
2. Balance: blacks, whites, neutrals neutral on the parade.
3. Match shots in a scene (hero shot first, others to it).
4. Look: contrast curve, split tone, saturation (scene or film wide, often one node/function).
5. Secondaries: skin, sky, accents, windows.
6. Finishing: vignette, grain, output transform, legal range (`compositing/references/finishing.md`).

## 9. Shot matching

| Step | Match | Scope |
|---|---|---|
| 1 | black level and white level | waveform |
| 2 | mid grey / mean luma (+-0.02) | waveform, histogram |
| 3 | neutral balance (channel tops/bottoms aligned) | RGB parade |
| 4 | skin hue on the skin line, chroma within 10% | vectorscope |
| 5 | saturation of the key prop / accent | vectorscope, OKLCH C sample |

- `match()` below (mean/std in OKLab) is a first pass; finish on a split-screen still. Match on the subject, not
  the frame average, when backgrounds differ.

## 10. Scopes for QC

| Scope | Shows | Read |
|---|---|---|
| Histogram | pixel count per luma | clipping spikes at 0/1; one mid hump = muddy (`value.md`) |
| Waveform | luma (y axis) vs image x position | where in frame the levels sit; legal 0-1 (video 16-235) |
| RGB parade | waveform per channel side by side | neutral = equal heights; casts show as offsets |
| Vectorscope | Cb/Cr: hue angle and saturation | neutrals at centre; skin on the skin line ~123 deg (between red and yellow); 75% graticule ~ broadcast-safe chroma |

- Skin of every complexion sits near the same hue line; complexions differ mainly in luma and chroma.
- Typical luma: lit skin 0.4-0.7 (lighter complexions 0.6-0.7, deeper 0.3-0.5), grey card 0.46.

## 11. Numpy reference

Uses `to_oklab`, `from_oklab`, `lin`, `unlin` from `transitions.md` §2. Arrays (H, W, 3) float 0-1 display-encoded.

```python
import numpy as np
# to_oklab, from_oklab, lin, unlin: transitions.md §2

Y709 = np.array([0.2126, 0.7152, 0.0722])          # luma weights on display-encoded RGB

def luma(img):                                      # img (..., 3) float 0..1, display-referred
    return img @ Y709

def lgg(img, lift=0.0, gamma=1.0, gain=1.0):        # scalars or (3,) per channel
    out = gain * (img + lift * (1.0 - img))         # lift moves black, gain moves white
    return np.clip(out, 0, 1) ** (1.0 / np.asarray(gamma))  # gamma > 1 brightens mids

def cdl(img, slope=1.0, offset=0.0, power=1.0):     # ASC CDL: (in*slope + offset)^power
    return np.clip(img * slope + offset, 0, 1) ** power

def contrast(img, c=1.2, pivot=0.461):              # 0.461 = 18% grey in sRGB encoding
    return np.clip((img - pivot) * c + pivot, 0, 1)

def luma_curve(img, xs, ys):                        # master curve on luma, hue/sat kept
    y = luma(img)
    return np.clip(img + (np.interp(y, xs, ys) - y)[..., None], 0, 1)

def split_tone(img, sh_rgb, hi_rgb, amt_s=0.08, amt_h=0.05):
    y = luma(img)[..., None]
    d = lambda c: np.asarray(c) - np.asarray(c) @ Y709   # tint direction, zero luma
    return np.clip(img + (1 - y) ** 2 * amt_s * d(sh_rgb) + y ** 2 * amt_h * d(hi_rgb), 0, 1)

def hue_shift(img, deg, centre=None, width=40.0, cmin=0.03):  # OKLCH rotation, optional hue key
    lab = to_oklab(img); a, b = lab[..., 1], lab[..., 2]
    w = np.ones_like(a)
    if centre is not None:                          # secondary: soft key around a hue
        h = np.degrees(np.arctan2(b, a))
        dh = (h - centre + 180) % 360 - 180
        w = np.clip(1 - np.abs(dh) / width, 0, 1) * np.clip(np.hypot(a, b) / cmin, 0, 1)
    t = np.radians(deg) * w
    lab[..., 1], lab[..., 2] = a * np.cos(t) - b * np.sin(t), a * np.sin(t) + b * np.cos(t)
    return np.clip(from_oklab(lab), 0, 1)           # clip = crude; gamut-map per transitions.md §4

def saturation(img, s=1.0, vib=0.0):                # vibrance boosts low-chroma pixels more
    lab = to_oklab(img); C = np.hypot(lab[..., 1], lab[..., 2])
    k = s * (1 + vib * np.clip(1 - C / 0.2, 0, 1))
    lab[..., 1:] *= k[..., None]
    return np.clip(from_oklab(lab), 0, 1)

def white_balance(img, neutral_rgb):                # von Kries in linear light
    l = lin(img); n = lin(np.asarray(neutral_rgb, float))
    return np.clip(unlin(l * (n @ Y709) / n), 0, 1)

def match(src, ref):                                # Reinhard-style mean/std match in OKLab
    a, b = to_oklab(src), to_oklab(ref)
    m = (a - a.mean((0, 1))) / (a.std((0, 1)) + 1e-6) * b.std((0, 1)) + b.mean((0, 1))
    return np.clip(from_oklab(m), 0, 1)

def scopes(img, bins=256):                          # QC numbers, no plotting needed
    y = luma(img); H, W = y.shape
    q = np.clip((y * (bins - 1)).astype(int), 0, bins - 1)
    wave = np.zeros((bins, W), int)
    np.add.at(wave, (q, np.broadcast_to(np.arange(W), (H, W))), 1)    # waveform: rows = level
    cb = (img[..., 2] - y) / 1.8556; cr = (img[..., 0] - y) / 1.5748  # BT.709 chroma
    vec, _, _ = np.histogram2d(cr.ravel(), cb.ravel(), 128, [[-.5, .5], [-.5, .5]])
    return dict(hist=np.bincount(q.ravel(), minlength=bins), wave=wave, vec=vec,
                hue_deg=np.degrees(np.arctan2(cr, cb)) % 360, sat=np.hypot(cb, cr),
                clip_lo=(y <= 1 / 255).mean(), clip_hi=(y >= 254 / 255).mean())

def write_cube(path, fn, n=33):                     # bake any per-pixel grade into a 3D LUT
    g = np.linspace(0, 1, n)
    b, gg, r = np.meshgrid(g, g, g, indexing="ij")  # red varies fastest in .cube
    out = fn(np.stack([r, gg, b], -1).reshape(-1, 1, 3)).reshape(-1, 3)
    with open(path, "w") as f:
        f.write(f"LUT_3D_SIZE {n}\n")
        f.writelines(f"{x:.6f} {y:.6f} {z:.6f}\n" for x, y, z in out)
```

Tested on synthetic gradients (16/16 checks: endpoints, pivots, monotonic curves, zero-luma split tone,
hue +30 deg at fixed L, keys ignore neutrals, WB, match, skin at 124.9 deg, `.cube` order).

## 12. Common mistakes

| Symptom | Root cause | Fix | Caught by |
|---|---|---|---|
| Palette hexes drift after the grade | global grade on a flat style | bake the look into the palette or sign off the grade | swatch probe on graded still |
| Contour bands in gradients | hard tonal range splits, steep curve on 8-bit | soft weights, gentler curve, dither | still at 200% |
| Skin goes orange/green | look applied without a skin secondary | qualify skin, hold it on the skin line | vectorscope |
| Blacks milky by accident | lift instead of offset/gain to balance; limited range shown as full | balance with offset; check range tags | waveform floor |
| Saturation jumps with contrast | S-curve on RGB channels | apply on luma | vectorscope before/after |
| Hue shift breaks gradients | hue-vs-hue > 30 deg or hard key | smaller angle, soft key | gradient still |
| Shots in a scene don't match | graded one by one | match to a hero shot, scopes side by side | split-screen sheet |
| LUT looks wrong | wrong input space, or clipped >1 values | technical transform first; LUT on the right space | grey ramp through the LUT |
| Teal/orange looks cheap | every shot pushed, skies turned teal | tint C <= 0.03, protect sky/greens | colour-script strip |
| Day-for-night unreadable | uniform darkening | rim/practical, sky darker, subject 0.1-0.2 L above ground | greyscale |
