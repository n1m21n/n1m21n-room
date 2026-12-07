// Material coverage (Block M, design/materials-light-PLAN.md): build every asset family of the catalog plus city chunks,
// list every lit part, and pass only parts that carry a material from world/materials.js. Allowlist: a part with no
// material fails, whatever it is. Glows (unlit) are light sources and pass.
//   node tests/mat-scan.mjs            -> table of untagged parts by the line that made them + build-cache/review/mat-scan.json
//   node tests/mat-scan.mjs --strict   -> exit 1 if any part is untagged
//   node tests/mat-scan.mjs --live     -> instead: the running open world (?nobatch), one chunk of every zone and street kind,
//                                         so people, nature, sea and lanes are counted too
import { start, run } from './lib/harness.mjs';
import fs from 'node:fs';
const STRICT = process.argv.includes('--strict'); const LIVE = process.argv.includes('--live');
const OUT = decodeURIComponent(new URL('../../build-cache/review/', import.meta.url).pathname);
run(async () => {
  const ctx = await start(), page = await ctx.browser.newPage(), errs = [];
  page.on('pageerror', e => errs.push(String(e.message || e).slice(0, 200)));
  await page.evaluateOnNewDocument(() => { window.__matScan = true; Error.stackTraceLimit = 40; });
  if (LIVE) { await page.goto(`${ctx.url}/world.html?town=street&test=1&dpr=1&nobatch`); await page.waitForFunction(() => window.world?.ready, { timeout: 180000 }); }
  else await page.goto(`${ctx.url}/bench.html?mode=none`);
  const res = await page.evaluate(async (LIVE) => {
    const { FAMILIES } = await import('/src/world/assets/catalog.js');
    const { MAT_NAME } = await import('/src/world/materials.js');
    const { planChunk, buildCityFull } = await import('/src/open/citygen.js');
    const skip = /\/(look|parts|kit|batch)\.js/;
    const siteOf = st => { if (!st) return '?'; for (const l of st.split('\n').slice(1)) { const m = l.match(/\/src\/([^?:)]+)(?:\?[^:)]*)?:(\d+)/); if (m && !skip.test('/' + m[1])) return m[1] + ':' + m[2]; } return '?'; };
    const sites = {}, byMat = {}; let lit = 0, tagged = 0, glow = 0;
    const scan = (obj, fam, seen = null) => obj.traverse(o => {
      if (!o.isMesh || !o.material?.uniforms || seen?.has(o.uuid)) return; seen?.add(o.uuid);
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        const u = m.uniforms; if (!u.uMat) continue;
        if (u.uUnlit?.value > 0.5) { glow++; continue; }
        lit++;
        const id = u.uMat.value;
        if (id > 0) { tagged++; byMat[MAT_NAME[id] || id] = (byMat[MAT_NAME[id] || id] || 0) + 1; continue; }
        const s = siteOf(o.userData.site || m.userData.site), e = sites[s] || (sites[s] = { n: 0, fams: new Set(), cols: new Set(), map: 0 });
        e.n++; e.fams.add(fam); if (u.uColor) e.cols.add('#' + u.uColor.value.getHexString()); if (u.uHasMap?.value) e.map++;
      }
    });
    const report = () => ({ lit, tagged, glow, byMat, sites: Object.entries(sites).map(([s, e]) => ({ site: s, n: e.n, fams: [...e.fams].join(' '), cols: [...e.cols].slice(0, 6).join(' '), map: e.map })).sort((a, b) => b.n - a.n) });
    if (LIVE) {                                          // one chunk of each zone / street kind within 8 chunks of home; node drives the stops
      const seen = new Set(), want = new Map();
      for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) { const p = world.plan(i, j), k = p.zone + (p.st ? '/' + p.st.kind : ''); if (!want.has(k)) want.set(k, p); }
      window.__ms = { stops: [...want].map(([k, p]) => [k, p.x, p.z]), at: k => scan(world.scene, k, seen), report };   // each mesh once
      return null;
    }
    for (const [fk, f] of Object.entries(FAMILIES)) {
      if (fk === 'people') continue;
      for (const it of f.items) { try { scan(it.make({}), fk); } catch (e) { sites['ERR ' + fk + '/' + it.id] = { n: 0, fams: new Set([String(e.message).slice(0, 80)]), cols: new Set(), map: 0 }; } }
    }
    if (!LIVE) for (const [i, j] of [[0, 0], [-1, 0], [-1, -1], [1, 0], [0, 1], [2, 1]]) { try { scan(buildCityFull(planChunk('w1', i, j), 'w1'), 'city'); } catch (e) { sites['ERR city ' + i + ',' + j] = { n: 0, fams: new Set([String(e.message).slice(0, 80)]), cols: new Set(), map: 0 }; } }
    return report();
  }, LIVE) || await (async () => {
    const stops = await page.evaluate(() => window.__ms.stops);
    for (const [k, x, z] of stops) { await page.evaluate((x, z) => { world.teleport(x, z); world.step(60); }, x, z); await page.evaluate(k => window.__ms.at(k), k); process.stdout.write(k + ' '); }
    console.log(); return page.evaluate(() => window.__ms.report());
  })();
  const un = res.lit - res.tagged;
  fs.writeFileSync(OUT + (LIVE ? 'mat-scan-live.json' : 'mat-scan.json'), JSON.stringify(res, null, 1));
  console.log(`lit parts ${res.lit}  tagged ${res.tagged}  untagged ${un}  glows ${res.glow}  sites ${res.sites.length}`);
  console.log('by material', JSON.stringify(res.byMat));
  for (const s of res.sites.slice(0, +(process.argv.find(a => a.startsWith('--top='))?.split('=')[1] || 60))) console.log(String(s.n).padStart(5), s.site.padEnd(36), s.fams.slice(0, 40).padEnd(40), s.map ? `map${s.map} ` : '', s.cols);
  console.log('errors', errs.length, errs.slice(0, 3).join(' | '));
  await ctx.close();
  if (STRICT && un > 0) process.exit(1);
});
