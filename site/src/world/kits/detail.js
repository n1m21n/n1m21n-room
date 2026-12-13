// Plan 20, the detail pass (research/open-world/20-detail-pass.md): what makes a room read as used, at no frame cost.
// A room's detail is at most three draw calls, whatever is in it:
//   decals  wear and baked light (T1b, T6): flat quads in ONE shared material, drawn in the fill pass only (GLASS_LAYER)
//           with 2x multiply blending: 0.5 grey is no change, darker is grime / contact shadow / corner shade. They
//           write no depth, cast nothing, carry no ink and no collision; ?dbg views see them as neutral
//   cards   clutter (T2): thin boxes whose UVs point into one seeded 1024 px atlas (papers, files, notices, calendars,
//           clocks, posters, name plates...), merged into one mesh in ONE shared toon material, plus its ink hull
// The atlas material is not one of parts.js' shared tmat materials on purpose: a bake keeps the detail meshes apart
// (parts.js bakeSteps keeps what is not in MATS_SET), so each room's detail stays one object the runtime can hide when
// the camera is not near that room (T7, world/interiors.js). userData.detail = [x0, y0, z0, x1, y1, z1] its box.
// Rules (plan 20 section 6): no piece has its own material; nothing collides (phys 'none'), so no use point or reach
// cell is ever blocked; same plan seed -> same detail.
import * as THREE from 'three';
import { rng, childSeed } from '../seed.js';
import { toon, addInk, shared, GLASS_LAYER } from '../../look.js';
import { canvasTex, due } from '../parts.js';
import { wallLen, wallToRoom } from '../layout.js';
import { DETAIL_TIER } from '../finishes.js';

// ---------- the clutter atlas: 8 x 8 cells of 128 px, drawn once per page load, seed fixed (the same everywhere) ----------
const AS = 1024, N = 8, CS = AS / N;
export const CELL = {
  spines: [0, 1, 2, 3, 4, 5], files: [6, 7, 8, 9], papers: [10, 11, 12, 13], jar: [14, 15], poster: [16, 17, 18, 19, 20, 21],
  notice: [22, 23, 24, 25, 26, 27], calendar: [28, 29], clock: [30], plate: [31], token: [32], board: [33], frame: [34, 35, 36],
  cert: [37, 38], map: [39], carton: [40, 41], mug: [42, 43], phone: [44], register: [45, 46], pens: [47], switch: [48], chart: [49, 50],
  steel: [51], tea: [52], ceramic: [53], bakelite: [54], wood: [55],   // plain surfaces for the near props (T3)
  coat: [56], sandal: [57], broom: [58], newspaper: [59], silence: [60], photo: [61], pennant: [62], rod: [63],   // traces (L3) and story (L5)
};
const INKC = '#14101E', PAPER = ['#F4EFE0', '#EDE6D2', '#F8F5EC', '#E9E1C8'], BRIGHT = ['#C8402E', '#2E5E8C', '#E0A42E', '#3E7A52', '#7A3E6E', '#D9743A', '#1F3A5A'];
const lines = (g, r, x0, y0, w, h, n, col = 'rgba(20,16,30,0.55)', lw = 3) => {
  g.fillStyle = col;
  for (let i = 0; i < n; i++) { const y = y0 + (i + 0.5) * h / n; g.fillRect(x0, y - lw / 2, w * r.range(0.45, 1), lw); }
};
const frameRect = (g, x, y, w, h, lw = 4) => { g.strokeStyle = INKC; g.lineWidth = lw; g.strokeRect(x, y, w, h); };
const DRAW = {
  spines(g, r) {                                    // a row of books on a shelf, spine out
    let x = 0;
    while (x < CS) {
      const w = r.range(8, 20), h = r.range(80, 124), c = r.pick(BRIGHT.concat(['#8C5A3C', '#5E4128', '#B9C6D9', '#D9C48E']));
      g.fillStyle = c; g.fillRect(x, CS - h, w, h); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x + 2, CS - h + 10, w - 4, 3); g.fillRect(x + 2, CS - 18, w - 4, 2);
      g.fillStyle = INKC; g.fillRect(x + w - 1, CS - h, 1.5, h); x += w;
    }
  },
  files(g, r) {                                     // a stack of office files from the side, tied with a red tape
    let y = CS;
    while (y > 4) {
      const h = r.range(7, 16); y -= h;
      g.fillStyle = r.pick(['#E8D9A8', '#D9C48E', '#F0E6C4', '#C9B27A', '#B9C6D9', '#E8D9A8']); g.fillRect(r.range(0, 8), y, CS - r.range(0, 12), h - 1);
      g.fillStyle = 'rgba(20,16,30,0.5)'; g.fillRect(0, y + h - 1.5, CS, 1.5);
    }
    g.fillStyle = '#B3262E'; g.fillRect(CS * r.range(0.3, 0.6), 0, 5, CS);
  },
  papers(g, r) {                                    // a loose pile of sheets from above
    for (let k = 0; k < 4; k++) {
      g.save(); g.translate(CS / 2 + r.jitter(10), CS / 2 + r.jitter(10)); g.rotate(r.jitter(0.25));
      g.fillStyle = r.pick(PAPER); g.fillRect(-48, -58, 96, 116); g.strokeStyle = 'rgba(20,16,30,0.35)'; g.lineWidth = 1.5; g.strokeRect(-48, -58, 96, 116);
      if (k === 3) lines(g, r, -38, -46, 76, 92, 12, 'rgba(20,16,30,0.45)', 2);
      g.restore();
    }
  },
  jar(g, r) {                                       // a glass jar / tin, front
    const c = r.pick(BRIGHT); g.fillStyle = r.chance(0.5) ? '#C9D6D2' : '#9AA0A6'; g.fillRect(20, 14, 88, 114);
    g.fillStyle = c; g.fillRect(20, 50, 88, 46); g.fillStyle = '#F8F5EC'; g.fillRect(34, 62, 60, 8); g.fillRect(34, 76, 40, 6);
    g.fillStyle = INKC; g.fillRect(16, 6, 96, 12); frameRect(g, 20, 14, 88, 114, 3);
  },
  poster(g, r) {                                    // a public poster: a colour field, a shape, a title bar
    const a = r.pick(BRIGHT), b = r.pick(PAPER); g.fillStyle = b; g.fillRect(0, 0, CS, CS);
    g.fillStyle = a; if (r.chance(0.5)) { g.beginPath(); g.arc(64, 56, r.range(26, 40), 0, 7); g.fill(); } else g.fillRect(14, 14, 100, r.range(50, 74));
    g.fillStyle = INKC; g.fillRect(14, 96, 100, 10); g.fillStyle = 'rgba(20,16,30,0.5)'; g.fillRect(14, 112, 70, 4);
    frameRect(g, 2, 2, CS - 4, CS - 4, 3);
  },
  notice(g, r) {                                    // a typed notice: a heading, lines, a round office stamp, a pin
    g.fillStyle = r.pick(PAPER); g.fillRect(8, 0, CS - 16, CS);
    g.fillStyle = INKC; g.fillRect(28, 12, 72, 7); lines(g, r, 20, 28, 88, 70, 10, 'rgba(20,16,30,0.5)', 2.5);
    g.strokeStyle = r.pick(['#3B4FA0', '#7A3E6E', '#2E5E8C']); g.lineWidth = 2.5; g.beginPath(); g.arc(88, 110, 11, 0, 7); g.stroke();
    g.fillStyle = r.pick(['#C8402E', '#E0A42E', '#2E5E8C']); g.beginPath(); g.arc(64, 6, 4, 0, 7); g.fill();
  },
  calendar(g, r) {                                  // a wall calendar: a picture over a month grid
    g.fillStyle = '#F8F5EC'; g.fillRect(10, 0, 108, 128); g.fillStyle = r.pick(BRIGHT); g.fillRect(10, 0, 108, 54);
    g.fillStyle = 'rgba(255,255,255,0.4)'; g.beginPath(); g.arc(64, 34, 14, 0, 7); g.fill();
    g.fillStyle = '#C8402E'; g.fillRect(16, 60, 96, 8);
    g.fillStyle = 'rgba(20,16,30,0.55)'; for (let j = 0; j < 5; j++) for (let i = 0; i < 7; i++) g.fillRect(18 + i * 13.5, 74 + j * 10, 7, 5);
  },
  clock(g) {                                        // a round wall clock, ten past ten
    g.fillStyle = '#F8F5EC'; g.beginPath(); g.arc(64, 64, 58, 0, 7); g.fill(); g.strokeStyle = INKC; g.lineWidth = 7; g.stroke();
    g.fillStyle = INKC; for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; g.fillRect(64 + Math.sin(a) * 46 - 2, 64 - Math.cos(a) * 46 - 2, 4, 4); }
    g.lineWidth = 5; g.beginPath(); g.moveTo(64, 64); g.lineTo(38, 50); g.moveTo(64, 64); g.lineTo(96, 40); g.stroke();
  },
  plate(g) {                                        // a desk name plate: brass letters on dark wood
    g.fillStyle = '#3A2418'; g.fillRect(0, 34, 128, 60); g.fillStyle = '#D9B45A'; g.fillRect(14, 50, 100, 9); g.fillRect(30, 66, 68, 6);
  },
  token(g) {                                        // a token display: red seven-segment numbers on black
    g.fillStyle = '#121212'; g.fillRect(0, 24, 128, 80); g.fillStyle = '#E8402E';
    for (const x of [16, 52, 88]) { g.fillRect(x, 40, 24, 5); g.fillRect(x, 60, 24, 5); g.fillRect(x, 82, 24, 5); g.fillRect(x + 20, 42, 5, 42); }
  },
  board(g) {                                        // a small hours board, chalk on black
    g.fillStyle = '#26302A'; g.fillRect(4, 18, 120, 92); g.strokeStyle = '#8C5A3C'; g.lineWidth = 6; g.strokeRect(4, 18, 120, 92);
    g.fillStyle = '#EDEDE4'; g.font = 'bold 15px sans-serif'; g.textBaseline = 'middle'; g.fillText('10 - 5', 20, 40); g.fillText('LUNCH 1-2', 20, 62);
    g.fillRect(20, 80, 70, 4); g.fillRect(20, 94, 52, 4);
  },
  frame(g, r) {                                     // a framed picture: a landscape in a wooden frame
    g.fillStyle = r.pick(['#5E4128', '#8C5A3C', '#C9A24A', INKC]); g.fillRect(0, 12, 128, 104);
    g.fillStyle = r.pick(['#BFD6E2', '#E8D9A8', '#F2C9A0']); g.fillRect(10, 22, 108, 84);
    g.fillStyle = r.pick(['#3E7A52', '#5E7C6A', '#7A8A4A']); g.beginPath(); g.moveTo(10, 106); g.lineTo(46, 58); g.lineTo(72, 84); g.lineTo(94, 64); g.lineTo(118, 106); g.fill();
    g.fillStyle = '#E8A04A'; g.beginPath(); g.arc(90, 44, 9, 0, 7); g.fill();
  },
  cert(g) {                                         // a framed certificate: cream, a border, a seal
    g.fillStyle = '#3A2418'; g.fillRect(4, 16, 120, 96); g.fillStyle = '#F4EAD0'; g.fillRect(12, 24, 104, 80);
    g.strokeStyle = '#B08A3A'; g.lineWidth = 2; g.strokeRect(18, 30, 92, 68);
    g.fillStyle = 'rgba(20,16,30,0.6)'; g.fillRect(36, 40, 56, 5); g.fillRect(28, 56, 72, 3); g.fillRect(34, 64, 60, 3);
    g.fillStyle = '#C8402E'; g.beginPath(); g.arc(88, 86, 8, 0, 7); g.fill();
  },
  map(g, r) {                                       // a district map: blocks, a river, roads
    g.fillStyle = '#EFE6C8'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#9CC2D6'; g.beginPath(); g.moveTo(0, 80); g.bezierCurveTo(40, 60, 80, 110, 128, 84); g.lineTo(128, 96); g.bezierCurveTo(80, 122, 40, 72, 0, 92); g.fill();
    g.fillStyle = '#D9C9A0'; for (let i = 0; i < 14; i++) g.fillRect(r.range(4, 110), r.range(4, 60), r.range(8, 18), r.range(6, 14));
    g.strokeStyle = '#C8402E'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 40); g.lineTo(128, 52); g.moveTo(60, 0); g.lineTo(70, 128); g.stroke(); frameRect(g, 1, 1, 126, 126, 3);
  },
  carton(g) {                                       // a carton's face: brown, tape, arrows
    g.fillStyle = '#B98A5A'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#D2B48A'; g.fillRect(0, 56, 128, 16);
    g.fillStyle = INKC; for (const x of [28, 92]) { g.fillRect(x - 2, 88, 4, 22); g.beginPath(); g.moveTo(x - 9, 92); g.lineTo(x, 80); g.lineTo(x + 9, 92); g.fill(); }
  },
  mug(g, r) {                                       // a steel tumbler or a mug, front
    if (r.chance(0.5)) { g.fillStyle = '#B9BEC4'; g.beginPath(); g.moveTo(34, 10); g.lineTo(94, 10); g.lineTo(86, 124); g.lineTo(42, 124); g.fill(); g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(48, 16, 8, 100); }
    else { g.fillStyle = r.pick(BRIGHT); g.fillRect(28, 24, 64, 96); g.strokeStyle = g.fillStyle; g.lineWidth = 9; g.beginPath(); g.arc(94, 70, 18, -1.4, 1.4); g.stroke(); }
  },
  phone(g) {                                        // a desk phone from above
    g.fillStyle = '#2A2A2E'; g.fillRect(14, 20, 100, 92); g.fillStyle = '#121214'; g.fillRect(18, 22, 92, 26);
    g.fillStyle = '#C9C9C4'; for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) g.fillRect(36 + i * 20, 58 + j * 12, 12, 8);
  },
  register(g, r) {                                  // an open register / ledger from above
    g.fillStyle = r.pick(['#7A2E2E', '#1F3A5A', '#3E5A3A']); g.fillRect(0, 10, 128, 108); g.fillStyle = '#F4EFE0'; g.fillRect(6, 14, 56, 100); g.fillRect(66, 14, 56, 100);
    g.fillStyle = 'rgba(46,94,140,0.5)'; for (let j = 0; j < 12; j++) { g.fillRect(8, 20 + j * 8, 52, 1); g.fillRect(68, 20 + j * 8, 52, 1); }
    lines(g, r, 10, 20, 46, 60, 8, 'rgba(20,16,30,0.6)', 2);
  },
  pens(g) {                                         // a pen stand, front
    g.fillStyle = '#2E5E8C'; g.fillRect(16, 0, 4, 80); g.fillStyle = '#C8402E'; g.fillRect(40, 8, 4, 72); g.fillStyle = INKC; g.fillRect(64, 4, 4, 76);
    g.fillStyle = '#E0A42E'; g.fillRect(80, 14, 6, 66); g.fillStyle = '#5E6A70'; g.fillRect(8, 64, 90, 64);
  },
  switch(g) {                                       // a switch board: a cream plate, a row of switches
    g.fillStyle = '#EFE9D8'; g.fillRect(6, 30, 116, 68); frameRect(g, 6, 30, 116, 68, 3);
    g.fillStyle = INKC; for (let i = 0; i < 5; i++) g.fillRect(18 + i * 20, 46, 10, 18); g.fillStyle = '#C8402E'; g.fillRect(102, 76, 8, 8);
  },
  steel(g) {                                        // brushed steel: a tumbler, a pad's tin, a bell
    const gr = g.createLinearGradient(0, 0, 128, 0); gr.addColorStop(0, '#8E929C'); gr.addColorStop(0.35, '#E4E6EA'); gr.addColorStop(0.6, '#A9ADB6'); gr.addColorStop(1, '#7C808A');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  },
  tea(g) {                                          // a tea glass: tea in the lower part, glass above (v up)
    g.fillStyle = '#D9E2E4'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#A8642E'; g.fillRect(0, 40, 128, 88); g.fillStyle = '#E8D2A8'; g.fillRect(0, 36, 128, 6);
    g.fillStyle = 'rgba(255,255,255,0.5)'; for (let i = 0; i < 8; i++) g.fillRect(i * 16 + 2, 0, 3, 128);   // the facets
  },
  ceramic(g) {                                      // a white cup with a blue band
    g.fillStyle = '#F2EEE4'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#2E5E8C'; g.fillRect(0, 22, 128, 10);
  },
  bakelite(g) {                                     // the phone's black, a dull sheen
    g.fillStyle = '#1C1A22'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#3A3742'; g.fillRect(0, 8, 128, 14);
  },
  wood(g, r) {                                      // a stamp's handle
    g.fillStyle = '#8A5A32'; g.fillRect(0, 0, 128, 128); g.strokeStyle = 'rgba(60,34,16,0.5)'; g.lineWidth = 2;
    for (let i = 0; i < 9; i++) { g.beginPath(); const y = r.range(0, 128); g.moveTo(0, y); g.bezierCurveTo(40, y + r.jitter(10), 90, y + r.jitter(10), 128, y); g.stroke(); }
  },
  coat(g, r) {                                      // a coat on a peg, front: shoulders, lapels, a pocket
    const c = r.pick(['#3A3A48', '#5E4128', '#2E3E5A', '#6A6A5E', '#7A2E2E']);
    g.fillStyle = '#5E4128'; g.fillRect(58, 0, 12, 10);
    g.fillStyle = c; g.beginPath(); g.moveTo(64, 8); g.lineTo(104, 22); g.lineTo(116, 124); g.lineTo(12, 124); g.lineTo(24, 22); g.closePath(); g.fill();
    g.fillStyle = 'rgba(20,16,30,0.45)'; g.beginPath(); g.moveTo(64, 10); g.lineTo(52, 60); g.lineTo(64, 124); g.lineTo(76, 60); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(24, 24, 6, 96); g.fillStyle = 'rgba(20,16,30,0.4)'; g.fillRect(80, 84, 22, 4);
  },
  sandal(g, r) {                                   // a rubber sandal from above: sole and a V strap (v runs heel to toe)
    g.fillStyle = r.pick(['#2E5E8C', '#5E4128', '#C8402E', '#3A3A48']); g.beginPath(); g.ellipse(64, 64, 30, 60, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.25)'; g.beginPath(); g.ellipse(64, 64, 24, 54, 0, 0, 7); g.fill();
    g.strokeStyle = r.pick(['#E8E2D0', '#3E7A52', '#1F3A5A']); g.lineWidth = 7; g.beginPath(); g.moveTo(38, 70); g.lineTo(64, 26); g.lineTo(90, 70); g.stroke();
  },
  broom(g, r) {                                     // a grass broom: straw with a cloth band
    g.fillStyle = '#C9A85A'; g.fillRect(0, 0, 128, 128); g.strokeStyle = 'rgba(94,65,40,0.55)'; g.lineWidth = 2;
    for (let i = 0; i < 26; i++) { const x = r.range(0, 128); g.beginPath(); g.moveTo(x, 0); g.lineTo(x + r.jitter(6), 128); g.stroke(); }
    g.fillStyle = r.pick(['#C8402E', '#2E5E8C', '#3E7A52']); g.fillRect(0, 96, 128, 14);
  },
  newspaper(g, r) {                                 // a newspaper page: a masthead, a picture, columns
    g.fillStyle = '#E6E2D6'; g.fillRect(0, 0, 128, 128); g.fillStyle = INKC; g.fillRect(8, 6, 112, 14);
    g.fillStyle = '#8A8A86'; g.fillRect(8, 26, 54, 40);
    for (let c = 0; c < 3; c++) lines(g, r, 8 + (c > 0 ? 58 : 0) + (c > 1 ? 28 : 0), c ? 26 : 70, c ? 24 : 54, c ? 96 : 52, c ? 14 : 8, 'rgba(20,16,30,0.5)', 2);
  },
  silence(g) {                                      // a "SILENCE" board
    g.fillStyle = '#F4EFE0'; g.fillRect(0, 34, 128, 60); g.strokeStyle = '#C8402E'; g.lineWidth = 6; g.strokeRect(4, 38, 120, 52);
    g.fillStyle = '#C8402E'; g.font = 'bold 24px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SILENCE', 64, 65);
  },
  photo(g, r) {                                     // a small family photo: a sky, two people
    g.fillStyle = '#F2EEE4'; g.fillRect(4, 16, 120, 96); g.fillStyle = r.pick(['#BFD6E2', '#D9C48E', '#C9B8A0']); g.fillRect(12, 24, 104, 80);
    g.fillStyle = '#3E5A3A'; g.fillRect(12, 84, 104, 20);
    for (const x of [48, 80]) { g.fillStyle = r.pick(BRIGHT); g.fillRect(x - 10, 56, 20, 40); g.fillStyle = '#8C5A3C'; g.beginPath(); g.arc(x, 48, 8, 0, 7); g.fill(); }
  },
  pennant(g) {                                      // the town's desk pennant: maroon with a gold disc (no real flag)
    g.fillStyle = '#7A2E3E'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#E0A42E'; g.beginPath(); g.arc(64, 64, 26, 0, 7); g.fill();
    g.fillStyle = '#7A2E3E'; g.beginPath(); g.arc(64, 64, 14, 0, 7); g.fill();
  },
  rod(g, r) {                                       // a newspaper hung on a reading-room rod
    DRAW.newspaper(g, r); g.fillStyle = '#5E4128'; g.fillRect(0, 0, 128, 10); g.fillStyle = 'rgba(20,16,30,0.35)'; g.fillRect(0, 10, 128, 3);
  },
  chart(g, r) {                                     // a bar chart on a sheet
    g.fillStyle = '#F8F5EC'; g.fillRect(0, 0, 128, 128); g.fillStyle = INKC; g.fillRect(16, 10, 2, 104); g.fillRect(16, 112, 104, 2);
    for (let i = 0; i < 6; i++) { const h = r.range(20, 90); g.fillStyle = BRIGHT[i % BRIGHT.length]; g.fillRect(24 + i * 16, 112 - h, 11, h); }
    frameRect(g, 1, 1, 126, 126, 2);
  },
};
let ATLAS = null, AMAT = null, DMAT = null;
export function atlas() {
  if (ATLAS) return ATLAS;
  const r = rng(childSeed(20, 'detail-atlas'));
  ATLAS = canvasTex(AS, AS, g => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, AS, AS);
    for (const [k, cells] of Object.entries(CELL)) for (const c of cells) {
      g.save(); g.translate((c % N) * CS, Math.floor(c / N) * CS); g.beginPath(); g.rect(0, 0, CS, CS); g.clip();
      g.fillStyle = '#808080'; g.fillRect(0, 0, CS, CS); DRAW[k](g, r.child(k + c)); g.restore();
    }
  }, false);
  ATLAS.userData.mat = 'paper';
  return ATLAS;
}
export const atlasMat = () => AMAT ||= Object.assign(toon('#ffffff', { map: atlas(), mat: 'paper' }), { name: 'detail-atlas' });

// ---------- the decal material: 2x multiply in the fill plate, alpha (coverage) kept ----------
const DECAL_VERT = /* glsl */`
attribute vec4 aTint; attribute float aShape;
varying vec4 vT; varying vec2 vUv; varying float vS; varying vec3 vW;
void main() {
  vT = aTint; vUv = uv; vS = aShape;
  vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const DECAL_FRAG = /* glsl */`
uniform float uDbg;
varying vec4 vT; varying vec2 vUv; varying float vS; varying vec3 vW;
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() {
  vec2 q = abs(vUv * 2.0 - 1.0);
  vec2 wp = vW.xz + vec2(vW.y * 0.73, -vW.y * 0.61);                 // world noise: neighbouring decals agree
  float nz = n2(wp * 2.7) * 0.6 + n2(wp * 9.1) * 0.4, f;
  if (vS < 0.5) f = 1.0 - smoothstep(0.2, 1.0, length(q));                                        // 0 blob
  else if (vS < 1.5) f = pow(1.0 - vUv.y, 2.0) * (1.0 - smoothstep(0.8, 1.0, q.x));               // 1 strip off an edge (v = 0)
  else if (vS < 2.5) f = (1.0 - smoothstep(0.45, 1.0, q.x)) * pow(1.0 - vUv.y, 1.2) * smoothstep(0.0, 0.08, vUv.y)
                         * (0.45 + 0.55 * n2(vec2(vUv.x * 11.0, vUv.y * 1.3) + vW.xz));          // 2 damp run down from an edge
  else if (vS < 3.5) f = (1.0 - smoothstep(0.55, 1.0, q.x)) * (1.0 - smoothstep(0.55, 1.0, q.y));  // 3 soft rectangle
  else f = pow(1.0 - smoothstep(0.0, 1.0, length(q)), 1.6);                                        // 4 a light's pool: smooth, no grain
  float k = clamp(f * vT.a * (vS > 3.5 ? 1.0 : mix(0.6, 1.25, nz)), 0.0, 1.0);
  vec3 c = mix(vec3(0.5), 0.5 * vT.rgb, k);
  if (uDbg > 0.5) c = vec3(0.5);
  gl_FragColor = vec4(c, 1.0);
}`;
export const decalMat = () => DMAT ||= new THREE.ShaderMaterial({
  name: 'detail-decal', uniforms: { uDbg: shared.uDbg }, vertexShader: DECAL_VERT, fragmentShader: DECAL_FRAG,
  transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
  blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
});

// ---------- builders ----------
// decals: d.quad(c, u, v, tint, k, shape): centre c, half vectors u (across) and v (from the edge, uv.y 0 -> 1)
function decalSet() {
  const P = [], U = [], T = [], S = [], I = [];
  return {
    quad(c, u, v, tint, k, shape) {
      const b = P.length / 3;
      for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        P.push(c[0] + su * u[0] + sv * v[0], c[1] + su * u[1] + sv * v[1], c[2] + su * u[2] + sv * v[2]); U.push((su + 1) / 2, (sv + 1) / 2);
        T.push(tint[0], tint[1], tint[2], k); S.push(shape);
      }
      I.push(b, b + 1, b + 2, b, b + 2, b + 3, b, b + 2, b + 1, b, b + 3, b + 2);   // both sides: a wall decal seen from either way
    },
    get n() { return P.length / 12; },
    mesh(name = 'detail cards') {
      if (!P.length) return null;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
      g.setAttribute('aTint', new THREE.Float32BufferAttribute(T, 4)); g.setAttribute('aShape', new THREE.Float32BufferAttribute(S, 1)); g.setIndex(I);
      g.computeBoundingSphere(); g.computeBoundingBox();
      const m = new THREE.Mesh(g, decalMat()); m.layers.set(GLASS_LAYER); m.renderOrder = -1; m.name = 'detail decals';
      return m;
    },
  };
}
// cards: c.card(cell, w, h, d, x, y, z, ry, lie): a w x h x d box at (x, y, z) turned ry; lie: its front (+z) face up
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
function cardSet() {
  const P = [], Nn = [], U = [], I = [], boxes = [];
  let count = 0;
  return {
    boxes,
    card(cell, w, h, d, x, y, z, ry = 0, lie = false) { this.geo(cell, new THREE.BoxGeometry(w, h, d), x, y, z, ry, lie); },
    // any small geometry with uvs, its uvs squeezed into one atlas cell, placed and merged in (cards and the near props)
    geo(cell, g, x, y, z, ry = 0, lie = false) {
      count++;
      if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
      const cu = (cell % N) / N, cv = 1 - (Math.floor(cell / N) + 1) / N, e = 2 / AS, s = 1 / N - 2 * e;
      _e.set(lie ? -Math.PI / 2 : 0, ry, 0, 'YXZ'); _m.compose(_p.set(x, y, z), _q.setFromEuler(_e), _s); g.applyMatrix4(_m);
      g.computeBoundingBox(); boxes.push([...g.boundingBox.min.toArray(), ...g.boundingBox.max.toArray()].map(v => +v.toFixed(3)));   // for the checks (tests/detail-check.mjs)
      const b = P.length / 3, pa = g.attributes.position.array, na = g.attributes.normal.array, ua = g.attributes.uv.array;
      for (let i = 0; i < pa.length; i++) { P.push(pa[i]); Nn.push(na[i]); }
      for (let i = 0; i < ua.length; i += 2) U.push(cu + e + ua[i] * s, cv + e + ua[i + 1] * s);
      for (const i of g.index.array) I.push(b + i);
      g.dispose();
    },
    get n() { return count; },
    mesh(name = 'detail cards') {
      if (!P.length) return null;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeBoundingSphere(); g.computeBoundingBox();
      const m = new THREE.Mesh(g, atlasMat()); m.name = name; addInk(m, 0.003);
      return m;
    },
  };
}
const pick = (r, k) => r.pick(CELL[k]);
// the finished group: phys 'none' (no collision box, nothing to bump into), each mesh carrying its box for the runtime
const boxOf = b => b.isEmpty() ? null : [b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z].map(v => +v.toFixed(3));
// near: [cardSet], one per desk: the touchable props (T3), each its own mesh that draws only within `reach` m (interiors.js)
function finishGroup(name, dec, crd, near = [], reach = NEAR) {
  const grp = new THREE.Group(); grp.name = name; grp.userData.phys = 'none';
  const b = new THREE.Box3();
  for (const m of [dec.mesh(), crd.mesh()]) if (m) { grp.add(m); b.union(m.geometry.boundingBox); }
  const box = boxOf(b);
  grp.traverse(o => { if (o.isMesh) o.userData.detail = box; });
  let props = 0;
  for (const ps of near) {
    const m = ps.mesh('detail props'); if (!m) continue;
    props += ps.n; m.userData.detail = boxOf(m.geometry.boundingBox); m.userData.near = reach; m.children.forEach(h => { h.userData.detail = m.userData.detail; });
    grp.add(m); b.union(m.geometry.boundingBox);
  }
  grp.userData.detail = boxOf(b); grp.userData.counts = { decals: dec.n, cards: crd.n, props }; grp.userData.cardBoxes = crd.boxes;
  grp.userData.propBoxes = near.flatMap(ps => ps.boxes);
  return grp;
}

// ---------- the near props (T3): small things people pick up, real meshes only within NEAR m (2 m on the tablet tier) ----------
const NEAR = 3, NEAR_LOW = 2, MAX_NEAR = 6;   // at most 6 desks a room carry props: 6 meshes + their ink, inside the 20-call budget
const cyl = (rt, rb, h, n = 8, open = false) => new THREE.CylinderGeometry(rt, rb, h, n, 1, open);
// prop(set, kind, x, top, z, ry): kind stood on a top at height `top`; returns its footprint radius (m)
const PROPS = {
  tea:     (ps, x, y, z) => { ps.geo(CELL.tea[0], cyl(0.032, 0.026, 0.09), x, y + 0.045, z); return 0.035; },
  tumbler: (ps, x, y, z) => { ps.geo(CELL.steel[0], cyl(0.036, 0.03, 0.11), x, y + 0.055, z); return 0.04; },
  cup:     (ps, x, y, z, ry) => { ps.geo(CELL.ceramic[0], cyl(0.04, 0.034, 0.08), x, y + 0.04, z); ps.geo(CELL.ceramic[0], new THREE.TorusGeometry(0.022, 0.006, 4, 6, Math.PI), x + 0.045 * Math.cos(ry), y + 0.04, z - 0.045 * Math.sin(ry), ry + Math.PI / 2); return 0.05; },
  phone:   (ps, x, y, z, ry) => {
    const c = Math.cos(ry), s = Math.sin(ry), P = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    ps.geo(CELL.bakelite[0], new THREE.BoxGeometry(0.19, 0.06, 0.17), x, y + 0.03, z, ry);
    let p = P(0, 0.01); ps.geo(CELL.bakelite[0], new THREE.BoxGeometry(0.2, 0.035, 0.05), p[0], y + 0.08, p[1], ry);   // the handset on its cradle
    p = P(0, 0.07); ps.geo(CELL.steel[0], cyl(0.035, 0.035, 0.008, 10), p[0], y + 0.062, p[1]);                       // the dial
    return 0.13;
  },
  stamp:   (ps, x, y, z, ry) => {
    const c = Math.cos(ry), s = Math.sin(ry), P = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    ps.geo(CELL.steel[0], new THREE.BoxGeometry(0.11, 0.018, 0.075), x, y + 0.009, z, ry);                            // the pad's tin
    const p = P(0.1, 0); ps.geo(CELL.wood[0], cyl(0.014, 0.018, 0.07, 6), p[0], y + 0.055, p[1]); ps.geo(CELL.bakelite[0], new THREE.BoxGeometry(0.055, 0.02, 0.035), p[0], y + 0.01, p[1], ry);
    return 0.12;
  },
  specs:   (ps, x, y, z, ry) => {                                                                                    // spectacles left folded on the table
    const c = Math.cos(ry), s = Math.sin(ry);
    for (const k of [-1, 1]) ps.geo(CELL.bakelite[0], new THREE.TorusGeometry(0.024, 0.004, 3, 8), x + k * 0.028 * c, y + 0.006, z - k * 0.028 * s, ry, true);
    return 0.06;
  },
  plate:   (ps, x, y, z) => { ps.geo(CELL.steel[0], cyl(0.13, 0.12, 0.012, 12), x, y + 0.006, z); ps.geo(CELL.steel[0], cyl(0.035, 0.028, 0.03, 8), x + 0.06, y + 0.027, z - 0.03); return 0.13; },   // a steel plate and its katori
  jug:     (ps, x, y, z) => { ps.geo(CELL.steel[0], cyl(0.05, 0.065, 0.19, 8), x, y + 0.095, z); return 0.065; },
  lunchbox:  (ps, x, y, z) => { for (let i = 0; i < 3; i++) ps.geo(CELL.steel[0], cyl(0.065, 0.065, 0.05, 8), x, y + 0.025 + i * 0.052, z); ps.geo(CELL.steel[0], new THREE.TorusGeometry(0.035, 0.005, 3, 6, Math.PI), x, y + 0.154, z); return 0.07; },
  bottle:  (ps, x, y, z) => { ps.geo(CELL.tea[0], cyl(0.025, 0.028, 0.11, 6), x, y + 0.055, z); ps.geo(CELL.bakelite[0], cyl(0.012, 0.012, 0.02, 5), x, y + 0.12, z); return 0.03; },
  ashtray: (ps, x, y, z) => { ps.geo(CELL.steel[0], cyl(0.055, 0.045, 0.022, 10), x, y + 0.011, z); return 0.06; },
  flag:    (ps, x, y, z, ry) => {                                                                                    // a desk pennant on a little pole
    ps.geo(CELL.wood[0], cyl(0.035, 0.04, 0.015, 8), x, y + 0.0075, z); ps.geo(CELL.steel[0], cyl(0.004, 0.004, 0.18, 4), x, y + 0.105, z);
    const c = Math.cos(ry), s = Math.sin(ry); ps.geo(CELL.pennant[0], new THREE.BoxGeometry(0.12, 0.075, 0.003), x + 0.06 * c, y + 0.155, z - 0.06 * s, ry);
    return 0.05;
  },
  bell:    (ps, x, y, z) => { ps.geo(CELL.steel[0], new THREE.SphereGeometry(0.04, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2), x, y, z); ps.geo(CELL.steel[0], cyl(0.006, 0.006, 0.02, 5), x, y + 0.045, z); return 0.045; },
};
// what lies on each kind of top (T2 cards, T3 props): the furniture's own top, not its pulled-out chairs (bw x bd)
const P_DESK = ['papers', 'papers', 'files', 'register', 'pens'];
const TOPS = {
  office_desk:     { cards: P_DESK, props: ['tea', 'stamp', 'phone', 'tumbler', 'specs', 'ashtray'] },
  officer_desk:    { cards: [...P_DESK, 'photo'], props: ['bell', 'tea', 'phone', 'stamp', 'specs', 'flag'], plate: true },
  issue_desk:      { cards: ['register', 'register', 'papers', 'pens'], props: ['stamp', 'tea', 'bell', 'specs'] },
  teacher_table:   { cards: ['register', 'papers', 'pens'], props: ['tumbler', 'cup', 'specs'] },
  staff_table:     { cards: ['papers', 'files', 'register', 'newspaper'], props: ['tea', 'cup', 'tea', 'lunchbox'] },
  reading_table:   { cards: ['newspaper', 'newspaper', 'papers', 'register'], props: ['tumbler', 'specs'] },
  desk:            { cards: ['papers', 'pens', 'files'], props: ['cup', 'tumbler'] },
  doctor_desk:     { cards: ['papers', 'register', 'pens'], props: ['stamp', 'tumbler', 'bottle'] },
  control_desk:    { cards: ['register', 'papers'], props: ['tea', 'phone'] },
  bar_table:       { cards: ['files', 'files', 'papers'], props: ['tumbler', 'specs'] },
  demo_table:      { cards: ['papers'], props: ['bottle', 'bottle', 'tumbler'] },
  work_table:      { cards: ['papers'], props: ['tea', 'tumbler'] },
  dining_table:    { cards: [], props: ['tumbler', 'plate', 'jug'] },
  dining:          { cards: [], props: ['tumbler', 'plate', 'jug'] },
  mess_table:      { cards: [], props: ['plate', 'plate', 'tumbler', 'jug'] },
  cafe_table:      { cards: [], props: ['tumbler', 'tea', 'plate', 'cup'] },
  nightstand:      { cards: [], props: ['tumbler', 'specs', 'jug'], n: 0 },
  counter_grille:  { cards: ['register', 'papers', 'pens'], props: ['stamp', 'tea'] },
  pharm_counter:   { cards: ['register', 'papers'], props: ['bottle', 'bottle', 'tumbler'] },
  reception_desk:  { cards: ['register', 'pens'], props: ['bell', 'phone'] },
  cash_counter:    { cards: ['register'], props: ['bell', 'tumbler'] },
  serving_counter: { cards: [], props: ['plate', 'jug', 'tumbler'] },
  kiosk_counter:   { cards: ['papers', 'newspaper'], props: ['tea'] },
};
export const DETAIL = {
  counter_hall: { wall: ['notice', 'notice', 'board', 'calendar', 'clock', 'poster', 'token'], n: [3, 5], track: ['counter_grille'], damp: 0.7, grime: 1.2 },
  office:       { wall: ['calendar', 'notice', 'chart', 'clock', 'frame', 'notice'], n: [2, 4], track: ['office_desk'], damp: 0.5, grime: 1 },
  cabin:        { wall: ['frame', 'cert', 'calendar', 'clock', 'map'], n: [2, 3], track: ['officer_desk'], damp: 0.3, grime: 0.7 },
  records:      { wall: ['notice', 'calendar', 'switch'], n: [1, 2], track: ['records_rack'], damp: 0.8, grime: 1.3 },
  waiting:      { wall: ['poster', 'notice', 'clock', 'notice', 'poster'], n: [2, 4], track: ['water_cooler', 'bench_steel'], damp: 0.6, grime: 1.2 },
  toilet:       { wall: ['notice'], n: [0, 1], track: [], damp: 0.9, grime: 1.4 },
  store:        { wall: ['notice'], n: [0, 1], track: ['store_rack'], damp: 0.8, grime: 1.3 },
  reading_room: { wall: ['silence', 'rod', 'rod', 'clock', 'notice', 'map'], n: [2, 5], track: ['issue_desk', 'reading_table'], damp: 0.4, grime: 0.9 },
  stacks:       { wall: ['silence', 'notice', 'clock'], n: [1, 2], track: ['issue_desk'], damp: 0.5, grime: 1 },
  classroom:    { wall: ['chart', 'map', 'poster', 'clock', 'calendar'], n: [2, 4], track: ['teacher_table'], damp: 0.5, grime: 1.1 },
  staff_room:   { wall: ['notice', 'calendar', 'clock', 'chart'], n: [2, 3], track: ['staff_table'], damp: 0.4, grime: 0.9 },
  // homes (the house kit)
  bedroom:      { wall: ['frame', 'calendar', 'poster', 'frame'], n: [1, 2], track: ['bed', 'wardrobe'], damp: 0.3, grime: 0.6 },
  living:       { wall: ['frame', 'calendar', 'frame', 'clock'], n: [1, 3], track: ['sofa'], damp: 0.3, grime: 0.6 },
  kitchen:      { wall: ['calendar', 'notice'], n: [1, 2], track: ['counter'], damp: 0.6, grime: 1.3 },
  bathroom:     { wall: [], n: [0, 0], track: ['basin', 'toilet'], damp: 1, grime: 1.2 },
  study:        { wall: ['map', 'calendar', 'cert', 'frame', 'chart'], n: [1, 3], track: ['desk'], damp: 0.3, grime: 0.7 },
  hall:         { wall: ['frame', 'calendar', 'clock'], n: [1, 2], track: [], damp: 0.4, grime: 0.8 },
  // learning
  lab:          { wall: ['chart', 'chart', 'notice', 'poster'], n: [1, 3], track: ['demo_table', 'lab_bench'], damp: 0.5, grime: 1.1 },
  workshop:     { wall: ['notice', 'chart', 'calendar'], n: [1, 2], track: ['workbench', 'lathe'], damp: 0.6, grime: 1.5 },
  creche:       { wall: ['poster', 'chart', 'poster', 'map'], n: [2, 4], track: ['toy_shelf'], damp: 0.3, grime: 0.8 },
  // care
  consult_room: { wall: ['cert', 'calendar', 'notice', 'chart'], n: [1, 3], track: ['doctor_desk', 'exam_couch'], damp: 0.4, grime: 0.8 },
  ward:         { wall: ['notice', 'chart', 'clock'], n: [1, 2], track: ['ward_bed'], damp: 0.6, grime: 1.1 },
  pharmacy:     { wall: ['notice', 'poster', 'cert', 'notice'], n: [2, 3], track: ['pharm_counter'], damp: 0.5, grime: 1 },
  operating_theatre: { wall: [], n: [0, 0], track: ['ot_table'], damp: 0.2, grime: 0.4 },
  sample_lab:   { wall: ['chart', 'notice'], n: [1, 2], track: ['path_counter', 'collection_chair'], damp: 0.4, grime: 0.8 },
  dormitory:    { wall: ['calendar', 'poster', 'notice'], n: [1, 2], track: ['iron_cot'], damp: 0.7, grime: 1.2 },
  mess_hall:    { wall: ['notice', 'calendar', 'poster'], n: [1, 3], track: ['serving_counter', 'wash_trough'], damp: 0.6, grime: 1.3 },
  big_kitchen:  { wall: ['calendar', 'notice'], n: [0, 1], track: ['cooking_range', 'prep_table'], damp: 0.8, grime: 1.6 },
  // order
  lockup:       { wall: ['notice', 'notice'], n: [1, 1], track: ['cell_bars', 'sentry_post'], damp: 0.9, grime: 1.5 },
  courtroom:    { wall: ['frame', 'clock', 'notice'], n: [1, 2], track: ['witness_box', 'bar_table'], damp: 0.5, grime: 1 },
  judge_chamber: { wall: ['frame', 'cert', 'calendar'], n: [1, 2], track: ['officer_desk'], damp: 0.3, grime: 0.6 },
  armoury:      { wall: ['notice', 'notice', 'calendar'], n: [1, 2], track: ['rifle_rack', 'office_desk'], damp: 0.7, grime: 1.2 },
  guard_room:   { wall: ['notice', 'calendar', 'poster', 'map'], n: [1, 3], track: ['office_desk', 'cot'], damp: 0.7, grime: 1.3 },
  // trade
  stall:        { wall: ['poster', 'calendar', 'notice'], n: [1, 2], track: ['stall_counter'], damp: 0.6, grime: 1.3 },
  shed:         { wall: ['calendar', 'notice'], n: [0, 1], track: ['platform_scale'], damp: 0.8, grime: 1.6 },
  cold_room:    { wall: ['notice'], n: [0, 1], track: ['cold_rack'], damp: 1, grime: 1.1 },
  cutting_hall: { wall: ['notice', 'clock'], n: [1, 2], track: ['steel_table'], damp: 1, grime: 1.5 },
  auction_floor: { wall: ['board', 'notice', 'calendar'], n: [1, 2], track: ['auction_stand', 'platform_scale'], damp: 0.7, grime: 1.5 },
  hotel_lobby:  { wall: ['frame', 'map', 'frame', 'clock'], n: [1, 3], track: ['reception_desk'], damp: 0.3, grime: 0.6 },
  guest_room:   { wall: ['frame', 'notice'], n: [1, 1], track: ['guest_bed'], damp: 0.4, grime: 0.7 },
  restaurant:   { wall: ['poster', 'frame', 'calendar', 'cert'], n: [1, 3], track: ['cash_counter', 'basin'], damp: 0.5, grime: 1.2 },
  // faith: bare walls, worn where the feet go
  sanctum:      { wall: [], n: [0, 0], track: ['shrine_plinth'], damp: 0.6, grime: 1.2 },
  prayer_hall:  { wall: ['calendar'], n: [0, 1], track: ['shrine_plinth', 'wall_niche', 'canopy_seat'], damp: 0.4, grime: 0.8 },
  ablution:     { wall: [], n: [0, 0], track: ['wash_bench'], damp: 1, grime: 1.3 },
  shared_kitchen:       { wall: ['calendar', 'frame'], n: [0, 1], track: ['serving_counter', 'wash_trough'], damp: 0.6, grime: 1.2 },
  pyre_shelter: { wall: [], n: [0, 0], track: ['pyre_platform'], damp: 0.6, grime: 1.6 },
  small_hall:       { wall: ['frame', 'notice'], n: [0, 2], track: ['altar', 'lectern'], damp: 0.5, grime: 0.8 },
  washing_pens: { wall: [], n: [0, 0], track: ['wash_pen'], damp: 1, grime: 1.5 },
  // works
  garage_bay:   { wall: ['calendar', 'poster', 'notice'], n: [1, 2], track: ['mech_bench', 'service_pit'], damp: 0.6, grime: 1.8 },
  control_room: { wall: ['chart', 'map', 'notice', 'clock'], n: [1, 3], track: ['control_panel', 'control_desk'], damp: 0.4, grime: 0.9 },
  plant_room:   { wall: ['notice', 'switch'], n: [0, 1], track: ['switchgear'], damp: 0.8, grime: 1.6 },
  machine_hall: { wall: ['notice', 'chart', 'switch'], n: [1, 2], track: ['switchgear', 'office_desk'], damp: 0.5, grime: 1.1 },
  platform:     { wall: ['poster', 'notice', 'poster'], n: [1, 3], track: ['tea_stall', 'water_cooler'], damp: 0.7, grime: 1.5 },
  weighbridge:  { wall: ['calendar', 'notice', 'chart'], n: [1, 2], track: ['office_desk'], damp: 0.6, grime: 1.3 },
  // play
  sports_hall:  { wall: ['notice', 'poster'], n: [0, 2], track: [], damp: 0.4, grime: 0.9 },
  gym:          { wall: ['poster', 'chart', 'notice'], n: [1, 2], track: ['dumbbell_rack'], damp: 0.5, grime: 1.1 },
  pool:         { wall: ['notice'], n: [0, 1], track: [], damp: 1, grime: 1 },
  changing_room: { wall: ['notice'], n: [0, 1], track: ['locker_bank', 'shower'], damp: 1, grime: 1.3 },
  auditorium:   { wall: ['poster', 'notice'], n: [0, 2], track: ['stage_block'], damp: 0.4, grime: 0.8 },
  projection_room: { wall: ['poster', 'calendar', 'notice'], n: [1, 2], track: ['projector'], damp: 0.5, grime: 1.2 },
  pavilion:     { wall: ['notice', 'frame'], n: [0, 1], track: [], damp: 0.6, grime: 1.1 },
  kiosk:        { wall: ['poster', 'calendar'], n: [0, 1], track: ['kiosk_counter'], damp: 0.6, grime: 1.3 },
  glasshouse:   { wall: [], n: [0, 0], track: ['plant_bench'], damp: 1, grime: 1.2 },
  bandstand:    { wall: [], n: [0, 0], track: [], damp: 0.6, grime: 1 },
};
// traces of people (L3), chance per room: a coat on a peg, sandals left inside the door, a broom in a corner
const TRACE_BASE = { coat: 0.25, sandals: 0.15, broom: 0.3 };
const OFFICE_T = { coat: 0.55, sandals: 0, broom: 0.3 }, HOME_T = { coat: 0.3, sandals: 0.6, broom: 0.45 }, FAITH_T = { coat: 0, sandals: 0.95, broom: 0.4 };
const WORK_T = { coat: 0.4, sandals: 0.1, broom: 0.55 }, NONE_T = { coat: 0, sandals: 0, broom: 0 };
export const TRACE = {
  counter_hall: OFFICE_T, office: OFFICE_T, cabin: { coat: 0.7, sandals: 0, broom: 0 }, records: { coat: 0.2, sandals: 0, broom: 0.5 }, staff_room: OFFICE_T,
  judge_chamber: { coat: 0.8, sandals: 0, broom: 0 }, consult_room: { coat: 0.6, sandals: 0, broom: 0.1 }, control_room: OFFICE_T, weighbridge: OFFICE_T, guard_room: WORK_T,
  bedroom: HOME_T, living: HOME_T, kitchen: { coat: 0, sandals: 0.3, broom: 0.6 }, study: HOME_T, hall: HOME_T, guest_room: { coat: 0.4, sandals: 0.5, broom: 0 }, dormitory: HOME_T,
  sanctum: FAITH_T, prayer_hall: FAITH_T, shared_kitchen: FAITH_T, small_hall: { coat: 0, sandals: 0.3, broom: 0.3 }, ablution: { coat: 0, sandals: 0.6, broom: 0.3 },
  workshop: WORK_T, garage_bay: WORK_T, shed: WORK_T, stall: WORK_T, store: WORK_T, plant_room: WORK_T, machine_hall: WORK_T, big_kitchen: WORK_T, mess_hall: WORK_T,
  operating_theatre: NONE_T, sample_lab: NONE_T, cold_room: NONE_T, cutting_hall: NONE_T, pool: NONE_T, auditorium: NONE_T, sports_hall: NONE_T, bandstand: NONE_T, platform: NONE_T, pyre_shelter: NONE_T, washing_pens: NONE_T, glasshouse: { coat: 0, sandals: 0, broom: 0.4 },
};
// kit A's story pieces (L5) that stand on the floor: a ladder leant on a free wall, a wooden step stool in a corner
const STORY = { records: { ladder: 0.7, stool: 0.3 }, stacks: { ladder: 0.45, stool: 0.7 }, store: { ladder: 0.3, stool: 0 }, reading_room: { ladder: 0, stool: 0.25 } };
// shelves that get a strip of paper labels along the top front edge, one per bay (stacks, records)
const LABELLED = new Set(['records_rack', 'bookshelf', 'store_rack', 'steel_rack', 'medicine_rack', 'exchange_rack']);
// boxes merged into one geometry (one piece for the checks, one geo call)
const mergeBoxes = parts => {
  const P = [], Nn = [], U = [];
  for (const [w, h, d, x, y, z] of parts) { const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(); g.translate(x, y, z); P.push(...g.attributes.position.array); Nn.push(...g.attributes.normal.array); U.push(...g.attributes.uv.array); g.dispose(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  return g;
};
const BASE = { wall: ['poster', 'calendar', 'frame', 'clock', 'notice'], n: [1, 3], track: [], damp: 0.35, grime: 0.8 };
// sizes of wall things (w, h) in metres
const WALL_SIZE = { silence: [0.5, 0.24], rod: [0.42, 0.62], notice: [0.3, 0.42], poster: [0.5, 0.7], calendar: [0.36, 0.5], clock: [0.32, 0.32], board: [0.45, 0.35], frame: [0.6, 0.45], cert: [0.42, 0.32], map: [0.8, 0.8], chart: [0.5, 0.5], switch: [0.22, 0.14], token: [0.5, 0.3] };
const POOL_TUBE = [1.7, 1.72, 1.64], POOL_WARM = [1.9, 1.6, 1.12], DARK = [0.38, 0.36, 0.5], GRIME = [0.52, 0.47, 0.46], DAMP = [0.66, 0.6, 0.42], TRACK = [0.78, 0.76, 0.82];

// a planned room's detail (kits/rooms.js planRoom -> kits/build.js buildRoom): o.cut the walls cut away (dollhouse)
export function roomDetail(plan, o = {}) {
  const { room } = plan, cut = new Set(o.cut || []), r = rng(childSeed(plan.seed, 'detail')), K = DETAIL[plan.type] || BASE;
  const dec = decalSet(), crd = cardSet(), near = [], low = DETAIL_TIER.low, { H } = room, gk = K.grime ?? 1;   // low: the tablet tier (T10), half the clutter
  const wv = (w, t, out, y = 0) => { const p = wallToRoom(room, w, t, out); return [p.x, y, p.z]; };
  const dirs = w => { const a = wallToRoom(room, w, 0, 0), b = wallToRoom(room, w, 1, 0), c = wallToRoom(room, w, 0, 1); return { al: [b.x - a.x, 0, b.z - a.z], inn: [c.x - a.x, 0, c.z - a.z] }; };
  const mul = (v, s) => v.map(x => x * s);
  const doorsOn = w => room.openings.filter(op => op.wall === w && op.kind === 'door').sort((a, b) => a.t0 - b.t0);
  for (const w of ['N', 'E', 'S', 'W']) {
    const L = wallLen(room, w), { al, inn } = dirs(w), up = [0, 1, 0], solid = !cut.has(w);
    // the floor's edge along the wall, broken at the doors: the corner shade where floor meets wall (T6)
    let a = 0;
    for (const op of [...doorsOn(w), { t0: L, t1: L }]) {
      if (op.t0 - a > 0.1) {
        const t = (a + op.t0) / 2, hw = (op.t0 - a) / 2;
        dec.quad(wv(w, t, 0.22, 0.003), mul(al, hw), mul(inn, 0.22), DARK, 0.8, 1);
        if (solid) {
          dec.quad(wv(w, t, 0.004, 0.08 + 0.2), mul(al, hw), [0, 0.2, 0], GRIME, 0.5 * gk, 1);   // grime up from the skirting
          dec.quad(wv(w, t, 0.004, H - 0.22), mul(al, hw), [0, -0.22, 0], DARK, 0.45, 1);                                        // shade under the ceiling
        }
      }
      a = op.t1;
    }
    if (!solid) continue;
    // the wall's two corners: a shade up each, off the corner (T6)
    for (const [t, s] of [[0, 1], [L, -1]]) dec.quad(wv(w, t + s * 0.2, 0.004, H / 2), mul(up, H / 2), mul(al, s * 0.2), DARK, 0.55, 1);
    // windows: a damp run down from the sill (T1b)
    for (const op of room.openings.filter(op => op.wall === w && op.kind === 'window')) {
      if (op.y0 < 0.5 || !r.chance(K.damp ?? 0.35)) continue;
      const h = Math.min(op.y0 - 0.1, r.range(0.45, 0.9)) / 2;
      dec.quad(wv(w, (op.t0 + op.t1) / 2, 0.004, op.y0 - h), mul(al, (op.t1 - op.t0) * 0.45), [0, -h, 0], DAMP, r.range(0.55, 0.8), 2);
    }
    // doors: hands on the wall by the latch side, and scuffs at the foot of the frame (T1b)
    for (const op of doorsOn(w)) {
      dec.quad(wv(w, op.t1 + 0.16, 0.004, 1.05), mul(al, 0.12), [0, 0.22, 0], GRIME, 0.5 * gk, 0);
      dec.quad(wv(w, op.t0 - 0.1, 0.004, 0.16), mul(al, 0.12), [0, 0.12, 0], GRIME, 0.45 * gk, 0);
    }
  }
  // the room's corners on the floor: a deeper shade where three surfaces meet
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) dec.quad([sx * (room.W / 2 - 0.2), 0.004, sz * (room.D / 2 - 0.2)], [0.2, 0, 0], [0, 0, 0.2], DARK, 0.55, 0);
  // furniture: a contact shadow under each standing piece; a rub line on the wall behind the low ones (T6, T1b)
  for (const it of plan.items) {
    if (it.hung || it.flat || !it.foot) continue;
    const [x0, z0, x1, z1] = it.foot, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, k = it.h > 1.2 ? 0.85 : 0.65;
    dec.quad([cx, 0.005, cz], [(x1 - x0) / 2 + 0.1, 0, 0], [0, 0, (z1 - z0) / 2 + 0.1], DARK, k, 3);
    if (it.wall && !cut.has(it.wall) && it.h < 1.2 && it.t != null) {
      const { al } = dirs(it.wall), y = Math.min(it.h, 0.95) - 0.04;
      dec.quad(wv(it.wall, it.t, 0.004, y), mul(al, (it.w || 1) / 2 + 0.05), [0, 0.06, 0], GRIME, 0.4 * gk, 0);
    }
  }
  // light pools (T6): a tint over 0.5 brightens in the 2x multiply, so a lamp's pool costs a decal, not a light. A tube on
  // the wall washes the wall under it and the floor in front; a floor lamp pools on the floor round its foot
  for (const it of plan.items) {
    if (it.id === 'tube_light' && it.wall && it.t != null && !cut.has(it.wall)) {
      const { al, inn } = dirs(it.wall), y = it.y ?? 2.3, hw = (it.w || 1) / 2 + 0.45;
      dec.quad(wv(it.wall, it.t, 0.005, y - 0.55), mul(al, hw), [0, 0.75, 0], POOL_TUBE, 0.7, 4);
      dec.quad(wv(it.wall, it.t, 1.1, 0.007), mul(al, hw + 0.3), mul(inn, 1.0), POOL_TUBE, 0.45, 4);
    } else if (it.id === 'floor_lamp' && it.x != null) dec.quad([it.x, 0.007, it.z], [0.9, 0, 0], [0, 0, 0.9], POOL_WARM, 0.75, 4);
  }
  // worn tracks: from each door to where people go (T1b): a line of soft patches, off the furniture
  const goals = plan.items.filter(it => (K.track || []).includes(it.id));
  const under = (x, z) => plan.items.some(it => it.foot && !it.flat && !it.hung && x > it.foot[0] - 0.1 && x < it.foot[2] + 0.1 && z > it.foot[1] - 0.1 && z < it.foot[3] + 0.1);
  for (const op of room.openings.filter(op => op.kind === 'door')) {
    const [dx, , dz] = wv(op.wall, (op.t0 + op.t1) / 2, 0.4);
    for (const gi of goals.slice(0, 2)) {
      const [gx, gz] = gi.approach?.[0] || [(gi.foot[0] + gi.foot[2]) / 2, (gi.foot[1] + gi.foot[3]) / 2], L = Math.hypot(gx - dx, gz - dz), n = Math.floor(L / 0.45);
      const ax = (gx - dx) / (L || 1), az = (gz - dz) / (L || 1);
      for (let i = 0; i <= n; i++) {
        const x = dx + (gx - dx) * i / Math.max(n, 1) + r.jitter(0.08), z = dz + (gz - dz) * i / Math.max(n, 1) + r.jitter(0.08);
        if (under(x, z)) continue;
        dec.quad([x, 0.006, z], [ax * 0.4, 0, az * 0.4], [-az * 0.38, 0, ax * 0.38], TRACK, 0.35 * gk, 0);
      }
    }
  }
  // cards on the desks (T2): a pile of papers, files, a register, a mug, a phone; the officer's name plate
  for (const it of plan.items) {
    const TP = TOPS[it.id]; if (!TP || !it.h || it.h < 0.6 || it.h > 1.1) continue;
    const c = Math.cos(it.ry), s = Math.sin(it.ry), P = (lx, lz) => [it.x + lx * c + lz * s, it.z - lx * s + lz * c];
    const hw = (it.bw ?? it.w ?? 1) / 2 - 0.12, hd = (it.bd ?? it.d ?? 0.6) / 2 - 0.1, cn = TP.cards.length ? TP.n ?? 4 : 0, n = Math.min(cn, low ? r.int(1, 2) : r.int(2, 4)), used = [];
    const spot = (fw, fd) => { for (let tr = 0; tr < 8; tr++) { const lx = r.range(-hw + fw / 2, hw - fw / 2), lz = r.range(-hd + fd / 2, -0.02); if (used.every(([ux, uz, uw, ud]) => Math.abs(lx - ux) > (fw + uw) / 2 || Math.abs(lz - uz) > (fd + ud) / 2)) { used.push([lx, lz, fw, fd]); return [lx, lz]; } } return null; };
    if (TP.plate) { const p = P(0, -hd + 0.05); crd.card(CELL.plate[0], 0.3, 0.08, 0.03, p[0], it.h + 0.04, p[1], it.ry + Math.PI); used.push([0, -hd + 0.05, 0.34, 0.1]); }   // it faces the visitors
    // the touchable props (T3) on the front half, toward whoever works at it: a mesh per desk, a mark on the desk from afar
    const pk = TP.props;
    if (near.length < MAX_NEAR && r.chance(low ? 0.6 : 0.9)) {
      const ps = cardSet();
      for (let k = r.int(1, low ? 1 : 2); k > 0; k--) {
        const kind = r.pick(pk), rr = kind === 'phone' || kind === 'stamp' || kind === 'plate' ? 0.14 : kind === 'jug' || kind === 'lunchbox' ? 0.08 : 0.06, ry = it.ry + r.jitter(0.4);
        let q = null; for (let tr = 0; tr < 8 && !q; tr++) { const lx = r.range(-hw + rr, hw - rr), lz = r.range(0.02 + rr, hd - rr); if (used.every(([ux, uz, uw, ud]) => Math.abs(lx - ux) > rr + uw / 2 || Math.abs(lz - uz) > rr + ud / 2)) q = [lx, lz]; }
        if (!q) continue;
        used.push([q[0], q[1], rr * 2, rr * 2]); const p = P(...q), fr = PROPS[kind](ps, p[0], it.h, p[1], ry);
        dec.quad([p[0], it.h + 0.003, p[1]], [fr * 1.3, 0, 0], [0, 0, fr * 1.3], DARK, 0.55, 0);   // its mark on the top, seen from afar
      }
      if (ps.n) near.push(ps);
    }
    for (let k = 0; k < n; k++) {
      const kind = r.pick(TP.cards);
      if (kind === 'files') { const h = r.range(0.05, 0.16), q = spot(0.36, 0.27); if (!q) continue; const p = P(...q); crd.card(pick(r, 'files'), 0.34, h, 0.25, p[0], it.h + h / 2, p[1], it.ry + r.jitter(0.15)); }
      else if (kind === 'pens') { const q = spot(0.1, 0.1); if (!q) continue; const p = P(...q); crd.card(CELL.pens[0], 0.08, 0.11, 0.08, p[0], it.h + 0.055, p[1], it.ry); }
      else { const [w, d, t] = kind === 'register' ? [0.42, 0.3, 0.025] : kind === 'newspaper' ? [0.42, 0.3, 0.006] : kind === 'photo' ? [0.15, 0.11, 0.004] : [0.24, 0.31, 0.012 + r.range(0, 0.02)];
        const q = spot(w, d); if (!q) continue; const p = P(...q); crd.card(pick(r, kind), w, d, t, p[0], it.h + t / 2, p[1], it.ry + r.jitter(0.2), true); }
    }
  }
  // label strips (L5): a paper label per bay along a shelf's top front edge, the front the side away from its wall
  for (const it of plan.items) {
    if (!LABELLED.has(it.id) || !it.h || it.h < 1.2 || it.hung || (low && r.chance(0.5))) continue;
    const c = Math.cos(it.ry), s = Math.sin(it.ry), w = it.bw ?? it.w ?? 1, d = it.bd ?? it.d ?? 0.4;
    const P = (lx, lz) => [it.x + lx * c + lz * s, it.z - lx * s + lz * c], f = [1, -1].sort((a, b) => Math.hypot(...P(0, a * d)) - Math.hypot(...P(0, b * d)))[0];
    const nb = Math.max(1, Math.round(w / 0.45));
    for (let i = 0; i < nb; i++) { const p = P(-w / 2 + w * (i + 0.5) / nb, f * (d / 2 + 0.004)); crd.card(pick(r, 'papers'), 0.11, 0.04, 0.004, p[0], it.h - 0.07, p[1], it.ry); }
  }
  // the walls (T2): notices, a calendar, a clock... on spans free of openings and of anything standing or hung there
  const nw0 = r.int(...(K.n || BASE.n)), nw = low ? Math.ceil(nw0 / 2) : nw0, walls = ['N', 'E', 'S', 'W'].filter(w => !cut.has(w));
  for (let k = 0, tries = 0; k < nw && tries < 40 && walls.length; tries++) {
    const w = r.pick(walls), L = wallLen(room, w), kind = r.pick(K.wall || BASE.wall), [cw, ch] = WALL_SIZE[kind] || [0.4, 0.5];
    const t = r.range(0.35 + cw / 2, L - 0.35 - cw / 2), y = kind === 'clock' ? r.range(2.15, Math.min(2.5, H - 0.4)) : r.range(1.45, 1.75);
    if (t !== t || L < cw + 0.8) continue;
    const clear = (t0, t1, pad) => t + cw / 2 + pad < t0 || t - cw / 2 - pad > t1;
    if (!room.openings.filter(op => op.wall === w).every(op => clear(op.t0, op.t1, 0.15) || y - ch / 2 > op.y1 + 0.1)) continue;
    if (!plan.items.filter(it => it.wall === w && it.t != null).every(it => clear(it.t - (it.w || 0.5) / 2, it.t + (it.w || 0.5) / 2, 0.1) || (!it.hung && it.h < y - ch / 2 - 0.1) || (it.hung && it.y != null && (it.y > y + ch / 2 + 0.05 || it.y + (it.h || 0) < y - ch / 2 - 0.05)))) continue;
    if ((walls.placed ||= []).some(([pw, pt, py, pc]) => pw === w && Math.abs(pt - t) < (pc + cw) / 2 + 0.12 && Math.abs(py - y) < 0.8)) continue;
    walls.placed.push([w, t, y, cw]);
    const d = kind === 'clock' || kind === 'frame' || kind === 'cert' || kind === 'board' ? 0.03 : 0.006, p = wv(w, t, d / 2 + 0.003), ry = wallToRoom(room, w, t, 0).ry;
    crd.card(pick(r, kind), cw, ch, d, p[0], y, p[2], ry); k++;
  }
  // traces of people (L3): a coat on a peg by a door, sandals left just inside one, a broom stood in a free corner.
  // Flat or hung, never on a use point or its approach, never under furniture: nothing collides (phys 'none')
  const T = TRACE[plan.type] ?? TRACE_BASE, doorsIn = room.openings.filter(op => op.kind === 'door' && !cut.has(op.wall));
  const freeAt = (x, z, m) => Math.abs(x) < room.W / 2 - 0.05 && Math.abs(z) < room.D / 2 - 0.05 && !plan.items.some(it => it.foot && !it.hung && x > it.foot[0] - m && x < it.foot[2] + m && z > it.foot[1] - m && z < it.foot[3] + m)
    && !plan.items.some(it => (it.approach || []).some(([ax, az]) => Math.hypot(ax - x, az - z) < 0.5));
  const wallOk = (w, t, y, cw, ch) => {
    const L = wallLen(room, w); if (t - cw / 2 < 0.25 || t + cw / 2 > L - 0.25) return false;
    const clear = (t0, t1, pad) => t + cw / 2 + pad < t0 || t - cw / 2 - pad > t1;
    if (!room.openings.filter(op => op.wall === w).every(op => clear(op.t0, op.t1, 0.12) || y - ch / 2 > op.y1 + 0.1)) return false;
    if (!plan.items.filter(it => it.wall === w && it.t != null).every(it => clear(it.t - (it.w || 0.5) / 2, it.t + (it.w || 0.5) / 2, 0.1) || (!it.hung && it.h < y - ch / 2 - 0.1) || (it.hung && it.y != null && (it.y > y + ch / 2 + 0.05 || it.y + (it.h || 0) < y - ch / 2 - 0.05)))) return false;
    return !(walls.placed || []).some(([pw, pt, py, pc]) => pw === w && Math.abs(pt - t) < (pc + cw) / 2 + 0.12 && Math.abs(py - y) < 0.8);
  };
  if (doorsIn.length && r.chance(T.coat ?? 0)) {                                     // a coat on a peg, the hinge side of a door
    const op = r.pick(doorsIn);
    for (const t of [op.t0 - 0.45, op.t1 + 0.6]) if (wallOk(op.wall, t, 1.5, 0.42, 0.8)) {
      const p = wv(op.wall, t, 0.03), ry = wallToRoom(room, op.wall, t, 0).ry; (walls.placed ||= []).push([op.wall, t, 1.5, 0.42]);
      crd.card(CELL.coat[0], 0.42, 0.8, 0.05, p[0], 1.5, p[2], ry); break;
    }
  }
  if (doorsIn.length && r.chance(T.sandals ?? 0)) {                                 // a pair of sandals left inside a door
    const op = r.pick(doorsIn), L = wallLen(room, op.wall);
    for (const t of [op.t0 - 0.35, op.t1 + 0.35, (op.t0 + op.t1) / 2 + 0.25]) {
      if (t < 0.3 || t > L - 0.3) continue;
      const [x, , z] = wv(op.wall, t, 0.3); if (!freeAt(x, z, 0.25)) continue;
      const ry = wallToRoom(room, op.wall, t, 0).ry + r.jitter(0.5), c = Math.cos(ry), sn = Math.sin(ry);
      for (const k of [-1, 1]) crd.card(CELL.sandal[0], 0.1, 0.26, 0.018, x + k * 0.07 * c + r.jitter(0.02), 0.009, z - k * 0.07 * sn + r.jitter(0.02), ry + r.jitter(0.25), true);
      break;
    }
  }
  const corners = m => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => [sx * (room.W / 2 - m), sz * (room.D / 2 - m), sx, sz]).filter(([x, z]) => freeAt(x, z, 0.12)
    && !room.openings.some(op => op.kind === 'door' && Math.hypot(...((p) => [p.x - x, p.z - z])(wallToRoom(room, op.wall, (op.t0 + op.t1) / 2, 0))) < (op.t1 - op.t0) / 2 + 0.7));
  const S = STORY[plan.type] || {}, taken = [];
  if (r.chance(S.stool ?? 0)) {                                                       // a wooden step stool in a free corner
    const cs = corners(0.22);
    if (cs.length) { const [x, z, sx, sz] = r.pick(cs); taken.push([sx, sz]); crd.geo(CELL.wood[0], mergeBoxes([[0.34, 0.03, 0.3, 0, 0.335, 0], [0.03, 0.32, 0.28, -0.15, 0.16, 0], [0.03, 0.32, 0.28, 0.15, 0.16, 0], [0.3, 0.03, 0.26, 0, 0.16, 0]]), x, 0, z, r.jitter(0.15)); }
  }
  if (r.chance(S.ladder ?? 0)) {                                                      // a ladder leant on a free span of wall, its foot off the floor's paths
    for (let tr = 0; tr < 12; tr++) {
      const w = r.pick(['N', 'E', 'S', 'W'].filter(w => !cut.has(w))); if (!w) break;
      const L = wallLen(room, w), t = r.range(0.6, L - 0.6), top = Math.min(2.4, H - 0.3), out = 0.6;
      if (t !== t || !wallOk(w, t, top / 2, 0.6, top + 0.1)) continue;
      const [fx, , fz] = wv(w, t, out), [mx, , mz] = wv(w, t, out / 2); if (!freeAt(fx, fz, 0.15) || !freeAt(mx, mz, 0.1)) continue;
      const { al, inn } = dirs(w), X = new THREE.Vector3(...al).normalize(), In = new THREE.Vector3(...inn).normalize(), len = Math.hypot(top, out - 0.03);
      const Y = new THREE.Vector3(0, top / len, 0).addScaledVector(In, -(out - 0.03) / len), Z = new THREE.Vector3().crossVectors(X, Y);
      const parts = [[0.05, len, 0.035, -0.2, len / 2, 0], [0.05, len, 0.035, 0.2, len / 2, 0]];
      for (let y = 0.28; y < len - 0.1; y += 0.28) parts.push([0.36, 0.03, 0.03, 0, y, 0]);
      const g = mergeBoxes(parts); g.applyMatrix4(new THREE.Matrix4().makeBasis(X, Y, Z)); crd.geo(CELL.wood[0], g, fx, 0, fz);
      (walls.placed ||= []).push([w, t, top / 2, 0.6]); break;
    }
  }
  if (r.chance(T.broom ?? 0)) {                                                      // a grass broom stood in a free corner, leaning in
    const cs = corners(0.14).filter(([, , sx, sz]) => !taken.some(([a, b]) => a === sx && b === sz));
    if (cs.length) {
      const [x, z, sx, sz] = r.pick(cs), g = new THREE.ConeGeometry(0.075, 0.95, 7, 1, true); g.rotateZ(0.16); g.rotateY(Math.atan2(sz, -sx));
      crd.geo(CELL.broom[0], g, x, 0.475, z);
    }
  }
  return finishGroup(`detail:${plan.type}:${plan.seed}`, dec, crd, near, low ? NEAR_LOW : NEAR);
}

// ---------- a hand-built building's detail (the town hall, kits/townhall.js): from its declared room boxes, doors and use
// points and the collision boxes the bake made (parts.js: walls, slabs and furniture alike; the furniture is told by size),
// not from a room plan. In steps (parts.js due): a hall's thousands of boxes never take a frame. zones: [{ name,
// rooms: [{ space, box: [x0, y0, z0, x1, y1, z1], floor }] }]: one detail group per zone, so a zone is hidden as a whole
// (T7) and a building's detail stays a few draw calls. Wall cards need the openings, which a box does not know: none here
const BOX_N = 13;
export function* boxDetailSteps({ seed, zones, doors = [], boxes = [], use = [] }) {
  const out = new THREE.Group(); out.name = 'detail'; out.userData.phys = 'none';
  // the furniture's boxes as plan rectangles: [x0, z0, x1, z1, y0, y1, yaw, hx, hz]
  const furn = [];
  for (let i = 0; i < boxes.length; i += BOX_N) {
    const ex = Math.abs(boxes[i + 3]) + Math.abs(boxes[i + 6]) + Math.abs(boxes[i + 9]), ey = Math.abs(boxes[i + 4]) + Math.abs(boxes[i + 7]) + Math.abs(boxes[i + 10]), ez = Math.abs(boxes[i + 5]) + Math.abs(boxes[i + 8]) + Math.abs(boxes[i + 11]);
    // the horizontal half axis that is longest: its turn and the two half sizes
    const ax = [[boxes[i + 3], boxes[i + 5]], [boxes[i + 6], boxes[i + 8]], [boxes[i + 9], boxes[i + 11]]].map(([x, z]) => [x, z, Math.hypot(x, z)]).sort((a, b) => b[2] - a[2]);
    if (Math.max(ex, ez) > 1.8 || ey > 1.3) continue;                    // walls, slabs, the stage: not furniture
    furn.push([boxes[i] - ex, boxes[i + 2] - ez, boxes[i] + ex, boxes[i + 2] + ez, boxes[i + 1] - ey, boxes[i + 1] + ey, Math.atan2(ax[0][1], ax[0][0]), ax[0][2], ax[1][2]]);
  }
  for (const z of zones) {
    const r = rng(childSeed(seed, 'detail:' + z.name)), dec = decalSet(), crd = cardSet();
    for (const rm of z.rooms) {
      if (due()) yield 'detail';
      const [x0, , z0, x1, , z1] = rm.box, fy = rm.floor ?? rm.box[1], inR = (x, zz, m = 0) => x > x0 - m && x < x1 + m && zz > z0 - m && zz < z1 + m;
      const nearDoor = (x, zz) => doors.some(d => Math.hypot(d.at[0] - x, d.at[2] - zz) < (d.w || 1) / 2 + 0.25 && Math.abs(d.at[1] - fy) < 0.6);
      // the floor's edge along the four walls, in 0.5 m pieces, broken at doors (T6)
      for (const [ax, az, bx, bz, nx, nz] of [[x0, z0, x1, z0, 0, 1], [x1, z0, x1, z1, -1, 0], [x1, z1, x0, z1, 0, -1], [x0, z1, x0, z0, 1, 0]]) {
        const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 0.5)), ux = (bx - ax) / L, uz = (bz - az) / L;
        for (let k = 0; k < n; k++) {
          const t = (k + 0.5) * L / n, x = ax + ux * t, zz = az + uz * t;
          if (nearDoor(x, zz)) continue;
          dec.quad([x + nx * 0.22, fy + 0.004, zz + nz * 0.22], [ux * L / n / 2 + ux * 0.02, 0, uz * L / n / 2 + uz * 0.02], [nx * 0.22, 0, nz * 0.22], DARK, 0.75, 1);
        }
      }
      for (const [x, zz] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) if (!nearDoor(x, zz)) dec.quad([x + Math.sign((x0 + x1) / 2 - x) * 0.2, fy + 0.005, zz + Math.sign((z0 + z1) / 2 - zz) * 0.2], [0.2, 0, 0], [0, 0, 0.2], DARK, 0.5, 0);
      // this room's furniture, once: what stands or rests between its floor and 2.6 m above it
      const rf = furn.filter(f => inR((f[0] + f[2]) / 2, (f[1] + f[3]) / 2) && f[4] >= fy - 0.05 && f[5] <= fy + 2.6), low = rf.filter(f => Math.abs(f[4] - fy) < 0.15);
      if (due()) yield 'detail';
      // contact shadows under what stands on this floor; papers on the desks (T6, T2)
      let nc = 0;
      for (const f of rf) {
        const cx = (f[0] + f[2]) / 2, cz = (f[1] + f[3]) / 2;
        if (nc > 160) break;
        if (due()) yield 'detail';
        const c = Math.cos(f[6]), s = Math.sin(f[6]);
        const top = f[5] - fy, slab = top > 0.68 && top < 0.95 && f[5] - f[4] < 0.1 && f[7] > 0.4 && f[8] > 0.22;   // a desk or table top
        if (slab || Math.abs(f[4] - fy) < 0.12 && top > 0.3 && f[7] > 0.12 && f[8] > 0.12) { nc++; dec.quad([cx, fy + 0.005, cz], [c * (f[7] + 0.08), 0, s * (f[7] + 0.08)], [-s * (f[8] + 0.08), 0, c * (f[8] + 0.08)], DARK, top > 1.2 ? 0.85 : 0.65, 3); }
        if (slab && r.chance(0.8)) {
          for (let k = r.int(1, 3); k > 0; k--) {
            const lx = r.range(-f[7] + 0.2, f[7] - 0.2), lz = r.range(-f[8] + 0.17, f[8] - 0.17), x = cx + c * lx - s * lz, zz = cz + s * lx + c * lz, kind = r.pick(['papers', 'papers', 'register', 'files']);
            if (kind === 'files') { const h = r.range(0.05, 0.14); crd.card(pick(r, 'files'), 0.34, h, 0.25, x, f[5] + h / 2, zz, -f[6] + r.jitter(0.2)); }
            else { const [w, d, t] = kind === 'register' ? [0.42, 0.3, 0.025] : [0.24, 0.31, 0.012 + r.range(0, 0.02)]; crd.card(pick(r, kind), w, d, t, x, f[5] + t / 2, zz, -f[6] + r.jitter(0.3), true); }
          }
        }
      }
      // worn tracks: from this room's doors to its use points (T1b)
      const ways = doors.filter(d => (d.a === rm.space || d.b === rm.space) && inR(d.at[0], d.at[2], 0.4) && Math.abs(d.at[1] - fy) < 0.6);
      for (const d of ways) for (const u of use.filter(u => u.room === rm.space && !u.staffOnly && inR(u.x, u.z))) {
        if (due()) yield 'detail';
        const dx = Math.min(Math.max(d.at[0], x0 + 0.4), x1 - 0.4), dz = Math.min(Math.max(d.at[2], z0 + 0.4), z1 - 0.4), L = Math.hypot(u.x - dx, u.z - dz), n = Math.floor(L / 0.45);
        if (L < 0.5) continue;
        const ax = (u.x - dx) / L, az = (u.z - dz) / L;
        for (let i = 0; i <= n; i++) {
          const x = dx + (u.x - dx) * i / n + r.jitter(0.08), zz = dz + (u.z - dz) * i / n + r.jitter(0.08);
          if (low.some(f => x > f[0] && x < f[2] && zz > f[1] && zz < f[3])) continue;
          dec.quad([x, fy + 0.006, zz], [ax * 0.4, 0, az * 0.4], [-az * 0.4, 0, ax * 0.4], TRACK, 0.35, 0);
        }
      }
    }
    if (due()) yield 'detail';
    out.add(finishGroup('detail:' + z.name, dec, crd));
  }
  return out;
}
