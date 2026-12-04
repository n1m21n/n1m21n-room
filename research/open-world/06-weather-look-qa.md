# Open-world research: weather from real data, painterly look, automated QA

Date: 2026-12-04. Method: web search results only (no page downloads). Items marked **[unverified]** come from background knowledge or a single thin search result and need a primary-source check before use. Cost figures in Part B are engineering estimates, not measurements.

---

## Part A: Weather from real data

### A1. Stochastic weather generators

| Model | Core idea | Wet/dry logic | Variables | Use for us |
|---|---|---|---|---|
| Richardson WGEN (1981/84, USDA) | Two-state first-order Markov chain for occurrence; gamma for amounts | p01 = P(wet | dry yesterday), p11 = P(wet | wet yesterday), per month, interpolated daily; wet day = 0.01 in or more | Tmax, Tmin, solar radiation conditioned on wet/dry | Simple, cheap, good baseline. Weak on long wet spells (first order). |
| Markov higher-order (e.g. WeaGETS) | Higher-order Markov chain | Reproduces long wet/dry runs better than WGEN | Same family | Use if monsoon runs look too short |
| LARS-WG | Semi-empirical: fits distributions of wet and dry spell lengths per month | Spell-length distributions, not a single transition matrix | Precip, Tmax, Tmin, radiation; more flexible distributions | Better match to observed spells; heavier to fit |
| Simple per-hour driver (proposed) | Daily Markov state + hourly diurnal curve + noise | Daily wet/dry from monthly p01/p11; hourly rain intensity from gamma | Rain, cloud, wind, T, RH | What we would ship (see A1b) |

**A1b. Proposed hourly driver (for the game)**

| Layer | Method | Notes |
|---|---|---|
| Season/day state | Monthly p01/p11 from build-time climatology; interpolate by day of year | Monsoon: high p11 June to September; dry season: low p01 |
| Wet/dry day | Markov draw per game day, seeded by world seed + day index | Deterministic: same seed gives same weather |
| Rain intensity | Gamma per wet day; hourly split with a Beta or random-cascade profile | Monsoon bursts: short high-intensity hours |
| Temperature | Sinusoid for diurnal cycle (min near dawn, max mid-afternoon) plus AR(1) noise | Seasonal mean added by month |
| Humidity | Anti-correlated with diurnal temperature range; higher on wet days | Drives fog and mist probability |
| Cloud cover | Markov state (clear, partly, overcast) tied to wet/dry day | Clouds lead rain by 1 to 3 hours in the morning |
| Wind | Weibull per month; direction from monthly prevailing (SW monsoon in summer) | Drives tree sway and rain angle |
| Lightning | Only on convective hours in wet season with high CAPE-like proxy | Gate with a random draw per storm cell |

Gameplay rules: day/season cycles from the hourly driver; no per-frame random weather changes (players see whiplash).

### A2. Real data sources at build time

| Source | What it is | Resolution and span | Fields (relevant) | Terms of use | Notes for us |
|---|---|---|---|---|---|
| Open-Meteo Historical Weather API | Free API over ERA5, ERA5-Land, and IFS analysis | ERA5 0.25 deg (about 25 km) from 1940; ERA5-Land 0.1 deg (about 9 km) from 1950; IFS 9 km from 2017 | Hourly temp, RH, precip, rain, cloud cover, wind speed and gusts, radiation, pressure | Free tier: non-commercial only; fewer than 10,000 calls/day, 5,000/hour, 600/minute. Commercial use needs a paid plan. Attribution link required. | The homepage says CC BY 4.0, which conflicts with the terms page. Treat the terms page as controlling. For a commercial release, buy a plan or use raw ERA5. |
| ERA5 (Copernicus Climate Data Store) | ECMWF reanalysis | 0.25 deg hourly, 1940 to near present | Full hourly set: T2m, dew point, precip, cloud, wind components, radiation, etc. | CC BY 4.0 for ERA5 products. Attribution to Copernicus C3S with CC BY link; a "contains modified data" notice if you transform it; disclaimer that EC and ECMWF are not responsible for use. Licence accepted at download. | Safest commercial route. Build-time only: download, reduce to a small table, ship the table, not the raw data. Check the live licence page; one result showed older "C3S Test Information" text. |
| NOAA ISD (Integrated Surface Database, a.k.a. Global Hourly) | Station observations, hourly | Station-level, global, decades | Hourly T, dew point, wind, precip (some stations), sky cover, present weather codes | Open use, attribution requested for unaltered data (NOAA/NODD) | **Changing:** an NCEI notice dated 2026-06-23 says the online FTP/HTTPS service for ISD ends, and NCEI recommends GHCNh (Global Historical Climatology Network hourly). ISD is being deprecated. Use GHCNh or the AWS copy if you need station data. |
| GHCNh (NOAA) | Successor to ISD for hourly station data | Station-level | Hourly observations | Open (NOAA) [unverified: check current terms] | Recommended by NCEI in place of ISD |

**Recommendation:** Build the climatology table from ERA5 (or ERA5-Land for city-scale), using Open-Meteo only for development and checks if the game stays non-commercial. Ship a monthly table (A3), not raw data.

### A3. Example climatology

#### Mumbai (South-Asian coastal city, monsoon climate)

| Month | Rain days (approx.) | Mean temp (approx.) | Relative humidity (approx.) | Regime |
|---|---|---|---|---|
| Jan | 0 to 1 | about 24 C mean; lows near 17 C | about 67 to 70% | Dry, cool |
| Feb | 0 to 1 | about 25 C | about 67% (lowest) | Dry |
| Mar | 0 to 1 | about 27 C | about 65 to 70% | Dry, warming |
| Apr | 0 to 1 | about 29 C | about 68 to 72% | Hot, dry |
| May | 1 to 2 | about 30 C (highs near 33 C) | about 70 to 75% | Pre-monsoon |
| Jun | 12 to 18 | about 28 C | about 80 to 85% | Monsoon onset |
| Jul | 20 to 23 (sources range 22 to 29) | about 27 C | about 85 to 89% (wettest) | Peak monsoon |
| Aug | 20 to 21 | about 27 C | about 81 to 86% | Peak monsoon |
| Sep | 12 to 15 | about 27 C | about 80 to 84% | Monsoon retreat |
| Oct | 3 to 5 | about 28 C | about 75 to 78% | Post-monsoon |
| Nov | 0 to 1 | about 29 C (highs near 33.5 C) | about 65 to 70% | Dry, warm |
| Dec | 0 to 1 | about 26 C | about 65 to 70% | Dry, cool |

Annual mean about 27.7 C. Monsoon June to September carries most rain. Sources disagree on exact rain-day counts by 5 to 8 days, so use these as ranges. Check against a full ERA5 extract before shipping.

#### Temperate city: London (Heathrow-area data, approximate)

| Month | Rain days (approx.) | Mean temp (approx.) | Humidity (approx.) | Notes |
|---|---|---|---|---|
| Jan | 10 to 11 | about 5.5 C mean | about 80 to 83% | Coldest |
| Feb | 8 to 9 | about 6 C | about 78 to 80% | |
| Mar | 8 to 9 | about 8 C | about 75 to 77% | Driest total rain (about 1.2 in) |
| Apr | 6 to 7 | about 10 C | about 72 to 74% | Fewest rain days (about 6.5) |
| May | 7 to 8 | about 13 C | about 70 to 72% | |
| Jun | 8 to 9 | about 16 C | about 72 to 75% | |
| Jul | 8 to 9 | about 18 C | about 74 to 77% | Warmest |
| Aug | 8 to 9 | about 18 C | about 75 to 78% | |
| Sep | 8 to 9 | about 15 C | about 77 to 80% | |
| Oct | 9 to 10 | about 12 C | about 79 to 82% | Wettest total (about 2.2 in) |
| Nov | 9 to 10 | about 8 C | about 81 to 84% | Most rain days (about 9.2) |
| Dec | 10 to 11 | about 6 C | about 82 to 84% | |

Annual mean about 11 C; about 112 rain days and about 615 mm per year (Heathrow-area). Sources mix stations and periods. The Met Office Heathrow long-term averages page is the primary reference for exact values.

### A4. How games render and simulate weather cheaply

| Effect | Cheap method | Cost class | Gameplay hook |
|---|---|---|---|
| Rain particles | Camera-attached quad sheets or instanced streaks; alpha-tested; LOD by intensity | Low | Wind tilts rain angle (Remember Me work notes rain is not vertical in wind) |
| Splashes and drops on ground | Screen-space or decal splash flipbook; a few hundred per frame | Low | Visual only |
| Puddles | Mask texture from a slow wetness map (world-space, blurred); puddle normal ripples driven by rain intensity | Low to medium | Puddles deepen with time; ripples scale with rain |
| Wet roads | Darken diffuse, boost specular, lower roughness (fxguide approach) | Low | Wet roads slow braking in vehicle sim |
| Fog | Exponential height fog; fog colour from sky/time | Very low | Reduces visibility: NPC awareness range, distant LOD |
| Clouds | Billboard or 2D noise layers; volumetric only near camera | Low (2D) to high (volumetric) | Cloud cover affects light and rain odds |
| Wind on trees | Vertex shader sway with noise field from wind vector; gusts | Low | Wind speed read by gameplay for umbrellas |
| Lightning | Screen flash plus sky-dome brightness spike; occasional bolt mesh | Very low | Plays on storm cells only |
| Storm cell lighting | Dynamic sun intensity and sky tint lerp | Low | Shades mood |

Ubisoft's Far Cry 6 GDC talk covers volumetric clouds, fog and scattering, interactive rain/lightning particles, and wind effects on vegetation (full recording members-only).

**Gameplay effects (designer rules, not measured in literature):**

| Weather state | Pedestrians | Vehicles | Other |
|---|---|---|---|
| Light rain | 30 to 50% fewer outside; some open umbrellas | Speed cap about 85% of limit | Puddle splashes |
| Heavy rain | 60 to 80% fewer outside; run to cover (nearest shelter node) | Speed cap about 60%; longer braking | Visibility range down |
| Monsoon storm | Most shelter; flooding on low roads (blocked nodes) | Road closures on flood nodes | Lightning on random cells |
| Fog | Walk slower, keep to paths | Speed cap about 70% | Long-range LOD hidden |

Driven by a single `weather.intensity` (0 to 1) and `weather.wetness` (0 to 1, slow decay) so all systems read one source.

---

## Part B: Painterly, softer look

### B1. Techniques, costs and implementation notes

| Technique | Look | Real-time basis | three.js route | GPU cost at 1080p (integrated, estimate) |
|---|---|---|---|---|
| Classic Kuwahara | Blocky painted flattening; edges kept | Four overlapping sectors, lowest-variance mean | Post-process fragment pass (postprocessing lib custom Effect) | Medium: about 1 to 3 ms at radius 3 to 4 on Intel iGPU; radius scales cost as r^2 |
| Anisotropic Kuwahara | Painterly strokes that follow edges | Structure tensor (pass 1), smoothed; elliptical sectors with polynomial weights (Kyprianidis 2009/2010) | Three passes: Sobel/tensor, blur tensor, filter | High: about 4 to 8 ms at 1080p on iGPU; cut by rendering at half resolution then upsampling |
| Watercolour (MNPR-style) | Edge darkening, granulation, paper bleed | Noise-driven paper texture; edge detect; pigment accumulation; tremor by displacement | Edge + paper + displacement passes | Medium: about 2 to 4 ms; mostly texture fetches |
| Paper wobble / tremor | Hand-drawn wobble | Low-frequency noise UV displacement, a few pixels | Single UV offset in composite | Very low |
| Painterly outlines (variable width, broken) | Ink lines that vary | Edge from depth + normal; stroke width from noise; break by threshold | Edge pass feeds composite | Low to medium |
| Soft toon ramp | Soft shading gradient, not hard bands | Ramp texture lookup with smoothstep width; hue-shift in shadows | Material shader change | Very low |
| Colour bleed | Colours spill over edges | Blur colour channel more than luminance, mask by edges | Composite pass | Low |
| Hatching | Line-stroke shading | Screen or UV-space line textures modulated by light | Material shader | Low to medium |
| Brush-stroke texture (static) | Stroke direction in surface | Flow map texture per object | Material | Very low at runtime |

**Notes**

- Montesdeoca et al. (2016, 2017) show a real-time watercolour system with hand tremor, pigment turbulence, bleeding, edge darkening, paper distortion, and granulation, built in Autodesk Maya. The code is not a three.js reference; port the algorithms.
- Heckel's WebGL painterly post-process uses a Kuwahara pass plus texture; it is a usable starting point for three.js and React Three Fiber.
- Blender's Kuwahara manual warns the anisotropic version gets slower with size; downscale, filter, upscale to save cost on phones.
- Shutterstock notes that in WebGL, much time goes to DOM-to-GPU copies and drivers vary by device; test on real phones.

### B2. How shipped games reached their look

| Title | Known approach (sourced) | Confidence |
|---|---|---|
| Hi-Fi Rush | Deferred toon renderer that shades 3D like 2D, 60 fps at native res (GDC 2024 "3D Toon Rendering in Hi-Fi RUSH") | High (sourced) |
| Sable | Flat-shaded look built from layered lighting, fog, and lines; outlines as depth tool (GDC 2022, Shedworks) | High (sourced) |
| Arcane | Painted-texture look, hand-painted textures and lighting over 3D | [unverified] |
| Spider-Verse | Halftone, offset printing, inking; per-frame line and shading tricks | [unverified] |
| Okami | Brush-stroke ink wash; stroke-based rendering | [unverified] |
| Genshin Impact | Anime toon with soft ramps and rim light | [unverified] |
| Tchia | Painterly hand-drawn style, soft edges | [unverified] |

Search returned no sourced talks for Arcane, Spider-Verse, Okami, Genshin, or Tchia. Confirm via GDC or SIGGRAPH Advances before citing.

### B3. Recommendation (for the owner's "softer, paint-like")

| Option | Cost (1080p iGPU, est.) | Effect | Effort |
|---|---|---|---|
| Replace hard toon ramp with soft ramp + paper wobble + colour bleed | about 1 ms | Softer, less riso | Low |
| Add watercolour composite (edge darkening + granulation) | about 2 to 4 ms | Paint feel | Medium |
| Add classic Kuwahara at half res | about 1 to 2 ms | Smooth paint blobs | Low |
| Full anisotropic Kuwahara | about 4 to 8 ms | Stroke-following | High; test on phones |
| Variable-width broken outlines | about 1 to 2 ms | Hand-drawn lines | Medium |

Rule of thumb from this research: start with the soft ramp + wobble + bleed (cheapest, biggest change), then add watercolour, then decide on Kuwahara after a phone test.

---

## Part C: Automated QA for the game world

### C1. How studios automate it (sourced where marked)

| Method | Who / where | What it catches | Source |
|---|---|---|---|
| Scripted bots / test agents | Ubisoft (The Division 2 AI testers gathering performance stats) | Performance, world coverage | [Game Developer](https://www.gamedeveloper.com/design/the-secret-ai-testers-inside-tom-clancy-s-the-division) |
| RL + scripted bots in sandbox | EA SEED (CoG 2020, CoG 2023) | Stuck players, exploits, sandbox edge cases | [EA SEED CoG 2023](https://www.ea.com/seed/news/cog23-challenges-deploying-rl-agents-game-testing), [CoG 2020 deck](https://media.contentapi.ea.com/content/dam/ea/seed/presentations/seed-cog2020-augmenting-automated-game-testing.pdf) |
| Vision-language clipping detection | 2026 IEEE CoG preprint | Geometry clipping from frames | [alphaxiv](https://www.alphaxiv.org/abs/2607.25921) |
| Reference-frame glitch detection (VLM) | RefGlitch-Bench 2026 | Temporal glitches vs reference frames | [arXiv 2604.11082](https://arxiv.org/abs/2604.11082) |
| CNN single-frame glitch detection | 2024 arXiv | Texture glitches: 86.8% accuracy, 8.7% false positive rate | [arXiv 2406.08231](https://arxiv.org/abs/2406.08231) |
| Fuzzing open-world Unity | BiFuzz 2025 | "Stuck" state-transition bugs | [arXiv 2508.02144](https://arxiv.org/html/2508.02144v1) |
| Classical CV for shadow glitches | HTML5 canvas study | Shadow/visual bugs | [arXiv 2208.02335](https://arxiv.org/pdf/2208.02335) |
| Vendor claims of collision bots | Sauce Labs blog (marketing) | World-collision errors | [Sauce Labs](https://saucelabs.com/resources/blog/from-developer-crunch-to-synthetic-players-ai-is-changing-game-testing) |

Not found: published Ubisoft or EA visual-regression or frame-flicker methods. Treat "frame-diff flicker detection" and "visual regression" as our own design.

### C2. Proposed test suite for our world

Each test runs headless in a fixed-seed scene, with a bot (scripted route plus random walk). Thresholds are starting values to tune on real runs.

| # | Test | Detection method | Pass threshold (start) | Frequency |
|---|---|---|---|---|
| 1 | NaN / Inf transforms | Scan every object matrix, position, velocity each frame | Zero non-finite values | Every frame in CI |
| 2 | Object clipping into objects | Overlap test of bounding volumes after settle; for props, a point-in-mesh check of sample points | Zero intersections for static props; penetration depth under 2 cm | Per scene, after settle |
| 3 | Character through walls | Capsule sweep each step vs wall colliders; log any crossing | Zero crossings in 1000-step bot run | Per build |
| 4 | Falling through floor | Y below floor minus margin for more than 0.5 s | Zero events | Per build |
| 5 | Stuck agents | Position change over sliding window (5 s) while goal not reached | No agent stationary over 10 s while not idle-state | Nightly |
| 6 | Jitter / oscillation | Velocity sign flips per second on agent heading or position | Under 4 sign flips per second | Nightly |
| 7 | Vehicle flip | Up-vector dot world up below 0.2 for more than 1 s | Zero flips in drive run | Per build |
| 8 | Physics explosion | Kinetic energy per object above a cap (e.g. 10x expected) | Zero events | Per build |
| 9 | Z-fighting / flicker | Render same camera path twice with tiny jitter; per-pixel temporal change in static regions | Changed pixels in static region under 0.1% per frame | Nightly |
| 10 | Popping LOD | Render frame pairs across LOD distance thresholds; measure luminance and silhouette change | Silhouette IoU above 0.95 across a switch, or switch under 1 frame of pop | Nightly |
| 11 | Visual regression (scenes) | Perceptual diff (SSIM or LPIPS) vs approved reference image per scene and weather state | SSIM above 0.97 (tune per scene) | Per PR |
| 12 | Weather states render | Snapshot per weather preset and time of day; compare to ref | Same as 11 | Per PR |
| 13 | Performance hitch | Frame time over 33 ms (or 50 ms on phones) counted per bot run | Under 1% of frames over 33 ms; no single over 100 ms | Per build |
| 14 | Memory growth | Heap/GPU memory after 10 min bot run | Growth under 5% after warm-up | Nightly |
| 15 | Weather invariant | Wetness in [0,1]; intensity in [0,1]; rain never when p(wet)=0 for the month beyond tolerance | Zero violations | Per build |
| 16 | Climatology match | Simulated 1-year monthly rain-days and temperature vs climatology table | Within 20% of rain days; within 2 C of monthly mean | Per build |
| 17 | Gameplay weather response | Pedestrian count outdoors and vehicle speed under weather presets vs expected bands | Within bands in A4 | Per build |
| 18 | Determinism | Same seed, same inputs, same frame hash | Identical hash | Per build |

**Detection notes**

- Frame-diff flicker (test 9): render with a tiny sub-pixel camera jitter, mask moving objects by their motion vectors, then measure the rest. Anything still changing is a flicker.
- Invariant checks (1, 4, 7, 8, 15) cost almost nothing and should run every build.
- Vision-model checks (from C1) are optional later; start with numeric rules.

---

## Sources

Part A
- Richardson WGEN and Markov wet/dry: [Parlange & Katz 2000 (EPFL)](https://infoscience.epfl.ch/record/53914/files/ParlangeKatz2000JAM.pdf), [WSU ClimGen description](https://modeling.bsyse.wsu.edu/ClimGen/documentation/description.pdf)
- Open-Meteo terms and licence: [terms](https://open-meteo.com/en/terms), [licence](https://open-meteo.com/en/licence), [historical API docs](https://open-meteo.com/en/docs/historical-weather-api)
- ERA5 licence and CDS terms: [ECMWF ERA5 use](https://apps.ecmwf.int/datasets/licences/era5), [CDS terms](https://cds.climate.copernicus.eu/disclaimer-privacy), [ECDS terms](https://ecds.ecmwf.int/licences/terms-of-use-ecds)
- NOAA ISD: [NCEI ISD](https://www.ncei.noaa.gov/products/integrated-surface-database), [AWS Open Data](https://registry.opendata.aws/noaa-isd)
- Mumbai climate: [Climate-Data.org](https://en.climate-data.org/asia/india/maharashtra/mumbai-29/), [Weather Atlas](https://www.weather-atlas.com/en/india/mumbai-climate), [Wikipedia](https://Www.wikipedia.org/wiki/Climate_of_Mumbai)
- London climate: [Met Office Heathrow averages](https://www.metoffice.gov.uk/research/climate/maps-and-data/uk-climate-averages/gcpsvg3nc), [WeatherSpark](https://weatherspark.com/y/45062/Average-Weather-in-London-United-Kingdom-Year-Round)
- Game weather: [Far Cry 6 GDC talk](https://www.gdcvault.com/play/1027725), [Ubisoft article](https://www.ubisoft.com/en-us/company/how-we-make-games/technology/articles/simulating-tropical-weather-in-far-cry-6), [fxguide wet environments](https://www.fxguide.com/?p=43362), [Unity Shader Graph weather sample](https://docs.unity3d.com/Packages/com.unity.shadergraph@17.0/manual/Shader-Graph-Sample-Production-Ready-Weather.html)

Part B
- Kuwahara: [Kyprianidis 2009 (EG)](https://diglib.eg.org/handle/10.2312/CGF.v28i7pp1955-1963), [paper PDF](https://umsl.edu/~kangh/Papers/kang_cgf09.pdf), [polynomial weights 2010 (HPI)](https://knowledge.hpi.de/handle/123456789/21576), [Blender Kuwahara manual](https://docs.blender.org/manual/en/dev/compositing/types/creative/kuwahara.html)
- Watercolour MNPR: [Montesdeoca 2016 (EG)](https://diglib.eg.org/items/04e538f6-baa7-486c-983a-830992c758d9/full), [Montesdeoca 2017 (EG)](https://diglib.eg.org/handle/10.2312/npar2017a02)
- WebGL painterly: [Heckel, On Crafting Painterly Shaders](https://blog.maximeheckel.com/posts/on-crafting-painterly-shaders)
- Looks: [Hi-Fi Rush GDC 2024](https://gdcvault.com/play/1034330/3D-Toon-Rendering-in-Hi), [80.lv on Hi-Fi Rush toon](https://80.lv/articles/the-making-of-hi-fi-rush-s-3d-toon-rendering-style), [Sable GDC 2022](https://www.gamedeveloper.com/marketing/how-shedworks-refined-the-art-of-sable-in-pursuit-of-readability)
- WebGL cost context: [Shutterstock canvas/WebGL filtering](https://tech.shutterstock.com/2019/04/30/canvas-webgl-filtering-concepts), [Intel GPU blur investigation](https://www.intel.com/content/www/us/en/developer/articles/technical/an-investigation-of-fast-real-time-gpu-based-image-blur-algorithms.html)

Part C
- EA SEED: [CoG 2023](https://www.ea.com/seed/news/cog23-challenges-deploying-rl-agents-game-testing), [CoG 2020 deck](https://media.contentapi.ea.com/content/dam/ea/seed/presentations/seed-cog2020-augmenting-automated-game-testing.pdf)
- Ubisoft bots: [The Division 2 AI testers](https://www.gamedeveloper.com/design/the-secret-ai-testers-inside-tom-clancy-s-the-division)
- Clipping/glitch research: [IEEE CoG 2026 VLM clipping (alphaxiv)](https://www.alphaxiv.org/abs/2607.25921), [RefGlitch-Bench](https://arxiv.org/abs/2604.11082), [CNN glitch detection](https://arxiv.org/abs/2406.08231), [GlitchBench](https://arxiv.org/pdf/2312.05291), [BiFuzz](https://arxiv.org/html/2508.02144v1), [HTML5 canvas visual bugs](https://arxiv.org/pdf/2208.02335)
- Industry commentary: [Sauce Labs](https://saucelabs.com/resources/blog/from-developer-crunch-to-synthetic-players-ai-is-changing-game-testing)

## Gaps to close next
1. Confirm Open-Meteo commercial terms with the owner before any build-time pull.
2. Pull exact London and Mumbai tables from ERA5 (CDS) and replace the approximate ranges.
3. Find sourced talks for Arcane, Spider-Verse, Okami, Genshin, Tchia (GDC, SIGGRAPH Advances).
4. Benchmark Kuwahara and watercolour on a real integrated GPU before choosing.
