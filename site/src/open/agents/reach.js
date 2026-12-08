// Getting places in town, on foot, measured on the built world (plan 31: nothing about a trip is written in, it is the
// walk between two real places). The town is a grid of chunks PX by PZ (citygen); a walk goes along the streets
// (Manhattan), and a walk inside one street is on average a third of its length (two points on a line).
//
//   walkHours(a, b)        -> hours from chunk a to chunk b, one way (null if either place is unknown)
//   workplaceOf(T, p)      -> { chunk } a real place, { home: true } a trade run from the flat, or null (not built)
//   marketOf(T, home)      -> the market street's chunk nearest a home
//   stallsAt(T, chunk)     -> how many stalls stand on that street (the built street plan)
//   seatsAt(T, chunk)      -> how many things to sit on stand out on that street (benches)
import { PX, PZ, L, planChunk } from '../citygen.js';
import { BUSINESSES } from '../../social/kit.js';
import { SELLS } from './together.js';

// a comfortable adult walking pace: 1.27-1.46 m/s (Bohannon 1997, comfortable gait speed, ages 20-79)
export const WALK = 1.3;
const key = k => (k ? k.split(':')[0].split(',').map(Number) : null);

export function walkHours(a, b) {
  if (!a || !b) return null;
  const m = a[0] === b[0] && a[1] === b[1] ? L / 3 : Math.abs(a[0] - b[0]) * PX + Math.abs(a[1] - b[1]) * PZ;
  return m / WALK / 3600;
}

export function marketOf(T, home) {
  T._markets ??= [...new Set(T.map.sites.filter(s => s.market).map(s => s.chunk + ''))].map(k => k.split(',').map(Number));
  // no street was laid out as a market: sellers and buyers still have to meet somewhere, and the one place that costs
  // the whole town least to reach is where they do (the street with the least walk summed over every lived-in home)
  if (!T._markets.length) {
    const lived = T.map.homes.filter(h => h.hh != null).map(h => h.chunk), streets = [...new Set(T.map.homes.map(h => h.chunk + ''))].map(k => k.split(',').map(Number));
    const sum = c => lived.reduce((s, h) => s + walkHours(h, c), 0);
    if (streets.length) T._markets = [streets.reduce((b, c) => (sum(c) < sum(b) ? c : b))];
  }
  if (!T._markets.length) return null;
  const d = c => (home ? Math.abs(c[0] - home[0]) * PX + Math.abs(c[1] - home[1]) * PZ : 0);
  return T._markets.reduce((b, c) => (d(c) < d(b) ? c : b));
}

export function workplaceOf(T, p) {
  const b = p.biz != null ? T.biz[p.biz] : null;
  if (b?.site) return { chunk: key(b.site) };
  if (b && BUSINESSES[b.kind] && !BUSINESSES[b.kind].site) return { home: true };
  if (SELLS.has(p.occ)) { const h = T.hh.get(p.hh); const m = marketOf(T, h ? key(h.home) : null); return m ? { chunk: m } : null; }
  return null;                                                         // a job in the city: no such place is built yet
}

export const homeOf = (T, p) => { const h = T.hh.get(p.hh); return h ? key(h.home) : null; };

// the stalls on a street are the ones the built street has (street kit), counted once a town
export function stallsAt(T, c) {
  const k = c + ''; T._stalls ??= new Map();
  if (!T._stalls.has(k)) { const st = planChunk(T.world, c[0], c[1]).st; T._stalls.set(k, st ? st.items.filter(i => i.id === 'stall').length : 0); }
  return T._stalls.get(k);
}
// what a street offers to sit on out of doors: anything people can sit at, whatever it is called
const SITS = new Set(['bench']);
export function seatsAt(T, c) {
  if (!c) return 0;
  const k = c + ''; T._seats ??= new Map();
  if (!T._seats.has(k)) { const st = planChunk(T.world, c[0], c[1]).st; T._seats.set(k, st ? st.items.filter(i => SITS.has(i.id)).length : 0); }
  return T._seats.get(k);
}
