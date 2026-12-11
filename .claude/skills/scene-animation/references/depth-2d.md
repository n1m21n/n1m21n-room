# Depth in 2D

How flat drawings sit inside a space: who is nearer, how big things are at each depth, and how they touch the
ground. Set design itself (perspective per wall, props) is `environment-design`; colour of depth (fade, value)
cross-ref `colour-and-light`; layered plates and finishing `compositing`.

## Contents

- 1. One ground plane per shot
- 2. Foot-line y-sort (occlusion on the ground)
- 3. Overlap
- 4. Contact shadows
- 5. Multiplane parallax
- 6. Atmospheric fade
- 7. Depth with a second body (summary)
- 8. Checklist
- Case study (example)

## 1. One ground plane per shot

| Rule | Test |
|---|---|
| One horizon line per shot; every floor object's foot sits on the plane below it | plot each foot point on the plan view; all are on the floor |
| Depth scale from the horizon: `k(y) = (y - y_horizon) / (y_ref - y_horizon)` | a character's height at foot y equals ref height x k(y) |
| Everything resting on a surface uses THAT surface's depth (a snake on a window ledge = back-wall scale) | the creature's width matches the props beside it |
| Never float: a body is either on a surface (foot line on it) or visibly airborne (shadow detached) | contact shadow present under every resting thing |
| Clamp the scale at the near and far ends (e.g. 0.6-2.0) so paths into the corners do not shrink to dots or grow huge | |

```
def depth(y):                          # floor perspective, case-study numbers
    return max(0.6, (y - 470) / 230)   # 1.0 at the back-wall foot (y 700), 1.89 at the stool (y 905)
width_at_head = SIZE.W * 0.18 * depth(head_y)
```
For a long body crossing depths (a snake crawling toward camera), scale by the HEAD's depth for the whole body
(one consistent shape), or per sample if the body spans > 20% of the depth range.

## 2. Foot-line y-sort (occlusion on the ground)

Things standing on the floor are drawn in order of their foot line y (smaller y = farther = drawn first).

```
items = [(foot_y(o), o) for o in props + characters]
for _, o in sorted(items): draw(o)
```

Long bodies (snake, rope, a row of people) cannot be sorted as one item. Use per-occluder tests instead:

```
for prop in OCCLUDERS:                        # (x0, x1, foot_y, redraw)
    near = guest samples with x in [x0 - margin, x1 + margin]
    if near and median(near.y) < prop.foot_y:  # guest is behind the prop's foot line here
        prop.redraw()                          # draw the prop again over the guest
```
- All-or-nothing per prop: redraw the whole prop, never clip part of it (no seam can cut the body).
- Lay paths so the guest never straddles a prop's foot line right next to that prop (cross the foot line in
  open floor, away from the prop's x span).
- Wall-mounted things (window, painting) are not floor occluders; a guest passing them is ON the wall or in front.

## 3. Overlap

Overlap is the strongest depth cue in 2D. Use it on purpose:
- Near things overlap far things at least once per shot (prop in front of character, character in front of wall).
- Tangents destroy overlap: overlap by >= 3 line widths or separate by >= 3.
- Line weight: nearer = heavier outline (1.2-1.5x), farther = lighter (0.6-0.8x), if the style allows.

## 4. Contact shadows

| Shadow | Shape | Value |
|---|---|---|
| Standing / seated contact | flat ellipse 1.0-1.3x footprint width, height 15-25% of width | 15-30% darker than the floor, soft edge or 2-tone |
| Long body on the floor | offset copy of the body's footprint, 3-8 px down-light | 15-25% darker |
| Airborne | shadow stays on the floor, shrinks and lightens with height (size x 1/(1+h/H)) | |
| On a wall / ledge | shadow on that surface, cut at its edge | |

Shadows are drawn on the ground layer, before (under) every object on that ground. One light direction per shot.

## 5. Multiplane parallax

Split the scene into planes; move each by its parallax factor when the camera trucks / pans.

| Plane | Factor | Contents |
|---|---|---|
| Far bg (sky, distant) | 0.1-0.3 | sky, horizon |
| Bg | 0.3-0.6 | back wall, far props |
| Mg (action) | 1.0 | characters, set they touch |
| Fg | 1.3-2.0 | near props, foliage passing the lens |

```
offset_plane = camera_offset * factor          # truck
scale_plane  = 1 + (zoom - 1) * factor         # zoom: fake depth, planes zoom at different rates
```
- A pure 2D zoom (one plane) reads as a zoom, not a dolly. For a dolly feel, zoom planes by factor.
- Dolly-zoom cheat: background zoom one way, character scale the other way (`man_k`), centre on the face.
- Fg elements crossing the frame: 1-2 per shot max; keep them darker / simpler so they do not steal focus.

## 6. Atmospheric fade

| Depth | Treatment |
|---|---|
| Near | full contrast, full saturation, darkest darks |
| Mid | contrast -10-20% |
| Far | contrast -30-50%, values toward the sky / fog colour, saturation -20-40% |

In flat-colour styles do it with plate colours (a lighter, cooler palette per far plane), not with blur.
Many styles forbid blur entirely (sharp, flat image): depth then comes only from overlap, scale, value and line.

## 7. Depth with a second body (summary)

Characters touching each other use LAYERS + hooks (layering-2d.md), not y-sort. Characters standing apart on the
floor use foot-line y-sort. A guest that is both on the floor and on the host (tail on the floor, coil on the leg)
puts its floor part in the host's floor-level hooks (behind / before_legs / after_legs) by foot-line rules.

## 8. Checklist

1. Horizon and floor plane defined; depth(y) function written down.
2. Every character and creature at the right scale for its foot y (scale sheet).
3. Foot-line occlusion with every floor prop the body passes (room sheet with the path drawn).
4. Contact shadow under every resting thing.
5. Creatures on walls / ledges / furniture use that surface's scale and stay on it.
6. Parallax factors per plane if the camera moves.

## Case study (example)

`~/music videos/ek-pinjare-mai/`: `film2d.depth(y)` floor scale, `room2d.OCCLUDERS` + `_occlude` (guitar, lamp,
plant, keyboard; median-y test, whole-prop redraw), snake comes down the plant wall onto the window sill at back
wall scale (owner r11f: "the snake knows the room"); no blur anywhere (owner r11e).
