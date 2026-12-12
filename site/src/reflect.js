// Planar reflection for the riso room (MATERIALS_BENCHMARK.md, R*). One extra render of the *fill plate only* (no ink hulls, no
// post) from the camera mirrored in the plane y = planeY, at a fraction of the screen's size. Because every material in the
// scene is already a flat toon fill, the reflection arrives in the room's own palette; look.js (toonFrag) then posterises it,
// inks its edges, breaks it with ripples and weights it by Fresnel(IOR). The technique is three.js's Reflector (virtual camera +
// projective texture + oblique near plane); the rest is the room's.
import * as THREE from 'three';
import { CUT_LAYER } from './look.js';

export function makeReflector(renderer, shared, { scale = 0.5, minSide = 96 } = {}) {
  const rt = new THREE.WebGLRenderTarget(minSide, minSide, { type: THREE.HalfFloatType, depthBuffer: true, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const cam = new THREE.PerspectiveCamera();
  const N = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), V = new THREE.Vector3(), T = new THREE.Vector3(), L = new THREE.Vector3(), Rm = new THREE.Matrix4();
  const size = new THREE.Vector2(), clr = new THREE.Color();
  const S = { rt, scale, every: 1, frame: 0, farOut: 38, farIn: 14, planeY: 0, drawn: 0, kept: 0, last: 0, enabled: true, minAngle: 0.013, minAngleIn: 0.026, shadowTaps: 3 };
  // what the mirror draws: the scene's meshes, minus those too far or too small to show in a mirror this size (a 5-pixel thing is
  // not worth a draw call). The list is rebuilt about once a second; the visible flags are put back right after the pass.
  let list = [], listAge = 1e9; const hidden = [], sph = new THREE.Sphere(), cp = new THREE.Vector3();
  const rebuild = scene => { list = []; scene.traverse(o => { if (o.isMesh && !o.isSkinnedMesh && o.geometry && (o.layers.mask & 5)) list.push(o); }); listAge = 0; };
  const dummy = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);       // bound while the mirror is drawn: a shader may not read the texture it writes (feedback loop: the draws are refused)
  dummy.needsUpdate = true;
  shared.uReflTex.value = rt.texture;

  S.render = function (scene, camera, { outdoor = false, force = false } = {}) {
    S.drawn = 0;
    if (!S.enabled) { shared.uReflOn.value = 0; return false; }
    if (!force && S.every > 1 && (S.frame++ % S.every) !== 0 && S.last) { shared.uReflOn.value = 1; return true; }   // keep last frame's picture (the matrix below must match it: skipped frames reuse the stored matrix)
    P.set(0, S.planeY, 0);
    camera.updateMatrixWorld();
    V.setFromMatrixPosition(camera.matrixWorld);
    if (V.y <= S.planeY + 0.02) { shared.uReflOn.value = 0; return false; }                // under the plane: nothing to show
    renderer.getDrawingBufferSize(size);
    const w = Math.max(minSide, Math.round(size.x * S.scale)), h = Math.max(minSide, Math.round(size.y * S.scale));
    if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
    // virtual camera: the eye mirrored in the plane, looking at the mirrored target (three.js Reflector)
    const view = P.clone().sub(V).reflect(N).negate().add(P);                              // = mirrored eye
    Rm.extractRotation(camera.matrixWorld);
    L.set(0, 0, -1).applyMatrix4(Rm).add(V);
    T.copy(P).sub(L).reflect(N).negate().add(P);
    cam.position.copy(view); cam.up.set(0, 1, 0).applyMatrix4(Rm).reflect(N); cam.lookAt(T);
    cam.fov = camera.fov; cam.aspect = camera.aspect; cam.near = camera.near; cam.far = outdoor ? S.farOut : S.farIn;
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();      // the far plane is shorter than the main camera's: the mirror only needs what is near
    // the screen-space matrix the fill shader projects a world point with (to find where its mirror image landed)
    const M = shared.uReflMat.value;
    M.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    cam.layers.set(0); cam.layers.enable(CUT_LAYER);
    if (listAge++ > 60) rebuild(scene);
    const far = cam.far, minA = outdoor ? S.minAngle : S.minAngleIn; hidden.length = 0;
    for (const m of list) {
      if (!m.visible) continue;
      const g = m.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
      sph.copy(g.boundingSphere).applyMatrix4(m.matrixWorld);
      const d = Math.max(0.5, cp.copy(sph.center).sub(V).length());
      if (d - sph.radius > far || sph.radius / d < minA) { m.visible = false; hidden.push(m); }
    }
    S.kept = list.length - hidden.length;
    const tapsWas = shared.uShadowTaps.value; shared.uShadowTaps.value = S.shadowTaps;
    const prevRT = renderer.getRenderTarget(), prevBG = scene.background, prevAuto = renderer.autoClear;
    renderer.getClearColor(clr); const ca = renderer.getClearAlpha();
    scene.background = null; renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear();
    S.reflecting = true; shared.uReflTex.value = dummy; shared.uReflOn.value = 0;
    renderer.render(scene, cam);
    S.reflecting = false; shared.uReflTex.value = rt.texture; shared.uShadowTaps.value = tapsWas;
    for (const m of hidden) m.visible = true;
    renderer.setClearColor(clr, ca); renderer.setRenderTarget(prevRT); scene.background = prevBG; renderer.autoClear = prevAuto;
    S.drawn = renderer.info.render.calls; S.last = performance.now();
    shared.uReflOn.value = 1;
    return true;
  };
  S.dispose = () => rt.dispose();
  return S;
}
