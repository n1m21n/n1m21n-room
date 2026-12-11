---
name: design-style
description: "Pick, define and hold the drawing style of a film - style families (flat vector, ink line, riso/print, sketch/pencil, painterly, cutout/collage, papercraft, toon-shaded 3D, low-poly, isometric, Swiss poster, Indian miniature/folk), line weight hierarchy, taper, boil, line colour, texture and grain (paper, halftone, riso plates, misregistration), the style bible and style A/B tests. Use when starting any film or ad look, when the owner sends style refs, when a frame \"looks generic / digital / flat / noisy / inconsistent\", when lines look too thick or too uniform, when grain swims, or before locking the look."
---

# Design style (the look of every frame)

Part of the film library; hub = `film-studio`. This skill owns *how things are drawn*: style family,
line, shape finish, texture. Palette and light live in `colour-and-light`; finishing passes in `compositing`.

## Core rules

1. **Pick a family before drawing anything.** Name one primary family (+ at most one modifier, e.g.
   "flat vector + riso finish"). Two primaries in one film read as two films. `references/style-families.md`.
2. **Match the reference's structure, not its mood words.** List what the lines and shapes *are*
   (outline yes/no, weight, fill type, shading planes, texture) before writing code. A ref described as
   "dreamy" tells you nothing you can test.
3. **Line hierarchy: silhouette > internal > detail.** At 1080p default ratio 1.0 : 0.6 : 0.35
   (e.g. 5 / 3 / 1.8 px). Characters > props > background (e.g. 6 / 4 / 2.6 px). `references/line.md`.
4. **Line width is set in screen pixels at the delivery resolution**, and scales with the object's
   on-screen size, not with camera zoom on the whole frame. A 6 px outline on a 40 px wide character is a blob.
5. **Boil on twos, never on ones.** Line wobble / texture re-seed at 12 fps for 24 fps film; amplitude
   0.15-0.25 x line width; objects smaller than ~40 px get no wobble.
6. **Texture never swims by accident.** Every texture is anchored either to the object (moves with it)
   or to the screen (stays put, re-seeded on twos) - decided per layer and written in the bible.
   `references/texture.md`.
7. **Palette size per family is a budget**, e.g. riso 2-4 inks, flat vector 5-8 colours + 1 accent,
   painterly unlimited. Write the number in the bible and count it on every sheet.
8. **Focus hierarchy in the drawing itself:** the focal subject has the heaviest ink, highest contrast,
   most detail; background loses 30-50% contrast and ink weight.
9. **Every look decision is an A/B still**: same frame, 2-4 labelled variants, one variable changed.
   No look is decided in motion or in words. `references/style-ab.md`.
10. **Write a style bible before the first shot** and update it the same turn the owner picks.
    `references/style-bible.md`. Any frame that breaks the bible is a bug, not a variation.
11. **Choose a style the engine and the schedule can hold.** Read the cost column in style-families.md;
    a painterly style on a 2-week schedule becomes "flat with a noise filter".

## Adapt to the project

Read first: the project's BRIEF (owner preferences section, e.g. §7), any brand skill (motion-film,
re-web-motion), saved refs in `<project>/assets/refs/`, delivery size (phone vertical vs 4K screen).

| Default | Value | A project may override when |
|---|---|---|
| Family | flat vector + light grain | brand or refs say otherwise |
| Line hierarchy | 1.0 : 0.6 : 0.35 (silhouette : internal : detail) | style has no outlines (flat, painterly) |
| Outline px at 1080 | character 5-6, props 3.5-4, background 2-2.6 | delivery is phone-only (go +20%) |
| Line colour | near-black #0B0B0B, not pure black | coloured-line style (darker shade of the fill) |
| Boil | on twos, 0.18 x width | motion design / UI (no boil) |
| Grain | static paper or pixel, 3-5% amplitude | brand demands clean digital |
| Misregistration | 2-4 px at 1080, fill plate only | no print finish |
| Palette budget | 5-8 + 1 accent | riso (2-4), painterly (free) |

## Workflow

1. Collect refs; save each to `<project>/assets/refs/<topic>/` with a descriptive name.
2. Fill a structure table per ref (outline, weight, fill, shading, texture, palette count).
3. Shortlist 2-3 families from style-families.md that fit the refs AND the engine/cost.
4. Build ONE test frame (hero character + a prop + a background patch) in each candidate.
5. Run the style A/B sheet; owner picks; log the pick in the BRIEF rounds table.
6. Write the style bible (palette, line numbers, shape rules, texture anchors, do/don't stills).
7. Run the line and texture checks on every design sheet before it goes to the owner.
8. Re-run an A/B for every later look change (grain type, line weight, shading planes).

## Checks (run on every sheet / still)

| Check | Pass |
|---|---|
| Thumbnail at 25% | silhouette and focal point still read |
| Line weight sample | measured outline px within +/-15% of the bible numbers per class |
| Hierarchy | focal subject has the thickest ink and highest local contrast in the frame |
| Colour count | distinct fills <= bible budget (+ accent) |
| Texture anchor | 2 frames 1 s apart: object texture moves with the object; screen texture stays put |
| Boil | consecutive frame pairs identical (twos), pairs differ |
| Small parts | no wobble on parts < ~40 px; no line thicker than 1/4 of the part it outlines |

## Common mistakes

| Symptom | Root cause | Fix | Caught by |
|---|---|---|---|
| Looks generic / "AI vector" | family picked by mood, no structure table | redo the ref structure table, match outline + fill + shading rules | ref vs still A/B |
| Everything same weight, flat | no line hierarchy | 1.0 : 0.6 : 0.35, characters > props > bg | line weight sample |
| Outlines too big, not round, broken | absolute px width on small/zoomed objects; jitter on tight curves | width scales with object size; no jitter on sides; taper inner lines at tight folds | 25% thumbnail + zoom crop |
| Grain crawls like ants | screen noise re-seeded on ones | re-seed on twos or use static paper tooth | 2-frame diff |
| Texture slides over a moving character | screen-anchored texture on a moving object | anchor to object, or accept screen texture deliberately (print look) | texture anchor check |
| Two films in one | dream / insert sequences drew in a new style | one family per film, worlds share palette + motif | sequence contact sheet |
| Style dies in wide shots | brush width fixed in world units | brush width in screen px with a floor | wide-shot still |

More in `references/mistakes.md`.

## Related skills

Pairs with colour-and-light (palette), character-design, environment-design, compositing (grain/finish), anim-2d / anim-25d / anim-3d (engines).

## References

| File | Read when |
|---|---|
| `references/style-families.md` | choosing the look; cost and engine per family |
| `references/line.md` | setting outline weights, taper, boil, line colour |
| `references/texture.md` | grain, paper, halftone, riso plates, misregistration, anchoring |
| `references/style-bible.md` | writing the bible (template) |
| `references/style-ab.md` | running a look decision as A/B stills |
| `references/mistakes.md` | debugging a look that feels off |

## Case studies (examples, not rules)

- **ek-pinjare-mai** (`~/music videos/ek-pinjare-mai/`): r3 A/B flat vs sketch ink on the same 5 cameras,
  owner picked sketch; r10 moved to 2D riso (fill plate + ink plate, 3x2 px misregistration, 18-20% ink
  coverage mottling); ink hierarchy characters 6 > props 4 > walls 2.6 px; r11f grain A/B (pixel / paper /
  film / ink), pixel kept. `lib/riso.py`, `tools/style_test.py`, BRIEF §3, §8.
- **Infinite launch films** (`motion-film` skill): clean flat motion design, no boil, brand palette - the
  "no texture" end of the scale.
