# Movement tricks that sell motion in 2D

2D animation on twos cannot rely on motion blur. These devices tell the eye "that was fast / that hit hard".
They are OPT-IN per project: read `BRIEF.md` §7 first. Some owners want none (camera only); then use the
camera alternatives in the last column of the table in §10.

All timings at 24 fps. Draw FX on ones even when characters are on twos.

## Contents

- 1. Smears
- 2. Multiples
- 3. Speed lines
- 4. Impact frames
- 5. Anticipation stretch
- 6. Hold-then-snap
- 7. Camera shake without blur
- 8. Ghosting trails
- 9. On-beat accents
- 10. When FX are off: camera alternatives
- Case study (example)

## 1. Smears

| Type | Frames | How |
|---|---|---|
| Stretched smear | 1-2 | the fast part drawn stretched along its path (2-4x its length), thinner in the middle |
| Ghost smear | 1-2 | 2-4 translucent copies along p0 -> p1 under the real one, alpha 0.25 / 0.4 / 0.6 (oldest faintest) |
| Line smear | 1-2 | the part's outline continues as 3-5 lines back along the path |

```
def smear(draw_at, p0, p1, n=3, alpha=(0.25, 0.4, 0.6)):
    for k in range(n):
        pos = lerp(p0, p1, (k + 1) / (n + 1))
        with layer_alpha(alpha[k]): draw_at(pos)
    speed_lines(p0, p1); draw_at(p1)
```
Use only when travel per frame > 1/3 of the part's length. Never hold a smear for more than 2 f.

## 2. Multiples

Draw the fast part 2-4 times on one frame at successive positions, fully opaque (cartoon) or fading (graphic).
Classic for fast hands, feet in a run, a head shake, wings. 1-2 f.

## 3. Speed lines

- 3-7 lines parallel to the motion, behind the object, length 0.5-1.5x the travel of the last frame.
- Uneven lengths and spacing (never a comb); line width = 0.4-0.6x the outline width.
- Life 2-4 f, fading or retracting toward the object.
- Background speed lines (whole frame streaks) for "the world rushes": 6-12 f max.

## 4. Impact frames

| Device | Frames | Notes |
|---|---|---|
| Flash frame (invert / single flat colour / white) | 1-2 | strongest hit; max 2-3 per film; photosensitivity: never > 3 flashes per second |
| Impact pose held | 2-4 | the hit pose freezes (hit-stop), then the recoil |
| Impact ring / burst | 4-8 (0.15-0.3 s) | expanding ring, thins as it grows (stroke 14 -> 2 px), 6-8 radial ticks |
| Dust / debris | 6-12 | 4-12 pieces, gravity, fade |
| Camera hit (see §7) | 6-10 | shake with decay |

Hit-stop: freeze both bodies for 2-4 f at contact, then release with the recoil. Sells weight more than any FX.

## 5. Anticipation stretch

The frame before a fast move stretches the body opposite to the move by 5-15% (cartoon) and the move starts
from it. For a strike: coil-back 12-24 f, hold 2-6, strike 2-3 f on ones, 1 frame overshoot at 105%.

## 6. Hold-then-snap

```
hold 6-24 f (still, moving hold only)  ->  snap 2-4 f (ones, ease-out expo)  ->  overshoot 3-8%  ->  settle 6-12 f
```
The longer the hold, the harder the snap reads. Put the snap on the downbeat; the hold on the bar before.
Works for head turns to camera, eyes opening, a squeeze, a cut-in camera move.

## 7. Camera shake without blur

```
def shake(t_since_hit, amp=6.0, hz=18.0, decay=0.35):
    e = exp(-t_since_hit / decay)
    return (amp * e * sin(2*pi*hz*t), 0.5 * amp * e * cos(2*pi*hz*1.3*t))
```
| Hit | Amp (px at 1080p) | Decay |
|---|---|---|
| Light (footstep, small hit) | 2-4 | 0.15-0.25 s |
| Medium (squeeze, slam) | 5-8 | 0.3-0.4 s |
| Heavy (explosion, drop) | 10-20 + 1-2 deg roll | 0.5-0.8 s |
- On ones, translation (+ small roll), NO motion blur; the image stays sharp.
- Shake the camera, not the characters (characters keep their twos).
- Never continuous shake for > 1 bar; it stops reading and tires the eye.

## 8. Ghosting trails

Previous 2-6 positions of a moving thing drawn with alpha decaying 0.5 -> 0.1 (exponential). For dream / psychedelic
states, spirits, speed. Sample positions from state(t - k * dt) (pure function of t, no accumulation buffer).

## 9. On-beat accents

| Accent | Frames | Use |
|---|---|---|
| Pose accent | key 1-2 f before the beat, hold 4-8 f | any hit |
| Squash on the beat | 2 f squash, 4 f recover | bouncy brands |
| Prop wobble | spring on the beat, damping 0.3-0.5, 0.3-0.6 s | lamps, plants, frames |
| Palette flash | 1-4 f, 10-30% value shift | bar downbeats |
| Cut | on the downbeat | strongest accent of all |
| Scale pulse | 2-4% on the kick, ease-out 1/8 beat | motion design |

Max 1-2 accent types per section; stacking them all on every beat flattens everything.

## 10. When FX are off: camera alternatives

| FX | Camera / edit alternative |
|---|---|
| Smear / speed lines on a fast move | cut on the move (match on action), or a 4-6 f whip pan |
| Impact frame | hard cut to a closer shot on the hit, or a 1-bar push (crash zoom 6-10 f) |
| Shake | dutch roll snap 3-6 deg on the downbeat, or a cut-in |
| Ghosting | a slow push with the subject still (tension) |
| Speed of a creature | shorter shots, closer framing, the creature crossing frame edge to edge in 1 beat |
| Hit-stop | the cut itself: hold the last frame of A 2 f, then B |

## Case study (example)

`~/music videos/ek-pinjare-mai/lib/fx2d.py` implements `smear`, `speed_lines`, `impact`, `shake`, `shake_marks`
(all pure functions of t, FX on ones). The owner rejected all of them for that film (r11c: "no fx, pure music;
the camera does the work") and rejected lens distortion / focus blur (r11e). Its big moments use cuts, crash zoom,
dutch flips, a single dolly zoom and match cuts instead.
