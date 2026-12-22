// Draw calls: a town chunk is built of many baked groups (each building, the paving, the props), and each draws its own
// mesh per material. weldSteps merges the meshes that share a material across the whole chunk. The groups stay (their
// boxes, lights and userData are still read); only their drawn meshes move into the chunk. A building that has to go
// (he walks into it) is taken out of the merged mesh by group.userData.show(false), and put back by show(true).
import * as THREE from 'three';

const PER = 150000;   // [S] vertices a merged mesh holds at most: one upload stays inside a frame

const plain = m => m.isMesh && !m.isInstancedMesh && !m.isSkinnedMesh && m.visible && !m.children.length
  && !Array.isArray(m.material) && !m.material.transparent && !m.geometry.index && !m.geometry.groups.length
  && !Object.keys(m.userData).length && !Object.keys(m.geometry.morphAttributes).length
  && Object.values(m.geometry.attributes).every(a => !a.isInterleavedBufferAttribute);

const keyOf = m => [m.material.uuid, m.layers.mask, m.castShadow, m.receiveShadow, m.renderOrder, m.frustumCulled,
  Object.entries(m.geometry.attributes).map(([k, a]) => k + a.itemSize + a.array.constructor.name + a.normalized).sort().join()].join('|');

export function* weldSteps(g, skip = () => false) {
  g.updateMatrixWorld(true);
  const inv = g.matrixWorld.clone().invert(), by = new Map();
  for (const o of g.children) {
    // only blocks nothing moves or hides later: the buildings, and plain baked scenery (carrying its lights at most)
    if (!o.visible || skip(o) || !(o.userData.lot || o.name.endsWith(':baked') && Object.keys(o.userData).every(k => k === 'lights'))) continue;
    for (const m of o.children) if (plain(m)) { const k = keyOf(m); (by.get(k) || by.set(k, []).get(k)).push([m, o]); }
  }
  for (const list of by.values()) {
    for (let i = 0, j; i < list.length; i = j) {
      let n = 0; for (j = i; j < list.length && (j === i || n + list[j][0].geometry.attributes.position.count <= PER); j++) n += list[j][0].geometry.attributes.position.count;
      if (j - i < 2) continue;
      join(g, inv, list.slice(i, j), n);
      yield 'weld';
    }
  }
}

function join(g, inv, part, total) {
  const first = part[0][0], out = new THREE.BufferGeometry(), M = new THREE.Matrix4(), N = new THREE.Matrix3();
  for (const [k, a] of Object.entries(first.geometry.attributes))
    out.setAttribute(k, new THREE.BufferAttribute(new a.array.constructor(total * a.itemSize), a.itemSize, a.normalized));
  const mesh = new THREE.Mesh(out, first.material);
  for (const k of ['castShadow', 'receiveShadow', 'renderOrder', 'frustumCulled']) mesh[k] = first[k];
  mesh.layers.mask = first.layers.mask;
  let v = 0;
  for (const [m, owner] of part) {
    const count = m.geometry.attributes.position.count, e = M.multiplyMatrices(inv, m.matrixWorld).elements, f = N.getNormalMatrix(M).elements;
    for (const [k, to] of Object.entries(out.attributes)) {
      const from = m.geometry.attributes[k];
      to.array.set(from.array.subarray(0, count * from.itemSize), v * from.itemSize);
    }
    const P = out.attributes.position.array, Q = out.attributes.normal?.array;
    for (let i = v * 3; i < (v + count) * 3; i += 3) {
      const x = P[i], y = P[i + 1], z = P[i + 2];
      P[i] = e[0] * x + e[4] * y + e[8] * z + e[12]; P[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; P[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      if (!Q) continue;
      const a = Q[i], b = Q[i + 1], c = Q[i + 2], nx = f[0] * a + f[3] * b + f[6] * c, ny = f[1] * a + f[4] * b + f[7] * c, nz = f[2] * a + f[5] * b + f[8] * c;
      const l = Math.hypot(nx, ny, nz) || 1; Q[i] = nx / l; Q[i + 1] = ny / l; Q[i + 2] = nz / l;
    }
    if (owner.userData.lot) takeOut(owner, out.attributes.position, v * 3, (v + count) * 3);
    m.removeFromParent(); m.geometry.dispose(); v += count;
  }
  out.computeBoundingSphere();
  g.add(mesh);
}

// a building's share of a merged mesh: its triangles shrink to a point while it is out
function takeOut(owner, pos, from, to) {
  const u = owner.userData, parts = u.welded ||= [];
  parts.push({ pos, from, to, kept: null });
  u.show ||= on => {
    for (const p of parts) {
      if (on === !p.kept) continue;
      if (on) { p.pos.array.set(p.kept, p.from); p.kept = null; }
      else { p.kept = p.pos.array.slice(p.from, p.to); p.pos.array.fill(0, p.from, p.to); }
      p.pos.addUpdateRange(p.from, p.to - p.from); p.pos.needsUpdate = true;
    }
  };
}
