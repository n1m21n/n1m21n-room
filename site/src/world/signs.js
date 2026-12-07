// S7 (research/open-world/19-building-programme.md section 5, pillars 13 and 17): what a building says, and its plan.
//   - boards in Marathi, Hindi and English, in the order and the set the building's owner and era would use
//     (scriptsFor): central offices (post, bank, rail, telephone) Hindi + English from 1947 and trilingual
//     (regional, Hindi, English: the Official Language Rules 1976 order) from 1968; state and municipal Marathi +
//     English (Maharashtra from 1960); before 1947 English with Marathi under it; private, English + Marathi.
//   - a label over each inner door naming the room it opens into (read from both sides), an exit sign over doors out,
//     counter numbers, and a token board that can be set live ("now serving 42 at counter 3").
//   - floorPlan(): the plan of the building he is in, drawn on the map card (src/open/ui.js) from userData.rooms and
//     userData.portals: the rooms on his floor, the doors as gaps, names, and him.
// A kit says who the building is with solid.userData.building = { name: { en, hi, mr }, owner, year } (owner:
// 'central' | 'state' | 'municipal' | 'private'); rooms say their kind ({ space, kind, box }). The town hall names
// neither, so it is known by its spaces (HALL below).
import * as THREE from 'three';
import { canvasTex, flatPic } from './parts.js';
import { roomKind } from './roomtone.js';

// room kind -> its name; mr and hi the words a board in a Maharashtra town would use
export const LABELS = {
  counter_hall: { en: 'Enquiry & Counters', hi: 'पूछताछ एवं काउंटर', mr: 'चौकशी व खिडक्या' }, office: { en: 'Office', hi: 'कार्यालय', mr: 'कार्यालय' },
  cabin: { en: 'Officer', hi: 'अधिकारी', mr: 'अधिकारी' }, records: { en: 'Record Room', hi: 'अभिलेख कक्ष', mr: 'अभिलेख कक्ष' },
  waiting: { en: 'Waiting Room', hi: 'प्रतीक्षालय', mr: 'प्रतीक्षालय' }, toilet: { en: 'Toilets', hi: 'शौचालय', mr: 'स्वच्छतागृह' },
  store: { en: 'Store', hi: 'भंडार', mr: 'भांडार' }, classroom: { en: 'Classroom', hi: 'कक्षा', mr: 'वर्ग' },
  music_room: { en: 'Music Room', hi: 'संगीत कक्ष', mr: 'संगीत वर्ग' }, dance_room: { en: 'Dance Room', hi: 'नृत्य कक्ष', mr: 'नृत्य वर्ग' },
  staff_room: { en: 'Staff Room', hi: 'शिक्षक कक्ष', mr: 'शिक्षक कक्ष' }, lab: { en: 'Laboratory', hi: 'प्रयोगशाला', mr: 'प्रयोगशाळा' },
  workshop: { en: 'Workshop', hi: 'कार्यशाला', mr: 'कार्यशाळा' }, reading_room: { en: 'Reading Room', hi: 'वाचनालय', mr: 'वाचनालय' },
  stacks: { en: 'Book Stacks', hi: 'पुस्तक भंडार', mr: 'ग्रंथ संग्रह' }, creche: { en: 'Creche', hi: 'शिशु गृह', mr: 'पाळणाघर' },
  consult: { en: 'Doctor', hi: 'डॉक्टर', mr: 'डॉक्टर' }, ward: { en: 'Ward', hi: 'वार्ड', mr: 'कक्ष' }, pharmacy: { en: 'Pharmacy', hi: 'दवाखाना', mr: 'औषध विभाग' },
  theatre: { en: 'Operation Theatre', hi: 'शल्य कक्ष', mr: 'शस्त्रक्रिया गृह' }, dormitory: { en: 'Dormitory', hi: 'शयनगृह', mr: 'वसतिगृह' },
  mess: { en: 'Mess', hi: 'भोजनालय', mr: 'भोजनालय' }, kitchen: { en: 'Kitchen', hi: 'रसोई', mr: 'स्वयंपाकघर' },
  cell: { en: 'Lock-up', hi: 'हवालात', mr: 'कोठडी' }, courtroom: { en: 'Court Room', hi: 'न्यायालय कक्ष', mr: 'न्यायदालन' },
  chamber: { en: 'Chamber', hi: 'कक्ष', mr: 'दालन' }, vault: { en: 'Strong Room', hi: 'तिजोरी कक्ष', mr: 'तिजोरी' },
  guard_room: { en: 'Guard', hi: 'पहरा', mr: 'पहारा' }, shed: { en: 'Shed', hi: 'शेड', mr: 'शेड' }, cold_room: { en: 'Cold Store', hi: 'शीतगृह', mr: 'शीतगृह' },
  auction: { en: 'Auction Hall', hi: 'नीलाम घर', mr: 'लिलाव' }, hotel_lobby: { en: 'Reception', hi: 'स्वागत', mr: 'स्वागत कक्ष' },
  guest_room: { en: 'Room', hi: 'कमरा', mr: 'खोली' }, restaurant: { en: 'Restaurant', hi: 'भोजनालय', mr: 'उपाहारगृह' },
  sanctum: { en: 'Sanctum', hi: 'गर्भगृह', mr: 'गाभारा' }, prayer_hall: { en: 'Prayer Hall', hi: 'प्रार्थना कक्ष', mr: 'प्रार्थना सभागृह' },
  ablution: { en: 'Wash', hi: 'वज़ूखाना', mr: 'हातपाय धुण्याची जागा' }, langar: { en: 'Langar', hi: 'लंगर', mr: 'लंगर' }, chapel: { en: 'Chapel', hi: 'प्रार्थनालय', mr: 'प्रार्थनालय' },
  garage: { en: 'Garage', hi: 'गैराज', mr: 'गॅरेज' }, control_room: { en: 'Control Room', hi: 'नियंत्रण कक्ष', mr: 'नियंत्रण कक्ष' },
  plant_room: { en: 'Plant Room', hi: 'संयंत्र कक्ष', mr: 'यंत्र कक्ष' }, machine_hall: { en: 'Exchange Hall', hi: 'एक्सचेंज', mr: 'एक्सचेंज' },
  sports_hall: { en: 'Sports Hall', hi: 'खेल भवन', mr: 'क्रीडा सभागृह' }, gym: { en: 'Gymnasium', hi: 'व्यायामशाला', mr: 'व्यायामशाळा' },
  pool: { en: 'Swimming Pool', hi: 'तरणताल', mr: 'जलतरण तलाव' }, changing: { en: 'Changing Room', hi: 'वस्त्र कक्ष', mr: 'कपडे बदलण्याची खोली' },
  auditorium: { en: 'Auditorium', hi: 'सभागार', mr: 'सभागृह' }, stage: { en: 'Stage', hi: 'मंच', mr: 'रंगमंच' }, projection: { en: 'Projection', hi: 'प्रक्षेपण कक्ष', mr: 'प्रक्षेपण कक्ष' },
  glasshouse: { en: 'Glasshouse', hi: 'कांचघर', mr: 'काचघर' }, lobby: { en: 'Lobby', hi: 'लॉबी', mr: 'प्रवेश कक्ष' }, foyer: { en: 'Foyer', hi: 'प्रवेश कक्ष', mr: 'प्रवेश दालन' },
  corridor: { en: 'Corridor', hi: 'गलियारा', mr: 'मार्गिका' }, stair: { en: 'Stairs', hi: 'सीढ़ियाँ', mr: 'जिना' },
};
export const EXIT = { en: 'EXIT', hi: 'निकास', mr: 'बाहेर जाण्याचा मार्ग' };
export const COUNTER = { en: 'Counter', hi: 'काउंटर', mr: 'खिडकी' };
const DEV = '०१२३४५६७८९', devNum = n => String(n).replace(/\d/g, d => DEV[d]);

// which scripts a board carries, in order, for who owns the building and when the board was painted
export function scriptsFor({ owner = 'municipal', year = 1975 } = {}) {
  if (year < 1947) return ['en', 'mr'];
  if (owner === 'central') return year >= 1968 ? ['mr', 'hi', 'en'] : ['hi', 'en'];
  if (owner === 'private') return ['en', 'mr'];
  return ['mr', 'en'];                                   // state and municipal
}
// the board colours: central offices white on blue, municipal and state cream with brown letters (the town hall's
// own), private black on yellow; an exit sign green
const LOOK = { central: ['#1F3F78', '#F4F1E8'], state: ['#EFE6D2', '#3A2E26'], municipal: ['#EFE6D2', '#3A2E26'], private: ['#F2C641', '#1E1A16'], exit: ['#1E7A46', '#F4F1E8'], bus: ['#C8322A', '#F4F1E8'] };
const FONT = { en: '"Arial Black", Arial, sans-serif', hi: '"Kohinoor Devanagari", "Devanagari Sangam MN", "Noto Sans Devanagari", sans-serif' };
FONT.mr = FONT.hi;

// a board: the lines (one per script, the first one biggest) on a coloured plate; returns a mesh w x h metres
export function board(lines, { look = 'municipal', w = 1.1, h = 0.3, px = 360 } = {}) {
  const [bg, fg] = LOOK[look] || LOOK.municipal, W = Math.round(px * w / h * 0.5) * 2, Hpx = px;
  const tex = canvasTex(W, Hpx, (g, cw, ch) => {
    g.fillStyle = bg; g.fillRect(0, 0, cw, ch); g.strokeStyle = fg; g.globalAlpha = 0.6; g.lineWidth = ch * 0.025; g.strokeRect(ch * 0.04, ch * 0.04, cw - ch * 0.08, ch - ch * 0.08); g.globalAlpha = 1;
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    const n = lines.length, wt = lines.map((_, i) => (i === 0 ? 1.25 : 1)), tot = wt.reduce((a, b) => a + b, 0);
    let y = ch * 0.1;
    lines.forEach(([lang, text], i) => {
      const lh = (ch * 0.8) * wt[i] / tot; let fs = lh * (lang === 'en' ? 0.62 : 0.72);
      g.font = `700 ${fs}px ${FONT[lang]}`; const m = g.measureText(text).width; if (m > cw * 0.9) { fs *= cw * 0.9 / m; g.font = `700 ${fs}px ${FONT[lang]}`; }
      g.fillText(text, cw / 2, y + lh * (lang === 'en' ? 0.52 : 0.56)); y += lh;
    });
  }, false);
  const m = flatPic(w, h, tex); m.userData.sign = lines.map(l => l[1]).join(' / '); m.userData.noCollide = true;
  return m;
}
const say = (label, scripts) => scripts.filter(s => label[s]).map(s => [s, label[s]]);
export const roomLabel = (kind, scripts) => say(LABELS[kind] || { en: kind }, scripts);

// a counter's number over its window: "Counter 3" and "खिडकी ३"
export function counterNumber(n, scripts = ['mr', 'en'], look = 'municipal') {
  return board(scripts.map(s => [s, s === 'en' ? `${COUNTER.en} ${n}` : `${COUNTER[s]} ${devNum(n)}`]), { look, w: 0.7, h: 0.28 });
}

// the token board: red figures on black, set live. -> { mesh, set(token, counter) }
export function tokenBoard(scripts = ['mr', 'en'], { w = 1.2, h = 0.5 } = {}) {
  const W = 768, Hp = 320, c = document.createElement('canvas'); c.width = W; c.height = Hp;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const dev = scripts.find(s => s !== 'en');
  const draw = (tok, ctr) => {
    const g = c.getContext('2d'); g.fillStyle = '#111'; g.fillRect(0, 0, W, Hp); g.strokeStyle = '#555'; g.lineWidth = 10; g.strokeRect(5, 5, W - 10, Hp - 10);
    g.textBaseline = 'middle'; g.fillStyle = '#C9C4B8';
    g.font = `700 34px ${FONT.en}`; g.textAlign = 'center'; g.fillText('TOKEN', W * 0.3, 52); g.fillText(COUNTER.en.toUpperCase(), W * 0.76, 52);
    if (dev) { g.font = `700 30px ${FONT.hi}`; g.fillText(dev === 'hi' ? 'टोकन' : 'टोकन क्र.', W * 0.3, 96); g.fillText(COUNTER[dev], W * 0.76, 96); }
    g.fillStyle = '#FF3B22'; g.shadowColor = '#FF3B22'; g.shadowBlur = 18; g.font = `700 150px "Courier New", monospace`;
    g.fillText(String(tok).padStart(3, '0'), W * 0.3, 216); g.fillText(String(ctr), W * 0.76, 216); g.shadowBlur = 0;
    g.fillStyle = '#FF3B22'; g.font = `700 70px ${FONT.en}`; g.fillText('→', W * 0.56, 216);
    tex.needsUpdate = true; state.token = tok; state.counter = ctr;
  };
  const state = { token: 0, counter: 1 }; draw(0, 1);
  const mesh = flatPic(w, h, tex); mesh.userData.sign = 'token board'; mesh.userData.noCollide = true;
  return { mesh, state, set(tok, ctr = state.counter) { if (tok !== state.token || ctr !== state.counter) draw(tok, ctr); } };
}

// ------------------------------------------------------------------------------------------------- per building
// the town hall's rooms name spaces and no building: known by them
const HALL = { name: { en: 'Town Hall', hi: 'नगर भवन', mr: 'नगर भवन' }, owner: 'municipal', year: 1971 };
const OUTDOOR = new Set(['square', 'street', 'lane', 'yard', 'garden', 'fields']);
export const isIndoor = r => !OUTDOOR.has(r.space) && r.kind !== 'outdoor' && roomKind(r) !== null;
export function buildingOf(o) {
  const u = o.userData;
  if (u.building) return u.building;
  if ((u.rooms || []).some(r => r.space === 'hall_house')) return HALL;
  return { name: { en: 'Building' }, owner: 'municipal', year: 1975 };
}

// the box a portal sits on the edge of, for one of its two rooms (rooms can be several boxes: the L-shaped lobby)
function boxAt(rooms, space, at, tol = 0.6) {
  let best = null, bd = Infinity;
  for (const r of rooms) {
    if (r.space !== space) continue;
    const [x0, , z0, x1, , z1] = r.box, dx = Math.max(x0 - at[0], 0, at[0] - x1), dz = Math.max(z0 - at[2], 0, at[2] - z1), d = Math.hypot(dx, dz);
    if (d < bd) { bd = d; best = r; }
  }
  return bd <= tol ? best : null;
}
// the wall a door is in: which axis it faces along, and which way is into room a ({ axis: 'x'|'z', c, into })
function doorWall(ra, at) {
  const [x0, , z0, x1, , z1] = ra.box, e = [[Math.abs(at[0] - x0), 'x', x0, 1], [Math.abs(at[0] - x1), 'x', x1, -1], [Math.abs(at[2] - z0), 'z', z0, 1], [Math.abs(at[2] - z1), 'z', z1, -1]];
  e.sort((p, q) => p[0] - q[0]); const [, axis, c, into] = e[0]; return { axis, c, into };
}

// the signs a building's rooms call for, as one group in the rooms' own frame. Doors wider than 3 m (a proscenium,
// an arch) are openings, not doors: no label.
export function signsFor(o) {
  const u = o.userData, rooms = u.rooms || [], portals = u.portals || [], B = buildingOf(o), scripts = scriptsFor(B), look = B.owner || 'municipal';
  const g = new THREE.Group(); g.name = 'signs'; g.userData.noCollide = true;
  const byName = Object.fromEntries(rooms.map(r => [r.space, r]));
  let doors = 0, exits = 0;
  for (const q of portals) {
    if (q.w > 3) continue;
    for (const [from, to] of [[q.a, q.b], [q.b, q.a]]) {
      const rf = byName[from], rt = byName[to]; if (!rf || !isIndoor(rf)) continue;     // read from inside a room
      const box = boxAt(rooms, from, q.at); if (!box) continue;
      const out = !rt || !isIndoor(rt), lines = out ? say(EXIT, scripts.slice(0, 2)) : roomLabel(roomKind(rt), scripts.slice(0, 2));
      if (!lines.length) continue;
      const { axis, c, into } = doorWall(box, q.at), m = board(lines, { look: out ? 'exit' : look, w: out ? 0.8 : 1.0, h: out ? 0.24 : 0.28 });
      const top = Math.min(box.box[4] - 0.25, q.at[1] + 1.25);                          // over the door head, under the ceiling
      if (axis === 'x') { m.position.set(c + into * 0.1, top, q.at[2]); m.rotation.y = into > 0 ? Math.PI / 2 : -Math.PI / 2; }
      else { m.position.set(q.at[0], top, c + into * 0.1); m.rotation.y = into > 0 ? 0 : Math.PI; }
      m.userData.door = { from, to }; g.add(m); out ? exits++ : doors++;
    }
  }
  g.userData.count = { doors, exits };
  return g;
}

// ------------------------------------------------------------------------------------------------- the plan
// a building's rooms in world space (cached on o): boxes, floors by height, doors
export function planOf(o) {
  if (o.userData._plan) return o.userData._plan;
  o.updateMatrixWorld(true);
  const M = o.matrixWorld, v = new THREE.Vector3(), rooms = [];
  for (const r of o.userData.rooms || []) {
    if (!isIndoor(r)) continue;
    const [x0, y0, z0, x1, y1, z1] = r.box, bb = new THREE.Box3();
    for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) bb.expandByPoint(v.set(x, y, z).applyMatrix4(M));
    rooms.push({ space: r.space, kind: roomKind(r), min: bb.min, max: bb.max });
  }
  const doors = (o.userData.portals || []).map(q => ({ a: q.a, b: q.b, w: q.w, at: new THREE.Vector3(...q.at).applyMatrix4(M) }));
  return (o.userData._plan = { o, rooms, doors, B: buildingOf(o) });
}
// is p inside one of the plan's rooms? -> that room, else null
export function roomAt(plan, p) {
  let best = null;
  for (const r of plan.rooms) if (p.x >= r.min.x && p.x <= r.max.x && p.z >= r.min.z && p.z <= r.max.z && p.y >= r.min.y - 1 && p.y <= r.max.y)
    if (!best || (r.max.x - r.min.x) * (r.max.z - r.min.z) < (best.max.x - best.min.x) * (best.max.z - best.min.z)) best = r;
  return best;
}
const KIND_FILL = { auditorium: '#E9C9A2', stage: '#D9A980', foyer: '#EFE3C9', lobby: '#EFE3C9', corridor: '#F3EBD8', music_room: '#CFE0C4', dance_room: '#C4D8E0',
  office: '#E3D6EC', counter_hall: '#F1D7A8', waiting: '#EFE3C9', toilet: '#CFE3E8', reading_room: '#D4E4C8' };
// draws the floor he is on, fitted to the canvas; -> the words for the map's heading
export function floorPlan(ctx, W, H, plan, p, yaw = null) {
  const here = roomAt(plan, p), y = here ? here.min.y : p.y, rooms = plan.rooms.filter(r => r.min.y <= y + 1 && r.max.y > y + 0.5);
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const r of rooms) { x0 = Math.min(x0, r.min.x); z0 = Math.min(z0, r.min.z); x1 = Math.max(x1, r.max.x); z1 = Math.max(z1, r.max.z); }
  const pad = 60, s = Math.min((W - 2 * pad) / (x1 - x0), (H - 2 * pad - 30) / (z1 - z0)), ox = (W - (x1 - x0) * s) / 2, oz = (H - (z1 - z0) * s) / 2 + 15;
  const X = x => ox + (x - x0) * s, Z = z => oz + (z - z0) * s;
  ctx.fillStyle = '#E6DCBD'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#D9CDA8'; ctx.fillRect(X(x0) - 8, Z(z0) - 8, (x1 - x0) * s + 16, (z1 - z0) * s + 16);      // the plinth
  for (const r of rooms) { ctx.fillStyle = KIND_FILL[r.kind] || '#EDE4CF'; ctx.fillRect(X(r.min.x), Z(r.min.z), (r.max.x - r.min.x) * s, (r.max.z - r.min.z) * s); }
  if (here) { ctx.fillStyle = 'rgba(232, 96, 60, 0.18)'; ctx.fillRect(X(here.min.x), Z(here.min.z), (here.max.x - here.min.x) * s, (here.max.z - here.min.z) * s); }
  ctx.strokeStyle = '#3A3028'; ctx.lineWidth = 3;
  for (const r of rooms) ctx.strokeRect(X(r.min.x), Z(r.min.z), (r.max.x - r.min.x) * s, (r.max.z - r.min.z) * s);
  // doors: a gap in the wall line, as wide as a door (an opening as wide as its reach)
  for (const d of plan.doors) {
    if (d.at.y < y - 0.5 || d.at.y > y + 3.5) continue;
    const r = rooms.find(q => q.space === d.a || q.space === d.b) ; if (!r) continue;
    const e = [[Math.abs(d.at.x - r.min.x), 'x'], [Math.abs(d.at.x - r.max.x), 'x'], [Math.abs(d.at.z - r.min.z), 'z'], [Math.abs(d.at.z - r.max.z), 'z']].sort((a, b) => a[0] - b[0])[0][1];
    const half = (d.w > 3 ? d.w * 0.8 : 0.7) * s, cx = X(d.at.x), cz = Z(d.at.z);
    ctx.fillStyle = '#F6EFDD';
    if (e === 'x') ctx.fillRect(cx - 4, cz - half, 8, half * 2); else ctx.fillRect(cx - half, cz - 4, half * 2, 8);
  }
  // names: each space once, in its biggest box, the board's own scripts (Devanagari over English)
  const scripts = scriptsFor(plan.B), seen = new Set();
  for (const r of [...rooms].sort((a, b) => (b.max.x - b.min.x) * (b.max.z - b.min.z) - (a.max.x - a.min.x) * (a.max.z - a.min.z))) {
    if (seen.has(r.space)) continue; seen.add(r.space);
    const w = (r.max.x - r.min.x) * s, h = (r.max.z - r.min.z) * s; if (w < 50 || h < 22) continue;
    const L = LABELS[r.kind] || { en: r.space }, cx = X((r.min.x + r.max.x) / 2), cz = Z((r.min.z + r.max.z) / 2), dev = scripts.find(q => q !== 'en' && L[q]);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#3A3028';
    const fit = (t, f, px) => { ctx.font = `700 ${px}px ${f}`; const m = ctx.measureText(t).width; if (m > w - 8) ctx.font = `700 ${px * (w - 8) / m}px ${f}`; };
    if (dev && h > 44) { fit(L[dev], FONT.hi, 20); ctx.fillText(L[dev], cx, cz - 11); fit(L.en, 'Arial, sans-serif', 17); ctx.fillText(L.en, cx, cz + 12); }
    else { fit(L.en, 'Arial, sans-serif', 16); ctx.fillText(L.en, cx, cz); }
  }
  // him
  ctx.fillStyle = '#E8603C'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(X(p.x), Z(p.z), 9, 0, 7); ctx.fill(); ctx.stroke();
  if (yaw != null) { ctx.beginPath(); ctx.moveTo(X(p.x) + Math.sin(yaw) * 20, Z(p.z) + Math.cos(yaw) * 20); ctx.lineTo(X(p.x) + Math.sin(yaw + 0.5) * 9, Z(p.z) + Math.cos(yaw + 0.5) * 9); ctx.lineTo(X(p.x) + Math.sin(yaw - 0.5) * 9, Z(p.z) + Math.cos(yaw - 0.5) * 9); ctx.fill(); }
  // scale bar, 5 m
  ctx.fillStyle = '#3A3028'; ctx.fillRect(24, H - 30, 5 * s, 4); ctx.font = '600 14px Arial'; ctx.textAlign = 'left'; ctx.fillText('5 m', 24, H - 42);
  const nm = plan.B.name || {}, dn = scripts.find(q => q !== 'en' && nm[q]);
  return `${dn ? nm[dn] + ' · ' : ''}${nm.en || 'building'}${here ? ' · ' + (LABELS[here.kind]?.en || here.space).toLowerCase() : ''}`;
}
