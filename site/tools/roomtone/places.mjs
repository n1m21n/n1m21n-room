// Writes the room-kind beds and walls (src/world/roomtone.js KINDS) into public/media/amb/places.json:
// beds space_<kind> and walls <kind>, in the file's own hand layout (three rows a line). Rows a kit names by space
// (space_hall_house ...) stay as they are; running it again replaces the rows it wrote.
//   node tools/roomtone/places.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { placesRows, KINDS } from '../../src/world/roomtone.js';
const path = new URL('../../public/media/amb/places.json', import.meta.url);
const { beds, walls } = placesRows(), mine = new Set(Object.keys(KINDS).map(k => `space_${k}`));
const one = v => JSON.stringify(v).replace(/":/g, '": ').replace(/,(?=["\d[{])/g, ', ').replace(/\{"/g, '{ "').replace(/\}/g, ' }');
const rows = (o, n = 3) => { const e = Object.entries(o), out = []; for (let i = 0; i < e.length; i += n) out.push(e.slice(i, i + n).map(([k, v]) => `${JSON.stringify(k)}: ${one(v)}`).join(', ')); return out; };
const text = readFileSync(path, 'utf8'), pl = JSON.parse(text);
let L = text.split('\n');
// walls: the kit spaces' own on the first line, the kinds after it
const own = Object.fromEntries(Object.entries(pl.walls).filter(([k]) => !(k in KINDS)));
const w0 = L.findIndex(l => l.startsWith('  "walls": {')), w1 = L.findIndex((l, i) => i >= w0 && l.trimEnd().endsWith('},'));
L.splice(w0, w1 - w0 + 1, `  "walls": { ${rows(own).join(', ')},`, ...rows(walls, 9).map((r, i, a) => `    ${r}${i === a.length - 1 ? ' },' : ','}`));
// beds: drop the rows this wrote before, put them after the kit spaces' rows
L = L.filter(l => !(l.startsWith('    "space_') && [...l.matchAll(/"(space_[a-z_]+)": \[/g)].every(m => mine.has(m[1]))));
const b0 = L.findIndex(l => l.startsWith('  "beds": {')); let at = b0 + 1; while (L[at].startsWith('    "space_')) at++;
L.splice(at, 0, ...rows(beds).map(r => `    ${r},`));
const out = L.join('\n'), chk = JSON.parse(out);   // must still parse, and hold every row
for (const [k, v] of Object.entries(beds)) if (JSON.stringify(chk.beds[k]) !== JSON.stringify(v)) throw new Error('bed ' + k);
for (const k of Object.keys(pl.beds)) if (!(k in chk.beds)) throw new Error('lost bed ' + k);
writeFileSync(path, out);
console.log(`places.json: ${Object.keys(beds).length} room-kind beds, ${Object.keys(walls).length} walls`);
