// Plan 21 C3 (research/open-world/21-pillar-lift.md, pillars 14 and 17): the map and the minimap, drawn from the town
// plan (world/townplan.js) and the sign plan (world/streetsigns.js), not the old street chunks.
//   drawTownMap(ctx, W, H, o)   o: { plan, roads (world coords), dz, you: { x, z, yaw }, scale (px a metre), names,
//                                    stops, mini (the round minimap: north up, no labels but his road), places (facility
//                                    name -> short label), route ([[x, z], ...] the way to go), pin ({ x, z }), doors
//                                    ([{ x, z, open, opens: 'HH:MM' | null }] the places he can walk into) }
//   -> { where (the line under the map's title, "Station Road, ward 4"), labels, view: { cx, cz, s } }
// Labels are short (SHORT below, at most 14 letters) and only where they fit; the minimap shows roads, water, the places
// he can walk into and him. Pure canvas 2d: tests/town-map.mjs draws it into a recording context in node.
import { LAND } from '../world/townplan.js';

const ROAD_COL = { spiral: '#4A4466', radial: '#4A4466', highway: '#2F2A48', local: '#6A6488', cross: '#8A84A4', lane: '#A8A2BC', alley: '#BDB7CC' };
const GROUP_COL = { education: '#F6E27A', health: '#F3B9C8', safety: '#9FB4E8', civic: '#E8C89A', utility: '#B9AE9C', market: '#F0B36E', culture: '#C9A6E8', transport: '#A9C7C2', play: '#9CCB7E', green: '#9CCB7E' };
export const SHORT = {
  'post office': 'Post', 'police station': 'Police', 'police outpost': 'Police post', 'hospital': 'Hospital', 'health centre': 'Health ctr',
  'dispensary': 'Clinic', 'nursing home': 'Nursing hm', 'vet clinic': 'Vet', 'library': 'Library', 'municipal council': 'Council',
  'district office': 'District', 'utility offices': 'Bills', 'office block': 'Offices', 'telephone exchange': 'Phones', 'court and sub-jail': 'Court',
  'old age home': 'Old age hm', 'orphanage': 'Orphanage', "women's hostel": 'Hostel', 'town hall': 'Town hall', 'bus stand': 'Bus stand',
  'railway station': 'Station', 'covered market': 'Market', 'weekly market': 'Weekly market', 'common': 'Common', 'cinema': 'Cinema',
  'stadium': 'Stadium', 'college': 'College', 'fire station': 'Fire stn', 'petrol pump': 'Petrol', 'hill shrine': 'Shrine',
  'secondary school': 'School', 'primary school': 'School', 'ward park': 'Park', 'community hall': 'Hall', 'interstate bus stand': 'ST stand',
};
export const MAX_LABEL = 14;
const short = n => (SHORT[n] || n).slice(0, MAX_LABEL);

export function drawTownMap(ctx, W, H, o) {
  const { plan, roads, dz = 0, you, scale: s = 2.4, names = [], stops = [], mini = false, route = null, pin = null, doors = [] } = o;
  const cx = you.x, cz = you.z, X = x => W / 2 + (x - cx) * s, Z = z => H / 2 + (z - cz) * s;
  const inView = (x, z, pad = 40) => X(x) > -pad && X(x) < W + pad && Z(z) > -pad && Z(z) < H + pad;
  ctx.save();
  if (mini) { ctx.beginPath(); ctx.arc(W / 2, H / 2, Math.min(W, H) / 2 - 1, 0, 7); ctx.clip(); }
  ctx.fillStyle = '#DCCFAE'; ctx.fillRect(0, 0, W, H);
  // the sea, the beach, the rail
  ctx.fillStyle = '#EDD68F'; ctx.fillRect(0, Z(LAND.beach + dz), W, H); ctx.fillStyle = '#8E9CF0'; ctx.fillRect(0, Z(LAND.highway + dz + 40), W, H);
  ctx.strokeStyle = '#6E6A70'; ctx.lineWidth = Math.max(1, 4 * s); ctx.setLineDash([6, 4]); ctx.beginPath(); ctx.moveTo(0, Z(LAND.rail + dz)); ctx.lineTo(W, Z(LAND.rail + dz)); ctx.stroke(); ctx.setLineDash([]);
  // the water
  const line = (pts, w, col, off = 0) => { ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, w * s); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath();
    let on = false; for (const [x, z] of pts) { const px = X(x), pz = Z(z + off); if (!on) { ctx.moveTo(px, pz); on = true; } else ctx.lineTo(px, pz); } ctx.stroke(); };
  for (const [L, w] of [[LAND.river, LAND.riverW], [LAND.canal, 8], [LAND.drain, 10]]) line(L, w, '#8E9CF0', dz);
  // the places: their plots, coloured by group
  const places = [];
  for (const f of plan.facilities) {
    const x = f.x, z = f.z + dz; if (!inView(x, z, Math.max(f.w, f.d) * s)) continue;
    ctx.save(); ctx.translate(X(x), Z(z)); ctx.rotate(f.a || 0);
    ctx.fillStyle = GROUP_COL[f.group] || '#E2DED4'; ctx.strokeStyle = '#0A0618'; ctx.lineWidth = mini ? 1 : 1.5;
    ctx.fillRect(-f.w * s / 2, -f.d * s / 2, f.w * s, f.d * s); ctx.strokeRect(-f.w * s / 2, -f.d * s / 2, f.w * s, f.d * s); ctx.restore();
    places.push(f);
  }
  // the roads, the small ones first
  const order = ['alley', 'lane', 'cross', 'local', 'radial', 'spiral', 'highway'];
  for (const k of order) roads.forEach(R => { if (R.kind === k && R.pts.some(([x, z]) => inView(x, z, 200))) line(R.pts, R.w, ROAD_COL[k]); });
  // plan 22 R4: the way, along the roads (paper under ink-blue so it reads over any road colour)
  if (route && route.length > 1) for (const [w, col] of [[mini ? 7 : 9, '#F1E9D2'], [mini ? 4 : 5, '#2E3BDB']]) {
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath();
    route.forEach(([x, z], i) => i ? ctx.lineTo(X(x), Z(z)) : ctx.moveTo(X(x), Z(z))); ctx.stroke();
  }
  // plan 22 R4: the doors he can go in: green while open, grey while shut
  for (const d of doors) if (inView(d.x, d.z, 10)) {
    ctx.fillStyle = d.open ? '#2E9E5B' : '#8A8794'; ctx.strokeStyle = '#F1E9D2'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(X(d.x), Z(d.z), mini ? 4.5 : 7, 0, 7); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#0A0618'; ctx.lineWidth = 1.2; ctx.stroke();
  }
  // the bus stops
  if (!mini) { ctx.fillStyle = '#C8322A'; for (const q of stops) if (inView(q.x, q.z)) { ctx.beginPath(); ctx.arc(X(q.x), Z(q.z), 4, 0, 7); ctx.fill(); } }
  // labels: places (short, only if the plot is wide enough on screen or it is asked for), then main road names
  const labels = [];
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (!mini) {
    ctx.font = '500 13px "DM Mono", monospace';
    const taken = [];
    const put = (t, x, y, col = '#0A0618') => {
      const w = t.length * 8 + 6, r = [x - w / 2, y - 9, x + w / 2, y + 9];
      if (r[0] < 4 || r[2] > W - 4 || r[1] < 4 || r[3] > H - 4 || taken.some(q => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1])) return false;
      taken.push(r); ctx.fillStyle = 'rgba(241,233,210,.85)'; ctx.fillRect(r[0], r[1], w, 18); ctx.fillStyle = col; ctx.fillText(t, x, y); labels.push(t); return true;
    };
    for (const f of places.sort((p, q) => (SHORT[q.name] ? 1 : 0) - (SHORT[p.name] ? 1 : 0) || q.w * q.d - p.w * p.d)) if (SHORT[f.name] || f.w * s > 60) put(short(f.name), X(f.x), Z(f.z + dz));
    for (const d of doors) if (!d.open && d.opens && inView(d.x, d.z, -20)) put(`opens ${d.opens}`, X(d.x), Z(d.z) + 20, '#8A2A1E');
    roads.forEach((R, i) => {
      if (!['spiral', 'radial', 'highway', 'local'].includes(R.kind) || !names[i]) return;
      const mid = R.pts.filter(([x, z]) => inView(x, z, -30)); if (!mid.length) return;
      const [x, z] = mid[mid.length >> 1]; put(names[i].en.slice(0, MAX_LABEL + 4), X(x), Z(z), '#2E3BDB');
    });
  }
  // plan 22 R4: the pin, a drop; on the minimap a pin past the rim sits on the rim, pointing out to it
  if (pin) {
    let px = X(pin.x), pz = Z(pin.z), rim = false; const R = Math.min(W, H) / 2 - 12;
    if (mini && Math.hypot(px - W / 2, pz - H / 2) > R) { const a = Math.atan2(pz - H / 2, px - W / 2); px = W / 2 + Math.cos(a) * R; pz = H / 2 + Math.sin(a) * R; rim = a; }
    ctx.fillStyle = '#E0368F'; ctx.strokeStyle = '#0A0618'; ctx.lineWidth = 2;
    if (rim !== false) { const a = rim, k = 9; ctx.beginPath(); ctx.moveTo(px + Math.cos(a) * k, pz + Math.sin(a) * k); ctx.lineTo(px + Math.cos(a + 2.4) * k, pz + Math.sin(a + 2.4) * k); ctx.lineTo(px + Math.cos(a - 2.4) * k, pz + Math.sin(a - 2.4) * k); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    else { const r = mini ? 6 : 9; ctx.beginPath(); ctx.moveTo(px, pz); ctx.arc(px, pz - r * 1.9, r, Math.PI * 0.75, Math.PI * 2.25); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#F1E9D2'; ctx.beginPath(); ctx.arc(px, pz - r * 1.9, r * 0.38, 0, 7); ctx.fill(); }
  }
  // him: the arrow at the middle
  const hx = Math.sin(you.yaw), hz = Math.cos(you.yaw), px = W / 2, pz = H / 2, r = mini ? 6 : 10;
  ctx.fillStyle = '#2E3BDB'; ctx.strokeStyle = '#F1E9D2'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(px + hx * r * 2.2, pz + hz * r * 2.2); ctx.lineTo(px - hz * r * 0.9, pz + hx * r * 0.9); ctx.lineTo(px + hz * r * 0.9, pz - hx * r * 0.9); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(px, pz, r, 0, 7); ctx.stroke(); ctx.fill(); ctx.strokeStyle = '#0A0618'; ctx.lineWidth = 2; ctx.stroke();
  if (!mini) {                                             // north and the scale bar
    ctx.fillStyle = '#0A0618'; ctx.font = '700 18px "DM Mono", monospace'; ctx.fillText('N ↑', W - 34, 24);
    ctx.fillRect(24, H - 30, 100 * s, 5); ctx.textAlign = 'left'; ctx.font = '500 16px "DM Mono", monospace'; ctx.fillText('100 m', 24, H - 44);
  }
  ctx.restore();
  if (mini) { ctx.strokeStyle = '#0A0618'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(W / 2, H / 2, Math.min(W, H) / 2 - 1, 0, 7); ctx.stroke(); }
  // where he is: the nearest road's name, and the ward
  let best = null, bd = Infinity;
  roads.forEach((R, i) => { for (let m = 1; m < R.pts.length; m++) { const [ax, az] = R.pts[m - 1], [bx, bz] = R.pts[m];
    if (Math.abs(ax - cx) > 60 && Math.abs(bx - cx) > 60) continue;
    const dx = bx - ax, dzz = bz - az, l2 = dx * dx + dzz * dzz || 1, t = Math.max(0, Math.min(1, ((cx - ax) * dx + (cz - az) * dzz) / l2)), d = Math.hypot(cx - ax - dx * t, cz - az - dzz * t);
    if (d < bd) { bd = d; best = i; } } });
  return { where: best != null && bd < 40 && names[best] ? names[best].en : '', labels, view: { cx, cz, s } };
}
