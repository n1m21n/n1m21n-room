// Plan 37 F: the baker's output loads, keeps both parts, and its points sit inside the kit's box.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import { parseKit } from '../src/world/bakedkit.js';
const dir = fs.mkdtempSync('/tmp/bk-');
const py = `import sys;sys.path.insert(0,'../tools/kits');import bake,numpy as np
V=np.array([[0,0,0],[1,0,0],[0,1,0],[0,0,1],[1,1,1]],float);F=np.array([[0,1,2],[0,2,3],[1,4,2]])
bake.write('t',[('a',V,F),('b',V+2,F)],'rock','${dir}')`;
execSync(`python3 -c "${py.replace(/"/g, '\\"')}"`);
const info = JSON.parse(fs.readFileSync(dir + '/t.json', 'utf8')), buf = fs.readFileSync(dir + '/t.near.bin');
const parts = parseKit(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length), info.box);
let out = 0; for (const p of parts) for (let i = 0; i < p.pos.length; i++) { const lo = info.box[0][i % 3], hi = info.box[1][i % 3]; if (p.pos[i] < lo - 1e-3 || p.pos[i] > hi + 1e-3) out++; }
console.log(parts.length, 'parts,', parts.reduce((a, p) => a + p.idx.length / 3, 0), 'triangles,', out, 'points outside the box');
const ok = parts.length === 2 && out === 0 && parts[0].idx.length === 9; console.log(ok ? 'PASS' : 'FAIL'); process.exit(ok ? 0 : 1);
