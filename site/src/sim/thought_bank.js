// Zero-LLM Offline Compositional Thought Bank (MASTER-PLAN.md 2g; 07-social-life.md §8.8).
// Keyed by (archetype, emotion_27, worst_motive, place, recent_memory, econ_stress)
// with an anti-repeat ring buffer so consecutive thoughts never repeat.
import { hashSeed } from './rng.js';

const EMO_27 = {
  neutral:                ['steady head right now', 'taking the hour as it comes', 'nothing pulling too hard'],
  calm:                   ['breath is even and slow', 'everything feels quiet right now', 'no rush in the air'],
  curious:                ['noticing small details I missed', 'something here wants exploring', 'leaning into the next thread'],
  delighted:              ['there is a real spark in this', 'feeling unexpectedly light', 'warmth in the small things'],
  uneasy:                 ['something feels slightly off', 'mind is checking the corners', 'hard to settle completely'],
  dazed:                  ['head feels a bit foggy', 'moving on half-power right now', 'edges of the hour are soft'],
  given_up:               ['running on empty right now', 'hard to care about the next step', 'just letting the minutes pass'],
  sleep:                  ['drifting under', 'eyes are shut, world is far'],
  alarm:                  ['heart jumped — stay alert', 'something startled the air', 'every sense just spiked'],
  content:                ['this pace feels right', 'nothing missing right now', 'quietly okay with today'],
  joyful:                 ['hard not to smile right now', 'brightest head I have had all day', 'everything feels vivid today'],
  absorbed:               ['locked in — do not lose the thread', 'time is disappearing into this', 'deep in the middle of it'],
  bored:                  ['same loop, need a shift', 'waiting for something to catch', 'restless in my own skin'],
  restless:               ['feet want to move somewhere open', 'cannot sit still right now', 'energy has nowhere to land'],
  anxious:                ['mind is running ahead of itself', 'chest feels a little tight', 'too many threads open at once'],
  frustrated:             ['friction everywhere right now', 'trying not to force it', 'hitting a wall — need a breath'],
  sad:                    ['everything feels a little heavier', 'quiet ache under the surface', 'slow, grey kind of hour'],
  lonely:                 ['could use another voice nearby', 'too quiet around here', 'missing the noise of other people'],
  proud:                  ['glad I followed through on that', 'that felt earned', 'good to finish what I started'],
  relieved:               ['finally exhaling', 'weight just lifted a little', 'shoulders dropped an inch'],
  embarrassed:            ['wish I had handled that smoother', 'face feels warm — move on', 'replay that less, breathe more'],
  drowsy:                 ['eyelids are pulling down', 'running on fumes', 'thoughts are getting fuzzy'],
  awe:                    ['vastness makes the small worries shrink', 'stopped in my tracks for a second', 'hard to take all of this in'],
  aesthetic_appreciation: ['the light and lines just clicked', 'something about the colour here', 'worth pausing just to look'],
  nostalgia:              ['reminds me of an older afternoon', 'funny how a place brings back a face', 'carrying a memory from way back'],
  amusement:              ['that was genuinely funny', 'still grinning at that', 'nice to be surprised in a good way'],
  triumph:                ['that landed better than expected', 'clean finish — feels good', 'carrying that win for a while'],
};

const ARCHETYPE_LENS = {
  worker:       ['still got shifts to balance', 'pacing myself for the week', 'keeping the hands busy'],
  shopkeeper:   ['watching the footfall out front', 'wondering who stops by today', 'keeping the counter tidy'],
  student:      ['notes are piling up a bit', 'trying to keep my head sharp', 'one more chapter after this'],
  college:      ['lectures and late hours blurring', 'figuring out what comes next', 'stretching the day'],
  school:       ['counting down to the bell', 'wondering who is out after class', 'too much sitting still'],
  retired:      ['no hurry, plenty of afternoon left', 'watching the street change pace', 'remembering how busy this corner used to be'],
  'night shift':['body clock is upside down', 'quiet while everyone else rushes', 'saving energy for tonight'],
  carer:        ['always listening with one ear', 'making sure everyone at home is fed', 'a small moment to myself'],
  looking:      ['checking every board and corner for work', 'trying to keep spirits up', 'staying ready if something opens'],
  wanderer:     ['no fixed route today', 'following whichever street looks interesting', 'collecting faces and corners'],
  artist:       ['looking for the right shape in the light', 'saving that detail for later', 'mind is sketching'],
  'small child':['everything looks tall from down here', 'looking for something to climb or chase'],
};

const MOTIVE_NEED = {
  energy:  ['need real sleep soon', 'legs are getting heavy', 'battery is running low'],
  hunger:  ['stomach is reminding me to eat', 'need proper food soon', 'could smell bread from a block away'],
  fun:     ['need something playful to break the routine', 'a bit of music would lift this', 'too serious today'],
  focus:   ['mind is scattering — need a quiet pause', 'attention is fraying', 'need to gather my thoughts'],
  hygiene: ['a wash would clear my head', 'feeling dusty — fresh water soon', 'need to clean up'],
  bladder: ['should find a bathroom soon', 'need a quick stop first'],
  social:  ['been on my own too long — say hello to someone', 'could use a real conversation', 'hope someone familiar walks by'],
};

const PLACE_SCENE = {
  home:    ['inside four familiar walls', 'in the quiet of home', 'around the flat'],
  street:  ['along the pavement', 'in the middle of the street', 'under the street lamps'],
  cafe:    ['by the café tables', 'with coffee in the air', 'watching the café door'],
  shop:    ['by the shop shelves', 'near the counter', 'checking the goods'],
  bench:   ['sitting on the bench', 'resting a minute on the wood', 'watching people pass the bench'],
  work:    ['at the workbench', 'in the middle of the shift', 'on the clock'],
  school:  ['in the courtyard', 'between classes', 'by the school gate'],
  beach:   ['by the water edge', 'listening to the waves', 'with salt in the air'],
  jungle:  ['under the canopy', 'along the worn earth path', 'in the green shade'],
  country: ['out on the open track', 'beyond the last houses', 'with wind over the grass'],
  room:    ['in the room', 'between the desk and window'],
  nature:  ['out in the open air', 'far from the walls'],
  city:    ['in the hum of the city', 'between the shopfronts'],
};

const ECON_STRESS_LINES = [
  'prices are biting harder this week',
  'counting every coin before spending',
  'wondering how rent and food will balance',
  'keeping an eye on what is left in the jar',
  'cannot afford a wasted trip today',
];

function memoryClause(recentMemory) {
  if (!recentMemory) return '';
  if (typeof recentMemory === 'string') return recentMemory;
  const { kind, act, place, valence } = recentMemory;
  if (kind === 'encounter' || act === 'greet' || act === 'chat') {
    return (valence ?? 0.5) >= 0.55
      ? 'still warmed by that conversation earlier'
      : 'still thinking over that awkward exchange';
  }
  if (act) {
    const cleanAct = String(act).replace(/_/g, ' ');
    return place ? `still carrying ${cleanAct} at the ${place}` : `still carrying ${cleanAct}`;
  }
  return '';
}

function pickFrom(arr, seed, salt) {
  if (!arr || !arr.length) return '';
  const h = hashSeed(seed >>> 0, salt);
  return arr[h % arr.length];
}

export function generateBankThought({
  archetype = 'worker',
  emotion_27 = 'neutral',
  worst_motive = 'social',
  place = 'street',
  recent_memory = null,
  econ_stress = 0,
  seed = 1,
  step = 0,
} = {}, avoidRing = null) {
  const avoidSet = new Set(Array.isArray(avoidRing) ? avoidRing : []);

  const emoPool = EMO_27[emotion_27] || EMO_27.neutral;
  const archPool = ARCHETYPE_LENS[archetype] || ARCHETYPE_LENS.worker;
  const motivePool = MOTIVE_NEED[worst_motive] || MOTIVE_NEED.social;
  const placePool = PLACE_SCENE[place] || PLACE_SCENE.street;
  const mem = memoryClause(recent_memory);

  const candidates = [];
  const baseSeed = hashSeed(seed >>> 0, step, archetype, emotion_27, worst_motive, place);

  // Build several distinct compositional variants so the anti-repeat ring always finds a fresh line
  for (let v = 0; v < 8; v++) {
    const s = hashSeed(baseSeed, 'v', v);
    const emo = pickFrom(emoPool, s, 'emo');
    const arch = pickFrom(archPool, s, 'arch');
    const mot = pickFrom(motivePool, s, 'mot');
    const plc = pickFrom(placePool, s, 'plc');
    const econ = econ_stress > 0.45 ? pickFrom(ECON_STRESS_LINES, s, 'econ') : '';

    let line;
    switch (v % 5) {
      case 0:
        line = econ ? `${emo} ${plc} — ${econ}.` : `${emo} ${plc}.`;
        break;
      case 1:
        line = mem ? `${mem}; ${emo}.` : `${mot} — ${emo}.`;
        break;
      case 2:
        line = `${arch}, ${plc}; ${mot}.`;
        break;
      case 3:
        line = econ ? `${econ}; ${mot}.` : `${emo} — ${arch}.`;
        break;
      default:
        line = mem ? `${plc}, ${mem}.` : `${plc}, ${mot}.`;
        break;
    }
    line = line.charAt(0).toUpperCase() + line.slice(1);
    if (!avoidSet.has(line)) candidates.push(line);
  }

  // Fallback if all 8 collided with avoidRing: synthesize a guaranteed-fresh variant
  let chosen = candidates[0];
  if (!chosen) {
    const emo = emoPool[step % emoPool.length];
    const plc = placePool[(step + 1) % placePool.length];
    const mot = motivePool[(step + 2) % motivePool.length];
    chosen = `${emo.charAt(0).toUpperCase() + emo.slice(1)} (${plc}) — ${mot}.`;
  }

  if (Array.isArray(avoidRing)) {
    avoidRing.push(chosen);
    while (avoidRing.length > 16) avoidRing.shift();
  }
  return chosen;
}

export function makeThoughtBank({ ringSize = 16 } = {}) {
  const ring = [];
  return {
    ring,
    generate(ctx) {
      const text = generateBankThought(ctx, ring);
      while (ring.length > ringSize) ring.shift();
      return text;
    },
    clear() { ring.length = 0; },
  };
}
