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
