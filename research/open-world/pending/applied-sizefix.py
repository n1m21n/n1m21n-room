import sys
R=sys.argv[1]
p=R+'world/kits/public.js'; s=open(p).read()
def rep(a,b):
    global s
    assert s.count(a)==1,(a[:60],s.count(a)); s=s.replace(a,b)
rep("""  const P = PUBLIC[type], [mw, md] = P.max || [34, 20];
  return { W: q(Math.max(10, Math.min(mw, w - 9))), D: q(Math.max(11.5, Math.min(md, d - 6))) };""",
"""  const P = PUBLIC[type], [mw, md] = P.max || [34, 20];
  // 35 buildings r2: and never smaller than its own rooms: the back band as deep as its deepest big room, the front as
  // deep as its entry, the bands as long as its rooms side by side need (each on its narrow side, spread over its
  // floors). Before this a room that fitted no cell went up a floor, and on one floor it was lost (a fish landing
  // with no auction floor, a substation with no machine hall). The lot still bounds it.
  const s = k => ROOMS[k].size, nf = P.floors || 1;
  const needD = (P.big?.length ? Math.max(...P.big.map(k => s(k).D[0])) + 0.2 : 0) + s(P.entry).D[0] + 0.2 + DH + 2 * T;
  const needW = P.rooms.filter(k => k !== P.entry).reduce((a, k) => a + Math.min(s(k).W[0], s(k).D[0]) + 0.2 + T, 0) / (2 * nf) + s(P.entry).W[0] + 0.3 + T;
  return { W: q(Math.max(10, Math.min(Math.max(mw, needW), w - 9))), D: q(Math.max(11.5, Math.min(Math.max(md, needD), d - 6))) };""")
for name,big in [("'fish landing': {","auction_floor"),("'substation': {","machine_hall"),("'cemetery': {","small_hall"),("'common': {","bandstand")]:
    rep(name+" max:", name+" big: ['"+big+"'], max:")
open(p,'w').write(s); print('ok')
