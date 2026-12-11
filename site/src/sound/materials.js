// Contact sounds as data. Adding a material or a kind of contact is one entry here; no engine code changes.
//
// MATERIALS: what a thing is made of.
//   slices  the bank materials its recorded slices come from (tools/resample/slicer.py names them), first is the best match
//   modes   which ring it has (dsp.js MODES), f the fundamental in Hz for a 1 kg object, damp the ring decay in s at 1 kg
//   hard    0 soft .. 1 hard: how sharp the attack, how bright the strike; ring how much of the strike rings
// KINDS: how a contact is built. parts are layered; each part names where it comes from:
//   slice  a recorded slice of the object (from: 'obj') or the surface (from: 'surf'), char transient | tail | grain
//   ring   a struck-body resonance (Resonator / Metallic) from the object's modes, size by mass
//   thump  a low body hit for heavy things, falling in pitch
//   bubble water: a rising sine blip, size by mass
//   swell  a slice played reversed into the hit (a door's latch drawn back, a chair's pull)
//   repeat the rebounds of a dropped thing (restitution)
// fields on a part: g gain, at delay s, lp/hp Hz, min/max mass or speed it exists for, rate fixed pitch factor
// Sounds and ring models: Infinite, by Naman Soni (n1m21n), https://infinitedevices.org
export const MATERIALS = {
  wood:    { slices: ['wood', 'door', 'floor'], modes: 'wood',  f: 240,  damp: 0.12, hard: 0.55, ring: 0.5 },
  stone:   { slices: ['stone', 'concrete', 'hard'], modes: 'stone', f: 420, damp: 0.10, hard: 0.85, ring: 0.35 },
  concrete:{ slices: ['concrete', 'stone', 'hard'], modes: 'stone', f: 300, damp: 0.08, hard: 0.85, ring: 0.2 },
  tile:    { slices: ['tile', 'stone', 'hard'], modes: 'plate', f: 700, damp: 0.14, hard: 0.95, ring: 0.5 },
  glass:   { slices: ['glass', 'ceramic', 'bell'], modes: 'glass', f: 1500, damp: 0.7, hard: 1, ring: 1 },
  ceramic: { slices: ['ceramic', 'glass'], modes: 'glass', f: 1100, damp: 0.35, hard: 0.95, ring: 0.8 },
  metal:   { slices: ['metal', 'chain', 'bell'], modes: 'bar', f: 800, damp: 0.5, hard: 1, ring: 0.9 },
  bell:    { slices: ['bell', 'metal'], modes: 'bell', f: 900, damp: 1.6, hard: 1, ring: 1 },
  coin:    { slices: ['coin', 'metal'], modes: 'bar', f: 2400, damp: 0.28, hard: 1, ring: 0.8 },
  plastic: { slices: ['plastic', 'hard'], modes: 'wood', f: 520, damp: 0.07, hard: 0.6, ring: 0.3 },
  paper:   { slices: ['paper', 'cloth'], modes: null, f: 0, damp: 0.03, hard: 0.2, ring: 0 },
  cloth:   { slices: ['cloth', 'upholstery', 'paper'], modes: null, f: 0, damp: 0.03, hard: 0.1, ring: 0 },
  leather: { slices: ['upholstery', 'cloth'], modes: null, f: 0, damp: 0.04, hard: 0.2, ring: 0 },
  rubber:  { slices: ['rubber', 'plastic'], modes: null, f: 0, damp: 0.04, hard: 0.3, ring: 0 },
  skin:    { slices: ['skin', 'rubber'], modes: null, f: 0, damp: 0.04, hard: 0.15, ring: 0 },
  keys:    { slices: ['keys', 'metal', 'plastic'], modes: 'bar', f: 1800, damp: 0.18, hard: 0.9, ring: 0.5 },
  chain:   { slices: ['chain', 'metal'], modes: 'bar', f: 1100, damp: 0.3, hard: 0.9, ring: 0.7 },
  water:   { slices: ['water'], modes: null, f: 0, damp: 0.1, hard: 0.2, ring: 0 },
  gravel:  { slices: ['gravel', 'sand'], modes: null, f: 0, damp: 0.05, hard: 0.5, ring: 0 },
  sand:    { slices: ['sand', 'gravel'], modes: null, f: 0, damp: 0.04, hard: 0.2, ring: 0 },
  grass:   { slices: ['grass', 'sand'], modes: null, f: 0, damp: 0.04, hard: 0.15, ring: 0 },
  soil:    { slices: ['grass', 'sand', 'gravel'], modes: null, f: 0, damp: 0.04, hard: 0.2, ring: 0 },
};
// aliases a caller may use
export const MAT_ALIAS = { pave: 'stone', paving: 'stone', marble: 'stone', terrazzo: 'tile', cement: 'concrete', brick: 'stone', steel: 'metal', iron: 'metal', tin: 'metal', brass: 'bell',
  ply: 'wood', timber: 'wood', teak: 'wood', bamboo: 'wood', glass_pane: 'glass', cup: 'ceramic', plate: 'ceramic', clay: 'ceramic', carpet: 'cloth', rug: 'cloth', fabric: 'cloth',
  book: 'paper', card: 'paper', leaf: 'grass', mud: 'soil', dirt: 'soil', puddle: 'water', rope: 'chain' };

export const KINDS = {
  // an object put or dropped on a surface: its own strike, the surface's answer, the body of the sound, the ring, a thump if heavy
  set_down: { prio: 2, ref: [1, 0.6], parts: [
    { p: 'slice', from: 'obj', char: 'transient', g: 1 },
    { p: 'slice', from: 'surf', char: 'transient', g: 0.55, at: 0.0015, lp: 5000 },
    { p: 'slice', from: 'obj', char: 'tail', g: 0.35, at: 0.012, min: { mass: 0.3 } },
    { p: 'ring', g: 0.45 },
    { p: 'thump', g: 0.5, min: { mass: 2 } },
  ] },
  drop: { prio: 2, ref: [1, 2.5], parts: [
    { p: 'slice', from: 'obj', char: 'transient', g: 1 },
    { p: 'slice', from: 'surf', char: 'transient', g: 0.7, at: 0.001 },
    { p: 'ring', g: 0.6 },
    { p: 'thump', g: 0.55, min: { mass: 1 } },
    { p: 'repeat', n: 3, e: 0.5, g: 0.8 },
  ] },
  // a foot: heel strike on the surface, toe slap after it, a cloth scuff at speed; the body's weight is the thump
  step: { prio: 1, ref: [75, 1.4], parts: [
    { p: 'slice', from: 'surf', char: 'transient', g: 1 },
    { p: 'slice', from: 'surf', char: 'transient', g: 0.6, at: [0.07, 0.13], lp: 4200, vary: true },
    { p: 'slice', from: 'surf', char: 'tail', g: 0.3, at: 0.02, min: { speed: 1.7 } },
    { p: 'thump', g: 0.22, min: { mass: 40 }, f: 70 },
    { p: 'ring', g: 0.16, mat: 'surf' },
    { p: 'slice', from: 'cloth', char: 'transient', g: 0.2, at: [0.02, 0.06], min: { speed: 0.5 } },
    { p: 'bubble', g: 0.5, only: 'water' },
  ] },
  door: { prio: 3, ref: [20, 1.0], parts: [
    { p: 'slice', from: 'obj', char: 'transient', g: 1 },
    { p: 'slice', from: 'metal', char: 'transient', g: 0.5, at: 0.0, hp: 1500, rate: 1.0 },
    { p: 'slice', from: 'obj', char: 'tail', g: 0.5, at: 0.02 },
    { p: 'thump', g: 0.75, min: { mass: 6 } },
    { p: 'swell', from: 'wood', g: 0.35, lead: 0.28, max: { speed: 1.4 } },
    { p: 'ring', g: 0.25 },
  ] },
  latch: { prio: 3, ref: [0.3, 0.8], parts: [
    { p: 'slice', from: 'metal', char: 'transient', g: 1, hp: 1200 },
    { p: 'slice', from: 'metal', char: 'transient', g: 0.7, at: [0.04, 0.09], rate: 0.9 },
    { p: 'ring', g: 0.4, mat: 'metal' },
  ] },
  knock: { prio: 2, ref: [1.2, 1.6], parts: [
    { p: 'slice', from: 'obj', char: 'transient', g: 1 },
    { p: 'slice', from: 'obj', char: 'tail', g: 0.3, at: 0.01 },
    { p: 'ring', g: 0.5 },
    { p: 'thump', g: 0.4, min: { mass: 0.8 } },
  ] },
  // a chair, stool or crate drawn across the floor: grains of the object's material on a slow scan, plus its set-down at the end
  scrape: { prio: 1, ref: [6, 0.5], parts: [
    { p: 'slice', from: 'obj', char: 'grain', g: 0.7, scrape: true },
    { p: 'slice', from: 'surf', char: 'tail', g: 0.5, scrape: true },
  ] },
  rustle: { prio: 0, ref: [0.2, 0.7], parts: [
    { p: 'slice', from: 'obj', char: 'transient', g: 0.8 },
    { p: 'slice', from: 'obj', char: 'tail', g: 0.5, at: 0.01 },
    { p: 'slice', from: 'obj', char: 'transient', g: 0.5, at: [0.05, 0.15], vary: true },
  ] },
  clink: { prio: 2, ref: [0.15, 1.0], parts: [
    { p: 'slice', from: 'obj', char: 'transient', g: 1 },
    { p: 'ring', g: 0.9 },
    { p: 'slice', from: 'obj', char: 'transient', g: 0.35, at: [0.03, 0.1], vary: true, rate: 1.12 },
  ] },
  // water: a drip is a bubble and a small splash; a splash is many; a pour is a stream of both (grains of water slices)
  drip: { prio: 1, ref: [0.01, 0.5], parts: [
    { p: 'slice', from: 'water', char: 'transient', g: 0.5, hp: 700 },
    { p: 'bubble', g: 0.9 },
  ] },
  splash: { prio: 2, ref: [0.5, 2], parts: [
    { p: 'slice', from: 'water', char: 'transient', g: 1 },
    { p: 'slice', from: 'water', char: 'tail', g: 0.7, at: 0.03 },
    { p: 'bubble', g: 0.7, n: 4 },
    { p: 'thump', g: 0.3, min: { mass: 1 } },
  ] },
  pour: { prio: 1, ref: [0.3, 0.6], parts: [
    { p: 'slice', from: 'water', char: 'grain', g: 0.8, scrape: true },
    { p: 'bubble', g: 0.35, n: 6, stream: true },
  ] },
};
