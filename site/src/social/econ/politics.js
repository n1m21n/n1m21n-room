// Emergent Political & Collective-Choice Layer (Plan 08 §8d, Plan 15 §6):
// No hardcoded parties, election calendars or ideologies. Authority, legitimacy, policy shifts, and protests
// emerge from individual grievance (hunger, cold, disease, inequality), local trust networks, and costly
// enforcement/compliance.

export function attachPolitics(E) {
  E.politics = {
    council: [],        // current trusted representatives (worker IDs)
    legitimacy: 0.65,   // town-wide compliance/legitimacy [0, 1]
    taxRate: 0,         // emergent collective transfer rate [0, 0.15]
    quotaTight: 0,      // emergent commons conservation pressure [0, 1]
    protests: 0,        // cumulative protest/assembly events
    turnovers: 0,       // leadership recalls / turnovers
    chronicle: [],      // notable emergent political events
  };
  return E.politics;
}

// Evaluate yearly grievance, assembly/protest, leadership trust, and collective policy from first principles
export function stepPolitics(E, T) {
  const pol = E.politics || attachPolitics(E);
  const W = E.workers;
  if (!W.length) return null;

  const last = E.rows.at(-1);
  const gini = last ? last.gini : 0.4;
  const nw = E.services?.wards?.length || 16;

  // 1. Individual grievance & trust-weighted support
  let sumGriev = 0, protesters = 0;
  const wardGriev = new Float64Array(nw);
  const wardCnt = new Int32Array(nw);
  const trustScore = new Map();

  for (const P of W) {
    const H = E.H.get(P.hh);
    if (!H) continue;
    const wIdx = Math.max(0, Math.min(nw - 1, (H.lot?.ward || 1) - 1));
    const wSvc = E.services?.wards?.[wIdx];
    const disease = wSvc ? wSvc.disease : 0;
    const shelterGap = !H.house ? 0.25 : 0;
    const griev = Math.min(1, (H.hunger || 0) * 1.5 + (H.cold || 0) * 0.6 + disease * 1.2 + shelterGap + Math.max(0, gini - 0.45) * 0.8);
    sumGriev += griev;
    wardGriev[wIdx] += griev;
    wardCnt[wIdx]++;

    // Protest / public assembly when grievance clears individual chaos/threshold
    const thresh = P.thresh ?? 0.5;
    if (griev > thresh + 0.15) protesters++;

    // Contacts lend trust to successful/prosocial neighbors
    for (let k = 0; k < P.c.length; k++) {
      const qid = P.c[k];
      if (qid < 0) continue;
      const Q = E.byId?.get(qid);
      if (!Q) continue;
      const w = P.cw[k] || 0.5;
      trustScore.set(qid, (trustScore.get(qid) || 0) + w * (1 - griev * 0.4));
    }
  }

  const meanGriev = sumGriev / W.length;
  const protestShare = protesters / W.length;

  // 2. Legitimacy & leadership turnover
  // High protest share erodes legitimacy; low grievance & high E2 norm adoption rebuild it
  const normShare = E.normShare ? Math.max(0, ...Object.values(E.normShare)) : 0;
  pol.legitimacy = Math.max(0.1, Math.min(1, pol.legitimacy * 0.7 + (1 - meanGriev) * 0.2 + normShare * 0.15 - protestShare * 0.35));

  if (protestShare > 0.22) {
    pol.protests++;
    pol.chronicle.push({ year: E.year, event: 'assembly_protest', share: +protestShare.toFixed(2), griev: +meanGriev.toFixed(2) });
  }

  // Council selection / recall when legitimacy falls below 0.5 or council is empty
  if (!pol.council.length || pol.legitimacy < 0.48 || (E.year % 5 === 0 && meanGriev > 0.25)) {
    const ranked = [...trustScore.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id]) => id);
    const changed = ranked.length && ranked[0] !== pol.council[0];
    if (changed && pol.council.length) {
      pol.turnovers++;
      pol.chronicle.push({ year: E.year, event: 'council_turnover', leader: ranked[0], legitimacy: +pol.legitimacy.toFixed(2) });
    }
    pol.council = ranked;
  }

  // 3. Collective policy adaptation (emergent tax/transfer & resource conservation)
  // High inequality + protest pressure -> council adopts modest redistribution (if legitimate)
  if (pol.legitimacy > 0.45 && (gini > 0.48 || protestShare > 0.18)) {
    pol.taxRate = Math.min(0.12, pol.taxRate + 0.02);
  } else if (meanGriev < 0.15 && pol.taxRate > 0) {
    pol.taxRate = Math.max(0, pol.taxRate - 0.01);
  }

  // Apply modest legitimate redistribution in goods (grain/brick) from surplus to acute need
  if (pol.taxRate > 0 && pol.legitimacy > 0.45) {
    const Hs = [...E.H.values()];
    const needy = Hs.filter(H => (H.hunger > 0.1 || (H.proj && !H.house)) && H.s[0] < H.t[0]);
    const rich = Hs.filter(H => H.s[0] > H.t[0] + 20);
    let pool = 0;
    for (const H of rich) {
      const give = Math.floor((H.s[0] - H.t[0]) * pol.taxRate * pol.legitimacy);
      if (give > 0) { H.s[0] -= give; pool += give; }
    }
    if (pool > 0 && needy.length) {
      const share = Math.floor(pool / needy.length);
      let rem = pool - share * needy.length;
      for (const H of needy) { H.s[0] += share + (rem > 0 ? 1 : 0); if (rem > 0) rem--; }
      // Exact mass conservation: every gram taken from rich went to needy
    }
  }

  return {
    year: E.year,
    meanGriev: +meanGriev.toFixed(3),
    protestShare: +protestShare.toFixed(3),
    legitimacy: +pol.legitimacy.toFixed(3),
    taxRate: +pol.taxRate.toFixed(3),
    protests: pol.protests,
    turnovers: pol.turnovers,
  };
}
