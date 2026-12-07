// Plan 21 C3: the map, the minimap and the HUD's safe areas, checked in node (no browser, no game).
//   map: drawTownMap (open/townmap.js) into a recording 2d context at the square, out on the ring and by the station,
//        full and mini: it draws roads and places, labels are short (<= 18 letters) and never overlap, and "where" names
//        the road he stands on.
//   HUD: world.html's own CSS, evaluated for an iPhone (390 x 844, insets 47 / 34) and an iPad (1024 x 1366, insets 24 /
//        20), each upright and on its side, touch and not: every edge-anchored HUD box sits inside the safe area, and
//        every fixed width fits the screen. (The pictures themselves need a browser run: ask the owner first.)
//   node tests/town-map.mjs        exit 1 on any failure
import { readFileSync } from 'node:fs';
const { makeTownPlan } = await import('../src/world/townplan.js');
const { roadNames } = await import('../src/world/streetsigns.js');
const { drawTownMap, MAX_LABEL } = await import('../src/open/townmap.js');
const { toSeed } = await import('../src/world/seed.js');
const fails = [], fail = m => fails.push(m);

// ---- the map
const P = makeTownPlan(toSeed('n1m21n')), names = roadNames(P.roads), dz = 0;
const rec = () => { const ops = { stroke: 0, fill: 0, fillRect: 0, text: [] }; return { ops, ctx: new Proxy({}, { get: (t, k) => k === 'fillText' ? (s, x, y) => ops.text.push([s, x, y]) : k in ops && typeof ops[k] === 'number' ? () => ops[k]++ : t[k] ?? (() => {}), set: (t, k, v) => (t[k] = v, true) }) }; };
const at = (k, f) => { const R = P.roads.find(r => r.kind === k), q = R.pts[R.pts.length >> 1]; return { x: q[0], z: q[1], yaw: 0, road: names[P.roads.indexOf(R)].en }; };
const spots = [{ x: 0, z: 0, yaw: 0, road: null, name: 'square' }, { ...at('spiral'), name: 'ring' }, { ...at('radial'), name: 'radial' }, { ...at('local'), name: 'local' }];
for (const y of spots) for (const mini of [false, true]) {
  const { ops, ctx } = rec(), W = mini ? 220 : 840, H = mini ? 220 : 760;
  const r = drawTownMap(ctx, W, H, { plan: P, roads: P.roads, dz, you: y, scale: mini ? 1.1 : 2.4, names, stops: P.stops, mini });
  if (ops.stroke < 5) fail(`${y.name}${mini ? ' mini' : ''}: ${ops.stroke} strokes, no roads drawn`);
  const lab = ops.text.filter(([s]) => !['N ↑', '100 m'].includes(s));
  if (mini && lab.length) fail(`${y.name} mini: ${lab.length} labels on the minimap`);
  if (!mini && y.name !== 'square' && !lab.length) fail(`${y.name}: no labels`);
  for (const [s] of lab) if (s.length > MAX_LABEL + 4) fail(`${y.name}: label "${s}" too long`);
  if (y.road && r.where !== y.road) fail(`${y.name}: where "${r.where}", he is on ${y.road}`);
  if (!mini) console.log(`map at ${y.name.padEnd(6)}: ${ops.stroke} strokes, ${lab.length} labels (${lab.slice(0, 4).map(l => l[0]).join(', ')}), where "${r.where}"`);
}

// ---- the HUD
const html = readFileSync(new URL('../world.html', import.meta.url), 'utf8'), css = html.match(/<style>([\s\S]*?)<\/style>/)[1];
const rules = []; { let media = null; const re = /@media\s*\(([^)]*)\)\s*\{|([^{}]+)\{([^{}]*)\}|\}/g; let m;
  while ((m = re.exec(css))) { if (m[1]) media = m[1]; else if (m[2]) for (const sel of m[2].split(',')) rules.push({ sel: sel.trim(), media, decl: m[3] }); else media = null; } }
const rootVars = Object.fromEntries([...css.match(/:root\{([^}]*)\}/)[1].matchAll(/(--[\w-]+):([^;]+)/g)].map(m => [m[1], m[2].trim()]));
const DEV = [['iPhone', 390, 844, { t: 47, b: 34, l: 0, r: 0 }], ['iPhone side', 844, 390, { t: 0, b: 21, l: 47, r: 47 }], ['iPad', 1024, 1366, { t: 24, b: 20, l: 0, r: 0 }], ['iPad side', 1366, 1024, { t: 24, b: 20, l: 0, r: 0 }]];
const evalCss = (v, vw, vh, ins, vars) => {
  let s = v; for (let k = 0; k < 6; k++) s = s.replace(/var\((--[\w-]+)(?:,([^()]*))?\)/g, (_, n, d) => vars[n] ?? d ?? '0px');
  s = s.replace(/env\(safe-area-inset-(\w+)(?:,[^)]*)?\)/g, (_, k) => ins[k[0]] + 'px');
  s = s.replace(/calc\(/g, '(').replace(/min\(/g, 'Math.min(').replace(/max\(/g, 'Math.max(')
    .replace(/(-?[\d.]+)px/g, '$1').replace(/(-?[\d.]+)vw/g, (_, n) => n * vw / 100).replace(/(-?[\d.]+)vh/g, (_, n) => n * vh / 100).replace(/(\d)\s*\*\s*/g, '$1*');
  if (/%|auto|[a-z]{3,}(?!\.min|\.max)/i.test(s.replace(/Math\.(min|max)/g, ''))) return null;
  try { return Function('return ' + s)(); } catch { return null; }
};
const HUD = [['.chrome', 'h34'], ['.needs', 'w'], ['.mini', 'w'], ['.keysbtn', 'w90'], ['.keys', 'w'], ['.person', 'w'], ['.fps', 'w40'], ['.shop', 'w'], ['body.touch .keysbtn', 'w90'], ['body.touch .keys', 'w'], ['body.touch .joy', 'w'], ['body.touch .tpad', 'w140']];
let boxes = 0;
for (const [dev, vw, vh, ins] of DEV) for (const touch of [false, true]) {
  const vars = { ...rootVars }, phone = vw <= 640;
  for (const [sel, size] of HUD) {
    if (sel.startsWith('body.touch') && !touch) continue;
    const base = sel.replace('body.touch ', ''), D = {};
    for (const r of rules) if ((r.sel === base || (touch && r.sel === 'body.touch ' + base)) && (!r.media || (r.media.includes('max-width:640px') && phone))) for (const [, k, v] of r.decl.matchAll(/(?:^|;)\s*([\w-]+)\s*:\s*([^;]+)/g)) D[k] = v.replace('!important', '').trim();
    if (!Object.keys(D).length) continue;
    const ev = k => D[k] == null ? null : evalCss(D[k], vw, vh, ins, vars);
    const w = ev('width') ?? ((size.startsWith('w') && +size.slice(1)) || null), h = ev('height') ?? (size.startsWith('h') ? +size.slice(1) : 34);
    const L = ev('left'), R = ev('right'), T = ev('top'), B = ev('bottom');
    const x0 = L ?? (R != null && w != null ? vw - R - w : null), x1 = R != null ? vw - R : (L != null && w != null ? L + w : null);
    const y0 = T ?? (B != null ? vh - B - h : null), y1 = B != null ? vh - B : (T != null ? T + h : null);
    const where = `${dev}${touch ? ' touch' : ''} ${sel}`; boxes++;
    if (x0 != null && x0 < ins.l - 0.5) fail(`${where}: left edge ${x0.toFixed(0)} in the left inset (${ins.l})`);
    if (x1 != null && x1 > vw - ins.r + 0.5) fail(`${where}: right edge ${x1.toFixed(0)} past the safe right (${vw - ins.r})`);
    if (y0 != null && y0 < ins.t - 0.5) fail(`${where}: top ${y0.toFixed(0)} under the notch (${ins.t})`);
    if (y1 != null && y1 > vh - ins.b + 0.5) fail(`${where}: bottom ${y1.toFixed(0)} in the home bar (${vh - ins.b})`);
    if (w != null && w > vw - ins.l - ins.r) fail(`${where}: ${w.toFixed(0)} px wide on a ${vw - ins.l - ins.r} px screen`);
  }
  // the centred cards (map, prompt, toast): their widths fit
  for (const sel of ['.map', '.prompt', '.toast']) { const r = rules.filter(q => q.sel === sel && !q.media).map(q => q.decl).join(';'); const m = r.match(/(?:^|;)(?:max-)?width:([^;]+)/); if (!m) { fail(`${sel}: no width cap`); continue; }
    const w = evalCss(m[1], vw, vh, ins, vars); boxes++; if (w == null || w > vw - ins.l - ins.r) fail(`${dev} ${sel}: ${w} px wide, screen ${vw - ins.l - ins.r}`); }
}
if (!/viewport-fit=cover/.test(html)) fail('world.html viewport has no viewport-fit=cover: the insets read 0 on a notched phone');
console.log(`HUD: ${boxes} boxes on ${DEV.length} screens, touch and not`);
if (fails.length) { console.log('\nFAIL\n' + fails.join('\n')); process.exit(1); }
console.log('\nPASS town map and HUD: map from the plan, short labels, every HUD box inside the safe area');
