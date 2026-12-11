// Retarget a BVH motion capture file onto the puppet and write it as a clip (src/clips/<name>.json).
//   node tools/bvh2clip.mjs walk.bvh --name stroll --category locomotion --mood calm \
//        --license CMU-free --title "CMU 02_01" --url http://mocap.cs.cmu.edu/ --author "CMU Graphics Lab"
// Options: --fps 30  --loop  --from 1.5 --to 4 (seconds to keep)  --prop cup,mug  --map joints.json ({ "upperarmL": "JointName" })
//          --ground none (do not shift the root so the feet reach the floor)  --floor (file's y=0 is the floor: BVH from tools/video2bvh.py)  --out src/clips  --check (retarget and validate, write nothing)
// Check the licence BEFORE a file goes in: src/clips/README.md lists what is allowed. Third-party clips need
// --title and --url; --license own is for motion you captured or keyed yourself.
import fs from 'node:fs';
import path from 'node:path';
import { parseBVH, retarget } from '../src/anim/bvh.js';
import { validateClip, LICENSES, compact, groundClip, despike } from '../src/anim/clips.js';
import { pinFeetAuto } from '../src/anim/contact.js';
import { findCycle } from '../src/anim/cycle.js';

const a = process.argv.slice(2), file = a.find(x => !x.startsWith('--') && /\.bvh$/i.test(x));
const opt = k => { const i = a.indexOf('--' + k); return i < 0 ? undefined : (a[i + 1] === undefined || a[i + 1].startsWith('--') ? true : a[i + 1]); };
if (!file) { console.error('usage: node tools/bvh2clip.mjs file.bvh --name n --category c --license L [--title --url --author] [--mood m1,m2] [--prop p] [--fps 30] [--loop] [--from s --to s] [--map f.json] [--check]'); process.exit(2); }
const rig = JSON.parse(fs.readFileSync(new URL('../src/anim/rig.json', import.meta.url)));
const bvh = parseBVH(fs.readFileSync(file, 'utf8'));
const from = +(opt('from') || 0), to = +(opt('to') || Infinity);
if (from > 0 || to < Infinity) {                              // trim: keep whole frames in [from, to]
  const f0 = Math.max(0, Math.round(from / bvh.dt)), f1 = Math.min(bvh.frames, Math.round(to / bvh.dt) + 1);
  bvh.data = bvh.data.slice(f0 * bvh.nch, f1 * bvh.nch); bvh.frames = f1 - f0;
}
{ // takes sometimes open with a calibration frame (hips at the origin, T-pose): drop leading frames whose hip height is not plausible
  const yc = bvh.joints[0].channels.findIndex(c => /^yposition$/i.test(c));
  if (yc >= 0 && bvh.frames > 10) {
    const ys = Array.from({ length: bvh.frames }, (_, f) => bvh.data[f * bvh.nch + yc]), med = [...ys].sort((a, b) => a - b)[bvh.frames >> 1];
    let k = 0; while (k < bvh.frames - 1 && Math.abs(ys[k] - med) > 0.25 * Math.abs(med)) k++;
    if (k > 0) { bvh.data = bvh.data.slice(k * bvh.nch); bvh.frames -= k; console.log(`  dropped ${k} leading frame(s) with implausible hip height`); }
  }
}
const list = v => (typeof v === 'string' ? v.split(',').filter(Boolean) : []);
const name = opt('name') || path.basename(file, path.extname(file)).toLowerCase().replace(/[^a-z0-9_.-]+/g, '_');
const clip = retarget(bvh, rig, {
  name, fps: +(opt('fps') || 30), loop: !!opt('loop'), floor: !!opt('floor'), map: opt('map') ? JSON.parse(fs.readFileSync(opt('map'), 'utf8')) : {},
  tags: { category: opt('category'), ...(opt('mood') ? { mood: list(opt('mood')) } : {}), ...(opt('prop') ? { prop: list(opt('prop')) } : {}) },
  source: { license: opt('license'), ...(opt('title') ? { title: opt('title') } : {}), ...(opt('url') ? { url: opt('url') } : {}), ...(opt('author') ? { author: opt('author') } : {}) },
});
const ground = opt('ground') !== 'none';
const ds = despike(clip);
// acts play in place (the game moves the body, acts.js adds only the hip height), so their capture travel is dropped: the feet are then pinned against the stay-put hips
if (opt('category') === 'act' && ds.clip.root) for (let f = 0; f < ds.clip.frames; f++) { ds.clip.root[f * 3] = 0; ds.clip.root[f * 3 + 2] = 0; }
if (ds.fixed) console.log(`  despike: ${ds.fixed} bone-frames repaired`);
const g0 = ground ? groundClip(ds.clip, rig, { track: opt('ground') === 'track' }) : ds.clip;
// --cycle: cut one seamless gait cycle (left plant to left plant) out of a walking / running take
let g1 = g0;
if (opt('cycle')) { const cy = findCycle(g0, rig); if (!cy) { console.error('✗ no gait cycle found (need two left-foot plants 0.5-1.8 s apart)'); process.exit(1); } g1 = cy; console.log(`  cycle: ${cy.frames} frames, ${cy.meta.cycle.period} s, travel ${cy.meta.cycle.travel.join(', ')} m, seam error ${cy.meta.cycle.err}`); }
// contact IK: pin planted feet, lift sunk soles (--feet none to skip)
const pf = opt('feet') !== 'none' ? pinFeetAuto(g1, rig) : { clip: g1, report: null };
const grounded = pf.clip;
if (pf.report) console.log(`  feet: ${pf.report.pinned} contact frames pinned, ${pf.report.lifted} sunk frames lifted, skate ${(pf.report.skate * 100).toFixed(1)} cm`);
const bad = validateClip(grounded);
if (bad.length) { console.error(`✗ ${name}:\n  - ${bad.join('\n  - ')}\n  licences: ${LICENSES.join(', ')}`); process.exit(1); }
const unmapped = ['hips', 'spine', 'neck', 'head', 'upperarmL', 'upperarmR', 'forearmL', 'forearmR', 'thighL', 'thighR', 'shinL', 'shinR'].filter(b => !clip.meta.mapped[b]);
if (unmapped.length) console.warn(`! no joint for: ${unmapped.join(', ')} (use --map)`);
console.log(`✓ ${name}: ${clip.frames} frames @ ${clip.fps} fps, ${Object.keys(clip.bones).length} bones, scale ${clip.meta.scale}`);
if (!opt('check')) {
  const dir = path.resolve(opt('out') || new URL('../src/clips/data', import.meta.url).pathname); fs.mkdirSync(dir, { recursive: true });
  const small = compact(grounded);
  fs.writeFileSync(path.join(dir, name + '.json'), JSON.stringify(small));
  console.log(`  ${(JSON.stringify(small).length / 1024).toFixed(0)} KB, ${Object.keys(small.bones).length} bones kept`);
  console.log('  wrote', path.join(dir, name + '.json'));
}
