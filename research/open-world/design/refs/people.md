# People group (1c-1): references and the face measure sheet

Links only, nothing downloaded.

## Sources
| Topic | Source | What we take |
|---|---|---|
| Face proportions | PubMed 10096619 (1,050 young adults) | eyes' inner gap is narrower than the nose in about 2/3 of faces; mouth wider than 1.5 noses |
| Face ratios | PMC6714104; FaceBase norms https://www.facebase.org/facial_norms/notes | nose about 0.42, mouth about 0.57 of the outer-eye-corner width |
| Stylised topology | Roblox modelling best practices https://create.roblox.com/docs/art/characters/creating/modeling-best-practices ; Blender Studio stylized character workflow https://studio.blender.org/training/stylized-character-workflow/ ; Reallusion CC face topology https://wiki.reallusion.com/Content_Dev:CC_Face_Topology_Guide | dense loops round the nose and mouth, sparse elsewhere |
| Hair | https://sidney-eliot.github.io/3d-artists-handbook/mesh/hair ; https://80.lv/articles/techniques-for-game-character-hair-creation ; https://joseconseco.github.io/HairTool_3_Documentation/main_workflows/shell_hair/ | cards for real hair, a sculpted mass for toon: ours is a mass |

## What made the old face read as fake
- A sphere with everything painted on: in profile it has no nose, lips or chin.
- The painted nose is a side-view wedge, so from the front it points the wrong way.
- Everyday townspeople could get his yellow spiral mouth, which is his alone.
- Still open: the pale sheen blob on the forehead (skin rough 0.55 on a sphere), ears through hair, blobby hair shells.

## Measure sheet (his model space, metres; his head is about 1.4 times a real one)
| Feature | y | x | Relief out of the face |
|---|---|---|---|
| Brow ridge | 1.697 | ±0.058 | +0.007 |
| Painted eyes / sockets | 1.671 / 1.667 | ±0.076 | -0.006 |
| Nose bridge to tip | 1.668 to about 1.584 | 0 | 0.003 rising to about 0.025 |
| Nose wings | tip - 0.007 | ±0.0175 | +0.008 |
| Cheekbones | 1.622 | ±0.088 | +0.008 |
| Upper / lower lip | 1.551 / 1.537 | 0 | +0.0085 / +0.0075 |
| Dent under lip | 1.521 | 0 | -0.004 |
| Chin | 1.501 | 0 | +0.011 |
Nose length, breadth and protrusion and lip length scale these from each person's ANSUR face measures (body.js faceField).

## Built (hero step, 2026-12-05)
- The head mesh is split finer where the face is (2 levels; the second only round the nose, lips and chin): +2.2k vertices per person (+9 %).
- The relief above, in body.js faceField.
- A soft painted nose (warm tip, two nostrils) replaces the wedge on relief faces.
- Everyday townspeople no longer get the spiral mouth.
- Sheet: build-cache/review/sheets/people-faces-ab.png (`node site/tests/people-faces.mjs --tag=hero --angles=0,0.75,1.45`).

## The strange part (owner rule, 2026-12-05)
Every character has exactly one face part that is wrong: twisted, distorted, psychedelic. It is the world's version of his coil mouth, and the coil mouth stays his alone. Seeded per person (creator.js `pickQuirk`, sub-seed 12); pin it with `o.quirk = { part, fx }`, or `false` for none.

| Part (weight) | Strange ways (weight) |
|---|---|
| one eye (4) | twirl 3, bulge 2, coil 2, target rings 2, melt 2, upside-down 1, colour aura 2 |
| mouth (3), drawn 1.7x first | zip 2, vertical 2, wave 2, melt 1, colour stack 2, slid to the cheek 2, twirl 1 |
| nose (2) | bent in relief 3, beak in relief with a loud tip 2, coil 1, rings 1 |
| one brow (1.5) | lightning bolt 2, coil 1.5, twirl 2 |

Rule kept: one part only, loud enough to read at street distance (a first pass was too quiet and was scaled up).
Sheets: `people-faces-quirks.png` (every strange part once), `people-faces-crowd.png` (12 random people).
`node site/tests/people-faces.mjs --tag=quirks --quirks=all`.
Cost: +2.8k vertices per person over the old head (+11 %), because the second split widened to fit a bent nose.

## Jaw in scale (2026-12-05)
- Owner: jaws read too round and too big for the eyes, nose and mouth.
- Measured: his head is an ellipsoid; at mouth level it held 85 % of cheekbone width, a real face about 76 % (ANSUR bigonial / bizygomatic: men 0.76, women 0.73), and the chin was round and wide.
- Fix (creator.js headMorph, every crowd head, ears and hair follow): width × (1 − 0.31·t^1.3), t from 0 at y 1.625 to 1 at the chin (1.48). About 0.93 at the cheeks, 0.85 at the mouth, 0.69 under the chin. Depth is left alone so the chin keeps its reach. The neck (4.7 cm half-width) stays inside the chin (5.0 cm).
- Preset `point` eased from 0.45 to 0.3 so heart, diamond and oval chins don't stack into a spike.
- Sheet: build-cache/review/sheets/people-faces-jaw-ab.png (before over after, 9 people, 3 angles).

## Face parts in proportion (2026-12-05)
- Owner: size every face part relative to the face.
- Measured against cheekbone width (766 canvas px): the eyes were already above real size (his house style, kept), the mouth was about half the real 0.37, and the nose (alar width) about two thirds of the real 0.25.
- Mouth presets now line 140, lips 125, small 95, wide 165 (half width, px); the relief lips spread with the painted mouth (faceField mw); a strange mouth grows 1.3× (was 1.7×). Tache and smile lines follow the mouth width.
- Nose relief wings at ±2.5 cm (was 1.75); the painted tip glow and nostrils widened to match.
- Sheet: people-faces-parts-ab.png.

## Hippie and funky wardrobe, everyone (2026-12-05)
- Owner: give everyone hippie, funky clothes.
- Prints (crowd.js teeTex, tileable round the body): tie-dye spiral, paisley, wavy rainbow, daisies, patchwork with stitches, sunburst, liquid; stripe, dots and check kept rare.
- Garments: tee, kurta, fringe vest, poncho (its own print over the tee, fringe hem), maxi dress, jacket (printed sleeves), saree (lane only). Flares on about 65 % of adults; printed pants on about 30 %; headband 35 %, beads 45 %, a flower in the hair for some women.
- Fringe and beads are merged into one mesh each.
- Sheets: people-faces-funky.png, people-faces-funky2.png (`node tests/people-faces.mjs --body`).

## Hair kit and idle poses (12-05)

- Hair: short styles now reach the nape (the back hairline sits near mouth height). Every style carries 3 to 5 thin streaks in the person's highlight colour, the way his hair does. Hair shrinks under a cap or topi, so it no longer pokes through. Skin roughness went from 0.55 to 0.68, which takes the pale sheen off foreheads.
- Idle: a standing person shifts weight from foot to foot every several seconds, with the free knee eased, and breathes in the chest. Each person holds one arm pose, picked by seed: hang (2 in 6), hands on hips, arms crossed, hands behind back, hand at the hip, or phone (anyone carrying a phone). Chatting, waiting, shopping and selling people all build on this; a talker's hand leaves its hold while they talk.
- Cost: at 18:00, 23 people (about 31 meshes each) hold 60 fps on the test GPU (`node tests/crowd-time.mjs --hour=18`).
- Sheets: people-faces-hair-before / hair-after, people-faces-idle.

## Face height to width (12-05)

- Rule: in real adults, face height (nasion to chin) divided by cheekbone width (zy-zy) comes to about 0.88–0.94 (Farkas landmarks; for example, a Serbian adult sample measured 116.8 / 124.1 mm). The thirds n-sn and sn-gn are about equal. Our heads measured 0.57, which explains why they looked short and wide in the cheeks with short chins.
- Fix in headMorph, applied to every head:
  - The face narrows to 0.8 of its width; the skull above the brows narrows to 0.9, since a real skull is wider than the cheekbones.
  - The face below the brow line is lengthened ×1.22, so the thirds stay equal.
  - The mean index is now 0.86.
- Ears: one geometry holds both ears, and they were scaled about x = 0. A big ear (size 1.3) was pushed about 4 cm off the head and floated. Each side now scales about its own centre, which follows the head; the size range is 0.78-1.02, so ears stand 6.8-8.8 cm tall, near real for this head. `node tests/ear-gap.mjs`: 0 of 80 people have a gap.
- Check: `node tests/face-ratios.mjs` prints the index, the thirds and the jaw width for each seed. Sheet: people-faces-ratio-ab.
