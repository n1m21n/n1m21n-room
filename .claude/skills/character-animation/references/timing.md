# Timing at 24 fps

## 1. Ones, twos, threes

| Rate | Poses / s | Feel | Use |
|---|---|---|---|
| Ones | 24 | smooth, fast, slick | strikes, flinches, takes, fast hands, camera, FX, anything the camera tracks closely |
| Twos | 12 | hand-made, deliberate | default for characters |
| Threes | 8 | lazy, dreamy, weightless | dream sections, breakdowns, slow drift |
| Fours+ | <= 6 | stop-motion / limited | stylised jerk, a "broken" moment |

Rules:
- One rate per part per moment; mixing rates on one part = jitter.
- Characters on twos, camera on ones: a camera move over a character on twos is fine and reads as hand-made.
- A camera that TRACKS a character on twos must follow the continuous pose (sampled at ones), or the frame
  judders every other frame. Compute the camera target from the unstepped `state(t)`.
- Switch a character to ones for any move that travels more than ~1/10 of the screen per frame.
- Stepping in code: `t_char = floor(t * 12) / 12` for twos; `floor(t * 8) / 8` for threes. Step the CLOCK of
  the character, not the drawing, so everything that belongs to the character steps together.

```
def frame_state(t):
    tc = stepped(t, 12)                  # character clock on twos
    pose = character_state(tc)           # acting, breath, blink: all stepped
    cam  = camera_state(t)               # ones
    cam.target = face_point(character_state(t))   # unstepped, for a smooth track
    fx   = fx_state(t)                   # ones
```

## 2. Frame counts (24 fps)

| Action | Frames | Notes |
|---|---|---|
| Blink | 3-6 (default 4: half, closed, closed, half) | double-blink 10-12 f total |
| Eye dart | 2-3 move, 6-24 hold | |
| Head turn 90 deg | 6-12 (calm), 3-5 (alarmed) | dip or lift in the middle |
| Nod | 6-10 per nod | on the beat: down on the beat, ease-out 1/8 beat |
| Take (surprise) | anticipation 4-8, extreme 2-4 on ones, hold 6-12, settle 8-12 | |
| Double take | glance 6-8, back to start 4, hold 4-8, snap back 3-4 | |
| Reach / grab | 8-16 | hand closes 2-4 f after contact |
| Stand up from seated | 18-30 | anticipation lean forward 6-8 |
| Sit down | 16-24 | ease-in to the seat, 2-4 f squash |
| Walk step (normal) | 12 (cycle 24 = 1 s) | brisk 8-10, slow 16, sneak 18-24 |
| Run step | 6-8 (cycle 12-16) | sprint 4-5; one or two airborne frames per step |
| Jump | anticipation 6-10, airborne by height, land squash 2, recover 4-6 | |
| Punch / strike | anticipation 6-12, hit 2-3 on ones, hold 2-4, recover 6-10 | |
| Snake strike | coil-back 12-24, stare 2-6, strike 2-3, recoil 6-10 | |
| Fall from height h (m) | `24 * sqrt(2h / 9.81)` | 1 m = 11 f, 2 m = 15 f; accelerate (ease-in) |
| Settle of a soft part | 6-12 | |
| Breath | 60-96 calm, 24-36 scared | |

Gravity cheat: real falls feel slow on screen; cut 10-20% of the frames for weight.

## 3. Walks, runs, jumps

Cycle keys, frames per step by walk type, runs, jumps, turns, sit / stand: `locomotion.md`.

## 4. BPM to frames

`f_beat = 24 * 60 / BPM`, `f_bar = 4 * f_beat`.

| BPM | f / beat | f / bar | f / 1/8 note |
|---|---|---|---|
| 90 | 16.0 | 64.0 | 8.0 |
| 100 | 14.4 | 57.6 | 7.2 |
| 120 | 12.0 | 48.0 | 6.0 |
| 128 | 11.25 | 45.0 | 5.6 |
| 140 | 10.29 | 41.1 | 5.1 |
| 153 | 9.41 | 37.6 | 4.7 |
| 170 | 8.47 | 33.9 | 4.2 |

- Compute every key from `t = T0 + ((bar-1)*4 + (beat-1)) * 60/BPM` (T0 = first downbeat in the audio) and
  round to the nearest frame; never accumulate frame counts (drift).
- Hits: the pose reads 1-2 f BEFORE the sound (the eye is slower than the ear).
- Characters on twos: put keys on even frames so the hit frame is a drawn pose, not a held one.

## 5. Tempo of acting vs tempo of music

| Music | Character motion density |
|---|---|
| Fast, busy (140+) | fewer, bigger keys; half-time acting (one key per 2 beats or per bar) |
| Mid (100-130) | key per beat for dance, per bar for acting |
| Slow (< 90) | keys per bar or per phrase, long holds |
| Breakdown / ambient | threes, drift, no beat lock |

Never move on every beat for more than 2 bars unless the character is literally dancing.
