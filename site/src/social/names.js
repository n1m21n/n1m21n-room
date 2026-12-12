import { pw } from '../pow.js';
// Invented nations, each with its own made-up language: one seed and one phonology give its name, its people's given
// and family names, its towns, its currency, its beliefs and their festivals. Nothing here is a real country, place,
// language or faith. More nations later = more rows in NATIONS (a mixed town picks people from several of them).
// Within a nation, home regions shift the sound a little, so a family's name hints where it came from.
// Occupation, money and temperament never depend on nation, region or belief: only names, beliefs and festivals do.
import { rng, childSeed, toSeed } from '../world/seed.js';

export const NATIONS = {
  ostrel: {
    seed: 'nation:ostrel',
    // the sound of the language: syllable onsets, vowels, codas, with how often each appears
    phon: {
      on: { '': 3, b: 2, d: 3, f: 1, g: 1, h: 2, k: 3, l: 4, m: 3, n: 3, r: 3, s: 3, t: 3, v: 3, z: 1, th: 2, sk: 1, vr: 1, dr: 1, tl: 0.5, y: 1 },
      vo: { a: 5, e: 4, i: 3, o: 4, u: 2, ae: 1, ei: 1, ou: 1, y: 1 },
      co: { '': 8, n: 3, r: 3, l: 3, s: 2, th: 1, m: 1, sk: 0.5, v: 1 },
    },
    endM: ['en', 'ar', 'oth', 'ul', 'im', 'ek', 'o', 'is'],
    endF: ['a', 'ie', 'ell', 'yn', 'ae', 'esse', 'ira', 'ue'],
    endFam: ['esk', 'oval', 'ven', 'ith', 'auro', 'ard', 'emme', 'ulv'],
    endPlace: ['ost', 'avel', 'enn', 'orra', 'ive', 'umbar'],
    regions: { coast: { w: 0.4, on: { s: 2, l: 2 } }, hill: { w: 0.25, on: { k: 2, th: 2, sk: 1 } }, river: { w: 0.2, on: { v: 2, m: 2, n: 1 } }, north: { w: 0.15, on: { dr: 2, vr: 2, h: 1 } } },
    // beliefs: two traditions and none. share = of the founders; each later adult may leave it (ERA.secular)
    beliefs: [
      { id: 'b1', share: 0.6, kinds: ['lights', 'harvest', 'remembrance'] },
      { id: 'b2', share: 0.3, kinds: ['fast', 'water', 'procession'] },
    ],
  },
};

const pickW = (r, w) => r.weighted(w);
const merge = (a, b) => { const o = { ...a }; for (const k in b || {}) o[k] = (o[k] || 0) + b[k]; return o; };
const cap = s => s[0].toUpperCase() + s.slice(1);

function syllable(r, ph, on) { return pickW(r, on) + pickW(r, ph.vo) + pickW(r, ph.co); }
function word(r, ph, on, n) {
  let w = '';
  for (let k = 0; k < n; k++) w += syllable(r, ph, on);
  return w.replace(/(.)\1\1/g, '$1$1').replace(/([aeiouy]{3,})/g, m => m.slice(0, 2));
}
const ONSET2 = /^(th|sk|vr|dr|tl|sh|[^aeiouy][aeiouy]|[aeiouy])/;
const okWord = (w, max = 9) => w.length >= 3 && w.length <= max && ONSET2.test(w) && !/[^aeiouy]{3}/.test(w) && !/(.)\1/.test(w);
function coin(r, ph, on, syl, end, seen, max = 9) {
  for (let t = 0; t < 40; t++) {
    let w = word(r, ph, on, syl());
    if (end) w = w.replace(/[aeiouy]+$/, '') + r.pick(end);
    w = w.replace(/([^aeiouy])\1/g, '$1');
    if (okWord(w, max) && !seen.has(w)) { seen.add(w); return cap(w); }
  }
  return null;
}
// Zipf popularity: a few names are common, most are rare, like real name lists
const zipf = list => Object.fromEntries(list.map((n, i) => [n, 1 / pw(i + 1, 0.9)]));

const LEX = new Map();
export function lexicon(nationId = 'ostrel') {
  if (LEX.has(nationId)) return LEX.get(nationId);
  const N = NATIONS[nationId], r = rng(childSeed(toSeed(N.seed), 'lex')), ph = N.phon, seen = new Set();
  const syl = () => r.weighted({ 1: 3, 2: 5 });
  const L = { id: nationId, regions: {}, beliefs: {} };
  L.name = coin(r, ph, ph.on, () => 2, ['ia', 'ell', 'orn'], seen);
  L.people = L.name.replace(/(ia|ell|orn)$/, '') + 'ish';
  L.lang = L.name.replace(/(ia|ell|orn)$/, '') + 'i';
  L.currency = { one: coin(r, ph, ph.on, () => 1, null, seen).toLowerCase(), many: null };
  L.currency.many = L.currency.one + 's';
  for (const [rid, R] of Object.entries(N.regions)) {
    const on = merge(ph.on, R.on), rr = r.child(rid);
    const list = (n, end, max) => { const o = []; while (o.length < n) { const w = coin(rr, ph, on, syl, end, seen, max); if (w) o.push(w); } return o; };
    L.regions[rid] = { w: R.w, m: zipf(list(40, N.endM, 7)), f: zipf(list(40, N.endF, 7)), family: zipf(list(30, N.endFam, 9)) };
  }
  const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  for (const b of N.beliefs) {
    const rb = r.child(b.id), nm = coin(rb, ph, ph.on, () => 2, null, seen);
    L.beliefs[b.id] = { id: b.id, name: `the ${nm} way`, share: b.share, festivals: b.kinds.map(kind => ({ name: coin(rb, ph, ph.on, () => 2, null, seen), kind, month: rb.pick(MONTHS), days: kind === 'fast' ? 20 : rb.int(1, 3) })) };
  }
  L.beliefs.none = { id: 'none', name: 'no belief', share: 1 - N.beliefs.reduce((s, b) => s + b.share, 0), festivals: [] };
  L.public = [{ name: 'New Year', kind: 'new year', month: 1, days: 1 }, { name: coin(r, ph, ph.on, () => 2, null, seen) + ' Day', kind: 'national', month: r.pick(MONTHS), days: 1 }];
  LEX.set(nationId, L);
  return L;
}

// a town's own name and founding day, from the nation's sound and the town seed
export function townName(nationId, seed) {
  const N = NATIONS[nationId], r = rng(childSeed(toSeed(seed), 'townname')), seen = new Set();
  return coin(r, N.phon, N.phon.on, () => r.int(1, 2), N.endPlace, seen);
}
export const regionW = L => Object.fromEntries(Object.entries(L.regions).map(([k, v]) => [k, v.w]));
export const beliefW = L => Object.fromEntries(Object.entries(L.beliefs).map(([k, v]) => [k, v.share]));
export function festivalsOf(L, belief, town) {
  return [...(L.beliefs[belief]?.festivals || []), ...L.public, ...(town ? [{ name: `${town} Founding`, kind: 'town', month: 6, days: 1 }] : [])];
}
