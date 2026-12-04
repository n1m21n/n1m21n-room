# World design system (Block 1a)

One set of rules every world asset follows, so the world reads like the room. The rules hold in both looks: print and paint are a shading pass on top of the same parts.

## What makes the room read as designed

| Trait | The room | Rule for every world asset |
|---|---|---|
| Ink | 0.010–0.012 on furniture, 0.004–0.006 on small parts, none on thin rods | Ink by part size (table below), never one width for the whole asset |
| Material | every part has a `mat` (wood, metal, fabric, glaze, plastic…) | No part without a `mat`, except unlit pictures and glass |
| Detail | three levels: the shape, its parts, small things (a lamp's base, arm, shade, bulb, light pool) | Every hero has all three levels; level 3 is what makes it real |
| Colour | strong riso inks on calm grounds; one family per room | Colours come from a scheme slot, never a loose hex in a kit |
| Proportion | real sizes (desk top 0.72 m) | Every size comes from the measure sheet, in metres |

## Ink by part size

| Smallest side of the part | Ink width |
|---|---|
| ≥ 0.30 m (seat, counter, table top) | 0.010 |
| 0.08–0.30 m (machine body, planter lip) | 0.006 |
| 0.02–0.08 m (knobs, cups, rails) | 0.003–0.004 |
| < 0.02 m (rods, wires, legs of wire chairs) | none: a dark colour carries it |

## Materials

| `mat` | Use for |
|---|---|
| wood | bentwood, table tops, counters, crates |
| metal | steel chairs, frames, poles, machine body |
| paint | painted panels, signs, walls of fittings |
| fabric | umbrella canopies, awnings, cushions |
| glaze | cups, plates, tiles |
| plastic | buttons, handles, signs' letters |
| clay | terracotta pots |
| leaf | plants |
| (glass) | `glass()` in `world/assets/kit.js`: pale tint, drawn highlight streaks, an inked frame |

## Frame and scale

- Metres; origin is the footprint centre on the floor; the front faces +z (same as all kits).
- Every asset carries its real size in `size` (from its measure sheet). The bench draws a 1.75 m figure next to it.
- The bench checks the built box against `size` (±10 %).

## Hero → kit → variants

- `hero`: a fixed spec, hand-tuned, built to the full detail. Approved by Naman before anything is seeded.
- `kit(r)`: the hero's choices as seed ranges (sizes inside real ranges, colours from the scheme, optional parts, wear).
- 12 variants on one sheet; all must look right.

## Budgets (per asset, before bake)

| Asset class | Meshes | Ink |
|---|---|---|
| Small prop (cup, sign) | ≤ 20 | on |
| Furniture (chair, table) | ≤ 60 | on |
| Fixture (counter, machine, umbrella) | ≤ 150 | on |

Far away, assets are baked (`bake()` in parts.js) to a few draws per material.
