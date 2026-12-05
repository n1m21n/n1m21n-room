// Homes (1c-6): close-ups of furniture kits, one cell per kit x seed, against a floor and a back wall under daylight, so
// a single piece (a stove, a bucket, a quilt) can be judged at the size it is seen up close. Same seeds every run.
//   node tests/kit-sheet.mjs [--kits=bed,counter,bucket] [--seeds=1-4] [--tag=now]  -> build-cache/review/sheets/kits-<tag>.png
//   kit 'counter' builds a run with a stove and a sink; 'fan' the ceiling fan; 'v:<kind>' a vehicle (v:bicycle, v:scooter, v:van)
import { start, run, arg } from './lib/harness.mjs';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const OUT = decodeURIComponent(new URL('../../build-cache/review/', import.meta.url).pathname);
const TAG = arg('tag') || 'now', KITS = (arg('kits') || 'bed,wardrobe,desk,chair,counter,steel_rack,water_filter,bucket,geyser,tube_light,wall_clock,calendar,fan').split(',');
const [s0, s1] = (arg('seeds') || '1-4').split('-').map(Number);
run(async () => {
  const ctx = await start(), page = await ctx.browser.newPage(), errs = [];
  page.on('pageerror', e => errs.push(String(e.message || e).slice(0, 200)));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await page.goto(`${ctx.url}/bench.html?mode=none`);
  const res = await page.evaluate(async (KITS, s0, s1) => {
    const src = await (await fetch('/src/look.js')).text(), THREE = await import(src.match(/from\s*['"]([^'"]*three[^'"]*)['"]/)[1]);
    const { makeCompositor, shared } = await import('/src/look.js');
    const { FURN, makeItem, counterRun, ceilingFan } = await import('/src/world/kits/furniture.js');
    const { planVehicle, buildVehicle } = await import('/src/world/kits/vehicles.js');
    const { scheme } = await import('/src/world/palette.js'), { rng } = await import('/src/world/seed.js');
    const W = 300, H = 260, cv = document.createElement('canvas'); document.body.appendChild(cv);
    const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: false, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1); renderer.setSize(W, H); renderer.outputColorSpace = THREE.SRGBColorSpace;
    const comp = makeCompositor(renderer, { samples: 4 });
    const sun = new THREE.Vector3(-0.45, 0.75, 0.6).normalize();
    shared.uKeyDir.value.copy(sun); shared.uSun.value.copy(sun);
    shared.uSunCol.value.setRGB(1, 0.95, 0.86); shared.uSkyCol.value.setRGB(0.6, 0.75, 1); shared.uGroundY.value = 0; shared.uReal.value = 1;
    const cam = new THREE.PerspectiveCamera(32, W / H, 0.05, 40), out = [];
    for (const kit of KITS) for (let s = s0; s <= s1; s++) {
      const r = rng(1000 * s + kit.length), c = scheme(rng(s * 7 + 3)), scene = new THREE.Scene(); scene.background = new THREE.Color('#8C88AE');
      const floor = new THREE.Mesh(new THREE.BoxGeometry(8, 0.1, 8), new THREE.MeshBasicMaterial({ color: '#C9B79A' })); floor.position.y = -0.05; scene.add(floor);
      let g, size, y = 0, hang = false;
      if (kit === 'counter') { size = { w: 1.8, d: 0.6, h: 0.9 }; g = counterRun(r, size, c, ['stove', 'sink']); }
      else if (kit.startsWith('v:')) { g = buildVehicle(planVehicle(1000 * s + 7, { kind: kit.slice(2) })).g; g.rotation.y = -0.5; size = { w: 2, d: 6, h: 1.5 }; }
      else if (kit === 'fan') { size = { w: 1.2, d: 1.2, h: 0.6 }; g = ceilingFan(r, c, 0.4); y = 2.6; }
      else { const it = makeItem(kit, r, c); g = it.group; size = it.size; if (FURN[kit].place === 'hang') { hang = true; y = FURN[kit].at[0]; } }
      const wall = new THREE.Mesh(new THREE.BoxGeometry(8, 3, 0.1), new THREE.MeshBasicMaterial({ color: '#E6DCC8' })); wall.position.set(0, 1.5, -size.d / 2 - 0.05); scene.add(wall);
      g.position.y = y; scene.add(g); g.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(g), ctr = b.getCenter(new THREE.Vector3()), ext = b.getSize(new THREE.Vector3()), R = Math.max(ext.x, ext.y, ext.z * 0.8, 0.35);
      const d = R * 1.9 + 0.4; cam.position.set(ctr.x + d * 0.55, ctr.y + d * 0.42, ctr.z + d * 0.78); cam.lookAt(ctr);
      comp.render(scene, cam); out.push({ kit, seed: s, img: cv.toDataURL('image/png') });
    }
    return out;
  }, KITS, s0, s1);
  const dir = OUT + 'kits/'; fs.mkdirSync(dir, { recursive: true });
  for (const r of res) fs.writeFileSync(`${dir}${TAG}-${r.kit}-${r.seed}.png`, Buffer.from(r.img.split(',')[1], 'base64'));
  fs.writeFileSync(`${dir}${TAG}.json`, JSON.stringify(res.map(({ img, ...r }) => r)));
  execFileSync('python3', ['-c', `
from PIL import Image, ImageDraw, ImageFont
import json, os
d='${dir}'; t='${TAG}'; rows=json.load(open(d+t+'.json'))
kits=list(dict.fromkeys(r['kit'] for r in rows)); seeds=sorted(set(r['seed'] for r in rows))
w,h=Image.open(f"{d}{t}-{rows[0]['kit']}-{rows[0]['seed']}.png").size; G=6; LW=110
f=ImageFont.truetype('/System/Library/Fonts/Menlo.ttc',14); s=ImageFont.truetype('/System/Library/Fonts/Menlo.ttc',12)
sheet=Image.new('RGB',(LW+len(seeds)*(w+G)+10,len(kits)*(h+G)+44),(12,10,24)); dr=ImageDraw.Draw(sheet)
dr.text((10,12),f'kits ({t}): seeds {seeds[0]}-{seeds[-1]}, daylight',fill=(240,230,200),font=f)
for i,k in enumerate(kits):
  y=40+i*(h+G); dr.text((10,y+h//2-8),k,fill=(246,226,122),font=s)
  for j,sd in enumerate(seeds): sheet.paste(Image.open(f"{d}{t}-{k}-{sd}.png").convert('RGB'),(LW+j*(w+G),y))
os.makedirs('${OUT}sheets',exist_ok=True); sheet.save(f'${OUT}sheets/kits-{t}.png'); print('${OUT}sheets/kits-'+t+'.png',sheet.size)`], { stdio: 'inherit' });
  console.log('cells', res.length, 'errors', errs.length, errs.slice(0, 3).join(' | '));
  await ctx.close();
});
