// Plan 21 C1: the civic face of every kit A type, checked in node (no browser, no game).
//   For each type (world/kits/public.js): plan its building, build its face (world/civicface.js) and check
//   - a name board over the street door, facing the street, its main line's letters at least 0.15 m (read at 30 m),
//     the scripts its owner and year would use;
//   - nothing solid in the door's way (porch columns, gate posts, the letter box, the meter cabinet);
//   - the blind test: no two types share all of band colour, porch, mark and board look.
//   node tests/civic-face.mjs        exit 1 on any failure
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined, set: () => true });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
const THREE = await import('three');
const { planBuildingSteps, streetDoors } = await import('../src/world/kits/buildings.js');
const { PUBLIC, publicSize } = await import('../src/world/kits/public.js');
const { FACE, faceOf, buildFace } = await import('../src/world/civicface.js');
const { toSeed, childSeed } = await import('../src/world/seed.js');

const run = gen => { let r; while (!(r = gen.next()).done); return r.value; };
const fails = [], fail = m => fails.push(m), world = toSeed('n1m21n'), sigs = new Map(), rows = [];
for (const name of Object.keys(PUBLIC)) {
  if (!FACE[name]) { fail(`${name}: no face`); continue; }
  const { W, D } = publicSize(name, 40, 30);
  const b = run(planBuildingSteps(childSeed(world, 'face:' + name), { kind: 'public', program: name, unitW: W, D }));
  const g = buildFace(name, b), F = faceOf(name); g.updateMatrixWorld(true);
  const [dx, , dz] = streetDoors(b)[0];
  const nb = g.getObjectByName('nameboard');
  if (!nb) { fail(`${name}: no name board`); continue; }
  const bw = nb.geometry.parameters.width, bh = nb.geometry.parameters.height, lines = nb.userData.lines;
  // the main line as the board draws it (signs.js board): its share of 0.8 h, the font at 0.62 / 0.72 of it, shrunk to fit 0.9 w
  const lh = 0.8 * bh * 1.25 / (1.25 + lines.length - 1), [lang, text] = lines[0];
  let fs = lh * (lang === 'en' ? 0.62 : 0.72); const wide = text.length * fs * (lang === 'en' ? 0.72 : 0.55); if (wide > 0.9 * bw) fs *= 0.9 * bw / wide;
  const cap = fs * 0.72;
  if (cap < 0.15) fail(`${name}: main letters ${cap.toFixed(2)} m, under 0.15 (unread at 30 m)`);
  if (Math.abs(nb.position.x - dx) > 0.5) fail(`${name}: board ${Math.abs(nb.position.x - dx).toFixed(1)} m off the door`);
  if (nb.position.z < b.z1) fail(`${name}: board behind the front`);
  if (F.porch === 'canopy' && nb.position.y - bh / 2 < Math.min(b.FH - 0.35, 3.1) + 0.06) fail(`${name}: board under its canopy`);
  if (lines.map(l => l[0]).join() !== F.scripts.join()) fail(`${name}: board scripts ${lines.map(l => l[0])} not ${F.scripts}`);
  // the door's way: 1.2 m wide, 2.1 high, from the wall 2.5 m out
  const way = new THREE.Box3(new THREE.Vector3(dx - 0.6, 0.05, Math.max(dz, b.z1) + 0.15), new THREE.Vector3(dx + 0.6, 2.1, Math.max(dz, b.z1) + 2.5)), bb = new THREE.Box3();
  g.traverse(o => { if (!o.isMesh) return; for (let p = o; p; p = p.parent) if (p.userData.phys === 'none') return; bb.setFromObject(o); if (bb.intersectsBox(way)) fail(`${name}: a solid part in the door's way`); });
  const sig = [F.band, F.porch, F.mark, F.look].join('|');
  if (sigs.has(sig)) fail(`${name}: looks like ${sigs.get(sig)} (${sig})`); sigs.set(sig, name);
  rows.push(`${name.padEnd(19)} ${F.look.padEnd(9)} ${F.porch.padEnd(8)} ${F.mark.padEnd(10)} ${F.band} letters ${cap.toFixed(2)} m  ${lines.map(l => l[0]).join('+')}`);
}
console.log(rows.join('\n'));
if (fails.length) { console.log('\nFAIL\n' + fails.join('\n')); process.exit(1); }
console.log(`\nPASS civic face: ${rows.length} types, each signed, each door clear, no two alike`);
