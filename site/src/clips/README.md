# Clips: animation as data

Every `*.json` in this folder is one animation. Vite bundles them, `src/anim/clips.js` loads and validates them at
start-up (a bad file fails loudly), and nothing else needs touching:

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

## Adding one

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
