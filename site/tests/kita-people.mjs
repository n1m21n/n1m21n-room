// Plan 21 B4: kit A buildings have people inside, checked in node (no browser, no game).
//   For each kit A type (world/kits/public.js): plan the building, build its entry floor as the interiors runtime does,
//   read the occupancy frame towngen hands to S5 (floorFrame: rooms, doorways, a street door; floorUse: what to use),
//   then run the live building (world/occupancy.js) from 08:00 to 23:00 on a weekday at 4 steps a second. A type passes
//   with a street door, staff on duty while it is open, visitors who arrive, use something and leave (if it shuts by 23:00), nobody stuck
//   five sim-minutes, and no visitor still inside 45 sim-minutes after it shuts.
//   node tests/kita-people.mjs        exit 1 on any failure
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined, set: () => true });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
const THREE = await import('three');
const { planBuildingSteps, floorInsideSteps } = await import('../src/world/kits/buildings.js');
const { PUBLIC, publicSize } = await import('../src/world/kits/public.js');
const { floorUse, floorFrame } = await import('../src/open/towngen.js');
const { makeOccupancy, frameOf } = await import('../src/world/occupancy.js');
const { makeTownPlan, agentsHold } = await import('../src/world/townplan.js');
const { toSeed, childSeed } = await import('../src/world/seed.js');

const run = gen => { let r; while (!(r = gen.next()).done); return r.value; };
const fails = [], fail = m => fails.length < 40 ? fails.push(m) : fails.length++;
// places whose callers are the town's agents (occupancy BY_AGENTS) get a few while they are open, none when shut
const world = toSeed('n1m21n'), rows = [];
const occ = makeOccupancy({ plan: makeTownPlan(1), seed: 1, agentsIn: (f, t) => occ.stateAt(f, t).open ? 6 : 0 });
const DAY = 1440;                                          // Tuesday in occupancy's week (its own test runs the post office here)
for (const name of Object.keys(PUBLIC)) {
  const { W, D } = publicSize(name, 40, 30);
  const b = run(planBuildingSteps(childSeed(world, 'use:' + name), { kind: 'public', program: name, unitW: W, D }));
  const fac = { id: 'test:' + name, type: name, name }, g = run(floorInsideSteps(b, 0, { detail: false }));
  const fr = floorFrame(g, b, 0), uses = floorUse(g, fac);
  const street = fr.portals.filter(p => p.a === 'street' || p.b === 'street').length;
  if (!street) { fail(`${name}: no street door`); continue; }
  const lonely = fr.rooms.filter(r => !fr.portals.some(p => p.a === r.space || p.b === r.space)).length;
  g.updateMatrixWorld(true); const seats = [];                       // as publicInsideSteps hands them to S5 (occUses)
  g.traverse(o => { for (const u of o.userData?.use || []) if (u.kind === 'sit' && o !== g) { const p = new THREE.Vector3(u.x || 0, u.y || 0, u.z || 0).applyMatrix4(o.matrixWorld); seats.push({ kind: 'sit', x: p.x, y: p.y, z: p.z, face: u.face || 0 }); } });
  const frame = frameOf({ rooms: fr.rooms, portals: fr.portals }, { uses: [...uses, ...seats] });
  // a kit for a place the agents never founded has no roster in this town (plan 32): nothing to staff
  if (agentsHold(name) && !occ.facs.some(q => q.type === name)) { console.log(`${name.padEnd(28)} not founded by the agents: skipped`); continue; }
  const f = { ...(occ.facs.find(q => q.type === name) || { id: 'x:' + name, type: name, name }) };
  let live; try { live = occ.live(f, frame, { cap: 40, t0: DAY + 8 * 60, seed: 1 }); } catch (e) { fail(`${name}: live failed (${e.message})`); continue; }
  const dt = 0.25; let shutAt = null, endOpen = false, staffIn = 0, visMax = 0, used = 0, maxStill = 0, late = 0, open = 0;
  for (let t = DAY + 8 * 60; t < DAY + 23 * 60; t += dt) {
    live.step(dt, t);
    const m = t % DAY, st = occ.stateAt(f, t), A = live.agents;
    const staff = A.filter(a => a.role !== 'visitor').length, vis = A.filter(a => a.role === 'visitor').length;
    if (st?.open && m > 10 * 60 && m < 16 * 60) { open++; staffIn = Math.max(staffIn, staff); }
    visMax = Math.max(visMax, vis); used = Math.max(used, A.filter(a => a.state === 'use').length);
    for (const a of A) maxStill = Math.max(maxStill, a.still || 0);
    endOpen = !!st?.open;
    // at this step size a body walks 1.25 m a sim-minute, so a long building takes most of an hour to empty
    if (st && !st.open) shutAt ??= t; else shutAt = null;
    if (shutAt != null && t - shutAt >= 45) late = Math.max(late, vis);
  }
  const s = live.stats;
  if (open && staffIn < 1) fail(`${name}: no staff while open`);
  if (open && s.arrived < 3) fail(`${name}: only ${s.arrived} visitors in a working day`);
  if (!endOpen && s.left < s.arrived - 3) fail(`${name}: ${s.arrived} arrived, ${s.left} left`);
  if (open && used < 1) fail(`${name}: nobody ever used anything`);
  if (maxStill >= 5) fail(`${name}: someone stuck ${maxStill.toFixed(1)} sim-min`);
  if (late) fail(`${name}: ${late} visitors still inside 45 min after closing`);
  rows.push(`${name.padEnd(26)} rooms ${String(fr.rooms.length).padStart(2)} doors ${String(fr.portals.length).padStart(2)} (street ${street}${lonely ? ', ' + lonely + ' sealed' : ''})  uses ${String(uses.length).padStart(3)} + ${seats.length} seats  staff ${staffIn}  visitors ${s.arrived} in / ${s.left} out, ${visMax} at once, ${used} using  still ${maxStill.toFixed(1)}  ghosted ${s.ghosted}`);
  g.traverse(o => o.geometry?.dispose());
}
console.log(rows.join('\n'));
if (fails.length) { console.log(`\nFAIL ${fails.length}:\n  ` + fails.join('\n  ')); process.exit(1); }
console.log(`PASS: ${rows.length} kit A types`);
