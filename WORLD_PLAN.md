> **SUPERSEDED by [33-the-whole-plan](research/open-world/33-the-whole-plan.md) (2026-12-09). Start from research/open-world/START_HERE.md.** Kept as history.

# World expansion plan (2026-12-03, draft for sign-off)

The room is done. The world grows outward: a real city, things to do in it, vehicles, then a seeded generator for
city and nature. Three blocks, one branch each, in this order. Style stays the riso look (paper, ink, pink, blue,
spiral yellow, ink outlines); improve it where it helps, never replace it.

## Owner's asks (voice note, 2026-12-03), mapped

| Ask | Block |
|---|---|
| City look, not only an Indian gali; better buildings and everything beside the lane | A |
| Pedestrians look like normal characters, not Indian | A |
| Seeding: one fixed standard for every building, prop and furniture item, change all at once | A (standard) / C (generator) |
| Pedestrians with their own thoughts, inside the Cloudflare limit; fix the "AI workers expiring" | A |
| Go inside a grocery shop, smoke at a cigarette stall, try on and buy clothes, everyday city things | B |
| More actions: dance moves, boxing, kicking, crawling, more; poses and expressions right | B |
| Sound effects and background music right for every room, shop and thing | B |
| Bicycle (ride animation), bike, car with driving | B |
| Enter buildings | C |
| Generative city lanes from seeds | C |
| Nature room becomes real scenery: a beach that looks like a beach, a jungle like a jungle, seeded | C |

## Cloudflare: what "expiring" is

- `/api/thought` calls Workers AI (llama 3.1 8B fast). Free tier = 10,000 neurons per day, reset 00:00 UTC (05:30 IST).
- Every open tab asks every ~18 s; one call is roughly 3-4 neurons (estimate: ~650 prompt tokens + 28 out).
  Budget = ~2,700 thoughts/day = one tab for ~13 h, or 10 visitors for ~1.3 h. After that every call errors until
  05:30 IST; the client falls back to `thought_gen.js` and retries each minute.
- The 20 s edge cache rarely hits: its key includes act/zone/emotion/workspace and the cache is per data centre.
- Pedestrian thoughts done the same way would burn the day in minutes.
- To confirm: Cloudflare dashboard > AI > Workers AI usage (only the owner can see it).

Fix (Block A, first):
1. **Thought bank.** Generate thousands of thoughts once, offline, keyed by act x emotion x zone (him) and by
   archetype x place x mood (pedestrians). Shipped as static JSON. Costs 0 neurons at runtime.
2. **One shared live voice.** His life is the same for every viewer, so the live LLM thought is one per 60 s for
   the whole world (cache key = time bucket only, stored in D1/KV, not per data centre). Viewers read it; only the
   first asks. Cost no longer grows with viewers.
3. **Daily budget guard.** A counter in D1 stops live calls at ~8,000 neurons and serves the bank, so the site
   never hits the wall and never retries into it.
4. Pedestrians use the bank only (plus their seed), never a live call.

## The seed standard (owner, 2026-12-03): build from the room up

"To get the city right, get each building right; for a building, each floor or house; for a house, each room."
Everything is a **kit** (fixed parts, slots, rules) + a **seed** (picks textures, colours, layout, placement, sizes).
The same kit with a different seed gives a different but always-valid thing; change a kit and every place using it
changes together.

| Level | Kit fixes | Seed varies |
|---|---|---|
| Furniture item (bed, sofa, table, chair, shelf, fridge, stove, sink, wc, ...) | parts, sockets, use points (sit, lie, open) | size within range, colour slots, material, style variant |
| Room (kitchen, bathroom, living, bedroom, study, hall; shop rooms later) | must-have items, wall/door/window rules, clearances | layout, which optional items, placement, wall/floor finish, palette |
| Unit (flat / house / shop floor) | room programme (e.g. 2BHK), door graph | room sizes, order, which rooms |
| Building | storey heights, core (stairs), facade grammar | footprint, storeys, units per floor, facade kit, colour, roof stuff |
| Street | road/kerb/sidewalk, lot rules | lot widths, building per lot, street furniture, trees |
| City / biome | district mix, street graph rules | everything above, from one world seed |

The same standard for things that move:
- **Vehicles:** chassis kit (car, scooter, motorbike, bicycle) = wheels, body shell, seats, interior. Seed = proportions, colour, trim.
- **Pedestrians:** body, face, hair, clothes, carry, gait, archetype script (where they go, what they do, which thoughts).

Child seed = hash(parent seed, slot name), so one world seed reproduces everything, and any level can be re-rolled
alone. Hand-made places (his room, Gali No. 4) are seeds + overrides in the same format.

**Infinite inside the world (only where easy):** ambience and per-place music from Infinite voices (composer.js already
does this); paintings, posters and shop art rendered from Infinite Field patches (headless renders, cached as images);
procedural wall/floor textures from Field Pixel where a canvas texture is not enough. If a piece is hard, skip it.

## Block A: foundation (seed standard, rooms to street, people, thoughts)

1. **Thought budget fix** (bank + one shared live voice + daily guard; see above).
2. **Seed core:** `world/seed.js` (hash, rng, pick, range, child seeds) + kit spec format.
3. **Furniture kits:** every item a seeded generator with sockets and use points, in the riso toon look.
4. **Room kits:** kitchen, bathroom, living room, bedroom, study, hall; layout solver keeps doors, windows and
   walking paths clear. Stills sheet: 12 seeds per room type.
5. **Units and buildings:** flats/houses from rooms, floors from units, buildings from floors with stairs and a facade
   grammar (brick, plaster, glass, balconies, AC units, signage). Stills sheet: 12 buildings.
6. **Street:** a main street and a market street from lots + buildings + street furniture; Gali No. 4 stays.
7. **People:** pedestrians on the seed standard, everyday clothes, archetype scripts, LOD for 30+ at 60 fps.
8. **City sound** from Infinite voices.

Done when: every room, building and street comes from a kit + seed; the owner picks from stills sheets.

Progress (2026-12-04): steps 1-6 built, not deployed. `world/kits/{rooms,units,buildings,street}.js`; lab modes
`?type= / ?unit= / ?building= / ?street=` (`&view=eye`); sheets in `build-cache/review/sheets/` via
`node tests/lab-stills.mjs --types= | --units= | --buildings= [--interiors=1] | --streets=main,market [--view=eye]`.
A facade-only building bakes to ~30 meshes (25-60 ms); a 60 m street with ~6-8 buildings is ~150-240 meshes and
~100-160 ms. Full interiors cost ~17k meshes for a block, so build them only for the building someone walks into.
Step 7 people: `world/pedestrians.js` (everyday-style walkers, stall sellers/shoppers, bench sitters; `?people=`
lineups). Seeded shopfronts `world/kits/shops.js` (grocery, kiosk, clothes, cafe, records) on ground-floor units, and
a seeded skyline closes both ends of every street. Not wired into the live world yet (Gali No. 4 unchanged).
Next: step 8 sound (made with Infinite), then wiring a street into the live world.

## Block B: life (interiors, actions, vehicles, sound)

**B1. Places to go in.** Each is a kit interior with its own interactions, sound and music:
| Place | What he does | Music / ambience |
|---|---|---|
| Grocery shop | Walk aisles, pick items into a basket, pay at the till | Light in-store pop, fridge hum, scanner beeps |
| Cigarette / paan stall | Buy, light up, smoke, chat with the stall owner | Street bed, radio from the stall |
| Clothing shop | Browse rails, try on in the changing room, mirror, buy; the outfit goes to his wardrobe | Boutique lounge house |
| Cafe (exists) | Order, sit, drink | Lo-fi, espresso machine |
| Record shop (exists) | Dig crates, listen on headphones | Whatever record he picks |
Background music comes from the existing composer (Infinite voices) with a style per place; no packs.

**B2. Actions.** Dance (6-10 moves, synced to the music playing), boxing (stance, jab, cross, hook, guard),
kicks, crawl, run, jump, sit on kerb, lean on wall, smoke, phone call, wave, high five, pick up / carry / put down,
pay, try on. Each act gets: key poses checked in stills, ease in/out, a face expression, a sound.

**B3. Vehicles** (on the seed standard: chassis kit + seed).
- Bicycle: pedal IK, crank-synced legs, lean into turns, mount / dismount, bell.
- Bike (scooter/motorbike): sit, kick-stand, throttle lean, engine sound.
- Car: open door, sit, drive with camera follow, indicator, horn, park; traffic cars obey lights.

**B4. Sound effects.** Footsteps per surface, doors, till, bags, lighter, punches, cloth, bicycle chain,
engines. Synthesised first (motion-sfx kit + Infinite nodes); any downloaded SFX pack is listed and asked for first.

Done when: each place can be entered and used end to end; every new act passes the stills review; all vehicles ride
the city streets.

## Block C: generative world

**C1. City generator.** World seed > districts (market, residential, downtown) > street graph > lots > buildings
from the A1 kits. Re-seed a district, or change a kit, and the whole city updates. Deterministic: same seed, same
city for every viewer.
**C2. Enter buildings.** Lobby, stairs or lift, apartment / office kits generated from the building's seed.
**C3. Nature biomes.** The nature room becomes a door to real scenery, on the same seed standard:
biome > zone > cluster > element.
| Biome | Must read as |
|---|---|
| Beach | Sand gradient, wet edge, waves with foam, palms, rocks, shells, sea sound |
| Jungle | Layered canopy, vines, ferns, fog, river, insect + bird bed |
| Forest, desert, meadow, snow, lake | Each with its own terrain, plants, sky, sound |
Terrain heightfield + water + vegetation kits; textures procedural (canvas/shader, no downloads).

Done when: any seed gives a walkable city and any biome; owner picks favourite seeds to keep.

## Rules

- Branch per block in the music repo; build + existing gates (`npm run build`, sim, physics, health) pass each block.
- Stills sheet for every visual change; the owner reviews pictures, not scores.
- Downloads (SFX packs, models) only with the owner's yes.
- Deploy only when the owner says so.
