# 20 · The detail pass: AAA detail inside every building, at no frame cost (2026-12-07)

The owner's ask (2026-12-07): AAA+ games have detail in every building's interior. We need that too, and we must use
tricks and shortcuts so it does not cost performance.

This plan adds a **detail layer** on top of the 57 room kinds (Wave 3, P1–P8). The rooms already have the right
furniture in the right places, but they are clean and new. Detail is what makes a room look lived in.

It rides along with Wave 4: each kit ships with its rooms detailed. Pillar 3 (Look) and pillar 12 (Performance) are
scored together, so neither one is traded away for the other.

---

## 1. What "detail" means here: five layers

| Layer | What it is | Examples |
|---|---|---|
| **L1 Surface** | Wear and age on walls, floors and furniture | Scuffed skirting, a damp patch under the window, chipped paint at door height, worn paths in the floor tiles by the counter, sun-faded posters, water rings on desks |
| **L2 Dressing** | Things on and in the furniture | Files tied in red tape, ledgers, books with drawn spines, steel tumblers, a phone, a rubber stamp and pad, jars, tins, bags under chairs |
| **L3 Traces of people** | Signs that someone was just here | A half-drunk cup of tea, a coat on a chair back, chappals at a doorway, a newspaper left open, a broom against a wall |
| **L4 Light** | Light and shadow that hold the room together | Dark corners and contact shadows under furniture, a sun patch through the window, a tube light pool, dust in the beam |
| **L5 Story** | What tells you whose room it is and when | Name plates, a seeded calendar month, notices in the town's script, a framed photo, a token-number display, a "lunch 1–2" board |

Every item is drawn in the world's riso/toon style: flat fills, ink edges and a little hand wobble. That style helps
us. Most detail can be drawn on paper rather than built as geometry, and it still looks right.

## 2. The budget (pillar 12, from doc 19 section 10)

| Per interior, low tier (the iPad stand-in) | Whole interior | Of which the detail layer may use |
|---|---|---|
| Draw calls | ≤ 150 | ≤ 20 |
| Triangles | ≤ 150k | ≤ 25k |
| Build time per frame (time-sliced) | ≤ 4 ms | inside the same 4 ms |
| New textures per kit | — | ≤ 1 clutter atlas (1024²) + ≤ 8 wear variants per surface finish, all cached |
| Real-time lights | capped as today | 0 new: all detail light is baked |

The rules that do not change: interiors are built only within 30 m of a door, at most 3 are live, big buildings
stream one floor at a time, and an interior is freed past 60 m.

## 3. The tricks

Each trick lists how it works in our code, what it saves, and where it is used.

### T1 · Paint it, don't model it (the biggest win)
- **How:** extend `finishes.js` so each wall and floor finish can take a **wear pass**: grime at skirting height,
  chips at door height, damp under windows, and worn tracks on the floor between the door and the counter.
  - It is drawn into the same canvas tile, so there is no extra mesh and no extra draw call.
  - The worn tracks follow the room's real paths, from the layout's reach cells.
- **Cache:** textures are cached by (finish, colours, wear seed bucket). There are 8 buckets per finish, so 461
  buildings share a few dozen textures, not hundreds.
- **Saves:** wear that would otherwise take thousands of decal meshes costs nothing at draw time.
- **Used by:** L1 in every room.

### T2 · Clutter cards from one atlas
- **How:** one 1024² atlas per pack of drawn clutter, drawn in canvas at load and seeded:
  - book spines, file stacks, jar rows, tins, paper piles, posters, notices.
  - They go on thin boxes or quads sitting on shelves and desks. A shelf of 40 books is one textured box, not 40
    meshes.
- **Merged:** cards are baked into the room's mesh with `bake()`, so they share one material and one draw call per
  atlas.
- **Saves:** about 95 % of the triangles and calls that modelled clutter would cost.
- **Used by:** L2 and L5 (shelf fronts, filing racks, notice boards, posters, calendars, name plates).

### T3 · Model only what you can touch, only when you're close
- **How:** small props that people pick up or use (a cup, a stamp, a phone, a ledger) are real meshes only when the
  hero is within **3 m** or the prop is a use point from S2 items. Otherwise they are part of the painted card
  under them.
- **Saves:** hundreds of tiny meshes per room; detail where the camera actually looks.
- **Used by:** L2 and L3 hero props.

### T4 · Instancing for repeats
- **How:** a prop kind that repeats (auditorium seats, pots, lockers, files, chairs, bottles) becomes one
  `InstancedMesh` per kind across all the live interiors.
- **Saves:** 200 seats become 1 draw call instead of 200 (or 3–4 after baking).
- **Used by:** P8 seat rows, glasshouse pots, P4 lockers, P2 desks, and the clutter variants in L2.

### T5 · Merge everything that doesn't move
- **How:** already in place. `bake()` merges a floor into a few meshes, one per material. The detail layer uses the
  same materials (the finish texture and the atlas), so it merges into the same meshes.
- **Rule:** no detail piece is allowed its own material.

### T6 · Baked light in vertex colour
- **How:** during the time-sliced build, every vertex gets a darkening value for:
  - its corner and edge, a cheap ambient occlusion from the room box and the furniture footprints the layout already
    has;
  - its contact shadow under furniture;
  - and a warm lift in the window's sun patch.

  The value is stored in vertex colour, multiplied in the shader the materials already use, and costs no extra
  lights.
- **Lamp pools:** a soft floor decal under each tube light or bulb is drawn into the floor texture (T1).
- **Saves:** room depth and mood with no real-time lights or shadow maps.
- **Used by:** L4 in every room.

### T7 · Detail LOD by room, using the portals
- **How:** each interior already knows its rooms and portals (`userData.rooms`, `portals`), so detail is shown at
  three levels:
  - **D0, the room you're in:** everything.
  - **D1, rooms you can see through an open door:** the furniture plus T1 and T6, with cards but no T3 props.
  - **D2, all other rooms in the building:** the furniture only, or hidden when there is no portal line of sight.
- **Saves:** a 20-room hospital costs about 1 room of full detail plus a few rooms of the cheap kind.

### T8 · Fake rooms behind windows (interior mapping)
- **How:** for buildings you can't enter, or that are more than 30 m away and not built yet, the lit window shows a
  **parallax room**. A small shader projects a room box from a cubemap atlas, so the room shifts correctly as you walk
  past.
  - The atlas is rendered from **our own** P1–P8 rooms (a few per room kind, by night and day), so the fake matches
    what you find when you go in.
  - It uses no downloads and no outside art.
- **Saves:** the town reads as full of real rooms from the street. It also hides the build at 30 m, because the window
  already showed the room.
- **Cost:** one atlas texture and one shader on the window glass that is already drawn.

### T9 · Seeded, built in slices, cached
- **How:** all detail is generated from the room's seed (the same seed gives the same clutter) inside the existing
  generator. Each slice stays under 4 ms. Textures are made once and reused.
- **Proof:** the determinism and budget checks in the pack tests (section 5).

### T10 · Tablet tier
- **How:** on the low tier, D0 clutter is halved, T3 meshes appear at 2 m instead of 3 m, the T1 wear tile is
  half-size, and T8 uses the lower-resolution atlas.
- **Proof:** frame time on the low tier inside each kit's biggest building (doc 19 section 10).

## 4. A detail kit per room kind

Each of the 57 room kinds gets a **detail kit**, a short data entry beside its plan in `rooms_*.js`:

```
detail: {
  wear:  { grime: 0.4, chips: 0.3, damp: 0.2, track: ['door', 'counter'] },   // T1
  cards: [ ['file_stack', 'records_rack', 0.9], ['notice', 'wall', 2] ],     // T2: what, where, how many / chance
  props: [ ['tea_glass', 'desk', 0.6], ['stamp_pad', 'counter', 1] ],        // T3: touchable, near only
  trace: [ ['coat', 'chair', 0.3], ['chappals', 'door', 0.4] ],              // L3
  story: [ 'name_plate', 'calendar', 'token_display' ],                     // L5
}
```

A shared `kits/detail.js` places these entries using the layout's own data: its surfaces, the furniture tops, the
reach cells and the walls. Each room kind therefore needs only data, not new code.

Kit A's rooms come first, because kit A opens Wave 4:

| Room kind | Detail kit (short) |
|---|---|
| counter hall | worn track to each counter; token display; queue rope; "lunch 1–2" board; forms in a tray; a ceiling-fan shadow; tea glasses on the counter |
| office | files in red tape on desks and racks; a steel almirah with a calendar; a phone; rubber stamps; a coat on a chair; an ashtray (era) |
| cabin | name plate; glass-top desk with a photo under it; a bell; a flag; a framed portrait; a visitor chair worn shiny |
| records | racks of bundles (cards); dust (wear); a ladder; a lamp pool in the gloom; damp in one corner |
| reading room | newspapers on rods; a "silence" sign; spectacles left on a table; a lamp pool on each table |
| stacks | book spines (cards, seeded by subject colour); a step stool; a returns trolley; a label strip per bay |
| council chamber | name cards at each seat; water jugs and glasses; a mic stand; a portrait row; a carpet worn at the aisle |

The other room kinds get their kits as their own kit lands (B, D, E, F, G, C).

## 5. How it is checked (the gate)

- **Pack tests:** `tests/pack-pN.mjs` gain detail checks:
  - the same seed gives the same detail;
  - detail stays within the budget in section 2 (calls, triangles, textures);
  - no detail blocks a use point or a reach cell;
  - no detail piece has its own material.
- **In the game:** `tests/interiors-browser.mjs` measures, on the low tier, inside the biggest building of each kit:
  - the frame time with detail off and on (the gate: no more than +0.5 ms);
  - the slice time (≤ 4 ms);
  - texture memory.
- **Sheets:** each kit's sheet shows every room kind **before and after detail**, side by side, at the same camera,
  plus the low-tier frame numbers.
- **A real iPad check** before the Wave 5 town walk (doc 19).

## 6. Order of work

| Step | What | Ends with (owner sees) |
|---|---|---|
| **D0** | The tools: T1 wear pass, T2 atlas and cards, T6 baked light, T7 room LOD, the `detail` data and `detail.js`, the checks in section 5. Tried on the **town hall** (the vertical slice, already in the game) | One sheet: the town hall's rooms before and after, with the frame numbers. **Owner's yes on the look** |
| **D1** | T3 near-only props and T4 instancing; the low tier (T10) | The same sheet on the low tier, plus a short walk-through clip |
| **D2** | Kit A (Wave 4a) built with detail from the start: library, council, post office, then the other 21 types | The kit A sheet (before and after per room kind) |
| **D3** | T8 fake rooms behind windows, for the whole town, with the atlas rendered from P1–P8 | A night street shot: every lit window has a room in it |
| **D4** | Each later kit (F, E, B, D, G, C) ships with its rooms' detail kits | One sheet per kit, as doc 19 |

D0 is small and contained: it touches finishes.js, parts.js (vertex colour in bake), a new kits/detail.js and the
town hall. If the look is wrong, it is cheap to change before 461 buildings depend on it.

## 7. Owner review points

1. **D0 sheet:** is this level of detail right? (More or less wear, more or less clutter.)
2. **D3 shot:** do the fake rooms read as real from the street?
3. Each kit's sheet, as doc 19 already plans.

## 8. Risks and what is done about each

| Risk | What is done |
|---|---|
| Detail looks like noise and the room stops reading (pillar 13) | Detail stays below the furniture in contrast; the use points stay clear; checked with a no-labels shot |
| Painted detail looks flat up close | T3 turns what you can touch into real meshes within 3 m; cards sit on real thickness (≥ 1 cm boxes, not floating quads) |
| Texture memory grows with 461 buildings | Seed buckets (8 per finish); one atlas per pack; freed with the interior |
| The build slice goes over 4 ms | Detail is placed in its own slices; the gate fails a kit that goes over |
| The fake rooms don't match the real ones | The T8 atlas is rendered from our own rooms, so they match by construction |
| Era is wrong (a 1970s office with a 2020s printer) | Detail items carry an era range; the building's era seed picks from it (pillar 8) |

## 9. Pillars (plan score, 0–3, strict)

Dimensions 2, Location 2, Look 3, Interaction 2, Sound 1 (no sound change; the clutter's foley comes with S2 items),
Society 2, Seeds 3, Time 2, Life 2, Systems 2, Collision 3, Performance 3, Readability 2, Meaning 2, Edge cases 2,
References 1 (the AAA reference stills are still to be named, in text only), UI/UX 2.

Plan score: 2.12.

---

## 10. Progress

### D0 · done 2026-12-07 (the owner's look sign-off is still open; the work went on to D1 as asked)

| Piece | Where | What it does |
|---|---|---|
| T1a wear | `finishes.js` `drawWear`, `WEAR_VARIANTS = 7` | Each finish gets 7 worn variants plus the clean one (8, the budget's limit). Floors: heel scuffs, at most one small spill, a cracked tile, nail heads, paler polished paths. Walls: nail holes, tape, a paler patch where a picture hung, pencil. The room's seed picks the variant |
| T1b placed wear | `kits/detail.js` `roomDetail` | Grime up from the skirting, damp runs under windows, grime by the door latch, worn tracks from each door to the first two things people go to |
| T2 atlas + cards | `kits/detail.js` `atlas`, `cardSet` | One 1024² atlas (8×8 cells: spines, files, papers, notices, posters, calendars, clock, frames, certificates, maps, charts, cartons, mugs, phone, register…), drawn in code from one seed. Cards: notices and clocks on free wall spans, papers and registers on desk tops, a name plate facing visitors |
| T6 baked light | `kits/detail.js` multiply decals | Shade along every floor–wall seam (broken at doors), under the ceiling, down corners, and a contact shadow under everything standing |
| T7 room LOD | `interiors.js` | Each room's (or zone's) detail draws only while the camera is in it or within 1.5 m |
| Town hall | `kits/townhall.js` `hallDetailSteps`, `detail.js` `boxDetailSteps` | Built from its room boxes, doors, use points and the furniture's collision boxes. Two zones (foyer, school). The raked house and the stage get none |
| Checks | `tests/detail-check.mjs` | See below |
| Sheets | `tools/before-after.py`, `tests/lab-stills.mjs --detail=0`, lab `&detail=0` | One row per seed, plain left, detail right |

**A change from section 3 (T1b and T6):** walls and floors are tiled boxes of 2 triangles with a repeating finish, so
neither vertex colour nor placed wear can be baked into them. Both are done as **multiply decals** instead: one merged
mesh per room, one shared material (2× multiply blend, drawn in the fill pass only, no depth write). Sun and lamp
pools were left out; a baked pool of light is wrong at night.

**The numbers** (`detail-check.mjs`, all 63 room kinds × seeds 1–6, plus the hall):

| Check | Budget | Result |
|---|---|---|
| Draw calls per interior | ≤ 20 | 3 at most (decals, cards, cards' ink); the hall 5 over two zones |
| Triangles per interior | ≤ 25k | 616 at most; the hall 2,364 |
| Clutter atlases | 1 × 1024² | 1 |
| Wear variants per finish | ≤ 8 | 8 |
| Own materials | none | 2 shared (atlas, decal) + the world's ink |
| Collision added | none | none (same boxes baked with and without) |
| Use points / reach blocked | none | none (decals flat; cards on desk tops or hung ≤ 6 cm proud) |
| Same seed, same detail | yes | yes |
| Frame cost, town hall, low tier (`interiors-browser.mjs`, `priceAB('detail')`) | +0.5 ms | foyer +0.29, school office +0.12 (median of 5 runs; runs spread about ±0.7) |
| Build slices | ≤ 4 ms | detail is built in steps; hall run max 4.0 then 4.8 (the 4.8 was in the hall's own bake, as before: baseline p99 4.34 in `interiors.mjs`) |

Sheets: `build-cache/review/sheets/detail-{counter_hall,office,cabin,reading_room}.png`.

### D1 · done 2026-12-07

| Piece | Where | What it does |
|---|---|---|
| T3 near props | `kits/detail.js` `PROPS`, `DESK_PROPS` | Real small meshes on desks: tea glass, steel tumbler, cup with handle, bakelite phone (cradle, handset, dial), stamp pad with stamp, call bell. 1–2 per desk on the worker's half, at most 6 desks a room. All merged into one mesh per desk on the shared atlas (new cells: steel, tea, ceramic, bakelite, wood). Each desk's props show only within 3 m (2 m on low); from further away a soft dark blob decal under each stands in for it. The mug and phone cards from D0 are gone (the props replace them) |
| T4 instancing | none added | Measured first: baked rooms already merge repeats per material, so the heaviest room kinds are 28 calls (counter hall) and 23 (control room). `InstancedMesh` would not cut calls and would need an instanced ink-hull shader. **Decision: the bake's merge is the instancing.** Revisit only if a kit's rooms go over 20 calls of their own |
| T10 low tier | `finishes.js` `DETAIL_TIER`, `open/main.js`, lab `&tier=low` | On low: wall cards halved, desk cards 1–2, props on 60 % of desks and 1 per desk, prop reach 2 m, worn finish variants drawn at half size (the clean tile unchanged) |
| Close view | lab `&close=1`, `lab-stills.mjs --close=1` | A desk's props from 1.2 m, as the player stands at it |
| Checks | `tests/detail-check.mjs` | Props on desk tops (0.6–1.0 m, ≤ 20 cm tall); low tier vs high; T3 at runtime (props visible at their desk, hidden 5 m away) |

| Check (63 kinds × seeds 1–6) | High | Low |
|---|---|---|
| Cards, all rooms | 556 | 366 (0.66×) |
| Props, all rooms | 143 | 68 |
| Prop reach | 3 m | 2 m |
| Worn tile | 256² | 128² |
| Calls / tris per interior, worst | 13 / 1,124 | lower |
| T3 runtime (office site) | 3 prop meshes, 0 wrong | |

Pack tests P1–P8 pass. Sheets: `build-cache/review/sheets/rooms-office-close.png`, `rooms-cabin-close.png`,
`rooms-office-low-close.png`.

### D2 · done 2026-12-07 (as far as the code allows: kit A's buildings are not built yet)

**What D2 could and could not be.** Section 6 says D2 builds kit A (library, council, post office) with detail from the
start. Kit A's *buildings* are Wave 4a and do not exist in code yet, and there is no council chamber room kind. What does
exist is every room kind kit A will use (counter hall, office, cabin, records, reading room, stacks; courtroom is the
nearest to a council chamber). So D2 gives **all 63 room kinds** their detail kits now, so that kit A (and B–G) land
with detail already on. When kit A's buildings are built, they need no detail work, only their own sheet.

| Piece | Where | What it does |
|---|---|---|
| Detail kit for every kind | `kits/detail.js` `DETAIL` | 63 of 63 kinds have an entry (was 11): wall cards, how many, where people walk (tracks), damp and grime. Faith rooms, the theatre, pools and baths get bare walls and wear only |
| What lies on each top | `kits/detail.js` `TOPS` (replaces `DESKS` and `DESK_PROPS`) | 23 kinds of desk, table and counter, each with its own cards and props: files on court bar tables, registers on counters, thalis and jugs on mess and dining tables, medicine bottles on the pharmacy counter, a bell on the reception desk |
| New near props | `PROPS` | spectacles, steel thali with a katori, steel jug, three-tier tiffin, medicine bottle (all on the same atlas cells) |
| A bug fixed | `roomDetail` | Tables with chairs pulled out (staff table, mess table, café table, dining) used the chairs' footprint as the top, so a paper could land over a chair. Tops now use the furniture's own body (`bw × bd`) |
| A new check | `tests/detail-check.mjs` `restsOn` | Every desk card and every prop rests on a real table top: its centre over that top's body, its foot at that top's height. Tops from 0.6 to 1.1 m (counters are 1.0–1.05) |

| Check (63 kinds × seeds 1–6) | Budget | Result |
|---|---|---|
| Draw calls per interior, worst | ≤ 20 | 15 |
| Triangles per interior, worst | ≤ 25k | 2,056 |
| Cards and props resting on a top | all | all |
| Fails | 0 | 0 |

Sheet: `build-cache/review/sheets/detail-d2-kits.png` (12 kinds, plain left, detail right, seed 1).

**Left for when kit A's buildings exist:** the kit A building sheet; a council chamber kind (name cards, water jugs,
mic stand, portrait row) if Wave 4a adds one; the "trace" layer of section 4 (a coat on a chair, chappals by the door).

### D3: fake rooms behind lit windows (T8), done 2026-12-07

Every lit window in the town now shows a room behind it with depth (interior mapping): walk past and the back wall,
side walls, floor and ceiling shift as they would through real glass. No room is built; one flat quad per window
reads a picture of one of **our own** rooms.

| Piece | Where | What it does |
|---|---|---|
| The atlas | `tools/fake-atlas.py` → `site/public/world/fake-rooms.webp` | 32 pictures (8 × 4 cells of 256 × 192, 2048 × 768, 219 KB) of real P1–P8 rooms seen straight in through a cut wall: living 7, bedroom 7, kitchen 5, study 4, hall 3, bathroom 2, office 2, classroom 1, guest room 1 |
| The pictures | `lab.js` `&fake=1`, `tests/lab-stills.mjs --fake=1` | The lab cuts the room's cheapest wall (no tall items against it, doors cost more), adds a ceiling, and shoots it from 2 m outside the opening with a 4:3 lens that fills the opening exactly |
| The shader | `look.js` `roomUV`, `toon({ room })` | The view ray (from the real camera, `cameraPosition`) is traced into a 4 × 3 × 4 m box behind the glass and the hit point is projected back into the straight-in picture. Then a warm lamp tint |
| The window | `fakerooms.js` `fakePane`, `buildings.js` `pane` | Lit windows (not stair cores) get a pane whose uv is in metres; the room kind comes from the flat's room behind that window, the picture from the building seed (same seed, same room). Unlit windows keep the curtain or sky colour as before |
| Node and tests | `fakerooms.js` | In node there is no image loader, so the atlas is a 1 × 1 texture; builds and checks run as before. `fakeReady()` lets stills wait for the atlas |

| Check | Budget | Result |
|---|---|---|
| Night street (`world.html`, 21:00) console errors | 0 | 0 |
| Fake-room draw calls | — | one merged mesh per building (17 on the start street) |
| New lights | 0 | 0 |
| Frame time, panes on vs off (120 frames × 3) | ≤ +0.5 ms | 16.53 vs 16.53 ms (vsync-bound, no measurable change) |
| Texture memory | one atlas | one 2048 × 768, no mips |
| `detail-check.mjs`, pack tests P1–P8 | pass | pass |

Sheets: `build-cache/review/sheets/detail-d3-night.png` (two streets at 21:00, from the pavement), the
`rooms-*-fake.png` sheets (the atlas pictures), still `lab-bld-walkup-night-1.png`.

**Found on the way:** the shader first used the shared `uCam`, which only main.js keeps; a camera moved after that
(cutscene, lens, tests) saw the rooms from the wrong place. It now uses three.js's own `cameraPosition`.

**Limits:** small windows (under ~0.8 m) show a slice of wall, which reads as a lit room colour, not a room; panes over
4 m wide stretch the picture. Shops' ground floors keep their own interiors (unchanged).

### D4: later kits, done 2026-12-07 (by D2)

Section 6 has each later kit (F, E, B, D, G, C) ship with its rooms' detail kits. Since D2 gave **all 63 room kinds**
their detail kits, and D3's fake rooms cover every lit window in the town, there is nothing left to add per kit today.
What each later kit still needs when its buildings are built (Wave 4) is only its own sheet, before and after, as doc 19.

| Kit | Room kinds it uses | Detail kits ready |
|---|---|---|
| A–G (all of Wave 4) | the 63 kinds of P1–P8 | 63 of 63 |
| A new room kind added later | — | needs a `DETAIL` entry; `detail-check.mjs` fails a kind that has none |

### Gap pass, 2026-12-07 (what the plan asked for and D0–D4 left out)

An audit of sections 3–4 against the code found these gaps. Each row is closed, or says why it stays open.

| Gap | Plan section | Now |
|---|---|---|
| Small windows (under ~0.8 m) showed a slice of wall | T8 limits | Closed. The pane picture zooms in (up to 2.5×) so a small window shows a room, not a wall colour |
| Unlit windows by day were flat glass | T8 | Closed. Day panes show the room dim behind a sky sheen (fresnel), same atlas, no new draw calls. Night: lit panes as D3, unlit and curtained stay flat |
| The tablet tier loaded the full atlas | T10 | Closed. `fake-rooms-low.webp` (half size, 71 KB) on `DETAIL_TIER.low` |
| No traces of people (L3) | 2 · L3 | Closed. Coat on a peg by the door, chappals inside the door (prayer rooms nearly always), a broom in a free corner. Tables per room group in `TRACE` |
| Newspapers | 4 | Closed. On staff tables, kiosk counters, reading tables |
| Kit A story items | 4 · kit A | Closed: token display (counter hall), SILENCE board and newspaper rods (reading room, stacks), framed photo and desk pennant (officer desk), ashtray (office desks). The pennant is a made-up town pennant, not a real flag |
| Era ranges per kit (old vs new stock in one room) | 4 | Open. Needs the owner's call on which eras each kit shows; the finish system can take it later as one more seed axis |
| Lamp pools | T6 | Closed without a bake: a decal tinted over 0.5 brightens in the 2x multiply, so a pool is one more quad in the room's decal mesh (new shape 4, smooth, no grain). Each tube light washes the wall under it and the floor in front; a floor lamp pools warm round its foot. Desk arm lamps are random inside the desk's own build, so the plan cannot see them: no pool. Reading tables have no lamp, so no pool there either (a pool with no lamp would be a lie) |
| Council chamber room kind | 4 · kit A | Open. A new room kind is a new feature: shown to the owner first |
| Ladder (records), step stool and label strips (stacks), "lunch 1–2" board (counter hall) | 4 · kit A | Closed. A ladder leant on a free wall span (records 7 of 12 seeds, stacks 4, store 2); a wooden step stool in a free corner; a paper label per bay along each shelf's top front; the hours board reads 10–5, LUNCH 1–2. The atlas is full (64 cells), so these reuse the wood and paper cells. The counter hall's queue rails were already furniture |

Checks for the new pieces, in `detail-check.mjs` (a leaning piece's top must reach a wall and its foot be off furniture and use points; besides): a floor trace must not sit under furniture feet or in a door's
approach; a standing trace (broom) must touch two walls and be on free floor. Result: 0 fails across all 63 kinds × 4 seeds.

| Check | Budget | Result |
|---|---|---|
| Street at 10:00, 17:00, 21:00 console errors | 0 | 0 (17 pane meshes: day mode by day, lit mode at night) |
| `detail-check.mjs` (63 kinds × 4 seeds) | 0 fails | 0; max 15 calls, 1642 tris per room |
| Pack tests P1–P8 | pass | all ALL OK |
| Low tier, detail on vs off (`interiors-browser.mjs`, 5 runs, median) | ≤ +0.5 ms | foyer +0.03 ms, school −0.01 ms |
| Low tier, worst build slice | ≤ 4 ms | 3.9 ms |

Sheets: `build-cache/review/sheets/detail-gap-rooms.png` (six kinds × 4 seeds), `detail-gap-stacks.png` (records and stacks: ladders, stools), `detail-gap-pools.png` (before | after: bedroom floor lamp, office tube), `detail-gap-panes.png` (a day pane at
10:00, a lit pane at 21:00).
