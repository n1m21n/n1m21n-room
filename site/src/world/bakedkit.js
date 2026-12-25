// Plan 37 phase F loader: a baked kit file (tools/kits/bake.py) -> three.js BufferGeometry per part.
// File: u32 parts; per part u8 material id, u32 vertex count, u32 index count, int16 x3 positions, u16 indices.
// The kit's .json gives the box the int16s are normalised to; `info.box` = [lo, hi].
export function parseKit(buf, box) {
  const dv = new DataView(buf), lo = box[0], sz = [box[1][0] - lo[0], box[1][1] - lo[1], box[1][2] - lo[2]], parts = [];
  let o = 0; const n = dv.getUint32(o, true); o += 4;
  for (let p = 0; p < n; p++) {
    const mat = dv.getUint8(o); o += 1; const nv = dv.getUint32(o, true); o += 4; const ni = dv.getUint32(o, true); o += 4;
    const pos = new Float32Array(nv * 3);
    for (let i = 0; i < nv * 3; i++) { pos[i] = lo[i % 3] + (dv.getInt16(o + i * 2, true) + 32767) / 65534 * sz[i % 3]; }
    o += nv * 6; const idx = new Uint16Array(ni);
    for (let i = 0; i < ni; i++) idx[i] = dv.getUint16(o + i * 2, true);
    o += ni * 2; parts.push({ mat, pos, idx });
  }
  return parts;
}
export function kitGeometry(THREE, part) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(part.pos, 3)); g.setIndex(new THREE.BufferAttribute(part.idx, 1)); g.computeVertexNormals(); return g;
}
