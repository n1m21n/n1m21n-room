// 35 physics, pillar 15 (Edge cases): the cases a push meets that a clean test does not, checked in node (no browser).
//   crowd    a body staggering into one standing passes the push on (pedestrians.js passOn): the momentum is kept
//            between the two, the struck one goes a band lower, once each; one beside or behind is not struck; a
//            brush passes nothing on; a chain of three dies out
//   wet      the ground's grip falls with rain and further on a flood (contact.js gripFor); a wet road on the real
//            town's rainiest day of the year gives a body less grip than a dry one, so it slides further
//   node tests/physics-edge.mjs        exit 1 on any failure
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
const { passOn, PASS } = await import('../src/world/pedestrians.js');
const CO = await import('../src/open/contact.js');
const { rainOn } = await import('../src/world/sky.js');
const { toSeed } = await import('../src/world/seed.js');
const fails = [], fail = (k, ok) => { if (!ok) fails.push(k); };
// crowd
const B = { band: 'hit', vx: 4, vz: 0 }, v0 = 4;
const out = passOn(B, 0, 0, [{ id: 'ahead', x: 0.5, z: 0 }, { id: 'beside', x: 0, z: 0.5 }, { id: 'behind', x: -0.5, z: 0 }]);
const again = passOn(B, 0, 0, [{ id: 'ahead', x: 0.5, z: 0 }]);
const struck = out.map(h => h.id), give = out[0]?.vx ?? 0;
console.log(`crowd    hit at ${v0} m/s into three: struck ${struck.join(',') || '-'} (${out[0]?.band}) at ${give.toFixed(2)} m/s, pusher keeps ${B.vx.toFixed(2)}; momentum ${(B.vx + give).toFixed(2)} of ${v0}; again: ${again.length}`);
fail('crowd: only the one ahead, a band lower', struck.join() === 'ahead' && out[0].band === 'bump');
fail('crowd: momentum kept, (1+e)/2 given', Math.abs(B.vx + give - v0) < 1e-9 && Math.abs(give - v0 * (1 + PASS.e) / 2) < 1e-9 && !again.length);
const br = passOn({ band: 'brush', vx: 3, vz: 0 }, 0, 0, [{ id: 'a', x: 0.4, z: 0 }]);
fail('crowd: a brush passes nothing', !br.length);
let b = { band: 'crash', vx: 6, vz: 0 }, x = 0, bands = ['crash'], n = 0;   // a queue, 0.5 m apart, each pushes the next
while (b && n < 6) { const h = passOn(b, x, 0, [{ id: n, x: x + 0.5, z: 0 }])[0]; n++; if (!h) break; bands.push(h.band); b = { band: h.band, vx: h.vx, vz: 0 }; x += 0.5; }
console.log(`         a queue: ${bands.join(' -> ')}`);
fail('crowd: a chain dies out', bands.length <= 4 && bands.at(-1) !== 'crash');
// wet
const g = [0, 0.1, 0.25, 0.5, 0.9].map(w => CO.gripFor(w));
const seed = toSeed('n1m21n'); let wetDay = 0, wv = 0; for (let d = 0; d < 365; d++) { const r = rainOn(seed, 0, d); if (r > wv) { wv = r; wetDay = d; } }
console.log(`wet      grip at rain 0 / 0.1 / 0.25 / 0.5 / 0.9: ${g.map(v => v.toFixed(2)).join(' / ')}; rainiest day ${wetDay} (rain ${wv.toFixed(2)}): grip ${CO.gripOn(seed, 0, wetDay).toFixed(2)}, a body slides ${(1 / CO.gripOn(seed, 0, wetDay)).toFixed(2)}x as far`);
fail('wet: grip falls with rain, lowest on a flood', g[0] === 1 && g.every((v, i) => !i || v <= g[i - 1]) && g[4] === CO.GRIP.flood && g[3] === CO.GRIP.wet);
fail('wet: the rainiest day is slippery', CO.gripOn(seed, 0, wetDay) < 1);
console.log(fails.length ? `FAIL ${fails.length}:\n  ` + fails.join('\n  ') : 'PASS physics edge: a crowd passes a push on and it dies out; wet ground slides');
process.exit(fails.length ? 1 : 0);
