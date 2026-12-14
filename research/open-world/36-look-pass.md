# 36 · Look pass: what First Song has that we don't

Status: written 2026-12-14. Waiting on the owner's yes (section 6). Nothing built yet.
Reference: [gokayfem/first-song](https://github.com/gokayfem/first-song), a 30-second underwater film drawn in WebGL 2 and GLSL. About 2,000 lines, two whales, seven shots.

## 0 · A correction first

In chat I said the room has no post-processing chain and almost no lit materials. That was wrong: I searched the old `n1m21n-room` checkout's build output, not `site/src` here. The live code already has most of First Song's render chain:

| First Song | Ours | Where |
|---|---|---|
| RGBA16F HDR targets | Half-float targets, MSAA | `look.js` makeCompositor (778) |
| Bloom | Bloom with halation (mip chain, lamps and signs only) | `look.js` 640, 725 |
| Tone curve, exposure | Filmic shoulder, exposure, eye adaptation | `look.js` 642 |
| Grade | Lift / gamma / gain plus split tone, one per hour | `open/main.js` GRADE (243), `look.js` grade() |
| Volumetric light | Sun shafts, a half-res march against depth | `look.js` shaftFrag (702) |
| Fog | Aerial haze plus height fog along the ray | `look.js` 323 |
| Particles | Motes | `look.js` makeMotes |
| Shadow pass | 2048 sun map (texel-snapped) plus contact map | `look.js` 898, 928 |
| Skin and material shading | 30 procedural materials (wood, stone, paint...), ink hulls, riso plates | `look.js` toonFrag, `world/materials.js` |
| — | Light probes for bounce (rooms) | `open/probes.js` |
| — | Wind field | `look.js` WIND |

So the gap is **not the pipeline**. It is five things First Song does and we don't. Section 1 lists them.

## 1 · The real gaps

| # | First Song does | We do | Why it shows |
|---|---|---|---|
| G1 | **Lights every shot by hand.** `camera.js` sets light direction, fog distance, exposure and focus per shot | Change look only by hour (SKY, GRADE). A canal at dusk, a market lane and a hospital ward share one grade | Every place reads the same, so nothing feels like a chosen moment |
| G2 | **A lens.** Lens blur, with focus pulled onto the eye | No depth of field, no focus | Everything is equally sharp, the "game render" look |
| G3 | **A camera that breathes.** Slow drift, roll, a lens change per shot | Rigid orbit while playing. `camera-director.js` drifts only on the website and stream camera | Play feels mechanical next to the site camera |
| G4 | **Bodies with rhythm.** The spine and fins run as a travelling wave; the calf has its own stroke tempo | Two spring chains (hair, hem) in `secondary.js`. Idle bodies are still apart from those | People read as mannequins between actions |
| G5 | **Light in water.** Moving caustics, light scattered through the water | Canals and the river are flat shaded | Water is the dead spot of every waterside view |
| (G0) | **Holds 24 fps** with adaptive resolution | Fixed DPR per quality. Phone door/room 35–39 ms and phone drive 49 ms are over budget (D0) | Every new pass costs frames; this has to come first |

What we leave out: First Song's whole-frame volumetric march and its single hand-tuned path. We can't afford either in a free-roaming city on an iPad.

## 2 · The rule: direction comes from systems, not hand-placement

First Song hand-tunes seven shots. We have a whole town, and the agents rule (plan 28) forbids per-case code. So every look value comes from data the town already holds:

- **Place**: ward kind, street width, canopy, density, water nearby, indoor or outdoor (`townplan.js`, `citygen.js`)
- **Time and weather**: hour, cloud, rain, wetness (D2, D5)
- **Mood**: the shared mind's mood in the ward (sim). A festival night is warmer and brighter; a curfew is colder
- **Body**: each agent's energy and stress set their idle tempo (sim motives)

That gives new channels in the systems map (34-direction.md): town form → look, weather → look, shared mind → look, biology → body motion. `net.mjs` counts them after the blocks land.

## 3 · Blocks (in order)

Each block follows the house rules: code first, node-only checks (`node --check` and one gate). **No browser run without asking the owner first.** Build big chunks; rebuild the map, commit and capture stills once per batch, not every step.

### L0 · Adaptive resolution (pays for the rest)
- A frame-time governor in `open/main.js`: keep a rolling p90 of update+render. When it's over budget, step the render scale down in 0.1 steps (floor 0.6 × DPR); when it's well under for 2 s, step it back up. The compositor's targets resize lazily (one resize per step at most, never twice in one second).
- The ink pass stays at full scale, so lines stay crisp while the fill plate drops. That's the riso look working in our favour.
- Settings: `look.quality` gains `auto` (new default); `sharp` turns the governor off.
- **Gate:** `play/frames.mjs` grows a governor case. Phone door/room and phone drive have to pass the budget with the scale ≥ 0.7.
- Cost: none; it saves frames.

### L1 · A look for each place (G1)
- `world/looks.js`: a place-look record `{ exposure, haze, heightFog, shaftK, bloomK, warm, tintShadow, tintHigh, fogCol }` that layers on top of the hour grade as an offset, never a replacement.
- It's derived from place data by rules, not a hand table per street. Examples: narrow lane with heavy canopy → lower exposure, more height fog, stronger shafts. Open maidan → no fog, wide air. Waterside → cooler shadows, more haze. Interior by building kind (hospital: cool and flat; cafe: warm, low key; temple: shafts and incense motes).
- Blending: crossfade over 4–6 s, weighted by the player's distance to each place's edge, so you never see a pop at a ward line.
- Shared-mind mood nudges warmth and exposure (small, ±5%).
- **Gate:** `play/look-spots.mjs` gains a place axis: 10 spots × 5 hours × place look on and off. Histograms stay in range (no crushed blacks, no clipped skies), and stills go to the owner for the Look score.
- Cost: uniforms only, about 0 ms.

### L2 · Lens: focus and depth of field (G2)
- A half-res circle-of-confusion pass in `look.js` from the depth the shafts already read, then a 2-ring gather blur, then a composite. Focus distance comes from a ray at screen centre, or from the hero when the camera is close, eased at about 0.3 s, like a focus puller.
- It stays subtle in play: background blur only past about 25 m, and none on the near ground. The stronger setting is for the camera director, photo mode and stream shots (the "detail" and "face" shots).
- Settings: `look.focus` on/off; off by default on the LOW tier unless L0 shows headroom.
- **Gate:** a node check of the CoC maths (focus band, no blur at the focus plane). Frame cost under 1.2 ms on the laptop, measured in the batch's browser run.

### L3 · A camera that breathes (G3)
- Move `camera-director.js`'s drift into the play camera as a gentle "operator": slow drift (a few cm), roll into turns (≤ 1.5°), FOV opening 2–6° with speed (walk, run, ride), a small settle after a stop.
- It shares `look.shake`: off turns all of it off (the same setting as plan 26 D1). No drift while aiming or in menus.
- **Gate:** `play/settings.mjs` checks that with the setting off, every offset is exactly 0; with it on, the offsets stay inside bounds over a 60 s replay.
- Cost: about 0 ms.

### L4 · Bodies with rhythm (G4)
- `secondary.js` grows from 2 chains to a body layer, all phase-offset per agent from its seed:
  - **Breath**: chest and shoulders, with rate from energy and stress (calm 12/min, after a run 30/min, easing back)
  - **Idle sway**: weight shift foot to foot every 4–9 s; head turns that follow what the agent attends to (sim attention)
  - **Spine wave on walk**: a small travelling wave hips → shoulders → head, with amplitude from mood (slumped when sad, loose when happy)
  - **Blinks**: 2–10 s apart, more often when tired
- Tempo and size come from sim motives only (agents rule). No per-character constants.
- Crowd LOD: full layer within 15 m, breath and sway to 40 m, nothing past that.
- **Gate:** `tests/body-basis.mjs` and `tests/parity/poses.mjs` still pass. A new node test runs 100 agents for 60 s and checks that no two agents are in phase, and that feet stay planted during sway (foot slip < 1 cm).
- Cost: under 0.4 ms for 100 agents at full LOD (CPU), measured in the batch.

### L5 · Light in water (G5)
- The water shader gets: animated normals from two scrolling wave sets (First Song's sine-stack idea, borrowed as a technique, not copied code), sky reflection by Fresnel, and the depth tint the canal bed already allows.
- **Caustics on what's near the water**: canal walls, bridge undersides and ghat steps get a projected caustic term in toonFrag. It's cheap: a few sines, with strength by distance to the water and by sun. Underwater stays out of scope.
- Rain (D5) breaks up the normals; night shows lamp streaks (plan 13 already has streaks).
- **Gate:** a node check that the caustic term is 0 away from water and 0 at night without lamps. Stills at 3 waterside spots go to the owner.
- Cost: under 0.5 ms on the laptop.

### Batch wrap-up (after L0–L5)
One browser run, with the owner's OK first: frames.mjs on laptop and phone, look-spots stills, net.mjs, the map rebuild, one commit per block, and the tracker sweep. Deploy only on the owner's own OK.

## 4 · Pillar card (strict 0–3, 17-quality-pillars.md)

Scope: the look and motion of the whole open world. Before = today, from code read and the last sheets; After = the target once the batch gate passes. N/A pillars are scored by whether this plan touches them correctly.

| # | Pillar | Before | After | Basis |
|---|---|---|---|---|
| 1 | Dimensions | 2 | 2 | Unchanged; DOF and FOV use real lens maths (metres) |
| 2 | Location | 1 | 3 | L1 ties the look to place data |
| 3 | Look | 1.5 | 2.5 | The owner scores Look; L1, L2 and L5 aim at the flatness. 3 needs D3 surfaces too |
| 4 | Interaction | 2 | 2 | Unchanged |
| 5 | Sound | 2 | 2 | Unchanged (breath stays silent on purpose) |
| 6 | Society | 1 | 2 | Shared mood → look |
| 7 | Seedability | 2 | 3 | Body phase and looks come from seeds and rules |
| 8 | Time and state | 2 | 3 | Hour × place × weather × mood |
| 9 | Life | 1 | 3 | L4 breath, sway, blink from motives |
| 10 | Systems | 1 | 2 | 4 new channels (section 2) |
| 11 | Collision and physics | 2 | 2 | Foot-plant check in L4 |
| 12 | Performance | 1 | 3 | L0 brings the phone into budget, and every block has a ms cap |
| 13 | Readability | 2 | 3 | Focus and place light steer the eye |
| 14 | Meaning | 2 | 2 | Places look like what they are |
| 15 | Edge cases | 1 | 2 | Shake off, LOW tier, ward edges, menus, night |
| 16 | References | 1 | 2 | First Song plus GTA V side by side per spot |
| 17 | UI/UX every platform | 2 | 2 | New settings in the gear panel; the iPad holds frame rate |
| | **Average** | **1.56** | **2.44** | Target pass: all ≥ 2, average ≥ 2.5 |

At 2.44 the plan doesn't reach the gate's 2.5 on its own. The gap is Look (3) and References (3), which need D3 surfaces and a reference sheet per spot. Either add D3 to this batch or accept 2.44 and close it with D3 next.

## 5 · What I'd skip

- Ray-marched volumetrics across the whole frame (iPad can't afford it; our shafts already cover it)
- A cinematic 24 fps lock (it's a game: 60 on laptop, 30 on iPad)
- Per-shot hand lighting (against the agents rule; L1 derives it instead)

## 5b · WebGL, three.js and WebGPU (owner question, 2026-12-14)

The game already runs on **three.js (0.170) with WebGL 2**, and always has: `WebGLRenderer` in `src/main.js`, 24 custom GLSL ShaderMaterials, half-float targets. What it has never used is **WebGPU**.

What WebGPU would give us:
- **Compute shaders**: crowds, particles, wind, water and cloth simulated on the GPU instead of the CPU
- **GPU culling and indirect draws**: the phone's real limit is about 450–500 draw calls in rooms and at doors (D0). WebGPU's render bundles and indirect drawing cut that cost hard
- **Storage buffers**: thousands of instanced agents with per-agent state on the GPU (L4's body layer at crowd scale)

What it costs:
- three's `WebGPURenderer` doesn't take our GLSL. toonFrag, ink hulls, the compositor, shafts and bloom would all have to be rewritten in **TSL** (three's node shading language). That's about 950 lines of `look.js` plus the materials
- iPad: WebGPU arrived in Safari 26 (2025). Older iPads and iPadOS versions need the WebGL 2 fallback, so both paths have to keep working
- three's WebGPU path is newer and less settled than its WebGL path

**Recommendation:** no rewrite now. Do a **spike (W0)** after L0: port toonFrag and the compositor to TSL in a branch, run the same 10 look-spots and frames.mjs, and compare draw-call cost on iPad. Move over only if the spike shows a clear frame-time win on the iPad. In the meantime, three 0.170 → current (0.18x) is a small step that gets the newer WebGPU and TSL code, and is worth doing first.

## 6 · Decisions for the owner

1. **Order**: L0 first (performance), then L1 → L5. Or start with L1 + L2 to see the look change sooner?
2. **Pillar gap**: add D3 (surfaces) to this batch to reach 2.5, or close with D3 next?
3. **Focus in play**: subtle (far background only), or stronger, like First Song?
