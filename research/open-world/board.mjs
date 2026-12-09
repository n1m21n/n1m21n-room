// The studio board (owner ask 2026-12-08): split the work the way a big open-world studio does, so nothing slips.
// sweep.mjs reads this file. Edit rows here; never edit TRACKER.md.
//
//   LANES      eleven crafts. Every tracker row gets one (by rule below, or by `lane` on the row).
//   MILESTONES first playable -> vertical slice -> alpha -> beta -> launch, each with "done when".
//   BUGS       every owner still or gate fail becomes a row: severity, lane, kind, the test that proves the fix.
//   GRID       who meets what: every pair is tested, part, failing or untested. A blank cell is a miss waiting.
//   MOVES      every move he makes: none, maths (keyed by hand in clips.js / rig.js) or recorded (motion capture).
//   MAP        the town in squares (its 16 wards); each is walked on a checklist and gets stills.
//
// Status words match sweep.mjs: done, part, open, owner, stale, no.  Grid adds: untested (shown as open).

export const LANES = [
  ['world', 'World and buildings', /kit|building|lot|ward|town|street dress|sign|hoarding|tank|plant|river|ghat|road|facade|room|interior|wall paint|tile|door/i],
  ['anim', 'Characters and animation', /anim|pose|clip|rig|walk cycle|gait|climb|vault|crawl|swim|sit|hand|ik|face|head|body|mocap|motion|stride|stairs/i],
  ['vehicles', 'Vehicles and traffic', /traffic|car|bike|scooter|motorbike|bicycle|bus|lane|junction|overtake|drive|ride|rider|vehicle|parking|auto/i],
  ['physics', 'Physics and collision', /collid|solid|overlap|clip|push|knock|dent|damage|contact|fall|thrown|capsule|box world|crash|hit/i],
  ['life', 'People and life', /people|crowd|pedestrian|walker|animal|dog|cat|bird|monkey|cow|life|routine|errand|queue|shop|vendor/i],
  ['play', 'Gameplay and errands', /errand|buy|pay|money|inventory|satchel|eat|use verb|phone|call|mission|task/i],
  ['look', 'Look and light', /light|grade|look|sky|fog|weather|rain|dusk|morning|night|shadow|texture|material|colour|color|pop-in|lod/i],
  ['audio', 'Audio', /audio|sound|music|sfx|acoustic|horn|voice|jukebox/i],
  ['ui', 'Screen and controls', /hud|ui|touch|control|map|menu|settings|hint|button|ipad|phone screen|keyboard/i],
  ['tech', 'Speed and tech', /speed|fps|frame|p95|memory|load|boot|build|perf|chunk|stream|cost/i],
  ['qa', 'Testing and bugs', /gate|test|flake|sweep|audit|check/i],
];
export const laneOf = (row, hint = '') => {
  if (row.lane) return row.lane;
  const s = `${hint} ${row.id} ${row.what}`;
  for (const [k, , re] of LANES) if (re.test(s)) return k;
  return 'world';
};

export const MILESTONES = [
  ['M1', 'First playable: walk, drive, ride the whole town; buildings to enter', 'done', 'plans 19 to 25'],
  ['M2', 'Vertical slice: one street at full quality. He is solid against everything on it (grid all pass), every move he makes there is recorded motion, it sounds right, it is dressed (D3), lit by the owner\'s Look pick, and holds frame rate on laptop and phone', 'open', 'grid + moves + map ward 1 + frames gate'],
  ['M3', 'Alpha: every lane has its features in; every grid cell tested; every ward walked once', 'open', 'grid, map'],
  ['M4', 'Beta: no new features, only fixes; 0 blocker and 0 major bugs; all gates pass two runs running', 'open', 'bugs, gates'],
  ['M5', 'Launch: owner plays every ward and signs off; deploy with the owner\'s OK', 'owner', 'owner'],
];

// severity: blocker (can't play or looks broken at a glance), major (owner notices in a minute), minor
export const BUGS = [
  ['B1', 'blocker', 'physics', 'collision', 'He walks through moving cars, bikes and parked two-wheelers (owner stills 12-08)', 'done', 'play/vehicles-solid walk: 0 of 6'],
  ['B2', 'major', 'physics', 'clipping', 'Crawling, his head and body go through walls (owner still 12-08)', 'done', 'play/vehicles-solid crawl: -0.22 m'],
  ['B3', 'major', 'anim', 'pose', 'Face down on the scooter and motorbike (owner 12-08)', 'done', 'play/vehicles-solid scooter-head: 1.2°'],
  ['B4', 'major', 'vehicles', 'collision', 'Traffic cars drive into each other at junctions and lane changes (owner 12-08)', 'done', 'play/vehicles-solid traffic: 0 in 18,647 pairs'],
  ['B5', 'major', 'anim', 'feel', 'Moves look awkward and unlike real life: all are keyed by hand, none recorded', 'owner', 'needs the owner\'s yes on a CC0 motion-capture pack'],
  ['B6', 'major', 'anim', 'missing', 'No sprint: Shift runs, nothing faster', 'open', 'none yet'],
  ['B7', 'minor', 'ui', 'missing', 'No on-screen hint when a wall can be climbed or vaulted', 'open', 'none yet'],
  ['B8', 'major', 'anim', 'stairs', 'Stairs gate fails one check and warns on 17', 'open', 'play/stairs'],
  ['B9', 'major', 'tech', 'speed', 'Laptop frame time over the bar at the door, in the room and driving (p95)', 'open', 'play/frames'],
  ['B10', 'minor', 'anim', 'pose', 'Car seats: 10 warns on hands, feet and head while seated or driving', 'part', 'play/seats'],
  ['B11', 'minor', 'qa', 'test only', 'rideHere in tests can place him inside a parked car', 'open', 'none yet'],
  ['B12', 'major', 'world', 'roads', 'Drivers cannot reach most streets: 191 of 196 cross roads and 64 of 68 local roads stop 6-22 m short of the network (plan 31 T4)', 'open', 'lab crowded / routes.js joined'],
  ['B14', 'minor', 'vehicles', 'flow', 'light@k now run on 6 draws of the traffic dice (worst draw per gate). Fixed by agent rules: HCM 4.1 s critical gap for reserved ways, turners across planned after those they cross, sneakers on amber/red, one signal timing per junction, first-come rounds at road ends with keep-clear. 10 draws x 4 junctions: 30/40 → 39/40; the miss is J1 d6 flow 0.54 (steady congestion at the road 7 stub, not a seize-up)', 'done', 'lab light@1-4'],

  ['B15', 'major', 'vehicles', 'traffic mix', 'Traffic drove cars no household owned, and the game town was empty (TOWN made after setTownWorld). Now households buy vehicles on instalments from income (social/travel.js) and the roads carry only those: two-wheeler 78%, cycle 15%, car 0% (NHTS urban car 5.7%). Left: cars need household trips beyond the commute; light@1/@4 discharge now just under the bar (1077, 1034 of 1080) as scooters queue single file instead of two or three abreast', 'part', 'tests/vehicles.mjs'],
  ['B13', 'minor', 'vehicles', 'flow', 'Junction 3 (a T): forced turners wait on a full exit lane, flow sags (light@3); junction 1 one car waits 61.5 s vs 60', 'open', 'lab light@1, light@3'],
];

// GRID[actor][thing] = [status, gate]. untested = nobody has checked it: the next miss lives here.
export const ACTORS = ['walk / run', 'crawl', 'climb / vault', 'fall / thrown', 'ride (two-wheeler)', 'drive (car)', 'traffic'];
export const THINGS = ['walls', 'street props', 'parked cars', 'moving cars', 'two-wheelers', 'people', 'stairs', 'water', 'doors'];
const u = ['untested', ''];
export const GRID = {
  'walk / run':         { walls: ['part', 'street solids; no gate walks every wall kind'], 'street props': u, 'parked cars': ['done', 'vehicles-solid'], 'moving cars': ['done', 'vehicles-solid'], 'two-wheelers': ['done', 'vehicles-solid'], people: u, stairs: ['open', 'stairs: 1 fail'], water: u, doors: ['part', 'hud shut-door'] },
  'crawl':                { walls: ['done', 'vehicles-solid'], 'street props': u, 'parked cars': ['part', 'same check as walk'], 'moving cars': ['part', 'same check as walk'], 'two-wheelers': ['part', 'same check as walk'], people: u, stairs: u, water: u, doors: u },
  'climb / vault':      { walls: ['done', 'climb'], 'street props': u, 'parked cars': u, 'moving cars': ['no', ''], 'two-wheelers': ['no', ''], people: ['no', ''], stairs: ['no', ''], water: ['no', ''], doors: ['no', ''] },
  'fall / thrown':      { walls: ['done', 'falls bicycle>wall'], 'street props': u, 'parked cars': u, 'moving cars': ['part', 'falls-c car>rider: 3 warns'], 'two-wheelers': ['done', 'falls'], people: u, stairs: u, water: u, doors: ['no', ''] },
  'ride (two-wheeler)': { walls: ['done', 'ride-walls'], 'street props': u, 'parked cars': u, 'moving cars': ['part', 'falls-c'], 'two-wheelers': u, people: u, stairs: ['no', ''], water: u, doors: ['no', ''] },
  'drive (car)':        { walls: ['done', 'damage'], 'street props': ['part', 'contact car>bin: 2 warns'], 'parked cars': ['done', 'contact sedan>back'], 'moving cars': u, 'two-wheelers': ['done', 'contact car>two'], people: u, stairs: ['no', ''], water: u, doors: ['no', ''] },
  'traffic':              { walls: u, 'street props': u, 'parked cars': u, 'moving cars': ['done', 'vehicles-solid'], 'two-wheelers': ['done', 'vehicles-solid'], people: ['part', 'life-solids'], stairs: ['no', ''], water: ['no', ''], doors: ['no', ''] },
};

// state: none | maths (keyed by hand) | recorded (motion capture). Bar for the vertical slice: recorded, or maths the owner signs.
export const MOVES = [
  ['idle', 'Stand, breathe, shift weight', 'maths', ''],
  ['walk', 'Walk', 'maths', 'stairs, riders'],
  ['run', 'Run (Shift)', 'maths', 'stairs'],
  ['sprint', 'Sprint, faster than run', 'none', ''],
  ['turn', 'Turn on the spot, start and stop steps', 'none', ''],
  ['jump', 'Jump', 'none', ''],
  ['crawl', 'Crawl', 'maths', 'vehicles-solid'],
  ['climb', 'Climb up a ledge 0.45 to 2.1 m', 'maths', 'climb'],
  ['vault', 'Vault a low thin wall', 'maths', 'climb'],
  ['drop', 'Drop and land', 'maths', 'falls'],
  ['fall', 'Thrown off a bike or hit by a car', 'maths', 'falls, falls-c'],
  ['getup', 'Get up after a fall', 'maths', 'falls'],
  ['stumble', 'Stumble when bumped', 'none', ''],
  ['stairs', 'Walk and run on stairs', 'maths', 'stairs (1 fail)'],
  ['swim', 'Swim', 'maths', ''],
  ['sit', 'Sit on a seat', 'maths', 'seats'],
  ['car-in', 'Open door, get in and out of a car', 'maths', 'seats (warns)'],
  ['drive', 'Hands on the wheel, look round', 'maths', 'seats'],
  ['ride', 'Scooter and motorbike pose, lean', 'maths', 'riders, vehicles-solid'],
  ['pedal', 'Bicycle pedalling', 'maths', 'riders'],
  ['use', 'Buy, pay, call, open, post, pray, watch', 'maths', 'use-verbs'],
  ['door', 'Open a door with the hand', 'maths', 'hud'],
];

// One square per ward of makeTownPlan(1). Checklist per square: solid (walk into every kind of thing), moves (climb,
// vault, stairs), look (stills at morning, dusk, night), life (people, traffic, animals), sound. Status: open until walked.
export const MAP_CHECK = 'solid · moves · look (morning, dusk, night) · life · sound';
export const WALKED = {};   // ward n -> [status, note], e.g. 1: ['part', 'solid and look 12-09']
