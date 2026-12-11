# Layering and z-order in flat 2D

The question this file answers: in a 2D drawing there is no 3D depth, only "what is drawn later is on top".
So how does a snake wrap a man's neck, go behind his back, in front of his chest, under his hands, round his
leg, and still read as one body wrapped in space? Answer: split the wrapping body into sections, give each
section a depth, and draw each section at the right moment inside the host's own draw order. The rest of this
file is the rules that make it look right.

Vocabulary: HOST = the body being wrapped / touched (man). GUEST = the body that wraps / crosses (snake, scarf,
arm of another character, rope). Same rules for any pair.

## Contents

- 1. LAYERS: the host's draw order with hooks
- 2. Splitting the guest by depth (z bands)
- 3. The crossing rule
- 4. z by arc length, not by index
- 5. Chunks, runs and depth jumps
- 6. Clipping to the limb outline (behind-the-limb sections)
- 7. Torso-space hooks
- 8. Front-wrap vs back-wrap segments
- 9. Room for the wrap
- 10. Debug tools
- Case study (example)

## 1. LAYERS: the host's draw order with hooks

Every character rig exposes its draw order back -> front, with named hooks between parts. A hook is an empty slot
where another body may draw itself.

```
LAYERS (seated human, back -> front)            hook = slot for a guest
  [behind]          guest behind everything (behind the body AND the seat)
  hair_back
  seat
  [before_legs]     guest behind the legs but in front of the seat
  legs, shoes
  [after_legs]      guest over the legs, under the torso / arms (lap, front of shin)
  (torso transform begins)
    [neck_back]     back half of a neck coil
    neck, torso
  arms, sleeves
  (torso transform)
    [neck_front]    front half of a neck coil, UNDER the hands (hands grip over it)
  hands
  [over_hands]      guest across the chest over the forearm
  head, hair_front
  [front]           guest in front of everything (head rising beside the face)
```

```
def draw_host(P, pose):
    hook("behind")
    with torso_xf(pose): hair_back()
    seat(); hook("before_legs")
    legs(pose); hook("after_legs")
    with torso_xf(pose):
        hook("neck_back"); neck(); torso()
    arms(pose)
    with torso_xf(pose): hook("neck_front")
    hands(pose)
    with torso_xf(pose) if hooks.torso_space else identity: hook("over_hands")
    with torso_xf(pose), head_xf(pose): head(); hair_front()
    with torso_xf(pose) if hooks.torso_space else identity: hook("front")
```

Rules:
- Hooks go between EVERY pair of parts a guest might pass between. Missing hook = impossible layering later.
- Hooks inside a part's transform (torso lean, head tilt) receive that transform (section 6).
- Document LAYERS as a string in the rig file; sheets print it.

## 2. Splitting the guest by depth (z bands)

Give every guest spine sample a depth z (higher = nearer the camera). Map z bands to hooks:

| z band | Hook | Meaning |
|---|---|---|
| z < -1.5 | behind | behind host and seat |
| -1.5 <= z < 0 | before_legs / neck_back | behind the host part it wraps |
| 0 <= z < 1 | after_legs / neck_front | in front of the part, under hands / arms |
| 1 <= z < 2 | over_hands | over the forearms |
| z >= 2 | front | over the head |

```
def hooks_for(guest_spine, z):
    return {name: (lambda P, band=band: draw_guest(P, guest_spine, z, zrange=band))
            for name, band in BANDS.items()}
# draw_guest draws ONLY the chunks whose mean z falls inside zrange
```

Each hook calls the same guest drawing with a different z range; every chunk lands in exactly one hook.

## 3. The crossing rule

> A guest section changes layer only where it is OUTSIDE the host's silhouette, and keeps ONE layer along every
> host segment it crosses.

Why: a layer swap is an edge in the drawing (a section ends, the next one starts on another layer). If that edge
falls on top of the host, the viewer sees a cut body, or the guest appears to go through the host. If it falls
outside the host's outline, the two sections meet on empty background and the join is invisible.

| Situation | Swap point |
|---|---|
| Coil round a neck / limb (cylinder) | at the silhouette edge of the neck / limb, + 1/2 guest width outside |
| Crossing an arm (forearm over the guest) | before the arm's outer edge on one side, after it on the other; never under the hand and over the forearm |
| Rising from behind the shoulder to the front | after the guest is visible above the shoulder line (outside the torso) |
| Tail on the floor to the leg | beside the shoe, never over the shoe |
| Coming out from behind the back | only where the guest is outside the torso silhouette (above the shoulder, beside the arm gap) |

Test (z overlay): colour each chunk by its hook; overlay the host outline; every colour change must sit on empty
background. Any change inside the outline = bug.

## 4. z by arc length, not by index

Paths are resampled (spline, even spacing) before drawing. If z is attached per point index, the swap moves when
the point count changes. Attach z to the path's ARC LENGTH and interpolate after resampling:

```
s_in  = cumulative_length(spine_input) / total      # 0..1 per input point
s_out = cumulative_length(resampled) / total
z_out = interp(s_out, s_in, z_in)
```

## 5. Chunks, runs and depth jumps

```
cuts = indices where |z[i] - z[i-1]| > 0.3 (merge cuts closer than 2 samples, keep the steepest)
chunks = slices of 5-8 samples between cuts            # a depth jump is ALWAYS a chunk edge
runs = merge neighbouring chunks while max(z) - min(z) of the run < 0.35
for run in sorted(runs, key=mean z): draw fill + outline + pattern as ONE shape
```

- Merging into runs means one continuous outline per visible piece (no seams every 7 samples).
- A smooth ramp z0 -> z1 is fine inside one band; cross bands only at a swap point that obeys the crossing rule.
- Overlap neighbouring chunks by 1 sample so fills join without hairline gaps; draw outlines unjittered so
  neighbouring runs share exact edge points.

## 6. Clipping to the limb outline (behind-the-limb sections)

A z cut always leaves a cut end somewhere. For coils round a limb, draw the back sections AFTER the limb but clip
them to OUTSIDE the limb's outline. They then disappear exactly along the limb's edge, like real occlusion.

```
def leg_hooks(spine, z, leg_path):
    def back(P):
        P.save(); P.clip(leg_path, op=DIFFERENCE)        # everything except the leg shape
        draw_guest(P, spine, z, zrange=(-inf, 0))
        P.restore()
    return {"after_legs": lambda P: (back(P), draw_guest(P, spine, z, zrange=(0, 1))),
            "over_hands": ..., "front": ...}
```
Requirements: the rig must export the limb's exact outline (`leg_path(pose, side)`) built by the same function
that draws the limb. Works for any occluder: arm, torso, prop, tree trunk.

## 7. Torso-space hooks

If the host leans, rises or twists, a guest wrapped on it must move with it. Draw those hooks inside the host
part's transform and build the guest path in the host's local (rest) coordinates.

```
neck_hooks(...) -> {"torso_space": True, "neck_back": ..., "neck_front": ..., "over_hands": ..., "front": ...}
draw_host: if hooks.torso_space: draw over_hands / front inside torso_xf(pose)
```
Without it, a lean of 9 deg or a rise of 70 px leaves the coil in screen space while the neck moves: the guest
appears to come out of the arm or float off the neck.

## 8. Front-wrap vs back-wrap segments

For a coil round a cylinder (neck, limb, post) at angle a around its axis:

```
z(a) = sin(a)                       # +1 front of the cylinder, -1 behind
x(a) = cx + rx cos(a) ; y(a) = cy + ry sin(a)
swap points at a = 0 and pi (the silhouette edges), pushed outside by 1/2 guest width
```

| Segment | Layer | Note |
|---|---|---|
| Front pass | over the part (neck_front / after_legs) | under the hands if hands grip it |
| Back pass inside the part's outline | hidden (behind) | clipped or behind hook |
| Back pass OUTSIDE the part's outline (e.g. on the shoulders beside a neck) | lies ON the next surface: small positive z, over the torso, under the front pass | a back pass behind the torso gets cut by the shoulder line |
| Entry from the tail | enters at the part's OUTER edge | no crossing of shoe, cuff or wrist |
| Exit / rise toward the head | stays on the lower layer until >= 1 guest width clear of the front pass, then lifts to front | the swap happens where its own body below is visible: no cut edge on top of the coil |
| Tail end | hangs behind the host (down the back) or lies on the floor beside him | never dangling in front, never peeking through a gap by accident |

Shape: build coils as a stadium (ellipse core offset outward by >= 1/2 guest width), so the ends never bend
tighter than the guest's half-width (tight bends fold the inner outline into curls).

## 9. Room for the wrap

A loop round one limb needs clearance on its far side: if the inner edge of the loop lands on the neighbouring
limb (other leg, torso), pose the host to make room (knees apart, arm lifted) or the loop must pass behind both.
Check: loop half-width vs limb half-width + gap to the neighbour.

## 10. Debug tools

| Tool | What it shows |
|---|---|
| Chunk colour debug | each run filled in a different colour with its mean z printed |
| z overlay | host outline over the guest coloured by hook |
| Interaction sheet | every contact pose in story order, same scale, rules panel |
| Key strip at u = .25 .5 .75 | in-betweens obey the same rules |

## Case study (example)

`~/music videos/ek-pinjare-mai/lib/man2d.py` `LAYERS`, `draw_man`, `leg_path`; `lib/snake2d.py` `body()` (arc-length
z, cuts at |dz| > 0.3, runs merged at spread < 0.35), `hooks_for`, `leg_hooks` (kDifference clip), `neck_hooks`
(torso_space), `neck_wrap` (stadium, back pass lies on the shoulders past NECK_HALF, rise lifts after 62 px
clearance), `KNEES_APART`. Rounds 11, 11b, 11c, 11f, 11g in BRIEF.md §8.
