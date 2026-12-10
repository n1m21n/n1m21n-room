import os
R=os.path.expanduser('~/music videos/n1m21n-room-integrate/site/src/')
def ed(p, pairs):
    s=open(R+p).read()
    for a,b in pairs:
        assert s.count(a)==1, (p, a[:60], s.count(a))
        s=s.replace(a,b)
    open(R+p,'w').write(s)
ed('social/town.js', [
 ("import { travelYear } from './travel.js';", "import { travelYear } from './travel.js';\nimport { courtYear, bondYear, drawTo } from './bonds.js';"),
 ("desired: null, compat: null,", "desired: null, compat: null, court: null, bond: null,"),
 # marriage: the courted marry; the bond is what they brought
 ("  const compat = 1 - (Math.abs(a.traits.A - b.traits.A) + Math.abs(a.traits.C - b.traits.C) + Math.abs(a.traits.E - b.traits.E)) / 3;\n  a.compat = b.compat = +compat.toFixed(3);",
  "  const compat = 1 - (Math.abs(a.traits.A - b.traits.A) + Math.abs(a.traits.C - b.traits.C) + Math.abs(a.traits.E - b.traits.E)) / 3;\n  a.compat = b.compat = +compat.toFixed(3);\n  a.bond = b.bond = a.court === b.id && a.bond != null ? a.bond : +Math.min(drawTo(T, a, b), drawTo(T, b, a)).toFixed(3) || a.compat;   // Bonds r1: what they courted to, or what each was drawn to at the match\n  a.court = b.court = null;"),
 ("    const a = ageOf(T, p), wantSex = p.orient === 'same' ? p.sex : p.sex === 'm' ? 'f' : 'm';\n",
  "    const a = ageOf(T, p), wantSex = p.orient === 'same' ? p.sex : p.sex === 'm' ? 'f' : 'm';\n    { const c = p.court != null ? T.people[p.court] : null; if (c && isHere(c) && c.spouse == null && c.court === p.id) { marry(T, r, p, c); T.row.marriages++; T.row.love = (T.row.love || 0) + 1; continue; } }   // Bonds r1: the one they court\n"),
 ("    if (!r.chance(eraOf('divorce', T.year) * (1.6 - (p.compat ?? 0.6)))) continue;",
  "    if (!r.chance(eraOf('divorce', T.year) * (1.6 - (p.bond ?? p.compat ?? 0.6)))) continue;   // Bonds r1: the bond as it is now, not as it was at the wedding"),
 ("  divorces(T);\n  marriages(T);", "  bondYear(T);\n  divorces(T);\n  courtYear(T);\n  marriages(T);"),
])
ed('social/graph.js', [
 ("    if (p.spouse != null) { add(p.id, p.spouse, TIE.spouse);",
  "    if (p.court != null && T.people[p.court]?.court === p.id) add(p.id, p.court, p.bond ?? TIE.cowork);   // Bonds r1: courting, as strong as the bond\n    if (p.spouse != null) { add(p.id, p.spouse, TIE.spouse);"),
])
print('ok')
ed('open/main.js', [
 ("  return { id: pid, name: nameOf(q), age: a, job, work, home, family, means, spend, year, worry, clinic, emotion, thought, col: FACE[pid % FACE.length] };",
  "  // Bonds r1: who they are with, and how it stands (social/bonds.js): the bond as the couple's years have moved it\n  const mate = q.spouse != null ? TOWN.people[q.spouse] : q.court != null && TOWN.people[q.court]?.court === pid ? TOWN.people[q.court] : null;\n  const feel = b => b == null ? '' : b > 0.75 ? ', close' : b > 0.5 ? ', steady' : b > 0.3 ? ', drifting' : ', strained';\n  const bond = mate ? `${q.spouse != null ? 'married to' : 'courting'} ${nameOf(mate)}${feel(q.bond)}` : q.exes?.length ? `on their own, ${q.exes.length} before` : null;\n  return { id: pid, name: nameOf(q), age: a, job, work, home, family, bond, means, spend, year, worry, clinic, emotion, thought, col: FACE[pid % FACE.length] };"),
])
ed('open/ui.js', [("['family', p.family], ['means', p.means]", "['family', p.family], ['bond', p.bond], ['means', p.means]")])
ed('social/day.js', [
 ("  if (gd && !met) meet();   // the evening out",
  "  // Bonds r1: two courting, or a couple whose bond still draws them out of the house together: an evening walk side by\n  // side, on as many evenings as the bond is strong (married: and as the two are outgoing). One draw for the two (the\n  // couple's own seed), so both are on the street at the one hour; the hour is the evening errand hours (DAY.meet)\n  { const m = a >= 16 && !hurt ? (p.court != null ? T.people[p.court] : p.spouse != null ? T.people[p.spouse] : null) : null;\n    if (m && isHere(m) && (m.court === p.id || m.spouse === p.id) && p.bond != null) {\n      const rc = rng(childSeed(T.seed, `date/${Math.min(p.id, m.id)}/${day}`)), t0 = rc.range(...DAY.meet.at), len = rc.range(0.4, 1.2);   // the stroll's own length (above)\n      if (rc.chance(p.bond * (p.court != null ? 1 : (t.E + m.traits.E) / 2)) && now <= t0) { at(t0, 'home', 'home'); street(len, p.court != null ? 'out courting' : 'out together'); } } }\n  if (gd && !met) meet();   // the evening out"),
])
ed('open/main.js', [
 ("hash32(`road/${TOWN.people[q.id].hh ?? q.id}`) % keys.length === i).slice(0, n).map(q => ({ ...lookPid(q.id), act: q.act, hh: TOWN.people[q.id].hh }));",
  "hash32(`road/${walkKey(q.id)}`) % keys.length === i).sort((x, y) => String(walkKey(x.id)).localeCompare(String(walkKey(y.id)))).slice(0, n).map(q => ({ ...lookPid(q.id), act: q.act, hh: walkKey(q.id) }));\n// Bonds r1: who walks with whom: a household, or two courting (each other's court), one road and side by side\nconst walkKey = id => { const P = TOWN.people[id]; return P.court != null && TOWN.people[P.court]?.court === id ? 'c' + Math.min(id, P.court) : P.hh ?? id; };"),
])
