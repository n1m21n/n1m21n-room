// Which of Infinite's generated ambient channels sits under which place, as data. One entry per place (a recipe key of
// recipes.js); a place with no entry takes its GROUP default, so a new room is still covered. Each entry is a list of
// [channel, gain, options] where channel is one of the generator's twelve (rain, vinyl, pebbles, waterfall, thunder, noise,
// crickets, leaves, fire, water_drops, cafe, soothing) or one of its noise colours (noise_velvet, _pink, _brown, _white).
// Layers are granular (beds.js grain): grains of 0.3-0.8 s from the generator's buffers, never a loop.
// Infinite, by Naman Soni (n1m21n), https://infinitedevices.org
const ALWAYS = [1, 1, 1, 1], DAY = [0.3, 0.8, 1, 0.7], NIGHT = [1.4, 1, 0.7, 1];

// how each channel is filtered and grained (its character), whatever place it sits under
export const CHANNEL = {
  rain: { hp: 700, lp: 9000, rate: 6, size: [0.3, 0.7] }, vinyl: { hp: 120, lp: 7000, rate: 4, size: [0.4, 0.9] },
  pebbles: { lp: 6500, hp: 200, rate: 3, size: [0.5, 1.1] }, waterfall: { lp: 8000, hp: 250, rate: 5, size: [0.4, 0.9] },
  thunder: { lp: 260, hp: 25, rate: 2, size: [0.7, 1.4] }, crickets: { hp: 3000, lp: 8000, rate: 3, size: [0.3, 0.7], tod: NIGHT },
  leaves: { lp: 7000, hp: 300, rate: 5, size: [0.4, 0.9] }, fire: { lp: 7000, hp: 90, rate: 4, size: [0.3, 0.7] },
  water_drops: { lp: 6500, hp: 400, rate: 2.5, size: [0.3, 0.6] }, cafe: { lp: 3600, hp: 160, rate: 5, size: [0.4, 0.9], tod: DAY },
  soothing: { lp: 3500, hp: 120, rate: 2, size: [0.8, 1.4] }, noise: { lp: 4000, hp: 80, rate: 5, size: [0.4, 0.9] },
  noise_velvet: { lp: 5000, hp: 120, rate: 5, size: [0.4, 0.9] }, noise_pink: { lp: 4200, hp: 80, rate: 5, size: [0.4, 0.9] },
  noise_brown: { lp: 900, hp: 30, rate: 4, size: [0.5, 1.2] }, noise_white: { lp: 9000, hp: 1200, rate: 5, size: [0.3, 0.7] },
};

const P = (ch, g, o = {}) => [ch, g, o];
export const BEDS = {
  // public offices, waiting and circulation: an air floor, a murmur where people wait
  counter_hall: [P('noise_pink', 0.22), P('cafe', 0.12)], office: [P('noise_pink', 0.14)], waiting: [P('noise_pink', 0.2), P('cafe', 0.1)], records: [P('noise_brown', 0.2), P('vinyl', 0.05)],
  toilet: [P('water_drops', 0.3)], store: [P('noise_pink', 0.14), P('vinyl', 0.03)], cabin: [P('noise_brown', 0.16)],
  // learning
  classroom: [P('noise_pink', 0.16), P('cafe', 0.1)], staff_room: [P('cafe', 0.16), P('noise_velvet', 0.08)], lab: [P('noise_white', 0.06), P('noise_pink', 0.1)],
  workshop: [P('noise_brown', 0.3), P('fire', 0.06)], reading_room: [P('noise_velvet', 0.1), P('noise_brown', 0.12)], stacks: [P('noise_brown', 0.14), P('noise_velvet', 0.06)], creche: [P('cafe', 0.18), P('noise_pink', 0.08)],
  // care, order, civic
  consult: [P('noise_pink', 0.1)], ward: [P('noise_pink', 0.12), P('water_drops', 0.05)], pharmacy: [P('noise_pink', 0.12)], theatre: [P('noise_white', 0.05), P('noise_brown', 0.12)],
  dormitory: [P('noise_brown', 0.14), P('noise_velvet', 0.05)], mess: [P('cafe', 0.24), P('fire', 0.08)], kitchen: [P('fire', 0.2), P('noise_pink', 0.1)], cell: [P('noise_brown', 0.12)],
  courtroom: [P('noise_white', 0.05), P('noise_velvet', 0.12)], chamber: [P('noise_velvet', 0.1)], vault: [P('noise_brown', 0.18)], guard_room: [P('noise_pink', 0.1), P('noise_brown', 0.08)],
  // trade and hospitality
  grocery: [P('noise_pink', 0.16), P('cafe', 0.08)], shed: [P('noise_brown', 0.14), P('leaves', 0.05)], cold_room: [P('noise_brown', 0.3), P('noise_white', 0.04)], auction: [P('cafe', 0.28), P('noise_pink', 0.1)],
  hotel_lobby: [P('noise_velvet', 0.1), P('cafe', 0.1)], guest_room: [P('noise_brown', 0.1), P('noise_velvet', 0.05)], restaurant: [P('cafe', 0.28), P('fire', 0.05)],
  // faith and gathering
  sanctum: [P('soothing', 0.2)], prayer_hall: [P('soothing', 0.16), P('noise_brown', 0.08)], ablution: [P('water_drops', 0.3), P('waterfall', 0.04)], shared_kitchen: [P('fire', 0.18), P('cafe', 0.12)],
  small_hall: [P('noise_velvet', 0.1), P('cafe', 0.08)], chapel: [P('soothing', 0.14), P('noise_brown', 0.08)], langar: [P('cafe', 0.26), P('fire', 0.12)],
  // works and plant
  garage: [P('noise_brown', 0.22), P('noise_white', 0.04)], control_room: [P('noise_white', 0.04), P('noise_pink', 0.1)], plant_room: [P('thunder', 0.3), P('noise_brown', 0.2)], machine_hall: [P('thunder', 0.22), P('noise_pink', 0.14)],
  // play
  sports_hall: [P('noise_pink', 0.2), P('cafe', 0.08)], gym: [P('noise_pink', 0.14), P('noise_brown', 0.1)], pool: [P('water_drops', 0.28), P('waterfall', 0.1)], changing: [P('water_drops', 0.18), P('noise_pink', 0.08)],
  auditorium: [P('noise_velvet', 0.1), P('cafe', 0.08)], stage: [P('noise_brown', 0.12), P('noise_velvet', 0.06)], projection: [P('noise_white', 0.04), P('noise_brown', 0.12)],
  pavilion: [P('leaves', 0.2), P('water_drops', 0.07)], kiosk: [P('noise_pink', 0.12), P('cafe', 0.06)], glasshouse: [P('leaves', 0.14), P('water_drops', 0.1)], bandstand: [P('soothing', 0.12), P('crickets', 0.1)],
  // circulation
  lobby: [P('noise_pink', 0.14), P('cafe', 0.08)], foyer: [P('noise_velvet', 0.1), P('cafe', 0.08)], corridor: [P('noise_brown', 0.14), P('noise_pink', 0.06)], stair: [P('noise_brown', 0.12)],
  hall_house: [P('noise_velvet', 0.12)], hall_stage: [P('noise_brown', 0.1)], hall_foyer: [P('cafe', 0.1), P('noise_velvet', 0.08)],
  school_practice: [P('noise_velvet', 0.1)], school_dance: [P('noise_pink', 0.12)], school_office: [P('noise_pink', 0.1)], school_lobby: [P('cafe', 0.12), P('noise_pink', 0.08)], school_corridor: [P('noise_brown', 0.12), P('cafe', 0.06)],
  // shops and home
  shop_cafe: [P('cafe', 0.3), P('fire', 0.04)], shop_clothes: [P('noise_velvet', 0.1), P('cafe', 0.08)], shop_grocery: [P('noise_pink', 0.14), P('cafe', 0.1)], shop_kiosk: [P('cafe', 0.14), P('leaves', 0.05)], shop_records: [P('vinyl', 0.12), P('noise_velvet', 0.06)],
  home: [P('soothing', 0.1), P('noise_brown', 0.12)],
  // outdoors
  main: [P('noise_brown', 0.22), P('noise_pink', 0.1)], market: [P('cafe', 0.3), P('leaves', 0.06)], lane: [P('noise_pink', 0.12), P('leaves', 0.08)], gali: [P('cafe', 0.1), P('crickets', 0.1)], morning: [P('leaves', 0.12), P('noise_pink', 0.1)],
  beach: [P('pebbles', 0.3), P('waterfall', 0.05)], sea: [P('pebbles', 0.26), P('noise_brown', 0.14)], country: [P('leaves', 0.2), P('crickets', 0.1)], jungle: [P('leaves', 0.26), P('crickets', 0.16), P('water_drops', 0.1)],
  rain_heavy: [P('rain', 0.34), P('thunder', 0.1)], rain_in: [P('rain', 0.16, { lp: 4200 }), P('noise_brown', 0.08)], rain_out: [P('rain', 0.3)],
};
// a place with no entry: a quiet air floor (so a new recipe is covered the moment it exists)
export const FALLBACK = [P('noise_pink', 0.1), P('noise_brown', 0.08)];

// the layers (beds.js specs) and the channel list for a place
// the generated bed is a texture under the place, not its main voice: fewer, longer grains (cost, and the place's own bed stays in front)
const LEAN = 0.45;
export function infLayers(place) {
  const list = BEDS[place] || FALLBACK, channels = [...new Set(list.map(e => e[0]))];
  const layers = list.map(([ch, g, o]) => { const C = CHANNEL[ch];
    return { kind: 'grain', bank: 'inf', mat: [ch], char: ['grain'], pan: 0.6, wtau: 14, wob: 0.3, g, ...C, ...o, rate: (o.rate ?? C.rate) * LEAN, size: (o.size ?? C.size).map(x => x * 1 / LEAN ** 0.5), inf: true }; });
  return { layers, channels };
}
export function applyInfinite(R) {
  for (const k of Object.keys(R)) { const x = infLayers(k); R[k].inf = x; }
  return R;
}
