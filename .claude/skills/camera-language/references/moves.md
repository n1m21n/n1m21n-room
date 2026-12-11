# Camera moves

A move must earn its place: follow, reveal, or change pressure. Otherwise lock the camera.
Timing below assumes 24 fps; at a BPM, convert with beat = 60/BPM s, bar = 4 beats. Snap move starts and ends
to the music grid (start on a downbeat or the "and" before it, land on a downbeat).

## 1. Move vocabulary

| Move | What changes | Means | Duration | Ease | Notes |
|---|---|---|---|---|---|
| Push in (dolly in) | camera toward subject | pressure, realisation, focus, intimacy | 2-4 bars / 3-8 s; scale 1.00-1.08 slow, 1.0-1.3 strong | ease-in-out (sine/cubic) | the workhorse; slow push makes a static hold alive |
| Pull out (dolly out) | camera away | isolation, reveal context, ending | 2-6 s | ease-in-out or ease-out | reveals what surrounds the subject |
| Zoom in/out | focal length (2D: uniform scale) | attention, voyeur, 70s style | 1-4 s | ease-in-out | no parallax: feels flatter and more "looked at" than a dolly |
| Crash zoom | fast zoom | shock, comedy, punch on a hit | 3-8 frames | ease-in expo, land hard | land exactly on the hit frame; often followed by a hold |
| Creep | very slow push | dread, waiting | 4-16 bars; scale 1.00-1.05 | linear-ish with eased ends | viewer should barely notice |
| Pan | yaw on the spot | follow, survey, connect two things | survey 4-8 s | ease-in-out | speed limit: see section 3 |
| Tilt | pitch on the spot | reveal height (tilt up = awe, threat), follow down | 2-4 s | ease-in-out | tilt-up from feet to face = arrival of power |
| Truck / track | camera slides sideways | travel with a subject, parallax showcase | as long as the action | ease-in-out or matched to subject | fg objects wiping past add speed |
| Pedestal / boom | camera rises/falls vertically | rising = hope, scope; falling = burden | 2-4 s | ease-in-out | in 2D: vertical translate + parallax |
| Crane / jib | rise + travel + tilt | scope, grand opening/ending | 4-10 s | ease-in-out | combine boom + tilt so the subject stays framed |
| Orbit / arc | camera circles subject | importance, product hero, confrontation | 90 deg in 3-6 s; 360 in 8-16 s | ease-in-out or constant | keep subject at the same screen point |
| Handheld | small random translate + roll | documentary, panic, struggle | continuous | noise | 0.5-1.5% amplitude, 0.2-0.6 deg roll |
| Whip pan | very fast pan with blur/smear | transition, energy, time jump | 4-10 frames | ease-in-out with peak speed mid | cut inside the whip to a matching whip |
| Roll | rotation around lens axis | disorientation, dream, transition | 1-4 bars | ease-in-out | see dutch in `shots-and-angles.md` |
| Dolly zoom (zolly) | dolly + zoom opposite, subject constant | vertigo, realisation, unreality | 2-4 bars | ease-in-out on the zoom ratio | once per film; see section 4 |
| Follow / lock-on | camera tracks a moving subject | we are with them | as action | critically damped lag 2-6 frames | lag reads as weight |
| Rack focus | focus distance | shift attention between planes | 12-24 frames | ease-in-out | 3D/live only; in 2D shift contrast instead |

## 2. Easing and timing rules

- Camera ease is ease-in-out by default. Ease-out only (fast start) is for moves that begin on a hit.
- Ease-in only (slow start, hard stop) is for crash zooms landing on a hit.
- Minimum move length 1 bar or 36 frames; shorter reads as a mistake unless it is a crash/whip (3-10 frames).
- Hold 0.5-1 beat (12-24 frames at 120 BPM) after a move lands before cutting, so the landing reads.
- Interpolate scale/zoom geometrically: `z = z0 * (z1/z0) ** ease(u)`. Linear `z0 + (z1-z0) u` slows as it closes in.
- Rotation (roll, orbit angle) interpolates linearly in angle with an ease; take the short way round.
- Follow cameras: smooth with a critically damped spring or exponential lag `c += (target - c) * (1 - exp(-dt/tau))`,
  tau 0.08-0.25 s; never snap the camera to a jittery target (characters on twos jitter on ones).
- A camera move should start before the subject's action peak or exactly on it, never after (it then chases).

## 3. Speed limits (24 fps, no motion blur)

| Background motion per frame | Result |
|---|---|
| < 0.6% of frame width | smooth (full-width pan in 7 s or more) |
| 0.6-1% | acceptable with motion blur or soft detail |
| 1-8% | strobe / judder band: avoid for more than 6 frames |
| > 8% (frame width in 12 frames or fewer) | whip: reads as a transition; smear or cut inside it |

- Fine high-contrast detail (stripes, grids, text) strobes first; slow down or simplify the bg during pans.
- Characters on twos + camera on ones: a pan across a character on twos makes the character's edges step;
  keep the character's screen position driven by the camera on ones (pose on twos, position on ones).
- Shake: frequencies 0.5-3 Hz layered (2-3 sine/noise octaves); above 6 Hz reads as vibration (impact only,
  6-18 Hz for 0.2-0.4 s with exponential decay).

## 4. Dolly zoom

Keep the subject's screen size constant while the field of view changes.
Physical: distance d and focal f change together, `f/d = const` (equivalently `d * tan(fov/2) = const`).

| Variant | Camera | Background | Reads |
|---|---|---|---|
| In-zoom-out (dolly in, zoom out) | gets closer, lens widens | stretches away, grows apparent depth | dread, the world recedes |
| Out-zoom-in (dolly out, zoom in) | gets farther, lens lengthens | rushes forward, compresses | realisation, the world closes in |

- Ratio: background scale change 2x-3x over 2-4 bars; subject scale change 0 (allow under 2% drift).
- Use once per film at the biggest internal moment; with a freeze or a held breath after it.
- 2D fake: see `per-medium.md` (scale bg by z, scale the subject by k = z0/z about its own pivot).

## 5. Move -> meaning cheat sheet

| I want the viewer to feel | Move |
|---|---|
| "something is wrong" | creep in, or slow dutch roll |
| "here is the place" | crane down / pull out from a detail |
| "they realise" | push in or dolly zoom |
| "they are alone" | pull out, high |
| "it is coming" | floor track toward, low |
| "this is the hero (product)" | low orbit 60-120 deg or slow push, 50-85 mm |
| "now something new" | whip or match cut |
| "it is over / rest" | lock off, wide |

## 6. Checks

- Every move in the shot list has: reason, start/end framing, frames, ease, music event at start and land.
- No two camera ideas overlap in one moment unless designed together (push + dutch planned as one beat).
- Per-frame background speed printed for pans/tracks; none in the 1-8% band for longer than 6 frames.
- Zoom stills at u = 0, 0.25, 0.5, 0.75, 1 show equal size ratios (geometric interpolation).
