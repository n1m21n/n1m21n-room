const base = process.argv[2];
const { planPublicFloor, PUBLIC } = await import(base + '/world/kits/public.js');
const progs = Object.keys(PUBLIC); let fails = 0, rooms = 0; const kinds = {}, items = {};
for (const t of progs) for (const sd of [11, 222, 3333]) {
  const P = PUBLIC[t];
  try {
    const F = planPublicFloor(sd, { type: t, W: 14, D: 11 });
    for (const m of F.rooms) { rooms++; const pl = m.plan; kinds[pl.wall.kind + '/' + (pl.band?.kind || '-')] = (kinds[pl.wall.kind + '/' + (pl.band?.kind || '-')] || 0) + 1;
      for (const i of pl.items) items[i.id] = (items[i.id] || 0) + 1; }
    if (sd === 11) console.log(t.padEnd(22), F.home.char && Object.values(F.home.char).map(v => v.toFixed(2)).join(' '), F.rooms.slice(0, 3).map(m => `${m.type}:${m.plan.wall.kind}:${m.plan.wall.a}:${m.plan.band?.kind || '-'}:${m.plan.items.length}`).join('  '));
  } catch (e) { fails++; if (fails < 5) console.log('FAIL', t, sd, e.message.slice(0, 120)); }
}
console.log('rooms', rooms, 'fails', fails); console.log(kinds);
console.log(Object.entries(items).filter(([k]) => /plant|painting|plaque|clock|calendar|notice|lamp|filter|shelf|almirah|rack|carton|bucket/.test(k)));
