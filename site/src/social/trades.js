// Work r1 (owner 2026-12-10: "which system does the jobs ... and do they have their own places"): one catalogue for the
// town's two job lists. The life list (kit.js OCCUPATIONS: who trains for what, what it pays) and the building list
// (occupancy.js STAFF: the posts a clinic, a post office, a station has) meet here: every post names the life trade
// that holds it and its NCO 2015 code (India's National Classification of Occupations, Ministry of Labour 2015: the
// 4-digit unit group). A post is filled by the town's people of that trade (agents/work.js postsOf), never by dice.
// A post whose trade the life list does not hold yet (a priest) is held by anyone free; it is listed, not invented.
// [S: NCO 2015 unit groups as published; the trade each post maps to is the nearest life trade by its NCO division]
export const POSTS = {
  librarian: ['teacher', '2622'], clerk: ['clerk', '4110'], peon: ['labourer', '9629'], attendant: ['staff', '9629'],
  teacher: ['teacher', '2341'], 'front desk': ['clerk', '4226'], doctor: ['doctor', '2211'], compounder: ['nurse', '3213'],
  nurse: ['nurse', '2221'], 'lab tech': ['nurse', '3212'], 'ward boy': ['staff', '5321'], cook: ['cook', '5120'],
  assistant: ['staff', '5329'], vet: ['doctor', '2250'], helper: ['labourer', '9629'], constable: ['police', '5412'],
  SHO: ['police', '5412'], writer: ['clerk', '4415'], judge: ['lawyer', '2612'], guard: ['guard', '5414'],
  officer: ['accountant', '2422'], lineman: ['electrician', '7413'], postmaster: ['clerk', '1349'], 'counter clerk': ['clerk', '4211'],
  sorter: ['clerk', '4412'], postman: ['staff', '4412'], manager: ['accountant', '1346'], cashier: ['clerk', '4211'],
  secretary: ['clerk', '3343'], staff: ['clerk', '4110'], liftman: ['staff', '9629'], operator: ['clerk', '4223'],
  warden: ['staff', '5151'], worker: ['domestic', '5311'], headmaster: ['teacher', '1345'], principal: ['teacher', '1345'],
  lecturer: ['teacher', '2310'], instructor: ['teacher', '2320'], caretaker: ['guard', '5153'], projectionist: ['electrician', '3521'],
  usher: ['staff', '9629'], coach: ['teacher', '3422'], lifeguard: ['guard', '5419'], fireman: ['police', '5411'],
  mechanic: ['mechanic', '7231'], driver: ['driver', '8322'], controller: ['clerk', '4323'], porter: ['labourer', '9333'],
  trader: ['vendor', '5221'], butcher: ['vendor', '7511'], fisher: ['vendor', '6222'], auctioneer: ['sales', '3339'],
  ragpicker: ['labourer', '9612'], kabadiwala: ['vendor', '9612'], 'booking clerk': ['clerk', '4221'], enquiry: ['clerk', '4225'],
  conductor: ['staff', '5112'], 'station master': ['clerk', '4323'], signalman: ['mechanic', '8312'], TC: ['clerk', '5112'],
  boatwright: ['mechanic', '7115'], owner: ['owner', '1420'], family: ['owner', '1420'], chemist: ['nurse', '2262'],
  waiter: ['staff', '5131'], priest: [null, '2636'], launderer: ['domestic', '9121'], gardener: ['domestic', '6113'],
  groundsman: ['labourer', '9214'], sweeper: ['labourer', '9613'], performer: ['artist', '2659'],
};
export const tradeOfPost = role => POSTS[role]?.[0] ?? null;
export const ncoOfPost = role => POSTS[role]?.[1] ?? null;
// the trades the life list holds that no building in town employs: they work in homes, on the street, or out of town
export const STREET_TRADES = new Set(['labourer', 'domestic', 'vendor', 'driver', 'tailor', 'mechanic', 'electrician', 'sales']);
