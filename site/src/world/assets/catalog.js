// Every asset the world is built from, by family, for the bench's catalog sheets (bench.html?mode=catalog&family=x).
// Each entry: { id, label, make(ctx) -> THREE.Object3D }; ctx.base is the crowd base (people). Seed 1 unless noted.
import { rng } from '../seed.js';
import { scheme } from '../palette.js';
import { FURN, makeItem } from '../kits/furniture.js';
import { STREET_PROPS } from '../kits/street.js';
import { NATURE_PROPS } from '../../open/nature.js';
import { SPECIES, plant } from '../kits/trees.js';
import { VEHICLE_KINDS, planVehicle, buildVehicle } from '../kits/vehicles.js';
import { SHOP_KINDS, planShop, buildShop } from '../kits/shops.js';
import { buildFit } from '../kits/shopfit.js';
import { BUILDING_KINDS, BUILDING_SCHEMES as SCHEMES_B, planBuilding, buildBuilding } from '../kits/buildings.js';
import { genPerson, makePerson } from '../../crowd.js';
import { ASSETS } from './index.js';

const S = 1, sch = () => scheme(rng(S).child('scheme'));
const heroes = grp => Object.keys(ASSETS).filter(k => k.startsWith(grp + '/')).map(id => ({ id, label: ASSETS[id].label, make: () => { const a = ASSETS[id], L = a.look(null); return a.make(a.spec(null, L), L); } }));
export const FAMILIES = {
  cafe: { label: 'café (new, room-grade heroes)', items: heroes('cafe') },
  furniture: { label: 'room furniture (kits/furniture.js)', items: Object.keys(FURN).map(id => ({ id, label: id, make: () => makeItem(id, rng(S).child(id), sch()).group })) },
  street: { label: 'street props (assets/street.js heroes + kits/street.js)', items: [...heroes('street'), ...['tree', 'bin', 'bollard', 'awning'].map(id => ({ id, label: id === 'tree' ? 'street tree' : id + ' (old)', make: () => STREET_PROPS[id](rng(S).child(id)) }))] },
  nature: { label: 'beach + country props (assets/nature.js heroes + open/nature.js)', items: [...heroes('nature'), ...Object.keys(NATURE_PROPS).map(id => ({ id, label: id + ' (old)', make: () => NATURE_PROPS[id](rng(S).child(id)) }))] },
  plants: { label: 'trees + plants (kits/trees.js)', items: Object.keys(SPECIES).map(id => ({ id, label: id, make: () => plant(id, 11).g })) },
  vehicles: { label: 'vehicles (kits/vehicles.js + kits/cars.js)', items: VEHICLE_KINDS.map(kind => ({ id: kind, label: kind, make: () => buildVehicle(planVehicle(S, { kind })).g })) },
  shopfronts: { label: 'shopfronts (kits/shops.js)', items: Object.keys(SHOP_KINDS).flatMap(kind => [3, 7, 12].map((sd, i) => ({ id: `${kind}-${sd}`, label: `${kind} #${sd}`, make: () => buildShop(planShop(sd, { kind }), SHOP_KINDS[kind].w + 1 + i * 0.8) }))) },
  interiors: { label: 'shop interiors (kits/shopfit.js)', items: Object.keys(SHOP_KINDS).flatMap(kind => [[3, kind === 'kiosk' ? 3 : 5, 6], [7, kind === 'kiosk' ? 6 : 6.5, 8]].map(([sd, W, D]) => ({ id: `${kind}-${sd}`, label: `${kind} #${sd} inside`, make: () => buildFit(planShop(sd, { kind }), W, D, 3.2) }))) },
  buildings: { label: 'buildings, brutalist forms + colour schemes (seeds 1-2)', items: Object.keys(BUILDING_KINDS).flatMap((kind, k) => [1, 2].map(s => { const scheme = SCHEMES_B[(2 * k + s - 1) % SCHEMES_B.length]; return { id: `${kind}-${s}`, label: `${kind} #${s} ${scheme}`, make: () => buildBuilding(planBuilding(s, { kind, scheme }), { interiors: 'none' }) }; })) },
  'buildings-classic': { label: 'buildings, classic style (kits/buildings.js)', items: Object.keys(BUILDING_KINDS).map(kind => ({ id: kind, label: kind, make: () => buildBuilding(planBuilding(S, { kind, style: 'classic' }), { interiors: 'none' }) })) },
  people: { label: 'people (crowd.js, seeds 1-8)', items: Array.from({ length: 8 }, (_, i) => ({ id: 'p' + (i + 1), label: `person #${i + 1}`, person: true, make: ({ base }) => { const p = makePerson(base, genPerson(i + 1, i < 4 ? { style: 'everyday' } : {})); p.walk(0, 0); return p.g; } })) },
};
