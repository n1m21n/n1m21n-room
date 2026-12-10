import sys
p=sys.argv[1]+'world/kits/public.js'; s=open(p).read()
a="""      if (best) { put.set(best, k); left.splice(left.indexOf(k), 1); }
    }"""
b="""      if (best) { put.set(best, k); left.splice(left.indexOf(k), 1); }
    }
    // 35 buildings r2: a small room no cell is near the size of (a kiosk, a stall in a deep band) takes the smallest
    // free cell it fits at least, before the cells go to the filler: the program's rooms are what the building is for
    for (const k of [...left].sort((a, b) => area(b) - area(a))) {
      if (k === 'toilet') continue;
      const s = size(k), roomy = c => (c.W >= s.W[0] - 0.3 && c.D >= s.D[0] - 0.3) || (c.D >= s.W[0] - 0.3 && c.W >= s.D[0] - 0.3);
      const best = free.filter(c => !put.has(c) && !c.wet && roomy(c)).sort((a, b) => a.W * a.D - b.W * b.D)[0];
      if (best) { put.set(best, k); left.splice(left.indexOf(k), 1); }
    }"""
assert s.count(a)==1; s=s.replace(a,b); open(p,'w').write(s); print('ok')
