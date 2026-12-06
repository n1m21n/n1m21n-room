# 16 · The spiral town in the world

The town plan (`site/src/world/townplan.js`, approved in 15) is the town. The chunk grid only streams it.
Code: `site/src/open/towngen.js`, on only with `world.html?town=spiral`. The old street chunks stay the
default until an off/on comparison says the town is better.

## How it streams

- `makeTownWorld` makes the plan once and moves it so the plan's beach line sits on the old world's beach
  (world z = plan z + dz).
- Every road, waterway, lot and facility piece is indexed into the chunks it touches (padded by half its width).
- `zone(i,j)` returns `town` for an indexed chunk, or for a chunk within R_OUT + 360 m of the centre.
  Beyond that it returns `jungle` inside the jungle polygon and `country` elsewhere. Country and jungle hills
  fade in only away from the town.
- A chunk's ground is one slab with a canvas painted from the plan: yards, plinths, facility pads, water,
  rail, walks, roads and centre dashes. It uses 4 px/m at full LOD and 1.5 px/m far. The toon shader
  reads raw uv (no texture repeat), so the slab's uvs are scaled to 0..1.
- Each lot is built once, by the chunk that holds its centre. A built lot is a block at the plan's floors
  plus a parapet; an open site gets a low wall. Each facility piece is a 2–4 floor block; play pieces stay
  open ground. Everything is baked, and S3 collision comes from the baked group.

## Stage 1 result (2026-12-06)

- Off/on picture: `build-cache/review/fundamentals/town-ab.jpg`.
- Town scale is much better: the spiral, the radials, the ring and the park all read from the air.
- Street level is poorer than the old world: bare boxes, no footpath kerbs, no kit houses, no props, trees,
  vehicles or people. So it stays behind the flag.
- Collision works: 128 of 962 sample points in the spawn chunk hit blocks. The ground is flat (y = 0), and
  the river, canal and nalla are only painted.

## Stage 2 result (2026-12-06)

- Off/on picture: `build-cache/review/fundamentals/town-ab-stage2.jpg` (2×2: old world / town, street / air).
- Kit buildings: in a full-LOD chunk every built lot gets a kit building (`lotBuilding` in towngen.js): tower or
  block at 8+ floors, else walkup / shophouse / house / bungalow by width. A lot too narrow for any gets a new
  `row` kind: one `1rk` unit a floor (kitchen and bath behind, one room in front), laid out to the lot's width.
  5 of 323 sampled lots fit nothing (very shallow core lots) and keep a plain block. The front faces the road.
  Doors are drawn but cannot be entered yet (main.js door code assumes ry ∈ {0, π} and the `city` zone).
- Walks: a 1.8 m raised walk (0.15 m, kerb stone + paving) each side of every road but a gali, in 6 m pieces at
  fixed arc length. Pieces inside another road's carriageway are left out, so junctions stay open. Where the
  setback is narrower than the walk, the building steps back to clear it. He steps up onto it (checked: y 0.15).
- Lamps every 24 m a side (staggered), street trees between them on spiral, radial and local roads.
- Water: river, canal and nalla are cut channels (bank 2.5 m outside the edge, bed 1.5–2.4 m down) with a water
  surface. The water sits at −0.55 m: deeper, the low mist (uAir) greys it. A road crossing water gets a bridge
  deck and parapets. A road running along the water (the plan puts a spiral arm along the river) is on an
  embankment with a river wall instead.
- Verdict: street level is much closer to the old world (fronts, doors, balconies, walks, lamps, trees), but the
  old world still has people, traffic and parked vehicles, and the town's facility pieces and far LOD are still
  plain boxes (they fill the spawn view). So the town stays behind the flag.

### References (text only)

Pol houses of old Ahmedabad (studiomatrx.org Gujarat vernacular guide; "Pols of Ahmedabad" on SlideShare and
Scribd; ArchDaily / Metalocus, "A Modest House in 'Pol' Neighborhood", inpractice): deep and narrow with a
slender street front; an otla (raised entrance plinth) marks the house's edge on the street; rooms round a
chowk; kitchen and private rooms at the back. The `row` kind and `1rk` unit follow this.

## Next stages

2b. Facility kits (schools, clinics, markets... are still boxes), enterable doors for rotated town lots
   (`zone === 'town'` in nearestDoor / trip / markOpen), and kit fronts for the far LOD.
3. Life. Traffic on the plan's road graph, people walking between homes and facilities, and parked vehicles.
4. The home (the old gali) placed in the town, plus the minimap and full map drawn from the plan.

Each stage ends with an off/on picture. It switches on by default only when the street level beats the old world.
