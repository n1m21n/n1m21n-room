// Review stills for the materials work (MATERIALS_BENCHMARK.md): pose the camera, render in the same task as the read-back
// (the canvas is cleared after compositing, so toDataURL needs the draw and the read in one go), save a PNG.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './harness.mjs';
export const OUTD = path.resolve(ROOT, '../build-cache/review/materials');
fs.mkdirSync(OUTD, { recursive: true });

export const CAMS = {
  lane:     { city: [0, 1.7, 2.5, 0, 0.3, -12], fov: 62 },        // [dx, dy, dz, lx, ly, lz] from the lane's entry
  lanelow:  { city: [0.5, 0.45, 4.0, 0.5, 0.2, -12], fov: 62 },   // near the ground: the reflection angle
  cityhi:   { city: [0, 6.5, 5, 0, 1.5, -10], fov: 60 },
  nature:   { nature: [0, 1.6, 0, 0, 1.2, 8], fov: 62 },
  room:     { at: [0.3, 1.2, 0], pos: [3.6, 3.1, 2.6], look: [-0.6, 0.6, -0.4], fov: 62 },
  floor:    { at: [0.3, 1.2, 0], pos: [0.3, 1.1, 2.2], look: [0.3, 0, -0.8], fov: 60 },
  guitar:   { at: [0.3, 1.2, 0], pos: [1.3, 1.0, 0.1], look: [2.55, 0.65, -1.9], fov: 42 },
  turntable:{ at: [0.3, 1.2, 0], pos: [0.5, 1.35, -0.7], look: [1.3, 0.75, -2.8], fov: 42 },
  pouf:     { at: [0.3, 1.2, 0], pos: [0.8, 1.0, 2.9], look: [2.2, 0.3, 1.0], fov: 50 },
  roomwin:  { at: [0.3, 1.2, 0], pos: [-1.7, 1.6, 0.4], look: [-1.7, 1.9, -3], fov: 55 },
};

export async function shoot(page, cam, name, { tod = 12.3, weather = 'clear', fx = null, q = null } = {}) {
  const url = await page.evaluate((c, tod, weather, fx, q) => {
    const d = window.dev, P = d.player, a = d.atmo;
    d.renderer.setAnimationLoop(null);
    if (P.st.seated) P.stand(); P.cancelAuto(); P.keys.clear();
    a.setHour(tod); a.setWeather(weather); for (let i = 0; i < 400; i++) a.update(0.1);
    if (fx) for (const k in fx) { if (k in a.fx) a.fx[k] = fx[k]; }
    let at = c.at || [0.3, 1.2, 0], pos = c.pos, look = c.look;
    const z = c.city ? d.city.zone.at : c.nature ? d.nature.zone.at : null;
    if (z) { const o = c.city || c.nature; at = [z[0], z[1], 0]; pos = [z[0] + o[0], o[1], z[1] + o[2]]; look = [z[0] + o[3], o[4], z[1] + o[5]]; }
    P.pos.set(at[0], 0, at[1]); d.man.root.position.set(at[0], 0, at[1]); P.st.heading = at[2] || 0; P.st.speed = 0;
    for (let i = 0; i < 6; i++) P.update(1 / 30, i / 30);
    d.man.root.updateMatrixWorld(true);
    d.city.update(0.05, P.pos); d.nature.update(0.05, P.pos); a.setOutdoor(!!z); for (let i = 0; i < 30; i++) a.update(0.1);
    const cam = d.camera; cam.position.set(...pos); cam.lookAt(...look); cam.fov = c.fov || 50; cam.clearViewOffset?.(); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    d.look.gov.level = 0; if (d.look.refl) d.look.refl.every = 1;
    for (let i = 0; i < 4; i++) { d.look.gov.level = 0; if (d.look.refl) d.look.refl.every = 1; a.update(1 / 30); d.look.update(1 / 30, 1 / 30, P.pos); d.render(); }
    return d.renderer.domElement.toDataURL('image/png');
  }, cam, tod, weather, fx, q);
  fs.writeFileSync(path.join(OUTD, name + '.png'), Buffer.from(url.split(',')[1], 'base64'));
  return path.join(OUTD, name + '.png');
}
