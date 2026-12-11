# Portals, nested worlds, zoom transitions, Droste loops

## Contents

- 1. Definitions
- 2. Nested drawing
- 3. The dive (exponential zoom)
- 4. Circular Droste (a world that contains itself), seamless loop
- 5. Rectangular / log-polar Droste (Escher spiral)
- 6. Portal design rules
- 7. Checks
- Case: ek-pinjare-mai

## 1. Definitions

| Term | Meaning |
|---|---|
| Portal | a closed shape in world i (door, window, eye, mouth, screen) that shows world i+1 inside it |
| Fit | how world i+1's frame (W x H) maps into the portal's bounds: **cover** (fills the bounds, cropped by the portal shape) or **contain** (fits inside, letterbox visible) |
| Nesting depth | how many worlds are drawn inside each other in one frame |
| Dive | a zoom from world i into its portal until world i+1 fills the frame |
| Droste | a world that contains itself (recursion), zoomed for an endless loop |

Use **cover** fit for seamless dives (nothing outside world i+1's frame is ever needed). Contain fit leaves
a visible border at the cut point.

## 2. Nested drawing

```python
def draw(P, i, st, depth=1):
    portal = WORLDS[i](P, st)                       # draws world i, returns its portal path
    if depth > 0 and i + 1 < len(WORLDS):
        b = portal.bounds
        k = max(b.w / W, b.h / H)                   # cover fit
        with clip(P, portal), transform(P, translate(b.cx - W/2*k, b.cy - H/2*k), scale(k)):
            draw(P, i + 1, dict(st, t=st["t"] + dt), depth - 1)   # time offset so worlds are not in lockstep
    else:
        fallback(P, portal)                          # what the portal shows when not nested (night sky, pupil)
    rim(P, portal)                                   # rim drawn last, over the nested world
```

| Rule | Value |
|---|---|
| Depth | 2 levels as vectors is enough for any dive (level 3 is < 1 px of detail); deeper = cached bitmaps |
| Line widths | do not scale with zoom inside nests (line in screen px), or nested worlds become hairlines / blobs |
| Time offset | each nested level gets t + dt (e.g. 1.7 s) so motion is not mirrored |
| Veil | what the portal shows from outside (night, pupil) fades out as the dive enters |

## 3. The dive (exponential zoom)

A linear zoom feels like it slows down as it goes in. Zoom by powers:

```
s(z) = (1/k) ** z        # z: 0 -> 1 ; k = cover scale of the portal ; s(1) = 1/k = portal fills the frame
pivot(z) = portal_centre + (frame_centre - portal_centre) * z      # pivot drifts to frame centre
screen = frame_centre + s(z) * (world_point - pivot(z))
```

| Rule | Why |
|---|---|
| Scale is exponential in z | constant perceived speed (each equal step of z multiplies scale by the same factor) |
| Pivot drifts portal centre -> frame centre | at z = 1 world i+1 is exactly centred; z = 1 of world i == z = 0 of world i+1 |
| Cut at z = 1 | switch to drawing world i+1 at z = 0: identical pixels, invisible cut |
| Timing | z eased in-out over the dive, or linear in z for a constant rush; one dive per 1-2 bars in music films |
| Check | render frame z = 0.999 of world i and z = 0 of world i+1; diff < 1% |

Zoom-out (reverse): run z 1 -> 0 and step i downward; same seam rule.

## 4. Circular Droste (a world that contains itself), seamless loop

Setup: one still world (frozen pose) with a round portal of radius r_px at the frame centre (e.g. a round
mouth). The camera pushes into the portal forever.

```
half = hypot(W, H) / 2            # half-diagonal of the frame: the circle that just covers the screen
Z    = half / r_px                # zoom factor from "portal at rest" to "portal covers the screen"
z    = Z ** tau                   # tau 0 -> 1 per loop
```

| Step | Detail |
|---|---|
| Level image N | render the world as a square of side 2 x half (covers the screen at any rotation); paste a shrunk copy of N inside its own portal disc, repeat 5-6 times (deeper levels are < 1 px) |
| Frame at tau | draw the world at zoom z (vector, sharp), then paste N scaled to the disc's on-screen radius r_px x z, masked by the disc |
| Seam | at tau = 1 the disc radius = half: the disc covers the whole screen and shows exactly the tau = 0 frame. Loop with no visible edge |
| Disc radius | portal disc slightly larger than the drawn portal (e.g. 1.18 x) so no portal rim colour leaks at the seam |
| Speed | loops per bar; for an accelerating loop use an exponential rate r(x) = r0 e^(kx) and integrate the phase; scale so the total is an integer number of loops at the cut |
| Freeze everything | boil, grain, sway clocks frozen during the Droste or the levels differ and the seam shows |

Accelerating loop phase (x = bars since start, X = total bars, N = integer loops):

```
kk  = ln(r1 / r0) / X
phi = r0 * (exp(kk * x) - 1) / kk
phi *= N / (r0 * (exp(kk * X) - 1) / kk)     # lands on exactly N loops at x = X
tau = phi % 1
```

## 5. Rectangular / log-polar Droste (Escher spiral)

For a rectangular self-similar picture (picture in a picture), the Escher spiral warps it with the complex
map `w = z^((2 pi i + ln s) / (2 pi i))` (s = self-similar scale; use the reciprocal exponent when sampling source pixels from output pixels): log-polar coordinates turn scaling into a
rotation and the spiral loops when rotated by 2 pi. Use only when the brief wants the spiral; the circular
push-in above is simpler, sharper and has no warping.

## 6. Portal design rules

| Rule | Value |
|---|---|
| Brightest spot | the portal rim is the highest-contrast element in its world (eye goes there next) |
| Shape | the portal's shape belongs to the world (door, sail, pupil, mouth); its rim is the family constant |
| Size at rest | 15-35% of frame height; smaller = longer dive |
| Position | on a third or centre; the sky / motif radiates from it |
| What leads in | the lead character or the motif flows toward it before the dive (a sweep across frame, then the dive) |

## 7. Checks

| Check | Pass |
|---|---|
| Dive seam | z 0.999 (world i) vs z 0 (world i+1): mean diff < 1% |
| Droste seam | tau 0.999 vs tau 0: diff ~ codec noise |
| Loop count | integer at the cut |
| Line width | nested worlds keep screen-px line widths |
| Clocks | boil / grain frozen during a self-similar loop |

## Case: ek-pinjare-mai

- `lib/dream2d.py`: `draw(P, i, st, depth)` cover-fits world i+1 in world i's portal, t offset +1.7,
  fallback = night sky with stars; `dive(P, i, z)` with `kz = (1/k) ** z` and the pivot drifting to frame centre
  so z = 1 is exact; `snake_dive` = sweep across frame, loop, dive.
- `render2d.py` `droste_frame`: owner r11e "circular, a mouth inside a mouth inside a mouth, must loop
  seamlessly": `Z = half_diagonal / disc_radius`, `z = Z ** tau`, level image nested 6 deep, disc 1.18 x the spiral
  so no yellow rim shows (r11f); loop accelerates 0.5 -> 4 loops per bar over 12 bars, 20 loops total
  (`film2d.droste_tau`).
