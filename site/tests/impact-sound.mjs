// 35 physics, pillar 5 (Sound): an impact sounds like its band and what was struck, checked in node (no browser, no game).
// open/audio.js fx('bump', { band, mat, glass }) is played into a recording stand-in for the Web Audio context; per call we
// count the voices it starts and the loudest peak it asks for, and check:
//   bands    brush < bump < hit < crash in peak loudness (the same thing struck)
//   metal    metal adds ringing tones a wall does not; a body adds cloth; wood adds a knock
//   glass    a hard hit with glass adds the shards (many short high voices)
//   node tests/impact-sound.mjs        exit 1 on any failure
const log = [];
const deep = (name) => new Proxy(function () {}, {
  get(t, k) {
    if (k === 'then') return undefined;
    if (k === 'state') return 'running';
    if (k === 'currentTime') return 1;
    if (k === 'sampleRate') return 8000;
    if (k === 'value') return t._v ?? 1;
    if (k === 'getChannelData') return () => new Float32Array(16);
    if (k === Symbol.toPrimitive) return () => 0;
    return t[k] ??= deep(name + '.' + String(k));
  },
  set(t, k, v) { t[k] = v; if (k === 'value' && name.endsWith('.playbackRate')) log.push({ rate: v }); return true; },
  apply(t, self, args) {
    if (name.endsWith('.gain.exponentialRampToValueAtTime') && args[0] > 0.001) log.push({ peak: args[0] });
    if (name.endsWith('.createOscillator')) log.push({ osc: 1 });
    if (name.endsWith('.createBufferSource')) log.push({ src: 1 });
    return deep(name.split('.').pop() + '()');
  },
  construct() { return deep('ctx'); },
});
globalThis.window = { AudioContext: deep('AC'), addEventListener() {} };
globalThis.document = { addEventListener() {}, hidden: false, createElement: () => deep('el') };
globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.fetch = () => new Promise(() => {});
const wakes = []; globalThis.addEventListener = (ev, fn) => wakes.push(fn);
const { makeAudio } = await import('../src/open/audio.js');
const A = makeAudio();
wakes[0]?.();                                                    // the first tap or key brings the context up
const fails = [], fail = m => fails.push(m);
const hit = (o) => { log.length = 0; A.fx('bump', o); const L = [...log];
  return { peak: Math.max(0, ...L.filter(e => e.peak).map(e => e.peak)), osc: L.filter(e => e.osc).length, src: L.filter(e => e.src).length, rate: L.find(e => e.rate)?.rate }; };
let probe = hit({ band: 'bump', mat: 'wall' });
if (!probe.osc && !probe.src) { console.log('no audio context came up: init path not reached'); process.exit(1); }
const B = ['brush', 'bump', 'hit', 'crash'].map(band => ({ band, ...hit({ band, mat: 'wall' }) }));
for (const r of B) console.log(`${r.band.padEnd(6)} wall   peak ${r.peak.toFixed(3)}  voices ${r.osc + r.src}`);
for (let i = 1; i < B.length; i++) if (!(B[i].peak > B[i - 1].peak)) fail(`${B[i].band} is not louder than ${B[i - 1].band}`);
const metal = hit({ band: 'hit', mat: 'metal' }), wall = hit({ band: 'hit', mat: 'wall' }), body = hit({ band: 'hit', mat: 'body' }), wood = hit({ band: 'hit', mat: 'wood' });
const glass = hit({ band: 'crash', mat: 'body', glass: true }), noGlass = hit({ band: 'crash', mat: 'body' });
console.log(`metal ${metal.osc} tones · wall ${wall.osc} · wood ${wood.osc} · body ${body.src} sources vs wall ${wall.src} · glass ${glass.src} sources vs ${noGlass.src}`);
if (!(metal.osc >= wall.osc + 2)) fail('metal does not ring');
if (!(wood.osc > wall.osc)) fail('wood does not knock');
if (!(body.src > wall.src)) fail('a body adds no cloth');
if (!(glass.src >= noGlass.src + 4)) fail('glass does not break');
console.log(fails.length ? `FAIL ${fails.length}:\n  ` + fails.join('\n  ') : 'PASS impact sound: four bands rise in loudness; metal rings, wood knocks, a body thuds in cloth, glass breaks');
process.exit(fails.length ? 1 : 0);
