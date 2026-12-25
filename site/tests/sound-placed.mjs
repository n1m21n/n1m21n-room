// Plan 37 C3: every sound that is not his own has a place. A static scan of open/main.js: each audio.fx(...) whose
// name is one of other people's, animals' or vehicles' sounds must carry `at:` (so it is heard from where it happens).
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../src/open/main.js', import.meta.url), 'utf8');
const OTHERS = ['theirstep', 'theirvoice', 'horn', 'dog', 'bell', 'house', 'shiftbell', 'murmur'];   // his own: jump, land, punch, door, till...
const OWN = [/audio\.fx\('dog', \{ kind: 'huff'/, /audio\.fx\('bell'\)/];                              // petting a dog / ringing a bell: he does it
let bad = 0, n = 0;
for (const m of src.matchAll(/audio\.fx\('([a-z_]+)'[^;\n]*/g)) {
  if (!OTHERS.includes(m[1])) continue; n++;
  if (m[0].includes('at:') || m[0].includes('at ') || OWN.some(r => r.test(m[0]))) continue;
  bad++; console.log('no place:', m[0].slice(0, 100));
}
console.log(`${n} placed-kind sounds checked, ${bad} without a place`);
console.log(bad ? 'FAIL' : 'PASS'); process.exit(bad ? 1 : 0);
