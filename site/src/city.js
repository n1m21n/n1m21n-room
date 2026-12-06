// The city: one walkable gali (a narrow Indian mixed-use lane), riso-ink, south of the house (portal). Exteriors only.
// Layout (plan view, x across, z along; he enters at the south mouth facing north):
//   north end z 24.4: painted end wall, peepal tree on its platform (chabutra), bench, pigeons, a sleeping dog
//   west row (facades x 14.6): house | PAPER + PIGMENT (art shop) | tailor | xerox | CHAI (cafe) | kirana
//   east row (facades x 21.4): house | shutter | VINYL & TAPES (record shop) | mobile repair | house | paan kiosk
//   overhead: poles, tangled wires, bunting, string lights, laundry, sodium bracket lamps
//   south mouth z 52.2: bollards, a cross street with autos passing
// Facades are canvas textures (plaster, stains, grilles, shutters, signboards; a second canvas holds the lit windows for
// night). Static pieces are merged per colour so the whole lane is a few dozen draws. People, dogs, a cat and pigeons live.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mesh, toon, shared, WIND } from './look.js';
import { batch } from './batch.js';
import { PAL, skyTex } from './textures.js';
import { istNow } from './routine.js';
import { loadCrowdBase, genPerson, makePerson } from './crowd.js';

export const CITY = { x: 18, z: 40, w: 36, d: 32 };
const X0 = CITY.x - CITY.w / 2, X1 = CITY.x + CITY.w / 2;
const Z0 = CITY.z - CITY.d / 2, Z1 = CITY.z + CITY.d / 2;
export const CITY_ENTRY = { x: CITY.x, z: CITY.z + 8.5, heading: Math.PI };

const LX = CITY.x;                 // lane centre line
const WX = 14.6, EX = 21.4;        // facade lines, west and east (lane 6.8 m)
const NZ = 24.4, SZ = 52.2;        // end wall, south mouth
const GF = 3.2, FH = 3.0;          // ground-floor and upper-floor heights (m)
const DEPTH = 5;                   // building depth behind the facade

function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const tone = (hex, k) => { const c = new THREE.Color(hex); return '#' + (k < 0 ? c.lerp(new THREE.Color(PAL.deep), -k) : c.lerp(new THREE.Color('#ffffff'), k)).getHexString(); };
function cnvTex(w, h, draw, repeat = false) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const ink = (g, w) => { g.strokeStyle = PAL.ink; g.lineWidth = w; g.lineJoin = 'round'; g.lineCap = 'round'; };
function fitText(g, txt, maxW, px, font = 'bold') {
  let s = px; do { g.font = `${font} ${s}px "Arial Black", Arial, sans-serif`; s -= 2; } while (g.measureText(txt).width > maxW && s > 8);
}

// ---------------------------------------------------------------- the buildings (data: tune here)
// ground: 'shop' (open front, goods inside) | 'shutter' (rolled-down metal) | 'door' (a house entrance)
const ROW = {
  west: [
    { z0: 24.4, z1: 29.4, floors: 3, col: '#D4CEF0', ground: 'door', balc: [2], tank: 1 },
    { z0: 29.4, z1: 34.2, floors: 2, col: '#F1E6B2', ground: 'shop', sign: ['PAPER + PIGMENT', PAL.teal, PAL.ink], venue: 'art shop', goods: ['#FF2E4A', '#F6E27A', '#2E3BDB', '#E0368F', '#3FC1B0'] },
    { z0: 34.2, z1: 37.6, floors: 4, col: '#F4C9B8', ground: 'shutter', sign: ['TAILOR MASTER', PAL.red, PAL.white], balc: [1, 3], ac: [2], tank: 2 },
    { z0: 37.6, z1: 41.8, floors: 3, col: '#C6E6DE', ground: 'shop', sign: ['XEROX · PRINTS', PAL.blue, PAL.white], goods: [PAL.white, PAL.paper, '#B8B5F0'], ac: [1] },
    { z0: 41.8, z1: 47.0, floors: 3, col: PAL.paper, ground: 'shop', sign: ['CHAI', '#F6E27A', PAL.ink], venue: 'cafe', goods: ['#C8553D', '#F2643A', '#F6E27A'], balc: [2], tank: 1 },
    { z0: 47.0, z1: 52.2, floors: 4, col: '#F7C79A', ground: 'shutter', sign: ['KIRANA STORE', PAL.green, PAL.white], balc: [2], ac: [1, 3], tank: 2 },
  ],
  east: [
    { z0: 24.4, z1: 30.0, floors: 4, col: '#EFE59A', ground: 'door', balc: [1, 2], ac: [3], tank: 2 },
    { z0: 30.0, z1: 33.4, floors: 3, col: '#BFD0F4', ground: 'shutter', ac: [2], tank: 1 },
    { z0: 33.4, z1: 39.0, floors: 3, col: '#F2BFD6', ground: 'shop', sign: ['VINYL & TAPES', PAL.mag, PAL.white], venue: 'record shop', goods: [PAL.ink, PAL.mag, '#F6E27A', PAL.blue, PAL.teal], balc: [1] },
    { z0: 39.0, z1: 43.0, floors: 2, col: '#A9E0D2', ground: 'shop', sign: ['MOBILE REPAIR', PAL.orange, PAL.white], goods: [PAL.ink, PAL.blue, PAL.red] },
    { z0: 43.0, z1: 47.4, floors: 3, col: '#D9C9F2', ground: 'door', balc: [2], ac: [1], tank: 1 },
    { z0: 47.4, z1: 52.2, floors: 4, col: PAL.paper, ground: 'shutter', ac: [2], balc: [3], tank: 2 },
  ],
};
const FRAMES = [PAL.teal, PAL.blue, PAL.green, PAL.mag, '#7FA6FF', PAL.orange];

// ---------------------------------------------------------------- facade canvases
const PPM = 52;                    // canvas pixels per metre
function facadeTex(b, r) {
  const W = Math.round(b.w * PPM), H = Math.round(b.h * PPM);
  const Y = m => H - m * PPM, X = m => m * PPM;
  const nightCv = document.createElement('canvas'); nightCv.width = W; nightCv.height = H;
  const n = nightCv.getContext('2d');
  const frame = FRAMES[Math.floor(r() * FRAMES.length)];
  const day = cnvTex(W, H, g => {
    g.fillStyle = b.col; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 70; i++) {                                   // plaster: patches, peel, damp
      g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(20,11,82,0.07)';
      g.beginPath(); g.ellipse(r() * W, r() * H, 8 + r() * 40, 5 + r() * 22, r() * 3, 0, Math.PI * 2); g.fill();
    }
    let gr = g.createLinearGradient(0, H, 0, Y(1.3));                // splash grime at the foot
    gr.addColorStop(0, 'rgba(20,11,82,0.32)'); gr.addColorStop(1, 'rgba(20,11,82,0)');
    g.fillStyle = gr; g.fillRect(0, Y(1.3), W, X(1.3));
    // upper floors
    for (let f = 1; f < b.floors; f++) {
      const y0 = GF + (f - 1) * FH, door = b.balc?.includes(f);
      g.fillStyle = tone(b.col, -0.18); g.fillRect(0, Y(y0 + 0.16), W, X(0.24));
      ink(g, 3); g.beginPath(); g.moveTo(0, Y(y0 + 0.16)); g.lineTo(W, Y(y0 + 0.16)); g.moveTo(0, Y(y0 - 0.08)); g.lineTo(W, Y(y0 - 0.08)); g.stroke();
      const nW = Math.max(1, Math.round(b.w / 1.9));
      for (let i = 0; i < nW; i++) {
        const cx = (i + 0.5) * b.w / nW, ww = Math.min(1.0, b.w / nW * 0.55);
        const isDoor = door && i === Math.floor(nW / 2);
        const yb = isDoor ? y0 + 0.2 : y0 + 0.95, yt = y0 + 2.3, x0 = cx - ww / 2;
        const st = g.createLinearGradient(0, Y(yb), 0, Y(yb - 1.3));    // rain streak under the sill
        st.addColorStop(0, 'rgba(20,11,82,0.18)'); st.addColorStop(1, 'rgba(20,11,82,0)');
        g.fillStyle = st; g.fillRect(X(x0 + 0.1), Y(yb), X(ww - 0.2), X(1.3));
        g.fillStyle = frame; g.fillRect(X(x0 - 0.07), Y(yt + 0.07), X(ww + 0.14), X(yt - yb + 0.14));
        g.fillStyle = '#211560'; g.fillRect(X(x0), Y(yt), X(ww), X(yt - yb));
        const lit = r() < 0.6;
        if (lit) {
          n.fillStyle = r() < 0.75 ? '#FFD27A' : '#9AD6FA'; n.fillRect(X(x0), Y(yt), X(ww), X(yt - yb));
          if (r() < 0.6) { n.fillStyle = r() < 0.5 ? '#F2643A' : '#E0368F'; n.fillRect(X(x0), Y(yt), X(ww * (0.3 + r() * 0.3)), X(yt - yb)); }   // curtain
        }
        for (const c of [g, n]) {                                     // grille: bars, rail, a half-sun at the head
          ink(c, 2); c.beginPath();
          for (let x = x0 + 0.11; x < x0 + ww; x += 0.11) { c.moveTo(X(x), Y(yt)); c.lineTo(X(x), Y(yb)); }
          c.moveTo(X(x0), Y((yb + yt) / 2)); c.lineTo(X(x0 + ww), Y((yb + yt) / 2)); c.stroke();
          c.beginPath(); c.arc(X(cx), Y(yt), X(ww * 0.32), 0, Math.PI); c.stroke();
          if (c === n && !lit) continue;
          ink(c, 4); c.strokeRect(X(x0), Y(yt), X(ww), X(yt - yb));
        }
        g.fillStyle = tone(b.col, -0.25); g.fillRect(X(x0 - 0.2), Y(yt + 0.28), X(ww + 0.4), X(0.14));   // chajja (sunshade)
        ink(g, 3); g.strokeRect(X(x0 - 0.2), Y(yt + 0.28), X(ww + 0.4), X(0.14));
      }
    }
    // parapet with a jali band
    const top = GF + (b.floors - 1) * FH;
    g.fillStyle = tone(b.col, 0.25); g.fillRect(0, 0, W, Y(top));
    ink(g, 4); g.beginPath(); g.moveTo(0, Y(top)); g.lineTo(W, Y(top)); g.stroke();
    g.fillStyle = tone(b.col, -0.35);
    for (let x = 0.15; x < b.w - 0.2; x += 0.22) g.fillRect(X(x), Y(top + 0.55), X(0.1), X(0.22));
    // ground floor
    const o0 = 0.3, o1 = b.w - 0.3, oh = 2.6;
    if (b.ground === 'shutter') {
      g.fillStyle = '#9AA0C8'; g.fillRect(X(o0), Y(oh), X(o1 - o0), X(oh));
      g.strokeStyle = '#6C72A0'; g.lineWidth = 2;
      for (let y = 0.07; y < oh; y += 0.07) { g.beginPath(); g.moveTo(X(o0), Y(y)); g.lineTo(X(o1), Y(y)); g.stroke(); }
      g.fillStyle = '#5A5F8C'; g.fillRect(X(o0), Y(0.18), X(o1 - o0), X(0.18));
      g.fillStyle = PAL.ink; g.fillRect(X(b.w / 2 - 0.06), Y(0.3), X(0.12), X(0.16));               // padlock
      for (let k = 0; k < 2; k++) {                                     // pasted posters
        const px = o0 + 0.2 + r() * (o1 - o0 - 1.0), py = 0.7 + r() * 0.9;
        g.fillStyle = [PAL.spiral, PAL.mag, PAL.white, PAL.orange][Math.floor(r() * 4)]; g.fillRect(X(px), Y(py + 0.8), X(0.6), X(0.8));
        g.fillStyle = PAL.ink; for (let l = 0; l < 4; l++) g.fillRect(X(px + 0.08), Y(py + 0.68 - l * 0.16), X(0.44 - (l % 2) * 0.15), X(0.05));
        ink(g, 2); g.strokeRect(X(px), Y(py + 0.8), X(0.6), X(0.8));
      }
      g.strokeStyle = r() < 0.5 ? PAL.mag : PAL.blue; g.lineWidth = 6;   // a tag
      g.beginPath(); const gx = o0 + 0.4 + r() * (o1 - o0 - 1.6);
      for (let k = 0; k <= 12; k++) g.lineTo(X(gx + k * 0.1), Y(0.55 + Math.sin(k * 1.7) * 0.18 + (k % 3) * 0.05)); g.stroke();
      ink(g, 4); g.strokeRect(X(o0), Y(oh), X(o1 - o0), X(oh));
    } else if (b.ground === 'shop') {
      g.fillStyle = '#241A4A'; g.fillRect(X(o0), Y(oh), X(o1 - o0), X(oh));
      n.fillStyle = '#FFC96B'; n.fillRect(X(o0), Y(oh), X(o1 - o0), X(oh));
      for (const c of [g, n]) {
        for (const sy of [0.95, 1.55, 2.15]) {
          c.fillStyle = c === g ? '#3A2A6A' : '#C8553D'; c.fillRect(X(o0), Y(sy), X(o1 - o0), X(0.05));
          for (let x = o0 + 0.08 + r() * 0.1; x < o1 - 0.35;) {          // goods by shop: jars, sleeves, reams, boxes
            const col = b.goods[Math.floor(r() * b.goods.length)], kind = b.sign[0];
            let gw, gh;
            if (kind === 'CHAI') { gw = 0.2; gh = 0.26; c.fillStyle = '#9AD6FA'; c.fillRect(X(x), Y(sy + gh), X(gw), X(gh));
              c.fillStyle = col; c.fillRect(X(x + 0.02), Y(sy + gh * 0.6), X(gw - 0.04), X(gh * 0.6)); c.fillStyle = PAL.red; c.fillRect(X(x - 0.01), Y(sy + gh + 0.04), X(gw + 0.02), X(0.05)); }
            else if (kind.startsWith('VINYL')) { gw = 0.3; gh = 0.3; c.save(); c.translate(X(x + 0.15), Y(sy + 0.15)); c.rotate((r() - 0.5) * 0.3); c.fillStyle = col; c.fillRect(-X(0.14), -X(0.14), X(0.28), X(0.28));
              c.fillStyle = PAL.ink; c.beginPath(); c.arc(0, 0, X(0.07), 0, 7); c.fill(); c.restore(); }
            else if (kind.startsWith('XEROX') || kind.startsWith('PAPER')) { gw = 0.32 + r() * 0.1; gh = 0.08 + Math.floor(r() * 3) * 0.07;
              for (let k = 0; k < gh / 0.035; k++) { c.fillStyle = k % 2 ? col : tone(col, -0.1); c.fillRect(X(x), Y(sy + 0.035 * (k + 1)), X(gw), X(0.035)); } }
            else { gw = 0.12 + r() * 0.18; gh = 0.1 + r() * 0.22; c.fillStyle = col; c.fillRect(X(x), Y(sy + gh), X(gw), X(gh)); }
            ink(c, 2); c.strokeRect(X(x), Y(sy + gh), X(gw), X(gh));
            x += gw + 0.04 + r() * 0.12;
          }
        }
        c.fillStyle = tone(b.col, -0.3); c.fillRect(X(o0), Y(0.85), X(o1 - o0), X(0.85));   // counter
        ink(c, 3); c.strokeRect(X(o0), Y(0.85), X(o1 - o0), X(0.85));
        ink(c, 4); c.strokeRect(X(o0), Y(oh), X(o1 - o0), X(oh));
      }
    } else {
      const dx = b.w / 2 - 0.55;
      g.fillStyle = PAL.wood; g.fillRect(X(dx), Y(2.3), X(1.1), X(2.3));
      g.fillStyle = tone(PAL.wood, -0.2); g.fillRect(X(dx + 0.12), Y(2.1), X(0.36), X(0.8)); g.fillRect(X(dx + 0.62), Y(2.1), X(0.36), X(0.8));
      g.fillRect(X(dx + 0.12), Y(1.1), X(0.36), X(0.8)); g.fillRect(X(dx + 0.62), Y(1.1), X(0.36), X(0.8));
      ink(g, 4); g.strokeRect(X(dx), Y(2.3), X(1.1), X(2.3)); g.beginPath(); g.moveTo(X(b.w / 2), Y(2.3)); g.lineTo(X(b.w / 2), 0 + Y(0)); g.stroke();
      g.fillStyle = PAL.spiral; g.fillRect(X(dx + 0.15), Y(2.55), X(0.8), X(0.2)); ink(g, 2); g.strokeRect(X(dx + 0.15), Y(2.55), X(0.8), X(0.2));   // name plate
      g.fillStyle = PAL.mag; for (let k = 0; k < 9; k++) { g.beginPath(); g.arc(X(dx + 0.06 + k * 0.125), Y(2.42), 4, 0, 7); g.fill(); }   // toran over the door
      g.fillStyle = '#B9BCD6'; g.fillRect(X(dx - 0.75), Y(1.9), X(0.4), X(0.5)); ink(g, 2); g.strokeRect(X(dx - 0.75), Y(1.9), X(0.4), X(0.5));   // meter box
      g.beginPath(); g.arc(X(dx - 0.55), Y(1.65), 6, 0, 7); g.stroke();
      const wx = dx + 1.5;
      if (wx + 0.8 < b.w) { g.fillStyle = frame; g.fillRect(X(wx), Y(2.0), X(0.8), X(1.0)); g.fillStyle = '#211560'; g.fillRect(X(wx + 0.06), Y(1.94), X(0.68), X(0.88));
        n.fillStyle = '#FFD27A'; n.fillRect(X(wx + 0.06), Y(1.94), X(0.68), X(0.88));
        for (const c of [g, n]) { ink(c, 2); c.beginPath(); for (let x = wx + 0.15; x < wx + 0.75; x += 0.1) { c.moveTo(X(x), Y(1.94)); c.lineTo(X(x), Y(1.06)); } c.stroke(); } }
    }
    if (b.sign) {                                                         // flex signboard over the opening
      const [txt, bg, fg] = b.sign;
      g.fillStyle = bg; g.fillRect(X(o0 - 0.05), Y(oh + 0.55), X(o1 - o0 + 0.1), X(0.5));
      ink(g, 4); g.strokeRect(X(o0 - 0.05), Y(oh + 0.55), X(o1 - o0 + 0.1), X(0.5));
      fitText(g, txt, X(o1 - o0 - 0.4), Math.round(X(0.34)));
      g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, X(b.w / 2), Y(oh + 0.3));
      g.fillStyle = fg; for (const sx of [o0 + 0.12, o1 - 0.12]) { g.beginPath(); g.arc(X(sx), Y(oh + 0.3), 5, 0, 7); g.fill(); }
    }
    g.strokeStyle = '#7C80A8'; g.lineWidth = 7;                           // drain pipe down one edge
    const pxp = X(b.w - 0.12); g.beginPath(); g.moveTo(pxp, 0); g.lineTo(pxp, H); g.stroke();
    ink(g, 2); for (let y = 0.8; y < b.h; y += 1.5) g.strokeRect(pxp - 6, Y(y), 12, 5);
    ink(g, 5); g.strokeRect(1, 1, W - 2, H - 2);
  });
  const night = new THREE.CanvasTexture(nightCv); night.colorSpace = THREE.SRGBColorSpace;
  return { day, night };
}

function groundTex() {                       // pressed-concrete pavers, worn: random tones, chips, cracks, stains
  const r = mulberry(77);
  return cnvTex(512, 512, (g, w, h) => {
    g.fillStyle = '#5E5A78'; g.fillRect(0, 0, w, h);
    const tw = 64, th = 32;
    for (let row = 0; row < h / th; row++) for (let c = -1; c < w / tw + 1; c++) {
      const x = c * tw + (row % 2) * tw / 2, y = row * th, k = r();
      g.fillStyle = k < 0.33 ? '#C9C2D8' : k < 0.66 ? '#BDB6CF' : '#D3CCDF';
      g.fillRect(x + 2, y + 2, tw - 4, th - 4);
      if (r() < 0.15) { g.fillStyle = 'rgba(20,11,82,0.18)'; g.fillRect(x + 2 + r() * 30, y + 2, 14 + r() * 20, th - 4); }
    }
    ink(g, 2); g.globalAlpha = 0.6;
    for (let i = 0; i < 10; i++) { let x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 40; y += (r() - 0.5) * 40; g.lineTo(x, y); } g.stroke(); }
    g.globalAlpha = 1;
    for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(20,11,82,0.12)'; g.beginPath(); g.ellipse(r() * w, r() * h, 20 + r() * 40, 10 + r() * 20, r() * 3, 0, 7); g.fill(); }
  }, true);
}
function wallTex() {                          // north end wall: exposed brick with a riso mural of a sun and a swirl
  return cnvTex(1024, 256, (g, w, h) => {
    g.fillStyle = '#C8553D'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) for (let x = -(y / 16 % 2) * 20; x < w; x += 40) { g.fillStyle = (x * 7 + y) % 3 ? '#B5492F' : '#D86A4B'; g.fillRect(x + 2, y + 2, 36, 12); }
    g.fillStyle = PAL.blue; g.fillRect(160, 30, 700, 200);
    g.fillStyle = PAL.spiral; g.beginPath(); g.arc(330, 130, 70, 0, 7); g.fill();
    ink(g, 6); g.stroke();
    for (let i = 0; i < 12; i++) { const a = i / 12 * 7; g.beginPath(); g.moveTo(330 + Math.cos(a) * 85, 130 + Math.sin(a) * 85); g.lineTo(330 + Math.cos(a) * 110, 130 + Math.sin(a) * 110); g.stroke(); }
    g.strokeStyle = PAL.mag; g.lineWidth = 10; g.beginPath();
    for (let i = 0; i <= 200; i++) { const t = i / 200, a = t * 4 * 7, rr = t * 80; g.lineTo(640 + Math.cos(a) * rr, 130 + Math.sin(a) * rr); } g.stroke();
    ink(g, 6); g.strokeRect(160, 30, 700, 200);
    g.fillStyle = PAL.white; g.font = 'bold 34px "Arial Black", Arial'; g.textAlign = 'center'; g.fillText('GALI No. 4', 512, 222);
  });
}
function backdropTex() {                       // across the cross street: a painted shop row
  const r = mulberry(31);
  return cnvTex(1024, 256, (g, w, h) => {
    g.fillStyle = PAL.lav; g.fillRect(0, 0, w, h);
    let x = 0;
    while (x < w) {
      const bw = 70 + r() * 90, bh = 120 + r() * 130;
      g.fillStyle = ['#F4C9B8', '#EFE59A', '#C6E6DE', '#D4CEF0', '#F7C79A', PAL.paper][Math.floor(r() * 6)];
      g.fillRect(x, h - bh, bw, bh); ink(g, 4); g.strokeRect(x, h - bh, bw, bh);
      g.fillStyle = '#241A4A'; for (let y = h - bh + 16; y < h - 70; y += 36) for (let k = 10; k < bw - 20; k += 28) g.fillRect(x + k, y, 16, 20);
      g.fillStyle = [PAL.mag, PAL.teal, PAL.orange, PAL.blue][Math.floor(r() * 4)]; g.fillRect(x + 6, h - 60, bw - 12, 16);
      g.fillStyle = '#9AA0C8'; g.fillRect(x + 8, h - 42, bw - 16, 42);
      x += bw;
    }
  });
}
function bladeTex(kind) {                      // the hanging shop signs: an icon in a roundel
  return cnvTex(128, 128, g => {
    g.fillStyle = kind === 'chai' ? '#F6E27A' : kind === 'vinyl' ? PAL.mag : PAL.teal; g.fillRect(0, 0, 128, 128);
    ink(g, 6); g.strokeRect(3, 3, 122, 122);
    if (kind === 'chai') {                     // a kulhad with steam
      g.fillStyle = PAL.wood; g.beginPath(); g.moveTo(36, 50); g.lineTo(92, 50); g.lineTo(82, 104); g.lineTo(46, 104); g.closePath(); g.fill(); g.stroke();
      g.beginPath(); for (const sx of [52, 66, 80]) { g.moveTo(sx, 42); g.bezierCurveTo(sx - 8, 32, sx + 8, 26, sx, 16); } g.stroke();
    } else if (kind === 'vinyl') {
      g.fillStyle = PAL.ink; g.beginPath(); g.arc(64, 64, 44, 0, 7); g.fill();
      g.fillStyle = '#F6E27A'; g.beginPath(); g.arc(64, 64, 14, 0, 7); g.fill();
      g.strokeStyle = '#3A2A6A'; g.lineWidth = 2; for (const rr of [24, 30, 36]) { g.beginPath(); g.arc(64, 64, rr, 0, 7); g.stroke(); }
    } else {                                   // a brush over a pigment blot
      g.fillStyle = PAL.red; g.beginPath(); g.ellipse(58, 76, 34, 22, -0.3, 0, 7); g.fill(); g.stroke();
      g.fillStyle = PAL.wood; g.save(); g.translate(64, 60); g.rotate(-0.8); g.fillRect(-6, -50, 12, 70); g.strokeRect(-6, -50, 12, 70);
      g.fillStyle = PAL.ink; g.fillRect(-8, 20, 16, 20); g.restore();
    }
  });
}

// ---------------------------------------------------------------- characters
function limb(parent, x, y, z) { const p = new THREE.Group(); p.position.set(x, y, z); parent.add(p); return p; }
function seg(parent, len, r0, r1, col, inkW = 0.007) { const m = mesh(new THREE.CylinderGeometry(r0, r1, len, 8), col, { mat: 'hair', ink: inkW }); m.position.y = -len / 2; parent.add(m); return m; }

// street dog built facing +z: { g, body, legs[4] (FL, FR, BL, BR), head, tail }
function dog(col, patch) {
  const g = new THREE.Group(), body = limb(g, 0, 0.36, 0);
  const torso = mesh(new THREE.CapsuleGeometry(0.11, 0.36, 4, 10), col, { mat: 'hair', ink: 0.008 }); torso.rotation.x = Math.PI / 2; torso.scale.set(0.85, 1, 1); body.add(torso);
  const belly = mesh(new THREE.SphereGeometry(0.09, 10, 8), patch, { mat: 'hair', ink: 0.005 }); belly.position.set(0, -0.04, 0.16); belly.scale.set(0.9, 0.9, 1.1); body.add(belly);
  const legs = [];
  for (const [x, z] of [[-0.07, 0.19], [0.07, 0.19], [-0.07, -0.19], [0.07, -0.19]]) { const l = limb(body, x, -0.02, z); seg(l, 0.34, 0.032, 0.026, col, 0.005); legs.push(l); }
  const head = limb(body, 0, 0.1, 0.3);
  const hd = mesh(new THREE.SphereGeometry(0.095, 12, 10), col, { mat: 'hair', ink: 0.007 }); head.add(hd);
  const sn = mesh(new THREE.BoxGeometry(0.07, 0.065, 0.12), patch, { mat: 'hair', ink: 0.005 }); sn.position.set(0, -0.025, 0.1); head.add(sn);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 5), toon(PAL.ink, { unlit: true })); nose.position.set(0, -0.005, 0.165); head.add(nose);
  for (const sx of [-1, 1]) {
    const ear = mesh(new THREE.ConeGeometry(0.035, 0.09, 4), tone(col, -0.2), { mat: 'hair', ink: 0.004 }); ear.position.set(sx * 0.06, 0.09, -0.02); ear.rotation.z = -sx * 0.35; head.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 5), toon(PAL.ink, { unlit: true })); eye.position.set(sx * 0.04, 0.03, 0.08); head.add(eye);
  }
  const tail = limb(body, 0, 0.06, -0.28); seg(tail, 0.24, 0.022, 0.012, col, 0.004); tail.rotation.x = -2.3;
  return { g, body, legs, head, tail };
}

// ---------------------------------------------------------------- build
// embed: { phase() } when the lane stands inside the open world (open/main.js): no sky dome, backdrop, outer walls or
// cross-street traffic of its own, the mouth open between its bollards, always shown, the world's own day and night
export function buildCity({ solid, embed = null }) {
  const g = new THREE.Group(); g.name = 'city lane';
  const r = mulberry(4207);
  const buckets = new Map(), laundryLines = [];
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), SC = new THREE.Vector3();
  // static piece: transformed into lane space and merged with everything else of the same look
  function put(geo, col, x, y, z, { rx = 0, ry = 0, rz = 0, s = null, ink: inkW = 0.012, mat = null, matAxis = 'x', shade = 0.5, unlit = false } = {}) {
    M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), s ? SC.set(...s) : SC.set(1, 1, 1));
    geo.applyMatrix4(M);
    const key = [col, inkW, mat, matAxis, shade, unlit].join('|');
    if (!buckets.has(key)) buckets.set(key, { col, inkW, mat, matAxis, shade, unlit, list: [] });
    buckets.get(key).list.push(geo);
  }
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const cyl = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n);
  const flat = (geo, y = 0.004) => geo.rotateX(-Math.PI / 2).translate(0, y, 0);

  // ---- ground: the lane, the cross street, the drains
  const laneLen = SZ + 3.8 - NZ;
  const gGeo = new THREE.PlaneGeometry(EX - WX + 0.6, laneLen);
  const uv = gGeo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (EX - WX + 0.6) / 2.4, uv.getY(i) * laneLen / 2.4);
  const ground = new THREE.Mesh(gGeo, toon('#ffffff', { mat: 'paving', map: groundTex(), shade: 0.25 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(LX, 0.002, NZ + laneLen / 2); ground.userData.floor = true; ground.userData.phys = 'none';
  g.add(ground);
  const under = new THREE.Mesh(new THREE.PlaneGeometry(CITY.w + 24, CITY.d + 24), toon('#4A4566', { mat: 'asphalt', shade: 0.2 }));
  under.rotation.x = -Math.PI / 2; under.position.set(CITY.x, -0.004, CITY.z); under.userData.floor = true; under.userData.phys = 'none'; g.add(under);
  put(flat(new THREE.PlaneGeometry(40, 3.2)), '#2A2935', LX, 0.003, 54.2, { mat: 'asphalt', ink: false, shade: 0.2 });           // cross street asphalt
  for (let x = -2; x < 38; x += 2.4) put(flat(new THREE.PlaneGeometry(1.2, 0.12)), PAL.paper, x, 0.006, 54.2, { mat: 'paint', ink: false, unlit: true });
  for (const [fx, sx] of [[WX, 1], [EX, -1]]) {                                // open drain along each foot, slabbed over in places
    const cx = fx + sx * 0.22;
    put(flat(new THREE.PlaneGeometry(0.4, SZ - NZ)), '#1A1438', cx, 0.005, (NZ + SZ) / 2, { mat: 'paint', ink: false, unlit: true });
    for (let z = NZ + 0.3; z < SZ - 0.5; z += 0.62) {
      if (r() < 0.22) continue;
      put(box(0.46, 0.05, 0.56), '#A9A3C2', cx, 0.025, z + 0.28, { mat: 'concrete', ink: 0.006, shade: 0.4 });
    }
    solid(Math.min(fx, cx + sx * 0.25), NZ, Math.max(fx, cx + sx * 0.25), SZ);   // the drain strip is not walked on
  }
  for (let k = 0; k < 2; k++) {                                                   // cast-iron grate across the lane
    const gz = 37.0 + k * 9.5;
    put(box(EX - WX - 0.8, 0.02, 0.45), '#2A2440', LX, 0.012, gz, { mat: 'concrete', ink: 0.005, shade: 0.3 });
    for (let x = WX + 0.6; x < EX - 0.5; x += 0.12) put(box(0.04, 0.025, 0.45), '#5A5480', x, 0.022, gz, { mat: 'steel', ink: false });
  }
  put(flat(new THREE.CircleGeometry(0.38, 20), 0.008), '#3A3458', 19.6, 0.008, 33.1, { mat: 'steel', ink: 0.006 });             // manhole
  put(flat(new THREE.RingGeometry(0.2, 0.26, 20), 0.01), '#7C80A8', 19.6, 0.01, 33.1, { mat: 'steel', ink: false });
  for (const [px, pz, a, b] of [[16.6, 40.4, 0.9, 0.45], [19.3, 46.8, 0.6, 0.35], [17.4, 34.6, 0.5, 0.28]]) {    // puddles, with a sky glint
    put(flat(new THREE.CircleGeometry(1, 20), 0.007), '#5A6BD8', px, 0.007, pz, { mat: 'water', s: [a, 1, b], ink: false, unlit: true });
    put(flat(new THREE.CircleGeometry(1, 12), 0.009), '#B6E3FB', px + a * 0.25, 0.009, pz - b * 0.2, { mat: 'water', s: [a * 0.3, 1, b * 0.18], ink: false, unlit: true });
  }

  // ---- the two rows of buildings
  const facades = [], VENUES = [];
  for (const side of ['west', 'east']) {
    const sx = side === 'west' ? 1 : -1;                    // +x is "toward the lane" for the west row
    for (const b of ROW[side]) {
      b.w = b.z1 - b.z0; b.h = GF + (b.floors - 1) * FH + 0.9;
      const fx = (side === 'west' ? WX : EX) - sx * r() * 0.18;       // facades step in and out a little
      const cz = (b.z0 + b.z1) / 2, bx = fx - sx * DEPTH / 2;
      put(box(DEPTH, b.h, b.w), tone(b.col, -0.05), bx, b.h / 2, cz, { ink: 0.016, mat: 'plaster', matAxis: 'y' });
      solid(Math.min(fx, fx - sx * DEPTH), b.z0, Math.max(fx, fx - sx * DEPTH), b.z1);
      const tex = facadeTex(b, r);
      const ry = side === 'west' ? Math.PI / 2 : -Math.PI / 2;
      const fm = new THREE.Mesh(new THREE.PlaneGeometry(b.w, b.h), toon('#ffffff', { mat: 'plaster', map: tex.day, shade: 0.35 }));
      fm.position.set(fx + sx * 0.012, b.h / 2, cz); fm.rotation.y = ry; fm.userData.phys = 'none'; g.add(fm);
      const nm = new THREE.Mesh(new THREE.PlaneGeometry(b.w, b.h), new THREE.MeshBasicMaterial({ map: tex.night, transparent: true, depthWrite: false }));
      nm.position.set(fx + sx * 0.02, b.h / 2, cz); nm.rotation.y = ry; nm.visible = false; nm.userData.phys = 'none'; g.add(nm);
      facades.push(nm);
      const top = b.h - 0.9;
      put(box(DEPTH + 0.1, 0.12, b.w + 0.02), '#8F8AB0', bx, top + 0.06, cz, { mat: 'concrete', ink: 0.01 });                    // roof slab
      // rooftop: black water tanks, a dish, a stair head
      for (let k = 0; k < (b.tank || 0); k++) {
        const tx = bx - sx * (0.6 + k * 1.3), tz = cz + (k ? -1 : 1) * b.w * 0.18;
        put(cyl(0.55, 0.55, 1.1, 14), '#221C33', tx, top + 0.67, tz, { mat: 'plastic', ink: 0.012 });
        for (const yy of [0.35, 0.75]) put(cyl(0.565, 0.565, 0.05, 14), '#3A3458', tx, top + 0.12 + yy, tz, { mat: 'plastic', ink: false });
        put(cyl(0.22, 0.22, 0.12, 10), '#221C33', tx, top + 1.28, tz, { mat: 'plastic', ink: 0.008 });
      }
      if (r() < 0.6) { put(new THREE.SphereGeometry(0.4, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), PAL.white, bx + sx * 1.2, top + 1.3, cz, { mat: 'metal', rx: sx * 1.0, rz: 0.4, s: [1, 0.35, 1], ink: 0.008 });
        put(cyl(0.03, 0.03, 0.9, 6), '#7C80A8', bx + sx * 1.2, top + 0.6, cz, { mat: 'steel', ink: 0.004 }); }
      // balconies: slab, grille rail, pots
      for (const f of b.balc || []) {
        const y0 = GF + (f - 1) * FH, bw = Math.min(2.6, b.w * 0.6), px = fx + sx * 0.45;
        put(box(0.9, 0.14, bw), tone(b.col, -0.2), px, y0 + 0.07, cz, { mat: 'concrete', ink: 0.01 });
        put(box(0.05, 0.05, bw), PAL.ink, fx + sx * 0.88, y0 + 1.0, cz, { mat: 'steel', ink: false });
        for (let z = cz - bw / 2 + 0.05; z <= cz + bw / 2; z += 0.13) put(box(0.025, 0.86, 0.025), FRAMES[(f + b.floors) % FRAMES.length], fx + sx * 0.88, y0 + 0.57, z, { mat: 'steel', ink: 0.003 });
        for (const ez of [-1, 1]) put(box(0.84, 0.05, 0.05), PAL.ink, px, y0 + 1.0, cz + ez * bw / 2, { mat: 'steel', ink: false });
        for (let k = 0; k < 2 + Math.floor(r() * 2); k++) {
          const pz = cz - bw / 2 + 0.3 + r() * (bw - 0.6);
          put(cyl(0.12, 0.09, 0.22, 8), PAL.wood, fx + sx * 0.6, y0 + 0.25, pz, { ink: 0.006, mat: 'clay' });
          put(new THREE.IcosahedronGeometry(0.17, 0), r() < 0.5 ? PAL.green : PAL.greenD, fx + sx * 0.6, y0 + 0.48, pz, { ink: 0.006, mat: 'leaf' });
        }
        if (r() < 0.8) laundryLines.push({ x: fx + sx * 0.78, y: y0 + 1.75, z0: cz - bw / 2 + 0.1, z1: cz + bw / 2 - 0.1, sx });
      }
      for (const f of b.ac || []) {                                                     // window AC boxes with a fan
        const y0 = GF + (f - 1) * FH, az = b.z0 + 0.55 + r() * 0.3;
        put(box(0.4, 0.5, 0.75), '#E9E6F2', fx + sx * 0.2, y0 + 1.1, az, { ink: 0.008, mat: 'metal' });
        b.acAt ||= [fx + sx * 0.2, y0 + 1.35, az];
        put(new THREE.CircleGeometry(0.17, 16).rotateY(sx * Math.PI / 2), '#5A5480', fx + sx * 0.405, y0 + 1.1, az, { mat: 'metal', ink: false });
      }
      // awnings over the open shops (tin, sloped) and plinths (otla) in front of doors
      if (b.ground === 'shop') put(box(1.1, 0.05, b.w - 0.4), b.venue === 'cafe' ? PAL.orange : b.venue === 'record shop' ? PAL.mag : b.venue === 'art shop' ? PAL.teal : '#7FA6FF',
        fx + sx * 0.55, 3.0, cz, { rz: -sx * 0.22, ink: 0.01, mat: 'metal', matAxis: 'z' });
      if (b.ground === 'door') {
        put(box(0.5, 0.18, 1.5), '#A9A3C2', fx + sx * 0.25, 0.09, cz, { mat: 'concrete', ink: 0.008 });
        put(box(0.3, 0.09, 1.5), '#A9A3C2', fx + sx * 0.6, 0.045, cz, { mat: 'concrete', ink: 0.008 });
        solid(Math.min(fx, fx + sx * 0.75), cz - 0.75, Math.max(fx, fx + sx * 0.75), cz + 0.75);
      }
      if (b.venue) VENUES.push({ name: b.venue, x: fx + sx * 1.5, z: cz, awning: b.sign[1], sign: b.sign[1], face: [fx, cz] });
    }
  }
  const venue = n => VENUES.find(v => v.name === n);

  // ---- north end: the end wall and the peepal on its chabutra
  put(box(18, 4.2, 0.4), '#C8553D', LX, 2.1, NZ - 0.2, { mat: 'brick', ink: 0.014 });
  const wm = new THREE.Mesh(new THREE.PlaneGeometry(EX - WX, 3.9), toon('#ffffff', { mat: 'brick', map: wallTex(), shade: 0.3 }));
  wm.position.set(LX, 2.0, NZ + 0.01); wm.userData.phys = 'none'; g.add(wm);
  solid(X0, NZ - 0.5, X1, NZ);
  const TX = 17.1, TZ = 27.4;
  put(cyl(1.35, 1.45, 0.45, 8), PAL.paper, TX, 0.225, TZ, { ink: 0.012, mat: 'plaster' });
  put(cyl(1.38, 1.38, 0.06, 8), '#C8553D', TX, 0.46, TZ, { mat: 'brick', ink: 0.008 });
  solid(TX - 1.35, TZ - 1.35, TX + 1.35, TZ + 1.35);
  put(cyl(0.26, 0.42, 3.2, 9), '#6B4A5E', TX, 2.0, TZ, { ink: 0.014, mat: 'wood', matAxis: 'y' });
  put(new THREE.TorusGeometry(0.3, 0.025, 6, 16).rotateX(Math.PI / 2), PAL.red, TX, 1.3, TZ, { mat: 'fabric', ink: false });   // sacred thread round the trunk
  put(new THREE.TorusGeometry(0.29, 0.02, 6, 16).rotateX(Math.PI / 2), PAL.spiral, TX, 1.38, TZ, { mat: 'fabric', ink: false });
  const branches = [[0.9, 0.5, 0.4], [-0.8, 0.6, -0.3], [0.2, 0.7, -0.9], [-0.3, 0.4, 0.9]];
  for (const [bx, by, bz] of branches) {
    const len = Math.hypot(bx, by, bz) * 1.8;
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(bx, by, bz).normalize());
    const e = new THREE.Euler().setFromQuaternion(q);
    put(cyl(0.08, 0.16, len, 7), '#6B4A5E', TX + bx * len * 0.5, 3.3 + by * len * 0.5, TZ + bz * len * 0.5, { mat: 'bark', rx: e.x, ry: e.y, rz: e.z, ink: 0.01 });
  }
  const crowns = [];
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2, rr = i ? 1.6 + r() * 0.6 : 0, cx = TX + Math.cos(a) * rr, cz = TZ + Math.sin(a) * rr * 0.8, cy = 4.9 + r() * 0.9 + (i ? 0 : 0.8);
    const cr = mesh(new THREE.IcosahedronGeometry(1.1 + r() * 0.5, 1), i % 3 ? PAL.green : PAL.greenD, { ink: 0.016, mat: 'leaf', matScale: 2 });
    cr.position.set(cx, cy, cz); cr.userData.phys = 'none'; g.add(cr); crowns.push({ m: cr, y: cy, ph: r() * 6 });
  }
  // bench under the tree (stone slab on two legs), and the man's seat, for the sim later
  put(box(1.6, 0.08, 0.45), '#A9A3C2', 20.2, 0.45, 27.4, { mat: 'stone', ink: 0.01 });
  for (const dz of [-0.6, 0.6]) put(box(0.1, 0.42, 0.4), '#8F8AB0', 20.2 + dz, 0.21, 27.4, { mat: 'stone', ink: 0.008 });
  solid(19.4, 27.15, 21.0, 27.65);

  // ---- overhead: electric poles, wire tangle, transformer, bracket lamps
  const poles = [[WX + 0.3, 28.6], [EX - 0.3, 33.2], [WX + 0.3, 41.6], [EX - 0.3, 47.6], [WX + 0.3, 51.6]];
  const wires = [];
  const wire = (a, b, sag, rad = 0.012) => {
    const pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push(new THREE.Vector3().lerpVectors(a, b, t).add(V.set(0, -sag * 4 * t * (1 - t), 0))); }
    const c = new THREE.CatmullRomCurve3(pts); wires.push(c);
    put(new THREE.TubeGeometry(c, 16, rad, 4), '#1A1438', 0, 0, 0, { mat: 'rubber', ink: false, unlit: true });
  };
  const lampBulbs = [], lampPools = [];
  poles.forEach(([px, pz], i) => {
    put(cyl(0.07, 0.11, 7.6, 8), '#6C6890', px, 3.8, pz, { ink: 0.01, mat: 'metal', matAxis: 'y' });
    put(box(1.3, 0.08, 0.08), '#6C6890', px, 7.2, pz, { mat: 'steel', ink: 0.006 });
    for (const dx of [-0.5, 0, 0.5]) put(cyl(0.03, 0.04, 0.12, 6), PAL.white, px + dx, 7.3, pz, { mat: 'glaze', ink: 0.004 });
    put(new THREE.TorusGeometry(0.28, 0.035, 5, 14).rotateY(Math.PI / 2), '#1A1438', px, 5.6, pz, { mat: 'rubber', s: [1, 0.6, 1], ink: false, unlit: true });   // coiled slack
    put(new THREE.TorusGeometry(0.2, 0.03, 5, 14).rotateY(Math.PI / 2), '#1A1438', px, 5.25, pz, { mat: 'rubber', ink: false, unlit: true });
    solid(px - 0.14, pz - 0.14, px + 0.14, pz + 0.14);
    if (i === 2) { put(box(0.5, 0.8, 0.5), '#7C80A8', px - 0.35, 5.3, pz, { ink: 0.01, mat: 'metal' }); put(box(0.15, 0.3, 0.6), '#5A5480', px - 0.35, 4.75, pz, { mat: 'metal', ink: 0.006 }); }
    const dir = px < LX ? 1 : -1;                                                   // bracket lamp reaching over the lane
    put(cyl(0.025, 0.025, 1.3, 6), '#6C6890', px + dir * 0.6, 5.2, pz, { mat: 'steel', rz: Math.PI / 2 - dir * 0.15, ink: 0.005 });
    put(new THREE.ConeGeometry(0.22, 0.18, 10, 1, true), '#3A3458', px + dir * 1.2, 5.25, pz, { mat: 'metal', ink: 0.008 });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), toon('#D8D2C0', { unlit: true })); bulb.position.set(px + dir * 1.2, 5.12, pz); bulb.userData.phys = 'none'; bulb.userData.light = 'sodium'; g.add(bulb); lampBulbs.push(bulb);
    const pool = new THREE.Mesh(new THREE.CircleGeometry(2.1, 24), new THREE.MeshBasicMaterial({ color: '#FFB347', transparent: true, opacity: 0.22, depthWrite: false }));
    pool.rotation.x = -Math.PI / 2; pool.position.set(px + dir * 1.4, 0.015, pz); pool.visible = false; pool.userData.phys = 'none'; g.add(pool); lampPools.push(pool);
  });
  for (let i = 0; i < poles.length - 1; i++) {                                      // pole to pole: a bundle, each wire its own sag
    const [ax, az] = poles[i], [bx, bz] = poles[i + 1];
    for (let k = 0; k < 5; k++) wire(new THREE.Vector3(ax + (k - 2) * 0.22, 7.25 - (k % 2) * 0.1, az), new THREE.Vector3(bx + (k - 2) * 0.22, 7.25 - (k % 3) * 0.1, bz), 0.4 + k * 0.17 + r() * 0.2);
    wire(new THREE.Vector3(ax, 5.6, az), new THREE.Vector3(bx, 5.3, bz), 0.8, 0.02);   // a fat cable bundle lower down
  }
  for (const [px, pz] of poles) for (let k = 0; k < 3; k++) {                      // service drops into the houses
    const tx = px < LX ? EX : WX, tz = pz + (r() - 0.5) * 6;
    wire(new THREE.Vector3(px, 6.9 - k * 0.3, pz), new THREE.Vector3(tx, 4.4 + r() * 3, Math.min(SZ - 0.5, Math.max(NZ + 0.5, tz))), 0.3 + r() * 0.5, 0.01);
  }

  // ---- bunting and string lights (live: they sway)
  const sway = [], swayV = new THREE.Vector3();
  for (const [z0, z1, y] of [[35.6, 36.8, 5.2], [42.2, 40.8, 5.5]]) {
    const a = new THREE.Vector3(WX + 0.05, y, z0), b = new THREE.Vector3(EX - 0.05, y, z1);
    wire(a, b, 0.45, 0.008);
    const c = wires[wires.length - 1];
    for (let i = 1; i < 16; i++) {
      const p = c.getPointAt(i / 16), f = new THREE.Group(); f.position.copy(p);
      const fl = mesh(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.13, 0, 0), new THREE.Vector3(0.13, 0, 0), new THREE.Vector3(0, -0.3, 0)]).setIndex([0, 2, 1]), [PAL.mag, PAL.spiral, PAL.teal, PAL.orange, PAL.blue][i % 5], { mat: 'leaf', ink: false });
      fl.geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2)); fl.geometry.computeVertexNormals();
      fl.material.side = THREE.DoubleSide; f.rotation.y = Math.atan2(b.x - a.x, b.z - a.z) - Math.PI / 2;
      f.add(fl); fl.userData.phys = 'none'; g.add(f); sway.push({ o: f, ph: i * 0.7, amp: 0.25, ax: 'x' });
    }
  }
  const stringBulbs = [];
  for (const [z0, z1, y] of [[31.0, 34.5, 4.5], [38.5, 44.0, 4.7], [44.0, 49.5, 4.5]]) {
    const a = new THREE.Vector3(WX + 0.05, y, z0), b = new THREE.Vector3(EX - 0.05, y, z1);
    wire(a, b, 0.5, 0.008);
    const c = wires[wires.length - 1];
    for (let i = 1; i < 14; i++) {
      const bl = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), toon(PAL.paper, { unlit: true }));
      bl.position.copy(c.getPointAt(i / 14)).y -= 0.08; bl.userData.phys = 'none'; bl.userData.on = [PAL.spiral, '#FFB347', PAL.mag, '#9AD6FA'][i % 4];
      g.add(bl); stringBulbs.push(bl);
    }
  }
  // ---- grass in the cracks: along both feet, round the platform, at pole bases
  const tuft = (x, z, k = 1) => {
    for (let i = 0; i < 5; i++) put(new THREE.ConeGeometry(0.025 * k, (0.16 + r() * 0.14) * k, 4), r() < 0.5 ? PAL.green : '#7BC46A', x + (r() - 0.5) * 0.14, 0.08 * k, z + (r() - 0.5) * 0.14,
      { mat: 'leaf', rx: (r() - 0.5) * 0.7, rz: (r() - 0.5) * 0.7, ink: false, shade: 0.35 });
  };
  for (let z = NZ + 0.6; z < SZ; z += 0.7 + r() * 1.6) { if (r() < 0.6) tuft(WX + 0.48, z); if (r() < 0.6) tuft(EX - 0.48, z); }
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28; tuft(TX + Math.cos(a) * 1.5, TZ + Math.sin(a) * 1.5, 1.3); }
  for (const [px, pz] of poles) tuft(px + 0.15, pz + 0.15, 1.2);
  for (let i = 0; i < 6; i++) tuft(WX + 0.6 + r() * 0.3, NZ + 0.5 + r() * 2.5, 1.5);

  // ---- street furniture and the shops' spill-out
  const cafe = venue('cafe'), rec = venue('record shop'), art = venue('art shop');
  // chai: a wooden cart in front of the shop, stove + kettle, glass jars, kulhad stack; stools and a bench
  const cx = WX + 1.0, cz = cafe.z - 0.6;
  put(box(0.8, 0.9, 1.6), PAL.wood, cx, 0.45, cz, { ink: 0.012, mat: 'wood', matAxis: 'z' });
  put(box(0.86, 0.05, 1.66), tone(PAL.wood, -0.3), cx, 0.92, cz, { mat: 'wood', ink: 0.008 });
  put(cyl(0.16, 0.18, 0.12, 12), '#3A3458', cx, 1.0, cz - 0.4, { mat: 'metal', ink: 0.006 });
  put(cyl(0.11, 0.14, 0.2, 12), '#B9BCD6', cx, 1.16, cz - 0.4, { ink: 0.008, mat: 'metal' });
  put(cyl(0.02, 0.02, 0.12, 6), '#B9BCD6', cx + 0.12, 1.22, cz - 0.4, { mat: 'metal', rz: -0.9, ink: 0.004 });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.1, 8), toon('#5FB2F0', { unlit: true })); flame.position.set(cx, 1.0 + 0.05, cz - 0.4); flame.userData.phys = 'none'; g.add(flame);
  for (let k = 0; k < 3; k++) { put(cyl(0.09, 0.09, 0.22, 10), '#B6E3FB', cx - 0.1, 1.06, cz + 0.05 + k * 0.22, { mat: 'glass', ink: 0.006 }); put(cyl(0.095, 0.095, 0.04, 10), PAL.red, cx - 0.1, 1.19, cz + 0.05 + k * 0.22, { mat: 'plastic', ink: 0.004 }); }
  for (let k = 0; k < 5; k++) put(cyl(0.035, 0.025, 0.07, 8), PAL.wood, cx + 0.22, 0.97 + k * 0.065, cz + 0.55, { mat: 'wood', ink: 0.003 });
  solid(cx - 0.45, cz - 0.85, cx + 0.45, cz + 0.85);
  const stools = [[cx + 1.2, cz - 0.6, PAL.red], [cx + 1.3, cz + 0.4, PAL.blue], [cx + 1.0, cz + 1.5, PAL.red]];
  for (const [sxp, szp, col] of stools) {
    put(cyl(0.17, 0.2, 0.42, 10), col, sxp, 0.21, szp, { ink: 0.008, mat: 'plastic' });
    solid(sxp - 0.18, szp - 0.18, sxp + 0.18, szp + 0.18);
  }
  put(box(0.5, 0.06, 1.5), PAL.wood, WX + 0.75, 0.45, cafe.z + 1.9, { ink: 0.01, mat: 'wood', matAxis: 'z' });
  for (const dz of [-0.6, 0.6]) put(box(0.4, 0.42, 0.06), tone(PAL.wood, -0.25), WX + 0.75, 0.21, cafe.z + 1.9 + dz, { mat: 'wood', ink: 0.006 });
  solid(WX + 0.5, cafe.z + 1.15, WX + 1.0, cafe.z + 2.65);
  // record shop: crates of records on the step, a poster board
  for (let k = 0; k < 3; k++) {
    const rx = EX - 0.75, rz = rec.z - 1.6 + k * 1.1;
    put(box(0.5, 0.36, 0.5), PAL.wood, rx, 0.18, rz, { ink: 0.01, mat: 'wood' });
    for (let j = 0; j < 7; j++) put(box(0.32, 0.32, 0.012), [PAL.mag, PAL.spiral, PAL.teal, PAL.blue, PAL.orange, PAL.ink, PAL.lav][(j + k * 2) % 7], rx, 0.4, rz - 0.18 + j * 0.055, { mat: 'paper', rx: -0.25, ink: 0.003 });
    solid(rx - 0.26, rz - 0.26, rx + 0.26, rz + 0.26);
  }
  put(box(0.06, 1.2, 0.8), PAL.ink, EX - 0.4, 0.9, rec.z + 2.1, { mat: 'wood', rz: 0.15, ink: false });
  put(box(0.02, 1.0, 0.65), PAL.spiral, EX - 0.48, 0.95, rec.z + 2.1, { mat: 'paper', rz: 0.15, ink: 0.004 });
  // paper + pigment: a table of pigment heaps in steel bowls, rolls of paper
  const tx = WX + 0.8, tz = art.z - 0.7;
  put(box(0.7, 0.75, 1.6), tone(PAL.wood, -0.1), tx, 0.375, tz, { ink: 0.01, mat: 'wood', matAxis: 'z' });
  ['#FF2E4A', '#F6E27A', '#2E3BDB', '#E0368F', '#3FC1B0', '#F2643A'].forEach((col, k) => {
    const bz = tz - 0.6 + (k % 3) * 0.6, bxp = tx + (k < 3 ? -0.15 : 0.17);
    put(cyl(0.14, 0.1, 0.07, 12), '#B9BCD6', bxp, 0.79, bz, { ink: 0.004, mat: 'metal' });
    put(new THREE.ConeGeometry(0.13, 0.16, 12), col, bxp, 0.9, bz, { mat: 'soil', ink: 0.005 });
  });
  solid(tx - 0.36, tz - 0.81, tx + 0.36, tz + 0.81);
  for (let k = 0; k < 4; k++) put(cyl(0.07, 0.07, 1.1, 10), [PAL.white, PAL.paper, PAL.lav, PAL.cream][k], WX + 0.35, 0.55, art.z + 0.9 + k * 0.16, { mat: 'paper', rz: 0.18, ink: 0.006 });
  solid(WX + 0.15, art.z + 0.8, WX + 0.6, art.z + 1.5);
  // blade signs over the three venues
  for (const [v, kind] of [[cafe, 'chai'], [rec, 'vinyl'], [art, 'pigment']]) {
    const fx = v.face[0], sx = fx < LX ? 1 : -1;
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.75, 0.06), toon('#ffffff', { mat: 'paint', map: bladeTex(kind), shade: 0.3 }));
    s.position.set(fx + sx * 0.6, 3.7, v.z + 1.4); s.userData.phys = 'none'; g.add(s);
    put(box(0.9, 0.04, 0.04), PAL.ink, fx + sx * 0.5, 4.12, v.z + 1.4, { mat: 'steel', ink: false });
  }
  // paan kiosk at the east mouth: a box on legs with hanging sachet strips
  const kx = EX - 0.75, kz = 49.6;
  put(box(1.0, 1.0, 1.5), '#2E9E5B', kx, 0.8, kz, { mat: 'paint', ink: 0.012 });
  put(box(1.2, 0.08, 1.8), PAL.ink, kx, 2.3, kz, { mat: 'steel', ink: 0.008 });
  for (const dz of [-0.7, 0.7]) put(box(0.05, 1.0, 0.05), PAL.ink, kx - 0.45, 1.8, kz + dz, { mat: 'steel', ink: false });
  for (let k = 0; k < 7; k++) put(box(0.01, 0.55, 0.1), [PAL.red, PAL.spiral, PAL.mag, PAL.teal][k % 4], kx - 0.5, 1.95, kz - 0.55 + k * 0.18, { mat: 'paper', ink: 0.003 });
  solid(kx - 0.55, kz - 0.8, kx + 0.55, kz + 0.8);
  // sabzi cart (thela): planks on two bicycle wheels, heaps of veg
  const vx = EX - 1.0, vz = 41.0;
  put(box(0.9, 0.08, 1.9), PAL.wood, vx, 0.75, vz, { ink: 0.01, mat: 'wood', matAxis: 'z' });
  for (const dz of [-0.9, 0.9]) put(box(0.04, 0.12, 0.04), PAL.wood, vx, 0.85, vz + dz, { mat: 'wood', ink: false });
  for (const sxx of [-1, 1]) { put(new THREE.TorusGeometry(0.33, 0.025, 6, 20).rotateY(Math.PI / 2), PAL.ink, vx + sxx * 0.47, 0.38, vz, { mat: 'rubber', ink: false, unlit: true });
    for (let k = 0; k < 4; k++) put(box(0.01, 0.64, 0.01), '#7C80A8', vx + sxx * 0.47, 0.38, vz, { mat: 'steel', rx: k * 0.785, ink: false }); }
  [[PAL.red, -0.6], [PAL.green, 0], ['#C46BB0', 0.6]].forEach(([col, dz]) => {
    for (let k = 0; k < 9; k++) put(new THREE.SphereGeometry(0.06 + r() * 0.02, 8, 6), col, vx + (r() - 0.5) * 0.6, 0.86 + (k < 5 ? 0 : 0.08), vz + dz + (r() - 0.5) * 0.4, { mat: 'fruit', ink: 0.004 });
  });
  solid(vx - 0.5, vz - 0.95, vx + 0.5, vz + 0.95);
  // two scooters and a cycle parked along the east foot
  const scooter = (x, z, col, ang) => {
    const o = { mat: 'paint', ry: ang, ink: 0.008 };
    const P = (dx, dy, dz) => [x + Math.sin(ang) * dz + Math.cos(ang) * dx, dy, z + Math.cos(ang) * dz - Math.sin(ang) * dx];
    put(box(0.34, 0.32, 1.1), col, ...P(0, 0.42, 0), o);
    put(box(0.3, 0.12, 0.6), PAL.ink, ...P(0, 0.64, -0.15), o);
    put(box(0.3, 0.6, 0.1), col, ...P(0, 0.62, 0.5), o);
    put(cyl(0.02, 0.02, 0.55, 6), PAL.ink, ...P(0, 0.98, 0.55), { mat: 'steel', ry: ang, rz: Math.PI / 2, ink: false });
    for (const dz of [-0.48, 0.55]) put(cyl(0.2, 0.2, 0.09, 14), '#1A1438', ...P(0, 0.2, dz), { mat: 'rubber', ry: ang, rz: Math.PI / 2, ink: 0.006 });
    const [sx1, , sz1] = P(0, 0, 0); solid(sx1 - 0.45, sz1 - 0.65, sx1 + 0.45, sz1 + 0.65);
  };
  scooter(EX - 0.9, 30.9, '#F2643A', 0.15); scooter(EX - 0.95, 44.6, '#7FA6FF', -0.12); scooter(WX + 0.95, 49.0, PAL.mag, 0.2);
  for (const sxx of [-1, 1]) put(new THREE.TorusGeometry(0.3, 0.02, 6, 20).rotateY(Math.PI / 2), PAL.ink, WX + 0.5, 0.32, 38.6 + sxx * 0.5, { mat: 'rubber', ink: false, unlit: true });   // cycle on the wall
  put(cyl(0.02, 0.02, 1.0, 6), PAL.teal, WX + 0.5, 0.55, 38.6, { mat: 'steel', rx: Math.PI / 2, ink: false });
  put(cyl(0.02, 0.02, 0.6, 6), PAL.teal, WX + 0.5, 0.5, 38.75, { mat: 'steel', rx: 0.6, ink: false });
  solid(WX + 0.3, 38.0, WX + 0.7, 39.2);
  // crates, a gas cylinder, a dustbin, pots at the door steps, a little roadside shrine niche of flowers
  for (const [x, z, h] of [[EX - 0.5, 42.8, 2], [WX + 0.55, 51.4, 3]]) { for (let k = 0; k < h; k++) put(box(0.5, 0.3, 0.4), k % 2 ? PAL.blue : PAL.red, x, 0.15 + k * 0.3, z, { ry: k * 0.2, ink: 0.008, mat: 'plastic' }); solid(x - 0.3, z - 0.3, x + 0.3, z + 0.3); }
  put(cyl(0.15, 0.15, 0.55, 12), PAL.red, WX + 0.55, 0.28, 45.2, { mat: 'steel', ink: 0.008 }); put(cyl(0.06, 0.08, 0.1, 8), '#7C80A8', WX + 0.55, 0.6, 45.2, { mat: 'metal', ink: 0.004 });
  put(cyl(0.22, 0.18, 0.7, 12), PAL.green, EX - 0.5, 0.35, 35.9 - 3.2, { ink: 0.008, mat: 'plastic' });
  solid(EX - 0.75, 32.45, EX - 0.25, 32.95);
  for (const [x, z] of [[WX + 0.4, 25.8], [WX + 0.4, 28.7], [EX - 0.4, 26.2], [EX - 0.4, 29.4], [EX - 0.4, 43.4], [EX - 0.4, 46.9]]) {
    put(cyl(0.16, 0.12, 0.3, 8), PAL.wood, x, 0.15, z, { ink: 0.006, mat: 'clay' });
    put(new THREE.IcosahedronGeometry(0.22, 0), r() < 0.5 ? PAL.green : PAL.greenD, x, 0.45, z, { ink: 0.006, mat: 'leaf' });
    put(new THREE.SphereGeometry(0.04, 6, 5), r() < 0.5 ? PAL.mag : PAL.spiral, x + 0.1, 0.55, z + 0.05, { mat: 'leaf', ink: false });
    solid(x - 0.17, z - 0.17, x + 0.17, z + 0.17);
  }
  // bollards at the south mouth, the cross street beyond
  for (let x = WX + 0.6; x <= EX - 0.5; x += 1.1) { if (Math.abs(x - LX) < 0.6) continue; put(cyl(0.1, 0.12, 0.8, 10), x % 2.2 < 1.1 ? PAL.spiral : PAL.ink, x, 0.4, SZ + 0.4, { mat: 'paint', ink: 0.008 }); if (embed) solid(x - 0.14, SZ + 0.26, x + 0.14, SZ + 0.54); }
  if (!embed) solid(X0, SZ + 0.25, X1, SZ + 0.6);
  if (!embed) { const bd = new THREE.Mesh(new THREE.PlaneGeometry(40, 10), toon('#ffffff', { map: backdropTex(), unlit: true }));
  bd.position.set(LX, 5, 56.2); bd.rotation.y = Math.PI; bd.userData.phys = 'none'; g.add(bd); }

  // ---- sky dome (follows India time) and the merge
  const skyMat = toon('#ffffff', { unlit: true, map: skyTex('day') });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(52, 24, 14), skyMat);
  sky.material.side = THREE.BackSide; sky.position.set(LX, 0, CITY.z); sky.userData.phys = 'none'; if (!embed) g.add(sky);

  const statics = new THREE.Group();
  for (const b of buckets.values()) {
    const list = b.list.some(x => !x.index) ? b.list.map(x => (x.index ? x.toNonIndexed() : x)) : b.list;
    for (const x of list) { if (!x.attributes.uv) x.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(x.attributes.position.count * 2), 2)); if (!x.attributes.normal) x.computeVertexNormals(); }
    const geo = mergeGeometries(list, false);
    if (!geo) continue;
    const opts = { mat: b.mat, matAxis: b.matAxis, shade: b.shade, unlit: b.unlit, ink: b.inkW === false || b.inkW === 'false' ? false : b.inkW };
    const m = opts.ink ? mesh(geo, b.col, opts) : new THREE.Mesh(geo, toon(b.col, opts));
    statics.add(m);
  }
  // every colour bucket into a few per-vertex-colour meshes (batch.js): ~200 draw calls (x3 with ink) down to a handful
  batch(statics, { cell: 1000 });
  for (const m of [...statics.children]) { m.userData.phys = 'none'; g.add(m); }

  // ---- laundry (live)
  for (const L of laundryLines) {
    const n = Math.max(3, Math.floor((L.z1 - L.z0) / 0.45));
    for (let i = 0; i < n; i++) {
      const z = L.z0 + (i + 0.5) * (L.z1 - L.z0) / n, piv = new THREE.Group(); piv.position.set(L.x, L.y, z);
      const kind = r(), w = kind < 0.4 ? 0.3 : 0.38, h = kind < 0.4 ? 0.7 : 0.45;
      const cl = new THREE.Mesh(new THREE.PlaneGeometry(w, h), toon([PAL.mag, PAL.spiral, PAL.white, PAL.teal, PAL.orange, '#7FA6FF', PAL.red][Math.floor(r() * 7)], { mat: 'fabric', shade: 0.3 }));
      cl.material.side = THREE.DoubleSide; cl.rotation.y = Math.PI / 2; cl.position.y = -h / 2; cl.userData.phys = 'none';
      piv.add(cl); g.add(piv); sway.push({ o: piv, ph: r() * 6, amp: 0.18 * -L.sx, ax: 'z', gust: true });
    }
    const line = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, L.z1 - L.z0, 4), toon(PAL.ink, { unlit: true }));
    line.rotation.x = Math.PI / 2; line.position.set(L.x, L.y, (L.z0 + L.z1) / 2); line.userData.phys = 'none'; g.add(line);
  }

  // ---- people: versions of him (crowd.js), seeded; they arrive when the rig has loaded
  const P = [];
  const CAST = [                                   // seed + the few traits the lane needs; the generator does the rest
    { seed: 11, o: { fem: false, dress: 'kurta', carry: 'jhola', age: 'mid' }, speed: 1.05 },
    { seed: 23, o: { fem: true, dress: 'dupatta', carry: 'none', age: 'young', hair: 'long' }, speed: 1.15 },
    { seed: 37, o: { fem: false, dress: 'tee', carry: 'phone', age: 'young' }, speed: 0.75 },
    { seed: 41, o: { fem: true, dress: 'saree', carry: 'sabzi', age: 'old', hair: 'bun' }, speed: 0.7 },
    { seed: 58, o: { fem: false, dress: 'tee', carry: 'backpack', age: 'young', hair: 'cap' }, speed: 1.45 },
    { seed: 64, o: { fem: true, dress: 'kurta', carry: 'jhola', age: 'mid', hair: 'ponytail' }, speed: 0.95 },
    { seed: 79, o: { age: 'kid', carry: 'none', dress: 'tee' }, speed: 1.3 },
  ];
  const LANES = [-0.9, 1.0, -0.3, 1.4, 0.4, -1.3, 0.9];
  // the lane's people arrive one per frame-ish, so building the old gali never stalls a frame for all of them
  const pause = () => new Promise(r => setTimeout(r, 16));
  loadCrowdBase().then(async base => {
    for (const [i, c] of CAST.entries()) { await pause();
      const p = makePerson(base, genPerson(c.seed, c.o)); g.add(p.g);
      const z = 30 + i * 3.1, lane = LANES[i];
      p.g.position.set(LX + lane, 0, z);
      P.push({ p, kind: 'walk', speed: c.speed * (p.P.gait.speed / 1.1), dir: i % 2 ? 1 : -1, lane, off: 0, ph: i * 1.3, pause: 0, nod: 0, nodded: false, z0: 29.6, z1: 50.6, phone: p.P.carry === 'phone' });
    }
    await pause(); const wallah = makePerson(base, genPerson(101, { fem: false, age: 'mid', dress: 'kurta', top: '#F4F1E8', carry: 'none', hair: 'crop' }));
    wallah.g.position.set(WX + 0.35, 0, cz - 0.3); wallah.g.rotation.y = Math.PI / 2; g.add(wallah.g);
    P.push({ p: wallah, kind: 'stir' });
    await pause(); const sipper = makePerson(base, genPerson(202, { carry: 'cup', dress: 'tee', age: 'young' }));
    sipper.sit(0.42); sipper.g.position.set(stools[1][0], 0, stools[1][1]); sipper.g.rotation.y = -Math.PI / 2 - 0.3; g.add(sipper.g);
    P.push({ p: sipper, kind: 'sip', ph: 0 });
    await pause(); const reader = makePerson(base, genPerson(303, { fem: false, age: 'old', carry: 'paper', dress: 'kurta' }));
    reader.sit(0.42); reader.g.position.set(EX - 1.2, 0, rec.z + 0.2); reader.g.rotation.y = -Math.PI / 2; g.add(reader.g);
    P.push({ p: reader, kind: 'read', ph: 0 });
    await pause(); const rider = makePerson(base, genPerson(404, { fem: false, age: 'young', hair: 'cap', carry: 'none', dress: 'tee' }));
    rider.sit(0.62); rider.g.position.z = -0.1;
    rider.set('upperarmL', 0.9, 0, 0.1); rider.set('upperarmR', 0.9, 0, -0.1); rider.set('forearmL', 0.3); rider.set('forearmR', 0.3);
    traffic.find(t => !t.auto)?.v.add(rider.g);
  });
  const rstool = mesh(cyl(0.17, 0.2, 0.42, 10), PAL.red, { mat: 'plastic', ink: 0.008 }); rstool.position.set(EX - 1.2, 0.21, rec.z + 0.2); g.add(rstool);
  solid(EX - 1.45, rec.z - 0.05, EX - 0.95, rec.z + 0.45);
  solid(WX + 0.1, cz - 0.55, WX + 0.6, cz - 0.05);

  // ---- dogs: one sleeps by the tree, one wanders the lane
  const dogs = [];
  const d1 = dog('#C98A4B', '#F1E9D2'); d1.g.position.set(19.3, 0, 29.6); d1.g.rotation.y = -2.2; g.add(d1.g);
  dogs.push({ d: d1, state: 'lie', t: 0, wag: 0, lift: 0 });
  const d2 = dog('#4A3A58', '#C98A4B'); d2.g.position.set(17.4, 0, 39.0); g.add(d2.g);
  dogs.push({ d: d2, state: 'idle', t: 2, target: new THREE.Vector3(17.4, 0, 39.0), ph: 0, heading: 0, wag: 0 });
  // a cat on the AC box, tail curling
  const cat = new THREE.Group();
  const cb = mesh(new THREE.SphereGeometry(0.12, 10, 8), PAL.ink, { mat: 'hair', ink: 0.006 }); cb.scale.set(0.8, 0.9, 1.3); cb.position.y = 0.1; cat.add(cb);
  const chd = mesh(new THREE.SphereGeometry(0.075, 10, 8), PAL.ink, { mat: 'hair', ink: 0.005 }); chd.position.set(0, 0.24, 0.1); cat.add(chd);
  for (const sxx of [-1, 1]) { const e = mesh(new THREE.ConeGeometry(0.025, 0.06, 4), PAL.ink, { mat: 'hair', ink: 0.003 }); e.position.set(sxx * 0.04, 0.31, 0.1); cat.add(e);
    const ey = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 5), toon(PAL.spiral, { unlit: true })); ey.position.set(sxx * 0.03, 0.25, 0.165); cat.add(ey); }
  const ctail = limb(cat, 0, 0.06, -0.14); seg(ctail, 0.24, 0.018, 0.012, PAL.ink, 0.003); ctail.rotation.x = -2.5;
  cat.position.set(...ROW.west[2].acAt); cat.rotation.y = Math.PI / 2;   // on the tailor's 2nd-floor AC
  g.add(cat);
  // pigeons pecking by the platform; they burst up to the wires when he comes close, and drift back
  const pigeons = [];
  const perch = wires[0];
  for (let i = 0; i < 8; i++) {
    const pg = new THREE.Group();
    const pb = mesh(new THREE.SphereGeometry(0.07, 8, 6), '#8D8FB8', { mat: 'hair', ink: 0.004 }); pb.scale.set(0.85, 0.85, 1.4); pg.add(pb);
    const ph = mesh(new THREE.SphereGeometry(0.04, 8, 6), '#5A5480', { mat: 'hair', ink: 0.003 }); ph.position.set(0, 0.07, 0.08); pg.add(ph);
    const nk = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 5), toon(PAL.teal, { mat: 'hair' })); nk.position.set(0, 0.04, 0.06); pg.add(nk);
    const home = new THREE.Vector3(TX + 1.6 + r() * 1.4, 0.07, TZ + 1.4 + r() * 1.6);
    pg.position.copy(home); pg.rotation.y = r() * 6.28; g.add(pg);
    pigeons.push({ o: pg, head: ph, home, at: home.clone(), from: home.clone(), to: home.clone(), t: 1, ph: r() * 6, peck: r() * 3, perch: perch.getPointAt(0.25 + i * 0.06).add(V.set(0, 0.07, 0)) });
  }
  let flock = 'ground', flockT = 0;
  // autos and scooters passing on the cross street
  const traffic = [];
  for (let i = 0; i < (embed ? 0 : 3); i++) {
    const v = new THREE.Group(), auto = i < 2;
    if (auto) {
      const lo = mesh(box(1.3, 0.7, 2.3), PAL.green, { mat: 'paint', ink: 0.012 }); lo.position.y = 0.55; v.add(lo);
      const hiM = mesh(box(1.25, 0.65, 1.9), '#F6E27A', { mat: 'paint', ink: 0.012 }); hiM.position.set(0, 1.25, -0.1); v.add(hiM);
      const roof = mesh(box(1.35, 0.1, 2.1), PAL.ink, { mat: 'paint', ink: 0.008 }); roof.position.set(0, 1.62, -0.05); v.add(roof);
      for (const [x, z] of [[0, 1.0], [-0.55, -0.8], [0.55, -0.8]]) { const wh = mesh(cyl(0.22, 0.22, 0.12, 12), PAL.ink, { mat: 'rubber', ink: 0.005 }); wh.rotation.z = Math.PI / 2; wh.position.set(x, 0.22, z); v.add(wh); }
    } else {
      const bd2 = mesh(box(0.35, 0.5, 1.3), PAL.mag, { mat: 'paint', ink: 0.01 }); bd2.position.y = 0.5; v.add(bd2);
      for (const z of [-0.5, 0.5]) { const wh = mesh(cyl(0.22, 0.22, 0.1, 12), PAL.ink, { mat: 'rubber', ink: 0.005 }); wh.rotation.z = Math.PI / 2; wh.position.set(0, 0.22, z); v.add(wh); }
    }
    v.rotation.y = i % 2 ? -Math.PI / 2 : Math.PI / 2;
    v.position.set(i % 2 ? 40 : -4, 0, i % 2 ? 54.9 : 53.6);
    g.add(v); traffic.push({ v, auto, dir: i % 2 ? -1 : 1, speed: auto ? 5.5 : 7.5, wait: i * 3.5 });
  }

  // outer bounds
  if (!embed) { solid(X0 - 0.5, Z0 - 0.5, X1 + 0.5, Z0); solid(X0 - 0.5, Z1, X1 + 0.5, Z1 + 0.5);
    solid(X0 - 0.5, Z0, X0, Z1); solid(X1, Z0, X1 + 0.5, Z1); }

  const inside = p => p.x >= X0 && p.x <= X1 && p.z >= Z0 && p.z <= Z1;

  // ---------------------------------------------------------------- time of day
  const skies = {}; let phase = '', forced = null;
  const NIGHT = { day: 0, dawn: 0.35, dusk: 0.55, night: 1 };
  function setPhase(ph) {
    if (ph === phase) return; phase = ph;
    skyMat.uniforms.uMap.value = skies[ph] ||= skyTex(ph);
    const dark = NIGHT[ph] >= 0.5;
    for (const f of facades) f.visible = dark;
    for (const b of lampBulbs) b.material.uniforms.uColor.value.set(dark ? '#FFB347' : '#D8D2C0');
    for (const p of lampPools) p.visible = dark && !embed;          // in the open world the lamps light for real (Block N)
    for (const b of stringBulbs) b.material.uniforms.uColor.value.set(dark || ph === 'dawn' ? b.userData.on : '#CFC9B8');
  }
  const phaseNow = () => { const h = istNow().h; return h >= 5 && h < 7 ? 'dawn' : h >= 7 && h < 17 ? 'day' : h >= 17 && h < 19 ? 'dusk' : 'night'; };

  // ---------------------------------------------------------------- live
  let T = 0, phaseCheck = 0;
  const tmp = new THREE.Vector3();
  function update(dt, p) {
    const inC = inside(p);
    if (embed) { if ((phaseCheck -= dt) <= 0) { phaseCheck = 2; setPhase(forced || embed.phase()); } if (!inC) return; }
    else {
      g.visible = inC;
      if (!inC) { if (shared.uNight.value && phase) shared.uNight.value = 0; return; }
      if ((phaseCheck -= dt) <= 0) { phaseCheck = 5; setPhase(forced || phaseNow()); }
      shared.uNight.value = NIGHT[phase] * 0.85;
    }
    dt = Math.min(dt, 0.1); T += dt;
    const gust = 0.6 + 0.4 * Math.sin(T * 0.37) * Math.sin(T * 0.23);
    // plan 13 wind: in the open world (WIND.live) the cloth reads the shared field, so it lifts with the same gust as the
    // trees around it; elsewhere it keeps its own breeze
    if (WIND.live) for (const s of sway) {
      if (s.x == null) { s.o.getWorldPosition(swayV); s.x = swayV.x; s.z = swayV.z; }
      s.o.rotation[s.ax] = WIND.s * (WIND.at(s.x, s.z) * 1.4 + 0.35 * Math.sin(WIND.t * 2.1 + s.ph)) * s.amp * 1.3;
    }
    else for (const s of sway) s.o.rotation[s.ax] = Math.sin(T * 2.1 + s.ph) * s.amp * (s.gust ? gust : 1);
    for (const c of crowns) c.m.position.y = c.y + Math.sin(T * 0.8 + c.ph) * 0.03;
    flame.scale.y = 0.8 + 0.3 * Math.abs(Math.sin(T * 13));
    // people
    for (const n of P) {
      const q = n.p;
      if (q.g.parent && !q.g.parent.visible) continue;
      q.blink(dt);
      if (n.kind === 'stir') { q.walk(0, 0); q.set('upperarmR', 0.9 + Math.sin(T * 3) * 0.12, 0, -0.15 + Math.cos(T * 3) * 0.15); q.set('forearmR', 1.1); q.more('head', 0.25); continue; }
      if (n.kind === 'sip') { n.ph += dt; const k = (n.ph % 7) / 7, up = k > 0.7 ? Math.sin((k - 0.7) / 0.3 * Math.PI) : 0;
        q.set('upperarmR', 0.5 + up * 0.5, 0, -0.1); q.set('forearmR', 1.3 + up * 0.9); q.set('head', -up * 0.15);
        if (up > 0.5) q.face('content'); else q.face(q.P.face.mood); continue; }
      if (n.kind === 'read') {
        for (const s of 'LR') { q.set('upperarm' + s, 0.95, 0, s === 'L' ? 0.25 : -0.25); q.set('forearm' + s, 1.2); }
        const d = Math.hypot(p.x - q.g.position.x, p.z - q.g.position.z);
        if (d < 2.2) { q.set('head', 0.05, THREE.MathUtils.clamp(Math.atan2(p.x - q.g.position.x, p.z - q.g.position.z) - q.g.rotation.y, -1, 1)); q.face('curious'); }
        else { q.set('head', 0.35 + Math.sin(T * 0.4) * 0.05, Math.sin(T * 0.13) * 0.2); q.face(q.P.face.mood); }
        continue; }
      // walkers: up and down the lane, sidestep him, nod as they pass
      const pos = q.g.position;
      if (n.pause > 0) { n.pause -= dt; q.walk(n.ph, 0); if (n.pause <= 0) n.dir *= -1; q.g.rotation.y += ((n.dir > 0 ? Math.PI : 0) - q.g.rotation.y) * Math.min(1, dt * 4); continue; }
      const dx = p.x - pos.x, dz = p.z - pos.z, d = Math.hypot(dx, dz);
      const ahead = dz * n.dir > 0 && Math.abs(dz) < 2.2 && Math.abs(dx) < 0.9;
      const want = ahead ? (dx > 0 ? -1 : 1) * 1.0 : 0;
      n.off += (want - n.off) * Math.min(1, dt * 2.5);
      const tight = d < 0.8 ? 0.2 : 1;
      pos.z += n.dir * n.speed * dt * tight;
      pos.x = THREE.MathUtils.clamp(LX + n.lane + n.off, WX + 0.75, EX - 0.75);
      n.ph += dt * (2.4 + n.speed * 1.6) * tight;
      q.walk(n.ph, Math.min(1, n.speed / 1.1) * tight);
      if (n.phone) { q.set('upperarmR', 0.55, 0, -0.1); q.set('forearmR', 1.75); q.set('handR', -0.3); q.more('head', 0.35); }
      q.g.rotation.y = n.dir > 0 ? 0 : Math.PI;
      if (d < 1.8 && !n.nodded) { n.nodded = true; n.nod = 0.7; q.face('content'); }
      if (d > 4 && n.nodded) { n.nodded = false; q.face(q.P.face.mood); }
      if (n.nod > 0) { n.nod -= dt; q.more('head', Math.sin((0.7 - n.nod) / 0.7 * Math.PI) * 0.3, THREE.MathUtils.clamp(Math.atan2(dx, dz) - q.g.rotation.y, -0.9, 0.9) * 0.6); }
      if ((n.dir > 0 && pos.z > n.z1) || (n.dir < 0 && pos.z < n.z0)) n.pause = 1 + Math.random() * 2.5;
    }
    // dogs
    for (const D of dogs) {
      const q = D.d, pos = q.g.position, d = Math.hypot(p.x - pos.x, p.z - pos.z);
      D.wag += (d < 3 ? 1 : 0.1 - D.wag) * dt * 2; D.wag = THREE.MathUtils.clamp(D.wag, 0, 1);
      q.tail.rotation.z = Math.sin(T * 14) * 0.6 * D.wag;
      if (D.state === 'lie') {
        q.body.position.y = 0.14 + Math.sin(T * 1.6) * 0.006;
        for (const [i, l] of q.legs.entries()) l.rotation.x = i < 2 ? -1.45 : -1.35;
        D.lift += ((d < 2.5 ? 1 : 0) - D.lift) * dt * 2;
        q.head.position.y = 0.1 - 0.12 * (1 - D.lift); q.head.rotation.x = 0.3 * (1 - D.lift);
        q.head.rotation.y = D.lift * THREE.MathUtils.clamp(Math.atan2(p.x - pos.x, p.z - pos.z) - q.g.rotation.y, -1, 1);
        q.tail.rotation.x = -1.6; continue;
      }
      D.t -= dt;
      if (d < 1.1 && D.state !== 'flee') {                                          // too close: trot off down the lane
        D.state = 'flee'; D.t = 2.5;
        D.target.set(THREE.MathUtils.clamp(pos.x + (pos.x - p.x) * 2, 16.6, 19.4), 0, THREE.MathUtils.clamp(pos.z + Math.sign(pos.z - p.z || 1) * 4, 31, 50));
      }
      if (D.state === 'idle' && D.t <= 0) { D.state = 'walk'; D.target.set(16.6 + Math.random() * 2.8, 0, 31 + Math.random() * 19); }
      if (D.state === 'walk' || D.state === 'flee') {
        tmp.subVectors(D.target, pos); tmp.y = 0; const dist = tmp.length(), sp = D.state === 'flee' ? 1.6 : 0.65;
        if (dist < 0.15) { D.state = Math.random() < 0.5 ? 'sniff' : 'sit'; D.t = 2 + Math.random() * 4; }
        else {
          const hd = Math.atan2(tmp.x, tmp.z); let dh = hd - D.heading; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
          D.heading += dh * Math.min(1, dt * 5); q.g.rotation.y = D.heading;
          pos.addScaledVector(tmp.normalize(), Math.min(dist, sp * dt));
          D.ph += dt * sp * 11;
          const s = Math.sin(D.ph), a = D.state === 'flee' ? 0.7 : 0.45;
          q.legs[0].rotation.x = q.legs[3].rotation.x = s * a; q.legs[1].rotation.x = q.legs[2].rotation.x = -s * a;
          q.body.position.y = 0.36 + Math.abs(Math.cos(D.ph)) * 0.015; q.body.rotation.x = 0;
          q.head.rotation.x = 0.1 + Math.sin(D.ph * 0.5) * 0.04; q.tail.rotation.x = -2.3;
        }
      } else if (D.state === 'sniff') {
        for (const l of q.legs) l.rotation.x *= 0.8;
        q.head.rotation.x = 0.7 + Math.sin(T * 9) * 0.05; q.body.position.y = 0.34; q.body.rotation.x = 0.08;
        if (D.t <= 0) D.state = 'idle', D.t = 1;
      } else if (D.state === 'sit') {
        q.body.rotation.x = -0.45; q.body.position.y = 0.27;
        q.legs[0].rotation.x = q.legs[1].rotation.x = 0.4; q.legs[2].rotation.x = q.legs[3].rotation.x = -1.2;
        q.head.rotation.x = -0.25; q.head.rotation.y = d < 4 ? THREE.MathUtils.clamp(Math.atan2(p.x - pos.x, p.z - pos.z) - q.g.rotation.y, -1, 1) : Math.sin(T * 0.5) * 0.4;
        if (D.t <= 0) { D.state = 'idle'; D.t = 1; q.body.rotation.x = 0; q.head.rotation.y = 0; }
      } else { for (const l of q.legs) l.rotation.x *= 0.8; q.body.position.y = 0.36; }
    }
    ctail.rotation.z = Math.sin(T * 1.3) * 0.5; chd.rotation.y = Math.sin(T * 0.4) * 0.6;
    // pigeons
    const fd = Math.hypot(p.x - (TX + 2.3), p.z - (TZ + 2.2));
    if (flock === 'ground' && fd < 2.4) { flock = 'up'; flockT = 0; for (const b of pigeons) { b.from.copy(b.o.position); b.to.copy(b.perch); b.t = 0; } }
    if (flock === 'up') { flockT += dt; if (flockT > 9 && fd > 4.5) { flock = 'down'; for (const b of pigeons) { b.from.copy(b.o.position); b.to.copy(b.home); b.t = 0; } } }
    for (const b of pigeons) {
      if (b.t < 1) {
        b.t = Math.min(1, b.t + dt / (flock === 'up' ? 1.1 : 2.2));
        const k = b.t * b.t * (3 - 2 * b.t);
        b.o.position.lerpVectors(b.from, b.to, k); b.o.position.y += Math.sin(b.t * Math.PI) * 1.2;
        b.o.rotation.y = Math.atan2(b.to.x - b.from.x, b.to.z - b.from.z); b.o.rotation.z = Math.sin(T * 40 + b.ph) * 0.4 * (1 - b.t);
      } else if (flock === 'ground' || flock === 'down') {
        if (flock === 'down') flock = 'ground';
        b.peck -= dt; b.head.position.y = 0.07 - (b.peck < 0.25 && b.peck > 0 ? 0.06 : 0); b.head.position.z = 0.08 + (b.peck < 0.25 && b.peck > 0 ? 0.03 : 0);
        if (b.peck < 0) { b.peck = 0.6 + Math.random() * 2; b.o.rotation.y += (Math.random() - 0.5) * 1.5; }
        b.o.rotation.z = 0;
      }
    }
    for (const tr of traffic) {
      if (tr.wait > 0) { tr.wait -= dt; continue; }
      tr.v.position.x += tr.dir * tr.speed * dt;
      if (tr.v.position.x > 40 || tr.v.position.x < -4) { tr.v.position.x = tr.dir > 0 ? -4 : 40; tr.wait = 2 + Math.random() * 6; }
    }
  }

  return {
    group: g, update, inside, venues: VENUES,
    setPhase: ph => { forced = ph; phaseCheck = 0; },             // dev: 'day' | 'dusk' | 'night' | 'dawn' | null (India time)
    seats: { bench: [20.2, 27.4], stools: stools.map(([x, z]) => [x, z]) },
    zone: { name: 'the city', x0: X0, x1: X1, z0: Z0, z1: Z1, at: [CITY_ENTRY.x, CITY_ENTRY.z] },
  };
}
