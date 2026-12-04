# Characters and assets: parametric humans and free asset sources

Status: research only. Nothing downloaded. Numbers marked "verify" are recalled from literature and must be checked against the cited source before use in code. Licence text marked "forum" came from unofficial sources and must be checked against the official page before shipping.

---

## Part A1. Parametric human systems (what the named parameters are)

| System | How the shape space is built | Named parameters (examples) | Notes for us |
|---|---|---|---|
| SMPL (Max Planck) | Linear blend skinning + blend shapes. Shape = PCA over registered scans. | `betas` (10 by default, more available), `pose` (24 joints x 3 axis-angle) | Shape only from PCA components; no semantic names. Gives a plausible body from a seed vector. Licence restricts commercial use (see Part B). |
| SMPL-X | SMPL plus hands, face, jaw. | `betas` (10+), `expression` (10), `jaw_pose`, `left_hand_pose`, `right_hand_pose`, `global_orient`, `transl` | Expression basis is the closest open thing to seeded face expressions. Same licence limits. |
| MakeHuman 1.x / MPFB2 (Blender) | Target-based morphs on one base mesh. Each slider blends `.target` files (vertex offsets). | Macro: gender, age, muscle, weight, height, proportions, African / Asian / Caucasian (race). Detail groups: head (e.g. head-oval, head-round, head-square, head-age, head-fat), nose (e.g. nose-compressnostrils, nose-hump, nose-size), mouth (e.g. mouth-lips-width, mouth-lips-thickness), eyes, eyebrows, chin, cheek, ears, neck, torso, hips, stomach, buttocks, arms, legs, hands, feet. | Best open source match to our wish list. Slider names are stable and can be used as seed keys. Exports are CC0 (see Part B). |
| MetaHuman (Epic) | Body and face rigs with preset blends and sliders; face uses a shared control rig. | Preset blend between identity assets; face/body sliders (names vary by version) | Not usable in a browser build (Unreal asset pipeline). Useful as a reference for blend-between-presets UX. |
| The Sims (Create-a-Sim) | Sliders over a fixed topology with morphs. | Body: weight, muscle, height, fat, face features: nose, eyes, mouth, brow, jaw, cheeks | Reference for slider UI and "everything is a version of everything" feel. Not reusable code. |
| Reallusion Character Creator | Morph slider library over CC base mesh. | Body shape, head, face (nose, eye, mouth, brow, cheeks, jaw), body type presets | Commercial licence; reference only. |
| VRoid Studio | Anime-style body/face sliders over VRM model. | Body proportions (height, head size, shoulder, chest, waist, hip, leg), face shape and eye/mouth/brow params | Stylised, which fits our toon look; VRM format is open. |

Key design takeaway: use a two-layer model. Layer 1 is a small set of named macro axes (sex, age, height, weight, muscle, proportion). Layer 2 is detail morphs (nose, eye, mouth, ears, jaw, brows) driven by seeded values with correlations from Part A2. Everything else (clothes, hair, gait) reads from the same seed.

---

## Part A2. Anthropometric numbers for seeded distributions

Caution: the search did not return the ANSUR II means. The values below are approximate recall and must be recomputed from the public CSVs (mean and SD of `stature` and the other columns, by sex) before use.

### Body measures by sex (approximate, verify against ANSUR II 2012 / TR-15/007)

| Measure | Male mean (mm) | Male SD (mm) | Female mean (mm) | Female SD (mm) | Use in model |
|---|---|---|---|---|---|
| Stature (standing height) | ~1755 | ~70 | ~1622 | ~64 | Master height axis |
| Weight (kg) | ~86 | ~13 | ~70 | ~14 | Weight axis, correlated with height |
| Biacromial (shoulder) breadth | ~400 | ~20 | ~350 | ~17 | Shoulder width |
| Bideltoid breadth | ~480 | ~24 | ~400 | ~22 | Upper torso width |
| Chest (bust/chest) circumference | ~1000 | ~75 | ~930 | ~90 | Chest, torso girth |
| Waist circumference | ~890 | ~90 | ~800 | ~95 | Waist |
| Hip / buttock circumference | ~990 | ~70 | ~1040 | ~95 | Hips |
| Buttock (hip) breadth | ~330 | ~22 | ~365 | ~27 | Hip width |
| Shoulder-to-elbow (upper arm) length | ~330 | ~18 | ~305 | ~17 | Arm length |
| Upper leg (trochanter height) | ~860 | ~50 | ~800 | ~45 | Leg length |
| Sitting height | ~910 | ~35 | ~855 | ~35 | Torso/leg ratio |

Correlations to enforce (approximate, verify):

| Pair | Approx. r | Rule |
|---|---|---|
| Stature vs. leg length | ~0.7 to 0.8 | Legs scale with height; sample leg fraction, do not pick independently |
| Stature vs. sitting height | ~0.6 to 0.7 | Sample sitting ratio, then derive torso |
| Weight vs. waist, chest, hips | ~0.7 to 0.85 | Drive girths from weight with residual noise |
| Shoulder breadth vs. stature | ~0.4 to 0.5 | Shoulders rise with height, weaker than legs |
| Hip breadth vs. waist | positive but weak | Keep waist-to-hip ratio sampled separately for female vs male |

Sex dimorphism rules (approximate, use as priors not hard limits): male shoulder-to-hip ratio higher; female hip breadth larger relative to shoulder; female stature mean about 92 to 93 percent of male.

### Somatotypes (Heath-Carter)

| Item | Value | Source |
|---|---|---|
| Components | Endomorphy (fat), mesomorphy (muscle-bone), ectomorphy (linearity) | Heath and Carter method |
| Band labels | 1/2 to 2 1/2 low, 3 to 5 moderate, 5 1/2 to 7 high, 7 1/2+ very high | Carter and Heath (1990), via secondary source |
| Canadian population norms (YMCA-LIFE, 1976-78, n = 13,599, ages 15-69) | Males 30+: 4 - 5.5 - 2. Males under 30: 3.5 - 5 - 2. Females 40+: 5 - 4.5 - 2. Females under 40: 4.5 - 4 - 2.5 | Secondary source, verify |
| Recent sex profile (Frontiers in Physiology 2025, n = 185 M, 156 F, ages 18-40) | Men: endomorph-mesomorph. Women: mesomorph-endomorph | Component means not in snippet; read the paper |

Use: sample a somatotype per character, then map endomorphy to waist, belly and chest fat; mesomorphy to shoulder and muscle mass; ectomorphy to limb linearity and thinness. Keep the three coupled to BMI (Part A2 below).

### BMI bands (WHO adult)

| Band | BMI (kg/m2) |
|---|---|
| Underweight | under 18.5 |
| Normal | 18.5 to 24.9 |
| Overweight | 25.0 to 29.9 |
| Obese | 30.0 and above |

Body-type presets for the sim (our labels mapped to somatotype and BMI):

| Preset | Target BMI | Somatotype bias |
|---|---|---|
| Lean | 18.5 to 21 | high ectomorphy |
| Average | 21 to 25 | balanced, moderate |
| Muscular | 23 to 27 (lean mass) | high mesomorphy |
| Heavy | 27 to 35 | high endomorphy |
| Age overlay | any | add waist and chest sag with age; reduce muscle tone with age; grey hair and skin texture are separate |

### Facial anthropometry (Farkas-style measures and categories)

| Feature | Categorisation (common) | Approx. numbers (verify) |
|---|---|---|
| Nose, nasal index (width / height x 100) | leptorrhine under 70, mesorrhine 70 to 85, platyrrhine over 85 | Varies by population; use as broad prior |
| Nose projection / tip | straight, aquiline, snub, button, hooked | Use angle and tip projection as seeded sliders |
| Eye, palpebral fissure length | short to long | roughly 28 to 30 mm |
| Eye, intercanthal distance | close-set to wide-set | roughly 30 to 35 mm |
| Interpupillary distance | n/a for shape | roughly 63 mm male, 62 mm female |
| Eye shape | almond, round, hooded, monolid (fold) | categorical; use upper-lid fold and canthal tilt |
| Mouth width (cheilion to cheilion) | narrow to wide | roughly 45 to 55 mm |
| Lip thickness | thin, medium, full | upper vs lower ratio near 1:1.3 typical |
| Face shape (facial index, width / height) | oval, round, square, heart, oblong, diamond | Use the MakeHuman head-* set as a family |
| Brow | flat, arched, heavy | categorical plus height and thickness |
| Jaw / chin | pointed, square, round; jaw angle | categorical plus projection |
| Ear | lobe attached or free; protrusion; height | categorical plus protrusion angle |

Seeded face rule: pick a face family (oval, square, etc.) then a nose class, eye class and mouth class, then add small continuous noise on each. Avoid independent uniform random draws, which give uncanny combinations.

---

## Part A3. Implementation in three.js

| Approach | What it is | Cost per character | Crowd sharing | Fit for our goal |
|---|---|---|---|---|
| Morph targets (blend shapes) | Per-vertex offsets blended by weights in the vertex shader (or CPU) | Memory: N targets x vertex count x 3 floats (each target costs about the same as one mesh). GPU: a few extra attribute reads per vertex. CPU updates if done per frame. | Cheap if the base mesh is shared; each character needs its own weight vector | Best for face and body detail. Use 20 to 60 targets per character with sparse storage. |
| Bone / skeleton scaling | Scale bones or joints to change proportions | Very cheap; uses the existing skeleton | Shares skeleton and geometry | Good for limbs and height; poor for nose and face (no bones there) |
| Procedural deformation | Shader or CPU math applied to the mesh (e.g. radial or lattice warps) | Depends on implementation | Works with shared geometry | Good for cheap variation (waist, hips); hard to art-direct |
| Hybrid (recommended) | Morphs for face and body shape, bones for height and limb length, procedural for fine tweaks | Moderate | Shared base mesh with per-instance weights | Matches "everything is a version of everything" with one data format |

Crowd sharing and skinned instancing in three.js:
- Share one BufferGeometry per base mesh and one material per look. Clone only the morph influence array per character.
- `InstancedMesh` does not support skinned meshes out of the box. Options: (a) bake animation to a texture (animation texture, one row per clip frame) and read the bone matrices in a custom shader; (b) bake morph weights per instance into an instanced attribute; (c) keep a small set of LOD meshes and instance only the far ones.
- Morph weights in a custom shader can be read from a DataTexture keyed by instance id; this gives one draw call per LOD bucket.
- Cost checks to run ourselves (not measured here): triangles per character, draw calls per crowd, and number of morph targets active. Aim for a hero LOD of roughly 15k to 40k triangles and a crowd LOD of roughly 2k to 5k. Measure before committing.
- Textures: one atlas per body family, with seeded tint and skin-tone colours in a uniform, avoids per-character material creation.

Practical stack: GLB or glTF with morph targets (morph target names as the seed key), a JSON seed-to-weights map, and a single shared shader. This covers both the Blender/MPFB authoring path and the browser runtime.

---

## Part B. Free and licensed asset sources (list only, nothing downloaded)

### B1. Characters and body bases

| Asset | URL | Licence (exact where confirmed) | Format | Approx. size | Redistribute in public web build? | Stylised fit |
|---|---|---|---|---|---|---|
| MPFB2 / MakeHuman (Blender add-on) | https://extensions.blender.org/add-ons/mpfb/ | Plugin: GPLv3 or later. Bundled assets: CC0. Exports from official version: CC0 exception. Third-party targets may be CC-BY (example: a community head target). | Blender .blend / FBX / glTF export via Blender | Plugin tens of MB; models a few MB each | Yes for CC0 output. Check each third-party target pack. | Realistic base; stylise via toon shader |
| MakeHuman licence page | https://static.makehumancommunity.org/about/license.html | Official licence statement (not read in full) | n/a | n/a | n/a | n/a |
| Quaternius Universal Base Characters | https://quaternius.itch.io/universal-base-characters | CC0 (per product page) | FBX / glTF (check pack) | Average about 13k triangles per character | Yes, CC0 | Strong stylised fit |
| Quaternius Universal Animation Library | https://quaternius.com (also opengameart) | CC0 (per OpenGameArt listing); paid Source version optional | FBX / glTF | Check pack | Yes | Strong |
| Quaternius Animated Human (OpenGameArt) | https://opengameart.org/content/animated-human-low-poly | CC0 | FBX / glTF / other | Small | Yes | Good low-poly |
| Quaternius LowPoly RPG Characters | https://opengameart.org/content/lowpoly-rpg-characters | CC0 (listed) | Check pack | Small | Yes | Good |
| SMPL body model | https://smpl.is.tue.mpg.de/license.html | Non-commercial research under Max Planck licence (CC-style credit). Commercial via Meshcapade. | .pkl / model files | Small | No for a commercial build without licence; check terms | Realistic mesh; not for us unless licensed |
| SMPL-X | https://smpl-x.is.tue.mpg.de/modellicense.html | Same family of licence; non-commercial research by default | model files | Small | No without licence | Realistic |
| Meshcapade body models (commercial SMPL) | https://meshcapade.com/assets/body-models | Paid commercial tiers (prices conflict across pages; verify) | model files | n/a | Only under licence | n/a |

### B2. Animation sets

| Asset | URL | Licence | Format | Clips | Redistribute in public web build? | Notes |
|---|---|---|---|---|---|---|
| Quaternius Universal Animation Library | https://quaternius.com | CC0 | FBX / glTF | Large set (idle, walk, run, jump, punch, death, work and more) | Yes | Best CC0 option found for locomotion and basic actions |
| Quaternius Animated Human (OpenGameArt) | https://opengameart.org/content/animated-human-low-poly | CC0 | per pack | idle, jump, punch, run, walk, work, death | Yes | Small set |
| Mixamo | https://www.mixamo.com | Adobe terms. Forum reports (unofficial): embedded use in games/video generally fine; no redistribution of raw files; web apps not clearly settled; ML training excluded. | FBX | Very large (dance, boxing, kick, crawl, swim, ride, drive) | Not safe to assume. Check the Mixamo Additional Terms (not opened). | Huge coverage, but terms are unclear for a public web build; treat as blocked until confirmed |
| CMU Graphics Lab Motion Capture Database | https://mocap.cs.cmu.edu/resources.php | Secondary sources: "free to use" for research; a 4TU FBX mirror lists CC BY-NC 4.0. Database asks no scraping. | BVC/ASF-AMC, FBX mirror | Large: walk, run, dance, boxing, kick, crawl, swim, ride bicycle, sit and more | Not for commercial or redistribution without confirming official terms | Good coverage and reference quality; licence risk for us |
| Bandai Namco Research Motion Dataset | https://github.com/BandaiNamcoResearchInc/Bandai-Namco-Research-Motiondataset | CC BY-NC-ND 4.0 (Automaton article) or CC BY-NC 4.0 (GitHub README). Sources disagree. | BVH | Varied, includes locomotion and dance | No (non-commercial; ND clause blocks derived data in some readings) | Use only for research; do not ship |
| Poly Pizza animated models | https://poly.pizza | Per model: CC0 or CC-BY | glTF / FBX | varies | CC0 yes; CC-BY needs credit in the build | Check each model |

### B3. Props, vehicles, city, nature, trains

| Asset | URL | Licence | Format | Approx. size | Redistribute in public web build? | Stylised fit |
|---|---|---|---|---|---|---|
| Kenney asset packs (city kit, roads, nature kit, space, vehicles, transport, etc.) | https://kenney.nl | CC0. Credit optional. Do not use Kenney logo. | glTF, FBX, OBJ, PNG | Packs typically 1 to 30 MB | Yes | Excellent; clean, low-poly, toon-friendly |
| Quaternius props, vehicles, nature | https://quaternius.com | CC0 | FBX / glTF / OBJ | Typically under 50 MB per pack | Yes | Good low-poly |
| Poly Pizza (general) | https://poly.pizza | Per model: CC0 or CC-BY. Attribution record needed for CC-BY. | glTF / FBX / OBJ | Varies per model | CC0 yes; CC-BY with credit | Mixed; filter for CC0 |
| Sketchfab (downloadable, CC0 or CC-BY) | https://sketchfab.com | Per model. Filter by licence. | glTF / FBX / OBJ / others | Varies | CC0 yes; CC-BY with credit; check each | Mixed quality; filter hard |
| Poly Haven (textures, HDRIs, models) | https://polyhaven.com/license | CC0 for all assets. Other site content not CC0 (not an issue for assets themselves). | glTF, EXR, JPG | Textures 1 to 50 MB | Yes | Good for realistic textures; less stylised |
| ambientCG (textures, materials) | https://ambientcg.com | CC0 (verify on the page for each asset) | JPG, PNG, glTF material | Varies | Yes, verify | Good for PBR material swatches |
| OpenGameArt (asset library) | https://opengameart.org | Per asset: CC0, CC-BY, CC-BY-SA, GPL and others | Varies | Varies | Only CC0 and CC-BY (with credit) for a public build; check each | Mixed |

Trains and subway: no single CC0 pack confirmed in this pass. Candidates to search next: Kenney transport kit (check whether it has trains), Quaternius vehicles, Sketchfab CC0 filter "subway" / "metro" / "train". Mark as unknown until checked.

Animation coverage gaps (idle, walk, run, dance, boxing, kick, crawl, swim, sit, ride bicycle or motorbike, drive): CC0 sources cover idle, walk, run, jump, punch and death well. Dance, crawl, swim, bicycle, motorbike and drive are mostly missing in CC0 sets. Retargeting mocap (CMU) or buying a commercial pack are the options; both need licence sign-off first.

---

## Top 5 assets to request

1. MPFB2 / MakeHuman base and targets (CC0 output): the parametric backbone. Request the Blender add-on and the target list; confirm each third-party target pack's licence before use.
2. Quaternius Universal Base Characters and Universal Animation Library (CC0): stylised, low-poly, 13k average triangles, locomotion and action clips.
3. Kenney city, roads, nature, and transport kits (CC0): the cleanest toon-friendly world kit for streets, trees and vehicles.
4. Poly Haven and ambientCG (CC0): textures and HDRIs for materials; no credit needed.
5. Poly Pizza CC0 subset (filter for CC0): props and vehicles not covered by Kenney or Quaternius; record CC-BY credits for any CC-BY items.

Blocked or conditional (do not request without a licence decision): SMPL and SMPL-X (non-commercial), Mixamo (terms unclear for a public web build), CMU mocap (research-leaning licence), Bandai Namco motion dataset (non-commercial, ND clause).

---

## Sources

Licences and tools
- Mixamo community forum (unofficial licence answers): https://community.adobe.com/t5/mixamo-discussions/mixamo-faq-licensing-royalties-ownership-eula-and-tos/td-p/13234775
- Mixamo home: https://www.mixamo.com
- ANSUR II, Penn State OpenLab: https://www.openlab.psu.edu/ansur2/
- ANSUR II data page: https://www.openlab.psu.edu/data/
- ANSUR II, Army Public Health Center: https://ph.health.mil/topics/workplacehealth/ergo/Pages/Anthropometric-Database.aspx
- ANSUR II release note, Army.mil: https://www.army.mil/article/188601/for_good_measure_natick_releases_raw_data_from_army_wide_anthropometric_survey
- ANSUR II technical report (TR-15/007) reference: https://apps.dtic.mil/sti/pdfs/ADA611869.pdf
- MPFB2 Blender extension: https://extensions.blender.org/add-ons/mpfb/
- MPFB2 source: https://github.com/makehumancommunity/mpfb2
- MakeHuman licence: https://static.makehumancommunity.org/about/license.html
- MakeHuman 2020 licence clarification: https://static.makehumancommunity.org/oldsite/faq/what_changed_regarding_the_license_in_2020.html
- CGChannel on MPFB2 (March 2025): https://www.cgchannel.com/2025/03/check-out-open-source-blender-character-generation-plugin-mpfb-2
- SMPL licence: https://smpl.is.tue.mpg.de/license.html
- SMPL-X licence: https://smpl-x.is.tue.mpg.de/modellicense.html
- Meshcapade body models: https://meshcapade.com/assets/body-models
- Bandai Namco Research motion dataset (GitHub): https://github.com/BandaiNamcoResearchInc/Bandai-Namco-Research-Motiondataset
- Bandai Namco dataset (Automaton): https://automaton-media.com/en/news/20220430-12213/
- Bandai Namco dataset paper: https://arxiv.org/pdf/2306.08861v1
- CMU Graphics Lab Motion Capture Database: https://mocap.cs.cmu.edu/resources.php
- CMU mirror, FBX conversion (4TU, CC BY-NC 4.0 listed): https://data.4tu.nl/datasets/0448aab2-3332-449f-a8e2-d208cb58c7df
- Quaternius Universal Base Characters: https://quaternius.itch.io/universal-base-characters
- Quaternius Universal Base Characters product page: https://quaternius.com/packs/universalbasecharacters.html
- Quaternius Ultimate Platformer Pack: https://quaternius.itch.io/ultimate-platformer-pack
- Quaternius Animated Human (OpenGameArt): https://opengameart.org/content/animated-human-low-poly
- Quaternius LowPoly RPG Characters (OpenGameArt): https://opengameart.org/content/lowpoly-rpg-characters
- Quaternius home: https://quaternius.com
- Poly Pizza home: https://poly.pizza
- Poly Pizza bundle example (CC0): https://poly.pizza/bundle/Restaurant-Bits-ejkcnWf78Q
- Kenney support (licence): https://kenney.nl/support
- Kenney home: https://kenney.nl
- Poly Haven licence: https://polyhaven.com/license
- Poly Haven home: https://polyhaven.com
- ambientCG: https://ambientcg.com
- OpenGameArt: https://opengameart.org
- Sketchfab: https://sketchfab.com
- Heath-Carter population norms, YMCA-LIFE (secondary source): https://www.ncbi.nlm.nih.gov/pubmed/6049820 (Heath-Carter method reference) and https://en.wikipedia.org/wiki/Somatotype_and_constitutional_psychology
- Somatotype 2025 study (Frontiers in Physiology): https://public-pages-files-2025.frontiersin.org/journals/physiology/articles/10.3389/fphys.2025.1722899/pdf

Recalled values (not directly cited in this pass; verify before use)
- Anthropometric means and SDs in Part A2 (ANSUR II 2012 and ANSUR I): verify from TR-15/007 or the public CSVs.
- Facial index categories (nasal index bands) and Farkas-style measures: standard anthropometry literature; verify against Farkas (1994) "Anthropometry of the Head and Face" before use.
- WHO BMI bands: https://www.who.int/data/gho/data/themes/topics/topic-details/GHO/body-mass-index
