// Shopfront kit: the ground floor of a street building opened up as a shop. One kit, five kinds (grocery, kiosk,
// clothes, cafe, records); a seed picks the name, colours, layout of the window display and the shutter.
// Origin: the building's outer face at the pavement, x along the front, +z toward the street. Facade only for now:
// the glass shows a painted interior (shelves, racks, crates), lit warm at night.
import * as THREE from 'three';
import { rng } from '../seed.js';
import { box, at, canvasTex, flatPic } from '../parts.js';
import { PAL } from '../../textures.js';

export const SHOP_KINDS = {
  grocery: { names: ['Fresh Mart', 'Corner Grocer', 'Daily Greens', 'Good Food', 'Market 24', 'Green Basket'], w: 4 },
  kiosk: { names: ['Smokes & News', 'Kiosk', 'Newsstand', 'Tobacco', 'Quick Stop', 'Papers'], w: 2 },
  clothes: { names: ['Threads', 'Second Skin', 'Thrift', 'Outfitters', 'Loop Wear', 'Tailor & Co'], w: 3 },
  cafe: { names: ['Cafe', 'Little Cup', 'Bean There', 'Morning', 'Slow Coffee', 'Kettle'], w: 3 },
  records: { names: ['Records', 'Wax', 'Side B', 'Groove', 'Crate Diggers', 'Loud Records'], w: 2 },
};
const SIGN = [['#2A1A9E', '#F6E27A'], ['#E0368F', '#FBF8E8'], ['#141026', '#F2643A'], ['#2E9E5B', '#FBF8E8'], ['#F4D35E', '#141026'], ['#FBF8E8', '#E8263F'], ['#3FC1B0', '#141026'], ['#F2643A', '#141026']];

export function planShop(seed, opts = {}) {
  const r = rng(seed);
  const kind = opts.kind || r.weighted({ grocery: 3, kiosk: 2, clothes: 2, cafe: 2, records: 1 });
  const [bg, fg] = r.pick(SIGN);
  return { seed, kind, name: r.pick(SHOP_KINDS[kind].names), bg, fg, frame: r.pick([PAL.ink, '#2A1A9E', '#2E9E5B', '#C8553D', '#FBF8E8']), shutter: r.chance(0.35) ? r.range(0.25, 0.7) : 0, doorAt: r.pick([-1, 1]), crates: kind === 'grocery' && r.chance(0.8) };
}

// the painted interior behind the glass
function interiorTex(s, w, h) {
  const r = rng(s.seed + 7), px = 96;
  return canvasTex(Math.round(w * px), Math.round(h * px), (g, W, H) => {
    g.fillStyle = { grocery: '#F7E7B5', kiosk: '#F6E27A', clothes: '#F1E9D2', cafe: '#E8C6A0', records: '#B8B5F0' }[s.kind]; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(20,11,82,0.18)'; g.fillRect(0, H * 0.82, W, H * 0.18);                     // floor
    const ink = (lw = 3) => { g.strokeStyle = '#0B0B0B'; g.lineWidth = lw; };
    if (s.kind === 'grocery' || s.kind === 'kiosk') {                                              // shelves of goods
      const rows = s.kind === 'kiosk' ? 5 : 4;
      for (let k = 0; k < rows; k++) {
        const y = H * (0.12 + k * 0.17);
        g.fillStyle = '#8C5A3C'; g.fillRect(0, y + H * 0.11, W, 5);
        for (let x = 6; x < W - 10;) {
          const bw = r.range(10, s.kind === 'kiosk' ? 16 : 26), bh = r.range(H * 0.05, H * 0.1);
          g.fillStyle = r.pick(['#E8263F', '#2E3BDB', '#F2643A', '#2E9E5B', '#FBF8E8', '#E0368F', '#F4D35E']); g.fillRect(x, y + H * 0.11 - bh, bw, bh);
          ink(1.5); g.strokeRect(x, y + H * 0.11 - bh, bw, bh); x += bw + 3;
        }
      }
    }
    if (s.kind === 'clothes') {                                                                     // a rail of hangers
      g.fillStyle = '#0B0B0B'; g.fillRect(0, H * 0.22, W, 4);
      for (let x = 14; x < W - 20; x += r.range(20, 30)) {
        const c = r.pick(['#E0368F', '#2E3BDB', '#141026', '#F2643A', '#9AD0C2', '#F4D35E', '#5A22B8']), cw = 26, ch = r.range(H * 0.28, H * 0.42);
        g.fillStyle = c; g.beginPath(); g.moveTo(x - cw / 2, H * 0.25); g.lineTo(x + cw / 2, H * 0.25); g.lineTo(x + cw / 2 + 4, H * 0.25 + ch); g.lineTo(x - cw / 2 - 4, H * 0.25 + ch); g.fill(); ink(2); g.stroke();
      }
      g.fillStyle = '#FBF8E8'; for (const fx of [0.25, 0.7]) { g.beginPath(); g.ellipse(W * fx, H * 0.45, 18, 22, 0, 0, 7); g.fill(); g.fillRect(W * fx - 24, H * 0.5, 48, H * 0.3); }   // dummies
    }
    if (s.kind === 'cafe') {                                                                        // counter, lamps, little tables
      g.fillStyle = '#5A4A6E'; g.fillRect(W * 0.05, H * 0.5, W * 0.6, H * 0.32); ink(); g.strokeRect(W * 0.05, H * 0.5, W * 0.6, H * 0.32);
      g.fillStyle = '#C9C2B0'; g.fillRect(W * 0.12, H * 0.38, 40, H * 0.12); ink(2); g.strokeRect(W * 0.12, H * 0.38, 40, H * 0.12);   // the machine
      for (const fx of [0.25, 0.5, 0.75]) { g.fillStyle = '#F6E27A'; g.beginPath(); g.arc(W * fx, H * 0.14, 12, Math.PI, 0); g.fill(); ink(2); g.stroke(); g.beginPath(); g.moveTo(W * fx, 0); g.lineTo(W * fx, H * 0.14); g.stroke(); }
      g.fillStyle = '#FBF8E8'; g.beginPath(); g.ellipse(W * 0.82, H * 0.62, 28, 7, 0, 0, 7); g.fill(); ink(2); g.stroke(); g.fillRect(W * 0.82 - 3, H * 0.62, 6, H * 0.2);
    }
    if (s.kind === 'records') {                                                                     // sleeves on the wall, crates below
      for (let y = H * 0.08; y < H * 0.5; y += 44) for (let x = 10; x < W - 40; x += 46) {
        g.fillStyle = r.pick(['#E8263F', '#141026', '#F4D35E', '#2E3BDB', '#E0368F', '#FBF8E8', '#3FC1B0']); g.fillRect(x, y, 38, 38); ink(2); g.strokeRect(x, y, 38, 38);
        if (r.chance(0.5)) { g.fillStyle = r.pick(['#0B0B0B', '#FBF8E8']); g.beginPath(); g.arc(x + 19, y + 19, r.range(6, 14), 0, 7); g.fill(); }
      }
      g.fillStyle = '#8C5A3C'; for (let x = 10; x < W - 60; x += 80) { g.fillRect(x, H * 0.62, 66, H * 0.2); ink(2); g.strokeRect(x, H * 0.62, 66, H * 0.2); }
    }
  }, false);
}
function signTex(s, w, h) {
  const px = 128;
  return canvasTex(Math.round(w * px), Math.round(h * px), (g, W, H) => {
    g.fillStyle = s.bg; g.fillRect(0, 0, W, H);
    g.strokeStyle = s.fg; g.lineWidth = 4; g.strokeRect(8, 8, W - 16, H - 16);
    let size = H * 0.56; const font = sz => `900 ${sz}px "Arial Black", Arial, sans-serif`;
    do { g.font = font(size); size -= 2; } while (g.measureText(s.name.toUpperCase()).width > W - 40 && size > 10);
    g.fillStyle = s.fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s.name.toUpperCase(), W / 2, H * 0.54);
  }, false);
}

// w: frontage width (m). Returns a group at the face: sign, pillars, glass with interior, door, shutter, crates
export function buildShop(s, w) {
  const g = new THREE.Group(), r = rng(s.seed + 3), F = s.frame, hGlass = 2.25, signY = 2.75;
  g.add(at(box(w, 0.62, 0.14, s.bg, { ink: 0.008 }), 0, signY, 0.07));
  const sg = flatPic(w - 0.08, 0.54, signTex(s, w - 0.08, 0.54)); sg.position.set(0, signY, 0.145); g.add(sg);
  for (const sx of [-1, 1]) g.add(at(box(0.18, signY - 0.31, 0.16, F, { ink: 0.008 }), sx * (w / 2 - 0.09), (signY - 0.31) / 2, 0.08));
  const inner = w - 0.36, doorW = Math.min(1.0, inner * 0.4), glassW = inner - doorW - 0.08, gx = -s.doorAt * (doorW + 0.08) / 2, dx = s.doorAt * (inner - doorW) / 2;
  const it = flatPic(glassW, hGlass - 0.45, interiorTex(s, glassW, hGlass - 0.45)); it.position.set(gx, 0.45 + (hGlass - 0.45) / 2, 0.03); g.add(it);
  g.add(at(box(glassW, 0.45, 0.12, F, { ink: 0.006 }), gx, 0.225, 0.06));                                         // stall riser
  for (const [x, y, bw, bh] of [[gx, hGlass, glassW + 0.06, 0.08], [gx, 0.47, glassW + 0.06, 0.05], [gx, 0.45 + (hGlass - 0.45) / 2, 0.05, hGlass - 0.45]])
    g.add(at(box(bw, bh, 0.08, F, { ink: 0.005 }), x, y, 0.07));
  g.add(at(box(doorW, hGlass, 0.06, F, { ink: 0.007 }), dx, hGlass / 2, 0.04));                                    // door: frame + glass
  const dg = flatPic(doorW - 0.2, hGlass - 0.5, interiorTex({ ...s, seed: s.seed + 1 }, doorW - 0.2, hGlass - 0.5)); dg.position.set(dx, hGlass / 2 + 0.1, 0.075); g.add(dg);
  g.add(at(box(0.05, 0.3, 0.05, '#C9C2B0', { ink: 0.003 }), dx - s.doorAt * (doorW / 2 - 0.15), 1.05, 0.1));
  g.add(at(box(inner, signY - 0.31 - hGlass, 0.1, F, { ink: 0.005 }), 0, (signY - 0.31 + hGlass) / 2, 0.05));       // transom
  if (s.shutter > 0) {                                                                                             // a half-down roller shutter over the glass
    const sh = (hGlass - 0.45) * s.shutter, n = Math.max(3, Math.round(sh / 0.08));
    for (let k = 0; k < n; k++) g.add(at(box(glassW + 0.04, sh / n - 0.012, 0.03, k % 2 ? '#B9B4A8' : '#C9C2B0', { ink: 0.002 }), gx, hGlass - (k + 0.5) * sh / n, 0.13));
    g.add(at(box(glassW + 0.2, 0.16, 0.18, '#8C8577', { ink: 0.005 }), gx, hGlass + 0.06, 0.12));
  }
  if (s.crates) for (let k = 0; k < Math.floor(glassW / 0.55); k++) {                                              // fruit crates out front
    const cx = gx - glassW / 2 + 0.3 + k * 0.55, c = box(0.48, 0.28, 0.38, '#C8553D', { ink: 0.005 });
    g.add(at(c, cx, 0.32, 0.4)); g.add(at(box(0.5, 0.18, 0.4, '#8C5A3C', { ink: 0.004 }), cx, 0.09, 0.4));
    const fruit = r.pick([['#F2643A', '#F4D35E'], ['#2E9E5B', '#5FBF7A'], ['#E8263F', '#E0368F'], ['#F6E27A', '#F2643A']]);
    for (let j = 0; j < 6; j++) g.add(at(box(0.11, 0.09, 0.11, r.pick(fruit), { ink: 0.003 }), cx + r.range(-0.15, 0.15), 0.5, 0.4 + r.range(-0.1, 0.1)));
  }
  if (s.kind === 'cafe') for (const sx of [-1, 1]) {                                                               // a table and chair outside
    const tx = gx + sx * glassW * 0.25;
    g.add(at(box(0.6, 0.04, 0.6, PAL.white, { ink: 0.005 }), tx, 0.74, 0.75)); g.add(at(box(0.05, 0.72, 0.05, PAL.ink, { ink: false }), tx, 0.36, 0.75));
    g.add(at(box(0.4, 0.04, 0.4, s.bg, { ink: 0.004 }), tx + 0.45, 0.45, 0.75)); g.add(at(box(0.04, 0.45, 0.04, PAL.ink, { ink: false }), tx + 0.45, 0.225, 0.75));
  }
  if (s.kind === 'kiosk' || s.kind === 'records') {                                                                // an A-board on the pavement
    const ab = box(0.5, 0.75, 0.04, '#141026', { ink: 0.005 }); ab.position.set(-dx * 0.2, 0.375, 0.9); ab.rotation.x = -0.15; g.add(ab);
  }
  g.userData.shop = s;
  return g;
}
