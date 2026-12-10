p='/Users/namansoni/music videos/n1m21n-room-integrate/site/src/open/main.js'; s=open(p).read()
# a dog's lying-up / eating spot or its first place inside a solid (a stall, a wall, a parked car): the nearest clear ground
helper='''// where a dog means to be, moved to the nearest clear ground when the town put it inside a solid (a stall, a wall's
// footing, a parked scooter): rings a body wide out to DOG.clear, the first clear point wins (agents/strays.js does
// not know the drawn solids; the world does)
function dogClear(x, z) {
  const free = (a, b) => { const g = groundAt(WORLD, a, b); return !S3.pushFlat(a, b, g + STEP_UP, g + DOG_BODY.hip + 0.15, DOG.body * 0.5, _so); };
  if (free(x, z)) return [x, z];
  for (let rr = DOG.body; rr <= DOG.clear; rr += DOG.body) for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283, px = x + Math.cos(a) * rr, pz = z + Math.sin(a) * rr; if (free(px, pz)) return [px, pz]; }
  return [x, z];
}
function strayDogs() {'''
assert s.count('function strayDogs() {')==1; s=s.replace('function strayDogs() {', helper,1)
old="q.x = a.x; q.z = a.z + DZ; }"
assert old in s; s=s.replace(old,"[q.x, q.z] = dogClear(a.x, a.z + DZ); }",1)
old="q.hq = hq; q.day = day; q.at = strayAt(TOWN, d, day % 365, hour, fedAgo(TOWN, d, at)); poseDog(q, q.at.act);"
assert old in s
s=s.replace(old,"q.hq = hq; q.day = day; q.at = strayAt(TOWN, d, day % 365, hour, fedAgo(TOWN, d, at)); { const [cx, cz] = dogClear(q.at.x, q.at.z + DZ); q.at = { ...q.at, x: cx, z: cz - DZ }; } poseDog(q, q.at.act);",1)
open(p,'w').write(s); print('ok')
