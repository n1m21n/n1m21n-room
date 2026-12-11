---
name: environment-design
description: "Design the places a film happens: rooms and interiors (wall, floor and ceiling planes, one- and two-point perspective, one horizon per shot, furniture vs character scale), props (prop sheets, hero vs dressing, defining traits), foot-line y-sort and contact shadows so characters sit in the set, world families (related palettes, shapes and motifs; dream worlds), portals and nested worlds (portal zooms, circular Droste, seamless zoom loops), and environment sheets (per-wall, plan view, camera map, lighting key). Use when building any set, room, product stage, explainer backdrop or dream sequence; when a character \"floats over\" or \"slides on\" the set, props look the wrong size or read as the wrong object, worlds look like different films, a zoom-through or loop has a seam, or a top or side view of the set looks wrong."
---

# Environment design

Part of the film library; hub = `film-studio`. Owns the set: layout, perspective, scale, props, occlusion,
world families, portals. Line and texture follow `design-style`; light and palette follow `colour-and-light`.

## Core rules

1. **Plan view first.** Draw the set from above with real dimensions (m) and the character's marks before
   any perspective drawing. Every shot's camera is placed on this plan. `references/rooms.md`.
2. **One horizon and one vanishing system per shot.** Horizon at the camera's eye height; all floor and wall
   edges converge to it. Never mix one-point and two-point objects in one frame.
3. **Scale per wall / per depth.** Anything on a plane is scaled by that plane's perspective factor at its
   position (a painting on a side wall is mapped onto the wall quad, not pasted flat).
4. **Furniture scale is a ratio to the character** (seat height 0.45 x standing height; door 1.2 x; table
   0.4 x; guitar ~0.75 x seated height). Check every prop on the size lineup.
5. **Focus hierarchy in the set:** characters A, interactive props B, walls / floor C. Set ink 0.4-0.5 x the
   character ink; set contrast 30-50% below the focal subject. The set never out-shouts the subject.
6. **Everything that touches the floor occludes by its foot line.** A character whose feet are above (behind)
   a prop's foot line is drawn behind it. Plus a contact shadow under everything that stands.
   `references/occlusion.md`.
7. **Props: 3 defining traits each, exaggerated 20-40%.** If the silhouette at 64 px is not the object,
   redesign. `references/props.md`.
8. **World families share at least 3 of: palette, sky motif, ground motif, portal / frame motif, line
   weight.** Each world keeps its own subject. `references/worlds.md`.
9. **Portal transitions are exact.** Zoom is exponential (scale = k^z), and frame 1.0 of world i equals frame
   0.0 of world i+1 pixel-for-pixel. Loops (Droste) land on an integer number of cycles. `references/portals.md`.
10. **One sheet per element** before assembling: each wall, each hero prop, the plan with camera positions,
    the lighting key. `references/sheets.md`.
11. **The set is a character:** props that move expose one parameter each (sway, lamp, gaze) driven by the
    music / story clock, never random per frame.

## Adapt to the project

Read: BRIEF (§7 preferences: views wanted / banned, refs), owner set sheets in `<project>/assets/refs/`,
style bible, camera plan (which views exist), medium (2D, 2.5D, 3D), delivery aspect (16:9 vs 9:16 changes
how much wall shows).

| Default | Value | Override when |
|---|---|---|
| 2D master perspective | one-point, horizon at 0.40-0.45 H | two-point for corner / dramatic sets |
| Canvas | 1920 x 1080 scene units, 2D camera crops it | vertical delivery: design 1080 x 1920 or a wider set |
| Room size (interior) | 4-9 m wide, 2.6-3.4 m tall | stage / product void |
| Set ink | walls 2.6, props 4, characters 6 px at 1080 | style bible |
| Occlusion | foot-line per floor prop + contact shadows | 3D engine (real depth) |
| World family shared axes | palette + sky + ground + portal rim | owner wants contrast between worlds |
| Portal nesting | 2 levels drawn, deeper levels cached bitmaps | - |

## Workflow

1. Brief: what happens here, mood (3 adjectives), which views the camera plan needs.
2. Plan view with dimensions, marks for characters, props, light sources, camera positions.
3. Master perspective (horizon, vanishing point, back wall rectangle) as a construction sheet.
4. Per-wall sheets (back, left, right, floor, ceiling/window) with what hangs on each.
5. Prop sheets (hero props first) with the size lineup against the character.
6. Occlusion list: every floor prop with its foot line; contact shadow rule.
7. Lighting key sheet: day / night / story states of the set (colour-and-light).
8. Assemble the master; check scale and occlusion with the characters placed; inserts per hero prop.
9. Worlds / portals (if any): family sheet with every world side by side, then the dive stills.
10. Owner sign-off per sheet; log in the BRIEF rounds table.

## Checks

| Check | Pass |
|---|---|
| Perspective | all receding edges hit the one VP within 4 px (overlay lines on the sheet) |
| Horizon | equals camera eye height; characters' eye lines on it when they stand at the camera's height |
| Scale | each prop within 5% of its ratio rule vs the character |
| Occlusion | character / creature behind a prop's foot line is hidden by it; no prop drawn over feet in front of it |
| Contact | every standing object has a contact shadow; feet on the floor line (no float >= 2 px) |
| Hierarchy | set ink and contrast below the subject's (squint test) |
| Family | world family sheet: >= 3 shared axes visible |
| Seam | portal transition frame 1.0 vs next world frame 0.0: pixel diff ~0 |

## Common mistakes

| Symptom | Root cause | Fix | Caught by |
|---|---|---|---|
| Character floats on the floor | no contact shadow; feet off the floor line | contact shadow + snap feet to floor_y | contact check |
| Creature slides over furniture | no occlusion by foot line | foot-line occluders, redraw the prop over | occlusion still |
| Side-wall art looks pasted | flat rect on a perspective wall | map onto the wall quad (perspective matrix) | per-wall sheet |
| Prop reads as another object | defining traits missed | 3 traits exaggerated; silhouette at 64 px | prop sheet |
| Set dominates the frame | set ink / contrast as strong as the subject | set ink 0.4-0.5 x, -30-50% contrast | squint test |
| Worlds look like different films | each world got its own palette and motif | shared palette + sky + ground + rim | family sheet |
| Visible seam on zoom-through | linear zoom or mismatched fit | exponential zoom, cover-fit, pivot to centre | seam diff |
| Top view of the set looks wrong | 2D set never designed from above | design the top view or drop the shot (inserts) | plan + top sheet |

More in `references/mistakes.md`.

## Related skills

Pairs with design-style (line, texture), colour-and-light (palette, light key), character-design (size lineup), camera-language (camera map), scene-animation (layering), anim-2d / anim-25d / anim-3d (engines).

## References

| File | Read when |
|---|---|
| `references/rooms.md` | laying out an interior; perspective, horizon, scale per wall, furniture ratios |
| `references/props.md` | designing props; hero vs dressing; prop sheets; props that react |
| `references/occlusion.md` | characters passing behind / in front of props; contact shadows; y-sort |
| `references/worlds.md` | several worlds / locations that must belong together; dream worlds |
| `references/portals.md` | portals, nested worlds, zoom transitions, Droste loops |
| `references/sheets.md` | environment sheets: per-wall, plan, camera map, lighting key |
| `references/mistakes.md` | debugging a set that feels off |

## Case studies (examples, not rules)

- **ek-pinjare-mai** room (`lib/room2d.py`): one-point front master on 1920 x 1080, VP (960, 470), back wall
  (380, 120)-(1540, 700), checker floor, side-wall paintings on wall quads, `OCCLUDERS` foot-line occlusion
  (r11f "spatial snake"), man placed at 0.34 scale. r11: room top view dropped (inserts instead), guitar
  rebuilt (looked like a violin).
- **ek-pinjare-mai** dream (`lib/dream2d.py`): 7 worlds, one PSY palette, ring sky radiating from every
  portal, op-art striped grounds, shared portal rim (r8 rule); nested cover-fit portals, exponential `dive`;
  circular Droste loop `z = Z**tau` in `render2d.py`.
- **Infinite launch films** (`motion-film`): product void "set" - same hierarchy rule (UI cards A, canvas C).
