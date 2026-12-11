// SUN SHADOW MAP (LOOK_BENCHMARK.md B1-B5). One orthographic depth pass from the key light (sun, or the moon at night), a box
// around the man that follows him, snapped to whole texels so nothing shimmers when he or the camera moves. The toon fragment
// (look.js sunVis) samples it with a normal-offset + slope-scaled bias, a 12-tap disc and a smoothstep, so a shadow is a flat
// band with a clean edge, like the terminator. Casters are everything on layer 0 except decals, glass and lit-up things.
import * as THREE from 'three';

export function makeSunShadow({ renderer, shared, size = 2048, radius = 9, depth = 60 } = {}) {
  const depthTex = new THREE.DepthTexture(size, size);
  depthTex.type = THREE.UnsignedIntType; depthTex.minFilter = depthTex.magFilter = THREE.NearestFilter;
  const rt = new THREE.WebGLRenderTarget(size, size, { depthTexture: depthTex, depthBuffer: true, magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter });
  const cam = new THREE.OrthographicCamera(-radius, radius, radius, -radius, 0.1, depth);
  const mat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2 });
  const right = new THREE.Vector3(), up = new THREE.Vector3(), fwd = new THREE.Vector3(), c = new THREE.Vector3(), eye = new THREE.Vector3(), M = new THREE.Matrix4();
  let hide = [], scan = 0, enabled = true, every = 1, n = 0, texelW = 2 * radius / size;
  const hidden = [];

  // things that must not cast: decals / glass / sprites (transparent or basic materials), lit-up things (unlit toon), anything flagged
  // walls (userData.wall) never cast: the diorama's walls are cut away from the camera, so a wall shadow would flicker with the view
  const noCast = o => o.userData.noShadow || o.userData.wall || o.isSprite || o.isPoints || o.isLine
    || !o.material?.uniforms?.uColor || o.material.transparent || o.material.uniforms.uUnlit?.value > 0.5;
  // too small to throw a shadow anyone would see (under ~5 cm across): not worth a draw call. Skinned parts are judged by their rest bounds, so they stay.
  const sph = new THREE.Sphere(), sv = new THREE.Vector3();
  const tiny = o => { if (o.isSkinnedMesh) return false; const g = o.geometry; if (!g) return false; if (!g.boundingSphere) g.computeBoundingSphere(); sph.copy(g.boundingSphere).applyMatrix4(o.matrixWorld); return sph.radius < 0.025; };
  function rescan(scene) {
    hide = [];
    scene.updateMatrixWorld();
    scene.traverse(o => {
      if (!o.isMesh || !o.layers.test(cam.layers)) return;
      if (o.isInstancedMesh) { if (o.userData.noShadow) hide.push(o); return; }
      if (noCast(o) || tiny(o)) hide.push(o);
    });
  }
  const api = {
    rt, cam, get size() { return size; }, get texel() { return texelW; }, get nHidden() { return hide.length; },
    set enabled(v) { enabled = !!v; if (!enabled) shared.uShadowOn.value = 0; }, get enabled() { return enabled; },
    set every(v) { every = Math.max(1, v | 0); },
    // focus: the world point to centre the box on; dir: toward the key light; amount: 0..1 shadow strength (0 under overcast)
    render(scene, focus, dir, amount = 1, softness = 0.5) {
      if (!enabled || amount <= 0.001) { shared.uShadowOn.value = 0; return; }
      shared.uShadowAmt.value = amount; shared.uShadowSoft.value = softness;
      if (every > 1 && (n++ % every)) return;                              // degraded: keep last frame's map
      if ((scan -= 1) <= 0) { scan = 90; rescan(scene); }
      // basis of the light: look down -dir; snap the centre to texel multiples in light space
      fwd.copy(dir).normalize().negate();
      right.set(0, 1, 0).cross(fwd); if (right.lengthSq() < 1e-4) right.set(1, 0, 0); right.normalize();
      up.copy(fwd).cross(right).normalize();
      const x = Math.round(focus.dot(right) / texelW) * texelW, y = Math.round(focus.dot(up) / texelW) * texelW, z = focus.dot(fwd);
      c.copy(right).multiplyScalar(x).addScaledVector(up, y).addScaledVector(fwd, z);
      eye.copy(c).addScaledVector(dir, depth * 0.5);
      cam.position.copy(eye); cam.up.copy(up); cam.lookAt(c); cam.updateMatrixWorld(true);
      cam.layers.set(0);
      for (const o of hide) if (o.visible) { o.visible = false; hidden.push(o); }
      const prevRT = renderer.getRenderTarget(), prevAuto = renderer.autoClear, bg = scene.background, ov = scene.overrideMaterial;
      scene.background = null; scene.overrideMaterial = mat;
      renderer.setRenderTarget(rt); renderer.autoClear = true; renderer.clear(false, true, false);
      renderer.render(scene, cam);
      scene.overrideMaterial = ov; scene.background = bg; renderer.autoClear = prevAuto; renderer.setRenderTarget(prevRT);
      for (const o of hidden) o.visible = true; hidden.length = 0;
      M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      shared.uShadowMat.value.copy(M);
      shared.uShadowMap.value = depthTex;
      shared.uShadowTexel.value = 1 / size;
      shared.uShadowBias.value = texelW * 1.2 / depth; shared.uShadowNB.value = texelW * 1.6;
      shared.uShadowOn.value = 1;
    },
    dispose() { rt.dispose(); depthTex.dispose(); mat.dispose(); },
  };
  return api;
}
