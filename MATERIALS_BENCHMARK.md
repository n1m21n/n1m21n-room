# MATERIALS BENCHMARK: rich materials and real reflections, in the riso look

Scoreboard for the materials pass. Lane: **surfaces only** (new `site/src/matx.js`, `site/src/reflect.js`, `site/tests/materials.mjs`, narrow hooks in
`look.js` / `post.js` / `city.js` / `room.js`). Not touched: building generation, the sim, animation, the lighting maths in `atmosphere.js`
(one line: three new `?fx=` names).

Branch `claude/materials-riso`, made from `claude/zen-hypatia-mr4exz` (the lighting branch). Never pushed to: that branch, `main`, `world/p23-a`, Infinite.

## What Naman asked for, in his words

> "You have to stick to the artistic style and find a way to do those things."
> "We already built a 3D rendering engine in our Infinite technology... maybe some of the technology can be borrowed from there directly."

Water reflections, wet roads, glass, polished floors; Blender Principled-level detail (IOR, sheen and so on).

## The rule that decides every design choice

The signed-off art direction is the riso room (flat 2-band toon fills, ink hulls, misregistered plates, paper grain; BRIEF D5,
LOOK_BENCHMARK.md). So **the physics drives behaviour and the look stays riso**:

* Infinite's maths decides *how much* and *where* (Fresnel at the IOR, a GGX lobe, a sheen albedo, a thin-film phase);
* the room's shader decides *how it is drawn*: every result is a threshold or a few flat levels, so a highlight is a printed shape,
  a reflection is a posterised plate with ink lines, refraction is a stepped wobble. Nothing is a smooth photographic gradient.

Stylised references for the *behaviour* (not the pixels): Spider-Verse (reflections as flat colour shapes with line), Arcane (wet streets),
Hi-Fi Rush (hard glints, flat glass), Sable (ink-lined water), Ghibli (water as banded shapes and highlights).

## What was read in Infinite (n1m21n/Infinite, read-only, 2026-12-11) and what is ported

Infinite's Render 3D (`src/nodes/Render3D*.h`, `Geometry3DNodes.cpp`) is a Principled-style forward + path-traced renderer in GLSL and Metal.
Everything below is already written there in GLSL, and was measured against Blender/Cycles in its `tools/blender-ab`.

| Infinite source | What it is | Ported? | Where in the room |
|---|---|---|---|
| `Render3DFresnel.h` `fresnelExact` | exact unpolarised dielectric Fresnel at the IOR that gives F0, Schlick for metals | **yes, verbatim** | `matx.js`: sets how much water, road, floor and glass mirror, and how strong a highlight is head-on |
| `Geometry3DNodes.cpp` IOR -> F0 | `((ior-1)/(ior+1))^2` | **yes** | `matx.js` `iorToF0` |
| `Geometry3DNodes.cpp` `distributionAnisotropic` | GGX with separate roughness along tangent and bitangent | **yes** | brushed metal streak |
| `Geometry3DNodes.cpp` clearcoat lobe | second GGX lobe, IOR 1.5 | **yes (stylised)** | lacquered wood, paint, glaze |
| `Render3DSheen.h` | Cycles' sheen, directional albedo table E(cos, roughness) fitted in Blender | **yes, the E table** (the LTC a/b tables are not needed for a banded rim) | fabric rim |
| `Render3DThinFilm.h` | Airy sum of the two film reflections, 3 wavelengths per channel | **yes, verbatim** | record colour wheel |
| `Render3DBsdf.h` `ggxG2`, `ggxMs` | Smith masking, multiple-scattering gain | no: they matter for shaded gradients; a thresholded highlight does not need them | n/a |
| `Render3DPathTrace*`, GI probes, SSS, hair, denoise, tonemap | path tracing, light probes, subsurface | **no, by design**: photoreal; the riso look has its own tone (post.js) and flat light | n/a |
| Metal live engine: RT reflections | ray traced reflections | **no** (no ray tracing on iPad Safari); the same idea is done with one planar mirror pass | `reflect.js` |

Candidates for later (not done): Infinite's subsurface radius for skin/wax/leaf translucency drawn as one lit rim band; its hair/fur lobe for
the snake plant; its light linking for per-lamp reflections.

## What exists on the lighting branch (before)

`look.js`: one `toon()` shader: flat 2-band fill, 13 `MATS` ids drawn as flat marks (wood rings, weave, plaster, brushed streaks, ...), no
specular, no reflection. `post.js`: sky, fog, AO, bloom, grade, rain streaks, a fake wet-ground darkening with a painted sky puddle.
No scene reflections, no IOR, no refraction, no clearcoat, sheen, anisotropy, no glass.

`world/materials.js` (34 materials with roughness, metal, bump, wear) exists on `main` (924e33a), **not on the lighting branch**. This work adds the
equivalent table here (`MAT_LOBES` in `look.js`, keyed by the same `MATS` names) so it can be merged into `main`'s library later; see Limits.

## Switches (every one must be able to turn its own effect off)

* `?fx=off`: everything off, **today's picture** (criterion Z1). The lighting branch's effects are also off, as before.
* `?fx=-refl,-mat,-glass`: the lighting branch's picture exactly (criterion Z2). `refl` = the mirror, `mat` = the lobes (coat, sheen,
  aniso, thin film, specular), `glass` = panes. `?fx=off,+refl` etc. add one back.
* Runtime: `dev.atmo.fx.refl|mat|glass`, `dev.look.refl` (`enabled`, `every`, `scale`, `rt`), `dev.look.gov.level`.

## How it is built (so the criteria make sense)

* **Mirror** (`reflect.js`): one extra render of the *fill plate only* (no ink hulls, no post) from the camera mirrored in y = 0, into a render target
  at 0.5x the screen (0.33x on touch). Every material is already a flat toon fill, so the reflection arrives in the palette. Meshes too far or
  smaller than 0.013 rad are skipped; far plane 38 m outdoors, 14 m indoors; shadow taps 3; every 2nd frame on touch and from governor level 1.
* **Surface shader** (`look.js` `reflectLayer`): Fresnel(IOR) posterised to 3 steps picks how much mirror; the mirror texture is read through a
  ripple-bent uv (rain rings + swell), a 3-tap downward smear for rough surfaces, 3 luma bands, hue kept; edges of the mirrored picture become
  indigo ink lines gated by noise and ripples; the sun's glitter is a thresholded dot product broken by ripples; where nothing was drawn the
  sky shows in 4 bands per channel.
* **Lobes** (`look.js` `lobes`): specular, clear coat, anisotropy, sheen, thin film, each a `band()` (anti-aliased threshold) of the Infinite quantity.
* **Glass** (`look.js` `glass`): pane on its own layer, drawn after the opaque fill and a half-size copy of it, only while a pane is in view.
  Snell's law gives the shift, a 3-level wavy normal makes it step, Fresnel (posterised) mixes in the sky, two glint bars slide with the view.
* **Governor** (`post.js`): level 1 mirror at half rate; 5 mirror at 2/3 size; 6 mirror off. Restores when calm.

## Criteria

Status key: pass = test green · partial · not started. "unit" = pure functions, no GL. "gpu" = the GLSL rendered into a probe and compared with the JS
port. "px" = pixel checks in the booted game (headless Chrome, SwiftShader). "still" = picture saved to `build-cache/review/materials/`.
Run: `cd site && CHROME=<chromium> node tests/materials.mjs --base=<clean lighting-branch checkout>/site` (see Method).

### A. The physics ported from Infinite

| ID | Criterion | Target | Check | Status |
|---|---|---|---|---|
| A1 | IOR and Fresnel | F0 = ((n-1)/(n+1))^2 (1.5 -> 0.04, 1.33 -> 0.02); JS Fresnel equals the textbook s/p average to 1e-4; value at normal incidence = F0; rises monotonically to > 0.9 at 89 degrees (glass); Infinite's exact curve is not brighter than Schlick at grazing (its stated reason) | unit | pending |
| A2 | GLSL equals the JS port | max abs error <= 2e-3 for iorF0, fresnelExact, sheenE, ggxAniso, thinFilmR over 64 inputs each | gpu | pending |
| A3 | Sheen table | E(0, 0.1) = 0.1027, E(1, 1.0) = 0.3441 (Infinite's table corners); E falls with cos(view) for roughness >= 0.25 | unit | pending |
| A4 | Anisotropy | highlight elongation D(h along tangent)/D(h along bitangent) >= 1.5 at aniso 0.6, = 1 at 0 | unit | pending |
| A5 | Thin film | zero thickness gives gain 1; dominant channel changes at least 3 times between 200 and 700 nm | unit | pending |

### M. Materials on screen, still riso

A test stage (spheres, a cylinder, a disc) is lit by the real key light at noon; each lobe is isolated by drawing the same frame with `mat` on and off.

| ID | Criterion | Target | Check | Status |
|---|---|---|---|---|
| M1 | Specular and clear coat land where physics says | centroid of the highlight (frame difference mat on/off) within 4 px of the projection of the half-vector point | px | pending |
| M2 | It is a printed shape, not a gradient | highlight edge (10% to 90%) at most 3 px wide at 800 px; the lit sphere has at most 3 more flat colour clusters (24-level bins) than without | px | pending |
| M3 | Anisotropic streak | highlight extent ratio along vs across the grain >= 1.5 (or <= 1/1.5) | px | pending |
| M4 | Sheen is a rim | mean change at the silhouette ring (cos view < 0.3) >= 4x the change at the centre (> 0.7) | px | pending |
| M5 | Thin film is hue-varying and view-dependent | hue spread of the disc >= 3x the same disc without film; the mean hue differs between two camera angles by >= 10 degrees | px | pending |
| M6 | No shimmer | frame-to-frame change at rest with `mat` on is within 0.3 points of the change with it off | px | pending |
| M7 | Reads as a stylised reference | side-by-side stills: coat on a guitar, sheen on a pouf, brushed metal, record, glaze (close-ups); judged against Spider-Verse / Hi-Fi Rush flat highlights | still | pending |

### R. Reflections (wet road, puddles, drain, polished floor)

| ID | Criterion | Target | Check | Status |
|---|---|---|---|---|
| R1 | Geometry is right | a magenta box standing on the wet lane shows up in the road at the pixel its mirror image projects to (hue test in a 5x5 window; absent with `refl` off) | px | pending |
| R2 | Fresnel decides how much | share of road pixels changed by the mirror rises toward the horizon (Spearman >= 0.7 over 8 row bins) | px | pending |
| R3 | Weather drives it | mirror coverage on the road: clear < 1%, overcast < rain; rain >= 8% of the lower half of the frame | px | pending |
| R4 | Ripples break the picture | rain on: the mirrored region changes >= 2% of its pixels between two moments 0.5 s apart; rain off: < 0.3% | px | pending |
| R5 | Ink and bands, not a photo | rain: at least 0.3% more near-ink (indigo) pixels in the road than with `refl` off; the mirrored people are drawn (change under the man's feet) | px | pending |
| R6 | Puddles and drain are always mirrors | in clear weather, the puddles' pixels change with `refl` on (>= 30% of the puddle disc); road outside puddles < 1% | px | pending |
| R7 | Polished floor | the room floor shows the mirrored magenta box at its projected pixel; the floor is not wet-gated | px | pending |
| R8 | Look | before / after stills in rain, clear, dusk, room; judged against Arcane's wet streets and Sable's water | still | pending |

### G. Glass

| ID | Criterion | Target | Check | Status |
|---|---|---|---|---|
| G1 | Refraction follows Snell | shift = t sin(i-t')/cos t' (unit); pixels behind a pane change more at a grazing view than head-on (ratio >= 1.5) | unit + px | pending |
| G2 | Fresnel mirrors the sky | the pane's sky mix share is larger at grazing than head-on | px | pending |
| G3 | The ink behind shows through | ink pixels behind a pane >= 80% of the same view without the pane | px | pending |
| G4 | Pays only when seen | no pane in view: 0 extra draw calls and no copy pass (draw call count equal with `glass` on and off) | px | pending |
| G5 | Look | stills: shop windows at noon and dusk, the room window | still | pending |

### Z. Safety

| ID | Criterion | Check | Status |
|---|---|---|---|
| Z1 | `?fx=off` reproduces today's picture | `?fx=off` here vs `?fx=off` on the clean lighting branch: <= 1.2% of pixels differ by > 24 levels (paper grain and wall-cutaway timing are the same noise floor as LOOK_BENCHMARK F1; the base's own repeat is reported next to it) | pending |
| Z2 | `?fx=-refl,-mat,-glass` reproduces the lighting branch's picture | same method, default switches on the base | pending |
| Z3 | Each switch changes only its own effect | each alone changes the picture where it applies; with the three off nothing of them remains | pending |
| Z4 | Zero new console or shader errors, desktop and the touch profile | harness error collector | pending |
| Z5 | Existing look suite not worse | `node tests/look.mjs` fails here <= fails on the base | pending |

### P. Performance (budgets)

Real GPU timings are not available in this cloud (no GPU). Two measurements are taken: **software GL** (SwiftShader; relative only) and, from the
GitHub Mac runner (`.github/workflows/materials-bench.yml`, which has a GPU), **real GPU milliseconds** for a desktop and an iPad-like viewport.
Budgets follow LOOK_BENCHMARK E1 (16.6 ms frame, new passes <= 4 ms).

| ID | Criterion | Target | Check | Status |
|---|---|---|---|---|
| P1 | Draw calls | lane and room: <= +15% vs the same view with the three switches off | px (`renderer.info`) | pending |
| P2 | Software-GL frame, desktop 1280x720 | <= 1.35x the same view with the switches off | px | pending |
| P3 | Software-GL frame, iPad-class profile (1024x768, DPR 2, touch: mirror 0.33x, every 2nd frame) | <= 1.35x | px | pending |
| P4 | Real GPU, desktop 1920x1080 DPR 1 | new passes <= 4 ms; whole frame <= 16.6 ms | GitHub Mac runner | pending |
| P5 | Real GPU, iPad-class viewport 1024x768 DPR 2 (renderer DPR cap as shipped) | whole frame <= 33 ms (30 fps floor), new passes <= 6 ms | GitHub Mac runner | pending |
| P6 | Governor | under forced slow frames the levels climb to 6 (mirror off) and return to 0 when calm | px | pending |
| P7 | No per-frame GL resources | `renderer.info.memory` equal over 300 frames, mirror RT size <= 0.5x screen (0.33x touch) | px | pending |

## Results

(filled in as runs finish)

## Limits (honest)

* `world/materials.js` and `main`'s open-world look are not on this branch. The table here uses the same names; merging means mapping
  `rough`, `metal`, `bump`, `wear` onto the new lobe fields and dropping `MAT_LOBES`.
* Batched static props (`batch.js`) keep the flat look (their shader has no lobe uniforms yet).
* One mirror plane (y = 0). Vertical mirrors (the bathroom mirror) and upper-floor glass floors are not real reflections.
* Real iPad Safari was not run; the iPad profile is a viewport + touch emulation in Chrome plus a Mac GPU run.

## Method

```bash
cd site && npm ci && echo '{"halls":[]}' > public/data/art.json
git worktree add ../../base-zen origin/claude/zen-hypatia-mr4exz && ln -s $PWD/node_modules ../../base-zen/site/node_modules
CHROME=/path/to/chromium node tests/materials.mjs --base=$PWD/../../base-zen/site     # all checks
CHROME=... node tests/materials.mjs --shots=lane@17.5@rain,floor                       # stills only -> build-cache/review/materials
GPU=1 node tests/materials.mjs --perf                                                   # GPU timings (a Mac)
```

## Log

* 2026-12-11: scoreboard written after reading Infinite's `Render3D*` sources and the lighting branch's `look.js` / `post.js`.
