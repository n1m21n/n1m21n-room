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

## Next stages

2. Buildings and ground. Kit buildings with doors, using narrow kit kinds for the core lots. Raised walks with
   kerbs. River, canal and nalla cut as channels with banks and bridges. Street trees and lamps along the walks.
3. Life. Traffic on the plan's road graph, people walking between homes and facilities, and parked vehicles.
4. The home (the old gali) placed in the town, plus the minimap and full map drawn from the plan.

Each stage ends with an off/on picture. It switches on by default only when the street level beats the old world.
