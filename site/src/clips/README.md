# Clips: animation as data

Every `data/<name>.json` in this folder is one animation. `index.json` (tags + source, no frames, ~90 KB) is bundled; a
clip's frames are fetched the first time it is used (`ensure(name)`), validated on load (a bad file fails loudly), and
nothing else needs touching:

* a clip tagged `"category": "act"` becomes an act by its name (`ACTS[name]`, see the end of `src/acts.js`);
* any act can lay a clip as its base: `{ clip: { name: 'wave', t: u }, fk: {...}, ik: {...} }` (fk / ik / grip go on top);
* `find({ category: 'gesture', mood: 'calm' })` picks clips by tag; `applyClip(man, clip, t, { weight, additive, bones })`
  plays one directly (blend, additive layer, bone mask).

## Format (v1)

```json
{ "v": 1, "name": "wave", "fps": 30, "frames": 45, "loop": false,
  "tags":   { "category": "gesture", "mood": ["delighted"], "prop": [] },
  "source": { "license": "CC0", "title": "...", "author": "...", "url": "https://..." },
  "root":   [x, y, z, ...],            // frames*3, metres, hips offset from the rest stance (x/z from frame 0, heading removed)
  "bones":  { "upperarmL": [x, y, z, w, ...] } }   // frames*4 per bone, only bones that move
```

Rotations are LOCAL, in the BODY frame (+z forward, +y up, +x his left), relative to the rest pose: the same frame as
`src/loco.js`, so the bones' own axes never matter. A bone that is missing stays at rest (fingers, hair, hem: the
spring bones and `grip` shapes keep running). `hips` carries the whole-body turn. Categories and moods are listed in
`clips.js` (`CATEGORIES`, `MOODS`).

## Add a clip in 5 lines

```
# 1. one line in cmu.manifest.json (take id from cmu-mocap-index-text.txt):
#    {"take": "13_09", "name": "drink_soda", "category": "act", "mood": ["calm"], "prop": ["bottle"]}
node tools/import_cmu.mjs --only drink_soda        # 2. retarget, despike, ground, pin feet (contact IK), compact, re-index
CHROME=... node tools/clip_check.mjs drink_soda    # 3. penetration / skate / float / balance on the real puppet
node tests/budget.mjs                              # 4. licence + size budget (gzip <= 20 MB, clip <= 400 KB, index <= 300 KB)
# 5. a non-CMU BVH (or video -> bvh): node tools/bvh2clip.mjs f.bvh --name x --category act --license CC0 --title ... --url ...
```

`tools/cmu_pick.py` appends many takes at once by keyword rules (`--dry` to preview). Gait loops: add `"cycle": true` and the
importer cuts the best left-plant to left-plant loop (`src/anim/cycle.js`). Same checks for every source.

## Adding one (details)

* Hand-keyed or exported from a DCC: write the JSON (the validator tells you what is wrong).
* Motion capture: `node tools/bvh2clip.mjs file.bvh --name wave --category gesture --mood delighted --license CMU-free --title "..." --url "..." [--from 2 --to 5] [--loop] [--fps 30]`
  (`--check` validates without writing, `--map f.json` fixes joint names it did not recognise). It reads our skeleton from
  `src/anim/rig.json` (`CHROME=... node tools/dump_rig.mjs` rewrites it if `man.glb` changes).
  The retarget finds the file's facing and up axes itself, scales by leg length, carries the motion across a T-pose to our
  rest pose and removes the heading of frame 0. Start clips with both feet on the floor (the hip height is measured
  against the lower foot of frame 0).
* Then `node tests/clips.mjs` (the retarget + format + playback checks) and look at it in the game.

## Licences: check BEFORE a file goes in

`source.license` must be one of `own, CC0, CC-BY-3.0, CC-BY-4.0, CMU-free, MIT`; a third-party clip also needs
`source.title` and `source.url` (the validator refuses anything else, so nothing of unknown origin ships). CC-BY needs the
author credited: put it in `source.author`, and list it on the credits page.

* **CMU Graphics Lab Motion Capture Database** (mocap.cs.cmu.edu): their licence page says the data is free for any use,
  commercial included, but may not be resold as a data set. Label `CMU-free`. The common BVH conversions (e.g. the
  cgspeed set) carry their own terms: read them and record the URL you took the file from.
* Mixamo, Rokoko, Truebones, asset-store packs and anything "free for non-commercial use" are NOT allowed: their terms
  forbid redistributing the motion inside a shipped, browsable game bundle.
* When in doubt, do not add it; ask the owner.

## From video (tools/video2bvh.py)

`python3 tools/video2bvh.py clip.mp4 out.bvh` → `node tools/bvh2clip.mjs out.bvh --name … --license … --floor`.

* Tracker: MediaPipe Pose Landmarker (heavy). Code and model are Apache-2.0, so a derived clip is ours to ship. The `.task`
  model is downloaded on first run into `tools/models/` and is not committed. pip: mediapipe, opencv-python-headless, scipy, numpy.
* Clean-up: One-Euro smoothing, dropped-frame fill, foot lock (planted ankle held in the world, knee by two-bone IK),
  foot-flat on contact, root travel from the locked feet with a dead-band, hip height from the lowest foot.
* The source video must be one you may use: record its title/url/author in `--source-*` and a licence from the allowlist.
  Pexels and Pixabay clips are fine (commercial use, no attribution needed, record it anyway). Do not download from YouTube.
* Checking a result: `tools/bake_act.mjs <act>` renders a known act to frames and a truth clip; run it through the pipeline and
  `tools/clipdiff.mjs truth.json recovered.json` prints per-joint position error in cm.
* Measured on the puppet (toon, 25° off-front camera, 4 s): greet mean 9.8 cm, stretch 10.1 cm over head/arms/legs/chest.
  Head, chest and near arm 3–8 cm; the far arm and overhead reaches 15–28 cm (depth ambiguity); feet 6–22 cm.
  Monocular depth is the weak axis: expect clips to need a pass of hand-polish, or a second camera angle, before shipping.

## Library (real mocap, lazy)

`index.json` (bundled, ~18 KB) holds every clip's tags, fps, length and source. Keyframes live in `data/<name>.json` and load
on demand: `await ensure(name)`, `ensureAll([...])`, or `get(name)` (null and starts the load when absent). Clips tagged
`category: "act"` register themselves as acts from the index alone.

Source: CMU Graphics Lab motion capture (BVH conversion by B. Hahne, mirror github.com/meshula/cmu-mocap). READMEFIRST: "free for
use in research and commercial projects worldwide" (licence tag `CMU-free`). The mirror is not committed (4 GB); clips are made from it:

* `cmu.manifest.json`: one entry per clip (take, frame range, tags, loop). `node tools/import_cmu.mjs [--only a,b] [--force] [--data <dir>]`
  runs `bvh2clip` for each and rebuilds the index. Re-running is idempotent.
* `bvh2clip` pipeline: retarget (a file's world motion lands on our rest pose: its hanging arm is our hanging arm) -> `despike`
  (capture glitches such as an ankle flipped for a few frames are re-interpolated) -> ground by forward kinematics on our rig (8th
  percentile of the lower ankle is the floor; `--ground track` re-levels a walking take per frame; the importer uses it for
  locomotion) -> contact IK `src/anim/contact.js` (`pinFeet`: finds floor contacts, pins each planted foot to one spot, lifts any
  sole below the floor, and re-solves thigh/shin; `--feet none` skips it) -> compact (3-decimal quaternions, still bones omitted).
* `node tools/clip_index.mjs` validates `data/` and rewrites `index.json` (exit 1 on a bad clip).
* `node tools/clip_check.mjs --all [--sheet --out=DIR]` measures every clip on the puppet (floor penetration, planted-foot
  slide, floating, balance) and writes a fixed 12-frame contact sheet per clip. It exits 1 on a hard failure
  (NaN or penetration over 8 cm). Skate = how far a foot wanders inside one sustained floor contact (warn > 6 cm).

Every clip keeps its `source` (title, url, licence). Clips from a research-only dataset (e.g. Bandai Namco) are fine for a personal
project but must carry their own licence tag so they can be swapped out before any commercial release.
