// Skinned pieces that share a material and a bind merged into one skinned mesh: the townspeople (crowd.js) and him
// (man.js) are built from the same ~34-piece rig, which drawn piece by piece is ~70 draws a head with the ink.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// his rig is ~38 skinned pieces (every finger, lace, collar): a crowd of those is ~80 draws a head with the ink.
// Pieces that share a material and a bind are merged into one skinned mesh: ~11 a head, same look, same skeleton.
const mergedCache = new Map();
export function mergeByMaterial(root) {
  const all = []; root.traverse(o => { if (o.isMesh) all.push(o); });
  const groups = new Map();
  for (const o of all) { const k = o.material.name; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(o); }
  const out = [];
  for (const [, list] of groups) {
    const first = list[0];
    const same = list.filter(o => o.isSkinnedMesh && o.skeleton.bones.length === first.skeleton.bones.length && o.skeleton.bones.every((b, i) => b === first.skeleton.bones[i]) && o.bindMatrix.equals(first.bindMatrix) && o.matrix.equals(first.matrix) && o.parent === first.parent);
    if (same.length < 2 || !first.isSkinnedMesh) { out.push(...list); continue; }
    const mk = first.material.name + '|' + same.map(o => o.geometry.uuid).join(',');
    let merged = mergedCache.get(mk);
    if (!merged) {
    const keys = Object.keys(first.geometry.attributes).filter(k => same.every(o => o.geometry.attributes[k]));
    const geos = same.map(o => { const g = o.geometry.clone(); for (const k of Object.keys(g.attributes)) if (!keys.includes(k)) g.deleteAttribute(k); for (const k of Object.keys(g.morphAttributes)) delete g.morphAttributes[k]; return g.index ? g : g; });
    const allIdx = geos.every(g => g.index), noIdx = geos.every(g => !g.index);
    merged = mergeGeometries(allIdx || noIdx ? geos : geos.map(g => g.index ? g.toNonIndexed() : g));
    if (!merged) { out.push(...list); continue; }
    merged._stable = true; mergedCache.set(mk, merged);                   // every person shares it: anything that reshapes a mesh clones first
    }
    const m = new THREE.SkinnedMesh(merged, first.material);
    m.name = first.name; m.position.copy(first.position); m.quaternion.copy(first.quaternion); m.scale.copy(first.scale);
    first.parent.add(m); m.bind(first.skeleton, first.bindMatrix);
    for (const o of same) o.removeFromParent();
    out.push(m, ...list.filter(o => !same.includes(o)));
  }
  return out;
}

// Bones that carry nothing (fingers, toes, the far arm: no mesh, no add-on frame under them) are hidden. Their matrices
// are still made every frame (updateMatrixWorld does not look at visible) and the skin still follows them, but the
// renderer's walk of the scene, once a pass, no longer goes down them: about 40 objects a person less in every pass.
// Anything later put on such a bone, or on one under it, shows its chain again.
const ADD = THREE.Object3D.prototype.add;
function addShow(...o) { for (let q = this; q?.isBone; q = q.parent) if (q._hidBone) { q._hidBone = false; q.visible = true; } return ADD.apply(this, o); }
export function pruneBones(root) {
  const carries = b => { let n = false; b.traverse(c => { if (!c.isBone) n = true; }); return n; };
  const visit = b => { if (!carries(b)) { b.visible = false; b._hidBone = true; b.traverse(c => { if (c.isBone) c.add = addShow; }); return; } for (const c of b.children) if (c.isBone) visit(c); };
  for (const c of root.children) { if (c.isBone) visit(c); else c.traverse(x => { if (x.isBone && x.parent && !x.parent.isBone) visit(x); }); }
  return root;
}
