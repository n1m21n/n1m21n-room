// The spiral town in the open world, stage 1 (research/open-world/16-town-in-world.md). The town plan (world/townplan.js)
// is the town; the chunk grid only streams it. Each chunk takes the roads, lots, facility pieces and water that touch it
// and builds them in its own frame: a ground painted from the plan (roads, walks, river, facility yards), a block per
// lot at the plan's floors, a block per facility piece. The default world since 2026-12-07; ?town=street gives the old street chunks
// until an off/on comparison says the town is better.
//
// Roads (plan 21 A1): near chunks build each road from world/kits/roads.js (asphalt, gutters, tracks, paint, junction
// zebras, the raised median of a divided road) on top of the painted ground; far chunks keep the paint.
//
//   world x = plan x;  world z = plan z + dz, so the plan's beach line sits on the old world's beach (BEACH_Z0)
import * as THREE from 'three';
import { NATURE_PROPS } from './nature.js';
import { makeTownPlan, LAND, R_OUT, BANDS, lineD } from '../world/townplan.js';
import { WALK, KERB, WALK_Y } from '../world/frontage.js';
import { FOUNDED, BOOTHS } from '../world/founded.js';
import { rng, childSeed, hash32 } from '../world/seed.js';
import { box, at, tiledBox, bake, bakeSteps, canvasTex, due, geoPart } from '../world/parts.js';
import { planShop, buildShopSteps } from '../world/kits/shops.js';
import { buildFit, planFit } from '../world/kits/shopfit.js';
import { planBuilding, planBuildingSteps, buildBuilding, buildBuildingSteps, floorInsideSteps, streetDoors, streetDoorSpans, COVER } from '../world/kits/buildings.js';
import { makePainting, makeRoomPiece, INDOOR, PAINTINGS } from './surreal.js';
import { PUBLIC, publicSize } from '../world/kits/public.js';
import { poolMesh } from './pools.js';
import { hoursFor } from '../world/hours.js';
import { buildFace } from '../world/civicface.js';
import { frontDetail, paintFront } from '../world/frontdetail.js';
import { roomFaceSteps } from '../world/roomface.js';
import { planSigns, buildSign } from '../world/streetsigns.js';
import { board } from '../world/signs.js';
import { roomDetail } from '../world/kits/detail.js';
import { leafRects } from '../world/layout.js';
import { STREET_PROPS } from '../world/kits/street.js';
import { FURN } from '../world/kits/furniture.js';
import '../world/kits/furniture_public.js';
import { roadPiece, flagsAt, MAJOR } from '../world/kits/roads.js';
import { parkedCar, lanes } from '../world/roadspec.js';
import { streetAsset, streetAssetSteps } from '../world/assets/street.js';
import { planVehicle } from '../world/kits/vehicles.js';
import { CAR_KINDS } from '../world/kits/cars.js';
import { plant, plantHeight } from '../world/kits/trees.js';
import { HALL, townHallSteps, hallInsideSteps, hallPictures } from '../world/kits/townhall.js';
import { registerHours } from './hoursfx.js';
import { registerUse } from './useworld.js';
import { addSite } from '../world/interiors.js';
import { buildLot, fillOf, takenBays, planLot } from '../world/parkinglot.js';
import { padKit, PAD } from '../world/kits/pads.js';
import { STAFF } from '../world/occupancy.js';
const STAFF_N = name => (STAFF[name] || []).reduce((n, [, c]) => n + (Array.isArray(c) ? c[0] : c), 0);
import { paintGrounds, walkPlants } from '../world/grounds.js';
import { landmarks, waterTower, playSet } from '../world/landmarks.js';
import { standsKit } from '../world/kits/stands.js';
import { groundKitSteps } from '../world/kits/grounds.js';
import { railGeo, containerGeo, compoundWallGeo, plinthCol, ribCol, boxHull, ISO20 } from '../world/kits/padparts.js';
import { chunkPlants } from '../world/plantinst.js';
import { tradeFront, WIDTH as HT_WIDTH, DEPTH as HT_DEPTH } from './hometrade.js';

// one faceted leaf clump, the same hand as the boulders and tree crowns; a hedge is many of these overlapping, never a crate
function mound(l, h, w) {
  const g = new THREE.IcosahedronGeometry(0.5, Math.max(l, w) < 0.35 ? 0 : 1), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), n = 1 + 0.18 * Math.sin(x * 9.1 + y * 13.7 + z * 11.3 + l * 17);   // same at a shared corner, so faces stay joined
    P.setXYZ(i, x * l * n, y * h * n, z * w * n);
  }
  g.computeVertexNormals();
  return g;
}

// panes that glow only after dark (main.js shows them when the night is deep enough)
export const NIGHT_GLOWS = new Set();
// furnishings drawn only while the camera is in or close to their building (the hall's 570 seats): main.js shows them
export const INSIDES = new Set();
// ?hall=0 builds the town hall as the plain facility box again: the 'off' side of its off/on proof (tests/hall-ab.mjs)
const HALL_KIT = typeof location === 'undefined' || !/[?&]hall=0/.test(location.search);
// ?kita=0 builds kit A's types (public.js: library, post office, police, health...) as plain facility boxes again
const KIT_A = typeof location === 'undefined' || !/[?&]kita=0/.test(location.search);
// kit A: the public buildings as built (id -> { b, f, at, ry }), for tests and the occupancy / use / till passes
export const PUBLIC_SITES = new Map();
// one floor of a kit A building: its rooms built a room at a time, baked; the plan 20 detail layer (wear, shade,
// clutter: three draw calls a room) stays unbaked on top, as in the lab
// plan 21 B1: the bake keeps seats only, so the floor's other use points (counters, windows, desks, beds, basins) are read
// off the furniture first and handed to the baked floor, in its frame, with the facility they belong to (use.js, S2)
export function floorUse(g, fac) {
  const out = [], q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3();
  g.updateMatrixWorld(true);
  g.traverse(o => { const list = o.userData?.use; if (o === g || !Array.isArray(list)) return;
    o.matrixWorld.decompose(v, q, new THREE.Vector3()); const oy = e.setFromQuaternion(q, 'YXZ').y;
    for (const u of list) { if (u.kind === 'sit') continue; const p = new THREE.Vector3(u.x || 0, u.y || 0, u.z || 0).applyMatrix4(o.matrixWorld);
      out.push({ ...u, x: p.x, y: p.y, z: p.z, face: oy + (u.face || 0), facility: fac }); } });
  return out;
}
// plan 21 B4: the entry floor as S5's frame (world/occupancy.js frameOf): its rooms as boxes in the floor's frame, the
// stair core as one more, and a portal for every door between them (a door on an outside wall is to the street), so
// staff and visitors walk in from the street door and round the walls, not through them
export function floorFrame(g, b, k) {
  const rooms = [], portals = [], y0 = k * (b.FH || FH), y1 = y0 + (b.FH || FH), list = [];
  for (const ug of g.children) for (const rg of ug.children) { const m = rg.userData.room; if (!m?.rect) continue;
    const ox = ug.position.x, oz = ug.position.z, r = m.rect, space = `${m.type}:${list.length}`;
    list.push({ m, ox, oz, space }); rooms.push({ space, kind: m.type, box: [ox + r.x0, y0, oz + r.z0, ox + r.x1, y1, oz + r.z1] }); }
  for (const c of b.cols || []) if (c.type === 'core') rooms.push({ space: `core:${rooms.length}`, kind: 'stair', box: [c.x0, y0, b.z0, c.x1, y1, b.z1] });
  const inside = (x, z) => rooms.find(q => x > q.box[0] && x < q.box[3] && z > q.box[2] && z < q.box[5]);
  const seen = new Set();
  for (const { m, ox, oz, space } of list) for (const o of m.openings || []) {
    if (o.kind !== 'door') continue; const r = m.rect, t = (o.t0 + o.t1) / 2;
    // wall t runs clockwise from above (layout.js): N x0->x1, E z0->z1, S x1->x0, W z1->z0
    const [x, z, nx, nz] = o.wall === 'S' ? [r.x1 - t, r.z1, 0, 1] : o.wall === 'N' ? [r.x0 + t, r.z0, 0, -1] : o.wall === 'E' ? [r.x1, r.z0 + t, 1, 0] : [r.x0, r.z1 - t, -1, 0];
    const wx = ox + x, wz = oz + z, other = inside(wx + nx * 0.45, wz + nz * 0.45);
    const to = other && other.space !== space ? other.space : (k === 0 && (o.street || (m.outside || []).includes(o.wall)) ? 'street' : null);
    if (!to) continue; const id = [space, to].sort().join('|') + '@' + wx.toFixed(1) + ',' + wz.toFixed(1); if (seen.has(id)) continue; seen.add(id);
    portals.push({ a: space, b: to, at: [wx, y0 + 1.2, wz], w: o.t1 - o.t0 });
  }
  return { rooms, portals };
}
// plan 21 C6: the women's hostel's warden. Visitors get the entry (the office), the waiting room and the toilets; every
// door from those into the rest (dormitories, mess, kitchen, the stairs up) is a shut door panel with the warden's line
// on it (use.js checkUse: staffOnly + refuse). Returns the use points; the panels go into g (baked, so solid)
export const VISITOR_KINDS = new Set(['office', 'waiting', 'toilet']);
export const WARDEN_SAYS = 'The warden: visitors wait here. Men are not allowed past this door.';
export function wardenDoors(g, frame, fac) {
  const kind = new Map(frame.rooms.map(r => [r.space, r.kind])), out = [];
  for (const P of frame.portals) {
    if (P.a === 'street' || P.b === 'street') continue;
    const ka = kind.get(P.a), kb = kind.get(P.b), va = VISITOR_KINDS.has(ka), vb = VISITOR_KINDS.has(kb); if (va === vb) continue;
    const vis = frame.rooms.find(r => r.space === (va ? P.a : P.b)).box, [x, y, z] = P.at, y0 = y - 1.2;
    // the wall the door is in: the visitor room's edge nearest the portal; the visitor stands 0.55 m in from it
    const ed = [[Math.abs(x - vis[0]), 1, 0], [Math.abs(x - vis[3]), -1, 0], [Math.abs(z - vis[2]), 0, 1], [Math.abs(z - vis[5]), 0, -1]].sort((p, q) => p[0] - q[0])[0], nx = ed[1], nz = ed[2];
    const panel = at(box(nx ? 0.08 : P.w + 0.04, 2.15, nx ? P.w + 0.04 : 0.08, '#6B4A2E', { mat: 'wood', ink: 0.006 }), x, y0 + 1.075, z);
    panel.userData.warden = true; g.add(panel);
    out.push({ kind: 'ring', label: "the warden's door", x: x + nx * 0.55, y: y0, z: z + nz * 0.55, face: Math.atan2(-nx, -nz), facility: fac, staffOnly: true, refuse: WARDEN_SAYS, warden: [x, z] });
  }
  return out;
}
export function* publicInsideSteps(b, f, fac) {
  const g = yield* floorInsideSteps(b, f, { detail: false });
  const use = fac ? floorUse(g, fac) : [], frame = fac && f === 0 ? floorFrame(g, b, f) : null;
  // a seat faces the way its furniture is turned, as every other use point does
  const seats = []; if (frame) g.traverse(o => { if (o === g || !o.userData?.use) return; const oy = new THREE.Euler().setFromQuaternion(o.getWorldQuaternion(new THREE.Quaternion()), 'YXZ').y;
    for (const u of o.userData.use) if (u.kind === 'sit') { const p = new THREE.Vector3(u.x || 0, u.y || 0, u.z || 0).applyMatrix4(o.matrixWorld); seats.push({ kind: 'sit', x: p.x, y: p.y, z: p.z, face: oy + (u.face || 0) }); } });
  const ward = frame && fac.type === "women's hostel" ? wardenDoors(g, frame, fac) : [];   // plan 21 C6: no men past the entry
  const ib = yield* bakeSteps(g);
  if (use.length || ward.length) { ib.userData.use = [...use, ...ward]; registerUse(ib); }
  if (frame) Object.assign(ib.userData, { facility: fac.type, rooms: frame.rooms, portals: frame.portals, occUses: [...use, ...seats] });   // S5 finds it (occupancy_mount.js)
  for (const ug of g.children) for (const rg of ug.children) {
    const m = rg.userData.room; if (!m) continue;
    const odd = makeRoomPiece(childSeed(hash32(fac?.id ?? ''), `room${f}:${Math.round(ug.position.x + rg.position.x)},${Math.round(ug.position.z + rg.position.z)}`), m.W * m.D);
    if (odd) { odd.position.set(ug.position.x + rg.position.x, ug.position.y + b.FH - INDOOR.drop, ug.position.z + rg.position.z); ib.add(odd); }
    if (m.W * m.D > 30) yield 'slice';                                // a big room's detail is ~3.5 ms: a slice of its own
    const d = roomDetail(m.plan, {}); d.position.set(ug.position.x + rg.position.x, ug.position.y, ug.position.z + rg.position.z); ib.add(d);
    if (due()) yield 'detail:' + m.type;
  }
  g.traverse(o => o.geometry?.dispose());
  return ib;
}

// step 15: a home is a walk-in. The kit building's own rooms (units.js: living, kitchen, bedrooms, bathroom) stream in
// behind its street door like kit A's. In each kitchen stands the larder (use 'open', larder: the lot's id): main.js reads
// what the household living there has in it from the sim (together.js larderOn). HOME_SITES: as built, for tests
export const HOME_SITES = new Map();
export function homeLarders(g, id) {
  const out = [];
  for (const ug of g.children) for (const rg of ug.children) { const m = rg.userData.room; if (m?.type !== 'kitchen') continue;
    // the room plan's own standing spots at its food store (fridge, else the counters): the one with the most floor round it
    const items = m.plan?.items || [], W = m.plan.room.W / 2, D = m.plan.room.D / 2, feet = items.filter(q => q.w && q.d).map(q => { const s = Math.abs(Math.sin(q.ry || 0)) > 0.5, hw = (s ? q.d : q.w) / 2, hd = (s ? q.w : q.d) / 2; return { foot: q.foot || [q.x - hw, q.z - hd, q.x + hw, q.z + hd] }; }).concat(leafRects(m.plan.room).map(foot => ({ foot })));   // a wall rack has no foot in the plan: its own box; the open door leaves
    const room = (px, pz) => Math.min(W - Math.abs(px), D - Math.abs(pz), ...feet.map(({ foot: [x0, z0, x1, z1] }) => Math.hypot(Math.max(x0 - px, 0, px - x1), Math.max(z0 - pz, 0, pz - z1))));
    let best = null; for (const it of [...items.filter(q => q.id === 'fridge'), ...items.filter(q => q.id === 'counter')]) for (const [px, pz] of it.approach || []) { const r = room(px, pz); if (!best || r > best.r + 0.05) best = { it, px, pz, r }; }
    if (!best) continue; const { it, px: ax, pz: az } = best, x = ug.position.x + rg.position.x, z = ug.position.z + rg.position.z;
    out.push({ kind: 'open', x: x + ax, y: ug.position.y, z: z + az, face: Math.atan2(it.x - ax, it.z - az), larder: id, label: 'look in the larder', say: '' }); }
  return out;
}
// step 16: what the household living in a home owns that shows (main.js sets it from the sim: together.js radioIn)
export const HOME_OWNS = { radio: () => false };
export function* homeInsideSteps(b, f, id) {
  const g = yield* floorInsideSteps(b, f, { detail: false }), use = homeLarders(g, id);
  // step 16: the ground floor is a live place (occupancy_mount.js): the household in, and the ties who called this evening
  const frame = f === 0 ? floorFrame(g, b, f) : null, seats = [];
  if (frame) g.traverse(o => { for (const u of o.userData?.use || []) if (u.kind === 'sit' && o !== g) { const p = new THREE.Vector3(u.x || 0, u.y || 0, u.z || 0).applyMatrix4(o.matrixWorld); seats.push({ ...u, x: p.x, y: p.y, z: p.z }); } });
  const ib = yield* bakeSteps(g);
  if (use.length) { ib.userData.use = use; registerUse(ib); }
  if (frame) Object.assign(ib.userData, { facility: 'home', rooms: frame.rooms, portals: frame.portals, occUses: seats });
  // step 16: the household's radio set, on the living room's coffee table, its own object (a use point: turn it on)
  if (HOME_OWNS.radio(id)) for (const ug of g.children) for (const rg of ug.children) { const m = rg.userData.room; if (m?.type !== 'living') continue;
    const ct = (m.plan?.items || []).find(q => q.id === 'coffee_table'); if (!ct) continue;
    const s = { w: 0.38, d: 0.18, h: 0.25 }, set = FURN.radio_set.make(rng(childSeed(hash32(id), 'radio')), s, {}), ry = (ct.ry || 0) + Math.PI;
    set.position.set(ug.position.x + rg.position.x + ct.x, ug.position.y + (ct.h || 0.42), ug.position.z + rg.position.z + ct.z); set.rotation.y = ry;
    set.userData.use = FURN.radio_set.use(s).map(u => ({ ...u, home: id })); set.userData.radio = id; ib.add(set); registerUse(set); break; }
  for (const ug of g.children) for (const rg of ug.children) {
    const m = rg.userData.room; if (!m) continue;
    const d = roomDetail(m.plan, {}); d.position.set(ug.position.x + rg.position.x, ug.position.y, ug.position.z + rg.position.z); ib.add(d);
    if (due()) yield 'detail:' + m.type;
  }
  g.traverse(o => o.geometry?.dispose());
  return ib;
}

const FH = 3.1;                                                          // floor to floor (m)
const EDGE = 0.17, GAP = 0.25;                                           // wall + skin round the rooms; a gap between neighbours
// stage 2: a raised walk each side of every road but a alley: a kerb stone at the road's edge, then paving, 0.15 m up
// (the old street's walk). A lot whose setback is narrower than the walk has its building stepped back to clear it
const PIECE = 6;                                         // WALK, KERB: world/frontage.js (props a place puts out stand on it)
// D3: the electric pole (an 8 m PSC pole) and its wires: [across offset, height, sag, colour]; the low black ones are phone and cable TV
const POLE_H = 8, WIRE_U = [-0.6, -0.2, 0.2, 0.6], WIRES = [[-0.6, 7.76, 0.3, '#3A3A3C'], [-0.2, 7.76, 0.3, '#3A3A3C'], [0.2, 7.76, 0.3, '#3A3A3C'], [0.6, 7.76, 0.3, '#3A3A3C'], [-0.1, 5.6, 0.7, '#141416'], [0.12, 5.3, 0.9, '#141416']];
const YARD_X = 2.0, YARD_Z = 0.5;   // the ground a walk-in public building keeps clear: each side of it, front and back
const LOT_GRAZE = 0.8;              // a house lot may touch its wall line by this much (the house sits in from its lot's edge)
const inset = L => L.road === 'alley' ? 0.1 : Math.max(0.1, WALK + 0.15 - (BANDS[L.band]?.set || 0));

// the middle of a lot's front wall (plan coords): where its household sits out
export function lotDoor(L) {
  const ry = L.side === 1 ? Math.PI - L.a : -L.a, d = L.d / 2 - inset(L);
  return { x: L.x + Math.sin(ry) * d, z: L.z + Math.cos(ry) * d };
}

// stage 2: the kit building a lot gets (pure: the same lot always gets the same building). The widest kind whose
// footprint fits the lot, at the plan's floors; a lot too narrow for any is a row house laid out to its width (a 1RK a
// floor, the old-city pol / row house). Null if not even that fits (the caller puts up a plain block)
export function lotBuilding(L, seed) { const it = lotBuildingSteps(L, seed); let x; while (!(x = it.next()).done); return x.value; }
// the same, stepped: each try its own step, and the rooms of a try yield as they are planned (one lot ran 41 ms)
export function* lotBuildingSteps(L, seed) {
  const s = childSeed(seed, 'kit'), fits = b => b.W + 2 * EDGE <= L.w - GAP && b.D + 2 * EDGE <= L.d - 0.1 - inset(L);
  const D = L.d - 2 * EDGE - 0.2 - inset(L), fl = Math.max(1, L.floors || 1);
  const tries = fl >= 8 ? ['tower', 'block'] : L.w >= 20.5 ? ['walkup', 'shophouse'] : L.w >= 11.8 ? (fl >= 3 ? ['shophouse', 'house'] : ['house', 'bungalow']) : L.w >= 9 && fl <= 1 ? ['bungalow'] : [];
  for (const kind of tries) for (let k = 0; k < 3; k++) {
    if (due()) yield 'lotplan';
    try { const b = yield* planBuildingSteps(childSeed(s, kind + k), { kind, floors: kind === 'bungalow' ? 1 : kind === 'house' ? 2 : fl, D }); if (fits(b)) return b; } catch (e) { /* next */ }
  }
  const W = Math.floor(Math.min(7.5, L.w - GAP - 2 * EDGE - 0.1) * 10) / 10;            // rooms snap up to 0.1 m: leave that
  if (W < 3.4) return null;
  for (let k = 0; k < 8; k++) {
    if (due()) yield 'lotplan';
    try { const b = yield* planBuildingSteps(childSeed(s, 'row' + k), { kind: 'row', floors: Math.min(4, fl), unitW: W, D }); if (fits(b)) return b; } catch (e) { /* next */ }
  }
  return null;
}
// plan 33 A: a lot the agents founded gets the front of its use, not a home's: its widest unit column on the road edge
// opens on the ground floor as that kind of shop (shops.js). Null for a home lot or a building with no unit wide enough
export const LOT_SHOP = { grocer: 'grocery', clinic: 'clinic', 'game room': 'game room' };
export function lotShop(L, b, seed) {
  const kind = L.founded && LOT_SHOP[L.use]; if (!kind || !b) return null;
  let best = -1; b.cols.forEach((c, ci) => { if (c.type === 'unit' && c.W > 2.4 && (best < 0 || c.W > b.cols[best].W)) best = ci; });
  if (best < 0) return null;
  const c = b.cols[best]; return { ci: best, x0: c.x0, x1: c.x1, plan: planShop(childSeed(seed, 'shop'), { kind }) };
}
// plan 33 step 3: a founded shop is a walk-in. Its door is the shopfront's (shops.js doorAt, the same spot as the street
// world's shops), its inside the fitted unit behind it (shopfit.js: shelves, counter, the keeper's and a customer's spot),
// streamed by the interiors runtime like kit A. All in the building's frame. LOT_SITES: as built, for tests and main.js
export const LOT_SITES = new Map();
// step 17 (D8, schedules you can see): a founded shop's roll-down shutter across its front, down while none of its
// keepers is at work there (main.js reads that from the agents' own days, open/agents/game.js keeperOf). The shutters
// built so far, for main.js to raise and lower: { g, lot }
export const SHUTTERS = new Set();
// a trade run from home (kitchen, tailoring, tuition) and where its keeper stands at the front; main.js shows the owner there in hours
export const TRADES = new Map();
const CANOPY = 1.05;   // m past a door's jamb that its canopy reaches (the widest kit: half of w + 1.8, and a hand)
export function lotShutter(b, sh) {
  const w = sh.x1 - sh.x0 - 0.1, h = Math.min(2.7, b.FH - 0.35), g = new THREE.Group(), z = b.z1 + EDGE + 0.06, x = (sh.x0 + sh.x1) / 2;
  g.add(at(box(w, h, 0.03, '#8E959C', { mat: 'metal', ink: 0.006 }), x, h / 2, z));
  for (let y = 0.18; y < h; y += 0.18) g.add(at(box(w, 0.025, 0.045, '#767D84', { mat: 'metal', ink: false }), x, y, z + 0.01));   // the ribs
  g.add(at(box(w + 0.12, 0.22, 0.24, '#5E656C', { mat: 'metal', ink: 0.006 }), x, h + 0.11, z - 0.05));   // the roll box
  g.add(at(box(0.18, 0.05, 0.06, '#3A3F44', { mat: 'metal', ink: 0.004 }), x, 0.12, z + 0.04));          // the handle and lock
  g.visible = false; return g;
}
export const lotSiteId = L => `lot:${Math.round(L.x)},${Math.round(L.z)}`;
export function lotShopDoor(b, sh) {
  const w = sh.x1 - sh.x0 + 0.1, inner = w - 0.36, doorW = Math.min(1.0, inner * 0.4), dx = (sh.plan.doorAt || 1) * (inner - doorW) / 2;
  return { x: (sh.x0 + sh.x1) / 2 + dx, z: b.z1 + EDGE, w: doorW };
}
export function lotShopFit(b, sh) {
  const W = sh.x1 - sh.x0, D = b.z1 - b.z0, cx = (sh.x0 + sh.x1) / 2, cz = (b.z0 + b.z1) / 2, P = planFit(sh.plan, W, D);
  return { W, D, cx, cz, keeper: { x: cx + P.keeper.x, z: cz + P.keeper.z, ry: P.keeper.ry }, talk: { x: cx + P.talk.x, z: cz + P.talk.z },
    counter: { x: cx + P.counter.x, z: cz + P.counter.z, w: P.counter.w, d: P.counter.d } };
}
// the shop's one room, its shopfront doorway onto the street, and where a shopper stands: the counter, then a browse
// spot a metre off the back wall and the wall across from the counter, one per shelf bay [S: SHELF is the bay pitch]
const SHELF = 1.2;
export function lotShopFrame(b, sh, F = lotShopFit(b, sh)) {
  const d = lotShopDoor(b, sh), P = planFit(sh.plan, F.W, F.D), x0 = sh.x0, x1 = sh.x1, z0 = b.z0, z1 = b.z1 + EDGE;
  const rooms = [{ space: 'shop', kind: sh.plan.kind, box: [x0, 0, z0, x1, b.FH, z1] }];
  const portals = [{ a: 'street', b: 'shop', at: [d.x, 1.2, d.z], w: d.w }];
  const occUses = [{ kind: 'buy', x: F.talk.x, y: 0, z: F.talk.z, face: Math.atan2(F.keeper.x - F.talk.x, F.keeper.z - F.talk.z) }];
  const bz = z0 + 0.3 + 1.0, n = Math.max(1, Math.floor((F.W - 1.6) / SHELF));            // the back wall's bays
  for (let i = 0; i < n; i++) occUses.push({ kind: 'browse', x: F.cx - (n - 1) * SHELF / 2 + i * SHELF, y: 0, z: bz, face: Math.PI });
  const wx = F.cx - P.side * (F.W / 2 - 1.0), m = Math.max(0, Math.floor((F.talk.z - bz - 0.6) / SHELF));   // the wall across from the counter
  for (let i = 1; i <= m; i++) occUses.push({ kind: 'browse', x: wx, y: 0, z: bz + i * SHELF, face: -P.side * Math.PI / 2 });
  return { rooms, portals, occUses };
}
// 35 Markets r3: the share of a grocer's stock still on its shelves now (main.js sets it from the keeper's morning
// stocking less what has sold); unknown: full
export const SHELF_FILL = { of: () => null };
export function* lotShopInsideSteps(b, sh, lot = null) {
  const fill = (sh.plan.kind === 'grocery' && lot ? SHELF_FILL.of(lot) : null) ?? 1;
  const F = lotShopFit(b, sh), g = new THREE.Group(), fg = buildFit({ ...sh.plan, fill }, F.W, F.D, b.FH, { cut: false });
  fg.position.set(F.cx, 0, F.cz); g.add(fg); yield 'shopfit';
  const ib = yield* bakeSteps(g); g.traverse(o => o.geometry?.dispose());
  Object.assign(ib.userData, { shop: sh.plan.kind, name: sh.plan.name, keeper: F.keeper, talk: F.talk });
  // step 15: at a grocer's counter he buys from the shelf the keeper stocked that morning (till.js FEES.grocer, together.js shelfOn)
  if (sh.plan.kind === 'grocery' && lot) { ib.userData.use = [{ kind: 'buy', x: F.talk.x, y: 0, z: F.talk.z, face: Math.atan2(F.keeper.x - F.talk.x, F.keeper.z - F.talk.z), till: 'grocer', lot, name: sh.plan.name, label: 'buy at the counter' }]; registerUse(ib); }
  // 35 Markets r1: the shop is a room the occupancy runtime opens (occupancy_mount.js scan: facility + rooms) and the room
  // sense hears (roomtone KINDS.grocery: its bed and murmur). The town's shoppers come in at the shopfront door, line up
  // at the counter (the one 'buy') and look along the shelves while they wait (lotShopFrame)
  if (sh.plan.kind === 'grocery' && lot) Object.assign(ib.userData, { facility: 'grocer', ...lotShopFrame(b, sh, F) });
  return ib;
}
const GROUP_PAD = { education: '#C6D0B0', health: '#E0D3CE', safety: '#CBD2D9', civic: '#D3D0C8', utility: '#C9BFB0', market: '#DCD1B2', play: '#98B078', culture: '#D8D0DC', transport: '#BDB8B0' };
const GROUP_WALL = { education: '#E8E0C8', health: '#F1ECE4', safety: '#D9DEE6', civic: '#E2DED4', utility: '#B9AE9C', market: '#E8D6B0', culture: '#E9DCC8', transport: '#C9C4BA' };
const ERA_WALL = ['#D6BCA6', '#DFCBB0', '#E8DCC4', '#D6D2C6', '#E4E1D8', '#EDEBE4'];

// standingNow() (step 14b): the town's own vehicles, [{ v: { mode, model }, w }] (social/travel.js fleetOf); a kerb or lot holds only those. Unset (tests of the bare plan): the old dice
// [S: a shape] the planting a ground keeps at no green at all: its edge trees and a few hardy bushes
const BARE = 0.2;
// greenNow(ward) (35 nature r1): how green the ward runs this year, 0..1 (agents/green.js greenOf: rain, the council's
// verges, the park keeper, pots, compost, children's feet, dogs). A ground grows that share of its planting. Unset: full
// cardsNow(lotId) (35 Markets r2): the price cards a founded grocer chalks in its produce heaps, its own prices (market.js
// grocerBase x localLevel x the town's price level). Unset: no cards (never dice prices)
export function makeTownWorld(world, { PX, PZ, beachZ0, farMat, lotState, standingNow = () => null, greenNow = () => null, cardsNow = () => null, tradeAt = () => null }) {
  const P = makeTownPlan(world, { founded: FOUNDED[world >>> 0] }); P.booths = BOOTHS[world >>> 0] || [];
  const dz = beachZ0 - LAND.beach, OUT = R_OUT + 360;
  const key = (i, j) => i + ',' + j, ci = x => Math.round(x / PX), cj = z => Math.round(z / PZ);
  const idx = new Map(), slot = (i, j) => { const k = key(i, j); let e = idx.get(k); if (!e) idx.set(k, e = { roads: new Set(), lots: [], fac: [], water: new Set() }); return e; };
  // everything in world coords
  const W = pts => pts.map(([x, z]) => [x, z + dz]);
  const roads = P.roads.map(R => ({ ...R, pts: W(R.pts) }));
  const water = [{ pts: W(LAND.river), w: LAND.riverW, kind: 'river' }, { pts: W(LAND.canal), w: 8, kind: 'canal' }, { pts: W(LAND.drain), w: 10, kind: 'drain' }];
  const rail = { pts: [[LAND.xspan[0], LAND.rail + dz], [LAND.xspan[1], LAND.rail + dz]], w: 6 };
  // a polyline goes into every chunk its pieces (padded by half its width) touch
  const index = (L, pad, set) => { for (let k = 1; k < L.length; k++) { const [ax, az] = L[k - 1], [bx, bz] = L[k], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 8);
    for (let s = 0; s <= n; s++) { const x = ax + (bx - ax) * s / n, z = az + (bz - az) * s / n;
      for (let i = ci(x - pad); i <= ci(x + pad); i++) for (let j = cj(z - pad); j <= cj(z + pad); j++) set(slot(i, j)); } } };
  roads.forEach((R, k) => index(R.pts, R.w / 2 + 3, e => e.roads.add(k)));
  water.forEach((Wt, k) => index(Wt.pts, Wt.w / 2 + 2, e => e.water.add(k)));
  for (const L of P.lots) { const o = { ...L, z: L.z + dz }; const r = Math.hypot(L.w, L.d) / 2;
    for (let i = ci(o.x - r); i <= ci(o.x + r); i++) for (let j = cj(o.z - r); j <= cj(o.z + r); j++) slot(i, j).lots.push(o); }
  const WHOLES = [], MAINS = new Map();                          // MAINS: each facility's biggest piece, the one with its gate (fronts)
  for (const f of P.facilities) { const whole = { ...f, z: f.z + dz }; delete whole.pieces; WHOLES.push(whole); for (const q of f.pieces || [f]) { const o = { ...q, z: q.z + dz, group: f.group, name: f.name, ward: f.ward, whole }; (whole.strips ||= []).push(o); const r = Math.hypot(q.w, q.d) / 2;
    if (!(MAINS.get(whole)?.w * MAINS.get(whole)?.d >= o.w * o.d)) MAINS.set(whole, o);
    for (let i = ci(o.x - r); i <= ci(o.x + r); i++) for (let j = cj(o.z - r); j <= cj(o.z + r); j++) slot(i, j).fac.push(o); } }
  // plan 21 C2: street-name posts at every junction, direction boards on the main roads, a post and shelter at every stop
  const SIGNS = new Map();
  for (const sg of planSigns(roads, P.facilities.map(f => ({ ...f, z: f.z + dz })), P.stops.map(q => ({ ...q, z: q.z + dz })), (x, z) => water.some(Wt => lineD(x, z, Wt.pts) < Wt.w / 2 + 1))) {
    const k = key(ci(sg.x), cj(sg.z)); (SIGNS.get(k) || SIGNS.set(k, []).get(k)).push(sg);
  }
  // plan 21 C6: the pay-and-park lots (parkinglot.js), in world coords. The plan lays a lot along the road's curve in
  // pieces: each piece is a strip of bays turned so its way in (+z) faces the nearest road; one booth a lot, on the middle
  // piece. total = the lot's bays, which mayPark counts
  const lots = [], LOTS = new Map(), lotKey = q => `${Math.round(q.x)},${Math.round(q.z)}`;
  for (const f of P.facilities) if (f.name === 'parking') {
    const ps = (f.pieces || [f]).map(q => ({ ...q, z: q.z + dz })), lot = lotKey({ x: f.x, z: f.z + dz }), mid = Math.floor(ps.length / 2), whole = { ...f, z: f.z + dz, type: 'parking' }; delete whole.pieces;
    const frames = ps.map((q, k) => {
      const near = d => { const x = q.x + Math.sin(-q.a + (d < 0 ? Math.PI : 0)) * q.d / 2, z = q.z + Math.cos(-q.a + (d < 0 ? Math.PI : 0)) * q.d / 2; return Math.min(...roads.map(R => lineD(x, z, R.pts) - R.w / 2)); };
      return { x: q.x, z: q.z, a: near(1) <= near(-1) ? q.a : q.a + Math.PI, w: q.w, d: q.d, id: lot + ':' + k, lot, booth: k === mid, whole };
    });
    const total = frames.reduce((n, L) => n + planLot(L).bays.length, 0);
    for (const L of frames) { L.total = total; lots.push(L); LOTS.set(lotKey(L), L); }
  }
  const lotOf = q => LOTS.get(lotKey(q)) || null;
  // a lot belongs to the chunk holding its centre (built once); the others only paint its plinth
  const own = (o, i, j) => ci(o.x) === i && cj(o.z) === j;
  const fromCentre = (x, z) => Math.hypot(x, z - dz);
  // plan 21 A5: a facility piece's pad (world/kits/pads.js), worked out once: its gate side (the nearer road, as kit A
  // faces it), the core (the building on it: kit A's, an office block at the front of a big plain pad, or the plain
  // block), and the sheds, yards, vehicles, walls and trees round it. Each part is built by the chunk it stands in
  const toWorld = (f, u, v) => [f.x + Math.cos(f.a) * u - Math.sin(f.a) * v, f.z + Math.sin(f.a) * u + Math.cos(f.a) * v];
  const toLocal = (f, x, z) => { const c = Math.cos(f.a), s = Math.sin(f.a), ex = x - f.x, ez = z - f.z; return [c * ex + s * ez, -s * ex + c * ez]; };
  function frontOf(f) {
    const e = idx.get(key(ci(f.x), cj(f.z))); let best = 1, bd = Infinity;
    for (const s of [1, -1]) { const [fx, fz] = toWorld(f, 0, s * f.d / 2); let d = Infinity; for (const k of e?.roads || []) d = Math.min(d, lineD(fx, fz, roads[k].pts) - roads[k].w / 2); if (d < bd) { bd = d; best = s; } }
    return best;
  }
  function mainOf(piece) {                                  // { f (the frame), u, v, w, d, s (gate side) }
    const W0 = piece.whole;
    if (KIT_A && PUBLIC[piece.name]) { const { W, D } = publicSize(piece.name, W0.w, W0.d), s = frontOf(W0); return { f: W0, u: 0, v: s * Math.max(0, W0.d / 2 - (D / 2 + 0.4) - 3), w: W, d: D, s }; }
    const s = frontOf(piece);
    if (piece.w * piece.d > 4000) { const W = Math.min(piece.w - 8, 36), D = Math.min(piece.d - 8, 14); return { f: piece, u: 0, v: s * (piece.d / 2 - D / 2 - 5), w: W, d: D, s }; }
    return { f: piece, u: 0, v: 0, w: Math.max(3, piece.w - 3), d: Math.max(3, Math.min(piece.d - 4, 18)), s };
  }
  // 35 physical debt: a kit A building's plan, once per facility. Its pad's gate stands in front of its street door (the
  // entry is at one end of the front, not the middle), and the build below uses the same plan
  const KITA_PLAN = new Map();
  const kitAId = f => `fac:${f.name}:${Math.round(f.x)},${Math.round(f.z)}`;
  // On the page a plan is made off the main thread (world/planworker.js) while the stepped build waits: it yields 'wait',
  // and the build loop then gives the rest of its slice back to the frame. Only when the caller can wait (BG.on, set
  // round the stepped loops in main.js); a build run whole (the first chunk, tests, node) plans here as before
  const BG = { on: false, off: false, w: null, ask: new Map(), n: 0 };
  function askPlan(f, seed, opts) {
    if (!BG.w) { BG.w = new Worker(new URL('../world/planworker.js', import.meta.url), { type: 'module' }); BG.w.onmessage = e => { const q = [...BG.ask.values()].find(q => q.id === e.data.id); if (q) { q.done = true; q.b = e.data.b || null; q.err = e.data.error; } }; BG.w.onerror = () => { BG.off = true; for (const q of BG.ask.values()) q.done = q.err = true; }; }
    const q = { id: ++BG.n, done: false }; BG.ask.set(f, q); BG.w.postMessage({ id: q.id, seed, opts }); return q;
  }
  const planArgs = f => { const { W, D } = publicSize(f.name, f.w, f.d); return [childSeed(world, kitAId(f)), { kind: 'public', program: f.name, unitW: W, D }]; };
  function askFor(f) {
    if (KITA_PLAN.has(f) || BG.ask.has(f) || !BG.on || BG.off || typeof Worker === 'undefined') return BG.ask.get(f);
    try { return askPlan(f, ...planArgs(f)); } catch { BG.off = true; return null; }
  }
  function* kitAPlanSteps(f) {
    if (KITA_PLAN.has(f)) return KITA_PLAN.get(f);
    const id = kitAId(f), [seed, opts] = planArgs(f); let b = null;
    const q = askFor(f);
    while (q && !q.done && BG.on) yield 'wait';
    if (q) BG.ask.delete(f);
    if (q?.done && q.err !== true) {                             // its plan (or its planner's own failure, as here: none)
      if (q.err) console.warn('kit A', id, q.err);
      if (!KITA_PLAN.has(f)) KITA_PLAN.set(f, q.b); return KITA_PLAN.get(f);
    }                                                             // else the worker broke, or no one can wait: plan it here
    try { b = yield* planBuildingSteps(seed, opts); } catch (err) { console.warn('kit A', id, err.message); }
    if (!KITA_PLAN.has(f)) KITA_PLAN.set(f, b);                    // someone may have needed it whole in between
    return KITA_PLAN.get(f);
  }
  function kitAPlan(f) { const it = kitAPlanSteps(f); let s; while (!(s = it.next()).done); return s.value; }
  // its street door in the world: the frame the build puts it in (ry to the nearer road, pushed to the front)
  function kitADoor(f) {
    const b = kitAPlan(f), d = b && streetDoors(b)[0]; if (!d) return null;
    const ry = frontOf(f) > 0 ? -f.a : Math.PI - f.a, push = Math.max(0, f.d / 2 - (b.z1 + 0.4) - 3), c = Math.cos(ry), s = Math.sin(ry);
    return [f.x + Math.sin(ry) * push + d[0] * c + d[2] * s, f.z + Math.cos(ry) * push - d[0] * s + d[2] * c];
  }
  // how much a place keeps its front shut: a yard of goods or machines (works) or a night watch on what it holds; a place
  // that wants the public in shows its front (hours.js: its kind and its watch)
  const guardOf = name => { const h = hoursFor(name); return !h ? 0.5 : (h.kind === 'works' ? 0.6 : 0) + (h.watch ? 0.3 : 0); };
  // how far it is from a plot's gate, straight out, to the walk of a road (0: it opens onto one, or none is near)
  function driveReach(g) {
    for (let k = 0; k <= 80; k += 2) { const [x, z] = toWorld(g.f, g.gate[0], g.gate[1] + g.s * k);
      for (const q of idx.get(key(ci(x), cj(z)))?.roads || []) if (lineD(x, z, roads[q].pts) < roads[q].w / 2 + WALK) return k; }
    return 0;
  }
  const PADS = new Map();
  function padOf(piece) {
    if (PADS.has(piece)) return PADS.get(piece);
    let P = null;
    if (piece.group !== 'play' && piece.name !== 'parking' && !(piece.name === 'town hall' && HALL_KIT)) {   // parking: the lot is its own kit (C6)
      const M = mainOf(piece), cs = [];
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const [x, z] = toWorld(M.f, M.u + a * M.w / 2, M.v + b * M.d / 2); cs.push(toLocal(piece, x, z)); }
      const core = [Math.min(...cs.map(c => c[0])), Math.min(...cs.map(c => c[1])), Math.max(...cs.map(c => c[0])), Math.max(...cs.map(c => c[1]))];
      const door = KIT_A && PUBLIC[piece.name] ? kitADoor(piece.whole) : null, gate = door && toLocal(piece, door[0], door[1]);
      const side = M.f === piece || door ? M.s : frontOf(piece), ps = childSeed(world, `pad:${piece.name}:${Math.round(piece.x)},${Math.round(piece.z)}`);
      // a big plot is planned as strips along its road: one compound, so no wall on an edge another strip carries on past
      const inStrip = (u, v) => { const [x, z] = toWorld(piece, u, v); return piece.whole.strips.some(q => { if (q === piece) return false; const [a, b] = toLocal(q, x, z); return Math.abs(a) < q.w / 2 && Math.abs(b) < q.d / 2; }); };
      const joined = { l: inStrip(-piece.w / 2 - 2, 0), r: inStrip(piece.w / 2 + 2, 0), f: inStrip(0, piece.d / 2 + 2), b: inStrip(0, -piece.d / 2 - 2) };
      P = { core, main: M, ...padKit(piece, { core, gate, joined, front: side, seed: ps, guard: guardOf(piece.name) }) };
      // the grounds (world/grounds.js): the walk runs from the gate the wall left open; the drive on from it to the road
      const mine = core[2] - core[0] > 0 && Math.abs((core[0] + core[2]) / 2) < piece.w / 2;
      const gu = gate ? gate[0] : mine ? (core[0] + core[2]) / 2 : 0;
      P.ground = { f: piece, core: mine ? core : null, gate: [Math.max(-piece.w / 2 + 4, Math.min(piece.w / 2 - 4, gu)), side * piece.d / 2], s: side, reach: 0, seed: ps };
      P.ground.reach = driveReach(P.ground);
      P.plants.push(...walkPlants(P.ground, ps));
    }
    PADS.set(piece, P); return P;
  }
  // plan 23 (the hospital corridor): kit A sizes and places its walk-in building on its own (publicSize, pushed to the road),
  // so the pad laid out round the plain block can run through it. The building's footprint from the same rule, cheaply
  // (no plan): centre, frame angle, half sizes with the stair core and skin allowed for. Kept per facility
  const FEET = new Map();
  function kitAFoot(f) {
    if (!KIT_A || !PUBLIC[f.name]) return null;
    if (FEET.has(f)) return FEET.get(f);
    const { W, D } = publicSize(f.name, f.w, f.d), hd = D / 2 + YARD_Z, hw = W / 2 + YARD_X, ry = frontOf(f) > 0 ? -f.a : Math.PI - f.a;
    const push = Math.max(0, f.d / 2 - (hd + 0.4) - 3), F = { x: f.x + Math.sin(ry) * push, z: f.z + Math.cos(ry) * push, ry, hw, hd };
    FEET.set(f, F); return F;
  }
  // is a house lot under a walk-in public building? (two rectangles overlap: no axis of either separates them) The
  // public building has the ground; the house is not built through it
  function underPublic(L) {
    const A = { x: L.x, z: L.z, a: L.a, hw: L.w / 2, hd: L.d / 2 };
    return WHOLES.some(f => { const F = kitAFoot(f); if (!F) return false;
      const B = { x: F.x, z: F.z, a: -F.ry, hw: F.hw - YARD_X, hd: F.hd - YARD_Z };
      const axes = [A, B].flatMap(R => [[Math.cos(R.a), Math.sin(R.a)], [-Math.sin(R.a), Math.cos(R.a)]]);
      const reach = (R, [x, z]) => R.hw * Math.abs(Math.cos(R.a) * x + Math.sin(R.a) * z) + R.hd * Math.abs(Math.cos(R.a) * z - Math.sin(R.a) * x);
      return axes.every(n => Math.abs((A.x - B.x) * n[0] + (A.z - B.z) * n[1]) < reach(A, n) + reach(B, n) - LOT_GRAZE); });
  }
  // does pad part q (world centre wx, wz; its piece's frame) cross the footprint? samples along its long side
  // 35: would a plant here (its crown reaches CROWN_ROOM) come through a walk-in public building's walls or rooms?
  const CROWN_ROOM = 2.2;
  const inBuilding = (x, z) => WHOLES.some(f => { const F = kitAFoot(f); if (!F) return false;
    const cr = Math.cos(F.ry), sr = Math.sin(F.ry), dx = x - F.x, dz2 = z - F.z;
    return Math.abs(dx * cr - dz2 * sr) < F.hw - YARD_X + CROWN_ROOM && Math.abs(dx * sr + dz2 * cr) < F.hd - YARD_Z + CROWN_ROOM; });
  // a tall tree between a walk-in public building and its street hides the name over its door: the ground out from its
  // front (FRONT_VIEW, past the walk to the kerb) and a crown's width past each end (FRONT_SIDE) is kept low
  const FRONT_VIEW = 18, FRONT_SIDE = 2, FRONT_LOW = 2;
  const hidesFront = (x, z) => WHOLES.some(f => { const F = kitAFoot(f); if (!F) return false;
    const cr = Math.cos(F.ry), sr = Math.sin(F.ry), dx = x - F.x, dz2 = z - F.z, out = dx * sr + dz2 * cr - (F.hd - YARD_Z);
    return out > 0 && out < FRONT_VIEW && Math.abs(dx * cr - dz2 * sr) < F.hw - YARD_X + FRONT_SIDE; });
  // the arch over a gate: a post on each pier and the name between them, read from the road (the board's two faces are the
// returned group; the posts and backing go in with the chunk's solids). ARCH: its foot on the pier tops, clear of a lorry
const ARCH = { foot: 3.04, w: 6.4, h: 0.8, post: 0.16, t: 0.12 };
function gateArch(name, solid, x, z, ry) {
  const A = ARCH, M = { mat: 'metal', ink: 0.008 }, c = Math.cos(ry), s = Math.sin(ry), y = A.foot + 0.3 + A.h / 2, g = new THREE.Group();
  for (const q of [-1, 1]) { const d = q * (PAD.gate / 2 + 0.3); solid.add(at(box(A.post, y + A.h / 2 - A.foot, A.post, '#3E4A52', M), x + c * d, (A.foot + y + A.h / 2) / 2, z - s * d, ry));
    solid.add(at(box((PAD.gate + 0.6 - A.w) / 2, 0.08, 0.08, '#3E4A52', M), x + c * q * (PAD.gate + 0.6 + A.w) / 4, y, z - s * q * (PAD.gate + 0.6 + A.w) / 4, ry)); }
  solid.add(at(box(A.w, A.h, A.t, '#24402F', { mat: 'paint', ink: 0.008 }), x, y, z, ry));
  for (const side of [1, -1]) { const b = board([['en', name.toUpperCase()]], { look: 'municipal', w: A.w - 0.2, h: A.h - 0.16, px: 128 });
    b.position.set(x + s * side * (A.t / 2 + 0.01), y, z + c * side * (A.t / 2 + 0.01)); b.rotation.y = ry + (side < 0 ? Math.PI : 0); g.add(b); }
  g.name = 'gate name'; return g;
}
const DOORWAY = { out: 9, half: 1.8 };                    // the way up to a public door kept clear of parked vehicles: how far out from it, and either side (m)
const TRUNK = { w: 0.8, d: 0.8 };                         // the ground a planted trunk takes, for the same test
  function pierces(F, piece, q, wx, wz) {
    const ca = Math.cos(piece.a), sa = Math.sin(piece.a), long = q.w >= q.d, L = long ? q.w : q.d, n = Math.max(1, Math.ceil(L / 0.5));
    const du = long ? [ca, sa] : [-sa, ca], cr = Math.cos(F.ry), sr = Math.sin(F.ry);
    for (let k = 0; k <= n; k++) { const t = (k / n - 0.5) * L, x = wx + du[0] * t - F.x, z = wz + du[1] * t - F.z;
      const lx = x * cr - z * sr, lz = x * sr + z * cr;                       // into the building's frame (rotation.y = ry)
      if (Math.abs(lx) < F.hw && Math.abs(lz) < F.hd) return true; }
    return false;
  }
  function padMesh(q, lod = 'full') {                      // one part, its base at y 0 in its own frame
    const g = new THREE.Group(), put = (o, y) => { o.position.y = y; g.add(o); return o; };
    const solidBox = () => { g.boxes = [0, q.y, 0, q.w / 2, 0, 0, 0, q.h / 2, 0, 0, 0, q.d / 2, 0]; };   // one collision box, not the ribs
    if (q.t === 'container') { const G = containerGeo(lod !== 'full'), ry = (q.along ? 0 : Math.PI / 2) + (q.flip ? Math.PI : 0);
      put(geoPart(G, q.col, { mat: q.mat, ink: 0.01 }, () => boxHull(ISO20.L + 0.03, ISO20.H, ISO20.W + 0.01)), q.y).rotation.y = ry;
      if (G.userData.slopes) put(geoPart(G.userData.slopes, ribCol(q.col), { mat: q.mat, ink: false }), q.y).rotation.y = ry;
      solidBox(); }
    else if (q.t === 'cwall') {
      const len = q.along ? q.w : q.d, G = compoundWallGeo(len, q.h), ry = q.along ? 0 : Math.PI / 2;
      put(geoPart(G.body, q.col, { mat: 'plaster', ink: 0.012 }, () => boxHull(len, q.h, 0.33)), q.y).rotation.y = ry;
      put(geoPart(G.plinth, plinthCol(q.col), { mat: 'plaster', ink: false }), q.y).rotation.y = ry;
      put(geoPart(G.coping, '#A9A497', { mat: 'concrete', ink: 0.01 }, () => boxHull(len + 0.02, 0.1, 0.34, 0, q.h / 2 - 0.05, 0)), q.y).rotation.y = ry;
      solidBox();
    }
    else if (q.t === 'rail') { const len = q.along ? q.w : q.d;   // its ink is the bars' own outline: a box hull drew a black slab behind them
      put(geoPart(railGeo(len, q.h, q.gate), q.col, { mat: 'metal', ink: 0.004 }), q.y).rotation.y = q.along ? 0 : Math.PI / 2;
      solidBox(); }
    else if (q.t === 'lamp') { put(box(1.2, 0.05, 0.06, '#F4F8FF', { ink: false, unlit: true }), q.y - 0.03); put(box(1.26, 0.04, 0.1, '#8A8F96', { mat: 'metal', ink: 0.004 }), q.y + 0.02); }   // a tube light (its pool: padLights)
    else if (q.t === 'box') put(box(q.w, q.h, q.d, q.col, { mat: q.mat, ink: q.small ? 0.006 : 0.012 }), q.y);
    else if (q.t === 'cyl') put(geoPart(new THREE.CylinderGeometry(q.r, q.r, q.h, q.r < 0.5 ? 8 : 18), q.col, { mat: q.mat, ink: 0.012 }), q.y);
    else if (q.t === 'ring') put(geoPart(new THREE.TorusGeometry(q.r, q.tube, 5, 24).rotateX(Math.PI / 2), q.col, { mat: q.mat, ink: false }), q.y);
    else if (q.t === 'strut') {                             // a bar between two points; its one collision box lies along it
      const d = new THREE.Vector3(q.du, q.dy, q.dv), L = d.length(), turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      put(geoPart(new THREE.CylinderGeometry(q.r, q.r, L, q.r < 0.1 ? 4 : 7), q.col, { mat: q.mat, ink: q.small || q.r < 0.06 ? false : 0.008 }), q.y).quaternion.copy(turn);
      const x = new THREE.Vector3(q.r, 0, 0).applyQuaternion(turn), y = new THREE.Vector3(0, L / 2, 0).applyQuaternion(turn), z = new THREE.Vector3(0, 0, q.r).applyQuaternion(turn);
      g.boxes = [0, q.y, 0, x.x, x.y, x.z, y.x, y.y, y.z, z.x, z.y, z.z];
    }
    else if (q.t === 'cone') put(geoPart(new THREE.ConeGeometry(q.r, q.h, 9), q.col, { mat: q.mat, ink: 0.01 }), q.y);
    else if (q.t === 'block') { const hgt = q.floors * FH + 0.6; put(tiledBox(q.w, hgt, q.d, farMat(q.col), 3, { mat: 'plaster', ink: 0.02 }), hgt / 2); put(box(q.w + 0.2, 0.35, q.d + 0.2, '#9E978A', { mat: 'concrete', ink: 0.01 }), hgt + 0.17); }
    else if (q.t === 'gable') {                             // a shed: walls, gable ends, two roof slabs, the ridge along its long side
      const span = q.along ? q.d : q.w, len = q.along ? q.w : q.d, rise = span * 0.2, th = Math.atan2(rise, span / 2);
      put(box(q.w, q.h, q.d, q.col, { mat: 'concrete', ink: 0.015 }), q.h / 2);
      const tri = new THREE.CylinderGeometry(1, 1, len, 3).rotateX(-Math.PI / 2).scale(span / 1.732, rise / 1.5, 1).translate(0, rise / 3, 0); if (q.along) tri.rotateY(Math.PI / 2);
      put(geoPart(tri, q.col, { mat: 'concrete', ink: 0.012 }), q.h);
      const sl = Math.hypot(span / 2, rise) + 0.35;
      for (const sd of [1, -1]) { const o = box(q.along ? len + 0.6 : sl, 0.18, q.along ? sl : len + 0.6, q.roof, { mat: 'tin', ink: 0.01 });
        if (q.along) { o.position.z = sd * span / 4; o.rotation.x = sd * th; } else { o.position.x = sd * span / 4; o.rotation.z = -sd * th; }
        put(o, q.h + rise / 2 + 0.1); }
    }
    return g;
  }

  function zone(i, j) {
    if (idx.has(key(i, j))) return 'town';
    const x = i * PX, z = j * PZ;
    if (fromCentre(x, z) < R_OUT) return 'town';                              // 2026-12-07: past the spiral, a chunk the plan puts nothing in is country, not bare ground
    const pz = z - dz; let inside = false; const J = LAND.jungle;            // the jungle hills (north-west)
    for (let a = 0, b = J.length - 1; a < J.length; b = a++) if ((J[a][1] > pz) !== (J[b][1] > pz) && x < (J[b][0] - J[a][0]) * (pz - J[a][1]) / (J[b][1] - J[a][1]) + J[a][0]) inside = !inside;
    return inside ? 'jungle' : 'country';
  }
  // stage 2: the river, canal and drain run in cut channels: the bank slopes from BANK metres outside the water's edge
  // down to the bed 2 m inside it. Roads cross on bridge decks at street level, so on a road the ground stays 0
  const DEPTH = { river: 2.4, canal: 1.8, drain: 1.5 }, BANK = 2.5, waterY = Wt => -0.55;                     // near the top: the low mist (uAir) greys anything deeper
  function channel(x, z) {
    const e = idx.get(key(ci(x), cj(z))); if (!e || !e.water.size) return 0;
    if (e.bank) for (const [ax, az, bx, bz, hw] of e.bank) if (segD2(x, z, ax, az, bx, bz) < hw) return 0;
    let y = 0;
    for (const k of e.water) { const Wt = water[k], d = lineD(x, z, Wt.pts) - Wt.w / 2; if (d < BANK) y = Math.min(y, -DEPTH[Wt.kind] * (1 - THREE.MathUtils.smoothstep(d, -2, BANK))); }
    return y;
  }
  // a road that runs along the water (not across it) is on an embankment: the channel stops at its walk's edge and a
  // parapet runs on the water side. Only a road that crosses it gets a bridge
  const segD2 = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz2 = bz - az, l = dx * dx + dz2 * dz2, t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz2) / l)) : 0; return Math.hypot(x - ax - dx * t, z - az - dz2 * t); };
  const embanked = new Set();
  roads.forEach((R, k) => { for (let m = 1; m < R.pts.length; m++) {
    const [ax, az] = R.pts[m - 1], [bx, bz] = R.pts[m], mx = (ax + bx) / 2, mz = (az + bz) / 2, len = Math.hypot(bx - ax, bz - az);
    for (const Wt of water) {
      if (lineD(mx, mz, Wt.pts) > Wt.w / 2 + R.w / 2 + WALK + BANK + len / 2) continue;
      let best = Infinity, wt = null; for (let q = 1; q < Wt.pts.length; q++) { const d = segD2(mx, mz, ...Wt.pts[q - 1], ...Wt.pts[q]); if (d < best) { best = d; wt = [Wt.pts[q][0] - Wt.pts[q - 1][0], Wt.pts[q][1] - Wt.pts[q - 1][1]]; } }
      const wl = Math.hypot(...wt), sin = Math.abs(((bx - ax) * wt[1] - (bz - az) * wt[0]) / (len * wl));
      if (sin < 0.5 && !embanked.has(k + ',' + m)) { embanked.add(k + ',' + m); const bk = [ax, az, bx, bz, R.w / 2 + WALK];
        index([[ax, az], [bx, bz]], bk[4] + 1, e2 => (e2.bank ||= []).push(bk)); }
    } } });
  const onDeck = (x, z) => { const e = idx.get(key(ci(x), cj(z))); for (const k of e.roads) { const R = roads[k]; if (lineD(x, z, R.pts) < R.w / 2 + (R.kind === 'alley' ? 0.3 : WALK + 0.3)) return true; } return false; };
  const ground = (x, z) => { const y = channel(x, z); return y < 0 && onDeck(x, z) ? 0 : y; };
  // country and jungle swell only away from the town's villages
  const fade = (x, z) => THREE.MathUtils.smoothstep(fromCentre(x, z) - OUT, 0, 50);
  // plan 21 A3: the hills. Away from the town (any chunk the plan puts a road, lot, facility or water in, or inside the
  // spiral) the country and the jungle rise into long ridges, up to ~95 m, flat for 80 m round the town and along the
  // river and the coast. The distance to the town is a field over the chunk grid (two-pass chamfer, once, on first use)
  const HI = [-40, 40], HJ = [-60, 3], hw = HI[1] - HI[0] + 1, hh = HJ[1] - HJ[0] + 1; let HD = null;
  function hillField() {
    HD = new Float32Array(hw * hh).fill(1e9); const dg = Math.hypot(PX, PZ), at2 = (a, b) => (b - HJ[0]) * hw + (a - HI[0]);
    for (let j = HJ[0]; j <= HJ[1]; j++) for (let i = HI[0]; i <= HI[1]; i++) if (zone(i, j) === 'town') HD[at2(i, j)] = 0;
    const relax = (i, j, a, b, c) => { if (a < HI[0] || a > HI[1] || b < HJ[0] || b > HJ[1]) return; const k = at2(i, j), v = HD[at2(a, b)] + c; if (v < HD[k]) HD[k] = v; };
    for (let j = HJ[0]; j <= HJ[1]; j++) for (let i = HI[0]; i <= HI[1]; i++) { relax(i, j, i - 1, j, PX); relax(i, j, i, j - 1, PZ); relax(i, j, i - 1, j - 1, dg); relax(i, j, i + 1, j - 1, dg); }
    for (let j = HJ[1]; j >= HJ[0]; j--) for (let i = HI[1]; i >= HI[0]; i--) { relax(i, j, i + 1, j, PX); relax(i, j, i, j + 1, PZ); relax(i, j, i + 1, j + 1, dg); relax(i, j, i - 1, j + 1, dg); }
  }
  const townD = (x, z) => {
    if (!HD) hillField();
    const u = Math.max(HI[0], Math.min(HI[1] - 1e-6, x / PX)), v = Math.max(HJ[0], Math.min(HJ[1] - 1e-6, z / PZ)), i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
    const D = (a, b) => HD[(Math.min(b, HJ[1]) - HJ[0]) * hw + (Math.min(a, HI[1]) - HI[0])];
    return (D(i, j) * (1 - fu) + D(i + 1, j) * fu) * (1 - fv) + (D(i, j + 1) * (1 - fu) + D(i + 1, j + 1) * fu) * fv;
  };
  const ss = (x, a, b) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  function hill(x, z) {
    const inland = ss(beachZ0 - 60 - z, 0, 390); if (!inland) return 0;
    const e = ss(townD(x, z), 80, 700); if (!e) return 0;
    const n = 0.5 + 0.3 * Math.sin(x * 0.0041 + 1) + 0.12 * Math.cos(z * 0.0053 - x * 0.0017) + 0.08 * Math.sin((x - z) * 0.009);
    return 95 * (0.45 + 0.55 * Math.max(0, Math.min(1, n))) * e * inland;
  }

  // the chunk's ground, painted from the plan: yards, plinths, facility pads, water, walks and roads
  const openLand = e => !e || (!e.lots.length && !e.fac.length);
  const PLAY_CLEAR = 7;   // m: the play set and its benches (landmarks.js playSet) reach this far from the middle
  const GREEN = { 'ward park': 1, 'botanical garden': 1, common: 0.25, 'playing field': 0.25, 'tot lot': 0.6 };   // play pads painted grass, with trees (share inside)
  // 35 nature r2: the ward's green read off the grass itself: straw where its trees and verges have gone, deep where kept
  const GRASS = { dry: new THREE.Color('#B3A46B'), lush: new THREE.Color('#7F9E62') };   // [S]
  // wards sit in a narrow middle band of green, so the colour runs over that band or two parks look alike
  const SPAN = [0.2, 0.65];   // [S] green at which the grass is full straw, full lush
  const lushOf = ward => { const g = greenNow(ward); return g == null ? null : Math.min(1, Math.max(0, (g - SPAN[0]) / (SPAN[1] - SPAN[0]))); };
  const grassOf = ward => { const t = lushOf(ward); return t == null ? '#98B078' : '#' + GRASS.dry.clone().lerp(GRASS.lush, t).getHexString(); };
  // trodden earth showing through: the barer the ward, the more of the ground is worn. Its own seed, so nothing else moves
  const WORN = 9;   // [S] m2 of ground per patch at no green at all
  function wear(c, L, X, Z, ppm) {
    const g = greenNow(L.ward); if (g == null) return;
    const R = rng(childSeed(world, 'worn' + lotKey(L))), cs = Math.cos(L.a), sn = Math.sin(L.a);
    c.fillStyle = 'rgba(181,152,110,0.85)';
    for (let k = Math.round(L.w * L.d * (1 - g) * (1 - g) / WORN); k > 0; k--) {
      const r = R.range(0.6, 2), u = R.range(-1, 1) * Math.max(0, L.w / 2 - r), v = R.range(-1, 1) * Math.max(0, L.d / 2 - r);
      c.beginPath(); c.ellipse(X(L.x + cs * u - sn * v), Z(L.z + sn * u + cs * v), r * ppm, r * 0.65 * ppm, R.f() * Math.PI, 0, Math.PI * 2); c.fill();
    }
  }
  // the open grassed grounds near a place (open plots and the parks), for the birds (skylife.js)
  function openGrounds(x, z, r) {
    const out = [];
    for (let i = ci(x - r); i <= ci(x + r); i++) for (let j = cj(z - r); j <= cj(z + r); j++) {
      const e = idx.get(key(i, j)); if (!e) continue;
      for (const L of [...e.lots.filter(l => l.open), ...e.fac.filter(f => GREEN[f.name] != null)]) if (Math.hypot(L.x - x, L.z - z) < r) out.push({ id: lotKey(L), x: L.x, z: L.z, a: L.a, w: L.w, d: L.d, ward: L.ward, play: L.name === 'tot lot' });
    }
    return out;
  }
  // painted over a few build steps (the whole ground in one ran up to 39 ms): the canvas is drawn after it is made, before
  // the chunk is ever drawn
  function* groundTexSteps(i, j, ppm) {
    const e = idx.get(key(i, j)), x0 = i * PX - PX / 2, z0 = j * PZ - PZ / 2, w = Math.round(PX * ppm), h = Math.round(PZ * ppm);
    let c = null; const t = canvasTex(w, h, cx => { c = cx; }, false);
    {
      const X = x => (x - x0) * ppm, Z = z => (z - z0) * ppm, R = rng(childSeed(world, 'tg' + key(i, j)));
      c.fillStyle = openLand(e) ? '#8E9F68' : '#C8BFA4'; c.fillRect(0, 0, w, h);
      for (let k = 0; k < 140; k++) { c.fillStyle = R.pick(['rgba(120,104,80,0.10)', 'rgba(90,120,70,0.12)', 'rgba(255,250,235,0.10)']); c.fillRect(R.f() * w, R.f() * h, 2 + R.f() * 6 * ppm, 2 + R.f() * 4 * ppm); }
      const poly = (o, col, grow = 0) => { const cs = Math.cos(o.a), sn = Math.sin(o.a), a = o.w / 2 + grow, b = o.d / 2 + grow; c.fillStyle = col; c.beginPath();
        for (const [u, v] of [[-a, -b], [a, -b], [a, b], [-a, b]]) c.lineTo(X(o.x + cs * u - sn * v), Z(o.z + sn * u + cs * v)); c.closePath(); c.fill(); };
      const line = (pts, lw, col, dash) => { c.strokeStyle = col; c.lineWidth = lw * ppm; c.lineCap = 'round'; c.lineJoin = 'round'; c.setLineDash(dash ? dash.map(d => d * ppm) : []); c.beginPath(); for (const [x, z] of pts) c.lineTo(X(x), Z(z)); c.stroke(); c.setLineDash([]); };
      if (e) {
      for (const f of e.fac) poly(f, GREEN[f.name] != null ? grassOf(f.ward) : GROUP_PAD[f.group] || '#D0C8B4', 0.5);
      for (const f of e.fac) if (GREEN[f.name] != null) wear(c, f, X, Z, ppm);   // the parks show their ward's green as the open plots do
      // each plot's own ground; a neighbour chunk's too, whose drive may reach into this one
      const near = new Set(); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const f of idx.get(key(i + a, j + b))?.fac || []) near.add(f);
      if (ppm >= 3) for (const f of near) { const G = GREEN[f.name] == null && padOf(f)?.ground; if (G) { if (due()) yield 'townground:paint'; paintGrounds(c, (u, v) => { const [x, z] = toWorld(f, u, v); return [X(x), Z(z)]; }, ppm, G, G.seed); } }
      if (due()) yield 'townground:paint';
      for (const L of e.lots) poly(L, L.open ? grassOf(L.ward) : L.use === 'site' ? '#B8A483' : L.use === 'village' ? '#B9B08E' : '#A9A294', 0.4);
      for (const L of e.lots) if (L.open) wear(c, L, X, Z, ppm);
      for (const k of e.water) { const Wt = water[k]; line(Wt.pts, Wt.w + 3, '#8F8A6E'); line(Wt.pts, Wt.w, '#3F6F86'); }
      if (cj(rail.pts[0][1]) === j || Math.abs(rail.pts[0][1] - (j * PZ)) < PZ) { line(rail.pts, rail.w, '#7A7064'); line(rail.pts, 1.8, '#3A3530', [0.3, 0.6]); }
      const rs = [...e.roads].map(k => roads[k]);
      for (const R of rs) if (R.kind !== 'alley') line(R.pts, R.w + 2 * WALK + 0.6, '#B4AC9A');        // walks (the slabs sit on this)
      for (const R of rs) line(R.pts, R.w, R.kind === 'alley' ? '#9C9282' : R.kind === 'lane' ? '#6E6A70' : '#4A4652');
      if (ppm < 3) for (const R of rs) if (['spiral', 'radial', 'highway'].includes(R.kind)) line(R.pts, 0.3, '#F1EEE2', [3, 4]);   // far: painted; near: the road builder's paint
      }
    }
    t.needsUpdate = true;
    return t;
  }

  // plan 21 A1: how far the middle of piece n of road k is from any other road's carriageway (cached on the road)
  const arcOf = R => { if (!R.cum) { const c = [0]; for (let m = 1; m < R.pts.length; m++) c.push(c[m - 1] + Math.hypot(R.pts[m][0] - R.pts[m - 1][0], R.pts[m][1] - R.pts[m - 1][1])); R.cum = c; R.total = c[c.length - 1]; } return R.cum; };
  // step 16: the street phones the wards kept (founded.js BOOTHS) stand on the walk nearest their lot: road, piece, side
  const boothAt = new Map();
  const placeBooths = () => { if (boothAt.size || !P.booths.length) return;
    for (const q of P.booths) { const bx = q.x, bz = q.z + dz; let best = Infinity, kk = null;
      roads.forEach((R, k) => { if (R.kind === 'alley') return; const cum = arcOf(R), total = cum[cum.length - 1];
        for (let n = 0; n * PIECE < total; n++) { const [ax, az] = along(R, n * PIECE), [cx, cz] = along(R, Math.min(total, (n + 1) * PIECE)), len = Math.hypot(cx - ax, cz - az); if (len < 0.2) continue;
          const tx = (cx - ax) / len, tz = (cz - az) / len, mx = (ax + cx) / 2, mz = (az + cz) / 2, side = Math.sign(-tz * (bx - mx) + tx * (bz - mz)) || 1, o = R.w / 2 + WALK / 2;
          const d = Math.hypot(bx - (mx - tz * side * o), bz - (mz + tx * side * o)); if (d < best) { best = d; kk = `${k},${n},${side}`; } } });
      if (kk) boothAt.set(kk, q); } };
  const along = (R, sv) => { const cum = arcOf(R); let lo = 1, hi = cum.length - 1; while (lo < hi) { const md = (lo + hi) >> 1; if (cum[md] < sv) lo = md + 1; else hi = md; } const t = (sv - cum[lo - 1]) / ((cum[lo] - cum[lo - 1]) || 1); return [R.pts[lo - 1][0] + (R.pts[lo][0] - R.pts[lo - 1][0]) * t, R.pts[lo - 1][1] + (R.pts[lo][1] - R.pts[lo - 1][1]) * t, lo]; };
  function jdist(k, n, major) {                                          // A1: from any other road / a major one
    const R = roads[k], jd = major ? (R.jdM ||= []) : (R.jd ||= []); if (jd[n] !== undefined) return jd[n];
    arcOf(R); if (n < 0 || n * PIECE >= R.total) return (jd[n] = Infinity);
    const [x, z] = n === -1 ? R.pts[0] : along(R, Math.min(R.total, (n + 0.5) * PIECE));
    return (jd[n] = nearestRoad(k, x, z, major));
  }
  // A1: road segments bucketed by chunk (padded by the road's half width + 7 m), so "how far is the nearest other road"
  // reads a few segments, not whole 2000-point spirals (lineD over every road near was most of a chunk's road time)
  let SEG = null;
  function segsAt(x, z) {
    if (!SEG) { SEG = new Map(); roads.forEach((R, q) => { const pad = R.w / 2 + 7; for (let m = 1; m < R.pts.length; m++) { const [ax, az] = R.pts[m - 1], [bx, bz] = R.pts[m];
      for (let i = ci(Math.min(ax, bx) - pad); i <= ci(Math.max(ax, bx) + pad); i++) for (let j = cj(Math.min(az, bz) - pad); j <= cj(Math.max(az, bz) + pad); j++) { const kk = key(i, j); (SEG.get(kk) || SEG.set(kk, []).get(kk)).push(q, ax, az, bx, bz); } } }); }
    return SEG.get(key(ci(x), cj(z))) || [];
  }
  // distance from (x, z) to the nearest carriageway edge of a road other than k (major: not a lane or a alley); only
  // roads within 7 m of their edge are seen, which is all the junction rules ask
  let nearestQ = -1;                                                        // the road nearestRoad found
  function nearestRoad(k, x, z, major) {
    const S = segsAt(x, z); let best = Infinity; nearestQ = -1;
    for (let i = 0; i < S.length; i += 5) { const q = S[i]; if (q === k || (major && !MAJOR(roads[q]))) continue;
      const d = segD2(x, z, S[i + 1], S[i + 2], S[i + 3], S[i + 4]) - roads[q].w / 2; if (d < best) { best = d; nearestQ = q; } }
    return best;
  }
  // A2: where traffic driving into a major junction stops: [{ s (arc length), dir (+1: increasing s), other (road) }],
  // one per junction approach, at the stop line the road builder paints (3.65 m back from the piece's junction end)
  function stopLines(k) {
    const R = roads[k]; if (R.stops) return R.stops; arcOf(R); R.stops = [];
    for (let n = 0, N = Math.ceil(R.total / PIECE); n < N; n++) { const F = jflags(k, n); if (!F.approach) continue;
      const [x, z] = along(R, Math.min(R.total, Math.max(0, (n + 0.5 + F.approach) * PIECE))); nearestRoad(k, x, z, true);
      R.stops.push({ s: F.approach > 0 ? Math.min(R.total, (n + 1) * PIECE) - 3.65 : n * PIECE + 3.65, dir: F.approach, other: nearestQ }); }
    return R.stops;
  }
  // plan 22 R3: the road network. Every place another road meets road k: [{ s (arc length on k, the middle of the
  // overlap), other, s2 (arc length on the other road there), end (-1 / 1: at k's start / end, else 0) }], sorted by s.
  // A 2 m walk along k's centre line; a run of samples inside another road's carriageway is one junction
  function junctions(k) {
    const R = roads[k]; if (R.junc) return R.junc; arcOf(R); const out = [], STEPJ = 2;
    let run = null;
    const close = () => { if (!run) return; const q = run.q, Q = roads[q], sm = (run.a + run.b) / 2, [x, z] = along(R, sm), cum = arcOf(Q);
      let best = Infinity, s2 = 0;                                          // project onto the other road
      for (let m = 1; m < Q.pts.length; m++) { const [ax, az] = Q.pts[m - 1], [bx, bz] = Q.pts[m], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)), d = (x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2; if (d < best) { best = d; s2 = cum[m - 1] + t * Math.sqrt(L2); } }
      out.push({ s: sm, other: q, s2, end: run.a <= 0.5 ? -1 : run.b >= R.total - 0.5 ? 1 : 0 }); run = null; };
    for (let sv = 0; sv <= R.total + 1e-6; sv += STEPJ) {
      const s1 = Math.min(sv, R.total), [x, z] = along(R, s1), d = nearestRoad(k, x, z, false), q = nearestQ;
      if (d < 0.5 && q >= 0 && roads[q].kind !== 'alley') { if (run && run.q !== q) close(); if (!run) run = { q, a: s1, b: s1 }; run.b = s1; } else close();
      if (sv < R.total && sv + STEPJ > R.total) sv = R.total - STEPJ;       // the last sample is the end itself
    }
    close();
    return (R.junc = out);
  }
  const jflags = (k, n) => { const R = roads[k]; arcOf(R); const N = Math.ceil(R.total / PIECE);
    R.ends ||= [R.pts[0], R.pts[R.pts.length - 1]].map(([x, z]) => nearestRoad(k, x, z, true) < 3);
    return flagsAt(n, N, q => jdist(k, q, false), q => jdist(k, q, true), R.ends); };

  // one chunk, in its own frame (the caller puts the group at the chunk centre)
  function* build(p, lod) {
    const e = idx.get(key(p.i, p.j)), g = new THREE.Group(), solid = new THREE.Group(), ox = p.x, oz = p.z;
    // the ground paints each nearby plot's drive from its door, so those buildings are planned first, a room at a time,
    // not all inside one frame
    const need = []; for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) for (const f of idx.get(key(p.i + a, p.j + c))?.fac || [])
      if (KIT_A && PUBLIC[f.name] && !PADS.has(f) && !KITA_PLAN.has(f.whole) && !need.includes(f.whole)) need.push(f.whole);
    for (const f of need) askFor(f);                              // all asked at once (the worker takes them in turn)
    for (const f of need) yield* kitAPlanSteps(f);
    // the top face's uv runs 0..PX along x and PZ..0 along z (tiledBox, in metres). The toon shader reads raw uv (no
    // texture repeat), so the uvs are scaled to 0..1: one copy of the picture over the chunk
    const tex = yield* groundTexSteps(p.i, p.j, lod === 'full' ? 4 : 1.5);
    const gm = tiledBox(PX, 0.1, PZ, tex, 1, { own: true, mat: 'concrete', ink: false }); at(gm, 0, -0.05, 0);
    { const uv = gm.geometry.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) / PX, uv.getY(k) / PZ); uv.needsUpdate = true; } gm.userData.ownTex = true; gm.userData.phys = 'none'; g.add(gm);   // the floor is groundAt, not a box
    if (e && e.water.size) {                                  // a chunk with water: the ground is a grid cut down into the channel
      const step = lod === 'full' ? 1 : 4, pg = new THREE.PlaneGeometry(PX, PZ, Math.round(PX / step), Math.round(PZ / step)); pg.rotateX(-Math.PI / 2);
      const pos = pg.attributes.position; for (let k = 0; k < pos.count; k++) pos.setY(k, channel(pos.getX(k) + ox, pos.getZ(k) + oz));
      pg.computeVertexNormals(); gm.geometry.dispose(); gm.geometry = pg; gm.position.y = 0;
    }
    yield 'townground';
    if (!e) return g;
    for (const L of e.lots) {
      if (!own(L, p.i, p.j)) continue;
      if (!('under' in L)) L.under = underPublic(L);
      if (L.under) continue;
      const lx = L.x - ox, lz = L.z - oz, ry = -L.a;
      if (L.open) continue;                                                             // a ground the agents keep: grass and trees (below)
      if (L.use === 'site' || !L.floors) {                                              // an open plot: a low wall round it
        for (const [u, v, ww, dd] of [[0, -L.d / 2, L.w, 0.2], [0, L.d / 2, L.w, 0.2], [-L.w / 2, 0, 0.2, L.d], [L.w / 2, 0, 0.2, L.d]]) {
          const cs = Math.cos(L.a), sn = Math.sin(L.a); solid.add(at(box(ww, 0.9, dd, '#B8AE98', { mat: 'concrete', ink: 0.006 }), lx + cs * u - sn * v, 0.45, lz + sn * u + cs * v, ry)); }
        continue;
      }
      if (lod === 'full') {                                                             // stage 2: the kit building, its front on the lot's road edge
        if (!('b' in L)) L.b = yield* lotBuildingSteps(L, childSeed(world, `lot${Math.round(L.x)},${Math.round(L.z)}`));
        if (L.b) {
          const b = L.b, kry = L.side === 1 ? Math.PI - L.a : -L.a, fx = Math.sin(kry), fz = Math.cos(kry), push = L.d / 2 - b.z1 - EDGE - inset(L);
          if (!('shop' in L)) L.shop = lotShop(L, b, childSeed(world, `lot${Math.round(L.x)},${Math.round(L.z)}`));
          if (L.shop?.plan.kind === 'grocery') L.shop.plan.cards = cardsNow(`lot:${Math.round(L.x)},${Math.round(L.z + dz)}`);   // 35 Markets r2
          if (due()) yield 'townplan';                                                   // the lot's plan and its shell apart (a whole lot ran 132 ms in one step)
          const home = !L.shop && !L.group && !L.founded && streetDoors(b).length > 0;   // step 15: a home's rooms stream in behind its door
          const raw = yield* buildBuildingSteps(b, { interiors: 'none', bake: false, glow: true, hollow: home, shopCols: L.shop ? [L.shop.ci] : [], hollowCols: L.shop ? [L.shop.ci] : [] }), gl = raw.userData.glow;
          const made = [], dr = home && b.floors && streetDoors(b)[0], ds = dr && streetDoorSpans(b).find(q => Math.abs(q[0] - dr[0]) < 0.01);
          const near = ds ? { [-1]: ds[0] - ds[2] / 2 - CANOPY, [1]: ds[0] + ds[2] / 2 + CANOPY } : null;   // the trades stand clear of the door and its canopy
          for (const t of (ds && tradeAt(Math.round(L.x), Math.round(L.z - dz))) || []) {   // a trade run from home shows at its front (hometrade.js)
            const w = HT_WIDTH[t.kind] || 0, first = ds[0] > (b.x0 + b.x1) / 2 ? -1 : 1;   // the wider side of the door first
            const side = [first, -first].find(sd => sd > 0 ? near[1] + w <= b.x1 : near[-1] - w >= b.x0); if (!side) continue;
            const x = near[side] + side * w / 2; near[side] += side * (w + 0.3);
            const tf = tradeFront(t.kind, childSeed(world, `trade${Math.round(L.x)},${Math.round(L.z)}${t.kind}`), { x, z0: b.z1 + EDGE, away: side });
            if (!tf) continue; raw.add(tf.g);
            const k = tf.keeper, cs = Math.cos(kry), sn = Math.sin(kry), ax = L.x + fx * push, az = L.z + fz * push;   // the keeper's spot in the world (the building frame turned by kry)
            const fz0 = b.z1 + EDGE + (HT_DEPTH[t.kind] || 0) + 0.55;                           // where a customer stands: before the counter, on the street side
            const e = { ...t, x: L.x, z: L.z, bg: null, keeper: k && { x: ax + cs * k.x + sn * k.z, y: 0.15, z: az - sn * k.x + cs * k.z, ry: kry + k.ry },
              front: { x: ax + cs * x + sn * fz0, z: az - sn * x + cs * fz0 } }; TRADES.set(`${lotSiteId(L)}:${t.kind}`, e); made.push(e);
          }
          if (L.shop) { const sg = yield* buildShopSteps(L.shop.plan, L.shop.x1 - L.shop.x0 + 0.1); sg.position.set((L.shop.x0 + L.shop.x1) / 2, 0, b.z1 + EDGE + 0.02); raw.add(sg); }
          const art = b.floors && makePainting(childSeed(world, `art${Math.round(L.x)},${Math.round(L.z)}`), b.x1 - b.x0 - 0.4);
          if (art) { art.position.set((b.x0 + b.x1) / 2, b.floors * b.FH + 0.4, b.z1 - 0.4); raw.add(art);
            const out = push + art.position.z; PAINTINGS.set(`${Math.round(L.x)},${Math.round(L.z)}`, [L.x + fx * out, art.position.y + 0.15, L.z + fz * out, fx, fz]); }
          yield 'townkit';
          const bg = yield* bakeSteps(raw); raw.traverse(o => { if (o.isMesh) o.geometry.dispose(); });
          bg.position.set(lx + fx * push, 0.15, lz + fz * push); bg.rotation.y = kry; bg.userData.lot = L; g.add(bg);
          for (const e of made) e.bg = new WeakRef(bg);                                   // the keeper shows while this building is in the scene (weak: TRADES outlives the street)
          if (L.shop) {                                                                 // plan 33 step 3: the founded shop's inside streams in
            const id = lotSiteId(L), sh = L.shop, dr = lotShopDoor(b, sh), anchor = new THREE.Object3D(); anchor.name = id + ':site'; anchor.position.copy(bg.position); anchor.rotation.y = kry; g.add(anchor);
            addSite({ id, anchor, doors: [[dr.x, 0, dr.z]], box: [sh.x0, -1, b.z0, sh.x1, b.FH, b.z1 + EDGE], floors: [{ y0: -1, y1: b.FH, steps: () => lotShopInsideSteps(b, sh, id) }] });
            LOT_SITES.set(id, { id, L, b, sh, door: dr, fit: lotShopFit(b, sh), at: [L.x + fx * push, L.z + fz * push], ry: kry });
            const shut = lotShutter(b, sh); anchor.add(shut); SHUTTERS.add({ g: shut, lot: L, x: L.x, z: L.z });   // step 17: down while no keeper is in
          }
          if (home) {
            const id = lotSiteId(L), anchor = new THREE.Object3D(); anchor.name = id + ':home'; anchor.position.copy(bg.position); anchor.rotation.y = kry; g.add(anchor);
            addSite({ id, anchor, doors: streetDoors(b), box: [b.x0 - 0.3, -1, b.z0 - 0.3, b.x1 + 0.3, b.floors * b.FH + 1, b.z1 + 0.3],
              floors: Array.from({ length: b.floors }, (_, k) => ({ y0: k ? k * b.FH : -1, y1: (k + 1) * b.FH, steps: () => homeInsideSteps(b, k, id) })) });
            HOME_SITES.set(id, { id, L, b, at: [L.x + fx * push, L.z + fz * push], ry: kry });
          }
          if (gl) { const gb = yield* bakeSteps(gl); gl.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); gb.position.copy(bg.position); gb.rotation.y = kry; gb.visible = false; if (home) gb.userData.home = L; NIGHT_GLOWS.add(gb); g.add(gb); bg.userData.glow = null; }   // step 17: a home's windows light while someone is in and up   // plan 23 A2: lit windows after dark
          continue;
        }
      }
      // the plain block (far away, or a lot no kit building fits): its front set back off the walk like a kit building's
      // (inset, EDGE), its back 0.6 m in from the lot's back, so the walk and what stands on it are never inside it
      const fr = L.side === 1 ? Math.PI - L.a : -L.a, sb = inset(L) + EDGE, mid = (0.6 - sb) / 2, bx = lx + Math.sin(fr) * mid, bz = lz + Math.cos(fr) * mid;
      const hgt = L.floors * FH, bw = Math.max(2, L.w - 0.4), bd = Math.max(2, L.d - 0.6 - sb), col = L.group ? '#E9D9B4' : ERA_WALL[L.band] || '#E4E1D8';
      solid.add(at(tiledBox(bw, hgt, bd, farMat(col), 3, { mat: 'plaster', ink: 0.02 }), bx, hgt / 2, bz, ry));
      solid.add(at(box(bw + 0.2, 0.35, bd + 0.2, '#9E978A', { mat: 'concrete', ink: 0.01 }), bx, hgt + 0.17, bz, ry));   // the parapet
      // 35 buildings r4: its roof is finished like a near one's (buildings.js roofCover): tar felt, now and then white tiles
      const tiled = (Math.round(L.x * 7 + L.z * 13) & 3) === 0;
      solid.add(at(box(bw - 2 * COVER.edge, COVER.h, bd - 2 * COVER.edge, tiled ? COVER.tile : COVER.tar, { mat: tiled ? 'glaze' : 'asphalt', ink: 0.004 }), bx, hgt + 0.35 + COVER.h / 2, bz, ry));
    }
    const kitA = new Set();                                                              // kit A facilities built in this chunk (one per facility)
    for (const piece of e.fac) {
      const kit = KIT_A && PUBLIC[piece.name];
      if (kit) {                                                                       // a kit A facility: one building at its centre, not one per piece
        const W0 = piece.whole; if (kitA.has(W0) || !own(kitAFoot(W0) || W0, p.i, p.j)) continue; kitA.add(W0);   // 35 buildings r2: owned by the chunk it stands in (a campus pushes it to the road, 75 m from its centre: the centre's chunk went far while he stood at the door, and took the inside with it). Near or far, the same chunk: else a far neighbour stands its plain block through the walk-in building
      }
      const f = kit ? piece.whole : piece;
      if (!(f === piece.whole) && !own(f, p.i, p.j) || (f.group === 'play' && !(KIT_A && PUBLIC[f.name]))) {    // parks and fields stay open ground (a pavilion, a hall or a glasshouse on them is built)
        if (f.name === 'tot lot' && lod === 'full' && own(f, p.i, p.j)) solid.add(at(playSet(childSeed(world, `play:${Math.round(f.x)},${Math.round(f.z)}`)), f.x - ox, 0, f.z - oz, -f.a));
        continue;
      }
      if (f.name === 'town hall' && HALL_KIT) {                       // its own kit (objects/town-hall.md): front to the square
        const hs = childSeed(world, 'townhall'), T = yield* townHallSteps(hs, { lod, part: 'shell' }), ry = f.z - dz >= 0 ? 0 : Math.PI, hx = f.x - ox, hz = f.z - oz;
        for (const [x, y, z, face] of T.seats) { const o = new THREE.Object3D(); o.position.set(x, y, z); o.userData.use = [{ kind: 'sit', face }]; T.solid.add(o); }
        yield 'townhall';
        const hb = yield* bakeSteps(T.solid); hb.position.set(hx, 0, hz); hb.rotation.y = ry; g.add(hb); registerUse(hb);   // S2: its use points (ticket window, office counter, notices) in the open world (useworld.js)
        { const pics = hallPictures(T.solid); pics.position.copy(hb.position); pics.rotation.y = ry; g.add(pics); }
        if (lod === 'full') {                                         // the inside: built near a door by the interiors runtime (S1)
          const anchor = new THREE.Object3D(); anchor.name = 'townhall:site'; anchor.position.copy(hb.position); anchor.rotation.y = ry; g.add(anchor);
          addSite({ id: 'townhall', anchor, doors: T.solid.userData.doors.map(d => d.at), box: [-23.5, -1, -21.5, 12.5, 18, 21.5], floors: [{ y0: -1, y1: 18, steps: () => hallInsideSteps(hs, house => { hb.userData.house = house; }) }] });
        }
        if (T.glow.children.length) { const gb = yield* bakeSteps(T.glow, { ground: true }); gb.position.copy(hb.position); gb.rotation.y = ry; gb.visible = false; NIGHT_GLOWS.add(gb); registerHours(gb, f, 'glow'); g.add(gb); }
        for (const st of T.states || []) { const sb = bake(st.g); sb.position.copy(hb.position); sb.rotation.y = ry; sb.visible = false; g.add(registerHours(sb, f, st.part, st.by)); }   // S4: shut doors, watchman, show bulbs, wet
        T.solid.traverse(o => o.geometry?.dispose()); T.inside.traverse(o => o.geometry?.dispose()); T.glow.traverse(o => o.geometry?.dispose());
        continue;
      }
      if (KIT_A && lod === 'full' && PUBLIC[f.name]) {                // kit A (public.js): a walk-in building, its front to the nearest road
        const id = kitAId(f), bs = childSeed(world, id), { W, D } = publicSize(f.name, f.w, f.d);
        const b = yield* kitAPlanSteps(f);
        if (b) {
          const ry = frontOf(f) > 0 ? -f.a : Math.PI - f.a;     // the nearer road (the same side its pad's gate takes)
          const push = Math.max(0, f.d / 2 - (b.z1 + 0.4) - 3), hx = f.x - ox + Math.sin(ry) * push, hz = f.z - oz + Math.cos(ry) * push;
          yield 'kitA';
          const own = b.cols.find(c => c.unit0)?.unit0.home?.char; if (own) paintFront(b.facade, own);   // 35 r3: painted in its own hue, as its rooms are
          const raw = yield* buildBuildingSteps(b, { interiors: 'none', hollow: true, bake: false });
          if (due()) yield 'kitA:shell';                                       // each part its own step (the five in one ran 50 ms)
          raw.add(buildFace(f.name, b, world));                                     // plan 21 C1: board, band, porch and mark
          if (due()) yield 'kitA:face';
          raw.add(landmarks(f.name, b, world));                                     // what the place is, read from across the street
          if (due()) yield 'kitA:mark';
          raw.add(yield* roomFaceSteps(b));                                              // 35 buildings r2: each room's own thing on its wall and roof
          if (due()) yield 'kitA:rooms';
          raw.add(frontDetail(b, bs));                                       // 35 buildings r3: shades, grilles, flower boxes, the forecourt
          { // the night round: a tube light over each street door, its pool on the step (GTA's lit entrances read the building at night)
            const dl = raw.userData.lights = raw.userData.lights || [];
            for (const [x, z, , h] of streetDoorSpans(b)) { const top = Math.min(h, 2.4) + 0.68;
              raw.add(at(box(0.62, 0.05, 0.05, '#F4F8FF', { ink: false, unlit: true }), x, top, z + 0.1));
              raw.add(at(box(0.66, 0.03, 0.09, '#8A8F96', { mat: 'metal', ink: 0.004 }), x, top + 0.04, z + 0.07));
              dl.push({ x, y: top - 0.1, z: z + 0.7, kind: 'tube' }); }
          }
          yield 'kitA';
          const hb = yield* bakeSteps(raw); raw.traverse(o => { if (o.isMesh) o.geometry.dispose(); });
          hb.position.set(hx, 0.15, hz); hb.rotation.y = ry; hb.userData.facility = f; g.add(hb);   // up at the walk's height, as the lot buildings (its floor clear of the ground)
          if (PUBLIC[f.name].stands) {                                    // an open-air ground: its stands round the field, short of the pavilion (stands.js)
            yield 'kitA'; const st = standsKit({ w: f.w, d: f.d, seed: childSeed(world, 'stands:' + id), gap: f.d / 2 - push - b.z0 + 6 });
            const sb = yield* bakeSteps(st); st.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); sb.position.set(f.x - ox, 0, f.z - oz); sb.rotation.y = ry; g.add(sb);
          }
          if (PUBLIC[f.name].ground) {                                    // a last-rites ground: graves or open pyres on the pad behind the building (grounds.js)
            yield 'kitA'; const gk = yield* groundKitSteps({ kind: PUBLIC[f.name].ground, w: f.w, d: f.d, seed: childSeed(world, 'ground:' + id), gap: f.d / 2 - push - b.z0 + 4 });
            for (const o of gk.userData.uses) gk.add(o);
            const sb = yield* bakeSteps(gk); gk.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); sb.position.set(f.x - ox, 0, f.z - oz); sb.rotation.y = ry; g.add(sb);
            for (const o of gk.userData.uses) if (o.userData.use.some(u => u.kind !== 'sit')) sb.add(o);   // the bake keeps the seats; the graves' and pyres' other uses ride on it
            registerUse(sb);
          }
          const anchor = new THREE.Object3D(); anchor.name = id + ':site'; anchor.position.copy(hb.position); anchor.rotation.y = ry; g.add(anchor);
          addSite({ id, anchor, plan: b, doors: streetDoors(b), box: [b.x0 - 0.6, -1, b.z0 - 0.6, b.x1 + 0.6, b.floors * b.FH + 1, b.z1 + 0.6],
            floors: Array.from({ length: b.floors }, (_, k) => ({ y0: k ? k * b.FH : -1, y1: (k + 1) * b.FH, steps: () => publicInsideSteps(b, k, { id, type: f.name, name: f.name }) })) });
          PUBLIC_SITES.set(id, { id, b, f, at: [f.x + Math.sin(ry) * push, f.z + Math.cos(ry) * push], ry });
          { // plan 21 B3: shut by its hours (hoursfx.js): the street doors closed, a padlock, a CLOSED board; the doorway locked
            const sg = new THREE.Group(), lock = [], W = { mat: 'wood', ink: 0.006 };
            for (const [x, z, w, h] of streetDoorSpans(b)) {
              const lw = w / 2 - 0.02, y = Math.min(h, 2.4) / 2;
              for (const sd of [-1, 1]) sg.add(at(box(lw, 2 * y, 0.07, '#6B4A2E', W), x + sd * lw / 2, y, z + 0.08));
              sg.add(at(box(0.12, 0.08, 0.05, '#3A3A3A', { mat: 'metal', ink: false }), x, 1.3, z + 0.14));
              sg.add(at(box(Math.min(w, 1.1), 0.36, 0.03, '#8A2A1E', { mat: 'paint', ink: 0.004 }), x, 2 * y + 0.3, z + 0.1));
              sg.add(at(box(Math.min(w, 1.1) - 0.1, 0.24, 0.035, '#F1E6C8', { mat: 'paint', ink: false }), x, 2 * y + 0.3, z + 0.1));
              lock.push(x, y, z + 0.08, w / 2, 0, 0, 0, y, 0, 0, 0, 0.15, 1);
            }
            if (lock.length) { const sb = bake(sg); sg.traverse(o => o.geometry?.dispose()); sb.position.copy(hb.position); sb.rotation.y = ry; sb.visible = false;
              g.add(registerHours(sb, f, 'shut')); sb.userData.hours.lock = { key: id + ':shut', boxes: lock, box: [b.x0 - 0.5, b.z0 - 0.5, b.x1 + 0.5, b.z1 + 0.6] }; }
          }
          continue;
        }
      }
      if (f.name === 'parking') {                                     // plan 21 C6: a pay-and-park lot (parkinglot.js), not a block
        const L = lotOf(f); if (!L) continue;
        const raw = buildLot(L, { booth: L.booth }), o = yield* bakeSteps(raw); raw.traverse(m => { if (m.isMesh) m.geometry.dispose(); });   // 700 small parts, a few draws
        o.name = 'parking'; o.position.set(L.x - ox, 0, L.z - oz); o.rotation.y = -L.a; g.add(o); continue;
      }
      if (kit) {                                                      // far off: a plain block on the walk-in building's own footprint
        const F = kitAFoot(f), hgt = 2 * FH + 0.6;
        solid.add(at(tiledBox(2 * F.hw - 3, hgt, 2 * F.hd - 1, farMat(GROUP_WALL[f.group] || '#E2DED4'), 3, { mat: 'plaster', ink: 0.02 }), F.x - ox, hgt / 2, F.z - oz, F.ry)); continue;
      }
      // the plain block, where padOf puts its core
      const M = mainOf(piece); if (M.f !== piece) { if (!own(M.f, p.i, p.j) || (f !== M.f && kitA.has(M.f))) continue; kitA.add(M.f); }
      const [mx, mz] = toWorld(M.f, M.u, M.v);
      if (f.name.endsWith('water tank')) { solid.add(at(waterTower(childSeed(world, `tank:${Math.round(f.x)},${Math.round(f.z)}`)), mx - ox, 0, mz - oz, -M.f.a)); continue; }   // a tank on its legs, not a block
      const fl = f.name === 'hospital' ? 4 : f.name.includes('school') || f.name === 'college' ? 3 : 2, hgt = fl * FH + 0.6;
      solid.add(at(tiledBox(M.w, hgt, M.d, farMat(GROUP_WALL[f.group] || '#E2DED4'), 3, { mat: 'plaster', ink: 0.02 }), mx - ox, hgt / 2, mz - oz, -M.f.a));
    }
    // plan 21 A5: the pads round them: walls and gates, sheds, yards, vehicles, trees (pads.js), each by its own chunk
    const padPlants = [], padLights = [];
    for (const piece of e.fac) {
      const P = padOf(piece); if (!P) continue;
      const foot = kitAFoot(piece.whole || piece);
      // a place with no walk-in building has no door to carry its name: it goes up on an arch over the gate
      if (P.arch && lod === 'full' && !(KIT_A && PUBLIC[piece.name])) { const [wx, wz] = toWorld(piece, P.arch.u, P.arch.v);
        if (ci(wx) === p.i && cj(wz) === p.j) { const ry = -piece.a + (P.arch.out < 0 ? Math.PI : 0), sign = gateArch(piece.name, solid, wx - ox, wz - oz, ry); g.add(sign); } }
      // yard folk: the place's own hands wait at its gate, inside (open/main.js stands them up); who is on shift is the roster's size
      if (P.arch && lod === 'full') {
        const yr = rng(childSeed(world, `yardfolk${Math.round(piece.x)},${Math.round(piece.z)}`)), hands = Math.max(1, Math.min(3, Math.round(STAFF_N(piece.name) / 8)));
        for (let k = 0; k < hands; k++) { const [wx, wz] = toWorld(piece, P.arch.u + (k % 2 ? 1 : -1) * (6.2 + Math.floor(k / 2) * 1.6 + yr.range(0, 1.2)), P.arch.v - P.arch.out * yr.range(1.6, 2.6));
          if (ci(wx) === p.i && cj(wz) === p.j && !(foot && pierces(foot, piece, TRUNK, wx, wz))) (g.userData.yardFolk ||= []).push({ x: wx - ox, z: wz - oz, ry: -piece.a + (P.arch.out < 0 ? 0 : Math.PI) + yr.range(-0.6, 0.6), seed: yr.int(1, 1e6), fem: yr.chance(0.4), age: yr.int(22, 58), kind: yr.chance(0.5) ? 'stand' : 'work' }); }
      }
      for (const q of P.parts) { if (q.small && lod !== 'full') continue; const [wx, wz] = toWorld(piece, q.u, q.v); if (ci(wx) !== p.i || cj(wz) !== p.j) continue;
        if (foot && pierces(foot, piece, q, wx, wz)) continue;     // plan 23: a pad part through the walk-in building (its wall across the corridor)
        solid.add(at(padMesh(q, lod), wx - ox, 0, wz - oz, -piece.a)); if (q.t === 'lamp') padLights.push({ x: wx - ox, y: q.y - 0.1, z: wz - oz, kind: 'canopy' }); }
      for (const t of P.plants) { const [wx, wz] = toWorld(piece, t.u, t.v); if (foot && pierces(foot, piece, TRUNK, wx, wz)) continue;   // 35: no tree growing up through the walk-in building
        if (ci(wx) === p.i && cj(wz) === p.j) padPlants.push({ id: t.id, x: wx - ox, z: wz - oz, y: 0, h: hidesFront(wx, wz) ? Math.min(t.h, FRONT_LOW) : t.h, seed: t.seed }); }
    }
    if (padPlants.length) {                                  // trees by the plant instancer (world/plantinst.js), their trunks solid
      const tb = []; g.userData.plants = chunkPlants(padPlants, it => (it.seed % 628) / 100, { boxes: lod === 'full' ? tb : null });
      if (tb.length) { const tr = new THREE.Group(); tr.name = 'trunks'; tr.boxes = tb; g.add(tr); }
    }
    yield 'townblocks';
    // 2026-12-07 (owner: "why is it so empty"): green. Open land (nothing of its own here) grows groves and lone trees;
    // a park or a play field has trees round its edge (a park inside too). Never on a road, its walk or the water
    if (lod === 'full') {
      const greens = new THREE.Group(), pr = rng(childSeed(world, 'green' + key(p.i, p.j)));
      const clear = (x, z, m = 1.5) => [...e.roads].every(k => lineD(x, z, roads[k].pts) > roads[k].w / 2 + WALK + m) && [...e.water].every(k => lineD(x, z, water[k].pts) > water[k].w / 2 + BANK + 1);
      const grow = (id, x, z, sc = 1) => { if (!clear(x, z) || inBuilding(x, z) || (id !== 'grass' && hidesFront(x, z))) return;   // nothing tall or woody on the ground out from a building's front (a trunk stood in the botanical garden's doorway: playtest)
        const seed = pr.int(1, 1e6), o = plant(id, seed, plantHeight(id, seed) * sc), m = o.g || o; m.position.set(x - ox, 0, z - oz); m.rotation.y = pr.range(0, 6.28); greens.add(m);
        if ((id === 'broadleaf' || id === 'conifer') && o.h > 3) (g.userData.perches ||= []).push([x - ox, o.h, z - oz, o.r || 1]); };   // 35 nature: where the street birds sit (shopbirds.js)
      // meadows: one wide drift of flowers and two small ones, off centre, thick in the middle and thinning out (its own
      // seed, so no tree moves)
      const fr = rng(childSeed(world, 'meadow' + key(p.i, p.j)));
      const meadow = (cx, cz, rx, rz) => { const big = Math.max(1, Math.min(5, Math.round(rx * rz / 600)));   // a wide park carries more drifts
        for (const [n, k] of [...Array(big).fill([14, 1]), [4, 0.5], [4, 0.5]]) { const mx = cx + fr.range(-rx, rx), mz = cz + fr.range(-rz, rz);
        for (let i = 0; i < n; i++) { const x = mx + fr.range(-5, 5) * k, z = mz + fr.range(-4, 4) * k; if (!clear(x, z, 1.4) || inBuilding(x, z)) continue;
          const m = NATURE_PROPS.flowers(fr); m.position.set(x - ox, 0, z - oz); m.rotation.y = fr.range(0, 6.28); m.scale.setScalar(1.4); greens.add(m); } } };
      if (openLand(e)) {
        meadow(ox, oz, PX / 2 - 12, PZ / 2 - 10);
        for (let gk = pr.int(3, 5); gk > 0; gk--) {
          const gx = ox + pr.range(-PX / 2 + 6, PX / 2 - 6), gz = oz + pr.range(-PZ / 2 + 5, PZ / 2 - 5);
          for (let k = pr.int(8, 16); k > 0; k--) { if (due()) yield 'towngrove'; grow(pr.chance(0.8) ? 'broadleaf' : 'conifer', gx + pr.range(-9, 9), gz + pr.range(-7, 7)); }   // D0: ~2 ms a tree
          for (let k = pr.int(6, 12); k > 0; k--) { if (due()) yield 'towngrove'; grow(pr.chance(0.6) ? 'bush' : 'grass', gx + pr.range(-10, 10), gz + pr.range(-8, 8)); }
        }
        for (let k = pr.int(2, 5); k > 0; k--) grow('broadleaf', ox + pr.range(-PX / 2, PX / 2), oz + pr.range(-PZ / 2, PZ / 2), 1.2);
      }
      for (const f of e.fac) {
        const share = GREEN[f.name]; if (share == null || !own(f, p.i, p.j)) continue;
        const t = lushOf(f.ward), thick = t == null ? 1 : 0.3 + 0.9 * t, rim = t == null ? 0.85 : 0.35 + 0.6 * t;   // [S] the park's own trees follow its ward too
        const cs = Math.cos(f.a), sn = Math.sin(f.a), P2 = (u, v) => [f.x + cs * u - sn * v, f.z + sn * u + cs * v], a = f.w / 2 - 1.5, b = f.d / 2 - 1.5;
        for (const [u0, v0, u1, v1] of [[-a, -b, a, -b], [a, -b, a, b], [a, b, -a, b], [-a, b, -a, -b]]) {
          const n = Math.max(1, Math.floor(Math.hypot(u1 - u0, v1 - v0) / 7));
          for (let k = 0; k < n; k++) if (pr.chance(rim)) { if (due()) yield 'townedge'; grow('broadleaf', ...P2(u0 + (u1 - u0) * (k + 0.5) / n, v0 + (v1 - v0) * (k + 0.5) / n)); }
        }
        if (share >= 0.6) for (let k = Math.round(f.w * f.d / 60 * share * thick); k > 0; k--) { if (due()) yield 'townpark'; const kind = pr.pick(['broadleaf', 'bush', 'bush', 'grass']), u = pr.range(-a + 2, a - 2), v = pr.range(-b + 2, b - 2);
          if (!(f.name === 'tot lot' && Math.hypot(u, v) < PLAY_CLEAR)) grow(kind, ...P2(u, v)); }   // nothing planted on the swings and slide
        if (f.name === 'botanical garden' || f.name === 'ward park') meadow(f.x, f.z, Math.max(0, Math.min(a, b) - 6), Math.max(0, Math.min(a, b) - 6));
      }
      for (const L of e.lots) {                                                         // the agents' grounds: trees round the edge, some inside
        if (!L.open || !own(L, p.i, p.j)) continue;
        const share = GREEN[L.use] ?? 1, cs = Math.cos(L.a), sn = Math.sin(L.a), P2 = (u, v) => [L.x + cs * u - sn * v, L.z + sn * u + cs * v], a = L.w / 2 - 1.5, b = L.d / 2 - 1.5;
        for (const [u0, v0, u1, v1] of [[-a, -b, a, -b], [a, -b, a, b], [a, b, -a, b], [-a, b, -a, -b]]) {
          const n = Math.max(1, Math.floor(Math.hypot(u1 - u0, v1 - v0) / 7));
          for (let k = 0; k < n; k++) if (pr.chance(0.85)) { if (due()) yield 'townedge'; grow('broadleaf', ...P2(u0 + (u1 - u0) * (k + 0.5) / n, v0 + (v1 - v0) * (k + 0.5) / n)); }
        }
        const g = greenNow(L.ward), kept = g == null ? 1 : BARE + (1 - BARE) * g;   // 35 nature r1: a ward kept green grows its ground thick, a trodden dry one thin
        for (let k = Math.round(L.w * L.d / 60 * share * kept); k > 0; k--) { if (due()) yield 'townpark'; grow(pr.pick(['broadleaf', 'bush', 'bush', 'grass']), ...P2(pr.range(-a + 1, a - 1), pr.range(-b + 1, b - 1))); }
        if (L.use === 'ward park') meadow(L.x, L.z, Math.max(0, Math.min(a, b) - 6), Math.max(0, Math.min(a, b) - 6));
        // step 16: the ground's notice board on two posts, where the ward's shops pin whether they open (together.js: who
        // comes to the ground reads it); its own object so reading it is a use point
        if (L.use === 'ward park') { const s = { w: 1.2, d: 0.04, h: 0.8 }, nb = new THREE.Group(), br = FURN.notice_board.make(rng(childSeed(world, `board${Math.round(L.x)},${Math.round(L.z)}`)), s, {});
          br.position.y = 1.0; nb.add(br); for (const x of [-0.65, 0.65]) nb.add(at(box(0.08, 1.95, 0.08, '#6B4A32', { mat: 'wood', ink: 0.006 }), x, 0.975, -0.03));
          nb.add(at(box(1.5, 0.08, 0.2, '#6B4A32', { mat: 'wood', ink: 0.006 }), 0, 1.95, 0));
          const [x, z] = P2(0, 0); nb.position.set(x - ox, 0, z - oz); nb.rotation.y = -L.a; nb.userData.use = FURN.notice_board.use(s).map(u => ({ ...u, label: 'the ward notices' })); nb.userData.board = { ward: L.ward };
          g.add(nb); registerUse(nb); }
      }
      if (greens.children.length) { yield 'towngreen'; g.add(yield* bakeSteps(greens)); greens.traverse(o => o.isMesh && o.geometry.dispose()); }
    }
    // the walks: pieces at fixed arc length along each road (the same in every chunk), each built by the chunk holding
    // its middle. A piece inside another road's carriageway is left out, so junctions stay open
    const props = new THREE.Group(), paved = new THREE.Group(), knock = new THREE.Group(); const stallPts = [];
    // plan 23 A2 night: a town lamp lights for real (Block N). Props are baked, which drops userData, so the bulbs are
    // gathered here (props-local, = the baked group's frame) and handed to the baked group after
    const lampLights = [], lightLamp = o => { o.updateMatrixWorld(true); let q = null;
      o.traverse(m => { if (!q && m.isMesh && m.material?.uniforms?.uUnlit?.value > 0.5) q = m; });
      if (!q) return; q.geometry.computeBoundingSphere(); const v = q.geometry.boundingSphere.center.clone().applyMatrix4(q.matrixWorld);
      lampLights.push({ x: v.x, y: v.y, z: v.z, kind: v.y - o.position.y > 7 ? 'led' : 'sodium' }); };
    for (const k of e.roads) {
      const R = roads[k]; if (R.kind === 'alley') continue;
      const near = [...e.roads].filter(q => q !== k).map(q => roads[q]), lit = R.kind !== 'lane', green = ['spiral', 'radial', 'local'].includes(R.kind);
      // pieces at fixed arc length: each a chord from the point at n*PIECE to the point at (n+1)*PIECE (a 6 m chord on
      // the tightest arm sags under 7 cm)
      const cum = [0]; for (let m = 1; m < R.pts.length; m++) cum.push(cum[m - 1] + Math.hypot(R.pts[m][0] - R.pts[m - 1][0], R.pts[m][1] - R.pts[m - 1][1]));
      const total = cum[cum.length - 1];
      const ptAt = sv => { let lo = 1, hi = cum.length - 1; while (lo < hi) { const md = (lo + hi) >> 1; if (cum[md] < sv) lo = md + 1; else hi = md; } const m = lo; const t = (sv - cum[m - 1]) / ((cum[m] - cum[m - 1]) || 1); return [R.pts[m - 1][0] + (R.pts[m][0] - R.pts[m - 1][0]) * t, R.pts[m - 1][1] + (R.pts[m][1] - R.pts[m - 1][1]) * t, m]; };
      // D3 dressing (plan 26): a concrete electric pole on one side every fourth piece (24 m), its wires sagging to the next.
      // Where it would stand is worked out for any piece, so a span knows if the pole it runs to was built
      const poleAt = q => {
        if (q * PIECE >= total) return null;
        const [ax, az] = ptAt(q * PIECE), [bx, bz] = ptAt(Math.min(total, (q + 1) * PIECE)), len = Math.hypot(bx - ax, bz - az); if (len < 0.2) return null;
        const tx = (bx - ax) / len, tz = (bz - az) / len, mx = (ax + bx) / 2, mz = (az + bz) / 2, nx = -tz, nz = tx, d = R.w / 2 + KERB + 0.3;
        const x = mx + nx * d, z = mz + nz * d, wd = R.w / 2 + WALK / 2, wet = R.w / 2 + WALK + 0.5;
        if (nearestRoad(k, mx + nx * wd, mz + nz * wd, false) < WALK * 0.5 || nearestRoad(k, x, z, false) < 1.5) return null;
        if (water.some(Wt => lineD(mx + nx * wet, mz + nz * wet, Wt.pts) < Wt.w / 2 + BANK + 0.5)) return null;
        return { x, z, nx, nz, a: Math.atan2(tz, tx) };
      };
      for (let n = 0; n * PIECE < total; n++) {
        const [ax, az] = ptAt(n * PIECE), [bx, bz] = ptAt(Math.min(total, (n + 1) * PIECE)), len = Math.hypot(bx - ax, bz - az); if (len < 0.2) continue;
        const tx = (bx - ax) / len, tz = (bz - az) / len, a = Math.atan2(tz, tx), pl = len + 0.12, mx = (ax + bx) / 2, mz = (az + bz) / 2, m = ptAt((n + 0.5) * PIECE)[2];
        if (ci(mx) !== p.i || cj(mz) !== p.j) continue;
        // plan 21 A1: the road builder's piece (surface, gutters, tracks, paint, median), near detail only
        let drop = false;
        if (lod === 'full') {
          const bridge = !embanked.has(k + ',' + m) && water.some(Wt => lineD(mx, mz, Wt.pts) < Wt.w / 2 + BANK), F = jflags(k, n);
          const rp = roadPiece(R, { len, n, ...F, bridge, r: rng(childSeed(world, `road${k},${n}`)) }); drop = rp.dropKerb;
          if (due()) yield 'townkit';                                                  // the piece's parts worked out, then built (a step ran 91 ms)
          const nx0 = -tz, nz0 = tx, W2 = (u, v) => [mx + tx * u + nx0 * v - ox, mz + tz * u + nz0 * v - oz];
          const put2 = (list, into) => { for (const [u, v, l, wd, h, y, col, mat, ry] of list) { const [x2, z2] = W2(u, v), c = Math.cos(ry), sn = Math.sin(ry);
            const o = into === paved ? geoPart(new THREE.PlaneGeometry(l, wd).rotateX(-Math.PI / 2), col, { mat, ink: false }) : mat === 'leaf' ? geoPart(mound(l, h, wd), col, { mat, ink: 0.004 }) : box(l, h, wd, col, { mat, ink: 0.004 });   // paint and asphalt: a top face only
            into.add(at(o, x2, into === paved ? y + h / 2 : y, z2, -Math.atan2(c * tz + sn * nz0, c * tx + sn * nx0))); } };
          put2(rp.ground, paved); if (due()) yield 'townpaint'; put2(rp.solid, solid);
          put2(rp.plants, solid);                                                     // the median hedge is a body he walks round, not through (owner 12-08)
          if (due()) yield 'townpiece';                                                // D0: the road piece and its kerb lamps, a step apart
          for (const q of rp.lamps) for (const sd of [1, -1]) { const o = streetAsset('lamp', rng(childSeed(world, `mlamp${k},${n}`))), [x2, z2] = W2(q.u, q.v); o.position.set(x2, 0.16, z2); o.rotation.y = -a + (sd > 0 ? 0 : Math.PI); props.add(o); lightLamp(o); if (due()) yield 'townlamp'; }
        }
        {
          for (const side of [1, -1]) {
            const nx = -tz * side, nz = tx * side, off = o => [mx + nx * (R.w / 2 + o), mz + nz * (R.w / 2 + o)];
            const [wx, wz] = off(WALK / 2);
            if (nearestRoad(k, wx, wz, false) < WALK * 0.5) continue;
            const wetSide = water.some(Wt => lineD(...off(WALK + 0.5), Wt.pts) < Wt.w / 2 + BANK + 0.5);
            if (wetSide && !embanked.has(k + ',' + m)) continue;                              // a bridge: no walk
            const [kx, kz] = off(KERB / 2), [px, pz] = off(KERB + (WALK - KERB) / 2);
            if (wetSide) { const [qx, qz] = off(WALK - 0.15); solid.add(at(box(pl, 0.8, 0.3, '#D8D2C4', { mat: 'concrete', ink: 0.006 }), qx - ox, WALK_Y + 0.4, qz - oz, -a)); }   // the river wall
            const wy = drop ? 0.05 : WALK_Y;                                                 // A1: a dropped kerb where the zebra meets the walk
            solid.add(at(box(pl, wy + 0.03, KERB, '#9A948A', { mat: 'concrete', ink: 0.006 }), kx - ox, (wy + 0.03) / 2, kz - oz, -a));
            solid.add(at(box(pl, wy, WALK - KERB, '#C9B992', { mat: 'paving', ink: 0.004 }), px - ox, wy / 2, pz - oz, -a));
            if (lod !== 'full') continue;
            if (due()) yield 'townside';
            const r = rng(childSeed(world, `walk${k},${n},${side}`)), slot = (n + (side > 0 ? 0 : 2)) % 4, market = R.kind === 'spiral' || R.kind === 'radial';
            const put = (o, d, y = WALK_Y, ry = -a + (side > 0 ? Math.PI : 0), clear = 1, to = props) => { const [x2, z2] = off(d); if (nearestRoad(k, x2, z2, false) < clear) return; o.position.set(x2 - ox, y, z2 - oz); o.rotation.y = ry; to.add(o); };
            placeBooths(); const bq = boothAt.get(`${k},${n},${side}`);
            if (bq) { const s = { w: 0.95, d: 0.95, h: 2.3 }, B = FURN.phone_booth.make(rng(childSeed(world, `booth${bq.lot}`)), s, {});   // its own object: the handset is a use point (useworld.js)
              B.userData.use = FURN.phone_booth.use(s); B.userData.booth = bq; put(B, WALK - 0.55, WALK_Y, -a + (side > 0 ? 0 : Math.PI), 0.5, g); if (B.parent) registerUse(B); }
            if (due()) yield 'townbooth';
            let pole = null;
            if (side === 1 && n % 4 === 1 && (pole = poleAt(n))) {
              const ry = -pole.a, top = WALK_Y + POLE_H;
              solid.add(at(box(0.22, POLE_H, 0.16, '#BDB6A8', { mat: 'concrete', ink: 0.006 }), pole.x - ox, WALK_Y + POLE_H / 2, pole.z - oz, ry));
              const arm = at(box(0.08, 0.08, 1.4, '#5E6266', { mat: 'steel', ink: 0.004 }), pole.x - ox, top - 0.35, pole.z - oz, ry); props.add(arm);
              for (const u of WIRE_U) props.add(at(box(0.06, 0.1, 0.06, '#E4DED2', { mat: 'glaze', ink: false }), pole.x + pole.nx * u - ox, top - 0.26, pole.z + pole.nz * u - oz, ry));
              props.add(at(box(0.3, 0.42, 0.18, '#7A7E78', { mat: 'steel', ink: 0.004 }), pole.x - pole.nx * 0.2 - ox, WALK_Y + 2.6, pole.z - pole.nz * 0.2 - oz, ry));   // a meter box
              const B = poleAt(n + 4);
              if (B) for (const [u, y, sag, col] of WIRES) {
                const A3 = new THREE.Vector3(pole.x + pole.nx * u - ox, WALK_Y + y, pole.z + pole.nz * u - oz), B3 = new THREE.Vector3(B.x + B.nx * u - ox, WALK_Y + y, B.z + B.nz * u - oz);
                const L3 = A3.distanceTo(B3); if (L3 > 40) continue;
                const C = A3.clone().add(B3).multiplyScalar(0.5); C.y -= 2 * (sag + L3 * 0.012);
                props.add(geoPart(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(A3, C, B3), 10, 0.014, 3, false), col, { mat: 'rubber', ink: false }));
              }
            }
            // 2026-12-07 (owner: "where are the trees, the bushes, the things on the street"): a lamp every fourth
            // piece, kerb trees on the two between, and on the third a bin, a bench or (a market road) a stall on the road's edge.
            // Plan 22 R1: nothing stands within a metre of a crossing road (its carriageway is where turning traffic runs)
            if (due()) yield 'townpole';
            if (lit && slot === 0) { const L = streetAsset('lamp', r); put(L, KERB + 0.35); if (L.parent) lightLamp(L); }
            else if ((green || R.kind === 'cross') && slot !== 0 && slot !== 2 && !pole && r.chance(0.8)) {
              const tree = STREET_PROPS.tree(r, {}, { pit: r.pick(['soil', 'guard', 'ring', 'grate']) }), turn = r.range(0, 6.28);   // drawn either way, so the rest of the road is unchanged
              if (!hidesFront(...off(KERB + 0.45))) put(tree, KERB + 0.45, WALK_Y, turn);
            }
            else if (slot === 2 && !bq) {
              if (market && R.w >= 14 && r.chance(0.55)) { const S = yield* streetAssetSteps('stall', r); put(S, -0.8, 0, -a + (side > 0 ? 0 : Math.PI), 3.5); if (S.parent) stallPts.push({ x: S.position.x + ox, z: S.position.z + oz, ry: S.rotation.y, id: `${key(p.i, p.j)}:stall${stallPts.length}` }); }   // 35 physics r2: a ride into it spills it (marks.js spilled)   // plan 22 R1: a cart in the road stands clear of a junction mouth (turning traffic), and within the 2 m kerb strip, push bars and all (roadspec lanes)
              else if (r.chance(0.35)) put(STREET_PROPS.bin(r), KERB + 0.3, WALK_Y, undefined, 1, knock);   // plan 25 C4: a bin is knocked over (main.js knock)
              else if (green && r.chance(0.4)) { const B = streetAsset('bench', r); B.userData.use = [-0.42, 0.42].map(x => ({ kind: 'sit', x, z: 0.04, face: 0 })); put(B, WALK - 0.45, WALK_Y, -a + (side > 0 ? 0 : Math.PI)); }
            }
          }
        }
        if (due()) yield 'townwalk';                                                    // A1: a long road's pieces over several frames
      }
    }
    yield 'townwater';
    // the water surface (a ground layer: no box, he wades), and a bridge deck with parapets where a road crosses it
    const wet = new THREE.Group();
    for (const k of e.water) {
      const Wt = water[k];
      for (let m = 1; m < Wt.pts.length; m++) {
        const [ax, az] = Wt.pts[m - 1], [bx, bz] = Wt.pts[m], len = Math.hypot(bx - ax, bz - az), n = Math.ceil(len / 8);
        for (let q = 0; q < n; q++) {
          const mx = ax + (bx - ax) * (q + 0.5) / n, mz = az + (bz - az) * (q + 0.5) / n; if (ci(mx) !== p.i || cj(mz) !== p.j) continue;
          wet.add(at(box(len / n + 1.5, 0.04, Wt.w + 1.2, Wt.kind === 'drain' ? '#4E6A5A' : '#3F7590', { mat: 'water', ink: false }), mx - ox, waterY(Wt), mz - oz, -Math.atan2(bz - az, bx - ax)));
        }
      }
    }
    for (const k of e.roads) {
      const R = roads[k], ww = R.w / 2 + (R.kind === 'alley' ? 0.3 : WALK);
      for (let m = 1; m < R.pts.length; m++) {
        const [ax, az] = R.pts[m - 1], [bx, bz] = R.pts[m], len = Math.hypot(bx - ax, bz - az), n = Math.ceil(len / 2), a = Math.atan2(bz - az, bx - ax), tx = (bx - ax) / len, tz = (bz - az) / len;
        for (let q = 0; q < n; q++) {
          const mx = ax + (bx - ax) * (q + 0.5) / n, mz = az + (bz - az) * (q + 0.5) / n; if (ci(mx) !== p.i || cj(mz) !== p.j) continue;
          if (embanked.has(k + ',' + m) || ![...e.water].some(w => lineD(mx, mz, water[w].pts) < water[w].w / 2 + BANK)) continue;
          const pl = len / n + 0.05;
          solid.add(at(box(pl, 0.4, 2 * ww, '#6E6A70', { mat: 'concrete', ink: 0.004 }), mx - ox, -0.2, mz - oz, -a));
          for (const sd of [1, -1]) { const px = mx - tz * sd * (ww - 0.15), pz = mz + tx * sd * (ww - 0.15);
            solid.add(at(box(pl, 0.95, 0.3, '#D8D2C4', { mat: 'concrete', ink: 0.006 }), px - ox, 0.47, pz - oz, -a)); }
        }
      }
    }
    if (wet.children.length) { g.add(yield* bakeSteps(wet, { ground: true })); wet.traverse(o => o.isMesh && o.geometry.dispose()); }
    yield 'townsigns';
    if (lod === 'full') for (const sg of SIGNS.get(key(p.i, p.j)) || []) { const o = buildSign(sg); o.position.set(sg.x - ox, WALK_Y, sg.z - oz); props.add(o); }
    if (paved.children.length) { yield 'townroads'; g.add(yield* bakeSteps(paved, { ground: true })); paved.traverse(o => o.isMesh && o.geometry.dispose()); }
    if (props.children.length) { yield 'townprops'; const B = yield* bakeSteps(props); B.userData.lights = lampLights; g.add(B); const PM = poolMesh(lampLights, WALK_Y + 0.02); if (PM) g.add(PM); props.traverse(o => o.isMesh && o.geometry.dispose()); }
    knock.children.forEach((o, i) => { o.userData.knock = { kind: 'bin', id: `bin${i}` }; });
    g.userData.stalls = stallPts;
    g.userData.knock = knock.children.slice();   // plan 25 C4: knocked over and come back at the next chunk load (main.js bakeKnock)
    if (solid.children.length) { const SB = yield* bakeSteps(solid); if (padLights.length) { SB.userData.lights = padLights; const PM = poolMesh(padLights, 0.04); if (PM) g.add(PM); } g.add(SB); solid.traverse(o => o.geometry?.dispose()); }
    return g;
  }
  // what is parked in a chunk (world coords, the old streets' p.vehicles shape: main bakes them and he can ride them).
  // Left-hand traffic: a car on its own kerb faces the way that side drives; two-wheelers stand on the walk, angled in.
  // Cars only on the wide roads (14 m and up), where the moving lanes keep clear of the kerb strip
  function parked(i, j) {
    const e = idx.get(key(i, j)), out = []; if (!e) return out;
    // the town's own vehicles, as [[model, weight]] for a car bay or a kerb strip; null: the old dice
    // nobody leaves a vehicle across the way up to a public door: the lines from the doors round here out to the road
    const ways = [];
    if (KIT_A) for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) for (const piece of idx.get(key(i + di, j + dj))?.fac || []) {
      const f = piece.whole; if (!PUBLIC[f.name] || ways.some(w => w.f === f)) continue;
      const d = kitADoor(f); if (!d) continue; const ry = frontOf(f) > 0 ? -f.a : Math.PI - f.a; ways.push({ f, d, o: [Math.sin(ry), Math.cos(ry)] });
    }
    const inWay = (x, z) => ways.some(({ d, o }) => { const ex = x - d[0], ez = z - d[1], out = ex * o[0] + ez * o[1]; return out > -0.5 && out < DOORWAY.out && Math.abs(ex * o[1] - ez * o[0]) < DOORWAY.half; });
    const P = standingNow(), standing = car => P && Object.entries(P.reduce((m, o) => { if ((o.v.mode === 'car') === car) m[o.v.model] = (m[o.v.model] || 0) + o.w; return m; }, {}));
    for (const k of e.roads) {
      const R = roads[k]; if (R.kind === 'alley') continue;
      const near = [...e.roads].filter(q => q !== k).map(q => roads[q]);
      // plan 22 R3: every road round here (the 3x3 cells: a road in the next cell can pass close), for the lane check below
      const around = new Set(); for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) for (const q of idx.get(key(i + di, j + dj))?.roads || []) if (roads[q].kind !== 'alley') around.add(roads[q]);
      const laneEdge = q => { const ln = lanes(q); return Math.max(...ln) + (ln.length > 1 ? Math.abs(ln[1] - ln[0]) / 2 : q.w / 8) + 0.2; };
      const cum = [0]; for (let m = 1; m < R.pts.length; m++) cum.push(cum[m - 1] + Math.hypot(R.pts[m][0] - R.pts[m - 1][0], R.pts[m][1] - R.pts[m - 1][1]));
      for (let m = 1; m < R.pts.length; m++) {
        const [ax, az] = R.pts[m - 1], [bx, bz] = R.pts[m], len = cum[m] - cum[m - 1]; if (len < 0.5) continue;
        const tx = (bx - ax) / len, tz = (bz - az) / len;
        for (let s = Math.ceil(cum[m - 1] / 7) * 7; s < cum[m]; s += 7) {
          const u = s - cum[m - 1], mx = ax + tx * u, mz = az + tz * u; if (ci(mx) !== i || cj(mz) !== j) continue;
          for (const side of [1, -1]) {
            const r = rng(childSeed(world, `park${k},${Math.round(s)},${side}`)); if (!r.chance(R.w >= 14 ? 0.4 : 0.22)) continue;
            const car = R.w >= 14 && r.chance(0.5), d = car ? parkedCar(R) : R.w / 2 + 0.75, x = mx - tz * side * d, z = mz + tx * side * d;
            const mine = standing(car); if (mine && !mine.length) continue;  // nobody in town owns one to leave here
            if (near.some(q => lineD(x, z, q.pts) < q.w / 2 + 5) || water.some(Wt => lineD(x, z, Wt.pts) < Wt.w / 2 + BANK + 2)) continue;   // clear of junctions and bridges
            const v = planVehicle(childSeed(world, `pv${k},${Math.round(s)},${side}`), { kind: mine ? r.weighted(mine) : car ? r.pick(CAR_KINDS) : r.pick(['bicycle', 'scooter', 'scooter', 'motorbike']) });   // a car bay holds a car (an unnamed kind could be a bike, left in the kerb strip)
            const head = side < 0 ? Math.atan2(tx, tz) : Math.atan2(-tx, -tz);
            if (!car) {                                                     // a two-wheeler's four corners stay out of every lane
              const ry = head + side * 0.5, len = v.kind === 'bicycle' ? 1.75 : 1.9, fx = Math.sin(ry), fz = Math.cos(ry);
              let inLane = false;
              for (const a of [-1, 1]) for (const b of [-1, 1]) { const cx = x + fx * a * len / 2 + fz * b * 0.35, cz = z + fz * a * len / 2 - fx * b * 0.35;
                for (const q of around) if (lineD(cx, cz, q.pts) < laneEdge(q)) inLane = true; }
              if (inLane) continue;
            }
            if (inWay(x, z)) continue;
            out.push({ id: `t${key(i, j)}:${out.length}`, plan: v, x, z, ry: car ? head : head + side * 0.5, y: car ? 0 : WALK_Y });
          }
        }
      }
    }
    // the buses at the bus stands (and a taxi where a bay is short), in the pad's bays: the town's own, not for taking
    for (const piece of e.fac) {
      const P = padOf(piece); if (!P?.bays.length) continue;
      const foot = kitAFoot(piece.whole || piece);
      P.bays.forEach((b, n) => { const [x, z] = toWorld(piece, b.u, b.v); if (ci(x) !== i || cj(z) !== j || (foot && pierces(foot, piece, { w: 3, d: 3 }, x, z))) return;
        const ry = (b.along ? Math.atan2(Math.cos(piece.a), Math.sin(piece.a)) : -piece.a) + (b.flip ? Math.PI : 0), id = `bay${key(i, j)}:${Math.round(x)},${Math.round(z)}`;
        out.push({ id, plan: planVehicle(childSeed(world, id), { kind: b.kind }), x, z, ry, y: 0, stand: true }); });
    }
    // plan 21 C6: cars in the pay-and-park lots, as full as the hour makes them (lotState: main passes the live hours state)
    for (const f of e.fac) {
      const L = f.name === 'parking' && own(f, i, j) ? lotOf(f) : null; if (!L) continue;
      const st = lotState ? lotState(L.whole) : { open: true, busy: 0.5 };
      const mine = standing(true); if (mine && !mine.length) continue;    // no one owns a car: the lot stands empty
      takenBays(L, Math.round(fillOf(st) * planLot(L).bays.length)).forEach((b, n) => { const [x, z] = toWorld(L, b.x, b.z), vs = childSeed(world, `lot${L.id}:${n}`);
        out.push({ id: `lot${L.id}:${n}`, plan: planVehicle(vs, mine ? { kind: rng(childSeed(vs, 'kind')).weighted(mine) } : {}), x, z, ry: b.ry - L.a, y: 0, lot: L.lot }); });
    }
    return out;
  }
  // where to wake up: beside the core square, looking down the first market (radial 0)
  const spawn = () => ({ x: 26, z: dz + 6, yaw: -Math.PI / 2 });
  // the road he is on or beside (within its half width + 8 m: the walk and the front yards), for the room bus's street space
  function streetAt(x, z) {
    const e = idx.get(key(ci(x), cj(z))); if (!e) return null; let best = null, bd = Infinity;
    for (const k of e.roads) { const R = roads[k], d = lineD(x, z, R.pts) - R.w / 2; if (d < 8 && d < bd) { bd = d; best = R; } }
    return best ? { kind: best.kind, w: best.w } : null;
  }
  // plan 36 L1/L5: metres from (x, z) to the nearest water's edge in its index cell (river, canal, drain), Infinity if none near
  function waterAt(x, z) {
    const e = idx.get(key(ci(x), cj(z))); if (!e || !e.water.size) return Infinity; let d = Infinity;
    for (const k of e.water) d = Math.min(d, lineD(x, z, water[k].pts) - water[k].w / 2);
    return d;
  }
  // plan 36 L5: the water's segments within R metres of (x, z), nearest first: { x0, z0, x1, z1, hw }
  function waterSegs(x, z, R = 30) {
    const out = [];
    water.forEach(Wt => { for (let m = 1; m < Wt.pts.length; m++) { const [ax, az] = Wt.pts[m - 1], [bx, bz] = Wt.pts[m], d = lineD(x, z, [Wt.pts[m - 1], Wt.pts[m]]) - Wt.w / 2;
      if (d < R) out.push({ x0: ax, z0: az, x1: bx, z1: bz, hw: Wt.w / 2, d }); } });
    return out.sort((a, b) => a.d - b.d);
  }
  // the front of a place, for the map's teleport (open/teleport.js), world coords: at = its street door (a yard or a
  // ground: its gate), o = the unit way out of it, away from the building; box = its footprint { x, z, a, w, d }
  function facilityFront(f) {
    const out = (at, ox, oz) => ({ kind: 'facility', name: f.name, x: f.x, z: f.z, at, o: [ox, oz], box: { x: f.x, z: f.z, a: f.a, w: f.w, d: f.d } });
    if (f.name === 'town hall' && HALL_KIT) { const ry = f.z - dz >= 0 ? 0 : Math.PI, s = Math.sin(ry), c = Math.cos(ry);
      return out([f.x + s * HALL.front, f.z + c * HALL.front], -s, -c); }
    if (KIT_A && PUBLIC[f.name]) { const d = kitADoor(f); if (d) { const ry = frontOf(f) > 0 ? -f.a : Math.PI - f.a; return out(d, Math.sin(ry), Math.cos(ry)); } }
    const q = MAINS.get(f), G = padOf(q)?.ground, s = G ? G.s : frontOf(q);
    return out(toWorld(q, G ? G.gate[0] : 0, s * q.d / 2), -Math.sin(q.a) * s, Math.cos(q.a) * s);
  }
  // a lot's: the middle of its front face; once its chunk has built it, its own street door. null: no building stands there
  function lotFront(L) {
    if (!('under' in L)) L.under = underPublic(L);
    if (L.under || L.open || L.use === 'site' || !L.floors) return null;
    const ry = L.side === 1 ? Math.PI - L.a : -L.a, s = Math.sin(ry), c = Math.cos(ry), b = L.b, door = b && streetDoors(b)[0];
    const push = b ? L.d / 2 - b.z1 - EDGE - inset(L) : 0, u = door ? door[0] : 0, v = door ? door[2] + push : L.d / 2 - inset(L) - EDGE;
    return { kind: 'lot', lot: L, name: L.shop?.plan.name || (L.use === 'home' || L.use === 'tower' || L.use === 'village' ? 'a house' : `the ${L.use}`), x: L.x, z: L.z,
      at: [L.x + u * c + v * s, L.z - u * s + v * c], o: [s, c], box: { x: L.x, z: L.z, a: L.a, w: L.w, d: L.d } };
  }
  const lotsAll = () => { const seen = new Set(); for (const e of idx.values()) for (const L of e.lots) seen.add(L); return [...seen]; };
  const WATER_Y = waterY({}) + 0.02;                                   // the surface box's top
  // where a facility's walk-in building stands, given a plan facility or a piece of one; back in the plan's frame (z less dz)
  function footOf(f) {
    const W = f.whole || WHOLES.find(w => w.name === f.name && w.x === f.x && Math.abs(w.z - dz - f.z) < 0.01), F = W && kitAFoot(W);
    return F ? { ...F, z: F.z - dz } : null;
  }
  return { plan: P, planBG: BG, dz, zone, ground, fade, hill, townD, padOf, toWorld, build, footOf, facilities: WHOLES, facilityFront, lotFront, lotsAll, spawn, streetAt, waterAt, waterSegs, get waterY() { return WATER_Y; }, parked, roads, index: idx, ci, cj, stopLines, junctions, PX, PZ, lots, openGrounds };
}
