// Block M swatch sheet (design/materials-light-PLAN.md): every material of world/materials.js on a sphere and a slab under
// the open world's daylight; left the drawn look as it was (no material, uReal 0), right the material (uReal 1).
//   node tests/mat-swatch.mjs   -> build-cache/review/sheets/mat-swatch.png
import { start, run } from './lib/harness.mjs';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const OUT = decodeURIComponent(new URL('../../build-cache/review/', import.meta.url).pathname);
// a colour each material is usually seen in, from the palette the kits use
const COL = { wood: '#8C5A3C', fabric: '#E0368F', plaster: '#F1E9D2', metal: '#B9BCD6', clay: '#C8553D', cork: '#B67D4C', leaf: '#3E9E5B',
  vinyl: '#0B0B0B', lino: '#7FA6FF', paint: '#3FC1B0', plastic: '#F6E27A', blade: '#2E9E5B', glaze: '#FFFFFF', concrete: '#A9A3C2',
  asphalt: '#2A2935', brick: '#C8553D', paving: '#B8B5C8', stone: '#8D8FB8', glass: '#B6E3FB', rubber: '#1A1438', bark: '#6B4A5E',
  soil: '#B8875A', tin: '#A9A3C2', steel: '#2E3BDB', water: '#5A6BD8', paper: '#FBF8E8', fruit: '#F2643A', food: '#E8B07A',
  skin: '#F7A39F', hair: '#1A1438' };
run(async () => {
  const ctx = await start(), page = await ctx.browser.newPage(), errs = [];
  page.on('pageerror', e => errs.push(String(e.message || e).slice(0, 200)));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await page.goto(`${ctx.url}/bench.html?mode=none`);
  const res = await page.evaluate(async (COL) => {
    const src = await (await fetch('/src/look.js')).text(), THREE = await import(src.match(/from\s*['"]([^'"]*three[^'"]*)['"]/)[1]);   // the THREE look.js was served with
    const { mesh, makeCompositor, shared } = await import('/src/look.js');
    const { MATERIALS } = await import('/src/world/materials.js');
    const W = 300, H = 190, cv = document.createElement('canvas'); document.body.appendChild(cv);
    const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: false, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1); renderer.setSize(W, H); renderer.outputColorSpace = THREE.SRGBColorSpace;
    const comp = makeCompositor(renderer, { samples: 4 });
    const cam = new THREE.PerspectiveCamera(30, W / H, 0.05, 50); cam.position.set(0, 1.0, 3.4); cam.lookAt(0, 0, 0);
    const sun = new THREE.Vector3(-0.5, 0.75, 0.45).normalize();
    shared.uKeyDir.value.copy(sun); shared.uSun.value.copy(sun);
    shared.uSunCol.value.setRGB(1, 0.95, 0.86); shared.uSkyCol.value.setRGB(0.6, 0.75, 1); shared.uGroundY.value = -0.45;
    const out = [];
    for (const [name, m] of Object.entries(MATERIALS)) {
      const row = { name, rough: m.rough, metal: m.metal, bump: m.bump, wear: m.wear, note: m.note, img: [] };
      for (const real of [0, 1]) {
        shared.uReal.value = real;
        const scene = new THREE.Scene(); scene.background = new THREE.Color('#8C88AE');
        const o = { ink: 0.008, ...(real ? { mat: name } : {}) };
        const s = mesh(new THREE.SphereGeometry(0.42, 40, 28), COL[name] || '#cccccc', o); s.position.set(-0.55, 0, 0); scene.add(s);
        const b = mesh(new THREE.BoxGeometry(0.85, 0.85, 0.85), COL[name] || '#cccccc', o); b.position.set(0.55, 0, 0); b.rotation.set(0.25, -0.6, 0); scene.add(b);
        comp.render(scene, cam);
        row.img.push(cv.toDataURL('image/png'));
      }
      out.push(row);
    }
    return out;
  }, COL);
  const dir = OUT + 'swatch/'; fs.mkdirSync(dir, { recursive: true });
  for (const r of res) r.img.forEach((d, k) => fs.writeFileSync(`${dir}${r.name}-${k}.png`, Buffer.from(d.split(',')[1], 'base64')));
  fs.writeFileSync(dir + 'rows.json', JSON.stringify(res.map(({ img, ...r }) => r)));
  execFileSync('python3', ['-c', `
from PIL import Image, ImageDraw, ImageFont
import json, os
d='${dir}'; rows=json.load(open(d+'rows.json'))
w,h=Image.open(d+rows[0]['name']+'-0.png').size; cols=3; cw=w*2+12; ch=h+44
f=ImageFont.truetype('/System/Library/Fonts/Menlo.ttc',15); s=ImageFont.truetype('/System/Library/Fonts/Menlo.ttc',12)
n=len(rows); R=(n+cols-1)//cols
sheet=Image.new('RGB',(cols*cw+(cols+1)*16,R*ch+60),(12,10,24)); dr=ImageDraw.Draw(sheet)
dr.text((16,16),'materials: left the drawn look as it was / right with its material (daylight)',fill=(240,230,200),font=f)
for i,r in enumerate(rows):
  x=16+(i%cols)*(cw+16); y=50+(i//cols)*ch
  dr.text((x,y),r['name'],fill=(246,226,122),font=f)
  dr.text((x+110,y+2),f"rough {r['rough']}  metal {r['metal']}  bump {r['bump']}  wear {r['wear']}",fill=(170,165,200),font=s)
  for k in (0,1): sheet.paste(Image.open(f"{d}{r['name']}-{k}.png").convert('RGB'),(x+k*(w+12),y+22))
os.makedirs('${OUT}sheets',exist_ok=True); sheet.save('${OUT}sheets/mat-swatch.png'); print('${OUT}sheets/mat-swatch.png',sheet.size)`], { stdio: 'inherit' });
  console.log('materials', res.length, 'errors', errs.length, errs.slice(0, 3).join(' | '));
  await ctx.close();
});
