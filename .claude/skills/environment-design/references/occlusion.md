# Occlusion and contact: putting characters inside the set

In 2D there is no depth buffer. Who is in front of whom must be decided by rules. In 3D the depth buffer
does it, but contact shadows and foot placement still need design.

## 1. Foot-line (y-sort) rule

On a floor seen from above the horizon, **lower on screen = nearer**. Every object that stands on the
floor has a foot line: the screen y where it touches the floor.

| Rule | Detail |
|---|---|
| Sort key | foot y (larger y = drawn later = in front) |
| Characters | foot y = the lowest contact point (soles, the coil's floor contact, the chair legs) |
| Props | foot y = the base of the prop (pot bottom, stand feet, lamp base) |
| Wall props | always behind every floor object (draw with the walls) |
| Foreground dressing | always last (cropped plant in front of everything) |
| Ties | within 4 px: decide by the plan (which is nearer in metres) and write it |

Basic painter order: shell -> wall props -> floor props and characters sorted by foot y -> foreground.

## 2. Long bodies (snakes, tails, cables, scarves)

A single sort key fails when one object spans depth (a snake lying across the floor in front of AND behind
a guitar).

| Method | How | Pros / cons |
|---|---|---|
| All-or-nothing per prop | for each floor prop, take the body samples within the prop's x-range (+ margin 40 px); if the median sample y is above (behind) the prop's foot line, redraw the prop over the body | no clip seams can cut the body; requires paths laid so the body never straddles a foot line *next to* that prop |
| Split by depth | cut the body into chunks at foot-line crossings; draw each chunk in its own sort slot | correct for any path; chunk joins can seam - overlap chunks by 1-2 samples and draw as one outline per layer |
| Clip by prop outline | draw the body, then redraw the prop clipped to the body's region | exact; costs a second prop draw |

Rule: whichever method, the **path design** must cooperate: when the body crosses a prop's foot line, it
does it away from the prop (in open floor), not under the prop's footprint.

## 3. Characters and props that interlock

| Case | Rule |
|---|---|
| Character on a chair | the chair has two parts: back legs (behind the character) and front legs / seat edge (may be in front of the legs); split the prop |
| Character behind a table | table top in front of the torso, legs behind the character's legs only if they are further back |
| Hands on a prop (instrument, product) | the prop is between the arm layers (hand over, forearm under / over by pose); author the hook (scene-animation LAYERS) |
| Creature around a character | layer hooks on the character (behind, before_legs, after_legs, neck_back, neck_front, over_hands, front) + crossing rule: change layer only at a limb's outer edge |
| Creature on a surface (sill, shelf) | it rests on the surface line at that surface's scale; it is drawn after the surface and before anything in front of the surface |

## 4. Contact shadows

| Parameter | Default |
|---|---|
| Shape | ellipse under the contact, width 1.1-1.3 x the footprint, height 0.15-0.25 x its width (flatter for low camera) |
| Value | floor colour 25-40% darker (multiply), or a palette shadow colour; never pure black in colour styles |
| Edge | hard in flat / ink / riso; soft (blur 4-12 px) only in painterly / 3D |
| Grows / fades | with distance from the floor (a jump): shadow shrinks to 60% and lightens 50% at the jump apex |
| Long bodies | a shadow strip under every floor-touching section (offset 3-6 px down) |
| Under props | every floor prop and furniture leg |

A character without a contact shadow floats even when the feet are on the floor line.

## 5. Floor placement checks

| Check | Pass |
|---|---|
| Feet on the floor line | sole y within 2 px of the floor y at that depth |
| Scale vs depth | object scale = k(foot y) from rooms.md (within 5%) |
| Sliding | feet planted during contact frames move 0 px (in world) |
| Occlusion | an object whose foot line is above a prop's foot line is hidden by that prop where they overlap |
| No floating over | a creature path near furniture never draws on top of furniture it is behind |
| Surfaces | objects on a sill / shelf sit on its line, at that surface's scale |

## 6. Debug overlay

Draw, on a QC still: every foot line as a coloured horizontal segment over its prop's x-range, the body's
spine samples coloured by layer (behind / in front), contact points as dots. Most occlusion bugs are visible
in one overlay frame.

## Case: ek-pinjare-mai "spatial snake" (r11f)

Owner: "the snake knows the room: it rests on surfaces (sill ledge, floor), goes behind props by depth,
never floats over them" (after r11e, where it floated over the window and the guitar). Implementation in
`lib/room2d.py`:

```python
# (x0, x1, foot y, redraw)
OCCLUDERS = [(1350, 1490, 900, guitar), (1590, 1730, 860, lamp),
             (1440, 1560, 740, snake_plant), (440, 800, 970, keyboard)]
def _occlude(P, snake, q):
    for x0, x1, fy, draw in OCCLUDERS:
        near = sorted(y for x, y in snake.pts if x0 - 40 <= x <= x1 + 40)
        if near and near[len(near) // 2] < fy:   # median of the body near the prop is behind its foot line
            draw(P, q)                            # all-or-nothing: no clip seam can cut the body
```

Paths (`ROAM`) were laid so the body never straddles a prop's foot line next to that prop; the snake comes
down the pothos wall onto the sill ledge at back-wall scale. r11g follow-up: a hairpin turn into the wall
corner was replaced by a wide U on the floor - path design and occlusion are one problem.
