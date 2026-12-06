// Plan 12 step 3: only one home building per street opens, so a test that wants many rooms has to visit many streets.
// installStreets (run in the page) adds world.eachOpenLot(fn, { streets, shops }): from the start, then from the
// nearest city chunks further out, it waits for the streets around to build, then calls fn(c, lot, sh) for every open
// home lot (sh null) and, with shops, every open shop, once each, while that street is loaded. fn returns true to stop.
export function installStreets() {
  const W = window.world;
  const settle = () => { for (let i = 0; i < 900; i++) { W.step(1, 1 / 30, false); let n = 0; for (const c of W.chunks.values()) if (c.lod === 'full' && c.g) n++; if (n >= 9) break; } };
  W.eachOpenLot = (fn, { streets = 12, shops = false } = {}) => {
    const seen = new Set(), far = [];
    for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) { const p = W.plan(i, j); if (p.zone === 'city' && p.st?.lots?.length) far.push(p); }
    far.sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
    const stops = [null, ...far]; let n = 0;
    for (const p of stops) {
      if (p && seen.has(p.key)) continue;
      if (p) { const d = W.doorOf(p.st.lots[0]); W.teleport(p.x + d.x, p.z + d.z + 2); }
      settle();
      const here = [...W.chunks.values()].filter(c => c.lod === 'full' && c.g && c.p.zone === 'city' && c.p.st.lots.length && !seen.has(c.p.key));
      for (const c of here) {
        seen.add(c.p.key); if (++n > streets) return;
        for (const lot of c.p.st.lots) {
          if (W.opens(lot) && fn(c, lot, null)) return;
          if (shops) for (const sh of lot.shops) if (W.opens(lot, sh) && fn(c, lot, sh)) return;
        }
      }
    }
  };
}
