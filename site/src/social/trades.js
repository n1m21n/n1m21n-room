// Work r1 (owner 2026-12-10: "which system does the jobs ... and do they have their own places"): one catalogue for the
// town's two job lists. The life list (kit.js OCCUPATIONS: who trains for what, what it pays) and the building list
// (occupancy.js STAFF: the posts a clinic, a post office, a station has) meet here: every post names the life trade
// that holds it. A post is filled by the town's people of that trade (agents/work.js postsOf), never by dice.
// A post whose trade the life list does not hold yet (a priest) is held by anyone free; it is listed, not invented.
// [T: the trade each post maps to is the life trade whose work it is]
export const POSTS = {
  librarian: 'teacher', clerk: 'clerk', 'office helper': 'labourer', attendant: 'staff',
  teacher: 'teacher', 'front desk': 'clerk', doctor: 'doctor', dispenser: 'nurse',
  nurse: 'nurse', 'lab tech': 'nurse', 'orderly': 'staff', cook: 'cook',
  assistant: 'staff', vet: 'doctor', helper: 'labourer', constable: 'police',
  'station officer': 'police', writer: 'clerk', judge: 'lawyer', guard: 'guard',
  officer: 'accountant', lineman: 'electrician', postmaster: 'clerk', 'counter clerk': 'clerk',
  sorter: 'clerk', postman: 'staff', manager: 'accountant', cashier: 'clerk',
  secretary: 'clerk', staff: 'clerk', 'lift attendant': 'staff', operator: 'clerk',
  warden: 'staff', worker: 'domestic', headmaster: 'teacher', principal: 'teacher',
  lecturer: 'teacher', instructor: 'teacher', caretaker: 'guard', projectionist: 'electrician',
  usher: 'staff', coach: 'teacher', lifeguard: 'guard', fireman: 'police',
  mechanic: 'mechanic', driver: 'driver', controller: 'clerk', porter: 'labourer',
  trader: 'vendor', butcher: 'vendor', fisher: 'vendor', auctioneer: 'sales',
  ragpicker: 'labourer', 'scrap dealer': 'vendor', 'booking clerk': 'clerk', enquiry: 'clerk',
  conductor: 'staff', 'station master': 'clerk', signalman: 'mechanic', TC: 'clerk',
  boatwright: 'mechanic', owner: 'owner', family: 'owner', chemist: 'nurse',
  waiter: 'staff', priest: [null, '2636'], launderer: 'domestic', gardener: 'domestic',
  groundsman: 'labourer', sweeper: 'labourer', performer: 'artist',
};
export const tradeOfPost = role => POSTS[role] ?? null;
// the trades the life list holds that no building in town employs: they work in homes, on the street, or out of town
export const STREET_TRADES = new Set(['labourer', 'domestic', 'vendor', 'driver', 'tailor', 'mechanic', 'electrician', 'sales']);
