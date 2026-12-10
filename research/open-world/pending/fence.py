R='/Users/namansoni/music videos/n1m21n-room-integrate/site/'
# 1. pads.js: the road-side run is the owner's answer to two pulls: guard what is inside (a night watch, a works yard)
#    against inviting the public in (open hours, people served). Open: a low wall and a railing you see the building through.
p=R+'src/world/kits/pads.js'; s=open(p).read()
s=s.replace("export const PAD = { wall: 2.2, inset: 3.2, gate: 7, apron: 3, bare: 20, seg: 18 };",
"export const PAD = { wall: 2.2, inset: 3.2, gate: 7, apron: 3, bare: 20, seg: 18 };\n"
"// a front that invites: a sill wall to a seated knee and a railing to a raised hand (2026-12 owner: the solid wall hid\n"
"// every building); the pull to show off the front against the pull to guard it decides which an owner builds\n"
"export const FENCE = { sill: 0.75, rail: 1.75, open: 0.5 };",1)
s=s.replace("export function padKit(f, { core = null, gate = null, front = 1, seed = 1, walls = true } = {}) {",
"export function padKit(f, { core = null, gate = null, front = 1, seed = 1, walls = true, guard = 1 } = {}) {",1)
s=s.replace("const r = rng(seed), o = { parts: [], plants: [], cells: [], wallCol: WALLC[f.group] || '#D4D0C6' };",
"const r = rng(seed), o = { parts: [], plants: [], cells: [], wallCol: WALLC[f.group] || '#D4D0C6' };\n"
"  // show against guard: what it holds (guard 0..1, the caller's: a night watch, a works yard) against its means to show off\n"
"  const show = r.range(0.3, 1) * (1 - guard), railed = show > FENCE.open * (1 - show);",1)
old="o.parts.push({ t: 'cwall', u, v, y: PAD.wall / 2, w: alongU ? s1 - s0 : 0.25, h: PAD.wall, d: alongU ? 0.25 : s1 - s0, along: alongU, col: o.wallCol, mat: 'plaster', wall: true }); } }"
assert old in s
new="""const lowW = gap && railed, h = lowW ? FENCE.sill : PAD.wall;
          o.parts.push({ t: 'cwall', u, v, y: h / 2, w: alongU ? s1 - s0 : 0.25, h, d: alongU ? 0.25 : s1 - s0, along: alongU, col: o.wallCol, mat: 'plaster', wall: true });
          if (lowW) o.parts.push({ t: 'rail', u, v, y: FENCE.sill + (FENCE.rail - FENCE.sill) / 2, w: alongU ? s1 - s0 : 0.06, h: FENCE.rail - FENCE.sill, d: alongU ? 0.06 : s1 - s0, along: alongU, col: '#2F3A40', mat: 'steel', wall: true }); } }"""
s=s.replace(old,new,1)
old="o.parts.push({ t: 'box', u: u - (alongU ? PAD.gate / 4 : 0), v: v - (alongU ? 0 : PAD.gate / 4), y: 1.0, w: alongU ? PAD.gate / 2 - 0.2 : 0.08, h: 1.8, d: alongU ? 0.08 : PAD.gate / 2 - 0.2, col: '#3E4A52', mat: 'steel', small: true }); } };"
assert old in s
new="""// the gate: two grille leaves, one swung back against the wall inside (open by day: the place is in use), one shut
        o.parts.push({ t: 'rail', gate: true, u: u - (alongU ? PAD.gate / 4 : 0), v: v - (alongU ? 0 : PAD.gate / 4), y: 0.95, w: alongU ? PAD.gate / 2 - 0.2 : 0.06, h: 1.8, d: alongU ? 0.06 : PAD.gate / 2 - 0.2, along: alongU, col: '#3E4A52', mat: 'steel', small: true });
        o.parts.push({ t: 'rail', gate: true, u: u + (alongU ? PAD.gate / 2 + 0.7 : -Math.sign(v0) * (PAD.gate / 4)), v: v + (alongU ? -Math.sign(v0) * (PAD.gate / 4) : PAD.gate / 2 + 0.7), y: 0.95, w: alongU ? 0.06 : PAD.gate / 2 - 0.2, h: 1.8, d: alongU ? PAD.gate / 2 - 0.2 : 0.06, along: !alongU, col: '#3E4A52', mat: 'steel', small: true }); } };"""
s=s.replace(old,new,1)
open(p,'w').write(s)
# 2. padparts.js: the railing geometry
p=R+'src/world/kits/padparts.js'; s=open(p).read()
s+='''
// a steel railing run of length len along x, height h, centred: square posts at ~2.4 m, a top and a bottom rail, flat bars
// at 0.12 m (a child's head does not pass: the common municipal grille). A gate leaf (gate: true) adds a mid rail and a
// diagonal brace, as a hung leaf has
const RAILS = new Map();
export function railGeo(len, h, gate = false) {
  const k = `${len.toFixed(2)},${h.toFixed(2)},${gate}`; if (RAILS.has(k)) return RAILS.get(k);
  const gs = [], n = Math.max(1, Math.round(len / 2.4)), bars = Math.max(2, Math.floor(len / 0.12));
  for (let i = 0; i <= n; i++) gs.push(B(0.05, h, 0.05, -len / 2 + i * len / n, 0, 0));
  gs.push(B(len, 0.04, 0.04, 0, h / 2 - 0.02, 0), B(len, 0.04, 0.04, 0, -h / 2 + 0.06, 0));
  for (let i = 1; i < bars; i++) gs.push(B(0.016, h - 0.1, 0.016, -len / 2 + i * len / bars, 0.02, 0));
  if (gate) { gs.push(B(len, 0.04, 0.04, 0, 0, 0)); const d = Math.hypot(len, h * 0.9), br = B(d, 0.035, 0.035, 0, 0, 0); br.rotateZ(Math.atan2(h * 0.9, len)); gs.push(br); }
  const g = mergeGeometries(gs, false); g.computeBoundingBox(); g.computeBoundingSphere(); RAILS.set(k, g); return g;
}
'''
open(p,'w').write(s)
# 3. towngen.js: build it; guard from the place's hours (a night watch, a works yard)
p=R+'src/open/towngen.js'; s=open(p).read()
s=s.replace("import { poolMesh } from './pools.js';","import { poolMesh } from './pools.js';\nimport { hoursFor } from '../world/hours.js';",1)
s=s.replace("import { containerGeo,","import { railGeo, containerGeo,",1) if "import { containerGeo," in s else s
old="    else if (q.t === 'lamp') {"
new="""    else if (q.t === 'rail') { const len = q.along ? q.w : q.d;
      put(geoPart(railGeo(len, q.h, q.gate), q.col, { mat: 'metal', ink: 0.004 }, () => boxHull(len, q.h, 0.06)), q.y).rotation.y = q.along ? 0 : Math.PI / 2;
      solidBox(); }
    else if (q.t === 'lamp') {"""
assert old in s; s=s.replace(old,new,1)
old="seed: childSeed(world, `pad:${piece.name}:${Math.round(piece.x)},${Math.round(piece.z)}`) }) };"
new="seed: childSeed(world, `pad:${piece.name}:${Math.round(piece.x)},${Math.round(piece.z)}`), guard: guardOf(piece.name) }) };"
assert old in s; s=s.replace(old,new,1)
old="  const PADS = new Map();"
new="""  // how much a place keeps its front shut: a yard of goods or machines (works) or a night watch on what it holds; a place
  // that wants the public in shows its front (hours.js: its kind and its watch)
  const guardOf = name => { const h = hoursFor(name); return !h ? 0.5 : (h.kind === 'works' ? 0.6 : 0) + (h.watch ? 0.3 : 0); };
  const PADS = new Map();"""
assert old in s; s=s.replace(old,new,1)
open(p,'w').write(s); print('ok')
