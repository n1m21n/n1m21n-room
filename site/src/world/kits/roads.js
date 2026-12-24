// The road builder (plan 21, A1): one 6 m piece of a road as plain data, so the town (open/towngen.js) builds it and
// tests/road-check.mjs checks it in node, with no browser. A piece is the chord from arc length n*PIECE to (n+1)*PIECE.
//
// Every part is [u, v, len, wid, h, y, colour, material, ry]: u along the piece from its middle (+ = increasing arc
// length), v across it (roadspec's lat: + towards the left normal (-tz, tx)), len along u, wid along v, h tall with its
// centre at y, ry an extra turn in the piece's frame (arrow heads). The caller turns u, v into the world.
//
//   ground  the surface, gutters, tyre tracks, patches and paint (no collision: groundAt is the ground)
//   solid   the median's kerbs and fill (he steps up onto it; cars keep to their lanes either side)
//   plants  the median's hedge, as parts (baked solid: he goes round it or through its gaps)
//   lamps   [{ u, v }] the median's double-arm lamp posts (two lamps back to back)
// A piece in a junction (inJ) gets surface only: no paint, no median. The piece before a junction (approach = +1 the
// junction is ahead, -1 behind) gets a zebra, a stop line on the half driving in, and its walk's kerb dropped.
import { medianW, lanes, MARK, LINE, SURFACE } from '../roadspec.js';

const WHITE = '#ECE8DC', YELLOW = '#E2BE45';

export function roadPiece(R, { len, n, inJ = false, nearJ = false, approach = 0, arrow = 0, bridge = false, r }) {
  const S = SURFACE[R.kind], out = { ground: [], solid: [], plants: [], lamps: [], dropKerb: approach !== 0 && !inJ };
  if (!S) return out;
  const w = R.w, hw = w / 2, m = medianW(R) / 2, L = len + 0.3, top = S.y + 0.01, paint = top + 0.004;
  const g = (u, v, l, wd, col, y = top - 0.01, h = 0.02, mat = 'asphalt', ry = 0) => out.ground.push([u, v, l, wd, h, y, col, mat, ry]);
  g(0, 0, L, w, S.col, S.y);                                                              // the carriageway
  if (S.gutter) for (const sd of [1, -1]) g(0, sd * (hw - 0.2), L, 0.4, '#8C877E', S.y + 0.002, 0.02, 'concrete');
  if (S.tracks && !inJ) for (const sd of [1, -1]) for (const c of lanes(R)) for (const t of [-0.8, 0.8])   // the polish two wheels leave
    g(0, sd * (c + t), L, 0.45, shade(S.col, -0.07), S.y + 0.001);
  if (r.chance(S.patch)) {                                                                // a patch: fresh black or old grey
    const pl = r.range(1, 3.2), pw = r.range(0.8, 2.2);
    g(r.range(-len / 2 + pl / 2, len / 2 - pl / 2), r.range(-hw + pw / 2 + 0.4, hw - pw / 2 - 0.4), pl, pw, r.chance(0.5) ? shade(S.col, -0.12) : shade(S.col, 0.1), S.y + 0.002);
  }
  const M = MARK[R.kind];
  if (!inJ) {
    const line = (v, col, l = L, u = 0) => g(u, v, l, LINE.w, col, paint, 0.006, 'paint');
    if (M.edge) for (const sd of [1, -1]) line(sd * (hw - 0.5), WHITE);
    if (m) for (const sd of [1, -1]) line(sd * (m + 0.15), YELLOW);
    else if (M.centre) line(0, WHITE, LINE.dash);
    if (M.dash && !approach) { const c = lanes(R); for (let k = 1; k < c.length; k++) for (const sd of [1, -1]) line(sd * (c[k - 1] + c[k]) / 2, WHITE, LINE.dash); }
    if (M.junction && approach) {                                                         // a zebra at the junction end, a stop line behind it
      const u1 = approach * (len / 2 - 0.25), u0 = approach * (len / 2 - 3.25), um = (u0 + u1) / 2;
      for (let v = -hw + 0.75; v <= hw - 0.75; v += 2 * LINE.zebra) if (Math.abs(v) > m + 0.3 || !m) g(um, v, 3, LINE.zebra, WHITE, paint, 0.006, 'paint');
      const inV = -approach, a = m + 0.3, b = hw - 0.5;                                   // traffic driving in is at lat < 0 when the junction is ahead
      g(approach * (len / 2 - 3.65), inV * (a + b) / 2, LINE.stop, b - a, WHITE, paint, 0.006, 'paint');
    }
    if (M.junction && arrow) for (const c of lanes(R)) {                                  // a straight-ahead arrow in each lane driving in
      const v = -arrow * c; g(0, v, 2.2, 0.18, WHITE, paint, 0.006, 'paint');
      for (const sd of [1, -1]) g(arrow * 1.0, v + sd * 0.22, 0.9, 0.16, WHITE, paint, 0.006, 'paint', -arrow * sd * 0.5);
    }
  }
  if (m && !inJ && !nearJ && !bridge) {                                                   // the raised median: kerbs, earth, planting, lamps
    const l = len + 0.05;
    for (const sd of [1, -1]) out.solid.push([0, sd * (m - 0.1), l, 0.2, 0.2, 0.1, '#BDB6A8', 'concrete', 0]);
    out.solid.push([0, 0, l, 2 * m - 0.4, 0.16, 0.08, '#6E6248', 'soil', 0]);
    // a hedge in runs with gaps (bougainvillea / duranta on a median): overlapping leaf clumps, not grown plants, which
    // cost thousands of vertices each
    for (const [u0, u1] of [[-len / 2 + 0.3, -0.4], [0.4, len / 2 - 0.3]]) if (r.chance(0.8)) {
      const hh = r.range(0.45, 0.7), k = Math.max(2, Math.round((u1 - u0) / 0.55)), cw = (u1 - u0) / k, col = r.pick(['#70885C', '#62805C', '#849866']), tops = [];
      for (let i = 0; i < k; i++) { const h = hh * r.range(0.75, 1.25), bw = (2 * m - 0.7) * r.range(0.6, 0.95);
        const u = u0 + cw * (i + 0.5), v = r.range(-0.12, 0.12), y = 0.16 + h * 0.36;                       // [S] sunk a little into the bed
        out.plants.push([u, v, cw * r.range(1.35, 1.8), bw, h, y, shade(col, r.range(-0.12, 0.14)), 'leaf', r.range(-0.5, 0.5)]);
        tops.push([u, v, y + h * 0.45]); }
      if (r.chance(0.35)) { const bloom = r.pick(['#BC7590', '#CF92A0', '#D8B070']), mid = Math.floor(r.range(0, k));   // a drift of flowers sitting in the leaves
        for (const [u, v, y] of tops.slice(Math.max(0, mid - 1), mid + 2)) for (let j = 0; j < 5; j++)
          out.plants.push([u + r.range(-0.22, 0.22), v + r.range(-0.2, 0.2), 0.13, 0.13, 0.1, y - 0.03, shade(bloom, r.range(-0.08, 0.1)), 'leaf', r.range(0, 1.5)]); }
    }
    if (n % 4 === 1) out.lamps.push({ u: 0, v: 0 });
  }
  return out;
}

// a hex colour lightened (+) or darkened (-) by f
export function shade(hex, f) {
  const c = parseInt(hex.slice(1), 16), ch = s => Math.max(0, Math.min(255, Math.round(((c >> s) & 255) * (1 + f))));
  return '#' + ((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0');
}

// the junction flags for piece n of a road N pieces long. dAny(q) / dMajor(q): how far piece q's middle is from any other
// road's carriageway / from a major one's (not a lane or a alley: a lane's mouth gets no zebra and no median opening,
// left in and left out as on a busy arterial). ends: [start, end] the road begins / ends at a major road, so the
// first / last piece is an approach even when no piece of it lies inside the other carriageway.
//   inJ (no paint), nearJ (the median breaks), approach / arrow (the piece before a junction, and the one before that)
export const MAJOR = R => R.kind !== 'lane' && R.kind !== 'alley';
export function flagsAt(n, N, dAny, dMajor, ends = [false, false]) {
  const J = q => q < 0 ? ends[0] : q >= N ? ends[1] : dMajor(q) < 1, inJ = dAny(n) < 1, inM = J(n);
  return { inJ, nearJ: dMajor(n) < 6, approach: !inM && J(n + 1) ? 1 : !inM && J(n - 1) ? -1 : 0, arrow: !inM && !J(n + 1) && J(n + 2) ? 1 : !inM && !J(n - 1) && J(n - 2) ? -1 : 0 };
}
// the same for every piece at once (tests): mids the pieces' middles, others(x, z) -> the other roads near a point,
// endPts the road's two ends
export function junctionFlags(mids, others, lineD, endPts) {
  const dist = (x, z, major) => { let b = Infinity; for (const q of others(x, z)) if (!major || MAJOR(q)) b = Math.min(b, lineD(x, z, q.pts) - q.w / 2); return b; };
  const dA = mids.map(([x, z]) => dist(x, z, false)), dM = mids.map(([x, z]) => dist(x, z, true));
  const ends = endPts ? endPts.map(([x, z]) => dist(x, z, true) < 3) : [false, false];
  return mids.map((_, n) => flagsAt(n, mids.length, q => dA[q], q => dM[q], ends));
}
