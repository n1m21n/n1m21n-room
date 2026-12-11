---
name: character-design
description: "Design characters, mascots and creatures that read and animate - character brief, shape language (circle/square/triangle/S), silhouette test at 32 px, proportions and head counts, readability at final size, turnaround / model / expression / pose sheets, per-part sheets (head, eyes, mouth, hands, feet, hair, costume each on its own sheet), size-comparison lineups, contrast between two leads, designing for the rig (2D vs 2.5D vs 3D constraints, joints, overlaps), and non-human design (snakes, quadrupeds, birds, product mascots). Use before animating any character, when the owner sends character refs, when a character \"looks generic / off-model / stiff / cute instead of scary / like a blob from above\", when two characters feel the same, when hands or heads differ between shots, or when deciding 2D vs 3D for a cast."
---

# Character design

Part of the film library; hub = `film-studio`. This skill owns what a character *is* on paper: shape,
proportion, parts, sheets. How it moves is `character-animation`; how it is drawn (line, texture) is
`design-style`; how it is built in code is the engine skill.

## Core rules

1. **Brief before drawing.** Fill the character brief table (role, want, 3 adjectives, shape, value,
   rhythm, screen size). Every design choice must trace to a row. `references/brief-and-shape.md`.
2. **One dominant shape, one secondary (~50% area), one accent (~10%).** Push the defining trait
   20-40% past life.
3. **Silhouette test at 32 px tall** (solid black, no interior lines): character identifiable, and the
   key poses distinguishable from each other. Fail = fix shape or pose, never detail.
4. **Design at final screen size.** Find the smallest size the character appears in the film (wide shot,
   phone delivery) and check the face reads there: eyes >= 4 px, mouth >= 6 px wide at that size.
5. **Design in 2D first, rig after.** Draw the hero pose as shapes, then choose the rig that can hold
   those shapes. Never let rig primitives (hulls, capsules, default meshes) define the look.
   `references/design-for-rig.md`.
6. **Per-part sheets before full-body poses.** Head, eyes, mouth, hands, feet, hair, costume each get a
   sheet with every state the film needs; full poses are only combinations of parts. `references/sheets.md`.
7. **One construction per part.** Every hand pose is the same parametric hand (same finger width, same
   knuckles, same shading side); every head angle comes from one head. Two constructions = off-model.
8. **Light side is a film constant** (e.g. key from screen left): every part shades the same side in
   every pose; mirrored parts do not mirror their shading.
9. **Two leads differ on >= 4 of 5 axes** (shape, value, temperature, size, rhythm). Any equal row: push
   one. `references/two-leads.md`.
10. **Size is a written rule**, as ratios to a reference part (e.g. "creature head = 0.5 x his head
    width"), checked on a size lineup and in every environment sheet.
11. **Hold the model.** Every shot reads its constants from the sheet; a needed change goes on the sheet
    first, then the shots. A fix made inside one shot is a future continuity bug.

## Adapt to the project

Read: BRIEF owner preferences (§7), owner sheets / refs in `<project>/assets/refs/`, brand skill (mascots
must follow brand colour + shape tokens), medium chosen in film-studio, smallest delivery size.

| Default | Value | Override when |
|---|---|---|
| Head count, adult lead | 4-6 heads (stylised) | realistic film (7-8), mascot / chibi (2-3) |
| Silhouette test size | 32 px tall | phone-only ads: 24 px |
| Parts with own sheets | head, eyes, mouth, hands, feet, hair, torso/costume, legs | mascot with no limbs: face + body states |
| Expressions | 6-8 covering every story beat | product mascot: 3-4 |
| Turnaround views | front, 3/4, side, 3/4 back, back (+ top if top shots exist) | 2D front-only film: front + 3/4 + profile used |
| Light side | screen left | brand key light |
| Line / palette | from the style bible | - |

## Workflow

1. Brief table per character; contrast table for the leads.
2. Thumbnails: 6-12 silhouettes per character at 32-64 px; pick 2-3.
3. Hero pose drawn as shapes in the chosen style (A/B of 2-3 candidates; owner picks).
4. Proportion constants named in code (head height, head counts, limb widths, eye spacing).
5. Per-part sheets (every state each part needs), then the hands-in-poses check.
6. Turnaround (only the views the camera plan uses) + construction row.
7. Expression sheet (one per story beat) + key-pose sheet (film's signature poses, story order).
8. Size lineup: all characters + 2-3 key props on one baseline, with ratios written.
9. Interaction sheet for any contact (wrap, hold, ride): every contact shot as a still, story order.
10. Owner sign-off per sheet; log in the BRIEF rounds table; only then animate.

## Checks

| Check | Pass |
|---|---|
| 32 px silhouette | identifiable; key poses distinct |
| Smallest-shot face | eyes >= 4 px, mouth >= 6 px at the film's smallest size |
| Part consistency | the same part (hand) measured in 3 poses: widths within 5% |
| Shading side | every part shaded on the bible's shadow side in every pose |
| Lead contrast | >= 4 of 5 axes differ |
| Size rule | lineup ratios match the written rule within 5% |
| Top / side views | if the camera plan has them, the character reads (not a blob) from there |

## Common mistakes

| Symptom | Root cause | Fix | Caught by |
|---|---|---|---|
| Generic, lifeless | rig primitives defined the shapes | 2D-first design, then fit a rig | ref vs sheet A/B |
| Hands differ between shots | separate drawings per hand pose | one parametric hand, all poses from it | hands-in-poses sheet |
| Cute instead of scary | rounded shapes, big eyes, warm values on the threat | triangles, small high-set eyes, cold/high-contrast value | brief adjective check |
| Creature too big / small vs lead | no size rule | ratio rule + lineup | size lineup, room sheet |
| Blob from above | same colour for hair/head/shoulders | distinct values for top-view masses | top-view turnaround |
| Leads feel the same | equal rows in the contrast table | push shape/value/rhythm | two-leads table |
| Prop reads as wrong object | wrong defining proportions (guitar as violin) | list the 3 defining traits of the object and exaggerate them | prop sheet |
| Body passes through the other character | no layer plan for contact | interaction sheet + layer/crossing rule (scene-animation) | interaction sheet |

More in `references/mistakes.md`.

## Related skills

Pairs with design-style (line, texture), character-animation (acting, motion), scene-animation (two-character staging), anim-2d / anim-25d / anim-3d (rigs), environment-design (scale vs props).

## References

| File | Read when |
|---|---|
| `references/brief-and-shape.md` | writing the brief; shape language, silhouettes, proportions, readability |
| `references/sheets.md` | building turnaround, model, expression, pose, per-part, lineup, interaction sheets |
| `references/two-leads.md` | a film with two (or more) leads: contrast and relationship |
| `references/design-for-rig.md` | choosing 2D / 2.5D / 3D and designing joints, overlaps, parts that animate |
| `references/creatures.md` | snakes, quadrupeds, birds, insects, product mascots |
| `references/mistakes.md` | debugging an off-model or unreadable character |

## Case studies (examples, not rules)

- **ek-pinjare-mai** man + snake (`~/music videos/ek-pinjare-mai/`): r1-r8 2.5D convex-hull rig, r9
  diagnosis "shapes went generic", r10-r11 2D remake (`lib/man2d.py`, `lib/snake2d.py`), per-part sheet
  `r11_parts.png`, one parametric hand for 9 hand kinds (r11c), SIZE rule snake body = his forearm, head =
  half his head width. `tools/r11_sheets.py`, BRIEF §8 rounds 2-11.
- **Infinite launch films** (`motion-film`): no characters - product UI is the lead; the same contrast
  table applies to hero object vs supporting cards.
