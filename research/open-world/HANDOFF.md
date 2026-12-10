# Handoff — 2026-12-11 (branch world/p23-a, not pushed)

## Done (committed this session)
- **Markets**: grocer prices from the town's food budget (no rupee/national figures), founded grocer is a walk-in with shoppers, shop room sound, shelf lookup offset fixed.
- **Relative scale**: bodies scaled from the model's measured height; shops use the indoor camera at eye height; hero stands on the shop floor.
- **Work**: card + one job catalogue tied to buildings (posts come from buildings, people walk to work).
- **Entertainment**: agent-driven going-out (want builds up, venue fee = wages / visits, free council parks); card.
- **Bonds**: `site/src/social/bonds.js` + card `systems/bonds.md`, wired into town/graph/day (attraction, courtship, couples).
- **Nature**: card, storms tip street bins.
- **Collision**: squeeze instead of ghosting (occupancy), direction-aware contact reactions (pedestrians REACT), look-ahead avoidance across all bodies (bodyspace SEE/avoid, main.js holdApart). Probe `site/tests/play/collide.mjs` now really sees people (seen counter, 17:00, drawn frames). Last run: 0 person-in-person, 0 walk-through on busy streets.
- **Buildings**: kit A building filed by the tile it stands on (college void fixed); buildings sized to their rooms; small rooms take the smallest space.
- **Interiors diversity** (needs in-play proof): per-building seeded character (hue, age, upkeep, means) → each room's paint, wall kind (plaster/stripe/pattern/panel/brick/board), lower wall band, floor colour; `dressPublic` adds plants, pictures, clocks, calendars, notice boards, lamps, filters, shelves, almirahs (cartons/buckets when run-down); curtains in kept buildings. Node check: 1,069 rooms plan, 17 wall/band pairings. Allow rows `rooms_public.js#LOOK`, `rooms.js#DRESS`.
- **Review page**: `site/tests/play/review_page.py` builds build-cache/review/page; before/after fold added (reads build-cache/review/before-interiors = the tour-9 strips).

## Pending (in this order)
1. **Apply `research/open-world/pending/fence.py`** (front compound wall → sill wall + steel railing, grille gates, one leaf open; solid kept for works yards / watched places; `FENCE` constant needs an allow row `world/kits/pads.js#FENCE`). Run: `python3 research/open-world/pending/fence.py`, then node --check pads.js, padparts.js, towngen.js.
2. **Apply `pending/dogfree.py`** (dogs placed inside solids take the nearest clear ground). Then `node tests/play/collide.mjs --secs=6` from site/; also check the single hero/person-in-car frame (pc 1 near 26.4, -922.6) and the probe's grocer "no interior".
3. **Re-tour** all buildings: `node tests/play/tour.mjs` from site/ (background, ~1 h; it was stopped at ~32/55 for this handoff, so tour output is partial). Then `python3 tests/play/review_page.py` and republish all files of build-cache/review/page to the review artifact (publish_files, slug below, mode patch, every img + index.html).
4. Exterior detail pass toward AAA: every front is a grey brutalist slab with a name board; add per-character facade detail (sunshades, grilles, signs, planters, parked bikes, notice board at gate). Stadium has no stands, cinema spot shows flats — build them.
5. Remaining rooms that still fall back to storerooms: stadium office, botanical garden office, bus stand restaurant, market/fish landing stalls. `common` fails to plan ("no layout").
6. Still from national figures (owner wants agent-derived only): food budget, cost of living, incomes. Re-derive from agents.
7. Rescore buildings, bonds, work, entertainment after proof in play; map wrap-up (complexity-map build.mjs, sweep.mjs, republish map artifact).
8. Do not commit `site/tests/play/_indbg.mjs`, `_pairdbg.mjs`.

## Pillar scores (complexity-map/pillars.json; pass = all ≥2, avg ≥2.5)
| system | avg | min |
|---|---|---|
| physics | 2.53 | 2 |
| animals | 2.53 | 2 |
| media | 2.53 | 2 |
| money | 2.50 | 2 |
| politics | 2.50 | 2 |
| markets | 2.29 | 2 |
| nature | 2.24 | 2 |
| collision | 2.00 | 1 |
| work | 1.65 | 0 |
| entertainment | 1.65 | 0 |
| buildings | 1.12 | 0 |
| bonds | 0.88 | 0 |
Technology and Culture wait for the owner's yes.

## Review page
https://claude.ai/artifact/4F4itCZbucKvb2YvfGHxtQ — slug 1a421f62-6dd2-436d-813c-e997dd32f451, live version 1796931852-9c0f (51 buildings, 492 shots, pre-interiors-pass). Republish to the same slug.

## Rules
No push/deploy without OK. Commit as `git -c user.name=n1m21n commit`, no Claude lines. Never edit site/src while a play run is going. No averages/medians/Indian figures or names; tha only.
