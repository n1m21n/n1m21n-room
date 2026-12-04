// Every room-grade world asset, by id ('<group>/<name>'). An entry is { group, name, label, cls, wall, size(s), spec(r, L),
// make(s, L), look(r) }: spec(null, look(null)) is the approved hero, spec(rng, look(rng)) a seeded variant.
// cls sets the mesh budget (DESIGN-SYSTEM.md): prop 20, furniture 60, fixture 150, set (several assets) 600.
import { CAFE, CAFE_SETS, cafeLook } from './cafe.js';
import { STREET, streetLook } from './street.js';
import { NATURE, natureLook } from './nature.js';

export const BUDGET = { prop: 20, furniture: 60, fixture: 150, set: 600 };
const CLS = { 'chair-bentwood': 'furniture', 'chair-steel': 'furniture', 'chair-wood': 'furniture', 'table-bistro': 'furniture', 'table-square': 'furniture', 'table-communal': 'furniture', grinder: 'prop', 'a-frame': 'prop', 'menu-board': 'prop', 'blade-sign': 'prop', bench: 'furniture', rock: 'prop', field: 'set' };

export const ASSETS = {};
for (const [name, a] of Object.entries(CAFE)) ASSETS['cafe/' + name] = { group: 'cafe', name, cls: CLS[name] || 'fixture', look: cafeLook, ...a };
for (const [name, a] of Object.entries(CAFE_SETS)) ASSETS['cafe/' + name] = { group: 'cafe', name, cls: 'set', look: cafeLook, label: a.label, wall: a.wall, size: a.size, spec: r => ({ r }), make: (s, L) => a.make(s.r, L) };
for (const [name, a] of Object.entries(STREET)) ASSETS['street/' + name] = { group: 'street', name, cls: CLS[name] || 'fixture', look: streetLook, ...a };
for (const [name, a] of Object.entries(NATURE)) ASSETS['nature/' + name] = { group: 'nature', name, cls: CLS[name] || 'fixture', look: natureLook, ...a };
export const groupIds = g => Object.keys(ASSETS).filter(k => k.startsWith(g + '/'));
