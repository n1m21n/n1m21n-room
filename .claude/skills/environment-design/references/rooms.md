# Rooms and interiors

## Contents

- 1. Plan view first
- 2. Planes
- 3. Perspective in 2D
- 4. Scale per wall
- 5. Furniture and props vs character height
- 6. Composition of the master
- 7. Views beyond the master
- Case: ek-pinjare-mai room

## 1. Plan view first

Draw the room from above, in metres, before any perspective:

| Item | Record |
|---|---|
| Shell | width x depth x height (e.g. 9 x 9 x 3.4 m; a bedroom 4 x 3.5 x 2.7) |
| Openings | door, window: wall, offset from the corner, width, sill height |
| Marks | where each character stands / sits per act (A1, A2 ...) |
| Props | footprint rectangles with heights |
| Lights | sources (window, lamp) with direction |
| Cameras | one dot + view cone per shot id (the camera-position map, sheets.md) |
| Floor grid | tile size (0.5-0.75 m reads well; it is the scale ruler in every shot) |

The plan is the truth: every shot's camera is placed on it, so cuts stay spatially consistent (180 rule,
screen direction - camera-language).

## 2. Planes

| Plane | Value / colour role | Ink | Notes |
|---|---|---|---|
| Back wall | mid value, the "stage" behind the subject | C (0.4-0.5 x character ink) | holds the focal prop (window, painting) |
| Side walls | 10-20% darker than the back wall (they turn from the light) | C | shade left and right differently (one is lit) |
| Floor | lighter or patterned; carries scale (tiles) and contact shadows | C, ticks optional | pattern converges to the VP |
| Ceiling | darkest plane | C | often cropped out; keep it for low angles |
| Skirting / trim | thin band at wall-floor joins | C | hides the join and sells the corner |
| Corners | ink lines from the back-wall corners toward / away from the VP | C | the strongest perspective cue |

## 3. Perspective in 2D

### One-point (front master)
- Horizon y = camera eye height. Seated eye ~1.2 m, standing ~1.6 m, low angle 0.3-0.6 m.
  On a 1080-high frame, a standing-eye horizon usually sits at 0.40-0.45 H.
- Vanishing point VP on the horizon, usually near frame centre (offset 5-15% for a less static master).
- Back wall = a rectangle; every receding edge (floor-wall joins, ceiling joins, tile rows) runs to VP.
- Floor depth mapping: for a floor point at screen y, scale `k = (y - VP_y) / (wall_foot_y - VP_y)`;
  `x = VP_x + (x_on_back_wall - VP_x) * k`. Everything standing at depth k is drawn at scale k
  (relative to its size at the back wall).
- Tile rows: space rows so tiles stay square: row step in v grows with k (near rows taller).

### Two-point (corner view)
- Two VPs on the same horizon, usually outside the frame (VP gap >= 1.5 x frame width, or the corner
  distorts).
- Vertical edges stay vertical (3-point only for extreme up / down shots).
- Use for: corners, reveals, dramatic establishing shots.

### Rules
| Rule | Value |
|---|---|
| One horizon per shot | all objects, all walls |
| No mixed systems | a one-point room with a two-point prop looks pasted; rotate the prop into the room's VP |
| VP check | overlay lines from 4+ edges; they meet within 4 px |
| Lens | 2D perspective implies a lens; strong convergence = wide lens. Keep it consistent across shots of one set |

## 4. Scale per wall

- **Back wall**: scale 1 (reference). Size props there in back-wall units.
- **Side walls**: an object at screen x on a side wall has height `h(x) = h_backwall * (distance factor)`;
  in practice map it onto the wall quad: compute 4 corners on the wall (top/bottom fractions between ceiling
  and floor lines at x_a and x_b), then draw the flat art through a perspective matrix
  (skia `Matrix.setPolyToPoly(src_rect, wall_quad)`).
- **Floor**: scale by k from §3. A character walking toward camera grows by k; his ink scales with it
  (design-style line.md).
- A painting the same real size on the back and side walls looks different sizes on screen: that is correct.

## 5. Furniture and props vs character height

Ratios to the character's standing height H (adult human). Write the ratio next to every prop on the
lineup.

| Object | Ratio to H | Notes |
|---|---|---|
| Door | 1.15-1.25 H tall, 0.5 H wide | |
| Ceiling | 1.5-2.0 H | lower = oppressive, higher = grand |
| Chair / stool seat | 0.25-0.28 H | seated eye ~0.72 H |
| Table | 0.42-0.45 H | |
| Bed | 0.3 H top | |
| Window sill | 0.5-0.55 H; window 0.6-0.8 H tall | |
| Floor lamp | 0.9-1.0 H | |
| Guitar | 0.55-0.6 H (about 0.75 x seated height) | |
| Keyboard on stand | keys at 0.45-0.5 H | |
| Potted plant (large) | 0.6-1.0 H | |
| Tile | 0.3-0.45 H | the ruler |

Stylised films may push these (big furniture = small, trapped character), but push them **all the same way**
and write it down.

## 6. Composition of the master

| Rule | Value |
|---|---|
| Subject position | on a third or centred by design (centred = trapped, symmetric) |
| Focal prop | the brightest / highest-contrast thing on the back wall leads the eye to the subject (window glow) |
| Depth layers | foreground (cropped plant / furniture edge), midground (subject), background (wall) |
| Foreground | 1 element, cropped by the frame edge, darker; never covers the subject |
| Negative space | >= 25% of the frame is quiet wall / floor |
| Safe area | key props inside the 90% action-safe area for every delivery aspect |

## 7. Views beyond the master

| View | How in 2D | Risk |
|---|---|---|
| Insert (prop close-up) | 2D camera crop of the master | cheap, always consistent: prefer it |
| Reverse angle | a new drawing of the opposite wall from the plan | must match plan positions |
| Top-down | a new drawing from the plan (floor pattern, footprints, character tops) | characters and props must have top designs; often cheaper to drop |
| Dollhouse (high outside) | 3D / 2.5D only: cull the walls the camera is outside of | - |

## Case: ek-pinjare-mai room

- 3D era (`lib/room.py`, r3-r8): 9 x 9 x 3.4 m box, 0.75 m checker, walls back-face culled so high cameras see a dollhouse.
- 2D era (`lib/room2d.py`, r11): one-point front master; `VP = (960, 470)`, back wall `BW = (380, 120, 1540,
  700)`; `floor_xy(u, v)` maps floor coordinates to screen with the k factor; side-wall paintings through
  `_wall_quad` + `setPolyToPoly`; ink walls 2.6 / props 4 / characters 6; man placed at 0.34 of his sheet
  size, feet at y ~905. Owner r11: "room top view wrong" -> the top view was dropped and replaced with prop
  inserts; window enlarged (340 x 358, moon glow) so it leads the wall; paintings scaled to 0.74.
