# Creatures

Animate by the creature's own mechanics. Long bodies follow their head; legged animals move by gait order;
birds by wing cycle. Biped walks / runs / jumps: `locomotion.md`. Two-body contact (snake on a person, bird on
a hand): `scene-animation/references/interaction.md` and `layering-2d.md`.

## Contents

- 1. Snakes
- 2. Quadrupeds
- 3. Birds
- 4. Other bodies
- Case study (example)

## 1. Snakes

### Anatomy for animators

| Part | Rule |
|---|---|
| Head | spade (viper, menace) or rounded (colubrid, friendly); brow ridge over high-set eyes for menace |
| Eyes | vertical slit = predator; no eyelids = no blinks; pupil dilates (slit -> round) when excited |
| Neck | 1-1.5 head lengths behind the head, slightly narrower than the head |
| Body | thickest at about 1/3 of the length from the head side; tapers fast over the last 20-25% to the tail |
| Length | 20-35 head lengths |
| Size vs co-star | one SIZE constant set against the other character (e.g. body width = his forearm, head = half his head width) |
| Pattern | bands / chevrons pointing to the head read as "forward"; spacing about 1 head length |

### Follow-the-leader locomotion (`travel`)

The body is the head's trail: every body point lies on the path the head already passed. The body cannot
slide sideways, and every in-between is legal if the final pose is legal.

```
def travel(path, z_path, u, lead, z_lead):
    """path: tail -> head of the FINAL pose (already checked against every other body).
    lead: route the body comes in along, ending at path[0] (often off-frame).
    u: 0..1 head position along path; u = 1 is exactly the final pose."""
    full   = spline(lead + path)
    z_full = [z_lead] * len(lead) + z_path         # depth belongs to the PATH, not to the body
    L      = arclen(path)                          # snake length = the final path's length
    s_head = arclen_to(path[0], full) + u * L
    if s_head - L < 0: extend the lead straight back (off-frame)
    keep   = samples of full with s_head - L <= s <= s_head
    return keep.points, interp(z_full, by arc length, at keep)
```

Rules:
- Lead-in tangent continues the path's first segment (no V / hairpin at the join).
- The serpentine wave is added on top as a lateral offset, NOT baked into the path.
- Speed: calm 0.3-0.6 body lengths / s, hunting ~1, strike 10+.

### Serpentine wave

```
offset(s) = A(s) * sin(2*pi * (s - s_head) / wavelength) * normal(s)
A(s)      = A0 * ramp(1.0 at the tail -> 0.15 at the head)     # head stays steady
A0        = 0.08-0.15 x body length ; wavelength = 0.25-0.4 x length
A        *= clip(1 - k_turn * |path curvature|, 0, 1)          # damp on turns, or the wave kinks the body
```
Keep the wave fixed relative to the ground (phase in path coordinates) so the body slides through it; a wave
that moves with the head looks like swimming in place.

### Other gaits

| Mode | When | Recipe |
|---|---|---|
| Rectilinear | stalking, slow creep | straight path, no wave, belly ripple only; most menacing |
| Concertina | climbing, narrow spaces | S-folds bunch, anchor, head extends; 1 beat go, 1 beat hold |
| Sidewinding | shock moment on open floor | body lifts in sections, contact patches move diagonally |
| On a surface | walls, ledges, furniture | path lies ON the surface at that surface's depth scale; never floats in front of it |

### Head behaviour

- Head stabilisation: steady while the body moves; low-pass the head angle 3-6 f.
- Looks first: head tilts to the target 6-16 f before the body commits (predator lead, acting.md §1).
- Tongue: bursts of 2-4 flicks, each 4-6 f (out 2, flutter 2, in 1-2), bursts every 1-3 s; more when
  investigating; never during a strike. In a musical film put bursts on off-beat hats.
- Head angle is its own parameter (`head_ang`), interpolated by shortest angle `(b - a + 180) % 360 - 180`.

### Signature actions

| Action | Keys |
|---|---|
| Rear up | front third lifts into an S / question mark, head level; 1-2 bars, ease-in-out |
| Strike | S-coil pulls back 10-20% over 12-24 f, hold 2-6 f (the stare), strike 2-3 f on ones, linear; mouth opens 120-150 deg on the last frame; recoil 6-10 f |
| Coil at rest | flat spiral, head on top; breath 1% |
| Wrap round an object | 1-3 turns as a stadium round the object's cross-section; back half behind, front half over (layering-2d.md) |
| Constriction | each squeeze tightens 5-10% on the victim's exhale; coils slide slowly along the body |
| Investigate | head hovers 1-2 head lengths from the target, small arcs, tongue bursts |
| Ouroboros | head meets tail tip; ring closes on a downbeat |

### Wraps that change over time (`wrap_between`)

Never lerp two wrap point-lists. Interpolate the wrap's PARAMETERS (centre, radii, turns, squeeze, exit control
points relative to the coil end) and rebuild the wrap each frame; every in-between is itself a valid wrap.

```
def wrap_between(a, b, t):          # a, b = parameter dicts of two legal wraps
    p = {k: lerp(a[k], b[k], t) for k in ("cx", "cy", "rx", "ry", "turns", "squeeze")}
    p["exit"] = [lambda end: lerp(fa(end), fb(end), t) for fa, fb in zip(a.exit, b.exit)]
    return build_wrap(**p)
```

Coil shape: a stadium (ellipse core offset outward by r_e >= 0.5 x body width), not a flat ellipse. A flat
ellipse's ends bend at radius ry^2/rx, tighter than half the body width, so the inner outline folds into a curl.

## 2. Quadrupeds

| Gait | Footfall order | Cycle (medium dog / cat) | Feel |
|---|---|---|---|
| Walk | LH - LF - RH - RF, each 1/4 cycle apart | 20-28 f | 3 feet down most of the time |
| Trot | diagonal pairs (LH+RF, RH+LF) | 12-16 f | bouncy, 2 airborne moments |
| Canter | 3-beat: one hind, diagonal pair, one fore | 12-16 f | rocking |
| Gallop | 4-beat, airborne gather | 8-12 f | spine flexes 10-20% |
| Stalk (cat) | walk, very low, hold per step | 32-48 f | head level, shoulder blades up |

- Front legs: shoulder blade slides; elbow points back. Hind legs: knee forward, hock back.
- Head counter-bobs the front legs (dips when a front foot lands); tail lags the spine 2-4 f per link.
- Big animals = longer cycles (elephant walk 36-48 f); small = shorter (mouse scurry 4-6 f).

## 3. Birds

| Bird size | Flap cycle | Notes |
|---|---|---|
| Hummingbird / insect | 2-4 f smear on ones or a held multiple | never animate every flap |
| Sparrow | 3-4 f | bursts: flap 6-12 f, fold / glide 4-8 f |
| Crow / pigeon | 6-8 f | steady |
| Gull / heron | 10-16 f | long glides |
| Eagle / vulture | 16-24 f, soaring holds | wings barely move when soaring |

- Downstroke: wings fully spread, power; body rises 1-2 f after. Upstroke: wing flexes at the wrist, tips trail,
  body dips. Tips lag the wrist 1-2 f.
- Landing: wings flare forward, tail fans down, legs reach 4-6 f before contact, 2 f squash.
- Head stabilisation: head fixed in space while the body bobs (pigeon: hold, then snap 2 f).

## 4. Other bodies

| Creature | Key mechanic |
|---|---|
| Fish | S-wave small at the head, large at the tail; tail lags head by 1/2 wavelength; glide holds |
| Worm / caterpillar | compression wave head -> tail; head anchors, body bunches |
| Tentacles | each arm a follow-the-leader chain; curls from the tip; jet = squash then stretch 2 f |
| Insects / spiders | alternating tripods; 2-4 f per step on ones |
| Blob / jelly | squash and stretch, volume kept; pulse 24-48 f |

## Case study (example)

`~/music videos/ek-pinjare-mai/lib/snake2d.py`: `travel()`, `wrap_between()`, `neck_wrap()` (stadium coil),
`body()` (width profile, curvature clamp, inner line taper at folds < 10 px). `film2d.room_snake()` = room-space
follow-the-leader with perspective width by the head's floor depth and the wave damped on track turns.
