// Block 2 · E1 physics: the goods that exist and the recipes that turn land, goods and labour into goods (plan 08 §8a,
// research R2 §2b). This is the only hand-made layer: masses, labour, waits, decay. Nothing here names a price, a trade,
// a currency or a job; those come from people (econ.js). Every recipe is checked at load: input grams = output grams +
// dissipated grams, or the module throws before any sim runs (M1 holds by construction). Numbers marked (est.) in R2.
//
// Units: a good's unit has a mass in grams (int). Labour is in tenth-days (int). Waits are in weeks. life: mean weeks a
// unit lasts in stock (0 = for ever); when it goes it becomes `rot` (a waste good, same grams) or 'air' (dissipated).

export const KCAL = { adult: 14000, child: 9000, old: 12000 };   // a week's energy need (35 Animals reads the adult's)
export const WASTE_G = 500;                                // every waste good is counted in half-kilo units
// name: [grams per unit, life in weeks, rot to, kcal per unit, warmth (fuel kg), kind]
const GOODS = {
  grain:      [1000, 78, 'organic', 3500, 0, 'food'],
  straw:      [1000, 52, 'organic', 0, 1, 'raw'],
  fruit:      [1000, 2, 'organic', 600, 0, 'food'],
  fish:       [1000, 1, 'organic', 1000, 0, 'food'],
  dried_fish: [1000, 26, 'organic', 3000, 0, 'food'],
  fibre:      [1000, 104, 'organic', 0, 0, 'raw'],
  cloth:      [1000, 104, 'rags', 0, 0, 'final'],
  clay:       [10000, 0, null, 0, 0, 'raw'],
  green_brick:[3500, 26, 'spoil', 0, 0, 'part'],
  brick:      [3000, 0, null, 0, 0, 'part'],
  timber:     [20000, 520, 'organic', 0, 0, 'raw'],
  firewood:   [10000, 156, 'organic', 0, 10, 'raw'],
  stone:      [25000, 0, null, 0, 0, 'raw'],
  sand:       [10000, 0, null, 0, 0, 'raw'],
  lime:       [10000, 52, 'rubble', 0, 0, 'part'],
  pot:        [2000, 104, 'shards', 0, 0, 'final'],
  tool:       [3000, 260, 'scraps', 0, 0, 'final'],
  kiln:       [6200000, 0, null, 0, 0, 'capital'],
  salt:       [1000, 0, null, 0, 0, 'raw'],
  compost:    [10000, 52, 'air', 0, 0, 'part'],
  // waste: the heap holds these; recipes that take them back are recycling
  spoil:      [WASTE_G, 0, null, 0, 0, 'waste'],
  ash:        [WASTE_G, 0, null, 0, 0, 'waste'],
  shards:     [WASTE_G, 0, null, 0, 0, 'waste'],
  rubble:     [WASTE_G, 0, null, 0, 0, 'waste'],
  scraps:     [WASTE_G, 0, null, 0, 0, 'waste'],
  organic:    [WASTE_G, 26, 'air', 0, 0, 'waste'],
  rags:       [WASTE_G, 0, null, 0, 0, 'waste'],
};
export const GN = Object.keys(GOODS), NG = GN.length, gid = Object.fromEntries(GN.map((n, i) => [n, i]));
export const G = GN.map((n, i) => { const [g, life, rot, kcal, fuel, kind] = GOODS[n]; return { id: i, name: n, g, life, rot: rot === 'air' ? -1 : rot ? gid[rot] : -2, kcal, fuel, kind }; });
// a rotting unit turns into rotN units of its rot good (same grams)
for (const x of G) if (x.rot >= 0) { x.rotN = x.g / G[x.rot].g; if (!Number.isInteger(x.rotN)) throw new Error(`goods: ${x.name} does not rot into whole ${G[x.rot].name}`); }

// Land: where raw mass enters. dist is in haul steps from the houses; hauling costs labour per kg per step (R2 2c).
export const HAUL_KG_STEP = 600;                           // kg·steps one person carries in a day (est.)
export const LAND = {
  field:  { dist: 1 },
  grove:  { dist: 2 },
  woods:  { dist: 3 },
  shore:  { dist: 2 },
  beach:  { dist: 2 },
  pit:    { dist: 4 },
  quarry: { dist: 5 },
};
// farmland does not stop at the town's own fields: it goes on in rings outward (the villages' fields, worked for a share
// or rented), each ring k holding (2k-1) times the first ring's area (a disk's rings) and k haul steps from the houses,
// out to the farthest land the town already reaches (the quarry). Nothing new is set: geometry and the haul cost decide.
export const FIELD_RINGS = LAND.quarry.dist;
for (let k = 2; k <= FIELD_RINGS; k++) LAND['field' + k] = { dist: k };

// name: { land, in: {good: n}, out: {good: n}, waste: {good: n}, air: grams, L: tenth-days, wait: weeks, tool, craft, heap }
// land recipes take their grams from the patch (counted as raw in); heap: inputs may come from the waste heap.
const RECIPES = {
  farm_grain:  { land: 'field', out: { grain: 6, straw: 4 }, L: 10, tool: 'tool', craft: 'farm' },
  farm_rich:   { land: 'field', in: { compost: 1 }, out: { grain: 9, straw: 5 }, air: 10000, L: 10, tool: 'tool', craft: 'farm' },
  farm_fibre:  { land: 'field', out: { fibre: 4 }, L: 10, tool: 'tool', craft: 'farm' },
  pick_fruit:  { land: 'grove', out: { fruit: 10 }, L: 10, craft: 'grove' },
  cut_wood:    { land: 'woods', out: { firewood: 2 }, L: 10, tool: 'tool', craft: 'grove' },
  fell_timber: { land: 'woods', out: { timber: 1, firewood: 1 }, waste: { organic: 2 }, L: 20, tool: 'tool', craft: 'grove' },
  fish:        { land: 'shore', out: { fish: 10 }, L: 10, tool: 'tool', craft: 'fish' },
  salt_pan:    { land: 'beach', out: { salt: 5 }, L: 10, craft: 'fish' },
  dig_sand:    { land: 'beach', out: { sand: 5 }, L: 5, craft: 'dig' },
  dig_clay:    { land: 'pit', out: { clay: 10 }, waste: { spoil: 20 }, L: 3, tool: 'tool', craft: 'dig' },
  quarry:      { land: 'quarry', out: { stone: 1 }, waste: { scraps: 10 }, L: 15, tool: 'tool', craft: 'dig' },
  mould_brick: { in: { clay: 35 }, out: { green_brick: 100 }, L: 13, craft: 'brick' },
  mould_grog:  { in: { clay: 30, shards: 100 }, out: { green_brick: 100 }, L: 15, craft: 'brick', heap: true },
  fire_brick:  { in: { green_brick: 1000, firewood: 20 }, out: { brick: 930 }, waste: { rubble: 420, ash: 10 }, air: 695000, L: 200, wait: 2, tool: 'kiln', craft: 'brick' },
  fire_clamp:  { in: { green_brick: 500, firewood: 20 }, out: { brick: 400 }, waste: { rubble: 600, ash: 20 }, air: 440000, L: 125, wait: 3, craft: 'brick' },
  build_kiln:  { in: { brick: 2000, clay: 20 }, out: { kiln: 1 }, L: 300, craft: 'brick' },
  throw_pot:   { in: { clay: 1, firewood: 1 }, out: { pot: 4 }, waste: { shards: 2, ash: 2 }, air: 10000, L: 20, tool: 'tool', craft: 'pot' },
  burn_lime:   { in: { stone: 2, firewood: 2 }, out: { lime: 3 }, waste: { ash: 4 }, air: 38000, L: 30, craft: 'dig' },
  weave:       { in: { fibre: 3 }, out: { cloth: 2 }, waste: { organic: 2 }, L: 40, tool: 'tool', craft: 'weave' },
  reweave:     { in: { rags: 6 }, out: { fibre: 2 }, waste: { organic: 2 }, L: 5, craft: 'weave', heap: true },
  dry_fish:    { in: { fish: 10, salt: 1 }, out: { dried_fish: 3 }, waste: { organic: 4 }, air: 6000, L: 2, craft: 'fish' },
  make_tool:   { in: { timber: 1, stone: 1 }, out: { tool: 3 }, waste: { scraps: 72 }, L: 20, craft: 'wood' },
  compost:     { in: { organic: 30 }, out: { compost: 1 }, air: 5000, L: 5, wait: 8, craft: 'farm', heap: true },
  chip_fuel:   { in: { scraps: 20 }, out: { firewood: 1 }, L: 2, craft: 'wood', heap: true },
};
// a house is parts, each a recipe whose output is the part itself (held 'in use'); lifts wait a week to cure
export const HOUSE = [
  { part: 'foundation', in: { stone: 20, sand: 10 }, L: 100 },
  ...Array.from({ length: 6 }, (_, i) => ({ part: `wall ${i + 1}`, in: { brick: 475, lime: 2, sand: 4 }, L: 60, wait: 1 })),
  { part: 'roof', in: { timber: 20, straw: 40 }, L: 150, life: 416 },
  { part: 'door', in: { timber: 2 }, L: 30 },
];
export const CRAFTS = ['farm', 'grove', 'fish', 'dig', 'brick', 'pot', 'weave', 'wood', 'build'];
export const craftId = Object.fromEntries(CRAFTS.map((c, i) => [c, i]));

const grams = o => Object.entries(o || {}).reduce((s, [n, q]) => { if (gid[n] == null) throw new Error(`recipe: unknown good ${n}`); return s + G[gid[n]].g * q; }, 0);
const list = o => Object.entries(o || {}).map(([n, q]) => [gid[n], q]);
for (const [n, x] of Object.entries(RECIPES)) if (x.land === 'field') for (let k = 2; k <= FIELD_RINGS; k++) RECIPES[`${n}@${k}`] = { ...x, land: 'field' + k };
export const RN = Object.keys(RECIPES);
export const R = RN.map((n, i) => {
  const x = RECIPES[n], gin = grams(x.in), gout = grams(x.out) + grams(x.waste), air = x.air || 0;
  const raw = x.land ? gout + air - gin : 0;               // a land recipe takes exactly the missing grams from its patch
  if (!x.land && gin !== gout + air) throw new Error(`recipe ${n}: ${gin} g in, ${gout} g out + ${air} g air`);
  if (raw < 0) throw new Error(`recipe ${n}: land would take negative grams`);
  const outKg = grams(x.out) / 1000;
  const haul = x.land ? Math.ceil(outKg * LAND[x.land].dist * 10 / HAUL_KG_STEP) : 0;   // tenth-days to carry the yield home
  return { id: i, name: n, land: x.land || null, raw, in: list(x.in), out: list(x.out), waste: list(x.waste), air, L: x.L, haul,
    wait: x.wait || 0, tool: x.tool ? gid[x.tool] : -1, craft: craftId[x.craft], heap: !!x.heap };
});
export const rid = Object.fromEntries(RN.map((n, i) => [n, i]));
for (const p of HOUSE) { p.inL = list(p.in); p.g = grams(p.in); p.wait = p.wait || 0; p.life = p.life || 0; }

// labour embodied per unit (tenth-days), solved by iteration from the recipes: a physical cost, the starting belief of
// what a good is worth before anyone trades. Goods no recipe makes (waste) cost the labour of whoever takes them.
export function labourCost(haul = null) {
  const c = new Float64Array(NG).fill(Infinity);
  for (const x of G) if (x.kind === 'waste') c[x.id] = 0.5;
  for (let it = 0; it < 12; it++) for (const r of R) {
    const inC = r.in.reduce((s, [g, q]) => s + c[g] * q, 0), L = r.L + (haul ? haul[r.id] : r.haul) + inC;
    const outU = r.out.reduce((s, [g, q]) => s + q * G[g].g, 0);
    for (const [g, q] of r.out) { const share = (q * G[g].g) / outU, per = (L * share) / q; if (per < c[g]) c[g] = per; }
  }
  return c;
}
