# Materials and light: plan (owner ask 2026-12-05)

Owner's ask:
- Every asset gets a real material: base colour, roughness, normals, wear.
- Materials become the basic way the world is expressed.
- Daylight gets real sun and shadows.
- Night gets real lamps, artificial light, moonlight and shadows.

This plan covers master-plan items 18 (look), 33 (light not like sunlight) and Block 1 item 9 (sky and light).

## 1. Goal
- Surfaces read as what they are made of: asphalt, plaster, brick, painted steel, glass, fabric, leaf.
- Light behaves as it does outside:
  - a sun that moves and casts shadows;
  - a sky that fills the shade;
  - at night, lamps that pool light on the ground, under a cool moon.
- All of it stays inside the world's own hand-made look (print or paint), not a photo look.

## 2. Problem (measured 2026-12-05)
| Area | Today |
|---|---|
| Materials | 13 procedural "marks" (wood, fabric, plaster, metal, clay, cork, leaf, vinyl, lino, paint, plastic, blade, glaze). About 350 parts are tagged and many are not. No concrete, asphalt, brick, tile, stone, glass or bark. |
| Roughness | None. Every surface reflects the same way. No highlight on metal, glass or wet ground. |
| Normals | Face normals only. Brick, paving, plaster and bark are flat colour patterns with no relief catching light. |
| Sun | One direction, one hard terminator. Colour changes with the hour, but the sun's path is not real. |
| Shadows | None cast. Buildings, trees, people and cars throw no shadow; nothing sits on the ground. |
| Night | The whole frame is multiplied toward indigo. Lamps and shop fronts glow but light nothing around them (stills: oldgali-21-*). There is one lamp uniform, made for the room. |
| Moon | None. |

## 3. Scope
- **In:**
  - a material library and a tag on every part of every kit (buildings, shops, street, trees, cars, bikes, furniture, people's clothes);
  - procedural normals and roughness;
  - wear;
  - sun path and colour;
  - sky fill;
  - cast sun and moon shadows near the camera;
  - lamp, window, shop and bulb light at night;
  - the moon;
  - exposure from day to night.
- **Out (for now):**
  - downloaded photo texture sets;
  - real-time reflections or global illumination;
  - lamp shadows beyond the nearest few;
  - weather (rain or wet ground comes with the weather block).

## 4. Existing constraints
- Runs in a browser on an M2 with 8 GB, already about 15 chunks streamed. Every gain must hold the frame budget.
- The look is a custom toon shader (look.js: toonFrag, batch.js batching, ink hulls). It uses no three.js lights at all, so PBR has to come into this shader, or the shader has to be replaced.
- Kit + seed only. Materials must come from the kit (seeded tints and wear), never painted per asset.
- The print vs paint pick (item 18) is still open. Materials and light must work under both.
- No downloads without a yes.

## 5. Hypothesis
- Stylised PBR inside the current shader gives the "real world" read at about the cost of today's frame:
  - real inputs: albedo, roughness, metal, normal and wear per material;
  - drawn output: banded light, a coloured (not black) shadow, a soft highlight sized by roughness.
- Of all the changes, cast shadows and night lamp pools do the most for realism.

## 6. Baseline (record once, before any change)
- Sheets:
  - streets main, market and gali at eye level, seeds 1-8;
  - the open world at 10:00, 17:30 and 21:00 from fixed spots (spawn, market, the old gali).
- Numbers from `world.stats()`: frame ms, draw calls, meshes at spawn and at the old gali.
- Count of untagged parts per kit, from a scanner that lists every part.

## 7. Success metric
| Gate | Bar |
|---|---|
| Owner pick | You pick the new sheets over the baseline, side by side, for day, golden hour and night |
| Coverage | 0 untagged parts (allowlist scanner; fails on any part without a material) |
| Frame | Frame ms ≤ baseline × 1.25 at spawn and in the old gali; draw calls ≤ baseline × 1.3 |
| Correctness | 0 page errors. Shadows never detach from their caster (the glitch tester checks). No shadow acne or swimming in a 10 s walk |
| Real-world values | Albedo, roughness and light levels inside the reference ranges in the table below |

## 8. Method

**A. Material library** (`world/materials.js`, one registry):
- About 22 materials:
  - asphalt fresh and worn;
  - concrete, plaster, brick, paving tile, stone;
  - wood raw and painted;
  - painted steel, bare steel, galvanised;
  - glass, plastic, rubber, fabric, ceramic;
  - leaf, bark, soil, water.
- Each material holds:
  - an albedo range (Epic and Filament measured values);
  - roughness and metal;
  - a normal pattern (procedural, triplanar in object space, so no UVs and no downloads);
  - wear rules: dirt rising from the ground, chipped edges, rain streaks under sills, sun fade.
- Seeded tint and wear come from the asset's seed.
- Existing marks map onto the new materials.

**B. Shader** (toonFrag and the batched copy):
- the perturbed normal drives the light band;
- roughness sets the highlight's size and strength (a soft painted band, not a mirror);
- metal tints the highlight and takes sky colour;
- cheap contact darkening at the base of objects.

**C. Sun and sky:**
- Real sun path for a set latitude (about 19° N) and day of year.
- Colour from elevation: warm and low at golden hour, white at noon.
- Sky fill from above, ground bounce from below.
- Cascaded shadow map on the near ring only. Shadow colour is the hue-shifted shade, never black. Shadows soften with distance.

**D. Night:**
- Moon: phase and position, a cool blue-white light (about 4700 K), its own soft shadow.
- Lamps: the nearest about 16 light sources sent to the shader as an array. Kinds:
  - sodium (about 2000 K, orange);
  - LED (about 4000 K);
  - tube light;
  - shop spill;
  - bulb strings;
  - lit windows.
- Inverse-square fall-off with a cone, giving pools on the ground and lit faces near the lamp.
- Far lamps are glow only.

**E. Exposure:** a gentle filmic tone curve with eye adaptation, so night stays readable and lamps can be bright.

**Real-world values used:**
| Thing | Reference |
|---|---|
| Asphalt albedo | 0.02 fresh, 0.08 worn (Epic); aged 0.10–0.18 |
| Concrete albedo | 0.51 fresh (Epic); aged 0.20–0.30 |
| Brick albedo | 0.20–0.40 |
| Non-metals | metal 0 |
| Sunlight | about 110 klx, brightest about 120 klx |
| Overcast | down to about 40 lx (dark storm) |
| Road lighting | about 0.1–21.5 lx at a test point; freeways 5.4 lx |
| Sodium | about 1700–2000 K, poor colour rendering |
| LED street | 2700–6500 K |
| Moonlight | about 4700 K |

## 9. Trajectories
| Route | Pros | Cons | What if |
|---|---|---|---|
| **1. Stylised PBR in our shader (recommended)** | Keeps the world's identity and both looks; we control the cost; one shader for everything | We write the light maths ourselves (shadows, lamp array) | If the frame budget breaks, lamps drop to 8 and shadows to one cascade |
| 2. Swap to three.js standard PBR (MeshStandardMaterial plus real lights) | Fully physical; three.js handles shadows and lights | Loses the print/paint identity and the ink look; many lights in forward rendering are slow on 8 GB; batching rewrite | If it looks "realistic" but generic, we have thrown away the room's look |
| 3. Downloaded CC0 photo texture sets (Poly Haven, ambientCG) | Real detail at once | Download size; repeats and looks photographic against drawn people; needs UVs on every part | Can be added later for a few hero surfaces only |

## 10. Benchmarking
### Block M (2026-12-05, commit 8a4cf79)
Tests now render on the Mac GPU (ANGLE Metal, headless). Before/after both on GPU: the baseline is served from the previous commit by `tests/ab-base.sh`.

| Gate | Result |
|---|---|
| Coverage | catalog 4365/4365, live world 6806/6806 (people, nature, sea, lanes). Allowlist scanner `tests/mat-scan.mjs` (`--live`) ✅ |
| Frame | per view, before → after ms: street 18.5 → 14.4, close 12.0 → 11.9, golden 14.1 → 10.1, gali 15.4 → 17.3, market 17.5 → 17.8, night 12.9 → 15.1, galiNight 22.1 → 20.0. Within noise, under the 1.25× bar ✅ |
| Draw calls | not measured then: `world.stats().calls` read 1 (the compositor's last pass reset the counter). Fixed in Block D |
| Correctness | 0 page errors in scans, swatches, A/B and `world.mjs --only=city,moves` (8 checks, 0 fail) ✅ |
| Owner pick | pending: sheets `build-cache/review/sheets/mat-ab.png` and `mat-swatch.png` |

Notes: 30 materials (fruit, food, skin, hair added). The change reads subtly at street distance, because light is still the old one; Blocks D and N carry the rest. Hair sheen shows as a grey patch: look at it in D.

### Block D (2026-12-05)
Real sun (latitude 19°N, day of year, hour angle) drives a sun shadow map (2048², ±40 m around the hero, texel-snapped, PCF that softens with distance, normal offset), sky fill and warm ground bounce in shade, contact darkening from a top-down height map (±24 m), and a highlight shoulder plus eye adaptation in the open world only (the room is unchanged).

| Gate | Result |
|---|---|
| Frame | same views, Block M → Block D ms: close 19.4 → 20.8, golden 20.4 → 21.5, 08:00 22.1 → 22.3, 12:00 23.6 → 22.8, 17:30 23.1 → 21.6, lane 29.0 → 29.5. Within ×1.08 ✅ |
| Draw calls | now counted per frame (`renderer.info.autoReset` off). Same page, passes on vs off (`mat-ab.mjs --price`): mean ×1.17 to ×1.30, peak ×1.27 to ×1.49 (the frame that redraws the sun map). Mean meets ×1.3 ✅, peak does not. Kept down by drawing the sun map every 2nd frame and the contact map every 6th frame, never on the same frame, and by skipping casters too small for their distance |
| Pass cost | same page, passes on vs off: +4 to 5 ms at spawn (×1.26 to ×1.29), +2.4 ms in the lane, 0 close up. The GPU's real price of shadows on this M2 |
| Shadows stay put | glitch `shadow-swim` (sub-texel drift as he walks) and `shadow-detach` (map off the lit sun, map off centre): clean on the real build, each catches its planted bug (mutation 2 / 2) ✅ |
| Correctness | 0 page errors in the A/B renders. `world.mjs` 2 fails and glitch `[flicker]` 0.89 % fail the same way on the Block M build (0.96 %), so not from D |
| Owner pick | pending: sheet `build-cache/review/sheets/mat-ab-blockD.png` |

Notes: with the real July sun low in the WNW, golden hour and 17:30 put this street in building shade. The old warm glow on the paving is gone, which is real but changes the mood. The hair sheen band is fixed (hair roughness 0.8). Contact darkening is subtle.

### Block N (2026-12-05)
Night light. The 16 nearest lights reach the toon shader each frame (`open/lights.js`, look.js `uLP / uLC / uNL`): inverse-square from a 2 m core, windowed to zero at the reach, wrapped N·L. Street heads light only a cone below them, so each makes a pool. Lamp light is added after the night tint, so a sodium pool stays orange. Lights fade out near the 17th light's distance, so none pop. Kinds by colour temperature: sodium (~2000 K, low heads), LED (~4000 K, tall heads), tube (~6500 K) and warm shop spill, bulb strings (one light per span), lit windows on floors 0 to 2 (one light per facade, strength √n). The moon has a phase from the day of year (29.53 days), a position from the hour, a sky disc lit by phase with earthshine, and it keys the night light and casts soft shadows through the sun map when it is up and bright. No lamp shadows.

| Gate | Result |
|---|---|
| Frame | Block D → Block N ms: night 22.0 → 21.3, galiNight 29.8 → 29.0, n21main 24.2 → 22.3, n21full 25.0 → 23.8, n02main 23.8 → 26.8, n21market 34.3 → 34.6, n02lane 37.4 → 31.2. Within ×1.13 ✅ |
| Pass cost | same page, lamps + moon shadows on vs off (`--price`): ms ×1.02 to ×1.04, mean calls ×1.03 to ×1.17 ✅ |
| Lamps picked | day 180: 0 at 12:00; 16 from 18:30 to 05:00. Moon k 0 → 0.46 (19:30, rising) → 0.99 (21:00 to 05:00, full moon) ✅ |
| Shadows stay put | glitch `shadow-swim` and `shadow-detach` each still catch their planted bug ✅. Clean run: only the old `[flicker]` 0.89 % |
| Correctness | 0 page errors, `vite build` clean |
| Owner pick | pending: sheet `build-cache/review/sheets/mat-ab-blockN.png` |

Tuned from the sheet: tube light 1.5 → 1.0 (it whitened a white box), full moon colour ×1.15 → ×0.92 (it washed lane paving lavender).

## 11. Critique
- Real values pull toward photo realism. The bar is "reads as real", judged on sheets, not "measures as real".
- 16 lamps may still be too few in a dense gali at night. Fallback: bake lamp pools into the ground tint per chunk.
- The shadow map costs a second render of the near ring, the biggest frame risk. Measure first.

## 12. Next steps (three blocks, one branch each)
| Block | Work | Proof |
|---|---|---|
| M: materials | Registry, the 22 materials, a tag on every kit part, coverage scanner, normals, roughness, wear | Material swatch sheet plus street and building sheets, before vs after |
| D: day | Sun path, sky fill, cascaded shadows, contact darkening, exposure | World stills at 08:00, 12:00, 17:30, before vs after, and frame ms |
| N: night | Moon, lamp array and kinds, pools, lit windows, shop spill | World stills at 21:00 and 02:00 in a gali, a market and a main street, and frame ms |

Sources:
- [Epic: physically based materials](https://dev.epicgames.com/documentation/en-us/unreal-engine/physically-based-materials-in-unreal-engine)
- [Filament: material properties](https://google.github.io/filament/notes/material_properties.html)
- [Albedo chart](https://blog.csdn.net/cubesky/article/details/106095521)
- [Illuminance orders of magnitude](https://Www.wikipedia.org/wiki/Orders_of_magnitude_(luminance))
- [DOE: blue light of outdoor sources (colour temperatures)](https://www.energy.gov/eere/ssl/articles/selected-blue-light-characteristics-various-outdoor-lighting-sources-equivalent)
- [Fotios and Gibbons road lighting review](https://eprints.whiterose.ac.uk/id/eprint/125188/8/1477153517739055.pdf)
- [FHWA lighting handbook](https://highways.dot.gov/sites/fhwa.dot.gov/files/2023-05/FHWA-Lighting-Handbook_0.pdf)
- [Game Developer: PBR and stylisation](https://gamedeveloper.com/art/physically-based-rendering-and-stylization)
- [Principled toon (roughness as highlight size)](https://sharktacos.github.io/BrushedShading/docs/PrincipledToon.html)
