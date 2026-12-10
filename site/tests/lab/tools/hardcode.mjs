// The hardcoding scanner (plan 30 step 1). Plan 30 rule 12: tables only for physics and calibration; a literal that
// decides how many, when or how much is a bug. This lists every place in the game's code where a literal can decide
// that, and passes only what the allowlist (../hardcode-allow.mjs) names as known-good. Never a pattern grep: every
// site is found by parsing, and an unlisted site is "unreviewed", not passed.
//   table   a named constant (UPPER_CASE) holding numbers: DENSITY, FEES, FACILITIES ...
//   dice    a random draw with literal odds or ranges: r.chance(0.35), r.int(2, 6), Math.random() < 0.1
//   clock   a time compared to a literal: hour >= 22, day % 7 === 0
// Each site is tagged by the allowlist:
//   physics      a fact of the world (gravity, IDM ranges, kcal), with its source
//   calibration  a real-world figure kept as the check on what the sims produce, with its source
//   shape        how a thing looks or sounds varies (a roof's pitch, a hum's pitch); never how many, when, how much
//   tool         dev and test code, never in play
//   behaviour    decides how many, when or how much of what agents do: the backlog, each names the need that will
//                replace it
// The need audit: every facility, public site and inside named in the world names the need that justified it and the
// signal that measures that need (a file and the name it is measured by, which must exist). No need: backlog.
//   node tests/lab/tools/hardcode.mjs            summary + unreviewed sites
//   node tests/lab/tools/hardcode.mjs --all      every site with its tag
// Writes build-cache/review/lab/hardcode.json (the tracker reads its counts).
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseAst } from 'rollup/parseAst';
import { ALLOW, NEEDS } from '../hardcode-allow.mjs';

const SITE = path.resolve(import.meta.dirname, '../../..'), SRC = path.join(SITE, 'src'), OUT = path.resolve(SITE, '../build-cache/review/lab');
const ROOTS = ['open', 'world', 'social'];                                   // the open world's code (src/sim, src/society: the room's, not scanned yet)
const DICE = new Set(['chance', 'int', 'range', 'pick', 'weighted', 'float', 'between']);
const TIME = /hour|minute|clock|^t?day$|dayOf|week|month|season|year|simMin|tod\b/i;

const files = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(path.join(dir, e.name)) : e.name.endsWith('.js') ? [path.join(dir, e.name)] : []);
const nameOf = n => n?.type === 'Identifier' ? n.name : n?.type === 'MemberExpression' ? (nameOf(n.object) + '.' + (n.property.name ?? n.property.value)) : n?.type === 'Literal' ? String(n.value) : '';
const nums = n => { let k = 0; walk(n, m => { if (m.type === 'Literal' && typeof m.value === 'number') k++; }); return k; };
function walk(n, f, up = []) {
  if (!n || typeof n.type !== 'string') return;
  if (f(n, up) === false) return;
  up.push(n);
  for (const k in n) { if (k === 'start' || k === 'end') continue; const v = n[k]; if (Array.isArray(v)) for (const c of v) walk(c, f, up); else if (v && typeof v.type === 'string') walk(v, f, up); }
  up.pop();
}
const fnName = up => {                                                       // the nearest named function or constant round a node
  for (let i = up.length - 1; i >= 0; i--) {
    const n = up[i], p = up[i - 1];
    if (n.type === 'FunctionDeclaration' && n.id) return n.id.name;
    if ((n.type === 'FunctionExpression' || n.type === 'ArrowFunctionExpression') && p) {
      if (p.type === 'VariableDeclarator') return nameOf(p.id);
      if (p.type === 'Property' || p.type === 'MethodDefinition') return nameOf(p.key);
      if (p.type === 'AssignmentExpression') return nameOf(p.left);
    }
  }
  return '(top)';
};

export function scan() {
  const sites = new Map();                                                   // key file#name:kind -> site
  const add = (file, name, kind, line, n) => { const key = `${file}#${name}:${kind}`, s = sites.get(key) || { key, file, name, kind, line, n: 0 }; s.n += n; sites.set(key, s); };
  for (const root of ROOTS) for (const abs of files(path.join(SRC, root))) {
    const file = path.relative(SRC, abs), code = fs.readFileSync(abs, 'utf8'), lineAt = i => code.slice(0, i).split('\n').length;
    let ast; try { ast = parseAst(code); } catch (e) { add(file, '(parse)', 'error', 1, 1); continue; }
    walk(ast, (n, up) => {
      if (n.type === 'VariableDeclarator' && n.id.type === 'Identifier' && /^[A-Z][A-Z0-9_]{1,}$/.test(n.id.name) && n.init && !/Function/.test(n.init.type)) {
        const k = nums(n.init); if (k) add(file, n.id.name, 'table', lineAt(n.start), k);
        return false;                                                        // the table's own numbers are the table
      }
      if (n.type === 'CallExpression') {
        const c = n.callee, p = c.type === 'MemberExpression' ? (c.property.name ?? '') : '';
        if (DICE.has(p) && n.arguments.some(a => nums(a))) add(file, fnName(up), 'dice', lineAt(n.start), 1);
      }
      if (n.type === 'BinaryExpression' && /^(<|<=|>|>=|===|==|!==|%)$/.test(n.operator)) {
        const [a, b] = [n.left, n.right], lit = x => x.type === 'Literal' && typeof x.value === 'number' || (x.type === 'UnaryExpression' && x.argument.type === 'Literal');
        const rnd = x => x.type === 'CallExpression' && nameOf(x.callee) === 'Math.random';
        if ((rnd(a) && lit(b)) || (rnd(b) && lit(a))) add(file, fnName(up), 'dice', lineAt(n.start), 1);
        else if ((lit(b) && TIME.test(nameOf(a))) || (lit(a) && TIME.test(nameOf(b)))) add(file, fnName(up), 'clock', lineAt(n.start), 1);
      }
    });
  }
  return [...sites.values()];
}

// the allowlist entry for a site: exact key, then file#name, then file, then the longest folder
export function tagOf(s) {
  const tries = [s.key, `${s.file}#${s.name}`, s.file];
  for (let d = path.dirname(s.file); d && d !== '.'; d = path.dirname(d)) tries.push(d + '/');
  for (const t of tries) if (ALLOW[t]) return { by: t, ...ALLOW[t] };
  return null;
}

// the need audit: every facility, public site and inside names its need and a signal that exists
export async function needs() {
  const tp = await import(path.join(SRC, 'world/townplan.js')), tg = await import(path.join(SRC, 'open/towngen.js'));
  (await import('../world.mjs')).town();                                     // PUBLIC_SITES and INSIDES fill as the town builds
  (await import(path.join(SRC, 'open/citygen.js'))).setTownWorld(null);    // and leave the street town as it was (the together case builds one)
  const names = [...tp.FACILITIES.map(f => f.name ?? f[0]), ...Object.keys(tg.PUBLIC_SITES || {}), ...Object.keys(tg.INSIDES || {})];
  return [...new Set(names)].map(name => {
    const e = NEEDS[name]; if (!e) return { name, ok: false, why: 'no need named' };
    if (!e.signal) return { name, ...e, ok: false, why: 'no signal yet: build it first' };
    const [f, id] = e.signal.split('#'), p = path.join(SRC, f);
    const has = fs.existsSync(p) && (!id || fs.readFileSync(p, 'utf8').includes(id));
    return { name, ...e, ok: has, why: has ? '' : `signal ${e.signal} not found` };
  });
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const ALL = process.argv.includes('--all'), sites = scan().map(s => ({ ...s, tag: tagOf(s) }));
  const count = {}; for (const s of sites) { const t = s.tag?.tag || 'unreviewed'; count[t] = (count[t] || 0) + 1; }
  const N = await needs(), needOk = N.filter(n => n.ok).length;
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'hardcode.json'), JSON.stringify({ count, sites, needs: N }, null, 1));
  const show = s => `  ${s.kind.padEnd(5)} ${(s.file + '#' + s.name).padEnd(52)} :${String(s.line).padEnd(5)} ×${s.n}${s.tag ? '  ' + s.tag.tag + (s.tag.need ? ' → ' + s.tag.need : '') : ''}`;
  if (ALL) for (const s of sites) console.log(show(s));
  else {
    const un = sites.filter(s => !s.tag), byFile = {};
    for (const s of un) byFile[s.file] = (byFile[s.file] || 0) + 1;
    console.log('unreviewed by file:'); for (const [f, k] of Object.entries(byFile).sort((a, b) => b[1] - a[1])) console.log(`  ${String(k).padStart(4)}  ${f}`);
    console.log('behaviour (backlog):'); for (const s of sites.filter(s => s.tag?.tag === 'behaviour')) console.log(show(s));
  }
  console.log(`sites ${sites.length} · ` + Object.entries(count).map(([t, k]) => `${t} ${k}`).join(' · ') + ` · needs named ${needOk}/${N.length}`);
}
