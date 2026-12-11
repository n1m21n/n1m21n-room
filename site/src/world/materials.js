// The material library (Block M, design/materials-light-PLAN.md): what every surface in the world is made of.
// One entry per material, real-world values first, then how it is drawn:
//   id      the number the shader switches on (look.js MATS; ids 1-13 are the old marks, kept)
//   alb     albedo range, linear luminance (Epic / Filament measured values, refs in the plan). A seeded colour outside
//           the range is reported by the coverage scan, not clamped: the palette stays the artist's
//   rough   0 mirror .. 1 chalk: sets the size and strength of the highlight
//   metal   1 bare metal: the highlight takes the surface colour and the sky
//   bump    how deep the relief reads (0 flat)
//   wear    how much the world marks it: grime rising from the ground, rain streaks, sun-faded mottle
//   scale   pattern size multiplier (object space is metres)
// Wear and relief are drawn in look.js (matGLSL); the numbers here reach it through MAT_GLSL, so this file is the one
// source of truth.
export const MATERIALS = {
  wood:      { id: 1,  alb: [0.08, 0.45], rough: 0.62, metal: 0, bump: 0.45, wear: 0.4,  note: 'grain, pores' },
  fabric:    { id: 2,  alb: [0.02, 0.75], rough: 0.92, metal: 0, bump: 0.35, wear: 0.25, note: 'plain weave' },
  plaster:   { id: 3,  alb: [0.25, 0.85], rough: 0.88, metal: 0, bump: 0.3,  wear: 0.7,  note: 'trowel mottle, pinholes' },
  metal:     { id: 4,  alb: [0.45, 0.95], rough: 0.32, metal: 1, bump: 0.12, wear: 0.3,  note: 'bare brushed steel / aluminium' },
  clay:      { id: 5,  alb: [0.12, 0.5],  rough: 0.82, metal: 0, bump: 0.35, wear: 0.4,  note: 'terracotta' },
  cork:      { id: 6,  alb: [0.15, 0.4],  rough: 0.9,  metal: 0, bump: 0.55, wear: 0.2,  note: '' },
  leaf:      { id: 7,  alb: [0.04, 0.3],  rough: 0.55, metal: 0, bump: 0.25, wear: 0.05, note: 'waxy cuticle' },
  vinyl:     { id: 8,  alb: [0.02, 0.1],  rough: 0.22, metal: 0, bump: 0.1,  wear: 0.1,  note: 'records' },
  lino:      { id: 9,  alb: [0.1, 0.6],   rough: 0.5,  metal: 0, bump: 0.08, wear: 0.35, note: '' },
  paint:     { id: 10, alb: [0.03, 0.85], rough: 0.45, metal: 0, bump: 0.2,  wear: 0.55, note: 'painted wood or render' },
  plastic:   { id: 11, alb: [0.03, 0.85], rough: 0.38, metal: 0, bump: 0.05, wear: 0.3,  note: 'moulded' },
  blade:     { id: 12, alb: [0.05, 0.3],  rough: 0.5,  metal: 0, bump: 0.2,  wear: 0.05, note: 'snake plant' },
  glaze:     { id: 13, alb: [0.1, 0.85],  rough: 0.14, metal: 0, bump: 0.05, wear: 0.15, note: 'ceramic' },
  concrete:  { id: 14, alb: [0.18, 0.55], rough: 0.9,  metal: 0, bump: 0.5,  wear: 0.85, note: 'board marks, pores, stains' },
  asphalt:   { id: 15, alb: [0.02, 0.18], rough: 0.85, metal: 0, bump: 0.6,  wear: 0.7,  note: 'aggregate, tyre polish' },
  brick:     { id: 16, alb: [0.15, 0.42], rough: 0.82, metal: 0, bump: 0.75, wear: 0.6,  note: 'stretcher bond, recessed mortar' },
  paving:    { id: 17, alb: [0.18, 0.6],  rough: 0.72, metal: 0, bump: 0.6,  wear: 0.75, note: 'pavers / tiles, sunk joints' },
  stone:     { id: 18, alb: [0.12, 0.6],  rough: 0.7,  metal: 0, bump: 0.6,  wear: 0.5,  note: 'granite / basalt' },
  glass:     { id: 19, alb: [0.02, 0.35], rough: 0.04, metal: 0, bump: 0,    wear: 0.35, note: 'panes: sky reflection' },
  rubber:    { id: 20, alb: [0.02, 0.09], rough: 0.9,  metal: 0, bump: 0.3,  wear: 0.2,  note: 'tyres, mats' },
  bark:      { id: 21, alb: [0.04, 0.25], rough: 0.95, metal: 0, bump: 0.9,  wear: 0.1,  note: 'ridged, furrowed' },
  soil:      { id: 22, alb: [0.04, 0.3],  rough: 1.0,  metal: 0, bump: 0.6,  wear: 0.05, note: 'earth, sand' },
  tin:       { id: 23, alb: [0.35, 0.8],  rough: 0.5,  metal: 1, bump: 0.35, wear: 0.75, note: 'galvanised sheet, corrugated, rust' },
  steel:     { id: 24, alb: [0.03, 0.85], rough: 0.4,  metal: 0, bump: 0.12, wear: 0.65, note: 'painted steel: chips show metal' },
  water:     { id: 25, alb: [0.02, 0.15], rough: 0.06, metal: 0, bump: 0.15, wear: 0,    note: '' },
  paper:     { id: 26, alb: [0.1, 0.9],   rough: 0.95, metal: 0, bump: 0.05, wear: 0.3,  note: 'posters, signs, boxes' },
  fruit:     { id: 27, alb: [0.05, 0.6],  rough: 0.42, metal: 0, bump: 0.08, wear: 0,    note: 'waxy skin: a soft highlight, no marks' },
  food:      { id: 28, alb: [0.15, 0.75], rough: 0.75, metal: 0, bump: 0.3,  wear: 0,    note: 'baked: crumb, crust, icing' },
  skin:      { id: 29, alb: [0.08, 0.7],  rough: 0.68, metal: 0, bump: 0.05, wear: 0,    note: 'soft sheen, no marks' },
  hair:      { id: 30, alb: [0.02, 0.6],  rough: 0.8,  metal: 0, bump: 0.25, wear: 0,    note: 'hair and fur' },
  carpaint:  { id: 31, alb: [0.03, 0.85], rough: 0.2,  metal: 0, bump: 0.02, wear: 0.22, note: 'car solid paint under clearcoat: a tight highlight, sky in it' },
  metallic:  { id: 32, alb: [0.04, 0.8],  rough: 0.26, metal: 0.45, bump: 0.02, wear: 0.22, note: 'car metallic paint: flake tints the highlight' },
  oldpaint:  { id: 33, alb: [0.04, 0.8],  rough: 0.62, metal: 0, bump: 0.08, wear: 0.6,  note: 'car paint gone chalky in the sun: no gloss, dust holds' },
  daypane:   { id: 34, alb: [0.3, 0.9],   rough: 0.04, metal: 0, bump: 0,    wear: 0,    note: 'a window seen from inside: the sky, so it darkens with it' },
};
// people: glTF material name -> material (man.js, crowd.js); hair_hi is a glow
export const BODY_MAT = { skin: 'skin', face: 'skin', ear: 'skin', tee: 'fabric', collar: 'fabric', pants: 'fabric', boot: 'rubber', sole: 'rubber', lace: 'fabric', hair: 'hair' };
export const MAT_IDS = Object.fromEntries(Object.entries(MATERIALS).map(([k, m]) => [k, m.id]));
export const MAT_NAME = Object.fromEntries(Object.entries(MATERIALS).map(([k, m]) => [m.id, k]));
const N = Math.max(...Object.values(MATERIALS).map(m => m.id)) + 1;
const f = v => v.toFixed(3);
// GLSL: matProps(id) -> vec4(rough, metal, bump, wear); a const table built from the entries above
export const MAT_GLSL = `
  const vec4 MATP[${N}] = vec4[${N}](${Array.from({ length: N }, (_, i) => { const m = Object.values(MATERIALS).find(q => q.id === i); return m ? `vec4(${f(m.rough)}, ${f(m.metal)}, ${f(m.bump)}, ${f(m.wear)})` : 'vec4(0.6, 0.0, 0.0, 0.3)'; }).join(', ')});
  vec4 matProps(int m){ return MATP[clamp(m, 0, ${N - 1})]; }`;
