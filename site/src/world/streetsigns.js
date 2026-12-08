// Plan 21 C2 (research/open-world/21-pillar-lift.md, pillars 13 and 14): the town's signs, so he can find his way.
//   - every road has a name (mr + en): the spiral arm by its turn, the radials by where they go, the locals and the
//     cross streets after the people a Maharashtra town names its roads for, the lanes and alleys by number;
//   - every junction has a name-plate post on a corner (a plate for each road that meets there, back to back so it
//     reads from both ways);
//   - where a main road (spiral, radial, highway, local) meets, a green direction board facing the main road's traffic
//     points to the two nearest places people ask for (hospital, police station, post office, bus stand, station...);
//   - every bus stop has a stop post with its red board and a shelter with a bench.
// The plan is pure data (no three.js): planSigns(roads, facilities, stops) -> [{ kind, x, z, ry, ... }], the same on
// every run; towngen builds each sign in the chunk holding it (buildSign). tests/street-signs.mjs checks that every
// junction is signed, every sign stands on a walk (off every carriageway) and every stop has its post.
import * as THREE from 'three';
import { box, cyl, at } from './parts.js';
import { board } from './signs.js';

const N = (en, mr) => ({ en, mr });
// the radials by where they go (RADIALS k: 0.2 + k pi/4)
const RADIAL = [N('Station Road', 'स्टेशन रोड'), N('Mill Road', 'मिल रोड'), N('Market Road', 'बाजार रोड'), N('Fort Road', 'किल्ला रोड'),
  N('Temple Road', 'मंदिर रोड'), N('Bandar Road', 'बंदर रोड'), N('College Road', 'कॉलेज रोड'), N('Tank Road', 'तलाव रोड')];
const PEOPLE = [N('Tilak', 'टिळक'), N('Gandhi', 'गांधी'), N('Nehru', 'नेहरू'), N('Shivaji', 'शिवाजी'), N('Phule', 'फुले'), N('Ambedkar', 'आंबेडकर'),
  N('Agarkar', 'आगरकर'), N('Gokhale', 'गोखले'), N('Ranade', 'रानडे'), N('Sane Guruji', 'साने गुरुजी'), N('Karve', 'कर्वे'), N('Savarkar', 'सावरकर'),
  N('Patel', 'पटेल'), N('Tagore', 'टागोर'), N('Bhagat Singh', 'भगतसिंग'), N('Shahu', 'शाहू'), N('Ahilya', 'अहिल्या'), N('Jijamata', 'जिजामाता')];
const ORD = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const DEV = '०१२३४५६७८९', dev = n => String(n).replace(/\d/g, d => DEV[d]);

export function roadNames(roads) {
  const count = { local: 0, cross: 0, lane: 0, alley: 0 };
  return roads.map(R => {
    if (R.kind === 'spiral') return N(`${ORD(R.turn + 1)} Ring Road`, `${dev(R.turn + 1)} रिंग रोड`);
    if (R.kind === 'radial') return RADIAL[R.k % RADIAL.length];
    if (R.kind === 'highway') return N('Coast Highway', 'सागरी महामार्ग');
    const n = count[R.kind] = (count[R.kind] || 0) + 1;
    if (R.kind === 'local') { const p = PEOPLE[(n - 1) % PEOPLE.length], r = Math.floor((n - 1) / PEOPLE.length); return N(`${p.en} Path${r ? ' ' + (r + 1) : ''}`, `${p.mr} पथ${r ? ' ' + dev(r + 1) : ''}`); }
    if (R.kind === 'cross') { const p = PEOPLE[(n * 7 + 3) % PEOPLE.length]; return N(`${ORD(1 + Math.floor((n - 1) / PEOPLE.length))} ${p.en} Cross Road`, `${p.mr} क्रॉस रोड ${dev(1 + Math.floor((n - 1) / PEOPLE.length))}`); }
    if (R.kind === 'lane') return N(`Lane ${n}`, `गल्ली क्र. ${dev(n)}`);
    return N(`Alley ${n}`, `बोळ क्र. ${dev(n)}`);
  });
}

// the places a direction board points to (their names on the board)
export const ASKED = {
  'hospital': N('Hospital', 'रुग्णालय'), 'police station': N('Police Stn', 'पोलीस ठाणे'), 'post office': N('Post Office', 'टपाल'),
  'bus stand': N('Bus Stand', 'बस स्थानक'), 'railway station': N('Railway Stn', 'रेल्वे स्थानक'), 'town hall': N('Town Hall', 'नगर भवन'),
  'health centre': N('Health Centre', 'आरोग्य केंद्र'), 'court and sub-jail': N('Court', 'न्यायालय'), 'municipal council': N('Municipal Office', 'नगर परिषद'),
  'covered market': N('Market', 'मंडई'), 'common': N('Common', 'मैदान'), 'library': N('Library', 'वाचनालय'),
};
const MAIN = new Set(['spiral', 'radial', 'highway', 'local']);
export const WALK = 1.8;                                   // towngen's walk width

// a grid of road segments for near queries
function segGrid(roads, cell = 24) {
  const G = new Map(), K = (i, j) => i * 100003 + j;
  roads.forEach((R, r) => { for (let m = 1; m < R.pts.length; m++) {
    const [ax, az] = R.pts[m - 1], [bx, bz] = R.pts[m], pad = R.w / 2 + 6;
    for (let i = Math.floor((Math.min(ax, bx) - pad) / cell); i <= Math.floor((Math.max(ax, bx) + pad) / cell); i++)
      for (let j = Math.floor((Math.min(az, bz) - pad) / cell); j <= Math.floor((Math.max(az, bz) + pad) / cell); j++) { const k = K(i, j); (G.get(k) || G.set(k, []).get(k)).push(r, m); }
  } });
  const near = (x, z) => G.get(K(Math.floor(x / cell), Math.floor(z / cell))) || [];
  // the distance from (x, z) to each road near, as Map(road -> { d, px, pz, tx, tz })
  const dists = (x, z) => {
    const out = new Map(), L = near(x, z);
    for (let q = 0; q < L.length; q += 2) {
      const r = L[q], m = L[q + 1], [ax, az] = roads[r].pts[m - 1], [bx, bz] = roads[r].pts[m], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)), px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz);
      const o = out.get(r); if (!o || d < o.d) { const l = Math.sqrt(l2); out.set(r, { d, px, pz, tx: dx / l, tz: dz / l }); }
    }
    return out;
  };
  return { near, dists };
}
const cross = (ax, az, bx, bz, cx, cz, dx, dz) => {
  const r = (bx - ax) * (dz - cz) - (bz - az) * (dx - cx); if (Math.abs(r) < 1e-9) return null;
  const t = ((cx - ax) * (dz - cz) - (cz - az) * (dx - cx)) / r, u = ((cx - ax) * (bz - az) - (cz - az) * (bx - ax)) / r;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [ax + (bx - ax) * t, az + (bz - az) * t] : null;
};

// the junctions: where two roads cross, or where one ends on another. -> [{ x, z, roads: [index...] }]
export function junctions(roads, S = segGrid(roads)) {
  const raw = [];
  roads.forEach((R, r) => {
    for (const e of [R.pts[0], R.pts[R.pts.length - 1]]) for (const [q, o] of S.dists(e[0], e[1])) if (q !== r && o.d < roads[q].w / 2 + 4) raw.push([o.px, o.pz, r, q]);
    for (let m = 1; m < R.pts.length; m++) {
      const [ax, az] = R.pts[m - 1], [bx, bz] = R.pts[m], L = S.near((ax + bx) / 2, (az + bz) / 2);
      for (let k = 0; k < L.length; k += 2) { const q = L[k], n = L[k + 1]; if (q <= r) continue;
        const c = cross(ax, az, bx, bz, ...roads[q].pts[n - 1], ...roads[q].pts[n]); if (c) raw.push([c[0], c[1], r, q]); }
    }
  });
  const out = [];                                          // one junction per 14 m
  for (const [x, z, a, b] of raw) {
    let J = out.find(j => Math.hypot(j.x - x, j.z - z) < 14);
    if (!J) out.push(J = { x, z, roads: [] });
    for (const r of [a, b]) if (!J.roads.includes(r)) J.roads.push(r);
  }
  return out;
}

// is (x, z) a place for a post: off every carriageway, on a walk (or a alley's edge), not in the water
function onWalk(S, roads, x, z, wet) {
  let walk = false;
  for (const [q, o] of S.dists(x, z)) { const R = roads[q], edge = R.kind === 'alley' ? 0.15 : 0.4, wd = R.kind === 'alley' ? 1.2 : WALK - 0.2;
    if (o.d < R.w / 2 + edge) return false; if (o.d < R.w / 2 + wd) walk = true; }
  return walk && !(wet && wet(x, z));
}

// the whole sign plan. facilities and stops in world coords; wet(x, z) true on water
export function planSigns(roads, facilities = [], stops = [], wet = null) {
  const S = segGrid(roads), names = roadNames(roads), out = [];
  const asked = facilities.filter(f => ASKED[f.name]);
  for (const J of junctions(roads, S)) {
    const rs = J.roads.slice().sort((a, b) => roads[b].w - roads[a].w), A = roads[rs[0]], d0 = S.dists(J.x, J.z);
    // a corner: round the junction, nearest first, the first spot on a walk
    let spot = null;
    for (let r = Math.max(2, A.w / 2 + 0.6); r < A.w / 2 + 16 && !spot; r += 0.7)
      for (let k = 0; k < 16 && !spot; k++) { const a = (k + 0.5) * Math.PI / 8, x = J.x + Math.cos(a) * r, z = J.z + Math.sin(a) * r; if (onWalk(S, roads, x, z, wet)) spot = [x, z]; }
    if (!spot) continue;
    const plates = rs.slice(0, 3).map(r => { const o = d0.get(r) || S.dists(J.x, J.z).get(r); return { name: names[r], kind: roads[r].kind, ry: o ? -Math.atan2(o.tz, o.tx) : 0 }; });
    out.push({ kind: 'junction', x: spot[0], z: spot[1], at: [J.x, J.z], roads: rs, plates });
    // a direction board where a main road meets: facing the main road's traffic, the two nearest asked-for places
    if (MAIN.has(A.kind) && rs.some(r => r !== rs[0] && roads[r].kind !== 'alley') && asked.length) {
      const o = d0.get(rs[0]); if (!o) continue;
      const toward = Math.sign((J.x - spot[0]) * o.tx + (J.z - spot[1]) * o.tz) || 1, fx = o.tx * toward, fz = o.tz * toward;   // the way traffic on A drives at this post
      const dests = asked.map(f => ({ f, d: Math.hypot(f.x - J.x, f.z - J.z) })).filter(q => q.d > 60).sort((p, q) => p.d - q.d).map(({ f, d }) => {
        const bx = (f.x - J.x) / d, bz = (f.z - J.z) / d, ahead = bx * fx + bz * fz, side = fx * bz - fz * bx;
        const arrow = ahead > 0.7 ? '↑' : ahead < -0.7 ? '↓' : side > 0 ? '→' : '←';
        return { name: ASKED[f.name], arrow, m: d < 1000 ? Math.round(d / 50) * 50 + ' m' : (d / 1000).toFixed(1) + ' km' };
      }).filter(q => q.arrow !== '↓').slice(0, 2);              // a board points the way on or across, never back
      const bx = spot[0] - fx * 2.5, bz = spot[1] - fz * 2.5;      // back along the road, before the junction
      if (dests.length && onWalk(S, roads, bx, bz, wet)) out.push({ kind: 'direction', x: bx, z: bz, ry: Math.atan2(-fx, -fz), dests });
    }
  }
  // the bus stops: the post and shelter on the walk beside the stop
  stops.forEach((s, i) => {
    let best = null; for (const [q, o] of S.dists(s.x, s.z)) if (roads[q].kind !== 'alley' && (!best || o.d < best.o.d)) best = { q, o };
    if (!best) return;
    const R = roads[best.q], { tx, tz } = best.o;
    for (let k = 0; k < 21; k++) {                         // at the stop, else slid along the road (off a crossing, off a bridge) up to 30 m
      const sl = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 3, px = best.o.px + tx * sl, pz = best.o.pz + tz * sl;
      for (const side of [1, -1]) {
        const nx = -tz * side, nz = tx * side, x = px + nx * (R.w / 2 + WALK * 0.55), z = pz + nz * (R.w / 2 + WALK * 0.55);
        if (onWalk(S, roads, x, z, wet)) { out.push({ kind: 'stop', x, z, ry: Math.atan2(nx, nz), stop: i, road: names[best.q] }); return; }
      }
    }
  });
  return out;
}

// ---------------------------------------------------------------------------------------------------- the meshes
const nocol = o => { o.userData.phys = 'none'; o.userData.noCollide = true; return o; };
const twoSided = (m, d = 0.02) => { const g = new THREE.Group(), b = m.clone(); m.position.z = d; b.position.z = -d; b.rotation.y = Math.PI; g.add(m, b); return g; };

// one sign, in its own frame (put it at x, z: towngen sets the position)
export function buildSign(s) {
  const g = new THREE.Group(); g.name = 'sign:' + s.kind; g.userData.sign = s.kind;
  if (s.kind === 'junction') {
    g.add(at(cyl(0.04, 0.05, 2.9, '#3A3F44', { mat: 'metal' }), 0, 1.45, 0));
    s.plates.forEach((p, k) => {
      const lines = [['mr', p.name.mr], ['en', p.name.en]], w = Math.max(0.9, 0.11 * Math.max(p.name.en.length, p.name.mr.length * 1.1));
      const pl = twoSided(nocol(board(lines, { look: 'central', w, h: 0.32, px: 160 })));
      pl.position.set(0, 2.65 - k * 0.36, 0); pl.rotation.y = p.ry + Math.PI / 2; pl.name = 'plate'; pl.userData.text = p.name.en; g.add(nocol(pl));
    });
  } else if (s.kind === 'direction') {
    const lines = s.dests.flatMap(d => [['en', `${d.arrow} ${d.name.en}  ${d.m}`], ['mr', `${d.arrow} ${d.name.mr}`]]);
    const w = 2.2, h = 0.3 * lines.length + 0.15, y = 2.3 + h / 2;
    for (const sx of [-1, 1]) g.add(at(cyl(0.05, 0.05, y + h / 2, '#4A4F54', { mat: 'metal' }), sx * (w / 2 - 0.15), (y + h / 2) / 2, 0));
    const b = nocol(board(lines, { look: 'exit', w, h, px: 200 })); b.position.set(0, y, 0.06); b.name = 'dirboard'; g.add(b);
    g.rotation.y = s.ry;
  } else if (s.kind === 'stop') {
    g.add(at(cyl(0.045, 0.05, 2.7, '#C8C8C8', { mat: 'metal' }), -1.6, 1.35, 0));
    const b = twoSided(nocol(board([['mr', 'बस थांबा'], ['en', 'BUS STOP']], { look: 'bus', w: 0.7, h: 0.45, px: 160 }))); b.position.set(-1.6, 2.5, 0); b.rotation.y = Math.PI / 2; b.name = 'stopboard'; g.add(nocol(b));
    for (const sx of [-1, 1]) for (const sz of [-0.4, 0.4]) g.add(at(box(0.08, 2.4, 0.08, '#5B6066', { mat: 'metal' }), sx * 1.1, 1.2, sz));   // the shelter
    g.add(at(box(2.5, 0.06, 1.2, '#6E8C9C', { mat: 'metal' }), 0, 2.43, 0));
    g.add(at(box(1.9, 0.06, 0.38, '#8A6A48', { mat: 'wood' }), 0, 0.45, 0.3));      // the bench at the back, facing the road (-z)
    const seat = new THREE.Object3D(); seat.position.set(0, 0, 0.25); seat.userData.use = [{ kind: 'sit', face: Math.PI, x: 0, z: 0 }]; g.add(seat);
    g.rotation.y = s.ry;
  }
  return g;
}
