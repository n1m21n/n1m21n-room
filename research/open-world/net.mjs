import fs from 'node:fs'; import path from 'node:path';
const root = process.argv[2];
const SYS = [
 ['physics', /^(physics\.js|open\/(collide|contact|damage|knock|thrown|touch|solids3d|traverse|ground)\.js)$/],
 ['body', /^(body\.js|sim\/(neuro|hazard|posture|life)\.js|open\/consume\.js|world\/bodyrhythm\.js)$/],
 ['look', /^(look\.js|world\/(looks|lens|water)\.js|open\/(operator|governor)\.js|camera-director\.js)$/],   // plan 36: the picture (grade, place light, lens, camera operator, water light)
 ['mind', /^(sim\/(brain|emotion|memory|reward|utility|intent|outcome|self_model|thought_bank|thought_gen|workspace|plan|chains|profile|meta|nudges|music_mind|tune|core|ledger|spatial|instability|persist|era|art|grid|world|rng)\.js|thoughts\.js|thought-lines\.js|open\/mind_lite\.js|open\/agents\/temper\.js|routine\.js)$/],
 ['social', /^(open\/agents\/(together|meet|crowded|laws|rounds)\.js|social\/(graph|kin|talk|town|day|names|homes|profile|kit)\.js|society\/.*)$/],
 ['economy', /^(social\/econ\/(econ|goods|regimes|ideas|spatial)\.js|open\/(till|items|errands|queue)\.js|errands\/.*)$/],
 ['civic', /^(social\/econ\/(politics|city_services)\.js|open\/agents\/(clinic|found)\.js|open\/hours_stub\.js)$/],
 ['space', /^(world\/(?!sky|pedestrians).*|open\/(towngen|citygen|townmap|route|lod|rooms|occupancy_mount|use|useworld|pools)\.js|open\/agents\/(space|reach|routes|visits|game)\.js|social\/travel\.js|nav\.js|spatial\.js|stream\/.*)$/],
 ['weather', /^(world\/sky\.js|sim\/weather\.js|open\/nature\.js|nature\.js|nature-sound\.js)$/],
 ['media', /^(telly\.js|open\/jukebox\.js|music\.js|cafe-music\.js|open\/audio\.js|sfx\.js|instruments\/.*)$/],
 ['game', /^(open\/main\.js|crowd\.js|world\/pedestrians\.js|open\/townlife\.js|open\/ui\.js|open\/satchel\.js|player\.js|man\.js|open\/(camrig|rig|clips|lights|probes|life|reasons|hoursfx|uselab)\.js)$/],
];
const sysOf = f => (SYS.find(([, re]) => re.test(f)) || ['other'])[0];
const files = []; (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.js')) files.push(path.relative(root, p)); } })(root);
const E = new Map(), other = new Set();
for (const f of files) { const a = sysOf(f); if (a === 'other') other.add(f);
  const src = fs.readFileSync(path.join(root, f), 'utf8');
  for (const m of src.matchAll(/(?:from|import\()\s*['"](\.[^'"]+)['"]/g)) { const t = path.relative(root, path.resolve(path.dirname(path.join(root, f)), m[1])); const b = sysOf(t); if (b === a || b === 'other' || a === 'other') continue; const k = a + '>' + b; E.set(k, (E.get(k) || 0) + 1); } }
const names = SYS.map(s => s[0]);
console.log('reads→'.padEnd(9) + names.map(n => n.slice(0, 7).padStart(8)).join(''));
for (const a of names) console.log(a.padEnd(9) + names.map(b => String(a === b ? '·' : E.get(a + '>' + b) || '').padStart(8)).join(''));
console.log('files per system:', Object.fromEntries(names.map(n => [n, files.filter(f => sysOf(f) === n).length])), 'other', other.size);
