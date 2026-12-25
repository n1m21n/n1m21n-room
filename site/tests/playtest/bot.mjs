// The playtest bot: plays the real game in headless Chrome (SwiftShader colour WebGL in the cloud, the GPU on a Mac) on
// the manual clock, the way a player would and the way a player can't keep up: every building in and out, walls hit at
// a sprint, on a bike and in a car, the edges of the map, every hour and the rain, keys mashed, pause and resume. Every
// few frames it checks the invariants in probe.js (him or anyone inside a solid, under a floor, floating, stuck, NaN,
// rain heard indoors, an interior empty when the sim says it is busy, vehicles missing, riders off their bikes, console
// errors, hitches) and keeps a colour still of the first time each problem shows.
//
//   node tests/playtest/bot.mjs [--journeys=teleports,buildings,walls,rides,edges,spam,hours,show] [--seed=1] [--shard=0/3]
//                               [--only=<building name>] [--max=<buildings>] [--rain=1] [--run=<name>]
//   node tests/playtest/report.mjs [--run=<name>]       -> PLAYTEST_REPORT.md from every shard of a run
//
// In the cloud: CHROME=<a linux chromium> (tools/playtest-chrome.sh fetches one from npm). Output:
// build-cache/review/playtest/<run>/<journeys>-<shard>.json and stills/*.jpg.
import fs from 'node:fs';
import path from 'node:path';
import { boot, settle, SPAWN } from '../play/lib.mjs';
import { arg, run as runMain, ROOT } from '../lib/harness.mjs';
import { installProbe } from './probe.js';

const RUN = arg('run') || 'latest', SEED = +(arg('seed') || 1), [SH, NSH] = (arg('shard') || '0/1').split('/').map(Number);
const JOURNEYS = (arg('journeys') || 'teleports,buildings,walls,rides,edges,spam,hours,show').split(',');
const ONLY = arg('only'), ONLYL = ONLY ? ONLY.split(ONLY.includes('|') ? '|' : ',') : [], MAX = +(arg('max') || 1e9), RAIN = +(arg('rain') || 0), HOUR = +(arg('hour') || 11);
export const DIR = path.resolve(ROOT, '../build-cache/review/playtest', RUN);
const STILLS = path.join(DIR, 'stills'); fs.mkdirSync(STILLS, { recursive: true });
const TAG = `${JOURNEYS.join('+')}-${SH}of${NSH}${RAIN ? '-rain' : ''}-h${HOUR}`;
const slug = s => String(s).replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, 60);
const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ---- findings: one row per problem (kind + where), its first sighting with a still, the steps there and a count ----
const clock = h => `${Math.floor(h)}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
const findings = new Map(), coverage = { teleports: [], buildings: [], walls: [], rides: [], edges: [], spam: [], hours: [], show: [], surfaces: {}, errors: 0 };
let still = 0;
function base(J, target) { return `node tests/playtest/bot.mjs --journeys=${J}${target && J === 'buildings' ? ` --only="${target}"` : ''} --seed=${SEED}${RAIN ? ' --rain=1' : ''}${HOUR !== 11 ? ' --hour=' + HOUR : ''}`; }

run();
function run() { runMain(main); }

async function main() {
  const t0 = Date.now();
  const { page, errors, done } = await boot('playtest-' + TAG, { hour: HOUR, query: `${RAIN ? '&rain=1' : '&rain=0'}&seed=${SEED}&boxes=1` });
  await page.evaluate(`(${installProbe})()`);
  await page.evaluate(h => { window.world.__hour = h; }, HOUR);
  await page.keyboard.press('KeyW');               // the sound starts on a first key, as for a player (a lone Shift does not count as one)
  if ((await page.evaluate(() => window.world.audio.report().state)) !== 'running') console.log('  no sound in this browser: what is heard is not checked');
  const B = { page, errors, errN: 0, t0, ctxOf: { rain: RAIN } };
  // a browser dialog (alert/confirm) freezes the game for a player: file it and close it
  page.on('dialog', d => { const sig = `dialog|${d.message().slice(0, 80)}`; const f = findings.get(sig); if (f) f.count++; else findings.set(sig, { sig, kind: 'browser-dialog', sev: 2, msg: `a ${d.type()} popped up: "${d.message().slice(0, 160)}"`, target: B.where || '', journey: B.J || '', count: 1, seed: SEED, steps: [...(B.lastSteps || [])] }); d.dismiss().catch(() => {}); });
  // a page call that never returns is a frozen game: give each 45 s
  // a page call that never returns is a frozen game: after 20 s pause the page's script and keep where it hangs
  const cdp = await page.target().createCDPSession();
  if (process.env.PT_TRACE) await cdp.send('Debugger.enable');   // enabled up front: a busy page cannot enable it later
  B.stack = async () => {
    await cdp.send('Debugger.enable');
    const got = new Promise(ok => cdp.once('Debugger.paused', e => ok(e.callFrames.slice(0, 12).map(f => `${f.functionName || '(anon)'} ${(f.url || '').replace(/^.*\/src\//, 'src/').replace(/\?.*$/, '')}:${f.location.lineNumber + 1}`))));
    await cdp.send('Debugger.pause');
    console.log('  pause sent'); const st = await Promise.race([got, new Promise(ok => setTimeout(() => ok(['(no stack)']), 15000))]);
    await cdp.send('Debugger.resume').catch(() => {}); if (!process.env.PT_TRACE) await cdp.send('Debugger.disable').catch(() => {});
    return st;
  };
  B.ev = (fn, arg) => { let tm; const p = page.evaluate(fn, arg).finally(() => clearTimeout(tm)); return Promise.race([p, new Promise((_, no) => { tm = setTimeout(async () => { let st = []; try { st = await B.stack(); } catch (e) { st = ['stack failed: ' + e.message]; } const err = new Error('page froze: no answer in 45 s'); err.stack2 = st; no(err); }, 45000); })]); };
  // PT_TRACE: profile each mash step; a slow one keeps the functions that took the time
  B.prof = async run => { if (!process.env.PT_TRACE) return [await run(), null];
    await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 1000 }); await cdp.send('Profiler.start');
    const out = await run(); const { profile } = await cdp.send('Profiler.stop');
    const self = new Map(), dt = (profile.endTime - profile.startTime) / 1000 / Math.max(1, profile.samples.length), byId = new Map(profile.nodes.map(n => [n.id, n]));
    const parent = new Map(); for (const n of profile.nodes) for (const c of n.children || []) parent.set(c, n.id);
    const ours = id => { let k = id, chain = []; while (k != null) { const f = byId.get(k).callFrame; if (/\/src\//.test(f.url)) chain.push(`${f.functionName || '(anon)'} ${f.url.replace(/^.*\/src\//, 'src/').replace(/\?.*$/, '')}:${f.lineNumber + 1}`); if (chain.length >= 3) break; k = parent.get(k); } return chain.join(' < ') || '(no src frame)'; };
    for (const id of profile.samples) { const n = { callFrame: { functionName: ours(id), url: '', lineNumber: -1 } }, f = n.callFrame, k = `${f.functionName || '(anon)'} ${f.url.replace(/^.*\/src\//, 'src/').replace(/\?.*$/, '')}:${f.lineNumber + 1}`; self.set(k, (self.get(k) || 0) + dt); }
    return [out, [...self].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => `${Math.round(v)} ms ${k}`)]; };

  // record what a step found; take a still the first time a problem shows
  B.note = async (J, target, steps, res, extra = {}) => {
    const fresh = [];
    for (const i of res.issues || res) {
      const sig = `${i.kind}|${target}|${i.key}`;
      const f = findings.get(sig);
      if (f) { f.count++; continue; }
      const row = { sig, kind: i.kind, sev: i.sev, msg: i.msg, target, journey: J, at: i.at, count: 1, seed: SEED, rain: RAIN, hour: B.hour ?? HOUR, steps: [...steps], cmd: base(J, target), ...extra };
      findings.set(sig, row); fresh.push(row);
    }
    if (fresh.length) { const name = `${slug(J)}-${slug(target)}-${slug(fresh[0].kind)}-${++still}`; await B.shot(name, fresh.find(r => r.at && r.kind.startsWith('npc') || r.kind.startsWith('walker'))?.at); for (const r of fresh) r.still = `stills/${name}.jpg`; }
    // console errors since the last look
    if (errors.length > B.errN) { for (const e of errors.slice(B.errN)) { const sig = `console-error|${e.slice(0, 90)}`; const f = findings.get(sig); if (f) f.count++; else findings.set(sig, { sig, kind: 'console-error', sev: 2, msg: e, target, journey: J, count: 1, seed: SEED, steps: [...steps], cmd: base(J, target) }); } B.errN = errors.length; coverage.errors = errors.length; }
    return fresh;
  };
  // a drawn colour still: the game's own camera, or (for something else's problem) a camera 5 m off looking at it
  B.shot = async (name, at = null) => {
    await page.evaluate(at => { const W = window.world, T = W.THREE;
      if (at) { const p = window.__pt.heroPos(), d = new T.Vector3(p.x - at[0], 0, p.z - at[2]); if (d.length() < 0.5) d.set(1, 0, 1); d.normalize();
        const eye = new T.Vector3(at[0] + d.x * 4.5, at[1] + 2.4, at[2] + d.z * 4.5), aim = new T.Vector3(at[0], at[1] + 0.9, at[2]);
        W.preRender = () => { W.camera.position.copy(eye); W.camera.lookAt(aim); W.camera.updateMatrixWorld(); }; }
      W.step(2, 1 / 30, true); W.preRender = null; }, at);
    await page.screenshot({ path: path.join(STILLS, name + '.jpg'), type: 'jpeg', quality: 72 });
  };
  // a still of the room, not of the back of his head: from eye height at his spot, looking along the longest clear line
  // (16 rays against the box world), the way a player turns the camera to take a place in
  B.room = async name => {
    await page.evaluate(() => { const W = window.world, T = W.THREE, S = W.solids3d, p = window.__pt.heroPos(); let best = null;
      const o = new T.Vector3(p.x, p.y + 1.6, p.z);
      for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, d = new T.Vector3(Math.sin(a), 0, Math.cos(a)), h = S.ray(o, d, 25), t = h ? h.t : 25; if (!best || t > best.t) best = { t, d }; }
      const eye = o.clone().addScaledVector(best.d, -0.4), aim = o.clone().addScaledVector(best.d, 6).add(new T.Vector3(0, -0.7, 0));
      W.preRender = () => { W.camera.position.copy(eye); W.camera.lookAt(aim); W.camera.updateMatrixWorld(); };
      const hv = W.hero.visible; W.hero.visible = false; W.step(2, 1 / 30, true); W.preRender = null; W.__heroVis = hv; });
    await page.screenshot({ path: path.join(STILLS, name + '.jpg'), type: 'jpeg', quality: 72 });
    await page.evaluate(() => { window.world.hero.visible = window.world.__heroVis ?? true; });
  };
  B.go = async (x, z, yaw) => { await page.evaluate((x, z, yaw) => window.world.teleport(x, z, yaw ?? window.world.cam.yaw), x, z, yaw); await settle(page); await page.evaluate(() => { const W = window.world; for (let k = 0; k < 900 && (W.pending() > 0 || W.fading); k += 10) W.step(10, 1 / 30, false); W.step(20, 1 / 30, false); }); };   // and until the chunks round him are at full detail, as a player's would be
  B.drive = o => page.evaluate(o => window.__pt.drive(o), { ctx: B.ctxOf, ...o });
  // where a player stands to look at a place: 8 m out from its street door (the spot as given when it has none built)
  B.front = async (name, x, z) => {
    await B.go(x, z, 0.6); let site = null;
    for (let k = 0; k < 12 && !site; k++) {
      site = await page.evaluate(([n, x, z]) => { const L = window.world.sites().filter(s => s.name === n).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)); return L[0] && Math.hypot(L[0].x - x, L[0].z - z) < 80 ? L[0] : null; }, [name, x, z]);
      if (!site) await page.evaluate(() => window.world.step(15, 1 / 30, false));
    }
    if (!site) return [x, z, 0.6];
    const [dx, dz] = site.door; return [dx - -Math.sin(site.yaw) * 8, dz - -Math.cos(site.yaw) * 8, site.yaw];
  };

  B.start = await page.evaluate(() => [window.world.H.pos.x, window.world.H.pos.z]);   // the start street, before any journey moves him
  const J = { teleports, buildings, walls, rides, edges, spam, hours, show, streetdiag, atdiag };
  for (const name of JOURNEYS) {
    if (!J[name]) { console.log('no journey', name); continue; }
    const t = Date.now(); console.log(`\n== ${name}`);
    try { await J[name](B); } catch (e) { console.log('journey failed', name, e.message); findings.set('bot|' + name, { sig: 'bot|' + name, kind: 'bot-error', sev: 4, msg: String(e.message).slice(0, 300), journey: name, target: '', count: 1, steps: [] }); }
    console.log(`   ${name}: ${Math.round((Date.now() - t) / 1000)} s`);
    await save(page, t0).catch(() => {});            // keep each journey's results even if a later one hangs
  }
  const out = await save(page, t0);
  console.log(`\nplaytest ${TAG}: ${findings.size} findings in ${out.secs} s -> ${path.relative(process.cwd(), path.join(DIR, TAG + '.json'))}`);
  errors.length = 0;                                // already filed as findings, not a gate failure
  await done(); return 0;
}

// the shard's file, written after every building too, so a box that restarts mid-run keeps what it found (--resume
// picks up from it: its findings and coverage, and the buildings already done are skipped)
let GL = null, PRIOR = 0;
async function save(page, t0) {
  GL ??= await page.evaluate(() => { const g = window.world.renderer.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : '?'; }).catch(() => '?');
  const out = { tag: TAG, run: RUN, seed: SEED, rain: RAIN, hour: HOUR, journeys: JOURNEYS, shard: [SH, NSH], secs: PRIOR + Math.round((Date.now() - t0) / 1000), when: new Date().toISOString(),
    gl: GL, findings: [...findings.values()], coverage };
  fs.writeFileSync(path.join(DIR, TAG + '.json'), JSON.stringify(out, null, 1));
  return out;
}
if (arg('resume') && fs.existsSync(path.join(DIR, TAG + '.json'))) {
  const o = JSON.parse(fs.readFileSync(path.join(DIR, TAG + '.json'), 'utf8'));
  for (const f of o.findings) findings.set(f.sig, f); Object.assign(coverage, o.coverage); coverage.buildings = coverage.buildings.filter(c => c.done); PRIOR = o.secs || 0;
  console.log(`resuming: ${findings.size} findings, ${coverage.buildings.length} buildings done`);
}
const LEGS = +(arg('legs') || 7), WALLS = +(arg('walls') || 8);

// ---- teleports: every facility's front, and houses round the town, as the map sends him there ----
async function teleports(B) {
  const { page } = B, HOUSES = +(arg('houses') || 40), R = rng(SEED * 17);
  const all = await page.evaluate(() => window.world.town.facilities.map(f => ({ name: f.name, x: f.x, z: f.z })));
  const lots = await page.evaluate(() => window.world.town.lotsAll().filter(L => window.world.town.lotFront(L)).map(L => ({ name: 'house', x: L.x, z: L.z })));
  for (let i = lots.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [lots[i], lots[j]] = [lots[j], lots[i]]; }
  const marks = [...(ONLY ? all.filter(f => ONLYL.includes(f.name)) : all), ...(ONLY ? [] : lots.slice(0, HOUSES))].filter((_, i) => i % NSH === SH).slice(0, MAX);
  console.log(`${marks.length} landings in this shard`);
  const shown = new Set();
  for (const [i, m] of marks.entries()) {
    const target = `${m.name} at ${m.x.toFixed(0)},${m.z.toFixed(0)}`, steps = [`boot at ${HOUR}:00, seed ${SEED}`, `open the map, mark the ${target}, teleport`];
    const landed = await B.ev(m => { const W = window.world; W.landed = null; W.setMark(m.x, m.z); W.goMark(); for (let k = 0; k < 600 && W.landing; k++) W.step(1, 1 / 30, false); W.step(6, 1 / 30, false); return W.landed; }, m);
    if (!landed?.spot) { await B.note('teleports', target, steps, [{ kind: 'teleport-failed', sev: 1, msg: `no landing at the ${target}`, at: [m.x, 0, m.z], key: 'none' }]); coverage.teleports.push({ target, ok: false }); continue; }
    const { spot, at: door, o } = landed, p = await page.evaluate(() => window.__pt.hero()), at = [p.x, p.y, p.z];
    const out = (p.x - door[0]) * o[0] + (p.z - door[1]) * o[1], far = Math.hypot(p.x - door[0], p.z - door[1]);
    const chk = await page.evaluate(() => ({ iss: window.__pt.check({}), ind: window.__pt.indoors() }));
    const bad = chk.iss.filter(x => /^hero|^camera/.test(x.kind));
    if (chk.ind) bad.push({ kind: 'landed-indoors', sev: 2, msg: `teleport to the ${target} landed him indoors (${chk.ind.facility || chk.ind.site || chk.ind.how})`, at, key: 'indoors' });
    if (out < 0.5 || far > 16 || spot.lat == null) bad.push({ kind: 'landed-off-the-door', sev: 2, msg: `teleport to the ${target} landed him ${far.toFixed(1)} m from its door, ${out.toFixed(1)} m out in front`, at, key: 'door' });
    else if (!spot.clear) bad.push({ kind: 'door-not-in-sight', sev: 3, msg: `teleport to the ${target}: something stands between him and its door`, at, key: 'sight' });
    const first = !shown.has(m.name); shown.add(m.name);
    if (first) await B.shot(`land-${slug(m.name)}`);
    // he can walk off the spot (not boxed in)
    let w = await B.drive({ n: 30, keys: ['KeyS'] }); if (w.moved < 0.3) w = await B.drive({ n: 30, keys: ['KeyA'] });
    if (w.moved < 0.3) bad.push({ kind: 'landed-boxed-in', sev: 2, msg: `teleport to the ${target}: he could not walk off the spot`, at, key: 'boxed' });
    await B.note('teleports', target, steps, bad);
    coverage.teleports.push({ target, ok: !bad.length, far: +far.toFixed(1), secs: landed.t, still: first ? `stills/land-${slug(m.name)}.jpg` : null });
    if (bad.length || i % 20 === 0) console.log(`  ${i + 1}/${marks.length} ${target}: ${bad.length ? bad.map(b => b.kind).join(',') : 'ok'} (${far.toFixed(1)} m from the door)`);
    if (i % 10 === 9) await save(page, B.t0);
  }
  const n = coverage.teleports.length; console.log(`  ${coverage.teleports.filter(t => t.ok).length}/${n} landings clean`);
}

// ---- buildings: every walk-in, through its door, round its rooms, back out, then its walls hit from outside ----
async function buildings(B) {
  const { page } = B;
  let list = await page.evaluate(() => window.world.walkins());
  list = list.filter((f, i) => ONLY ? ONLYL.includes(f.name) : i % NSH === SH).filter(f => !coverage.buildings.some(c => c.name === f.name && c.done)).slice(0, MAX);
  console.log(`${list.length} buildings in this shard`);
  for (const f of list) {
    const R = rng(SEED ^ hash(f.name)), steps = [`boot the town at ${HOUR}:00${RAIN ? ' in rain' : ''}, seed ${SEED}`, `teleport to ${f.name} (${f.x.toFixed(0)}, ${f.z.toFixed(0)})`];
    const cov = { name: f.name, open: f.open, found: false, entered: false, how: null, people: null, expect: null, out: false, walls: 0, through: 0, rooms: [] };
    coverage.buildings.push(cov);
    try {
      await B.go(f.x, f.z + 6);
      // the site's door: wait for the town to build it near him
      let site = null;
      for (let k = 0; k < 20 && !site; k++) {
        site = await page.evaluate(f => { const L = window.world.sites().filter(s => s.name === f.name).sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z)); return L[0] && Math.hypot(L[0].x - f.x, L[0].z - f.z) < 80 ? L[0] : null; }, f);
        if (!site) await page.evaluate(() => window.world.step(15, 1 / 30, false));
      }
      if (!site) { cov.note = 'no door site built near it'; console.log(`  ${f.name}: no site`); continue; }
      cov.found = true; cov.open = site.open;
      const fx = -Math.sin(site.yaw), fz = -Math.cos(site.yaw), [dx, dz] = site.door;
      // 1. walk up to the door and in, as a player does: from 4 m out, W held, facing it
      steps.push(`stand 4 m in front of the door, facing it`); await B.go(dx - fx * 4, dz - fz * 4, site.yaw);
      await B.note('buildings', f.name, steps, await B.drive({ n: 15, keys: [] }));
      steps.push(`hold W towards the door for up to 8 s`);
      let r = await B.drive({ n: 240, keys: ['KeyW'], aim: [dx + fx * 3, dz + fz * 3], stopIn: true });
      await B.note('buildings', f.name, steps, r);
      if (!r.ind && !r.end.inside) { steps.push('press E at the door'); await page.evaluate(() => window.world.key('KeyE')); r = await B.drive({ n: 90, keys: ['KeyW'], yaw: site.yaw, stopIn: true }); await B.note('buildings', f.name, steps, r); if (r.ind || r.end.inside) cov.how = 'E'; }
      else cov.how = 'walked';
      cov.entered = !!(r.ind || r.end.inside);
      if (!cov.entered && site.open) {
        const row = { kind: 'door-wont-let-in', sev: 2, msg: `the ${f.name} is open but walking through its door (and pressing E) did not take him inside (${r.stuck ? 'stuck at the door' : 'moved ' + r.moved + ' m'})`, at: [r.end.x, r.end.y, r.end.z], key: 'door' };
        await B.note('buildings', f.name, steps, [row]);
      }
      if (cov.entered) {
        // 2. round the inside: turns, sprints, jumps, a crawl; then wait for the place's people and look at them
        steps.push('inside: wander for 10 s (turns, sprints, jumps)');
        for (let leg = 0; leg < LEGS; leg++) {
          const yaw = R() * Math.PI * 2, keys = ['KeyW', ...(R() < 0.35 ? ['ShiftLeft'] : [])], tap = R() < 0.3 ? { 10: 'Space' } : R() < 0.1 ? { 5: 'KeyC', 40: 'KeyC' } : null;
          r = await B.drive({ n: 45, keys, yaw, tap, hitch: R() < 0.2 });
          await B.note('buildings', f.name, [...steps, `leg ${leg + 1}: heading ${(yaw * 57.3).toFixed(0)}°, ${keys.join('+')}${tap ? ' tap ' + Object.values(tap).join(',') : ''}`], r);
          if (r.stuck >= 150) await B.note('buildings', f.name, steps, [{ kind: 'hero-stuck', sev: 2, msg: `inside the ${f.name} he could not move for ${(r.stuck / 30).toFixed(1)} s with W held`, at: [r.end.x, r.end.y, r.end.z], key: 'inside' }]);
          if (r.ind?.space) cov.rooms.includes(r.ind.space) || cov.rooms.push(r.ind.space);
        }
        await page.evaluate(() => window.world.step(60, 1 / 30, false));
        const P = await page.evaluate(() => window.__pt.building());
        if (P) { cov.people = P.people + P.seated; cov.expect = P.expect;
          const want = P.expect ? (P.expect.staff || 0) + (P.expect.visitors || 0) : 0;
          if (P.inRoom && want >= 3 && cov.people === 0) await B.note('buildings', f.name, steps, [{ kind: 'empty-interior', sev: 2, msg: `the ${f.name} is empty at ${B.hour ?? HOUR}:00 though the sim has ${P.expect.staff} staff and ${P.expect.visitors} visitors there`, at: [r.end.x, r.end.y, r.end.z], key: 'people' }]);
          if (P.clipped?.n) await B.note('buildings', f.name, steps, [{ kind: 'npc-in-solid', sev: 3, msg: `${P.clipped.n} of ${P.clipped.of} people inside the ${f.name} stand where a body does not fit ${JSON.stringify(P.clipped.who || [])}`, at: [r.end.x, r.end.y, r.end.z], key: 'clipped' }]);
          if (P.overlaps?.n > 2) await B.note('buildings', f.name, steps, [{ kind: 'npc-overlap', sev: 3, msg: `${P.overlaps.n} pairs of people inside the ${f.name} stand inside each other`, at: [r.end.x, r.end.y, r.end.z], key: 'overlap' }]);
        } else if (cov.how === 'walked') cov.people = await page.evaluate(() => window.world.occupancy?.live?.agents?.length ?? null);
        await B.shot(`look-inside-${slug(f.name)}`); await B.room(`room-${slug(f.name)}`); cov.room = `stills/room-${slug(f.name)}.jpg`;
        cov.still = `stills/look-inside-${slug(f.name)}.jpg`;
        // 3. back out: steer for the door
        steps.push('walk back out to the door');
        if (cov.how === 'E' || r.end.inside) { await page.evaluate(() => window.world.key('KeyQ')); await page.evaluate(() => window.world.key('KeyE')); }
        r = await B.drive({ n: 360, keys: ['KeyW'], aim: [dx - fx * 2, dz - fz * 2], stopAt: [dx - fx * 2, dz - fz * 2], stopR: 1.2 });
        await B.note('buildings', f.name, steps, r);
        // a player who is stopped by a bench turns and goes round it: sidestep a few times (alternating sides, widening) before the
        // way out is called lost; only a place he cannot leave this way is a finding
        for (let k = 0; k < 6 && !(r.stop === 'at' || (!r.ind && !r.end.inside)); k++) {
          const p = await page.evaluate(() => window.__pt.heroPos()), off = (k % 2 ? -1 : 1) * (0.9 + 0.5 * Math.floor(k / 2)),
            yaw = Math.atan2(-(dx - fx * 2 - p.x), -(dz - fz * 2 - p.z)) + off;
          await B.drive({ n: 40, keys: ['KeyW'], yaw });
          r = await B.drive({ n: 150, keys: ['KeyW'], aim: [dx - fx * 2, dz - fz * 2], stopAt: [dx - fx * 2, dz - fz * 2], stopR: 1.2 });
        }
        // still in: a player reads the room and goes round by the corridor, which steering straight cannot. Find a way a body
        // fits (a 0.2 m grid over what is solid at shin to chest height) and walk it; trapped is only when there is none
        for (let k = 0; k < 3 && !(r.stop === 'at' || (!r.ind && !r.end.inside)); k++) {
          const way = await page.evaluate(([gx, gz]) => window.__pt.route(gx, gz), [dx - fx * 2, dz - fz * 2]);
          if (!way) break;
          for (const q of way) { r = await B.drive({ n: 60, keys: ['KeyW'], aim: q, stopAt: q, stopR: 0.35 }); if (!r.ind && !r.end.inside) break; }
        }
        cov.out = r.stop === 'at' || (!r.ind && !r.end.inside);
        if (!cov.out) await B.note('buildings', f.name, steps, [{ kind: 'no-way-out', sev: 3, msg: `steering straight for the ${f.name}'s door from inside, he did not get out in 12 s (${r.stuck ? 'stuck ' + (r.stuck / 30).toFixed(1) + ' s' : 'moved ' + r.moved + ' m'}); a player may get lost or blocked`, at: [r.end.x, r.end.y, r.end.z], key: 'exit' }]);
      }
      // 4. its walls from outside: 8 runs at the middle of the building, each a different way of hitting a wall
      const MODES = ['sprint', 'motorbike', 'sprint-jump', 'hatch', 'walk-hitch', 'crawl', 'sprint', 'sprint-jump'];
      // eight spots round the site's own box (its anchor frame): the four sides' middles and a point a quarter along each,
      // 3.5 m out, facing straight in; none within 2.5 m of a door
      const spots = await page.evaluate(id => { const W = window.world, T = W.THREE, s = [...W.interiors.sites].find(s => s.id === id); if (!s) return [];
        s.anchor.updateWorldMatrix(true, false); const M = s.anchor.matrixWorld, [x0, , z0, x1, , z1] = s.box, out = [];
        const side = [[x0, z0, x1, z0, 0, -1, 'back'], [x1, z0, x1, z1, 1, 0, 'right'], [x1, z1, x0, z1, 0, 1, 'front'], [x0, z1, x0, z0, -1, 0, 'left']];
        for (const [ax, az, bx, bz, nx, nz, name] of side) for (const t of [0.5, 0.22]) {
          const x = ax + (bx - ax) * t, z = az + (bz - az) * t; if (s.doors.some(d => Math.hypot(d[0] - x, d[2] - z) < 2.5)) continue;
          const p = new T.Vector3(x + nx * 3.5, 0, z + nz * 3.5).applyMatrix4(M), q = new T.Vector3(-nx, 0, -nz).transformDirection(M);
          out.push({ x: p.x, z: p.z, yaw: Math.atan2(-q.x, -q.z), name: `${name} wall ${t === 0.5 ? 'middle' : 'quarter'}` }); }
        return out; }, site.id);
      for (const [i, sp] of spots.slice(0, WALLS).entries()) {
        const mode = MODES[i % MODES.length], yaw = sp.yaw;
        const wsteps = [...steps.slice(0, 2), `stand 3.5 m outside the ${f.name}'s ${sp.name}, facing it`, `${mode} into the wall for 3 s${mode.includes('hitch') ? ' with every other frame at 50 ms' : ''}`];
        await B.go(sp.x, sp.z, yaw);
        const pre = await page.evaluate(() => window.__pt.indoors());
        if (pre) continue;                                                   // already under a roof (an arcade, a porch): not a wall test
        // a spot already in something (a neighbour's wall, a fence) is no start: a ride put there is shoved through the wall it was to hit
        if (await page.evaluate((x, z, r) => { const W = window.world, y = W.groundAt(x, z); return !!W.solids3d.pushFlat(x, z, y + 0.35, y + 1.5, r, { x: 0, z: 0 }); }, sp.x, sp.z, mode === 'motorbike' || mode === 'hatch' ? 2.2 : 0.3)) continue;
        if (mode === 'motorbike' || mode === 'hatch') await page.evaluate((k, yaw) => { const W = window.world; const live = W.rideHere(k, yaw); W.ride.v = live.maxV; }, mode, yaw);
        const keys = mode === 'crawl' ? ['KeyW'] : ['KeyW', 'ShiftLeft'], tap = mode === 'sprint-jump' ? { 12: 'Space', 30: 'Space', 50: 'Space' } : mode === 'crawl' ? { 0: 'KeyC' } : null;
        r = await B.drive({ n: 90, keys, yaw, tap, hitch: mode === 'walk-hitch' || mode === 'motorbike', near: [[dx, dz]], every: 3 });
        if (mode === 'crawl') await page.evaluate(() => window.world.key('KeyC'));
        cov.walls++;
        const ind = await page.evaluate(() => { const W = window.world; if (W.ride) { const p = W.ride.live.g.position; return window.__pt.indoors({ x: p.x, y: p.y, z: p.z }); } return window.__pt.indoors(); });
        await B.note('buildings', f.name, wsteps, r);
        if (ind && (ind.how === 'lot' || (ind.how === 'kit' && ind.facility === f.name)) && r.minNear > 2.5) { cov.through++;
          await B.note('buildings', f.name, wsteps, [{ kind: 'through-wall', sev: 1, msg: `${mode} into the ${f.name}'s wall put him inside (${ind.facility || ind.site || ind.how}${ind.space ? ', ' + ind.space : ''}) without passing its door (nearest ${r.minNear} m)`, at: [r.end.x, r.end.y, r.end.z], key: mode }]); }
        await page.evaluate(() => window.world.unride());
      }
      console.log(`  ${f.name}: ${cov.entered ? 'in (' + cov.how + ')' : site.open ? 'NOT in' : 'shut'}${cov.people != null ? ', ' + cov.people + ' people' : ''}${cov.out ? ', out' : ''}, ${cov.walls} wall runs${cov.through ? ', ' + cov.through + ' THROUGH' : ''}`);
      cov.done = true; await save(page, B.t0);
    } catch (e) { cov.error = String(e.message).slice(0, 160); console.log(`  ${f.name}: error ${cov.error}`); }
  }
}

// ---- walls: the street's own walls, posts and pillars, hit on foot and on every ride (ride-walls' targets, fewer) ----
async function walls(B) {
  const { page } = B, R = rng(SEED * 7 + SH);
  const regions = [[SPAWN[0], SPAWN[1] + await page.evaluate(() => window.world.town.dz)], [115, -1560], [-300, -1660], [200, -1700]].filter((_, i) => i % NSH === SH || NSH > 4);
  for (const reg of regions) {
    await B.go(reg[0], reg[1]);
    const T = await page.evaluate(() => {
      const W = window.world, S3 = W.solids3d, F = 16, out = [], tmp = { x: 0, z: 0 };
      for (const [key, S] of S3.sets) { if (key === 'inside') continue;
        for (let k = 0; k < S.n; k++) { const b = S.b, o = k * F; let up = -1; for (let a = 0; a < 3; a++) if (Math.abs(b[o + 4 + a * 3]) > 0.95) up = a; if (up < 0) continue;
          const cx = b[o], cy = b[o + 1], cz = b[o + 2], ey = b[o + 12 + up], g = W.groundAt(cx, cz); if (cy - ey > g + 0.4 || cy + ey < g + 1.4) continue;
          for (let a = 0; a < 3; a++) { if (a === up) continue; const ea = b[o + 12 + a], eo = b[o + 12 + (3 - up - a)]; if (eo < 0.12) continue;
            const sg = k % 2 ? 1 : -1, dx = b[o + 3 + a * 3] * sg, dz = b[o + 5 + a * 3] * sg, sx = cx + dx * (ea + 8), sz = cz + dz * (ea + 8), sy = W.groundAt(sx, sz);
            if (Math.abs(sy - g) > 1 || S3.pushFlat(sx, sz, sy + 0.2, sy + 1.8, 1.2, tmp)) continue;
            const hit = S3.ray({ x: sx, y: g + 1, z: sz }, { x: -dx, y: 0, z: -dz }, 10); if (!hit || Math.abs(hit.t - 8) > 0.3) continue;
            const o2 = 3 - up - a; out.push({ key, k, cx, cz, dx, dz, ea, sx, sz, g, lx: b[o + 3 + o2 * 3], lz: b[o + 5 + o2 * 3], eo, top: cy + ey, name: S.names?.[k] || '' }); } } }
      out.sort((p, q) => ((p.k * 2654435761) >>> 0) % 991 - ((q.k * 2654435761) >>> 0) % 991);
      const seen = new Set(); return out.filter(t => { const id = t.key + t.k; if (seen.has(id)) return false; seen.add(id); return true; }).slice(0, 24); });
    const MODES = ['sprint', 'sprint-jump', 'walk-hitch', 'bicycle', 'scooter', 'motorbike', 'hatch', 'taxi'];
    for (const [i, t] of T.entries()) {
      const mode = MODES[(i + Math.floor(R() * 8)) % MODES.length], yaw = Math.atan2(t.dx, t.dz), target = `${t.key} box ${t.k}${t.name ? ' ' + t.name : ''} at ${t.cx.toFixed(0)},${t.cz.toFixed(0)}`;
      const steps = [`boot at ${HOUR}:00, seed ${SEED}`, `teleport to ${t.sx.toFixed(1)}, ${t.sz.toFixed(1)} facing the ${t.key} box ${t.k} 8 m ahead`, `${mode} into it at full speed for 3 s, then back off with S for 1 s`];
      await B.go(t.sx, t.sz, yaw);
      if (!await page.evaluate(t => { const W = window.world, h = W.solids3d.ray({ x: t.sx, y: t.g + 1, z: t.sz }, { x: -t.dx, y: 0, z: -t.dz }, 10); return !!h && Math.abs(h.t - 8) < 0.6; }, t)) continue;   // the coarse far box it was picked from gave way to the chunk's real walls: not a wall to test
      const ride = !mode.startsWith('sprint') && !mode.startsWith('walk');
      if (ride) await page.evaluate((k, yaw) => { const W = window.world, live = W.rideHere(k, yaw); W.ride.v = live.maxV; }, mode, yaw);
      let r = await B.drive({ n: 90, keys: ride ? ['KeyW'] : ['KeyW', 'ShiftLeft'], yaw, tap: mode === 'sprint-jump' ? { 8: 'Space', 30: 'Space' } : null, hitch: mode === 'walk-hitch' || i % 3 === 0, every: 3, face: t });
      await B.note('walls', target, steps, r);
      if (r.crossed) await B.note('walls', target, steps, [{ kind: ride ? 'ride-through-wall' : 'hero-through-wall', sev: 1, msg: `${mode} at full speed went ${r.crossed} m into or past a ${t.key} solid${t.name ? ' (' + t.name + ')' : ''}`, at: [r.end.x, r.end.y, r.end.z], key: mode }]);
      if (ride) await page.evaluate(() => { const W = window.world; for (let k = 0; k < 90 && W.ride?.stall > 0; k++) W.step(1, 1 / 30, false); });   // a hard crash stalls it for a moment (main.js): back off once it turns over
      r = await B.drive({ n: 30, keys: ['KeyS'], yaw: ride ? undefined : yaw + Math.PI });
      // (a crash bounces it back, maybe up against what is behind: stuck only if forward does not move it either)
      if (r.moved < 0.4 && ride) r = await B.drive({ n: 30, keys: ['KeyW'] });
      if (r.moved < 0.4 && (await page.evaluate(() => !!window.world.ride))) await B.note('walls', target, steps, [{ kind: 'ride-stuck-on-wall', sev: 2, msg: `after hitting a ${t.key} solid on a ${mode}, reversing moved it only ${r.moved} m in 1 s`, at: [r.end.x, r.end.y, r.end.z], key: mode }]);
      await page.evaluate(() => window.world.unride());
      coverage.walls.push({ target, mode }); coverage.surfaces[t.key] = (coverage.surfaces[t.key] || 0) + 1;
    }
    console.log(`  region ${reg.map(v => v.toFixed(0))}: ${T.length} wall targets`);
  }
}

// ---- rides: every kind driven along the roads with random steering, then dismounted; flips, walls, NaN, getting off ----
async function rides(B) {
  const { page } = B, R = rng(SEED * 13 + SH);
  const KINDS = ['bicycle', 'scooter', 'motorbike', 'hatch', 'sedan', 'suv', 'van', 'taxi'].filter((_, i) => i % NSH === SH);
  const dz = await page.evaluate(() => window.world.town.dz);
  for (const kind of KINDS) {
    const steps = [`boot at ${HOUR}:00, seed ${SEED}`, `teleport to the spawn (${SPAWN[0]}, ${SPAWN[1] + dz})`, `get a ${kind} (rideHere) and drive for 25 s: random throttle, steering, brakes, reverse`];
    await B.go(SPAWN[0], SPAWN[1] + dz);
    await page.evaluate(k => window.world.rideHere(k), kind);
    let moved = 0, legs = 0;
    for (let leg = 0; leg < 10; leg++) {
      const keys = [R() < 0.85 ? 'KeyW' : 'KeyS']; if (R() < 0.5) keys.push(R() < 0.5 ? 'KeyA' : 'KeyD'); if (R() < 0.15) keys.push('Space');
      const r = await B.drive({ n: 75, keys, hitch: R() < 0.3 });
      await B.note('rides', kind, [...steps, `leg ${leg + 1}: ${keys.join('+')}`], r); moved += r.moved; legs++;
      if (r.stuck >= 150 && keys[0] === 'KeyW' && !(await page.evaluate(() => window.world.ride))) break;   // thrown off
    }
    // get off with E, as the owner does, and check where it leaves him
    const off = await page.evaluate(() => { const W = window.world; if (W.ride) { W.ride.v = 0; W.step(20, 1 / 30, false); W.key('KeyE'); W.step(90, 1 / 30, false); } return { still: !!W.ride, free: W.bodyFreeHere(), h: window.__pt.hero() }; });
    await B.note('rides', kind, [...steps, 'stop, press E to get off'], await B.drive({ n: 30, keys: [] }));
    if (off.still) await B.note('rides', kind, [...steps, 'stop, press E to get off'], [{ kind: 'cant-dismount', sev: 2, msg: `E did not get him off the ${kind} when stopped`, at: [off.h.x, off.h.y, off.h.z], key: 'E' }]);
    coverage.rides.push({ kind, legs, moved: +moved.toFixed(0), dismounted: !off.still });
    console.log(`  ${kind}: ${legs} legs, ${moved.toFixed(0)} m${off.still ? ', could not get off' : ''}`);
    await page.evaluate(() => window.world.unride());
  }
}

// ---- edges: the corners and far sides of the map, the sea, far outside it ----
async function edges(B) {
  const { page } = B;
  const box = await page.evaluate(() => { const W = window.world, F = W.town.plan.facilities, dz = W.town.dz; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const f of F) { x0 = Math.min(x0, f.x); x1 = Math.max(x1, f.x); z0 = Math.min(z0, f.z + dz); z1 = Math.max(z1, f.z + dz); } return { x0, x1, z0, z1, sea: W.K.SHORE_Z }; });
  const spots = [['north-west corner', box.x0, box.z0], ['north-east corner', box.x1, box.z0], ['south-west corner', box.x0, box.z1], ['south-east corner', box.x1, box.z1],
    ['far west, 2 km out', box.x0 - 2000, (box.z0 + box.z1) / 2], ['far north, 3 km out', (box.x0 + box.x1) / 2, box.z0 - 3000], ['the shore', (box.x0 + box.x1) / 2, box.sea], ['out at sea', (box.x0 + box.x1) / 2, box.sea + 120], ['very far, 20 km', 20000, 20000]].filter((_, i) => i % NSH === SH);
  for (const [name, x, z] of spots) {
    const steps = [`boot at ${HOUR}:00, seed ${SEED}`, `teleport to ${name} (${x.toFixed(0)}, ${z.toFixed(0)})`, 'let the world build, then sprint forward 4 s and jump'];
    const t = Date.now();
    await B.go(x, z, 0);
    const built = await page.evaluate(() => ({ g: window.world.groundAt(window.world.H.pos.x, window.world.H.pos.z), chunks: window.world.chunks.size, pending: window.world.pending() }));
    const r = await B.drive({ n: 120, keys: ['KeyW', 'ShiftLeft'], tap: { 40: 'Space' } });
    await B.note('edges', name, steps, r);
    if (!Number.isFinite(built.g)) await B.note('edges', name, steps, [{ kind: 'no-ground', sev: 1, msg: `at ${name} the ground height is ${built.g}`, at: [x, 0, z], key: 'ground' }]);
    if (r.end.fall || r.end.y < built.g - 3) await B.note('edges', name, steps, [{ kind: 'fell-out-of-world', sev: 1, msg: `at ${name} he fell to y ${r.end.y.toFixed(1)}`, at: [r.end.x, r.end.y, r.end.z], key: 'fall' }]);
    await B.shot(`edge-${slug(name)}`);
    coverage.edges.push({ name, secs: Math.round((Date.now() - t) / 1000), chunks: built.chunks, still: `stills/edge-${slug(name)}.jpg`, end: [r.end.x, r.end.y, r.end.z].map(v => +v.toFixed(1)) });
    console.log(`  ${name}: ${built.chunks} chunks, ground ${built.g?.toFixed?.(1)}`);
  }
}

// ---- spam: real key presses mashed while the world runs; pause and resume; the map; on foot and riding ----
async function spam(B) {
  const { page } = B, R = rng(SEED * 31 + SH);
  const KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'Space', 'KeyE', 'KeyQ', 'KeyC', 'KeyG', 'KeyH', 'KeyV', 'KeyF', 'Tab', 'Escape', 'Digit1', 'Digit2', 'Digit3', 'Digit5', 'Digit8', 'KeyI', 'KeyJ'];
  const dz = await page.evaluate(() => window.world.town.dz);
  for (const where of ['foot', 'motorbike', 'hatch'].filter((_, i) => i % NSH === SH || NSH > 3)) {
    await B.go(SPAWN[0], SPAWN[1] + dz);
    if (where !== 'foot') await page.evaluate(k => window.world.rideHere(k), where);
    const log = [], steps = [`boot at ${HOUR}:00, seed ${SEED}`, `at the spawn ${where === 'foot' ? 'on foot' : 'on a ' + where}`, 'mash keys for 20 s (see the key log)'];
    const down = new Set();
    for (let i = 0; i < 60; i++) {
      const k = KEYS[Math.floor(R() * KEYS.length)];
      if (down.has(k)) { await page.keyboard.up(k); down.delete(k); log.push('-' + k); } else if (R() < 0.6) { await page.keyboard.down(k); down.add(k); log.push('+' + k); } else { await page.keyboard.press(k); log.push(k); }
      B.lastSteps = [...steps, 'keys: ' + log.slice(-12).join(' ')]; B.where = where; B.J = 'spam';
      let r, prof; const t1 = Date.now(); try { [r, prof] = await B.prof(() => B.ev(() => { const W = window.world; W.step(W.paused ? 1 : 10, 1 / 30, false); /* paused, step() still draws the full picture every frame (main.js frame()): one frame is enough */ return { iss: window.__pt.check({}), paused: W.paused, map: !!W.ui?.mapOpen }; })); }
      catch (e) { console.log('  FROZE', JSON.stringify(e.stack2, null, 1)); findings.set('game-froze|' + where, { sig: 'game-froze|' + where, kind: 'game-froze', sev: 1, msg: `after these keys the game stopped answering (${e.message}); hung in ${(e.stack2 || []).slice(0, 3).join(' < ')}`, stack: e.stack2, target: where, journey: 'spam', count: 1, seed: SEED, steps: B.lastSteps, cmd: base('spam') }); GL ??= '?'; await save(page, B.t0).catch(() => {}); process.exit(3); }
      const ms = Date.now() - t1; if (process.env.PT_TRACE) console.log(`  ${i} ${log.at(-1)} ${ms} ms ${JSON.stringify({ p: r.paused, m: r.map })}`); if (ms > 5000) { console.log(`  slow step ${ms} ms after ${log.slice(-6).join(' ')}`); if (prof) console.log('   ' + prof.join('\n   ')); await B.note('spam', where, B.lastSteps, [{ kind: r.paused ? 'paused-still-renders' : 'slow-after-keys', sev: 3, msg: r.paused ? `paused, the game still draws the whole town every frame: one paused frame took ${(ms / 1000).toFixed(1)} s on the software GPU (frame() in main.js renders comp.render while paused)` : `one game step (10 frames) took ${(ms / 1000).toFixed(1)} s after these keys`, at: [0, 0, 0], key: 'slow' }]); }
      if (r.iss.length) await B.note('spam', where, [...steps, 'keys: ' + log.slice(-12).join(' ')], r.iss);
    }
    for (const k of down) await page.keyboard.up(k);
    // leave every panel: Escape until nothing is open, and the game must run on
    const end = await page.evaluate(() => { const W = window.world; for (let i = 0; i < 4 && (W.paused || W.ui?.mapOpen || W.ui?.pauseOpen); i++) W.key('Escape'); const p0 = window.__pt.heroPos().clone(); W.keys.clear(); W.keys.add('KeyW'); W.step(60, 1 / 30, false); W.keys.clear(); return { paused: W.paused, map: !!W.ui?.mapOpen, moved: +window.__pt.heroPos().distanceTo(p0).toFixed(2) }; });
    if (end.paused || end.map) await B.note('spam', where, [...steps, 'press Escape up to 4 times'], [{ kind: 'stuck-in-menu', sev: 2, msg: `after the key mash, Escape did not close ${end.paused ? 'the pause screen' : 'the map'}`, at: [0, 0, 0], key: 'menu' }]);
    else if (end.moved < 0.3) await B.note('spam', where, [...steps, 'close menus, hold W 2 s'], [{ kind: 'no-control-after-spam', sev: 2, msg: `after the key mash ${where === 'foot' ? 'he' : 'his ' + where} moved only ${end.moved} m in 2 s with W held`, at: [0, 0, 0], key: 'control' }]);
    // pause and resume as a player does, mid-move
    const pr = await page.evaluate(() => { const W = window.world; W.keys.add('KeyW'); W.step(10, 1 / 30, false); W.key('Escape'); const a = W.paused; const p0 = window.__pt.heroPos().clone(); W.step(3, 1 / 30, false); const movedPaused = window.__pt.heroPos().distanceTo(p0); W.key('Escape'); const b = W.paused; W.keys.add('KeyW'); W.step(30, 1 / 30, false); W.keys.clear(); return { a, b, movedPaused: +movedPaused.toFixed(2) }; });
    if (!pr.a || pr.b || pr.movedPaused > 0.05) await B.note('spam', where, [...steps, 'walk, Escape, wait 1 s, Escape'], [{ kind: 'pause-broken', sev: 2, msg: `pause: opened ${pr.a}, closed ${!pr.b}, moved ${pr.movedPaused} m while paused`, at: [0, 0, 0], key: 'pause' }]);
    coverage.spam.push({ where, keys: log.length, pause: pr, end });
    await page.evaluate(() => window.world.unride());
    console.log(`  ${where}: ${log.length} key events, pause ${JSON.stringify(pr)}`);
  }
}

// ---- hours: fixed spots through the day (and the rain run): who and what is about, and a still of each ----
async function hours(B) {
  const { page } = B;
  const dz = await page.evaluate(() => window.world.town.dz);
  const spots = await page.evaluate(([dz, st]) => { const W = window.world, F = W.town.plan.facilities, by = n => F.find(f => f.name === n);
    const L = [['start street', st[0], st[1]]]; for (const n of ['town hall', 'common', 'wholesale market and cold storage', 'bus stand', 'railway station']) { const f = by(n) || F.find(f => f.name.includes(n)); if (f) { const c = Math.cos(f.a), sn = Math.sin(f.a), roadD = ([px, pz]) => { let d = 1e9; for (const R of Object.values(W.town.roads)) { if (R.kind === 'alley') continue; for (const q of R.pts) d = Math.min(d, Math.hypot(q[0] - px, q[1] - pz)); } return d; };
      const fr = [1, -1].map(sg => [f.x - sn * sg * (f.d / 2 + 6), f.z + dz + c * sg * (f.d / 2 + 6)]).sort((p, q) => roadD(p) - roadD(q))[0]; L.push([n, fr[0], fr[1]]); } }
    return L; }, [dz, B.start]);
  const H = [6, 9, 13, 17.5, 20, 23, 2];
  const all = { cars: 0, kinds: {} };
  for (const [name, x, z] of spots.filter((sp, i) => ONLY ? ONLYL.includes(sp[0]) : i % NSH === SH || NSH > spots.length)) {
    const [fx, fz, fy] = await B.front(name, x, z); await B.go(fx, fz, fy);
    for (const h of H) {
      B.hour = h;
      await page.evaluate(h => { const W = window.world; W.setHour(h); W.__hour = h; W.step(240, 1 / 30, false); }, h);
      if (process.env.HOURDIAG) console.log('   ', JSON.stringify(await page.evaluate(() => ({ at: [window.world.H.pos.x | 0, window.world.H.pos.z | 0], live: window.world.townLife.liveRoads() }))));
      const L = await page.evaluate(() => window.__pt.life(80)), steps = [`boot${RAIN ? ' in rain' : ''}, seed ${SEED}`, `teleport to the ${name} (${x.toFixed(0)}, ${z.toFixed(0)})`, `set the hour to ${h}, run 8 s`];
      await B.note('hours', `${name} @${h}`, steps, L.issues);
      const r = await B.drive({ n: 30, keys: [] }); await B.note('hours', `${name} @${h}`, steps, r);
      all.cars += L.cars; for (const [k, n] of Object.entries(L.kinds)) all.kinds[k] = (all.kinds[k] || 0) + n;
      const day = h >= 8 && h <= 20;
      if (day && L.walkers === 0 && L.cars === 0) await B.note('hours', `${name} @${h}`, steps, [{ kind: 'empty-street', sev: 3, msg: `at the ${name} at ${clock(h)} nobody walks or drives within 80 m`, at: [x, 0, z], key: 'empty' }]);
      const shot = `hour-${slug(name)}-${String(h).replace('.', '_')}${RAIN ? '-rain' : ''}`; await B.shot(shot);
      coverage.hours.push({ spot: name, hour: h, rain: RAIN, walkers: L.walkers, cars: L.cars, kinds: L.kinds, still: `stills/${shot}.jpg` });
      console.log(`  ${name} @${h}: ${L.walkers} walkers, ${L.cars} vehicles ${JSON.stringify(L.kinds)}`);
    }
  }
  B.hour = null;
  coverage.hoursKinds = all;
}

// ---- show: the town hall on a show night, in the rain (the owner's own walk): who is in, on what, and what he hears ----
async function show(B) {
  const { page } = B;
  if (SH !== 0 && NSH > 1) return;
  await page.evaluate(() => { const W = window.world; W.setDay?.(4); W.setHour(19.6); W.__hour = 19.6; });
  B.hour = 19.6;
  const hall = await page.evaluate(() => { const f = window.world.town.plan.facilities.find(f => f.name === 'town hall'); return f && { x: f.x, z: f.z + window.world.town.dz }; });
  if (!hall) return;
  await B.go(hall.x, hall.z + 30);
  await page.evaluate(() => window.world.step(120, 1 / 30, false));
  const site = await page.evaluate(() => { const W = window.world, s = [...W.interiors.sites].find(s => s.id === 'townhall'); if (!s) return null; s.anchor.updateWorldMatrix(true, false);
    const T = W.THREE, d = s.doors[0], a = new T.Vector3(d[0], 0, d[2] - 4).applyMatrix4(s.anchor.matrixWorld), b = new T.Vector3(d[0], 0, d[2] + 8).applyMatrix4(s.anchor.matrixWorld); return { out: [a.x, a.z], in: [b.x, b.z] }; });
  if (!site) return;
  const steps = [`boot${RAIN ? ' with ?rain=1' : ''} at 19:36 on day 4 (a show night), seed ${SEED}`, 'stand 4 m outside the town hall door', 'walk in and through the foyer for 8 s, then wander the auditorium 10 s'];
  await B.go(site.out[0], site.out[1]);
  const outside = await page.evaluate(() => ({ lvl: window.world.audio.level(), shelter: window.world.audio.shelter }));
  let r = await B.drive({ n: 240, keys: ['KeyW'], aim: site.in, stopAt: site.in, stopR: 1 }); await B.note('show', 'town hall', steps, r);
  const R = rng(SEED);
  for (let leg = 0; leg < 6; leg++) { r = await B.drive({ n: 50, keys: ['KeyW'], yaw: R() * 6.28 }); await B.note('show', 'town hall', steps, r); }
  await page.evaluate(() => window.world.step(120, 1 / 30, false));
  const P = await page.evaluate(() => window.__pt.building());
  const inside = await page.evaluate(() => ({ lvl: window.world.audio.level(), shelter: window.world.audio.shelter, ind: window.__pt.indoors() }));
  await B.note('show', 'town hall', steps, await page.evaluate(() => window.__pt.check({})).then(i => ({ issues: i })));
  if (P) { const want = (P.expect?.visitors || 0) + (P.expect?.staff || 0) + (P.expect?.seated || 0);
    if (P.people + P.seated < 5) await B.note('show', 'town hall', steps, [{ kind: 'empty-interior', sev: 2, msg: `on a show night the town hall holds ${P.people} standing and ${P.seated} seated (the sim expects ${want})`, at: [r.end.x, r.end.y, r.end.z], key: 'show' }]); }
  await B.shot('show-townhall-inside');
  coverage.show.push({ people: P?.people, seated: P?.seated, seats: P?.seats, expect: P?.expect, outside, inside, still: 'stills/show-townhall-inside.jpg' });
  console.log(`  town hall show night: ${P?.people} standing, ${P?.seated} seated; shelter outside ${outside.shelter} inside ${inside.shelter}, level ${outside.lvl?.toFixed?.(1)} -> ${inside.lvl?.toFixed?.(1)} dB`);
  B.hour = null;
}

// ---- streetdiag: why a place is empty: which roads the town index offers round a spot, what is live there ----
async function streetdiag(B) {
  const { page } = B;
  const spots = await page.evaluate(st => { const W = window.world, dz = W.town.dz, F = W.town.plan.facilities, L = [['start street', st[0], st[1]]];
    for (const n of ['town hall', 'common', 'wholesale market and cold storage', 'bus stand', 'railway station']) { const f = F.find(f => f.name === n) || F.find(f => f.name.includes(n)); if (f) { const c = Math.cos(f.a), sn = Math.sin(f.a), roadD = ([px, pz]) => { let d = 1e9; for (const R of Object.values(W.town.roads)) { if (R.kind === 'alley') continue; for (const q of R.pts) d = Math.min(d, Math.hypot(q[0] - px, q[1] - pz)); } return d; };
      const fr = [1, -1].map(sg => [f.x - sn * sg * (f.d / 2 + 6), f.z + dz + c * sg * (f.d / 2 + 6)]).sort((p, q) => roadD(p) - roadD(q))[0]; L.push([n, fr[0], fr[1]]); } } return L; }, B.start);
  console.log(JSON.stringify(await page.evaluate(() => { const W = window.world, dz = W.town.dz; return W.town.plan.facilities.filter(f => /market|station|bus|square|bazaar/.test(f.name)).map(f => [f.name, Math.round(f.x), Math.round(f.z + dz)]); })));
  console.log(JSON.stringify(await page.evaluate(() => { const W = window.world, T = W.town, dz = T.dz, out = {}; for (const k of ['facilities', 'lots', 'town']) { const a = T.plan[k]; out[k] = Array.isArray(a) ? a.length : typeof a; }
    out.mk = (T.plan.facilities || []).concat(T.plan.lots || []).filter(f => /market/.test(f.name || f.kind || '')).slice(0, 6).map(f => [f.name, f.group, Math.round(f.x), Math.round(f.z + dz)]);
    const st = T.plan.facilities.find(f => f.name === 'railway station'), near = []; for (const [k, R] of Object.entries(T.roads)) { let d = 1e9; for (const [x, z] of R.pts) d = Math.min(d, Math.hypot(x - st.x, z - (st.z + dz))); near.push([d | 0, R.kind, R.w, k]); } near.sort((a, b) => a[0] - b[0]); out.rail = near.slice(0, 6); return out; })));
  for (const [name, x0, z0] of spots) {
    const [x, z, yaw] = [x0, z0, 0.6];
    await B.go(x, z, yaw);
    await page.evaluate(() => { const W = window.world; W.setHour(13); W.step(240, 1 / 30, false); });
    const r = await page.evaluate(() => { const W = window.world, T = W.town, h = W.H.pos, ci = T.ci(h.x), cj = T.cj(h.z), kinds = {}; let n = 0;
      for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) { const e = T.index.get(i + ',' + j); if (!e) continue; for (const k of e.roads) { const R = T.roads[k]; kinds[R.kind] = (kinds[R.kind] || 0) + 1; n++; } }
      const s = W.townLife.stats; const dist = []; for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) { const e = T.index.get(i + ',' + j); if (!e) continue; for (const k of e.roads) { const R = T.roads[k]; if (R.kind === 'alley') continue; let d = 1e9; for (const [x, z] of R.pts) d = Math.min(d, Math.hypot(x - h.x, z - h.z)); dist.push(R.kind + k + ':' + (d | 0)); } }
      return { st: { spawned: s.spawned, refused: s.refused, room: s.room, slow: s.slow }, at: [+h.x.toFixed(0), +h.z.toFixed(0)], dist: [...new Set(dist)].slice(0, 12), live: W.townLife.liveRoads?.(), kinds, roads: s.roads, cars: s.cars, walkers: s.walkers, far: [s.farWalkers, s.farCars], life: window.__pt.life(80) }; });
    console.log(' ', name, JSON.stringify(r));
  }
}

// --at=x,z[,y]: stand him there (as the bot found him) and hold forward 3 s, tracing what the game thinks each few frames
async function atdiag(B) {
  const { page } = B, [x, z] = (arg('at') || '0,0').split(',').map(Number);
  await B.go(x, z, +(arg('yaw') || 0));
  const ks = (arg('keys') || 'KeyW').split(',');
  const r = await page.evaluate(ks => { const W = window.world, H = W.H, out = [];
    for (let f = 0; f < 120; f++) { W.keys.clear(); if (f > 20) for (const k of ks) W.keys.add(k); W.step(1, 1 / 30, false);
      if (f % 3 === 0) out.push({ f, p: [+H.pos.x.toFixed(2), +H.pos.y.toFixed(2), +H.pos.z.toFixed(2)], sp: +H.speed.toFixed(2), un: +(+H.unstick || 0).toFixed(2), held: H.stuckN || 0, inside: !!W.inside, free: W.bodyFreeHere(), vy: +(+H.vy || 0).toFixed(2), g: H.onGround ? 1 : 0, boxes: W.boxesAt(H.pos.x, H.pos.y + 0.05, H.pos.z).slice(0, 3) }); }
    return out; }, ks);
  for (const o of r) console.log(JSON.stringify(o));
}
