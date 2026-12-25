# 37. One game: live, on the desktop, with the 3D kits

2026-12-25. Awaiting Naman's sign-off. Branch `claude/combined`. Numbers marked (measured) were taken today; the rest are from STATE.md.

## 1. Goal
One version of the game, live on the site and as a Mac app, that then gets the kits' nature, animals, objects and surfaces, better characters, and a pass on all 17 pillars in every system.

## 2. Scope
In: go live, Mac app, kits, characters, speed, pillars, play loop. Not in: a new engine, Windows build, phone app, `claude/materials-riso` as a whole (a second lighting system that clashes in 5 files; take pieces only).

## 3. Approach: how the kits get in
The kits are Python shapes made for path-traced stills. The game draws in real time. So each kit is baked once into a small game file.

| Measured today (default settings) | Middle triangle count | Largest |
|---|---|---|
| Trees (20 of 37) | 105,651 | 390,912 |
| Rocks (9 of 15) | 81,920 | 122,880 |
| Objects (272 of 517) | 81,056 | 1,825,800 |
| Plants (30 of 55) | 9,926 | 66,350 |

One raw tree is too heavy for the game, so the baker comes first.

- **Baker** (`tools/kits/bake.py`): kit in, three sizes out. Starting targets: near about 5k triangles, middle about 1k, far about 100. Packed small, each part tagged with its game material.
- **Loader**: feeds the instancer that already draws the jungle in three distances (`site/src/world/plantinst.js`), so a hundred trees are a few draws.
- **Budget gate**: the bake refuses anything over its size. Nothing enters the game by hand.

| Kit family | In the game it becomes |
|---|---|
| tree, plant, rock | baked shapes in the instancer |
| object, shape | baked props, shop goods, furniture, street things |
| animals (in object) | baked body plus a small rig; the still shape alone cannot walk |
| maps, look, surface, material | small tiling textures and new rows in `world/materials.js`, drawn in the toon and ink look |
| terrain, water | height and shoreline rules for land outside the town |
| sky, light, fog, wind, grade, palette | the day, weather and place looks |
| motion, physics, effect, smoke | small movers, cloth and particle recipes, rewritten for real time |
| character | pose and movement reference for the shared rig |
| camera, move, composition | photo mode and cutscene cameras |

## 4. Steps
1. **Live.** Run the combined game once, look at it, fix what is broken, then deploy.
2. **Desktop.** Mac app 0.1 on GitHub Releases. Local fonts. Apple notarising later (paid developer account).
3. **Speed first.** Profile, then cut the game's own update time. Target: 60 fps on the laptop, 30 on a tablet. Every later step has to hold it.
4. **Baker with one forest.** 6 trees, 8 plants, 4 rocks, one picture before and after, frame time before and after.
5. **Nature and animals.** Remaining plants and rocks, terrain, water, sky. Animals: deer, hare, horse, crow, duck and heron first.
6. **Surfaces and objects.** Textures, then props by what the agents ask for most.
7. **Characters.** Finish the V4 body, face, hands, hair and clothes on the same bone names, so all existing motions keep working. Then body types, ages, faces and outfits from that one base.
8. **Play loop.** A first ten minutes with a clear aim: arrive, first errand, earn, spend, meet someone, choose a home or a trade.
9. **Pillars.** Order: buildings (Performance is 1), collision, work, bonds, entertainment; then finish the cards for body, mind, shared, society, municipal, space; then play and room.
10. **Agents.** Agents that remember him, ask him for things, and change the town because of what he did.

## 5. Risks
- Heavy shapes: the budget gate.
- Two styles in one world: every baked kit goes through the game's materials and ink line.
- Speed: the app uses the same game code, so it does not fix slow code by itself.
- The site's background playlist is other artists' music. The app ships without it and plays the Naraka album.

## 6. Proof
A picture and a frame time before and after each step, and the pillar table with evidence for each score. A score is raised only for something seen or measured.

## 7. Decisions
- Naman: go live; GitHub release; look of the first forest; V4 character sheets.
- Agent: everything technical above.
