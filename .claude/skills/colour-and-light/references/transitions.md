# Colour transitions

Any animated colour change (theme swap, palette shift, flush, beat pulse, gradient drift) interpolates in a
perceptual space. sRGB interpolation darkens and greys the midpoint.

## 1. Why sRGB fails (measured)

| From -> to | sRGB midpoint | OKLab midpoint | Problem |
|---|---|---|---|
| orange (232,146,26) -> teal (58,189,176) | (145,168,101) olive, L 0.70 | (169,172,120), L 0.73 | sRGB dips in L and goes olive |
| red (255,46,74) -> mint (63,224,176) | (159,135,125) grey-brown, chroma 0.033 | (202,157,126), chroma 0.069 | sRGB loses half the chroma |
| yellow (255,255,0) -> blue (0,0,255) | (128,128,128) grey, chroma 0 | (108,171,199), L 0.71 | complementary pairs die to grey in sRGB |

OKLab keeps lightness steady; for complementary pairs even OKLab passes near grey, so route through OKLCH or
a third colour (section 3).

## 2. The math (numpy)

```python
M1 = np.array([[0.4122214708, 0.5363325363, 0.0514459929],
               [0.2119034982, 0.6806995451, 0.1073969566],
               [0.0883024619, 0.2817188376, 0.6299787005]])
M2 = np.array([[0.2104542553, 0.7936177850, -0.0040720468],
               [1.9779984951, -2.4285922050, 0.4505937099],
               [0.0259040371, 0.7827717662, -0.8086757660]])

def lin(c):   # sRGB 0..1 -> linear
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)

def unlin(c):
    return np.where(c <= 0.0031308, 12.92 * c, 1.055 * np.abs(c) ** (1 / 2.4) - 0.055)

def to_oklab(rgb):                 # rgb (..., 3) in 0..1
    return np.cbrt(lin(rgb) @ M1.T) @ M2.T

def from_oklab(lab):
    return unlin((lab @ np.linalg.inv(M2).T) ** 3 @ np.linalg.inv(M1).T)

def to_oklch(lab):
    L, a, b = lab[..., 0], lab[..., 1], lab[..., 2]
    return np.stack([L, np.hypot(a, b), np.arctan2(b, a)], -1)
```

- Lerp in OKLab: `lab = a + (b - a) * u`.
- Lerp in OKLCH: L and C linearly, hue along the shorter arc (`dh = (h1 - h0 + pi) % (2 pi) - pi`).
- Use OKLCH when hues are within about 120 deg (keeps chroma, sweeps hue); OKLab for larger gaps or
  when one end is near-neutral (hue undefined at C ~ 0: take the other end's hue).

## 3. Avoiding muddy midpoints

| Case | Do |
|---|---|
| Two saturated hues < 120 deg apart | OKLCH, shorter arc |
| Complementary (~180 deg) | OKLCH with a chosen arc direction (through the warmer side usually), or a 3-stop path via a bright mid hue |
| Saturated -> neutral | OKLab; optionally keep C until u 0.6 then drop (ease the chroma) |
| Light theme <-> dark theme | tween L only with ease-in-out; text lags the bg by 50-100 ms; keep text >= 4.5:1 every frame or hide it |
| Dimming toward black | sRGB mix acceptable; OKLab better if hue drift is visible |

## 4. Gamut mapping

- After interpolation, an OKLab colour may fall outside sRGB. Reduce chroma at the same L and hue until it fits
  (binary search on C, 8-12 steps). Never clip channels independently (hue shifts).
- Fluorescent ink colours and very saturated cyans/greens are the usual offenders.

## 5. Timing

| Change | Duration | Reads as |
|---|---|---|
| Beat pulse | attack 40-80 ms, release 200-400 ms ease-out | rhythm |
| Event (hit, reveal) | 0.1-0.5 s, or a hard cut | event |
| Mood shift | >= 1.5 s, ease-in-out | mood |
| Act shift | 2-8 s or a cut on a section boundary | story |
| Gradient drift | 4-12 s per cycle, hue rotation <= 30 deg/s, L variance < 0.1 | ambience |

- Change one variable at a time (hue OR ground lightness).
- Dark gradients band in 8-bit: add 1-2% noise/dither, or encode 10-bit (see `compositing/references/finishing.md`).

## 6. Midpoint test

Render the frame at u = 0.5 of every colour transition (and u = 0.25, 0.75 for long ones) next to both ends.
Fail if the midpoint is visibly darker, greyer, or browner than both ends, or if any text drops below
its contrast minimum.

## 7. Case note

`room2d._mix` and `man2d._mixhex` in ek-pinjare-mai lerp hex in sRGB. Fine for `DIM` (toward near-black night)
and coral -> magenta flush (close hues); a teal -> orange change through the same helper would go olive.
