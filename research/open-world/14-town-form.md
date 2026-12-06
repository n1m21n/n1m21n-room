# 14 Town form: a real town, not a grid of squares

Owner, 2026-12-06: "the galis are too cluttered but as soon as I go out it's too spacious ... keep houses/buildings
close, galis are just 2-3 areas ... no squares, understand real architecture of cities/towns from real references
that have both urban and suburban areas ... simulate a way higher population."

## What is wrong now (measured, build-cache/review/fundamentals/city-map-now.jpg)
- The built town is 4 chunks of 74 x 52 m: 3 galis and 1 market street. The 32 chunks around them are outskirt lanes
  whose plots stay empty until the town sim builds on them. Then fields.
- Each chunk is one straight street with one row of lots each side; about 15 m behind each row is bare ground.
- Everything is a grid of identical rectangles, so no place looks like anywhere in particular and you can't tell
  where you are.
- Sim town: 491 living people, 104 households, 43 businesses (makeTown 0.36 s in node).

## References (real towns that run from an old core out to suburbs and fields)
| Place | What it gives us | Source |
|---|---|---|
| Old Delhi (Shahjahanabad) | organic core: a bazaar, then kuchas and katras, then dead-end galis; each gali is its own small neighbourhood; block size varies, none dominates | Yamane, Funo & Ikejiri, JAABE 7(2) 2008 |
| Jaipur walled city | a planned core: main streets 28-35 m, others 14-17 m, lanes down to about 4 m; blocks (chowkri) not uniform | JAABE 1(1) 2002 |
| Panaji (Goa) | closest to our world (sea to the south, hills, jungle): a 1923 grid business district, the organic, high-density Fontainhas quarter with stepped lanes on the hill, streets bending to the ridges, the Miramar beach suburb | NTNU UEP 2019 reports; Fontainhas case study |
| Old Indian cores (Varanasi, Jodhpur) | narrow winding lanes, irregular plots, mixed use, no setbacks | urban morphology notes |
| Delhi DDA / Haryana HSVP colonies | planned suburb: plots 6x15, 7.5x18, 10x20 m up to about 400 m²; front setback 1.5 m on roads up to 9 m, 3 m on 9-18 m roads; sector roads 30-45 m, arterials 60 m; plotted area at most 65% of a sector | DDA handbook 2021; HSVP technical instructions |
| Rural-urban transect (T3-T6) | block length shrinks from about 240 m (suburb) to 120 m or less (core); height grows from 1-2 to 4+ floors | MSU Extension; CNU |
| GTA V Los Santos (footage.md) | the game pattern: a dense centre, a clear arterial net with a ring and radials you can navigate by, suburbs, then countryside; landmarks visible from the arterials | footage.md |

## The town-form table (what every generator will read)
| Zone | Where | Street widths (m) | Block (m) | Lot (m) | Setback (m) | Floors | Coverage | People/ha (real) |
|---|---|---|---|---|---|---|---|---|
| Old core, galis (2-3 quarters only) | round the old gali, on the hill | lanes 2.5-4, a bazaar 6-8 | 30-60, irregular | 4-8 x 8-15 | 0 | 2-4 | 85-95% | 600-1000 |
| Bazaar spine | through the core and out | 8-12 | | 5-8 frontage | 0 | 2-4, shops below | 90% | |
| Grid centre (Panaji 1923 type) | beside the core | 12-15 | 60-90 x 50-70 | 8-15 x 15-25 | 0-1 | 3-5 | 75-85% | 300-500 |
| Main roads | radials and a ring | 18-24 (30 for the ring) | | shophouses, blocks | 0-3 | 3-6 | | |
| Planned colonies | out from the ring | 9-12 sector roads, 6 lanes | 120-180 x 50-70 | 7.5x18 to 10x20 | 1.5-3 | 2-3 | 55-65% | 150-250 |
| Bungalow belt | towards the beach (Miramar type) | 6-9 | 150-240 | 20-30 x 25-40, gardens | 3-6 | 1-2 | 30-40% | 40-80 |
| Urban village / fringe | along the roads out | 5-7 | strips along roads | 8-15 x 15-30 | 0-3 | 1-2 | | |
| Country | beyond | tracks 3-4, a highway 9-12 | fields at least 40 m | farmsteads | | 1-2 | | under 5 |

Rules that come with it:
- No grid of equal chunks. The road net is a graph: a ring, radials, then local streets that bend to the ground.
  Chunks only stream it; they no longer define it.
- Buildings close everywhere inside the ring: party walls in the core and grid, small courtyards behind (no bare land
  behind rows). Galis only in 2-3 quarters.
- Every place has a name and shows on the minimap; every enterable door has an icon.
- Landmarks you can steer by: the old temple or church on the hill, the market, the clock tower, the water tank,
  the beach.

## Population
- Sim town: from about 500 people to about 5,000 (10x). In node makeTown costs 0.36 s for 491 people; to be measured at
  scale, and run in a worker if it grows past about 1.5 s.
- On screen: crowd per 100 m of street, gali 30-40, bazaar 50-70, grid 20-30, colony 5-10, bungalow 2-4, with
  the far crowd as cheap instanced people (priced with priceAB, no frame over about 50 ms).
