# Style families

Pick one primary family per film, plus at most one finishing modifier (grain, riso, paper). Cost is
relative animation effort per finished second for a code-rendered pipeline (1 = cheapest).
Engines: `anim-2d` (skia vector puppets), `anim-25d` (3D joints, 2D silhouettes), `anim-3d` (Blender),
`motion-film` (motion design / kinetic type engine).

## Contents

- Summary table
- Families in detail
- Picking: decision table
- Mixing rules

## Summary table

| Family | Line | Fill / shading | Texture | Palette | Motion feel | Cost | Engine |
|---|---|---|---|---|---|---|---|
| Flat vector | none or uniform 2-4 px | flat fills, 0-1 shade plane | none or light grain | 5-8 + 1 accent | snappy, eased, on ones | 1 | anim-2d, motion-film |
| Ink line (comic) | heavy tapered black, 3 tiers | flat + black spot shadows | paper tooth | 4-8 | punchy, holds, on twos | 2 | anim-2d |
| Riso / screen print | ink plate black or 1 colour | 2-4 spot inks, overprint | misregistration, coverage mottle, grain | 2-4 inks (+ overprints) | stepped, on twos | 2 | anim-2d + compositing |
| Sketch / pencil | loose multi-stroke, overshoot, search lines | hatching, light tone | paper, graphite grain | 1-4 | boiling, on twos | 3 | anim-2d |
| Painterly | none; edges by value | soft gradients, brush marks | canvas, brush strokes | free | slow, drifting | 5 | anim-2d (stamp brushes) or anim-3d NPR |
| Cutout / collage | paper edge, no ink | photo or flat paper scraps | paper fibre, shadow drop | from source scraps | jerky, replacement, on twos/threes | 2 | anim-2d |
| Papercraft | none; layered edges | flat paper per layer, cast shadow | paper fibre, soft drop shadow | 4-7 | stop-motion feel, on twos | 3 | anim-3d or anim-2d layers |
| Toon-shaded 3D | outline from mesh (inverted hull / freestyle) | 2-3 band cel shade | optional halftone in shade | 6-10 | smooth, on ones or stepped twos | 3 (setup) then 2 | anim-3d |
| Low-poly | none or facet edges | flat per facet | none | 5-8 | rigid, mechanical, on ones | 2 | anim-3d |
| Isometric | uniform thin, 30 deg grid | flat 3-face shading (top/left/right) | none | 4-8 | tidy, linear, on ones | 1-2 | anim-2d, motion-film |
| Poster / Swiss | none; type is the image | flat blocks, grid | none / print grain | 2-4 | grid-snapped, hard cuts | 1 | motion-film |
| Indian miniature / folk (Madhubani, Gond, Kalighat, Pattachitra) | fine even line, double borders, infill patterns | flat bright fills, pattern fills | wash, paper | 5-7 traditional pigments | stately, profile views, pattern motion | 3-4 | anim-2d |

## Families in detail

### Flat vector
- Traits: geometric primitives, consistent corner radii, no outlines or one uniform line.
- Shading: max 1 shadow plane at 15-25% darker value; highlights as a single shape.
- Rule: corner radius and stroke width are tokens, reused everywhere.
- Fails when: everything is a rounded rectangle; add one signature shape per character.
- Best for: explainers, product ads, UI-adjacent motion.

### Ink line (comic / indie illustration)
- Traits: tapered black contour, heavier on the shadow side, solid black spot shadows, white rim highlights.
- Line: silhouette 5-6 px, internal 3, detail 1.5-2 at 1080. Overshoot at corners 8-14 px.
- Boil on twos. Spot blacks are shapes, not gradients.
- Best for: music videos, short films with attitude.

### Riso / screen print
- Traits: limited spot inks printed as separate plates; plates misregistered 2-4 px; overprints make
  extra colours (pink over blue = purple); uneven ink coverage.
- Pipeline: draw fills on a colour plate and line on an ink plate, offset plates at composite.
- Palette: count inks, not colours. Riso standard inks are fluorescent pink, blue, yellow, teal, black.
- Best for: zines, music, indie brands. See texture.md.

### Sketch / pencil
- Traits: 2-3 overlapping strokes per contour, faint construction ("search") lines, hatching in shade.
- Risk: noise. Keep hatching to the shade shape and clip it; max 1 hatch direction per object.
- Boil is the life of the style: re-seed every 2 frames, never every frame.

### Painterly
- Traits: value-defined edges, brush texture, lost-and-found edges.
- Cost: highest. In code use stamped brush textures along edges + a fixed canvas texture; avoid per-frame
  noise. Usually limit to backgrounds and keep characters in a simpler family.

### Cutout / collage
- Traits: paper or photo scraps, visible cut edges, small drop shadows (2-6 px, 20-35% opacity).
- Animation: replacement pieces and pivots at visible pins; deliberate jerk (twos or threes).
- Texture is object-anchored (the scrap carries its own texture).

### Papercraft
- Traits: stacked flat layers with real-looking cast shadows; slight edge thickness (2-4 px lighter rim).
- Depth: 3-7 layers; shadow offset grows with layer gap.
- Best done in 3D (planes + one soft key light) or 2D layers with per-layer drop shadow.

### Toon-shaded 3D
- Traits: 2-3 shading bands with hard steps, outline from geometry, flat or ramp shadows.
- Line: inverted-hull or line-art modifier; set width by camera distance (constant screen width).
- Motion: smooth on ones reads as "3D game"; stepped on twos reads as anime / Spider-Verse.
- Cost: high setup, cheap per shot after. Use when cameras orbit or go top-down.

### Low-poly
- Traits: visible facets, flat colour per facet, no texture. 200-2000 faces per hero.
- Rule: faceting must be consistent in size across the frame (one facet density per screen size).

### Isometric
- Traits: 30 deg axes (2:1 pixel lines), no vanishing point, 3-face shading
  (top lightest, left mid, right darkest; fixed for the whole film).
- Rule: never mix isometric and perspective objects in one shot.

### Poster / Swiss
- Traits: grid, big type, flat blocks, asymmetry, 2-4 colours. Type is a character.
- Pairs with `motion-typography`. Cuts on the grid / beat.

### Indian miniature / folk
- Traits: flat colour fields, fine even outline (1-2 px at 1080), double borders, pattern infill
  (fish-scale, leaf, dots), figures in profile, hierarchical scale (important = bigger).
- Respect: study the specific tradition (Madhubani vs Gond vs Pattachitra differ); do not mash them.
- Motion: pattern-driven (infill shimmer, border flow), slow; characters turn by cut, not by rotation.

## Picking: decision table

| Constraint | Prefer | Avoid |
|---|---|---|
| Camera orbits / goes top-down a lot | toon-shaded 3D, low-poly | hand-drawn 2D (needs a new drawing per angle) |
| Fixed front cameras, strong character acting | ink line, flat vector, riso | 3D (cost of good poses) |
| Tight schedule, many shots | flat vector, isometric, poster | painterly, sketch |
| Phone vertical delivery | high-contrast flat, ink line | fine hatching, pencil (lost at 375 px wide) |
| Brand film | flat vector + brand tokens | heavy texture over logos |
| Music video, experimental | riso, sketch, collage | default flat |

## Mixing rules

- Characters and backgrounds may differ by *one* degree (e.g. ink characters on flat backgrounds). Keep
  the same line colour and the same grain over both.
- A dream / flashback may change ONE axis (palette, or texture) and must keep line and shape language.
- Text and UI inside a stylised film: same grain, same misregistration, or it floats on top.
