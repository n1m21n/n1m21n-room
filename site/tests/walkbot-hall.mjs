// The walk bot on the town hall (S1): every room on foot from the square, its doors and flights measured.
//   node tests/walkbot-hall.mjs [--seed=1]  -> build-cache/review/buildings/town-hall.walk.json
import fs from 'node:fs';
import path from 'node:path';
const ctx = new Proxy({}, { get: (t, k) => k in t ? t[k] : /^create(Linear|Radial)Gradient$|^createPattern$/.test(k) ? () => ({ addColorStop() {} })
  : k === 'getImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }) : k === 'measureText' ? s => ({ width: String(s).length * 8 }) : () => {},
  set: (t, k, v) => (t[k] = v, true) });
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx }) };
const ROOT = path.resolve(import.meta.dirname, '..');
const seed = +((process.argv.find(a => a.startsWith('--seed=')) || '--seed=1').split('=')[1]);
const { buildTownHall } = await import(ROOT + '/src/world/kits/townhall.js');
const { bake } = await import(ROOT + '/src/world/parts.js');
const { makeSolids } = await import(ROOT + '/src/open/solids3d.js');
const { walkBot, measureDoors, measureStairs } = await import('./lib/walkbot.mjs');
const w = console.warn; console.warn = m => { if (!String(m).includes('serialize Texture')) w(m); };
const T = buildTownHall(seed), S = makeSolids();
S.add('shell', bake(T.solid)); S.add('inside', bake(T.inside));
console.warn = w;
const U = T.solid.userData;
const bot = walkBot({ solids: S, rooms: U.rooms, start: [0, 0, -24] });
const doors = measureDoors(S, U.doors), stairs = measureStairs(S, U.stairs);
console.log(`walk bot, town hall seed ${seed}: rooms ${bot.spacesReached}/${bot.spaces} spaces (${bot.reached.length}/${bot.reached.length + bot.unreached.length} boxes), stuck spots ${bot.stuck.length}, falls ${bot.falls.length}, ${bot.states} states, ${bot.ms} ms`);
for (const r of bot.unreached) console.log('  unreached', r.space, JSON.stringify(r.box));
if (bot.stuck.length) console.log('  stuck e.g.', JSON.stringify(bot.stuck.slice(0, 6)));
if (bot.falls.length) console.log('  falls e.g.', JSON.stringify(bot.falls.slice(0, 6)));
for (const d of doors) console.log(`  door ${d.a} -> ${d.b}: declared ${d.declared.join(' x ')}, measured ${d.measured.join(' x ')} ${d.ok ? 'ok' : 'OFF'}`);
for (const s of stairs) console.log(`  flight ${s.name}: declared ${s.declared.join(' / ')}, measured ${s.measured.join(' / ')} ${s.ok ? 'ok' : 'OFF'}`);
const OUT = path.resolve(ROOT, '../build-cache/review/buildings'); fs.mkdirSync(OUT, { recursive: true });
const { pathTo, ...keep } = bot;
fs.writeFileSync(path.join(OUT, 'town-hall.walk.json'), JSON.stringify({ seed, when: new Date().toISOString(), ...keep, stuck: bot.stuck.length, falls: bot.falls.length, stuckAt: bot.stuck.slice(0, 50), fallsAt: bot.falls.slice(0, 50), doors, stairs }, null, 1));
process.exit(bot.unreached.length || bot.stuck.length || bot.falls.length ? 1 : 0);
