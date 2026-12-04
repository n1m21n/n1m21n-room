// Every room-grade world asset, by id ('<group>/<name>'). An entry is { group, name, label, cls, wall, size(s), spec(r, L),
// make(s, L), look(r) }: spec(null, look(null)) is the approved hero, spec(rng, look(rng)) a seeded variant.
// cls sets the mesh budget (DESIGN-SYSTEM.md): prop 20, furniture 60, fixture 150, set (several assets) 600.
import { CAFE, CAFE_SETS, cafeLook } from './cafe.js';
import { STREET, streetLook } from './street.js';
import { NATURE, natureLook } from './nature.js';
import * as THREE from 'three';
import { SPECIES, plant, plantHeight } from '../kits/trees.js';
import { planBike, buildBike } from '../kits/bikes.js';
import { INK_LAYER } from '../../look.js';
import { planCar, buildCar } from '../kits/cars.js';

// plants: the kit in kits/trees.js, one asset per species. The hero is seed 11 at the species' median height; a
// variant is any seed at its log-normal height. size() rebuilds and measures, but keeps the height the plan asked for,
// so the check catches a plant that comes out taller or shorter than it says.
const PLANT_SEEDS = new Map();
const plantSize = (sp, s) => { const k = sp + s.seed + '|' + s.h; if (!PLANT_SEEDS.has(k)) { const b = new THREE.Box3().setFromObject(plant(sp, s.seed, s.h).g); PLANT_SEEDS.set(k, [b.max.x - b.min.x, b.max.z - b.min.z]); } return [...PLANT_SEEDS.get(k), s.h]; };

export const BUDGET = { prop: 20, furniture: 60, fixture: 150, set: 600 };
const CLS = { 'chair-bentwood': 'furniture', 'chair-steel': 'furniture', 'chair-wood': 'furniture', 'table-bistro': 'furniture', 'table-square': 'furniture', 'table-communal': 'furniture', grinder: 'prop', 'a-frame': 'prop', 'menu-board': 'prop', 'blade-sign': 'prop', bench: 'furniture', rock: 'prop', field: 'set' };

export const ASSETS = {};
for (const [name, a] of Object.entries(CAFE)) ASSETS['cafe/' + name] = { group: 'cafe', name, cls: CLS[name] || 'fixture', look: cafeLook, ...a };
for (const [name, a] of Object.entries(CAFE_SETS)) ASSETS['cafe/' + name] = { group: 'cafe', name, cls: 'set', look: cafeLook, label: a.label, wall: a.wall, size: a.size, spec: r => ({ r }), make: (s, L) => a.make(s.r, L) };
for (const [name, a] of Object.entries(STREET)) ASSETS['street/' + name] = { group: 'street', name, cls: CLS[name] || 'fixture', look: streetLook, ...a };
for (const [name, a] of Object.entries(NATURE)) ASSETS['nature/' + name] = { group: 'nature', name, cls: CLS[name] || 'fixture', look: natureLook, ...a };
for (const [name, S] of Object.entries(SPECIES)) ASSETS['plants/' + name] = { group: 'plants', name, cls: 'fixture', look: () => ({}), label: name,
  size: s => plantSize(name, s), spec: r => { const seed = r ? r.int(1, 1e6) : 11; return { seed, h: r ? plantHeight(name, seed) : S.m }; }, make: s => plant(name, s.seed, s.h).g };
// cars: one kit (kits/cars.js), any seed is a new car. The hero is a sedan; a variant is any seed of any style.
ASSETS['vehicles/car'] = { group: 'vehicles', name: 'car', cls: 'fixture', look: () => ({}), label: 'car (kit)',
  size: c => [c.W + 0.2, c.len + 0.07, c.H + (c.sign ? 0.18 : c.rack ? 0.02 : 0)], spec: r => planCar(r ? r.int(1, 1e6) : 7, r ? {} : { kind: 'sedan' }), make: c => buildCar(c).g };
// motorbikes: one kit (kits/bikes.js); the hero is a commuter, a variant is any seed of any style
const BIKE_SIZES = new Map(), bikeSize = c => { const k = c.seed + c.style; if (!BIKE_SIZES.has(k)) { const g = buildBike(c).g, b = new THREE.Box3(); g.updateMatrixWorld(true); g.traverse(o => { if (o.isMesh && o.layers.mask !== 1 << INK_LAYER && o.geometry) { o.geometry.computeBoundingBox(); b.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)); } }); BIKE_SIZES.set(k, [b.max.x - b.min.x, b.max.z - b.min.z, b.max.y]); } return BIKE_SIZES.get(k); };
ASSETS['vehicles/motorbike-kit'] = { group: 'vehicles', name: 'motorbike-kit', cls: 'fixture', look: () => ({}), label: 'motorbike (kit)',
  size: bikeSize, spec: r => planBike(r ? r.int(1, 1e6) : 5, r ? {} : { style: 'commuter' }), make: c => buildBike(c).g };
export const groupIds = g => Object.keys(ASSETS).filter(k => k.startsWith(g + '/'));
