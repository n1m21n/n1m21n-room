// S6 (research/open-world/19-building-programme.md section 5, pillar 5): how a building's rooms sound.
//   1. a room tone per room kind: a looping bed on the room bus (src/open/audio.js rec, 'in' bus), named
//      space_<kind> in public/media/amb/places.json (written from KINDS by tools/roomtone/places.mjs). The beds are
//      made with Infinite (tools/roomtone/*.field, build.py).
//   2. foley per use verb (userData.use kinds: sit lie read buy pay post pray wash watch work ring call): a take from
//      the Kenney CC0 set (media/sfx) and / or an Infinite one-shot (media/foley, tools/roomtone/build_foley.py), put
//      where the use point is through a spatial source (src/spatial.js), so it sits in the room's reverb.
//   3. a crowd murmur that follows how many people are in the room: crowd.mp3 (CC0) on the 'in' bus and the room
//      bus, its level 1 - e^(-n / 12) scaled by the kind's murmur; one to three people give only a cough, a page, a
//      shuffle now and then. The count comes from setCrowdSource(fn) (S5's occupancy); until then ?crowd=N or a test.
// Sounds: Infinite, by Naman Soni (n1m21n), https://infinitedevices.org; Kenney (CC0); crowd.mp3 (CC0, Freesound).

// tone: the Infinite bed (public/media/amb/<tone>.mp3, or an existing pool); g: its level; walls: how much of the
// street the room keeps out (places.json walls); murmur: how much a full room murmurs (0 a hush, 1 a counter hall)
const T = (tone, g, walls, murmur) => ({ tone: Array.isArray(tone) ? tone : [tone], g, walls, murmur });
export const KINDS = {
  // P1 public
  counter_hall: T('room_fans', 0.5, 0.85, 1), office: T('room_office', 0.5, 0.9, 0.5), cabin: T('room_office', 0.45, 0.92, 0.3),
  records: T('room_hush', 0.5, 0.95, 0.1), waiting: T('room_fans', 0.4, 0.8, 0.8), toilet: T('room_wet', 0.5, 0.9, 0.1),
  store: T('room_hush', 0.4, 0.95, 0.05),
  // P2 learning
  classroom: T('room_school', 0.5, 0.9, 0.9), staff_room: T('room_office', 0.45, 0.9, 0.6), lab: T('room_clinic', 0.4, 0.9, 0.5),
  workshop: T('room_machine', 0.4, 0.8, 0.6), reading_room: T('room_hush', 0.55, 0.95, 0.15), stacks: T('room_hush', 0.5, 0.95, 0.1),
  creche: T('room_fans', 0.4, 0.9, 0.9),
  // P3 care
  consult: T('room_clinic', 0.45, 0.92, 0.3), ward: T('room_clinic', 0.5, 0.9, 0.4), pharmacy: T('room_clinic', 0.4, 0.85, 0.7),
  theatre: T('room_clinic', 0.5, 0.97, 0.2), dormitory: T('room_fans', 0.45, 0.9, 0.5), mess: T('room_kitchen', 0.25, 0.85, 1),
  kitchen: T('room_kitchen', 0.5, 0.85, 0.5),
  // P4 order
  cell: T('room_cell', 0.55, 0.95, 0.2), courtroom: T('room_fans', 0.45, 0.92, 0.6), chamber: T('room_office', 0.45, 0.95, 0.2),
  vault: T('room_hush', 0.45, 0.99, 0.05), guard_room: T('room_office', 0.45, 0.85, 0.4),
  // P5 trade (shop: shops.js has its own beds)
  grocery: T(['grocery_a', 'grocery_b'], 0.5, 0.85, 0.8),            // 35 Markets r1: a founded grocer's one room (towngen lotShopFrame)
  stall: T('room_shed', 0.3, 0.2, 1), shed: T('room_shed', 0.5, 0.5, 1), cold_room: T('room_machine', 0.4, 0.97, 0.1), auction: T('room_shed', 0.45, 0.4, 1),
  hotel_lobby: T('room_fans', 0.4, 0.85, 0.6), guest_room: T(['fan_a', 'fan_b'], 0.45, 0.9, 0.2), restaurant: T(['cafe_a', 'cafe_b'], 0.4, 0.8, 0.6),
  // P6 faith and rites (no bells or chant here: those are the building's events, S4)
  sanctum: T('room_hush', 0.45, 0.8, 0.3), prayer_hall: T('room_hush', 0.5, 0.8, 0.6), ablution: T('room_wet', 0.5, 0.7, 0.3),
  shared_kitchen: T('room_kitchen', 0.4, 0.6, 1), pyre_shelter: T('room_hush', 0.35, 0.3, 0.2), small_hall: T('room_hush', 0.45, 0.85, 0.4), washing_pens: T('room_wet', 0.4, 0.3, 0.5),
  // P7 works
  garage: T('room_shed', 0.45, 0.6, 0.4), control_room: T('room_relay', 0.5, 0.95, 0.3), plant_room: T('room_machine', 0.55, 0.95, 0.1),
  machine_hall: T('room_relay', 0.55, 0.95, 0.1), platform: T('room_shed', 0.35, 0.25, 0.9), weighbridge: T('room_shed', 0.3, 0.3, 0.2),
  // P8 play
  sports_hall: T('room_gym', 0.5, 0.85, 1), gym: T('room_gym', 0.45, 0.85, 0.6), pool: T('room_pool', 0.5, 0.8, 1),
  changing: T('room_wet', 0.45, 0.9, 0.4), auditorium: T('room_hall', 0.5, 1, 0.9), stage: T('room_hall', 0.45, 1, 0.3),
  projection: T('room_projector', 0.5, 0.95, 0.05), pavilion: T('room_shed', 0.3, 0.3, 0.8), kiosk: T('room_shed', 0.25, 0.2, 0.5), glasshouse: T('room_glasshouse', 0.5, 0.6, 0.3),
  bandstand: T('room_shed', 0.25, 0.2, 0.4),   // the open-fronted kinds keep the street in (walls 0.2-0.3), under a bed of their own
  // the joins between rooms
  lobby: T('room_fans', 0.35, 0.7, 0.8), foyer: T('room_hall', 0.3, 0.55, 0.8), corridor: T('room_fans', 0.3, 0.8, 0.4),
  stair: T('room_hush', 0.3, 0.8, 0.2), verandah: null,
};
// aliases a kit may use for the same kind
const ALIAS = { opd: 'counter_hall', counter: 'counter_hall', officer_cabin: 'cabin', records_room: 'records', waiting_room: 'waiting', toilet_block: 'toilet',
  book_stacks: 'stacks', sample_lab: 'lab', auction_floor: 'auction', consult_room: 'consult', operating_theatre: 'theatre', mess_hall: 'mess', big_kitchen: 'kitchen', lockup: 'cell',
  judge_chamber: 'chamber', armoury: 'vault', gatehouse: 'guard_room', garage_bay: 'garage', projection_room: 'projection', changing_room: 'changing', cutting_hall: 'ablution',
  hall: 'corridor', wash: 'ablution', music_room: 'classroom', dance_room: 'classroom', exchange: 'machine_hall' };
// the kinds a shop's room may be, for its acoustics (rooms.js solveBox: the shop's room, not a home's)
export const SHOP_KINDS = new Set(['shop', 'grocery']);
export const kindOf = k => (k && (KINDS[k] !== undefined ? k : ALIAS[k])) || null;
// the town hall's rooms, which name a space and no kind (src/world/kits/townhall.js)
export const SPACE_KIND = { hall_house: 'auditorium', hall_stage: 'stage', hall_foyer: 'foyer', school_practice: 'music_room', school_dance: 'dance_room',
  school_office: 'office', school_lobby: 'lobby', school_corridor: 'corridor', square: null };
export const roomKind = r => kindOf(r.kind) || SPACE_KIND[r.space] || null;

// the places.json rows these make: beds space_<kind> and walls <kind> (tools/roomtone/places.mjs writes them)
export function placesRows() {
  const beds = {}, walls = {};
  for (const [k, v] of Object.entries(KINDS)) if (v) { beds[`space_${k}`] = [{ pool: v.tone, g: v.g }]; walls[k] = v.walls; }
  return { beds, walls };
}

// ------------------------------------------------------------------------------------------------- foley
// a verb -> layers [set, name, gain, delay s]; set 'sfx' = media/sfx (Kenney), 'foley' = media/foley (Infinite),
// 'amb' = an event set in media/amb (the till). One of the alternatives (|) is picked each time.
export const FOLEY = {
  sit: [[['sfx', 'sit', 0.7], ['sfx', 'cloth', 0.35, 0.05]]],
  lie: [[['sfx', 'cloth', 0.6], ['sfx', 'creak', 0.35, 0.2]]],
  read: [[['sfx', 'page', 0.6]], [['sfx', 'book', 0.6]]],
  buy: [[['foley', 'coins', 0.7], ['sfx', 'place', 0.45, 0.35]]],
  pay: [[['foley', 'coins', 0.7], ['amb', 'till', 0.5, 0.5]]],
  post: [[['foley', 'flap', 0.8]]],
  pray: [[['foley', 'palms', 0.8]]],
  wash: [[['foley', 'tap', 0.7]]],
  watch: [[['sfx', 'cloth', 0.3]]],
  work: [[['foley', 'stamp', 0.8]], [['foley', 'typing', 0.7]]],
  ring: [[['foley', 'deskbell', 0.7]]],
  call: [[['foley', 'dial', 0.7], ['foley', 'ringback', 0.45, 0.9]]],
};
export const VERBS = Object.keys(FOLEY);
// what a small crowd does now and then (one to three people: no murmur, these)
const SPARSE = [['sfx', 'cloth', 0.25], ['sfx', 'page', 0.2], ['sfx', 'step', 0.2], ['sfx', 'creak', 0.15], ['sfx', 'card', 0.15]];

// ------------------------------------------------------------------------------------------------- the engine
// audio: makeAudio()'s object (its hooks() gives the graph once the user has started sound)
export function makeRoomTone(audio) {
  const takes = {}, loading = {}, rnd = (a, b) => a + Math.random() * (b - a);
  let H = null, crowd = null, spk = [], spkI = 0, sparseT = 3, countFn = null, lastN = 0, heard = [];
  const q = new URLSearchParams(location.search);
  if (q.has('crowd')) countFn = () => +q.get('crowd');

  async function loadSet(set) {
    if (loading[set]) return loading[set];
    return (loading[set] = (async () => {
      const base = set === 'sfx' ? '/media/sfx/' : '/media/foley/', counts = await (await fetch(base + (set === 'sfx' ? 'sfx.json' : 'foley.json'))).json();
      await Promise.all(Object.entries(counts).map(async ([n, k]) => {
        takes[`${set}:${n}`] = await Promise.all([...Array(k)].map(async (_, i) => H.ctx.decodeAudioData(await (await fetch(`${base}${n}_${i}.mp3`)).arrayBuffer())));
      }));
    })().catch(() => { delete loading[set]; }));
  }
  function ready() {
    if (H) return true;
    H = audio.hooks?.(); if (!H) return false;
    loadSet('sfx'); loadSet('foley');
    spk = Array.from({ length: 4 }, () => H.sp.source({ ref: 1.2, send: 1 }));     // foley voices, round robin
    return true;
  }
  // one take of a layer, into a spatial voice at p (or dry, at the hero, when p is null)
  function layer([set, name, gain, delay = 0], to) {
    const t = H.ctx.currentTime + delay;
    if (set === 'amb') return H.rec.play(name, gain, to);
    const b = takes[`${set}:${name}`]; if (!b?.length) return false;
    const src = H.ctx.createBufferSource(); src.buffer = b[(Math.random() * b.length) | 0]; src.playbackRate.value = rnd(0.95, 1.05);
    const g = H.ctx.createGain(); g.gain.value = gain; src.connect(g).connect(to); src.start(t);
    return true;
  }
  function voiceAt(p) {
    if (!p) return H.fxOut;
    const s = spk[spkI++ % spk.length]; s.at(p.x, p.y ?? 1, p.z); s.level = 1; return s.input;
  }
  // a use verb's foley at p ({x, y, z} world, or null at the hero); true if anything played
  function foley(verb, p = null) {
    if (!ready()) return false;
    const alts = FOLEY[verb]; if (!alts) return false;
    const to = voiceAt(p), ok = alts[(Math.random() * alts.length) | 0].map(l => layer(l, to)).some(Boolean);
    if (ok) { heard.push(verb); if (heard.length > 30) heard.shift(); }
    return ok;
  }
  // the murmur: crowd.mp3 looped, dry on the 'in' bus and into the room
  function murmur(level) {
    if (!crowd) {
      const b = H.rec.get('crowd'); if (!b) return;
      const src = H.ctx.createBufferSource(); src.buffer = b[0]; src.loop = true;
      const lp = H.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600;   // voices through a room, not on the mic
      const g = H.ctx.createGain(); g.gain.value = 0; const send = H.ctx.createGain(); send.gain.value = 0.6;
      src.connect(lp).connect(g); g.connect(H.inBus); g.connect(send).connect(H.roomIn); src.start(0, Math.random() * b[0].duration);
      crowd = { src, g, lp };
    }
    crowd.g.gain.setTargetAtTime(level, H.ctx.currentTime, 1.2);
  }
  const state = { kind: null, n: 0, level: 0 };
  return {
    foley, VERBS,
    // fn() -> people in the hero's room (S5: world/occupancy.js); null puts back the stub (?crowd=N, else 0)
    setCrowdSource(fn) { countFn = fn; },
    // per frame: dt, the room he is in ({ kind, space } or null), its people count if the caller knows it
    tick(dt, room) {
      const kind = room ? roomKind(room) : null, K = kind && KINDS[kind];
      const n = Math.max(0, Math.round(room?.count ?? (countFn ? countFn(room) || 0 : 0)));
      const full = K ? K.murmur * 0.5 * (n > 3 ? 1 - Math.exp(-n / 12) : 0) : 0;
      state.kind = kind; state.n = n; state.level = full; lastN = n;   // what the room would play, heard or not (a muted tab, a test)
      if (!ready()) return;
      murmur(full);
      // a few people: a cough of cloth, a page, a step, every few seconds (more people, more often; then the murmur covers it)
      if (K && n > 0 && (sparseT -= dt) < 0) {
        sparseT = rnd(3, 9) / Math.min(n, 6);
        const x = SPARSE[(Math.random() * SPARSE.length) | 0], b = room.min && room.max ? room : null;   // a roomsOf() entry: its world box
        const p = b ? { x: rnd(b.min.x, b.max.x), y: b.min.y + 1, z: rnd(b.min.z, b.max.z) } : null;
        layer([x[0], x[1], x[2] * (n > 6 ? 0.5 : 1)], voiceAt(p));
      }
    },
    report() { return { ...state, level: +state.level.toFixed(3), gain: crowd ? +crowd.g.gain.value.toFixed(3) : 0, foley: heard.slice(-8), loaded: Object.keys(takes).length, voices: spk.length, lastN }; },
  };
}
