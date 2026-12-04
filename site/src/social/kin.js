// Kinship over the town's people array (person.mother / person.father are ids or null).
//   ancestors(P, id, depth)  Map ancestorId -> generations up (1 parent, 2 grandparent, 3 great-grandparent)
//   blood(P, a, b, depth)    the closest shared ancestor as [up from a, up from b], or null
//   relation(P, a, b)        'mother', 'brother', 'cousin', 'wife', 'father-in-law', ... or null
//   marriageBlocked(P, a, b) blood kin up to second cousins (shared great-grandparent) never marry

export function ancestors(P, id, depth = 3) {
  const out = new Map();
  let gen = [id];
  for (let d = 1; d <= depth; d++) {
    const next = [];
    for (const x of gen) for (const pa of [P[x].mother, P[x].father]) if (pa != null && !out.has(pa)) { out.set(pa, d); next.push(pa); }
    gen = next;
    if (!gen.length) break;
  }
  return out;
}

export function blood(P, a, b, depth = 3) {
  if (a === b) return [0, 0];
  const A = ancestors(P, a, depth), B = ancestors(P, b, depth);
  if (A.has(b)) return [A.get(b), 0];
  if (B.has(a)) return [0, B.get(a)];
  let best = null;
  for (const [x, da] of A) if (B.has(x)) { const db = B.get(x); if (!best || da + db < best[0] + best[1]) best = [da, db]; }
  return best;
}

export const marriageBlocked = (P, a, b) => blood(P, a, b, 3) !== null;

// families already joined by a marriage: some blood relative of a (2 up) is married to some blood relative of b
export function familiesLinked(P, a, b) {
  const kin = id => { const s = new Set([id]); const A = ancestors(P, id, 2); for (const x of A.keys()) { s.add(x); for (const k of P[x].kids) s.add(k); } return s; };
  const ka = kin(a), kb = kin(b);
  for (const x of ka) { const p = P[x]; for (const s of [p.spouse, ...p.exes]) if (s != null && kb.has(s)) return true; }
  return false;
}

const W = (p, m, f) => (p.sex === 'f' ? f : m);
export function relation(P, a, b) {
  const pa = P[a], pb = P[b];
  if (pa.spouse === b) return W(pb, 'husband', 'wife');
  const r = blood(P, a, b, 3);
  if (r) {
    const [ua, ub] = r;                                  // b is ub generations below the shared ancestor, a is ua
    if (ua === 0) return ['', W(pb, 'son', 'daughter'), W(pb, 'grandson', 'granddaughter'), W(pb, 'great-grandson', 'great-granddaughter')][ub];
    if (ub === 0) return ['', W(pb, 'father', 'mother'), W(pb, 'grandfather', 'grandmother'), W(pb, 'great-grandfather', 'great-grandmother')][ua];
    if (ua === 1 && ub === 1) return W(pb, 'brother', 'sister');
    if (ua === 1 && ub === 2) return W(pb, 'nephew', 'niece');
    if (ua === 2 && ub === 1) return W(pb, 'uncle', 'aunt');
    if (ua === 2 && ub === 2) return 'cousin';
    if (ua === 3 && ub === 3) return 'second cousin';
    return 'cousin once removed';
  }
  const sp = pa.spouse;                                  // in-laws: through a's spouse, or b's spouse is a's blood kin
  if (sp != null) {
    const r2 = blood(P, sp, b, 1);
    if (r2 && r2[1] === 0 && r2[0] === 1) return W(pb, 'father-in-law', 'mother-in-law');
    if (r2 && r2[0] === 1 && r2[1] === 1) return W(pb, 'brother-in-law', 'sister-in-law');
  }
  if (pb.spouse != null) {
    const r3 = blood(P, a, pb.spouse, 1);
    if (r3 && r3[0] === 0 && r3[1] === 1) return W(pb, 'son-in-law', 'daughter-in-law');
    if (r3 && r3[0] === 1 && r3[1] === 1) return W(pb, 'brother-in-law', 'sister-in-law');
  }
  return null;
}

// the paternal line's root (the oldest father-line ancestor known in town): the family tree a person belongs to
export function lineageOf(P, id) {
  let x = id;
  while (P[x].father != null) x = P[x].father;
  return x;
}
