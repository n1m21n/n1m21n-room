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
