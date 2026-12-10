p='/Users/namansoni/music videos/n1m21n-room-integrate/site/src/open/main.js'; s=open(p).read()
old="    if (step > 0) { q.x += dx / dd * step; q.z += dz / dd * step; q.g.rotation.y = Math.atan2(dx, dz); q.y = null; }"
assert old in s
new='''    if (step > 0) {                                                        // collision: a dog steers round a wall or a stall the way a walker inside does (occupancy STEER), keeping the side it picked
      let ux = dx / dd, uz = dz / dd; const g0 = q.y ?? groundAt(WORLD, q.x, q.z), clear = (x, z) => !S3.pushFlat(x, z, g0 + STEP_UP, g0 + DOG_BODY.hip + 0.15, DOG.body * 0.4, _so);
      if (!clear(q.x + ux * STEER.look, q.z + uz * STEER.look)) { const side = q.side || 1;
        for (const tr of STEER.turns) { const c = Math.cos(tr * side), sn = Math.sin(tr * side), vx = ux * c + uz * sn, vz = -ux * sn + uz * c; if (clear(q.x + vx * STEER.look, q.z + vz * STEER.look)) { ux = vx; uz = vz; if (tr < 0) q.side = -side; break; } } }
      else q.side ||= 1;
      q.x += ux * step; q.z += uz * step; q.g.rotation.y = Math.atan2(ux, uz); q.y = null; }'''
s=s.replace(old,new,1)
if "STEER" not in s.split("function strayDogs")[0].split("\n// Collision")[0][:20000]:
    s=s.replace("import { part } from '../world/bodyspace.js';","import { part } from '../world/bodyspace.js';\nimport { STEER } from '../world/occupancy.js';",1)
open(p,'w').write(s)
