// START_HERE step 17 (plan 26 D8, 24 M3): talk to anyone. Node only.
//   wired    main.js answers a wave with talkOf for the nearest town walker
//   answers  every person here answers at every hour, and the answer is their own day: the act now (day.js dayOf),
//            friends met (together.js metOn), the friend called on (callsOn), the umbrella on a wet day
//   node tests/talk.mjs      exit 1 on any failure
import fs from 'node:fs';
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
const { makeTownPlan } = await import('../src/world/townplan.js');
const { FOUNDED, BOOTHS } = await import('../src/world/founded.js');
const { toSeed } = await import('../src/world/seed.js');
const { makeTown, isHere, nameOf } = await import('../src/social/town.js');
const { gameOnPlan } = await import('../src/open/agents/game.js');
const { dayOf } = await import('../src/social/day.js');
const { townRest, metOn, callsOn } = await import('../src/open/agents/together.js');
const { talkOf, wayOf } = await import('../src/social/talk.js');

const fails = [], main = fs.readFileSync(new URL('../src/open/main.js', import.meta.url), 'utf8');
if (!/mv\?\.id === 'wave'[^\n]*talkNear\(\)/.test(main) || !/talkOf\(TOWN, p, day/.test(main)) fails.push('main.js does not answer a wave with talkOf');
const seed = 'n1m21n', world = toSeed(seed), P = makeTownPlan(world, { founded: FOUNDED[world >>> 0] }); P.booths = BOOTHS[world >>> 0] || [];
const T = makeTown({ seed });
if (!gameOnPlan(T, P, world)) { console.log('no households file'); process.exit(1); }
townRest(T);
const day = 184, hours = [7, 10, 13, 17.5, 19.5, 21]; let asked = 0, said = 0, fr = 0, frN = 0, ca = 0, caN = 0; const acts = {}, sample = [];
for (const p of T.people.filter(isHere).filter((_, i) => i % 7 === 0)) for (const h of hours) {
  asked++; const r = talkOf(T, p, day, h); if (!r?.line) { if (fails.length < 6) fails.push(`person ${p.id} at ${h}: no answer`); continue; } said++;
  const s = dayOf(T, p, day).find(x => x.t0 <= h && h < x.t1); if (s && r.act !== s.act && fails.length < 6) fails.push(`person ${p.id} at ${h}: says ${r.act}, is ${s.act}`);
  acts[r.act] = (acts[r.act] || 0) + 1;
  if (metOn(T, p.id, day)) { frN++; if (/friends/.test(r.line)) fr++; }
  const c = callsOn(T, p.id, day); if (c != null) { caN++; if (r.line.includes(nameOf(T.people[c]).split(' ')[0])) ca++; }
  if (sample.length < 8 && (h === 17.5 || h === 19.5) && r.line.split('. ').length > 2) sample.push(`${String(Math.floor(h)).padStart(2, "0")}:${h % 1 ? "30" : "00"}  ${r.line}`);
}
console.log(`answers: ${said} of ${asked} (${Object.entries(acts).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([a, n]) => `${a} ${n}`).join(', ')})`);
console.log(`met friends that day and say so: ${fr} of ${frN}; called on a friend and name them: ${ca} of ${caN}`);
for (const l of sample) console.log('  ' + l);
const { homeOf } = await import('../src/open/agents/reach.js'); let ways = 0, wn = 0;
for (const p of T.people.filter(isHere).filter((_, i) => i % 50 === 0)) { const h = homeOf(T, p); if (!h) continue; wn++; const w = wayOf(T, p, day, h.x, h.z, 0); if (w?.line) ways++; if (wn <= 4) console.log('  asked the way at their door: ' + w.line); }
console.log(`ask the way: ${ways} of ${wn} answer`); if (ways < wn) fails.push('someone does not answer the way');
if (frN && fr < frN) fails.push(`${frN - fr} met friends but do not say so`);
if (caN && ca < caN) fails.push(`${caN - ca} called on a friend but do not name them`);
console.log(fails.length ? `FAIL\n  ${fails.join('\n  ')}` : 'PASS');
process.exit(fails.length ? 1 : 0);
