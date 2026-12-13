// Plan 20 T8: fake rooms behind lit windows (interior mapping). The atlas (public/world/fake-rooms.webp, made by
// tools/fake-atlas.py from the lab's straight-in stills, lab.html?fake=1) holds 32 of our own P1-P8 rooms; look.js
// roomUV follows the view ray from the glass into a 4 x 3 x 4 m box and reads the picture there. One texture, one shared
// material: every lit pane of a street bakes into one mesh (parts.js bake merges by material).
import * as THREE from 'three';
import { tmat } from './parts.js';
import { rng } from './seed.js';
import { DETAIL_TIER } from './finishes.js';

// the atlas's cells, in tools/fake-atlas.py's order
export const FAKE_CELLS = { living: [0, 7], bedroom: [7, 7], kitchen: [14, 5], study: [19, 4], hall: [23, 3], bathroom: [26, 2], office: [28, 2], classroom: [30, 1], guest_room: [31, 1] };
const ALIAS = { dining: 'living', '1rk': 'living', lobby: 'hall', store: 'hall', toilet: 'bathroom', staff_room: 'office', cabin: 'office' };
let TEX = null, READY = null;
export const fakeReady = () => (fakeAtlas(), READY);   // resolves when the picture is in (the lab waits; the game just draws it a frame later)
export function fakeAtlas() {
  if (TEX) return TEX;
  if (typeof Image === 'undefined') {                                              // node (tests): a grey cell, never fetched
    TEX = new THREE.DataTexture(new Uint8Array([90, 80, 70, 255]), 1, 1); TEX.needsUpdate = true; READY = Promise.resolve(TEX); return TEX;
  }
  let ok; READY = new Promise(r => (ok = r));
  TEX = new THREE.TextureLoader().load(DETAIL_TIER.low ? '/world/fake-rooms-low.webp' : '/world/fake-rooms.webp', ok, undefined, ok);   // T10: half size on the tablet tier
  TEX.colorSpace = THREE.SRGBColorSpace; TEX.generateMipmaps = false; TEX.minFilter = THREE.LinearFilter;   // cells side by side: no mips to bleed across
  return TEX;
}
export const fakeCell = (type, seed) => { const [a, n] = FAKE_CELLS[type] || FAKE_CELLS[ALIAS[type]] || FAKE_CELLS.living; return a + rng(seed).int(0, n - 1); };

// a pane w x hh (m), its bottom y0 above the room's floor, facing +z, centred on x = 0. mode 1: lamp-lit (night), 2: by day.
// A small window would show a slice of one wall; its uv is spread (k up to 2.5) so it shows more of the room, as a
// smaller room seen through it
// who (0 = never anyone, else 1..WHO): the pane's own number, carried in v above 10 m; look.js decides from it and the
// town's share at home (uHome) whether someone is in the room, where they stand and how they pace
export const WHO = 30;
export function fakePane(w, hh, y0, cell, mode = 1, who = 0) {
  const g = new THREE.PlaneGeometry(w, hh), uv = g.attributes.uv, k = Math.min(2.5, Math.max(1, 1.8 / w)), yc = y0 + hh / 2;
  for (let i = 0; i < uv.count; i++) {
    const v = Math.min(2.95, Math.max(0.05, yc + (uv.getY(i) - 0.5) * hh * k)) + 10 * who;
    uv.setXY(i, cell * 16 + 8 + (uv.getX(i) - 0.5) * w * k, v);
  }
  const m = new THREE.Mesh(g, tmat('#ffffff', { map: fakeAtlas(), unlit: true, room: mode }));
  m.position.y = y0 + hh / 2;
  return m;
}
