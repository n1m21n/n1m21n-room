# Acting

A character performs a thought. The audience must see the thought before the action, read one idea at a time,
and believe the character is alive between actions. Per-part values for each emotion: `body-parts.md`.
Poses: `poses.md`.

## Contents

- 1. The thought beat (default offsets at 24 fps)
- 2. Holds
- 3. Gesture
- 4. Mouth: lip-sync or not
- 5. Acting to music (bars)
- 6. Emotional state as motion
- 7. Wrong-way looks and searching
- 8. Reaction timing to contact

## 1. The thought beat (default offsets at 24 fps)

```
 -8 f  stimulus    something changes (sound, movement, contact)
 -6 f  eyes        pupils / eye shapes shift toward it (optional 3-4 f blink = "processing")
 -5 f  brows       brows react 1-2 f after the eyes
 -3 f  head        head turns on an arc, chin leads, overshoot 3%
  0 f  body        shoulders, then hips; weight shifts
 +2 f  hands       hands / appendages arrive last (overlap)
 +6 f  settle      overshoot settles; a moving hold starts (breath continues)
```

| Character state | Eyes -> head | Head -> body | Why |
|---|---|---|---|
| Calm, curious | 4-6 f | 3-4 f | relaxed processing |
| Alarmed | 1-2 f | 1-2 f | nearly together, on ones |
| Sly / predator | 8-16 f | 6-12 f | eyes decide long before the body commits |
| Exhausted / limp | 6-10 f | 8-12 f | heavy body |
| Frozen with fear | eyes only | none | the body refuses: the eyes carry it |

### In code: one interpolator, three clocks

```
def act(a, b, te, th, tb):           # pose dicts a -> b
    out = {}
    for k in a:
        t = te if k in EYE_KEYS else th if k in HEAD_KEYS else tb
        out[k] = lerp(a[k], b[k], t)
    out["expression"] = lerp(a.ex, b.ex, te)        # the face changes with the eyes
    discrete keys (hand shape, prop held) switch at tb >= 0.5
    return out

# in a shot, u = 0..1 between two keys:
te = smooth(u / 0.55)                # eyes finish at 55% of the interval
th = smooth((u - 0.10) / 0.60)       # head starts at 10%, ends at 70%
tb = smooth((u - 0.25) / 0.75)       # body starts at 25%, ends on the key
```
Scale the start offsets by the state table (sly = larger, alarmed = smaller). To isolate a look inside a key,
build the intermediate key itself with `act(a, b, 1, 0, 0)` (eyes arrived, head and body not yet).

## 2. Holds

| Hold | Length | Contents |
|---|---|---|
| Accent hold (after a key) | 4-8 f | pose freezes, breath continues |
| Moving hold | any | 1-3% drift toward the next pose + breath + blink |
| Thinking hold | 12-36 f | eyes move (darts 2-3 f, holds 6-12 f), body still |
| Dead hold (shock) | 12-48 f | nothing moves, not even breath; once per film |
| Held pose before a snap | 6-24 f | still, then the snap in 2-4 f (scene-animation movement-tricks.md) |

Life layer over every hold:

| Thing | Value |
|---|---|
| Breath | 1 cycle / 2.5-4 s calm, 1-1.5 s scared; chest 1.5-3%, shoulders 1% |
| Blink | every 2-6 s (hash-scheduled from t, not random per frame); 4 f: half, closed, closed, half; double-blink when thinking |
| Drift | head 0.5-1% wander on noise < 0.5 Hz; never perfectly centred |
| Fidget | one small action every 2-4 bars when idle (finger tap, swallow, tilt) |
| Eye darts | 2-3 f move, 6-24 f hold; smooth pans only when tracking a moving thing |

## 3. Gesture

- One gesture per thought: anticipation (2-4 f), accent on the stressed beat / word, hold or drift-back (8-16 f).
- Hands lead with the wrist, fingers follow 1-2 f; never all fingers parallel (fan 5-15 deg).
- Head and hands disagree slightly (2 f) or the gesture looks puppeted.
- Self-touch (neck, face, knee) = anxiety; open palms = honesty; fists = tension. Library in body-parts.md.

## 4. Mouth: lip-sync or not

| Choice | When | How |
|---|---|---|
| No lip-sync | music videos, stylised mouths (spiral, beak), no dialogue | mouth shape = emotion; changes with the eyes (te) |
| Mood mouth on the music | sung vocals, stylised | open on vocal phrases (vocal envelope smoothed 80-120 ms), closed in gaps |
| Full visemes | dialogue | phoneme set in body-parts.md; key 1-2 f BEFORE the sound; hold MBP 2 f |

Mouths on twos even when the camera is on ones; never change a viseme every frame.

## 5. Acting to music (bars)

| Music event | Acting response |
|---|---|
| Kick / beat | ONE beat-locked part (head nod or shoulder), ease-out 1/8 beat |
| Bar downbeat | small pose accent or a cut |
| Phrase downbeat (4 / 8 bars) | new key pose or a new relationship (closer, tighter, looking away) |
| Off-beat hats | secondary ticks (tongue flick, finger tap) |
| Build-up | tension, not motion: stiller body, wider eyes, faster breath |
| Drop | big key lands ON the downbeat; anticipation on the beat before |
| Breakdown | no beat-locked motion; breath and drift on threes |
| Silence | dead hold or one slow move |

Place keys on the bar grid first (`bar.beat` labels), then shift 1-2 f early so the pose reads on the hit.

## 6. Emotional state as motion

| State | Motion signature |
|---|---|
| Calm | breath 3-4 s, blinks 3-6 s, eyes lead 4-6 f |
| Curious | long eye lead, small head arcs, lean in over 12-24 f |
| Alarmed | ones, short lead, shoulders snap up in 2-3 f |
| Aware of a threat | eyes track on ones, head on twos, body still |
| Constrained / choked | tremor 1-2% on ones, struggle beats per bar, each attempt weaker |
| Release | follow-through, threes, long ease-out (24-48 f) |
| Dazed | drift on threes, gaze unfocused |
| Dreaming | weightless, limbs lag 6-10 f, threes |
| Predator, calm | still, linear creep, no squash, no blink |

Pose values for each: `poses.md` §5 and the combo table in `body-parts.md`.

## 7. Wrong-way looks and searching

A searching character looks the wrong way first (1-2 beats), then finds the target; the audience is ahead of
him (suspense). The eyes find it, the head follows 3-6 f later, the body freezes rather than turns.

## 8. Reaction timing to contact

Victim reacts 2-6 f after contact (shock), 0-2 f if expecting it. Big reaction = small flinch in, then the
large move. Struggles: 3-4 attempts, each weaker and later than the last, then a release pose.
See `scene-animation/references/interaction.md`.
