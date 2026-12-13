// The town's acoustic spaces (research/open-world/18-room-acoustics.md, pillar 5): each one's real size and surfaces,
// the reverb time the solver gives (src/world/acoustics.js), and the reference range it must land in. Kits declare
// their rooms by these names (userData.rooms = [{ space, box }]); lot interiors and streets are made by the functions
// below from their own sizes. tests/acoustics.mjs checks every entry.
//
// Sizes come from the kits (the town hall: src/world/kits/townhall.js) and the building cards. When a room came out
// too live with the materials it had, the materials were changed in the kit too (look and sound together): the
// school rooms got soft-board ceilings, the house a perforated panel back wall (its ceiling stays plaster: it
// throws sound down to the back seats).

import { kindOf, SPACE_KIND } from './roomtone.js';
import { designImpulse, designOpen, pinkScale, solveRoom, roomDesign, openRT } from './acoustics.js';

const SEAT_AREA = 19 * 0.85 * (30 * 0.5 + 2 * 0.25);   // 19 rows x 0.85 m, 30 seats of 0.5 m + half an aisle each side

export const SPACES = [
  // ---- the town hall
  { name: 'hall_house', target: [1.0, 1.5], ref: 'NRC CBD-92: chamber and solo music 1.0-1.5 s',
    room: { w: 21.7, d: 20, h: 10, floor: 'carpet', ceiling: 'plaster',
      walls: [{ mat: 'wood_panel', area: 2 * 19.7 * 3.2 }, { mat: 'perforated', area: 21.7 * 6 }, { mat: 'curtain', area: 12 * 7 }, { mat: 'open', area: 2 * 1.6 * 2.4 }], walls0: 'plaster',
      extra: [{ mat: 'seats_empty', area: SEAT_AREA, on: 'carpet' }] } },
  { name: 'hall_house_full', target: [1.0, 1.4], ref: 'CBD-92: speech about 1 s or less; music 1.0-1.5 s',
    room: { w: 21.7, d: 20, h: 10, floor: 'carpet', ceiling: 'plaster',
      walls: [{ mat: 'wood_panel', area: 2 * 19.7 * 3.2 }, { mat: 'perforated', area: 21.7 * 6 }, { mat: 'curtain', area: 12 * 7 }, { mat: 'open', area: 2 * 1.6 * 2.4 }], walls0: 'plaster',
      extra: [{ mat: 'seats_full', area: SEAT_AREA, on: 'carpet' }] } },
  { name: 'hall_stage', target: [0.8, 1.6], ref: 'a stage house hung with legs, borders and a cyclorama',
    room: { w: 23.4, d: 11.4, h: 16, floor: 'wood_floor', ceiling: 'open_grid',
      walls: [{ mat: 'curtain', area: 2 * 8 * 7 + 16 * 7 + 12 * 1 }, { mat: 'open', area: 12 * 7 }], walls0: 'concrete' } },
  { name: 'hall_foyer', target: [1.5, 3.0], ref: 'a hard lobby: terrazzo, glass, plaster (absorption tables)',
    room: { w: 21.7, d: 5.4, h: 5, floor: 'terrazzo', ceiling: 'concrete',
      walls: [{ mat: 'glass', area: 21.7 * 5 - 3 * 1.8 * 2.4 }, { mat: 'open', area: 3 * 1.8 * 2.4 + 2 * 1.6 * 2.4 }], walls0: 'plaster' } },
  { name: 'school_practice', target: [0.6, 0.9], ref: 'ANSI/ASA S12.60: classrooms under 283 m3 at most 0.6 s',
    room: { w: 9.3, d: 7, h: 3.475, floor: 'cement', ceiling: 'softboard',
      walls: [{ mat: 'brick', area: 7 * 3.475 - 2 * 2.4 }, { mat: 'glass', area: 2 * 2.4 }], walls0: 'plaster',
      extra: [{ mat: 'floor_rug', area: 18, on: 'cement' }, { mat: 'people', area: 4, on: 'cement' }] } },
  { name: 'school_dance', target: [0.6, 0.9], ref: 'ANSI/ASA S12.60; a sprung teak floor and a mirror wall',
    room: { w: 9.3, d: 5.6, h: 3.475, floor: 'wood_floor', ceiling: 'softboard',
      walls: [{ mat: 'glass', area: 5 * 2.2 + 2 * 2.4 }], walls0: 'plaster' } },
  { name: 'school_office', target: [0.4, 0.8], ref: 'small offices: furnished rooms about 0.5 s',
    room: { w: 5.4, d: 2.5, h: 3.475, floor: 'cement', ceiling: 'softboard', walls0: 'plaster',
      extra: [{ mat: 'furniture', area: 4, on: 'cement' }, { mat: 'shelves', area: 3, on: 'cement' }] } },
  { name: 'school_lobby', target: [0.8, 2.0], ref: 'a bare plaster lobby, slab ceiling: hard, lively (absorption tables)',
    room: { w: 5.4, d: 3.7, h: 3.475, floor: 'cement', ceiling: 'concrete', walls0: 'plaster',
      walls: [{ mat: 'open', area: 1.2 * 2.1 + 1 * 2.1 }], extra: [{ mat: 'furniture', area: 0.8, on: 'cement' }] } },
  { name: 'school_corridor', target: [0.8, 2.2], ref: 'a long hard corridor: lively, the music rooms heard through doors',
    room: { w: 21.2, d: 1.8, h: 3.475, floor: 'cement', ceiling: 'concrete', walls0: 'plaster',
      walls: [{ mat: 'open', area: 4 * 1 * 2.1 }] } },
  // ---- room pack P1, public (research/open-world/objects/pack-p1-public.md): one space per kind at its middle size;
  // terrazzo or red-oxide floors, distemper on plaster, a slab ceiling, the dado oil paint (hard, as plaster)
  { name: 'counter_hall', target: [0.8, 2.0], ref: 'a hard public hall between a furnished office and the hall foyer (1.5-3 s): terrazzo, plaster, glass, the lines of people',
    room: { w: 9.5, d: 7.5, h: 3.4, floor: 'terrazzo', ceiling: 'plaster', walls0: 'plaster',
      walls: [{ mat: 'glass', area: 2 * 1.5 * 1.4 + 0.9 * 8 }, { mat: 'open', area: 1.2 * 2.1 }],
      extra: [{ mat: 'furniture', area: 5, on: 'terrazzo' }, { mat: 'people', area: 22, on: 'terrazzo' }, { mat: 'shelves', area: 8, on: 'terrazzo' }] } },   // a working morning: the lines, the files behind the counter
  { name: 'office', target: [0.4, 0.8], ref: 'furnished offices about 0.5-0.8 s; files and cupboards absorb (CBD-92, absorption tables)',
    room: { w: 7, d: 5.5, h: 3.4, floor: 'terrazzo', ceiling: 'softboard', walls0: 'plaster',
      walls: [{ mat: 'glass', area: 2 * 1.5 * 1.4 }, { mat: 'cloth_light', area: 4 }],
      extra: [{ mat: 'furniture', area: 12, on: 'terrazzo' }, { mat: 'shelves', area: 10, on: 'terrazzo' }] } },
  { name: 'cabin', target: [0.4, 0.8], ref: 'small offices: furnished rooms about 0.5 s',
    room: { w: 3.6, d: 3.5, h: 3.2, floor: 'terrazzo', ceiling: 'softboard', walls0: 'plaster',
      walls: [{ mat: 'curtain', area: 1.5 * 1.6 }],
      extra: [{ mat: 'upholstered', area: 1.6, on: 'terrazzo' }, { mat: 'furniture', area: 4, on: 'terrazzo' }, { mat: 'shelves', area: 2, on: 'terrazzo' }] } },
  { name: 'records', target: [0.4, 0.9], ref: 'a room of paper: racks of files and cloth bundles absorb (shelved goods, absorption tables)',
    room: { w: 5.5, d: 5, h: 3.2, floor: 'cement', ceiling: 'plaster', walls0: 'plaster',
      extra: [{ mat: 'shelves', area: 40, on: 'cement' }, { mat: 'jute', area: 10, on: 'cement' }] } },
  { name: 'waiting', target: [0.8, 1.6], ref: 'a bare waiting room: steel benches, terrazzo, plaster, the benches full (absorption tables)',
    room: { w: 5.5, d: 4.5, h: 3.2, floor: 'terrazzo', ceiling: 'plaster', walls0: 'plaster',
      walls: [{ mat: 'glass', area: 1.5 * 1.4 }, { mat: 'open', area: 1.2 * 2.1 }],
      extra: [{ mat: 'people', area: 8, on: 'terrazzo' }, { mat: 'furniture', area: 1, on: 'terrazzo' }] } },   // the benches full
  { name: 'toilet', target: [0.8, 2.0], ref: 'a tiled toilet block: tile to 1.5 m, plaster over, painted ply stalls: hard and lively',
    room: { w: 4, d: 3.5, h: 3.2, floor: 'tile', ceiling: 'plaster', walls0: 'plaster',
      walls: [{ mat: 'tile', area: 2 * (4 + 3.5) * 1.5 }, { mat: 'open', area: 0.6 * 0.5 }, { mat: 'wood_panel', area: 3 * 2 * 1.5 * 1.85 }],   // the stall partitions, both faces
      extra: [{ mat: 'furniture', area: 1.5, on: 'tile' }] } },
  { name: 'store', target: [0.4, 0.9], ref: 'a store room: cartons and sacks on racks absorb (shelved goods, absorption tables)',
    room: { w: 3.5, d: 3, h: 3.2, floor: 'cement', ceiling: 'plaster', walls0: 'plaster',
      extra: [{ mat: 'shelves', area: 14, on: 'cement' }, { mat: 'jute', area: 5, on: 'cement' }] } },
  // ---- room pack P2, learning (research/open-world/objects/pack-p2-learning.md): one space per kind at its middle size
  { name: 'classroom', target: [0.5, 1.0], ref: 'ANSI/ASA S12.60: classrooms under 283 m3 at most 0.6 s; a soft-board ceiling (as school_practice) and a full class',
    room: { w: 7.5, d: 6.5, h: 3.4, floor: 'terrazzo', ceiling: 'softboard', walls0: 'plaster',
      walls: [{ mat: 'glass', area: 3 * 1.5 * 1.4 }, { mat: 'softboard', area: 3 }],
      extra: [{ mat: 'furniture', area: 14, on: 'terrazzo' }, { mat: 'people', area: 8, on: 'terrazzo' }] } },   // the pupils at the desks (seated, less than a standing crowd)
  { name: 'staff_room', target: [0.4, 0.8], ref: 'furnished offices about 0.5-0.8 s (CBD-92)',
    room: { w: 5.8, d: 5, h: 3.4, floor: 'terrazzo', ceiling: 'softboard', walls0: 'plaster',
      walls: [{ mat: 'glass', area: 2 * 1.5 * 1.4 }, { mat: 'softboard', area: 1.2 }, { mat: 'curtain', area: 3 }],
      extra: [{ mat: 'furniture', area: 8, on: 'terrazzo' }, { mat: 'shelves', area: 6, on: 'terrazzo' }, { mat: 'people', area: 3, on: 'terrazzo' }] } },
  { name: 'lab', target: [0.6, 1.2], ref: 'school labs: hard bench tops, tile and glass, livelier than a classroom; a soft-board ceiling (absorption tables)',
    room: { w: 8.5, d: 7, h: 3.4, floor: 'terrazzo', ceiling: 'softboard', walls0: 'plaster',
      walls: [{ mat: 'glass', area: 3 * 1.5 * 1.4 + 4 }, { mat: 'tile', area: 6 }],
      extra: [{ mat: 'furniture', area: 12, on: 'terrazzo' }, { mat: 'people', area: 4, on: 'terrazzo' }, { mat: 'shelves', area: 4, on: 'terrazzo' }] } },
  { name: 'workshop', target: [0.8, 1.8], ref: 'a workshop: concrete, steel machines, a tall slab ceiling, big windows open for the air (industrial rooms 1-2 s, absorption tables)',
    room: { w: 9.5, d: 7.5, h: 3.9, floor: 'concrete', ceiling: 'concrete', walls0: 'plaster',
      walls: [{ mat: 'open', area: 3 * 1.5 * 1.4 }, { mat: 'open', area: 2.4 * 2.4 }, { mat: 'perforated', area: 2 }],
      extra: [{ mat: 'furniture', area: 10, on: 'concrete' }, { mat: 'shelves', area: 6, on: 'concrete' }, { mat: 'people', area: 6, on: 'concrete' }] } },
  { name: 'reading_room', target: [0.4, 0.8], ref: 'library reading rooms about 0.6-0.8 s; papers, books and readers absorb',
    room: { w: 8, d: 6.5, h: 3.4, floor: 'terrazzo', ceiling: 'softboard', walls0: 'plaster',
      walls: [{ mat: 'glass', area: 3 * 1.5 * 1.4 }, { mat: 'curtain', area: 5 }, { mat: 'softboard', area: 1 }],
      extra: [{ mat: 'furniture', area: 10, on: 'terrazzo' }, { mat: 'shelves', area: 10, on: 'terrazzo' }, { mat: 'people', area: 8, on: 'terrazzo' }] } },
  { name: 'stacks', target: [0.4, 0.8], ref: 'book stacks: shelved books are among the best absorbers in a building; a soft-board ceiling (absorption tables)',
    room: { w: 7, d: 6.5, h: 3.4, floor: 'terrazzo', ceiling: 'softboard', walls0: 'plaster',
      walls: [{ mat: 'glass', area: 1.5 * 1.5 * 1.4 }],
      extra: [{ mat: 'shelves', area: 70, on: 'terrazzo' }] } },
  { name: 'creche', target: [0.4, 0.9], ref: 'a small room with mats on the floor, cots and toys: furnished rooms about 0.5 s',
    room: { w: 5, d: 4.5, h: 3.2, floor: 'tile', ceiling: 'softboard', walls0: 'plaster',
      walls: [{ mat: 'glass', area: 1.5 * 1.5 * 1.4 }, { mat: 'curtain', area: 3 }],
      extra: [{ mat: 'floor_rug', area: 6, on: 'tile' }, { mat: 'cloth_light', area: 4, on: 'tile' }, { mat: 'furniture', area: 4, on: 'tile' }, { mat: 'people', area: 3, on: 'tile' }] } },   // the children and two ayahs
  // ---- room pack P3, care (research/open-world/objects/pack-p3-care.md): one space per kind at its middle size
  { name: 'consult_room', target: [0.4, 0.8], ref: 'a small furnished consulting room about 0.5 s; a soft-board false ceiling (furnished rooms, absorption tables)',
    room: { w: 4.2, d: 3.8, h: 3.2, floor: 'terrazzo', ceiling: 'softboard', walls0: 'plaster',
      walls: [{ mat: 'glass', area: 1.5 * 1.4 }, { mat: 'cloth_light', area: 2 * 1.5 }, { mat: 'curtain', area: 2 }],   // the screen's cloth, a curtained window
      extra: [{ mat: 'upholstered', area: 1.8, on: 'terrazzo' }, { mat: 'furniture', area: 4, on: 'terrazzo' }, { mat: 'shelves', area: 2, on: 'terrazzo' }, { mat: 'people', area: 2, on: 'terrazzo' }] } },
  { name: 'ward', target: [0.6, 1.2], ref: 'hospital wards about 0.8-1.2 s: hard floors and walls, beds and curtains ; curtains between the beds (HTM 08-01)',
    room: { w: 9.5, d: 7, h: 3.4, floor: 'terrazzo', ceiling: 'plaster', walls0: 'plaster',
      walls: [{ mat: 'glass', area: 2.5 * 1.5 * 1.9 }, { mat: 'curtain', area: 24 }],
      extra: [{ mat: 'upholstered', area: 8 * 1.8, on: 'terrazzo' }, { mat: 'furniture', area: 6, on: 'terrazzo' }, { mat: 'people', area: 9, on: 'terrazzo' }] } },   // eight beds, half curtained; patients and visitors
  { name: 'pharmacy', target: [0.5, 1.0], ref: 'a small shop: boxes on racks absorb, glass reflects (shelved goods, absorption tables)',
    room: { w: 5.5, d: 4.2, h: 3.2, floor: 'terrazzo', ceiling: 'softboard', walls0: 'plaster',
      walls: [{ mat: 'glass', area: 1.5 * 1.9 + 2.5 }],
      extra: [{ mat: 'shelves', area: 14, on: 'terrazzo' }, { mat: 'furniture', area: 3, on: 'terrazzo' }, { mat: 'people', area: 3, on: 'terrazzo' }] } },
  { name: 'operating_theatre', target: [0.6, 1.2], ref: 'operating theatres about 0.8-1.2 s: tile, steel, a sealed plaster ceiling (HTM 08-01)',
    room: { w: 6, d: 6, h: 3.4, floor: 'tile', ceiling: 'plaster', walls0: 'plaster',
      walls: [{ mat: 'tile', area: 4 * 6 * 1.5 }, { mat: 'perforated', area: 13 }],   // tiled to 1.5 m, the air grilles and the perforated panels above
      extra: [{ mat: 'furniture', area: 5, on: 'tile' }, { mat: 'cloth_light', area: 6, on: 'tile' }, { mat: 'people', area: 5, on: 'tile' }] } },   // the drapes and gowns, the team
  { name: 'sample_lab', target: [0.5, 1.0], ref: 'a small lab: bench tops and tile, a few people (absorption tables)',
    room: { w: 4.2, d: 3.8, h: 3.2, floor: 'tile', ceiling: 'softboard', walls0: 'plaster',
      walls: [{ mat: 'glass', area: 1.5 * 1.9 }, { mat: 'tile', area: 4 * 4 * 1.5 * 0.5 }],
      extra: [{ mat: 'furniture', area: 4, on: 'tile' }, { mat: 'shelves', area: 3, on: 'tile' }, { mat: 'people', area: 2, on: 'tile' }] } },
  { name: 'dormitory', target: [0.5, 1.0], ref: 'a dormitory: bedding, trunks and clothes absorb; a bare cement floor (furnished rooms, absorption tables)',
    room: { w: 8, d: 6.5, h: 3.2, floor: 'cement', ceiling: 'softboard', walls0: 'plaster',
      walls: [{ mat: 'glass', area: 2.5 * 1.5 * 1.9 }, { mat: 'cloth_light', area: 2 }],   // clothes on the line and hooks
      extra: [{ mat: 'upholstered', area: 10 * 1.1, on: 'cement' }, { mat: 'furniture', area: 5, on: 'cement' }, { mat: 'people', area: 3, on: 'cement' }] } },
  { name: 'mess_hall', target: [0.8, 1.6], ref: 'dining halls about 1-1.5 s: hard floors, steel, a crowd at meals (canteens, absorption tables)',
    room: { w: 11, d: 8, h: 3.4, floor: 'terrazzo', ceiling: 'plaster', walls0: 'plaster',
      walls: [{ mat: 'open', area: 2.5 * 1.5 * 1.9 }, { mat: 'open', area: 2 }],   // the windows open, the hatch
      extra: [{ mat: 'furniture', area: 20, on: 'terrazzo' }, { mat: 'people', area: 28, on: 'terrazzo' }] } },   // a sitting at dinner
  { name: 'big_kitchen', target: [0.8, 1.6], ref: 'commercial kitchens about 1-1.5 s: tile, steel and vessels, open windows for the heat',
    room: { w: 7, d: 5.5, h: 3.4, floor: 'cement', ceiling: 'plaster', walls0: 'plaster',
      walls: [{ mat: 'tile', area: 4 * 6 * 1.5 }, { mat: 'open', area: 1.5 * 1.9 * 2 + 1.5 }],   // the windows and the serving hatch open
      extra: [{ mat: 'furniture', area: 6, on: 'cement' }, { mat: 'jute', area: 5, on: 'cement' }, { mat: 'shelves', area: 4, on: 'cement' }, { mat: 'people', area: 5, on: 'cement' }] } },
  // ---- room pack P4, order (research/open-world/objects/pack-p4-order.md): one space per kind at its middle size
  { name: 'lockup', target: [0.8, 1.8], ref: 'a small bare cell: cement, plaster and steel bars, almost nothing soft (absorption tables)',
    room: { w: 4.2, d: 3.8, h: 3.2, floor: 'cement', ceiling: 'plaster', walls0: 'plaster',
      walls: [{ mat: 'open', area: 1.2 }, { mat: 'cloth_light', area: 2 }],   // the high barred vent, blankets on the bars
      extra: [{ mat: 'floor_rug', area: 3, on: 'cement' }, { mat: 'furniture', area: 1.5, on: 'cement' }, { mat: 'people', area: 4, on: 'cement' }] } },
  { name: 'courtroom', target: [0.8, 1.4], ref: 'courtrooms about 0.8-1.2 s for speech: wood benches, a public gallery (Neufert; absorption tables)',
    room: { w: 11, d: 10.5, h: 3.9, floor: 'terrazzo', ceiling: 'plaster', walls0: 'plaster',
      walls: [{ mat: 'glass', area: 2.5 * 1.5 * 1.9 }, { mat: 'wood_panel', area: 12 }, { mat: 'curtain', area: 14 }],   // the panelled dais wall, curtained windows
      extra: [{ mat: 'seats_full', area: 34, on: 'terrazzo' }, { mat: 'furniture', area: 12, on: 'terrazzo' }, { mat: 'people', area: 12, on: 'terrazzo' }] } },   // the gallery sitting, the bar and the staff
  { name: 'judge_chamber', target: [0.4, 0.8], ref: 'a small furnished office lined with books about 0.5 s (absorption tables)',
    room: { w: 4.2, d: 4.2, h: 3.4, floor: 'terrazzo', ceiling: 'softboard', walls0: 'plaster',
      walls: [{ mat: 'glass', area: 1.5 * 1.9 }, { mat: 'curtain', area: 2.5 }],
      extra: [{ mat: 'shelves', area: 8, on: 'terrazzo' }, { mat: 'upholstered', area: 1.5, on: 'terrazzo' }, { mat: 'furniture', area: 4, on: 'terrazzo' }, { mat: 'people', area: 2, on: 'terrazzo' }] } },
  { name: 'armoury', target: [0.6, 1.4], ref: 'a small closed store of steel racks and boxes, no window (absorption tables)',
    room: { w: 4, d: 3.8, h: 3.2, floor: 'concrete', ceiling: 'plaster', walls0: 'plaster',
      walls: [],
      extra: [{ mat: 'furniture', area: 8, on: 'concrete' }, { mat: 'jute', area: 5, on: 'concrete' }, { mat: 'cloth_light', area: 3, on: 'concrete' }, { mat: 'people', area: 1, on: 'concrete' }] } },   // the racks, ammunition in jute, slings and covers
  { name: 'guard_room', target: [0.5, 1.0], ref: 'a small duty room: a cot, an almirah, a few men (furnished rooms, absorption tables)',
    room: { w: 4.2, d: 3.8, h: 3.2, floor: 'cement', ceiling: 'plaster', walls0: 'plaster',
      walls: [{ mat: 'curtain', area: 1.5 * 1.4 }, { mat: 'cloth_light', area: 4 }],   // a curtained window, uniforms on hooks
      extra: [{ mat: 'upholstered', area: 1.9, on: 'cement' }, { mat: 'furniture', area: 4, on: 'cement' }, { mat: 'floor_rug', area: 3, on: 'cement' }, { mat: 'jute', area: 2, on: 'cement' }, { mat: 'people', area: 4, on: 'cement' }] } },
  // ---- room pack P5, trade (research/open-world/objects/pack-p5-trade.md): one space per kind at its middle size
  { name: 'stall', target: [0.3, 0.8], ref: 'a small stall open on its whole front: goods and jute absorb, the open shutter lets the sound out',
    room: { w: 3.1, d: 3.1, h: 3.1, floor: 'concrete', ceiling: 'plaster', walls0: 'plaster',
      walls: [{ mat: 'open', area: 2.7 * 2.6 }],
      extra: [{ mat: 'jute', area: 3, on: 'concrete' }, { mat: 'shelves', area: 4, on: 'concrete' }, { mat: 'people', area: 2, on: 'concrete' }] } },
  { name: 'shed', target: [0.8, 1.8], ref: 'a godown: a tall bare shell, but sacks stacked high absorb (NABARD godown norms; absorption tables)',
    room: { w: 8, d: 6.5, h: 4.2, floor: 'concrete', ceiling: 'tin_roof', walls0: 'plaster',
      walls: [{ mat: 'open', area: 7.6 * 2.6 }],
      extra: [{ mat: 'jute', area: 30, on: 'concrete' }, { mat: 'people', area: 3, on: 'concrete' }] } },   // the sack stacks' faces, the porters
  { name: 'cold_room', target: [0.6, 1.4], ref: 'a small sealed store: insulated panels, steel racks and plastic crates (absorption tables)',
    room: { w: 4, d: 3.5, h: 3.1, floor: 'tile', ceiling: 'plaster', walls0: 'plaster',
      walls: [],
      extra: [{ mat: 'shelves', area: 12, on: 'tile' }, { mat: 'furniture', area: 4, on: 'tile' }, { mat: 'people', area: 1, on: 'tile' }] } },
  { name: 'auction_floor', target: [0.8, 1.8], ref: 'a wholesale market auction hall: a tall open-fronted shed, heaps on jute and a crowd of traders',
    room: { w: 10, d: 8.5, h: 4.4, floor: 'concrete', ceiling: 'tin_roof', walls0: 'plaster',
      walls: [{ mat: 'open', area: 9.6 * 2.7 }, { mat: 'glass', area: 1.5 * 1.9 * 1.5 }],
      extra: [{ mat: 'jute', area: 16, on: 'concrete' }, { mat: 'people', area: 16, on: 'concrete' }] } },
  { name: 'hotel_lobby', target: [0.6, 1.2], ref: 'a hotel lobby about 0.8-1 s: terrazzo, a panelled reception wall, a sofa set, curtains (absorption tables)',
    room: { w: 7.5, d: 6, h: 3.6, floor: 'terrazzo', ceiling: 'plaster', walls0: 'plaster',
      walls: [{ mat: 'glass', area: 1.5 * 1.9 }, { mat: 'curtain', area: 10 }, { mat: 'wood_panel', area: 8 }, { mat: 'perforated', area: 10 }],
      extra: [{ mat: 'upholstered', area: 6, on: 'terrazzo' }, { mat: 'floor_rug', area: 4, on: 'terrazzo' }, { mat: 'furniture', area: 5, on: 'terrazzo' }, { mat: 'people', area: 4, on: 'terrazzo' }] } },
  { name: 'guest_room', target: [0.3, 0.7], ref: 'a furnished bedroom about 0.45 s (Korean apartments, 2015)',
    room: { w: 4, d: 4, h: 3.2, floor: 'terrazzo', ceiling: 'softboard', walls0: 'plaster',
      walls: [{ mat: 'curtain', area: 1.5 * 1.9 + 1 }],
      extra: [{ mat: 'upholstered', area: 1.4 * 2 + 1, on: 'terrazzo' }, { mat: 'furniture', area: 3, on: 'terrazzo' }, { mat: 'floor_rug', area: 3, on: 'terrazzo' }, { mat: 'cloth_light', area: 2, on: 'terrazzo' }] } },
  { name: 'restaurant', target: [0.6, 1.2], ref: 'restaurants about 0.8-1.2 s: hard floors, perforated panels over the kitchen hatch and the fans, steel tables, a sitting of diners (absorption tables)',
    room: { w: 9, d: 7.5, h: 3.6, floor: 'terrazzo', ceiling: 'plaster', walls0: 'plaster',
      walls: [{ mat: 'glass', area: 1.5 * 1.9 * 1.5 }, { mat: 'curtain', area: 4 }, { mat: 'perforated', area: 16 }],
      extra: [{ mat: 'furniture', area: 12, on: 'terrazzo' }, { mat: 'people', area: 24, on: 'terrazzo' }] } },
  // ---- room pack P6, faith (research/open-world/objects/pack-p6-faith.md): one space per kind at its middle size
  { name: 'sanctum', target: [0.8, 2.0], ref: 'a small stone inner room: hard stone all round, no window, cloth and flowers only (absorption tables)',
    room: { w: 3.3, d: 3.3, h: 3.5, floor: 'terrazzo', ceiling: 'plaster', walls0: 'plaster',
      walls: [{ mat: 'open', area: 1.0 * 2.1 }],
      extra: [{ mat: 'cloth_light', area: 2, on: 'terrazzo' }, { mat: 'furniture', area: 2, on: 'terrazzo' }, { mat: 'people', area: 2, on: 'terrazzo' }] } },
  { name: 'prayer_hall', target: [1.0, 2.2], ref: 'a plinth_hall, prayer or canopy_hall hall: tall, hard walls, the floor under floor rugs or mats and a seated congregation (absorption tables)',
    room: { w: 10.5, d: 9, h: 4.5, floor: 'terrazzo', ceiling: 'plaster', walls0: 'plaster',
      walls: [{ mat: 'glass', area: 1.5 * 1.9 * 2.5 }, { mat: 'open', area: 1.2 * 2.1 }],
      extra: [{ mat: 'floor_rug', area: 50, on: 'terrazzo' }, { mat: 'people', area: 40, on: 'terrazzo' }, { mat: 'curtain', area: 10, on: 'terrazzo' }] } },   // a full hall at prayer; door curtains
  { name: 'ablution', target: [0.6, 1.4], ref: 'a tiled wash room: tile and water everywhere, a few people (absorption tables)',
    room: { w: 4.5, d: 4, h: 3.2, floor: 'tile', ceiling: 'plaster', walls0: 'tile',
      walls: [{ mat: 'glass', area: 1.2 * 1.2 }, { mat: 'open', area: 1.0 * 2.1 }, { mat: 'perforated', area: 4 }],
      extra: [{ mat: 'people', area: 3, on: 'tile' }] } },
  { name: 'shared_kitchen', target: [0.6, 1.4], ref: 'a shared_kitchen hall: a hard floor under jute strips, rows of people eating, steel plates (absorption tables)',
    room: { w: 10.5, d: 8, h: 4.0, floor: 'concrete', ceiling: 'plaster', walls0: 'plaster',
      walls: [{ mat: 'glass', area: 1.5 * 1.9 * 2.5 }, { mat: 'open', area: 1.2 * 2.1 }, { mat: 'perforated', area: 14 }],
      extra: [{ mat: 'jute', area: 14, on: 'concrete' }, { mat: 'people', area: 40, on: 'concrete' }] } },
  { name: 'pyre_shelter', target: [0.3, 0.9], ref: 'a roofed platform open to the river steps on its front: the sound leaves through the open side',
    room: { w: 6.5, d: 5.5, h: 4.6, floor: 'concrete', ceiling: 'tin_roof', walls0: 'plaster',
      walls: [{ mat: 'open', area: 6.1 * 2.7 }, { mat: 'open', area: 5.5 * 1.2 }],
      extra: [{ mat: 'furniture', area: 4, on: 'concrete' }, { mat: 'people', area: 6, on: 'concrete' }] } },
  { name: 'small_hall', target: [1.2, 2.4], ref: 'a small small_hall: plaster and terrazzo, wooden pews, a congregation (absorption tables; small churches 1.5-2 s)',
    room: { w: 7.5, d: 10.5, h: 4.5, floor: 'terrazzo', ceiling: 'plaster', walls0: 'plaster',
      walls: [{ mat: 'glass', area: 1.5 * 1.9 * 2.5 }, { mat: 'open', area: 1.2 * 2.1 }],
      extra: [{ mat: 'seats_full', area: 18, on: 'terrazzo' }, { mat: 'wood_panel', area: 6, on: 'terrazzo' }] } },   // the pews, filled; the altar's panelling
  { name: 'washing_pens', target: [0.3, 0.9], ref: 'a laundry yard shed open on its front: wet stone and water, washing hung across it',
    room: { w: 8, d: 5.75, h: 3.7, floor: 'concrete', ceiling: 'tin_roof', walls0: 'plaster',
      walls: [{ mat: 'open', area: 7.6 * 2.6 }, { mat: 'open', area: 5.75 * 1.0 }],   // the front, and the vents under the eaves
      extra: [{ mat: 'cloth_light', area: 16, on: 'concrete' }, { mat: 'water', area: 4, on: 'concrete' }, { mat: 'people', area: 4, on: 'concrete' }] } },
  { name: 'cutting_hall', target: [1.0, 2.5], ref: 'a slaughterhouse hall: tile to the head, a wet floor, steel and a tin roof; a hard hall runs long (absorption tables; no measured source yet)',
    room: { w: 8, d: 6.5, h: 3.9, floor: 'tile', ceiling: 'tin_roof', walls0: 'tile',
      walls: [{ mat: 'glass', area: 2 * 1.2 * 1.4 }, { mat: 'open', area: 1.2 * 2.1 }, { mat: 'plaster', area: 26 }, { mat: 'open', area: 8 * 0.5 }],   // the windows, the door, the plaster over the tiles, the vents under the eaves
      extra: [{ mat: 'furniture', area: 5, on: 'tile' }, { mat: 'water', area: 2, on: 'tile' }, { mat: 'people', area: 3, on: 'tile' }] } },
  // ---- room pack P7, works (research/open-world/objects/pack-p7-works.md): one space per kind at its middle size
  { name: 'garage_bay', target: [0.6, 1.5], ref: 'a depot bay open on its shutter front: bare concrete and steel, a vehicle or two filling it',
    room: { w: 9.5, d: 10, h: 5.0, floor: 'concrete', ceiling: 'tin_roof', walls0: 'plaster',
      walls: [{ mat: 'open', area: 9.1 * 4.2 }, { mat: 'glass', area: 1.2 * 1.5 }, { mat: 'open', area: 10 * 0.6 }],   // the shutter, the vents under the eaves
      extra: [{ mat: 'furniture', area: 30, on: 'concrete' }, { mat: 'people', area: 2, on: 'concrete' }] } },   // the vehicles' flanks and the bench
  { name: 'control_room', target: [0.4, 0.9], ref: 'a small control room: panels down one wall, a desk, a softboard ceiling over a lino floor (absorption tables)',
    room: { w: 5.5, d: 5, h: 3.4, floor: 'terrazzo', ceiling: 'softboard', walls0: 'plaster',
      walls: [{ mat: 'glass', area: 1.5 * 1.9 * 1.5 }, { mat: 'open', area: 1.0 * 2.1 }],
      extra: [{ mat: 'furniture', area: 8, on: 'terrazzo' }, { mat: 'shelves', area: 6, on: 'terrazzo' }, { mat: 'people', area: 2, on: 'terrazzo' }, { mat: 'curtain', area: 4, on: 'terrazzo' }] } },
  { name: 'plant_room', target: [1.2, 3.0], ref: 'a pump house: concrete everywhere, pumps and pipes, nothing soft; untreated plant rooms ring for 2-3 s (absorption tables)',
    room: { w: 7, d: 5.5, h: 4.0, floor: 'concrete', ceiling: 'concrete', walls0: 'plaster',
      walls: [{ mat: 'glass', area: 1.2 * 1.2 }, { mat: 'open', area: 1.2 * 2.1 }, { mat: 'open', area: 7 * 0.4 }],   // the louvres for the pumps' air
      extra: [{ mat: 'furniture', area: 12, on: 'concrete' }] } },
  { name: 'machine_hall', target: [0.6, 1.4], ref: 'a telephone exchange hall: rows of racks break the sound up, a hard floor (absorption tables)',
    room: { w: 11, d: 8, h: 3.9, floor: 'terrazzo', ceiling: 'plaster', walls0: 'plaster',
      walls: [{ mat: 'glass', area: 1.5 * 1.9 * 3 }, { mat: 'open', area: 1.2 * 2.1 }],
      extra: [{ mat: 'shelves', area: 50, on: 'terrazzo' }, { mat: 'furniture', area: 4, on: 'terrazzo' }, { mat: 'perforated', area: 20, on: 'terrazzo' }] } },   // the racks, both faces; a strip of acoustic tile over the desk end
  { name: 'platform', target: [0.3, 1.0], ref: 'a platform shed open to the track: the sound leaves through the open side and the ends',
    room: { w: 13, d: 5.75, h: 4.5, floor: 'concrete', ceiling: 'tin_roof', walls0: 'plaster',
      walls: [{ mat: 'open', area: 12.6 * 3.0 }, { mat: 'open', area: 5.75 * 2.0 * 2 }],   // the track side, and both open ends
      extra: [{ mat: 'furniture', area: 6, on: 'concrete' }, { mat: 'people', area: 10, on: 'concrete' }] } },
  { name: 'weighbridge', target: [0.3, 0.8], ref: 'a small cabin by the weighbridge: a desk, a rack of slips, a window on the bridge',
    room: { w: 3.75, d: 3.5, h: 3.2, floor: 'concrete', ceiling: 'softboard', walls0: 'plaster',
      walls: [{ mat: 'glass', area: 1.2 * 1.5 * 1.5 }, { mat: 'open', area: 0.9 * 2.1 }],
      extra: [{ mat: 'furniture', area: 3, on: 'concrete' }, { mat: 'shelves', area: 2, on: 'concrete' }, { mat: 'people', area: 1, on: 'concrete' }] } },
  // ---- room pack P8, play (research/open-world/objects/pack-p8-play.md): one space per kind at its middle size
  { name: 'sports_hall', target: [1.2, 2.2], ref: 'a school or club sports hall: hard walls, a wooden floor, a high roof; halls run 1.5-2 s untreated (absorption tables)',
    room: { w: 15, d: 21.5, h: 8, floor: 'wood_floor', ceiling: 'tin_roof', walls0: 'plaster',
      walls: [{ mat: 'glass', area: 1.5 * 1.9 * 3 }, { mat: 'open', area: 1.2 * 2.1 }, { mat: 'perforated', area: 220 }],   // acoustic board on the upper walls, as sports halls are built now
      extra: [{ mat: 'people', area: 10, on: 'wood_floor' }, { mat: 'furniture', area: 4, on: 'wood_floor' }] } },
  { name: 'gym', target: [0.5, 1.1], ref: 'a small gym: rubber mats, a mirror wall, equipment (absorption tables)',
    room: { w: 8, d: 6.5, h: 3.7, floor: 'concrete', ceiling: 'softboard', walls0: 'plaster',
      walls: [{ mat: 'glass', area: 1.5 * 1.9 * 1.5 + 4 }, { mat: 'open', area: 1.0 * 2.1 }],   // the windows and the mirror
      extra: [{ mat: 'carpet', area: 8, on: 'concrete' }, { mat: 'furniture', area: 8, on: 'concrete' }, { mat: 'people', area: 3, on: 'concrete' }] } },   // the mats (as carpet)
  { name: 'pool', target: [1.5, 3.0], ref: 'an indoor pool: water and tile everywhere; natatoria run 2-3 s (absorption tables)',
    room: { w: 15, d: 23, h: 6, floor: 'tile', ceiling: 'plaster', walls0: 'tile',
      walls: [{ mat: 'glass', area: 1.5 * 1.9 * 3 }, { mat: 'open', area: 1.2 * 2.1 }, { mat: 'perforated', area: 170 }],   // the pool hall's acoustic ceiling panels
      extra: [{ mat: 'water', area: 170, on: 'tile' }, { mat: 'people', area: 8, on: 'tile' }] } },
  { name: 'changing_room', target: [0.5, 1.3], ref: 'a tiled changing room: tile, steel lockers, wet benches (absorption tables)',
    room: { w: 5.5, d: 5, h: 3.2, floor: 'tile', ceiling: 'plaster', walls0: 'tile',
      walls: [{ mat: 'glass', area: 1.2 * 0.6 }, { mat: 'open', area: 1.0 * 2.1 }, { mat: 'perforated', area: 9 }],
      extra: [{ mat: 'furniture', area: 6, on: 'tile' }, { mat: 'cloth_light', area: 3, on: 'tile' }, { mat: 'people', area: 2, on: 'tile' }] } },
  { name: 'auditorium', target: [0.9, 1.6], ref: 'a town auditorium or cinema: upholstered seats, curtains, a stage (NRC CBD-92: speech and drama 0.9-1.4 s)',
    room: { w: 15, d: 20, h: 7, floor: 'terrazzo', ceiling: 'plaster', walls0: 'plaster',
      walls: [{ mat: 'open', area: 1.5 * 2.1 * 2 }, { mat: 'curtain', area: 70 }, { mat: 'wood_panel', area: 30 }, { mat: 'perforated', area: 60 }],
      extra: [{ mat: 'seats_empty', area: 200, on: 'terrazzo' }] } },   // the house, empty: the worst case
  { name: 'projection_room', target: [0.3, 0.8], ref: 'a small projection box: hard walls, the machines and the cans',
    room: { w: 4, d: 3.25, h: 3.2, floor: 'concrete', ceiling: 'plaster', walls0: 'plaster',
      walls: [{ mat: 'open', area: 0.9 * 2.1 }, { mat: 'glass', area: 0.4 * 0.3 * 2 }, { mat: 'perforated', area: 8 }],   // the ports; the box is lined against the machines' noise
      extra: [{ mat: 'furniture', area: 3, on: 'concrete' }, { mat: 'shelves', area: 2, on: 'concrete' }] } },
  { name: 'pavilion', target: [0.3, 0.9], ref: 'a cricket pavilion open on its field side: the sound leaves through the front',
    room: { w: 11, d: 5, h: 3.7, floor: 'concrete', ceiling: 'tin_roof', walls0: 'plaster',
      walls: [{ mat: 'open', area: 10.6 * 2.6 }],
      extra: [{ mat: 'furniture', area: 5, on: 'concrete' }, { mat: 'people', area: 8, on: 'concrete' }] } },
  { name: 'kiosk', target: [0.2, 0.7], ref: 'a ticket or snack booth open on its front',
    room: { w: 3, d: 3, h: 3.1, floor: 'concrete', ceiling: 'plaster', walls0: 'plaster',
      walls: [{ mat: 'open', area: 2.6 * 2.4 }],
      extra: [{ mat: 'furniture', area: 2, on: 'concrete' }, { mat: 'people', area: 1, on: 'concrete' }] } },
  { name: 'glasshouse', target: [0.6, 1.6], ref: 'a park glasshouse: glass all round over soil and pots, plants breaking the sound up (absorption tables)',
    room: { w: 9, d: 7, h: 4.1, floor: 'concrete', ceiling: 'glass', walls0: 'glass',
      walls: [{ mat: 'open', area: 1.2 * 2.1 }, { mat: 'open', area: 9 * 0.4 }],   // the door and the roof vents
      extra: [{ mat: 'soil', area: 10, on: 'concrete' }, { mat: 'grass', area: 12, on: 'concrete' }, { mat: 'furniture', area: 6, on: 'concrete' }] } },   // the soil of the pots; the leaves (as grass)
  { name: 'bandstand', target: [0.2, 0.8], ref: 'a park bandstand open on its front and sides above the rail',
    room: { w: 7.5, d: 7.5, h: 4.0, floor: 'terrazzo', ceiling: 'tin_roof', walls0: 'plaster',
      walls: [{ mat: 'open', area: 7.1 * 3.0 }, { mat: 'open', area: 7.5 * 2.0 * 2 }],
      extra: [{ mat: 'people', area: 6, on: 'terrazzo' }, { mat: 'furniture', area: 3, on: 'terrazzo' }] } },
  // ---- lots (the defaults; lot interiors are solved from their own size by roomFor())
  // Korean apartments (2015): furnished living rooms 0.48 s, bedrooms 0.44 s, unfurnished 1.11 s; ISO's 0.5 s. A
  // town home with a cement or mosaic floor and fewer soft things sits between furnished and bare.
  { name: 'home', target: [0.4, 0.8], ref: 'furnished 0.44-0.48 s, unfurnished 1.11 s (Korean apartments, 2015)',
    room: { w: 4, d: 4, h: 3, floor: 'cement', ceiling: 'plaster', walls0: 'plaster',
      walls: [{ mat: 'curtain', area: 2 * 2.2 }, { mat: 'glass', area: 0.6 }, { mat: 'cloth_light', area: 4 }],   // two curtained windows, clothes on hooks
      extra: [{ mat: 'upholstered', area: 2 * 1.8 + 1.8 + 1.2, on: 'cement' }, { mat: 'furniture', area: 4, on: 'cement' }, { mat: 'floor_rug', area: 4, on: 'cement' }] } },
  { name: 'shop', target: [0.5, 0.9], ref: 'small shops: goods on shelves absorb',
    room: { w: 4.5, d: 8, h: 3.5, floor: 'tile', ceiling: 'plaster', walls0: 'plaster',
      walls: [{ mat: 'open', area: 3 * 2.6 }], extra: [{ mat: 'shelves', area: 36, on: 'tile' }, { mat: 'jute', area: 6, on: 'tile' }] } },
  // ---- open spaces: the image series off the facades, the tail from the street's own Eyring estimate
  { name: 'alley', target: [0.3, 1.2], echoMs: 2 * 3 / 343 * 1000, ref: 'two walls 3 m apart: flutter every 17 ms', open: { left: 1.5, right: 1.5, height: 8, wall: 'plaster', ground: 'cement', length: 30 } },
  { name: 'lane', target: [0.3, 1.4], echoMs: 2 * 6 / 343 * 1000, ref: 'houses 6 m apart: a flutter every 35 ms', open: { left: 3, right: 3, height: 7, wall: 'plaster', ground: 'asphalt', length: 30 } },
  { name: 'main_street', target: [0.4, 1.6], echoMs: 2 * 9 / 343 * 1000, ref: 'facades 18 m apart: a 52 ms slap', open: { left: 9, right: 9, height: 10, wall: 'plaster', ground: 'asphalt', length: 40 } },
  { name: 'square', target: [0.12, 0.5], echoMs: 2 * 60 / 343 * 1000, ref: 'the hall front 60 m off: an echo at 0.35 s', open: { left: Infinity, right: 60, height: 16, wall: 'concrete', ground: 'paving' } },
  { name: 'fields', target: [0.1, 0.2], echoMs: 0, ref: 'open ground: only the ground bounce', open: { left: Infinity, right: Infinity, height: 0, wall: 'plaster', ground: 'grass' } },
];
export const SPACE = Object.fromEntries(SPACES.map(s => [s.name, s]));

// a lot's interior room, from its own size and what it holds (the interior builder knows both)
// plan 21 C4: a kit room's kind picks its own room (counter_hall, ward, lockup ...; a kit's name for it through
// roomtone.js's aliases, so consult and consult_room are one), else a home; the stair core sounds as a corridor
const STAIR = 'school_corridor';
export function roomBase(kind) {
  if (kind === 'stair') return SPACE[STAIR];
  if (SPACE[kind]?.room) return SPACE[kind];
  const k = kindOf(kind); return k ? SPACES.find(s => s.room && (kindOf(s.name) || kindOf(SPACE_KIND[s.name])) === k) || null : null;
}
export function roomFor(kind, w, d, h = 3) {
  const base = (kind === 'shop' || kind === 'home' ? SPACE[kind] : roomBase(kind) || SPACE.home).room, k = (w * d) / (base.w * base.d);
  return { ...base, w, d, h, walls: base.walls?.map(p => ({ ...p, area: p.area * Math.sqrt(k) })), extra: base.extra?.map(e => ({ ...e, area: e.area * k })) };
}

// ---- what the room bus loads (src/spatial.js setRoom): a space -> its impulse without the direct sound (the dry path
// already carries that), and how loud its reverb sits under a source a metre off.
// Rooms: Infinite's DesignImpulse from the solved room, pink-normalised (Infinite's BuildSet), then the wet level from
// the critical distance rc = 0.057 sqrt(V / RT): the reverberant field equals the direct sound at rc, so at 1 m the
// reverb stands 1 / rc to the direct. Perceived, not raw: (1 / rc)^0.6 x 0.5, so a small live room is clearly wetter
// than the hall without drowning a voice. Open spaces: the facades' images at their own physical level.
const stripDirect = (l, r) => { l[0] = l[1] = r[0] = r[1] = 0; };
// cut the tail where the decay is 60 dB down (inaudible under the dry sound), with a 20 ms fade: a shorter convolver
// costs the audio thread less (pillar 12; tests/acoustics-perf.mjs)
export function trimTail(l, r, sr) {
  let tot = 0; for (let i = 0; i < l.length; i++) tot += l[i] * l[i] + r[i] * r[i];
  let acc = 0, end = l.length; for (let i = l.length - 1; i >= 0; i--) { acc += l[i] * l[i] + r[i] * r[i]; if (acc > tot * 1e-6) { end = i + 1; break; } }
  const f = Math.round(0.02 * sr), n = Math.min(l.length, end + f);
  for (let i = end; i < n; i++) { const g = 1 - (i - end) / f; l[i] *= g; r[i] *= g; }
  return [l.slice(0, n), r.slice(0, n)];
}
export function roomWet(V, rt) { const rc = 0.057 * Math.sqrt(V / Math.max(0.1, rt)); return Math.min(0.8, Math.max(0.1, 0.5 * Math.pow(1 / rc, 0.6))); }
export function impulseFor(sp, sr) {
  if (sp.open) {
    const o = designOpen(sp.open, sr); stripDirect(o.left, o.right); [o.left, o.right] = trimTail(o.left, o.right, sr);
    return { left: o.left, right: o.right, rt: Math.max(0.12, openRT(sp.open)), wet: 1 };
  }
  const s = solveRoom(sp.room), ir = designImpulse(roomDesign(sp.room, s), sr);
  stripDirect(ir.left, ir.right);
  const k = pinkScale(ir.left, ir.right, sr); for (let i = 0; i < ir.left.length; i++) { ir.left[i] *= k; ir.right[i] *= k; }
  [ir.left, ir.right] = trimTail(ir.left, ir.right, sr);
  return { left: ir.left, right: ir.right, rt: s.rtMid, wet: roomWet(s.V, s.rtMid) };
}
