// Kit A, the public building (research/open-world/19-building-programme.md section 8, card objects/kit-a-public.md):
// one floor plan shape for every civic, health and safety type, its rooms taken from the room packs (P1-P8) by the
// type's program. Pure data like units.js, and handed to buildings.js as the 'unit' of a 'public' building, so the
// shell, the stair core, the facade (windows cut from the rooms' real windows) and the flat roof are the homes' own.
//
//   back band  (N, -z):   rooms off the corridor; a toilet at the far end
//   corridor:             the full width, every room's door opens on it
//   front band (S, +z):   the entry room at the core end (street door at ground, the core's door every floor), rooms
//
// The cells are the same on every floor so the windows stack; each floor puts its own room kinds in them. A cell a kind
// cannot be planned into gets the type's filler. Same (seed, opts) -> same floors.
//
//   PUBLIC[type]                     { floors, entry, landing, rooms: [kind...], fill: [kind...], hours, uses }
//   planPublicFloor(seed, opts)      opts: type, floor, W, D, H, entrance (E | W: the core side), outside, layoutSeed
//                                    -> a unit (buildUnit takes it): { kind, W, D, H, bbox, home, rooms, program }
import { FURN } from './furniture.js';
import { rng, childSeed } from '../seed.js';
import { planRoomSteps, ROOMS } from './rooms.js';
import { scheme as makeScheme } from '../palette.js';
import { due } from '../parts.js';
import { WALKER } from '../layout.js';
import { character } from './rooms_public.js';

const T = 0.12, DH = 1.8;
const q = v => Math.round(v * 10) / 10;

// the programs (doc 19 section 8, kit A rows), in room kinds that exist. Rooms fill the floors in this order, the big
// ones first; a kind that fits no cell moves up a floor. landing: the core-end room above the ground floor
const R = (k, n = 1) => Array(n).fill(k);
export const PUBLIC = {
  'library': { max: [28, 18], floors: 2, entry: 'reading_room', landing: 'waiting', rooms: [...R('stacks', 3), ...R('reading_room', 2), 'records', 'cabin', 'toilet'], fill: ['reading_room', 'stacks', 'store'], hours: '9-20, shut Mon', uses: 'join, borrow and return, read, sit' },
  'municipal council': { floors: 2, entry: 'counter_hall', landing: 'waiting', rooms: [...R('office', 2), 'small_hall', ...R('cabin', 2), 'records', 'toilet'], fill: ['office', 'records', 'store'], hours: '10-17:45', uses: 'pay tax, certificate' },
  'post office': { max: [20, 13], floors: 1, entry: 'counter_hall', landing: 'waiting', rooms: ['cabin', 'office', 'store', 'toilet'], fill: ['office', 'store'], hours: '9-17, Sat half', uses: 'stamp, letter, parcel, savings' },
  'district office': { floors: 2, entry: 'counter_hall', landing: 'waiting', rooms: [...R('office', 2), 'records', 'records', 'cabin', 'toilet'], fill: ['office', 'records'], hours: '10-17:45', uses: 'land record, certificate' },
  'utility offices': { max: [22, 13], floors: 1, entry: 'counter_hall', landing: 'waiting', rooms: ['office', 'store', 'toilet'], fill: ['office', 'store'], hours: '10-17', uses: 'pay a bill, complain' },
  'office block': { floors: 4, entry: 'waiting', landing: 'waiting', rooms: [...R('office', 10), ...R('cabin', 3), ...R('toilet', 4)], fill: ['office', 'cabin'], hours: '8-20', uses: 'visit a tenant' },
  'telephone exchange': { floors: 2, entry: 'counter_hall', landing: 'waiting', rooms: ['machine_hall', 'control_room', 'plant_room', 'office', 'toilet'], fill: ['office', 'store'], hours: '24 h, counter 10-17', uses: 'pay a bill, call from a booth' },
  'dispensary': { max: [17, 12], floors: 1, entry: 'waiting', landing: 'waiting', rooms: ['consult_room', 'pharmacy', 'store', 'toilet'], fill: ['consult_room', 'store'], hours: '9-13, 17-20', uses: 'queue, consult, medicine' },
  'health centre': { floors: 2, entry: 'counter_hall', landing: 'waiting', rooms: ['ward', ...R('consult_room', 3), 'pharmacy', 'sample_lab', 'records', 'toilet'], fill: ['consult_room', 'waiting', 'store'], hours: 'OPD 9-13, emergency 24 h', uses: 'register, consult, test, medicine' },
  'nursing home': { floors: 2, entry: 'waiting', landing: 'waiting', rooms: [...R('ward', 2), 'operating_theatre', 'big_kitchen', ...R('consult_room', 2), 'pharmacy', 'toilet'], fill: ['consult_room', 'store'], hours: '24 h', uses: 'consult, visit a patient' },
  'hospital': { floors: 3, entry: 'counter_hall', landing: 'waiting', rooms: [...R('ward', 4), 'mess_hall', ...R('operating_theatre', 2), 'big_kitchen', ...R('consult_room', 6), 'pharmacy', 'sample_lab', 'records', 'store', ...R('toilet', 3)], fill: ['consult_room', 'waiting', 'store'], hours: '24 h, OPD 9-14', uses: 'register, consult, test, medicine, visit' },
  'vet clinic': { max: [17, 12], floors: 1, entry: 'waiting', landing: 'waiting', rooms: ['ward', 'consult_room', 'pharmacy', 'washing_pens', 'toilet'], fill: ['consult_room', 'store'], hours: '9-17', uses: 'ask, buy' },
  'police outpost': { max: [13, 11], floors: 1, entry: 'office', landing: 'waiting', rooms: ['lockup', 'store', 'toilet'], fill: ['store', 'guard_room'], hours: '24 h', uses: 'report, ask the way' },
  'police station': { floors: 2, entry: 'counter_hall', landing: 'waiting', rooms: ['dormitory', 'mess_hall', 'office', 'records', ...R('lockup', 2), 'cabin', 'armoury', 'toilet'], fill: ['office', 'guard_room', 'store'], hours: '24 h', uses: 'file a report, pay a fine, visit the lock-up' },
  'court and sub-jail': { floors: 2, entry: 'waiting', landing: 'waiting', rooms: [...R('courtroom', 2), 'mess_hall', 'office', 'records', 'judge_chamber', ...R('lockup', 4), 'guard_room', ...R('toilet', 2)], fill: ['office', 'records', 'store'], hours: 'court 10:30-17 weekdays, jail 24 h', uses: 'sit in the gallery, file, pay' },
  'old age home': { floors: 2, entry: 'waiting', landing: 'waiting', rooms: [...R('dormitory', 2), 'mess_hall', 'big_kitchen', 'office', ...R('toilet', 2)], fill: ['dormitory', 'waiting', 'store'], hours: '24 h, visits 10-18', uses: 'visit, eat, play carrom' },
  'orphanage': { floors: 2, entry: 'office', landing: 'waiting', rooms: [...R('dormitory', 2), 'classroom', 'mess_hall', 'big_kitchen', ...R('toilet', 2)], fill: ['dormitory', 'classroom', 'store'], hours: '24 h, visits 10-17', uses: 'visit, donate, play' },
  "women's hostel": { floors: 3, entry: 'office', landing: 'waiting', rooms: [...R('dormitory', 3), 'mess_hall', 'big_kitchen', 'waiting', ...R('toilet', 3)], fill: ['dormitory', 'store'], hours: '24 h, curfew 21:30', uses: 'visiting room' },
  // 35 (doc 19 kit A rest, kit B, kit E hotel, the bank): the corridor plan fits any building of rooms off a corridor; its
  // hours are already world/hours.js's (kit B from events.js SCHOOL). Halls whose one room outgrows a band (cinema,
  // community hall, indoor hall: auditorium, sports_hall) wait for kit C's own shape. The hotel's own lobby and restaurant
  // (rooms_trade.js) plan in no room yet (pack-p5 0/10, open): it takes a waiting room and a dining hall till they do.
  'ward reading room': { max: [17, 12], floors: 1, entry: 'reading_room', landing: 'waiting', rooms: ['stacks', 'toilet'], fill: ['reading_room', 'stacks'], hours: '7-11, 16-20', uses: 'read the paper, sit' },
  'coaching centre': { max: [22, 14], floors: 2, entry: 'waiting', landing: 'waiting', rooms: [...R('classroom', 4), 'office', 'toilet'], fill: ['classroom'], hours: '7-21, Sun 8-12', uses: 'ask, enrol, attend a class' },
  'childcare': { max: [17, 12], floors: 1, entry: 'waiting', landing: 'waiting', rooms: [...R('creche', 2), 'big_kitchen', 'toilet'], fill: ['creche'], hours: 'school days, mornings', uses: 'drop a child, collect, ask' },
  'nursery': { max: [20, 13], floors: 1, entry: 'waiting', landing: 'waiting', rooms: [...R('creche', 2), 'classroom', 'office', 'toilet'], fill: ['creche'], hours: 'school days, mornings', uses: 'drop a child, collect, pay a fee' },
  'primary school': { max: [30, 18], floors: 2, entry: 'office', landing: 'waiting', rooms: [...R('classroom', 6), 'staff_room', 'reading_room', 'store', ...R('toilet', 2)], fill: ['classroom'], hours: 'school days', uses: 'pay a fee, meet a teacher, collect' },
  'secondary school': { floors: 3, entry: 'office', landing: 'waiting', rooms: [...R('classroom', 9), ...R('lab', 2), 'staff_room', 'reading_room', 'stacks', ...R('toilet', 3)], fill: ['classroom'], hours: 'school days', uses: 'pay a fee, meet a teacher, collect' },
  'college': { floors: 3, entry: 'waiting', landing: 'waiting', rooms: [...R('classroom', 7), 'mess_hall', ...R('lab', 3), 'reading_room', 'stacks', 'staff_room', 'records', ...R('toilet', 3)], fill: ['classroom', 'lab'], hours: 'term days', uses: 'enrol, pay a fee, read' },
  'ITI': { floors: 2, entry: 'office', landing: 'waiting', rooms: [...R('workshop', 4), ...R('classroom', 2), 'store', ...R('toilet', 2)], fill: ['workshop', 'classroom'], hours: 'term days', uses: 'enrol, pay a fee, watch a trade' },
  'bank': { max: [22, 14], floors: 1, entry: 'counter_hall', landing: 'waiting', rooms: [...R('cabin', 2), 'records', 'store', 'toilet'], fill: ['office', 'store'], hours: '10-16, Sat 10-13', uses: 'deposit, withdraw, ask' },
  'hotel': { max: [30, 14], floors: 3, entry: 'waiting', landing: 'waiting', rooms: ['mess_hall', 'big_kitchen', ...R('guest_room', 14), ...R('toilet', 3)], fill: ['guest_room'], hours: '24 h', uses: 'ask for a room, eat' },

  // Buildings r1 (research/open-world/systems/buildings.md): the facilities that were a shed on a pad or a plain block
  // get a walk-in building from the same kit, their rooms from the packs no building used (P5 trade, P6 works, P7 faith,
  // P8 play). big: rooms laid across the back band first, each a cell its own size (a hall, a bay, a pool); deep: the
  // front band takes the big rooms instead (a fire engine's bay opens on the street); H: the storey (a hall is tall)
  'cinema': { max: [26, 34], floors: 1, H: 7.2, entry: 'waiting', landing: 'waiting', big: ['auditorium'], show: 'cinema', rooms: ['auditorium', 'restaurant', 'office', 'toilet'], fill: ['waiting', 'store'], hours: '11:30-24', uses: 'buy a ticket, watch a show, buy a snack' },
  'community hall': { max: [26, 20], floors: 1, H: 4.6, entry: 'waiting', landing: 'waiting', rooms: ['small_hall', 'small_hall', 'big_kitchen', 'store', 'toilet'], fill: ['small_hall', 'store'], hours: '8-23, by booking', uses: 'book a function, attend, eat' },
  'pool, gym and indoor hall': { max: [36, 36], floors: 1, H: 7.8, entry: 'gym', landing: 'waiting', big: ['pool', 'sports_hall'], rooms: ['pool', 'sports_hall', 'gym', 'changing_room', 'changing_room', 'office', 'toilet'], fill: ['changing_room', 'store'], hours: '6-21', uses: 'swim, play, train, pay a fee' },
  'stadium': { max: [34, 16], floors: 2, stands: true, entry: 'pavilion', landing: 'waiting', rooms: ['pavilion', 'changing_room', 'changing_room', 'gym', 'office', 'store', 'toilet', 'toilet'], fill: ['changing_room', 'store'], hours: 'match days, 7-19', uses: 'buy a ticket, watch a match, train' },
  'playing field': { max: [18, 12], floors: 1, entry: 'office', landing: 'waiting', rooms: ['pavilion', 'changing_room', 'toilet'], fill: ['store'], hours: '6-19', uses: 'book the ground, change, play' },
  'common': { big: ['bandstand'], max: [16, 12], floors: 1, entry: 'waiting', landing: 'waiting', rooms: ['bandstand', 'kiosk', 'store', 'toilet'], fill: ['store'], hours: 'dawn to dusk', uses: 'sit, listen, buy a snack' },
  'botanical garden': { max: [24, 14], floors: 1, H: 5.2, entry: 'glasshouse', landing: 'waiting', rooms: ['glasshouse', 'glasshouse', 'office', 'store', 'toilet'], fill: ['glasshouse', 'store'], hours: '7-18', uses: 'walk, buy a plant, sit' },
  'fire station': { max: [30, 20], floors: 2, H: 4.8, deep: true, entry: 'control_room', landing: 'waiting', rooms: ['garage_bay', 'garage_bay', 'dormitory', 'mess_hall', 'office', 'store', 'toilet'], fill: ['dormitory', 'store'], hours: '24 h', uses: 'report a fire, ask' },
  'railway station': { max: [34, 20], floors: 1, H: 5, entry: 'counter_hall', landing: 'waiting', rooms: ['platform', 'platform', 'waiting', 'waiting', 'control_room', 'office', 'kiosk', 'store', 'toilet'], fill: ['waiting', 'store'], hours: '24 h, booking 8-20', uses: 'buy a ticket, wait, ask' },
  'bus stand': { max: [30, 18], floors: 1, H: 4.4, entry: 'counter_hall', landing: 'waiting', rooms: ['platform', 'waiting', 'waiting', 'kiosk', 'kiosk', 'office', 'toilet'], fill: ['waiting'], hours: '5-23', uses: 'buy a ticket, wait, ask' },
  'interstate bus stand': { max: [32, 18], floors: 1, H: 4.4, entry: 'counter_hall', landing: 'waiting', rooms: ['platform', 'platform', 'waiting', 'restaurant', 'kiosk', 'office', 'toilet'], fill: ['waiting'], hours: '24 h', uses: 'buy a ticket, wait, eat' },
  'bus depot': { max: [34, 24], floors: 1, H: 6, big: ['garage_bay', 'garage_bay'], entry: 'office', landing: 'waiting', rooms: ['garage_bay', 'garage_bay', 'workshop', 'mess_hall', 'store', 'toilet'], fill: ['store'], hours: '24 h', uses: 'ask, apply for a pass' },
  'tram depot': { max: [32, 24], floors: 1, H: 6, big: ['garage_bay', 'garage_bay'], entry: 'control_room', landing: 'waiting', rooms: ['garage_bay', 'garage_bay', 'workshop', 'store', 'toilet'], fill: ['store'], hours: '24 h', uses: 'ask' },
  'goods yard': { max: [26, 16], floors: 1, H: 5.4, entry: 'office', landing: 'waiting', rooms: ['shed', 'shed', 'weighbridge', 'store', 'toilet'], fill: ['shed', 'store'], hours: '6-22', uses: 'book a load, collect, pay' },
  'jetty and boatyard': { max: [24, 16], floors: 1, H: 5.4, entry: 'office', landing: 'waiting', rooms: ['shed', 'workshop', 'store', 'toilet'], fill: ['shed', 'store'], hours: '6-18', uses: 'hire a boat, ask, buy' },
  'industrial estate': { max: [34, 20], floors: 1, H: 6, entry: 'office', landing: 'waiting', rooms: ['machine_hall', 'machine_hall', 'workshop', 'workshop', 'store', 'toilet'], fill: ['workshop', 'store'], hours: '8-20', uses: 'ask for work, buy, deliver' },
  'wholesale market and cold storage': { max: [34, 20], floors: 1, H: 5.4, entry: 'office', landing: 'waiting', rooms: ['auction_floor', 'auction_floor', 'cold_room', 'cold_room', 'stall', 'stall', 'weighbridge', 'toilet'], fill: ['stall', 'store'], hours: '4-14', uses: 'bid, buy in bulk, store' },
  'slaughterhouse': { max: [24, 14], floors: 1, H: 4.6, entry: 'office', landing: 'waiting', rooms: ['cutting_hall', 'cutting_hall', 'cold_room', 'store', 'toilet'], fill: ['cutting_hall', 'store'], hours: '4-12', uses: 'buy, deliver' },
  'fish landing': { big: ['auction_floor'], max: [22, 14], floors: 1, H: 4.6, entry: 'office', landing: 'waiting', rooms: ['auction_floor', 'cold_room', 'cold_room', 'stall', 'toilet'], fill: ['stall', 'store'], hours: '5-11', uses: 'bid, buy fish' },
  'laundry yard': { max: [22, 14], floors: 1, H: 4.2, entry: 'office', landing: 'waiting', rooms: ['washing_pens', 'washing_pens', 'shed', 'store', 'toilet'], fill: ['washing_pens', 'store'], hours: '6-18', uses: 'give washing, collect' },
  'dump and recycling yard': { max: [24, 14], floors: 1, H: 5.4, entry: 'office', landing: 'waiting', rooms: ['shed', 'shed', 'weighbridge', 'store', 'toilet'], fill: ['shed', 'store'], hours: '6-18', uses: 'sell scrap, deliver' },
  'water works': { max: [26, 16], floors: 1, H: 5.4, entry: 'control_room', landing: 'waiting', rooms: ['machine_hall', 'plant_room', 'sample_lab', 'store', 'toilet'], fill: ['plant_room', 'store'], hours: '24 h, office 10-17', uses: 'complain, ask' },
  'sewage pumping station': { max: [13, 11], floors: 1, H: 4.6, entry: 'control_room', landing: 'waiting', rooms: ['plant_room', 'store', 'toilet'], fill: ['store'], hours: '24 h', uses: 'report a blockage' },
  'sewage treatment plant': { max: [24, 14], floors: 1, H: 5.4, entry: 'control_room', landing: 'waiting', rooms: ['plant_room', 'plant_room', 'sample_lab', 'store', 'toilet'], fill: ['plant_room', 'store'], hours: '24 h', uses: 'ask' },
  'substation': { big: ['machine_hall'], max: [20, 13], floors: 1, H: 5.4, entry: 'control_room', landing: 'waiting', rooms: ['machine_hall', 'store', 'toilet'], fill: ['store'], hours: '24 h', uses: 'report a fault' },
  'petrol pump': { max: [12, 11.5], floors: 1, entry: 'office', landing: 'waiting', rooms: ['store', 'toilet'], fill: ['store'], hours: '6-23', uses: 'fill up, pump air, pay' },
  'cremation ground': { ground: 'pyres', max: [16, 10], floors: 1, H: 4.2, entry: 'waiting', landing: 'waiting', rooms: ['waiting', 'office', 'store', 'toilet'], fill: ['waiting'], hours: 'dawn to dusk', uses: 'mourn, register, pay' },
  'cemetery': { ground: 'graves', max: [14, 10], floors: 1, H: 4.0, entry: 'office', landing: 'waiting', rooms: ['office', 'waiting', 'store', 'toilet'], fill: ['store'], hours: 'dawn to dusk', uses: 'mourn, register, visit' },
  'hill shrine': { max: [16, 14], floors: 1, H: 4.6, entry: 'prayer_hall', landing: 'waiting', rooms: ['sanctum', 'store'], fill: ['prayer_hall', 'store'], hours: 'dawn to night', uses: 'pray, sit' },
};
// each building's own paint and floor, so two halls never read as the same room. A family shares its wall and floor
// ([wall, floor kind, floor, fleck]); every type then has its own dado colour
const FAMILY = {
  civic: ['#EFE3C2', 'checker', '#C9B48C', '#7C6A50'], post: ['#F6E7C8', 'terrazzo', '#C98D72', '#7E3B2C'],
  care: ['#DDEFE4', 'tiles', '#E4EEE8', '#9DBFB0'], law: ['#E9D9B6', 'concrete', '#9A8F7E', '#5E564A'],
  home: ['#F7DECF', 'planks', '#C58A62', '#8A5A3C'], school: ['#F8E8B0', 'terrazzo', '#D9B98C', '#9C5B3B'],
  read: ['#E7DCC4', 'planks', '#9E6B45', '#63402A'], play: ['#E9D8F0', 'checker', '#D7A6C4', '#4B3A72'],
  travel: ['#F3E2C6', 'checker', '#D8CBB0', '#B5552F'], works: ['#D9DDE0', 'concrete', '#8F969C', '#565E66'],
  trade: ['#D8ECEA', 'tiles', '#C4DAD8', '#5E8E8C'], calm: ['#F4EFE2', 'terrazzo', '#D8D0BC', '#8C836C'],
};
const DADO = {
  civic: { 'municipal council': '#2F6B4F', 'district office': '#6E5A2E', 'utility offices': '#2D6F8E', 'office block': '#4A4F7A', 'telephone exchange': '#8A3F5C' },
  post: { 'post office': '#C03A2B', 'bank': '#1F3F73' },
  care: { 'dispensary': '#3E9C7A', 'health centre': '#2E8C9C', 'nursing home': '#7A8FD0', 'hospital': '#2F7F6A', 'vet clinic': '#8AA23C' },
  law: { 'police outpost': '#3F5A8A', 'police station': '#27406B', 'court and sub-jail': '#6A2F33' },
  home: { 'old age home': '#B06A7A', 'orphanage': '#D9772F', "women's hostel": '#8E5AA0', 'hotel': '#7C2F4A' },
  school: { 'coaching centre': '#5B5FC0', 'childcare': '#E0607E', 'nursery': '#F08A3C', 'primary school': '#2E78C0', 'secondary school': '#2F7A4A', 'college': '#8C3A2E', 'ITI': '#46606E' },
  read: { 'library': '#3F5D45', 'ward reading room': '#7A4B30' },
  play: { 'cinema': '#8E1F4F', 'community hall': '#C2543A', 'pool, gym and indoor hall': '#1F86B5', 'stadium': '#D13F32', 'playing field': '#4E9A3A', 'common': '#C98A1E', 'botanical garden': '#2F7D3A' },
  travel: { 'railway station': '#8C3B25', 'bus stand': '#E07A24', 'interstate bus stand': '#2A6FA8', 'bus depot': '#A8432A', 'tram depot': '#2F7D78', 'jetty and boatyard': '#1D5C86', 'petrol pump': '#2C9A55', 'fire station': '#C62F25' },
  works: { 'goods yard': '#B87A1E', 'industrial estate': '#D99A12', 'water works': '#1E78B4', 'sewage pumping station': '#5C7A3A', 'sewage treatment plant': '#3A7A62', 'substation': '#E0B010', 'dump and recycling yard': '#3C8A4C' },
  trade: { 'wholesale market and cold storage': '#2D7C86', 'slaughterhouse': '#A04438', 'fish landing': '#2B5F93', 'laundry yard': '#6F7CC8' },
  calm: { 'cremation ground': '#8A8272', 'cemetery': '#66745C', 'hill shrine': '#D2872A' },
};
export const LIVERY = Object.fromEntries(Object.entries(DADO).flatMap(([fam, types]) => Object.entries(types).map(([t, dado]) => {
  const [wall, floor, a, b] = FAMILY[fam]; return [t, { wall, dado, floor, a, b }];
})));
// what each place's own work leaves in its plain rooms (waiting room, offices, counter, hall): the pieces that say
// which building you are in. A row per program, as PUBLIC is; dressPublic places what fits
export const KEEPS = {
  'library': ['bookshelf', 'silence_board', 'paper_stand'],
  'ward reading room': ['paper_stand', 'silence_board', 'bookshelf'],
  'municipal council': ['token_board', 'notice_board', 'almirah'],
  'district office': ['queue_rail', 'records_rack', 'almirah'],
  'post office': ['sacks', 'platform_scale', 'cartons'],
  'utility offices': ['token_board', 'gauge_board', 'queue_rail'],
  'office block': ['water_cooler', 'phone_booth', 'plant'],
  'telephone exchange': ['phone_booth', 'gauge_board', 'key_board'],
  'dispensary': ['medicine_rack', 'eye_chart', 'cross_board'],
  'health centre': ['cross_board', 'eye_chart', 'chart'],
  'nursing home': ['cross_board', 'medicine_rack', 'chart'],
  'hospital': ['cross_board', 'chart', 'token_board'],
  'vet clinic': ['platform_scale', 'medicine_rack', 'glass_cupboard'],
  'police outpost': ['radio_set', 'key_board', 'notice_board'],
  'police station': ['radio_set', 'key_board', 'safe'],
  'court and sub-jail': ['scales_board', 'records_rack', 'queue_rail'],
  'old age home': ['bookshelf', 'tv_unit', 'rug'],
  'orphanage': ['toy_shelf', 'chart', 'bookshelf'],
  "women's hostel": ['locker_bank', 'bookshelf', 'key_board'],
  'coaching centre': ['chart', 'glass_cupboard', 'bookshelf'],
  'childcare': ['toy_shelf', 'chart', 'play_mat'],
  'nursery': ['toy_shelf', 'chart', 'play_mat'],
  'primary school': ['chart', 'glass_cupboard', 'toy_shelf'],
  'secondary school': ['glass_cupboard', 'chart', 'bookshelf'],
  'college': ['notice_board', 'locker_bank', 'bookshelf'],
  'ITI': ['tool_board', 'locker_bank', 'chart'],
  'bank': ['safe', 'token_board', 'queue_rail'],
  'hotel': ['key_rack', 'luggage_rack', 'station_clock'],
  'cinema': ['reel_rack', 'menu_board', 'house_lamp'],
  'community hall': ['music_stand', 'cartons', 'menu_board'],
  'pool, gym and indoor hall': ['locker_bank', 'scoreboard', 'dumbbell_rack'],
  'stadium': ['scoreboard', 'locker_bank', 'changing_bench'],
  'playing field': ['scoreboard', 'changing_bench', 'locker_bank'],
  'common': ['music_stand', 'plant_bench', 'plant'],
  'botanical garden': ['plant_bench', 'plant', 'plant'],
  'fire station': ['radio_set', 'hook_rail', 'key_board'],
  'railway station': ['timetable', 'station_clock', 'luggage_rack'],
  'bus stand': ['timetable', 'water_cooler', 'queue_rail'],
  'interstate bus stand': ['timetable', 'luggage_rack', 'token_board'],
  'bus depot': ['timetable', 'tyre_stack', 'key_board'],
  'tram depot': ['timetable', 'tool_board', 'hook_rail'],
  'goods yard': ['crate_stack', 'sack_stack', 'platform_scale'],
  'jetty and boatyard': ['oil_drums', 'drying_line', 'tool_board'],
  'industrial estate': ['tool_board', 'control_panel', 'cartons'],
  'wholesale market and cold storage': ['platform_scale', 'sack_stack', 'crate_stack'],
  'slaughterhouse': ['platform_scale', 'hook_rail', 'cold_rack'],
  'fish landing': ['platform_scale', 'crate_stack', 'cold_rack'],
  'laundry yard': ['cloth_bundles', 'drying_line', 'platform_scale'],
  'dump and recycling yard': ['tyre_stack', 'oil_drums', 'platform_scale'],
  'water works': ['pipe_run', 'gauge_board', 'key_board'],
  'sewage pumping station': ['gauge_board', 'pipe_run', 'switchgear'],
  'sewage treatment plant': ['control_panel', 'oil_drums', 'pipe_run'],
  'substation': ['switchgear', 'control_panel', 'gauge_board'],
  'petrol pump': ['oil_drums', 'tyre_stack', 'cartons'],
  'cremation ground': ['wood_stack', 'wall_plaque', 'water_cooler'],
  'cemetery': ['wall_plaque', 'plant', 'lamp_stand'],
  'hill shrine': ['lamp_stand', 'floor_rug', 'wall_niche'],
};
export const PUBLIC_TYPES = Object.keys(PUBLIC);
// the footprint a type's building takes on a plot w x d (m, rooms only: the core and skin go round it)
export function publicSize(type, w, d) {
  const P = PUBLIC[type], [mw, md] = P.max || [34, 20];
  // 35 buildings r2: and never smaller than its own rooms: the back band as deep as its deepest big room, the front as
  // deep as its entry, the bands as long as its rooms side by side need (each on its narrow side, spread over its
  // floors). Before this a room that fitted no cell went up a floor, and on one floor it was lost (a fish landing
  // with no auction floor, a substation with no machine hall). The lot still bounds it.
  const s = k => ROOMS[k].size, nf = P.floors || 1;
  const needD = (P.big?.length ? Math.max(...P.big.map(k => s(k).D[0])) + 0.2 : 0) + s(P.entry).D[0] + 0.2 + DH + 2 * T;
  const needW = P.rooms.filter(k => k !== P.entry).reduce((a, k) => a + Math.min(s(k).W[0], s(k).D[0]) + 0.2 + T, 0) / (2 * nf) + s(P.entry).W[0] + 0.3 + T;
  return { W: q(Math.max(10, Math.min(Math.max(mw, needW), w - 9))), D: q(Math.max(11.5, Math.min(Math.max(md, needD), d - 6))) };
}

const size = k => ROOMS[k].size;
// can kind k be planned into a cell W x D (a little under its smallest, a fair way over its largest)
const fits0 = (k, W, D) => { const s = size(k); return W >= s.W[0] - 0.3 && D >= s.D[0] - 0.3 && W <= s.W[1] + 4 && D <= s.D[1] + 4; };
// 35: or turned a quarter (a classroom 5.3 wide and 8.6 deep is a classroom across the corridor)
const fits = (k, W, D) => fits0(k, W, D) || fits0(k, D, W);

// split a band of length L into cells near `want` wide (walls of T between)
function split(r, L, want, lo) {
  const n = Math.max(1, Math.round((L + T) / (want + T)));
  const ws = Array.from({ length: n }, () => r.range(0.85, 1.15)), s = ws.reduce((a, b) => a + b, 0), free = L - T * (n - 1);
  const out = ws.map(w => q(Math.max(lo, w * free / s)));
  out[n - 1] = q(free - out.slice(0, -1).reduce((a, b) => a + b, 0));
  return out;
}

// the cells (shared by every floor): rects in unit coords, which band, which outside walls
function cells(r, P, { W, D, entrance }) {
  const Dc = D - DH - 2 * T;
  const big = P.rooms.some(k => size(k).D[0] > 6.2) || size(P.entry).D[0] > 5, bigs = P.big || [];
  const bigD = bigs.length ? Math.max(...bigs.map(k => size(k).D[0])) + 0.2 : 0;   // the back band as deep as its deepest big room
  let Df = bigs.length ? q(Math.max(size(P.entry).D[0] + 0.2, Math.min(Dc - bigD, Dc * 0.4))) : q(Math.min(Dc - 3.4, Math.max(size(P.entry).D[0] + 0.2, big ? Dc * (P.deep ? 0.6 : 0.55) : Dc * r.range(0.46, 0.54))));
  const Db = q(Dc - Df);
  if (Df < 3.4 || Db < 3.4) return null;
  const x0 = -W / 2, z0 = -D / 2, zh = z0 + Db + T, zf = zh + DH + T, coreE = entrance === 'E';
  const out = [];
  // front band: the entry cell at the core end, then the rest
  const ew = q(Math.min(W * 0.45, Math.max(size(P.entry).W[0] + 0.3, r.span(size(P.entry).W))));
  // the program's big rooms (a courtroom, a machine hall, a ward) each get a cell their size first, while they fit
  let rest = W - ew - T; const fw = [], placed = [...bigs];
  const across = (k, Db) => { const s = size(k), ok = R => Db >= R[0] - 0.3 && Db <= R[1] + 4; return ok(s.D) ? s.W : ok(s.W) ? s.D : null; };   // its width in a band this deep
  const own = P.rooms.filter(k => k !== 'toilet' && k !== P.entry).sort((a, b) => size(b).W[0] * size(b).D[0] - size(a).W[0] * size(a).D[0]);
  for (const k of own) {
    if (placed.filter(x => x === k).length >= P.rooms.filter(x => x === k).length) continue;
    const R = across(k, Df); if (!R) continue;
    const w = q(Math.min(R[1], Math.max(R[0] + 0.2, r.span(R) * 0.9)));
    if (rest - w - T >= 3.2 || Math.abs(rest - w) < 0.6) { const u = Math.min(w, rest); fw.push(u); rest -= u + T; placed.push(k); } if (rest < 3.2) break;
  }
  if (rest >= 3.2) fw.push(...split(r, rest, r.range(5.2, 7.5), 3.2)); else if (fw.length) fw[fw.length - 1] = q(fw[fw.length - 1] + rest + T);
  r.shuffle(fw);
  const front = coreE ? [...fw, ew] : [ew, ...fw];
  if (!fw.length) { front.length = 0; front.push(W); }
  let x = x0;
  front.forEach((w, i) => { out.push({ band: 'front', entry: coreE ? i === front.length - 1 : i === 0, rect: { x0: x, x1: x + w, z0: zf, z1: z0 + D } }); x += w + T; });
  // back band: rooms; the far end (away from the core) a narrow cell for a toilet
  const tw = q(r.range(3.2, 3.8)); let bw;
  if (bigs.length) {                                       // the big rooms, each its own width while they fit; the rest split
    let left = W - tw - T; bw = [];
    for (const k of bigs) { const w = q(Math.min(size(k).W[1], Math.max(size(k).W[0] + 0.2, left / Math.max(1, bigs.length - bw.length) - T))); if (left - w >= -0.05) { const u = Math.min(w, left); bw.push(u); left -= u + T; } }
    if (left >= 3.2) bw.push(...split(r, left, r.range(4.6, 7), 3.2)); else if (bw.length) bw[bw.length - 1] = q(bw[bw.length - 1] + left + T);
  } else {                                                 // the rooms the front band did not take, each its own width
    let left = W - tw - T; bw = [];
    for (const k of own) {
      if (placed.filter(x => x === k).length >= P.rooms.filter(x => x === k).length) continue;
      const R = across(k, Db); if (!R) continue;
      const w = q(Math.min(R[1], Math.max(R[0] + 0.2, r.span(R) * 0.9)));
      if (left - w - T >= 3.2 || Math.abs(left - w) < 0.6) { const u = Math.min(w, left); bw.push(u); left -= u + T; placed.push(k); } if (left < 3.2) break;
    }
    if (left >= 3.2) bw.push(...split(r, left, r.range(4.6, 7), 3.2)); else if (bw.length) bw[bw.length - 1] = q(bw[bw.length - 1] + left + T); else bw.push(left);
  }
  const back = coreE ? [tw, ...bw] : [...bw, tw];
  x = x0;
  back.forEach((w, i) => { out.push({ band: 'back', wet: coreE ? i === 0 : i === back.length - 1, rect: { x0: x, x1: x + w, z0, z1: z0 + Db } }); x += w + T; });
  const hall = { band: 'hall', rect: { x0, x1: x0 + W, z0: zh, z1: zh + DH } };
  for (const c of [...out, hall]) { c.W = q(c.rect.x1 - c.rect.x0); c.D = q(c.rect.z1 - c.rect.z0); c.rect.x1 = c.rect.x0 + c.W; c.rect.z1 = c.rect.z0 + c.D; }
  return { cells: out, hall, Df, Db };
}

// which kind goes in each cell on each floor: the entry (or landing) first, the toilets in the wet cells, then the
// program's rooms biggest first into the cell that fits them closest; left cells get the filler
function assign(P, C, nf) {
  const left = [...P.rooms], floors = [];
  for (let f = 0; f < nf; f++) {
    const put = new Map();
    for (const c of C.cells) {
      if (c.entry) put.set(c, f === 0 ? P.entry : P.landing);
      else if (c.wet && left.includes('toilet')) { put.set(c, 'toilet'); left.splice(left.indexOf('toilet'), 1); }
    }
    const free = C.cells.filter(c => !put.has(c));
    const area = k => size(k).W[0] * size(k).D[0];
    for (const k of [...left].sort((a, b) => area(b) - area(a))) {
      let best = null, bs = Infinity;
      for (const c of free) if (!put.has(c) && fits(k, c.W, c.D)) { const s = Math.abs(c.W * c.D - area(k) * 1.3); if (s < bs) { bs = s; best = c; } }
      if (best) { put.set(best, k); left.splice(left.indexOf(k), 1); }
    }
    // 35 buildings r2: a small room no cell is near the size of (a kiosk, a stall in a deep band) takes the smallest
    // free cell it fits at least, before the cells go to the filler: the program's rooms are what the building is for
    for (const k of [...left].sort((a, b) => area(b) - area(a))) {
      if (k === 'toilet') continue;
      const s = size(k), roomy = c => (c.W >= s.W[0] - 0.3 && c.D >= s.D[0] - 0.3) || (c.D >= s.W[0] - 0.3 && c.W >= s.D[0] - 0.3);
      const best = free.filter(c => !put.has(c) && !c.wet && roomy(c)).sort((a, b) => a.W * a.D - b.W * b.D)[0];
      if (best) { put.set(best, k); left.splice(left.indexOf(k), 1); }
    }
    let n = f;
    for (const c of free) if (!put.has(c)) { const ok = P.fill.filter(k => fits(k, c.W, c.D)); put.set(c, c.wet ? 'toilet' : ok.length ? ok[n++ % ok.length] : 'store'); }
    floors.push(put);
  }
  return { floors, left };
}

// a door of width dw between cell a (owns the leaf) and the corridor, centred at x
function door(a, hall, x, dw) {
  const wa = a.band === 'front' ? 'N' : 'S', wh = a.band === 'front' ? 'S' : 'N';
  const tA = wa === 'N' ? x - a.rect.x0 : a.rect.x1 - x, tH = wh === 'N' ? x - hall.rect.x0 : hall.rect.x1 - x;
  return [{ kind: 'door', wall: wa, t0: q(tA - dw / 2), t1: q(tA + dw / 2), y0: 0, y1: 2.1 }, { kind: 'door', wall: wh, t0: q(tH - dw / 2), t1: q(tH + dw / 2), y0: 0, y1: 2.1, leaf: false }];
}
function windows(r, m, w, wet) {
  const L = w === 'N' || w === 'S' ? m.W : m.D, busy = m.openings.filter(o => o.wall === w);
  const n = wet ? 1 : Math.max(1, Math.min(4, Math.floor(L / 3.2))), ww = wet ? 0.7 : q(Math.min(1.6, L / n - 0.9));
  if (ww < 0.5) return;
  for (let k = 0; k < n; k++) {
    const t = (k + 0.5) * L / n, t0 = q(t - ww / 2), t1 = q(t + ww / 2);
    if (busy.some(o => t1 + 0.3 > o.t0 && t0 - 0.3 < o.t1)) continue;
    m.openings.push(wet ? { kind: 'window', wall: w, t0, t1, y0: 1.9, y1: 2.5 } : { kind: 'window', wall: w, t0, t1, y0: 0.9, y1: 2.6 });
  }
}

// the layout (cells, doors, windows): the same for every floor of the building
function layout(r, P, opts) {
  const C = cells(r.child('cells'), P, opts); if (!C) return null;
  const outside = opts.outside || ['N', 'E', 'S', 'W'], coreE = opts.entrance === 'E', lobby = Math.min(4.2, opts.D * 0.42);
  const all = [...C.cells, C.hall];
  for (const c of all) c.openings = [];
  for (const c of C.cells) {
    const mid = (c.rect.x0 + c.rect.x1) / 2, dw = c.W > 6 ? 1.2 : 1.0;
    const x = c.entry ? (coreE ? c.rect.x0 + 1.2 : c.rect.x1 - 1.2) : c.wet ? mid : q(mid + r.range(-0.25, 0.25) * (c.W - 2 * dw));
    const [a, h] = door(c, C.hall, x, dw); c.openings.push(a); C.hall.openings.push(h);
  }
  const E = C.cells.find(c => c.entry), sw = Math.min(1.8, E.W - 1.6);
  E.openings.unshift({ kind: 'door', wall: 'S', t0: q(E.W / 2 - sw / 2), t1: q(E.W / 2 + sw / 2), y0: 0, y1: 2.4, entrance: true, street: true });
  { const zc = opts.D / 2 - lobby / 2, t = coreE ? zc - E.rect.z0 : E.rect.z1 - zc;
    if (t - 0.5 < 0.15 || t + 0.5 > E.D - 0.15) return null;
    E.openings.push({ kind: 'door', wall: coreE ? 'E' : 'W', t0: q(t - 0.5), t1: q(t + 0.5), y0: 0, y1: 2.1, entrance: true }); }
  // outside walls and windows
  const bb = { x0: -opts.W / 2, x1: opts.W / 2, z0: -opts.D / 2, z1: opts.D / 2 };
  for (const c of all) {
    const rc = c.rect, e = 0.11, edge = { N: Math.abs(rc.z0 - bb.z0) < e, S: Math.abs(rc.z1 - bb.z1) < e, W: Math.abs(rc.x0 - bb.x0) < e, E: Math.abs(rc.x1 - bb.x1) < e };
    c.outside = ['N', 'E', 'S', 'W'].filter(w => edge[w] && outside.includes(w));
    c.half = ['N', 'E', 'S', 'W'].filter(w => !edge[w]);
    for (const w of c.wet ? c.outside.slice(0, 1) : c.outside) if (c.band !== 'hall' || w === 'E' || w === 'W') windows(r.child('win' + w), c, w, !!c.wet);
  }
  return { ...C, bbox: bb };
}

const served = plan => plan.items.some(it => FURN[it.id]?.use?.(it).some(u => u.queue));   // somewhere a caller is served
// one floor: the shared layout, its kinds, every room planned (a kind its cell will not take falls to the filler)
export function planPublicFloor(seed, opts = {}) {
  const it = planPublicFloorSteps(seed, opts); let s;
  while (!(s = it.next()).done);
  return s.value;
}
// the same, stepped (a room's furniture plan is a few ms, a floor 10-35 ms): yields after a room once the build clock is due
export function* planPublicFloorSteps(seed, opts = {}) {
  const P = PUBLIC[opts.type]; if (!P) throw new Error('no public program ' + opts.type);
  const ls = opts.layoutSeed ?? seed, H = opts.H ?? P.H ?? 3.4, nf = opts.floors ?? P.floors, f = opts.floor ?? 0;
  const fixed = opts.layoutAttempt != null;                       // floors above the first keep floor 0's layout
  for (const a of fixed ? [opts.layoutAttempt] : Array.from({ length: 12 }, (_, k) => k)) {
    const r = rng(childSeed(ls, 'public#' + a)), L = layout(r, P, { ...opts, W: q(opts.W), D: q(opts.D) });
    if (!L) continue;
    const kinds = assign(P, L, nf).floors[f];
    const hr = rng(childSeed(seed, 'home' + f)), sc = makeScheme(hr.child('scheme'));
    const home = { char: { ...character(rng(childSeed(seed, 'char:' + opts.type)), opts.char), keeps: KEEPS[opts.type] }, livery: LIVERY[opts.type], scheme: sc, floor: { kind: 'terrazzo', a: '#C9BFA6', b: '#8E857A', seed: hr.int(1, 1e6) }, wall: { kind: 'plaster', a: hr.pick(['#EEE6C8', '#DCE8D2', '#DCE6EA', '#F1E9D2']), b: '#FBF8E8', seed: hr.int(1, 1e6) } };
    const rooms = [];
    let ok = true;
    for (const [i, c] of [...L.cells, L.hall].entries()) {
      const want = c.band === 'hall' ? 'hall' : kinds.get(c);
      // a floor above the ground: no street door (the skin there is wall)
      const openings = () => c.openings.filter(o => !(o.street && f > 0)).map(o => ({ ...o }));
      let plan = null, type = want;
      for (const salt of ['', '#1', '#2']) {
        for (const k of [want, ...(c.band === 'hall' ? ['waiting'] : c.wet ? ['store'] : c.entry ? ['waiting', 'counter_hall', ...P.fill, 'store'] : [...P.fill, 'office', 'waiting', 'store'])]) {
          for (const blank of [false, true]) {               // its windows, then a blank wall
            try { plan = yield* planRoomSteps(k, childSeed(seed, `f${f}r${i}${salt}`), { W: c.W, D: c.D, H, openings: openings().filter(o => !blank || o.kind !== 'window'), home, show: P.show, body: WALKER, desk: f === 0 && (!!c.entry || (c.band === 'hall' && !rooms.some(q => served(q.plan)))) }); type = k; break; } catch (e) { /* next */ }
          }
          if (plan) break;
          if (due()) yield 'plan';                         // a kind that would not fit: the next try waits for the next slice (one room took up to 147 ms of tries)
        }
        if (plan) break;
      }
      if (!plan) { ok = false; break; }
      rooms.push({ type, want, rect: { ...c.rect }, W: c.W, D: c.D, openings: plan.room.openings, outside: c.outside, half: c.half, band: c.band, plan });
      if (due()) yield 'plan';
    }
    if (!ok) { if (due()) yield 'plan'; continue; }   // a layout that would not take its rooms: the next waits too
    return { seed, attempt: a, kind: 'public:' + opts.type, W: q(opts.W), D: q(opts.D), H, bbox: L.bbox, home, rooms, program: opts.type, floor: f };
  }
  throw new Error(`public ${opts.type} ${seed}: no layout`);
}
