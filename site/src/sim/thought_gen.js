// Compositional, Anti-Repeat Algorithmic Thought Engine:
// Synthesizes fresh, grounded first-person thoughts from the full cognitive loop:
//   Global Workspace focus + Hippocampal sticky memory + Emotion + Societal Construct (era) +
//   Spatial zone (room / annex / gallery / endless nature / city) + Metacognitive conflict + Time of day.
// Accepts `avoid` (Set/Array of recent lines) so consecutive thoughts never repeat.

const ZONE_PHRASE = {
  room: 'in the room',
  foyer: 'in the hallway',
  bath: 'in the bathroom',
  kitchen: 'in the kitchen',
  gallery: 'in the gallery',
  nature: 'out in the endless nature world',
  city: 'out in the city',
};

const EMO_TONE = {
  calm: ['everything feels quiet right now', 'breath is steady', 'no rush in the air', 'mind finally settled'],
  content: ['this pace feels right', 'settled into the moment', 'nothing missing right now', 'quietly okay with today'],
  delighted: ['there is a real spark in this', 'feeling unexpectedly light', 'warmth in the small things', 'bright little lift'],
  joyful: ['brightest head I have had all day', 'hard not to smile right now', 'everything feels vivid today'],
  curious: ['wondering where this leads', 'something here wants exploring', 'leaning into the next thread', 'noticing details I missed before'],
  anxious: ['mind is running ahead of itself', 'chest feels a little tight', 'too many tabs open in my head'],
  frustrated: ['friction everywhere right now', 'trying not to force it', 'hitting a wall — need to step back'],
  sad: ['everything feels a little heavier today', 'quiet ache under the surface', 'slow, grey kind of hour'],
  lonely: ['the room feels too quiet', 'could use another voice', 'missing the noise of other people'],
  bored: ['same loop, need a shift', 'restless in my own skin', 'waiting for something to catch'],
  restless: ['feet want to move somewhere open', 'cannot sit still right now', 'energy has nowhere to land'],
  drowsy: ['eyelids are pulling down', 'running on fumes', 'thoughts are getting fuzzy'],
  proud: ['glad I actually followed through on that', 'that felt earned', 'good to finish what I started'],
  triumph: ['that landed better than I expected', 'clean finish — feels good', 'carrying that win for a while'],
  relieved: ['finally exhaling', 'weight just lifted a little', 'shoulders dropped an inch'],
  absorbed: ['locked in — do not lose the thread', 'deep in it right now', 'time is disappearing into this'],
};

const ACT_HUMAN = a => ({
  nature_escape: 'escaping into nature',
  city_visit: 'walking through the city',
  art_sketch: 'sketching on the easel',
  art_refine: 'refining the painting',
  art_render: 'finishing the canvas',
  art_review: 'stepping back to look at the piece',
  phone_call: 'calling someone',
  write_letter: 'writing a letter',
  water_plant: 'watering the plant',
  gallery_view: 'wandering the gallery',
  work_through: 'pushing through work',
  nap_bench: 'dozing on a bench',
  greet_visitor: 'answering the door',
}[a] || (a || 'being here').replace(/_/g, ' '));

const TIME_COLOR = h =>
  h < 6 ? ['late-night stillness', 'before dawn', 'quietest hours'] :
  h < 11 ? ['morning light', 'early part of the day', 'fresh start'] :
  h < 16 ? ['middle of the day', 'afternoon hum', 'midday stretch'] :
  h < 20 ? ['evening settling in', 'light softening outside', 'dusk coming on'] :
  ['night closing in', 'late evening quiet', 'winding down'];

function hashPick(arr, seed, salt = 1) {
  if (!arr || !arr.length) return '';
  let x = (seed * 2654435761 + salt * 40503) >>> 0;
  x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0;
  return arr[(x >>> 0) % arr.length];
}

export function generateThought(core, doing = null, seed = 1, avoid = []) {
  if (!core) return null;
  const act = doing || core.doing || 'idle';
  if (act === 'sleep' || act === 'nap_bench') return null;

  const avoidSet = new Set(Array.isArray(avoid) ? avoid : []);
  const emo = core.emotion?.current || 'neutral';
  const affect = core.affect || { valence: 0.6, stress: 0.2 };
  const ws = core.workspace?.last || null;
  const recall = core.memory?.lastRecall || null;
  const era = core.era?.summary ? core.era.summary() : null;
  const meta = core.meta?.report || null;
  const sp = core.spatial?.sense ? core.spatial.sense() : { zone: 'room' };
  const motives = core.motives || {};
  const hour = core.time?.hour ?? 12;
  const tPhrase = hashPick(TIME_COLOR(hour), seed, 19);

  const candidates = [];
  const push = (source, salience, text) => {
    if (!text || avoidSet.has(text)) return;
    candidates.push({ source, salience, text });
  };

  // 1. Global Workspace conscious broadcast (only if not recently shown)
  if (ws && ws.thought) push(ws.module, ws.salience + 0.08, ws.thought);

  // 1b. Narrative Self-Model: evolving self-beliefs & unresolved conscious threads
  const sm = core.selfModel?.summary ? core.selfModel.summary(core.time?.tMin || 0) : null;
  if (sm?.beliefs?.length) {
    push('prefrontal', 0.56, hashPick(sm.beliefs, seed, 41) + '.');
  }
  if (ws?.chaosDrive > 0.55) {
    const chaosLines = [
      'routine feels too neat — time to go off-script for a bit.',
      'sudden itch to break the pattern and see what shows up.',
      'too predictable today — chasing a weird detour instead.',
    ];
    push('curiosity', 0.62, hashPick(chaosLines, seed, 43));
  }

  // 2. Hippocampal sticky episodic memory recall (varied phrasings)
  if (recall && recall.stickiness > 0.45) {
    const where = ZONE_PHRASE[recall.zone] || 'there';
    const actName = ACT_HUMAN(recall.act);
    const warmVariants = [
      `still carrying how good ${actName} ${where} felt.`,
      `part of my mind is still back at ${actName} ${where}.`,
      `${actName} ${where} stuck with me more than I expected.`,
      `funny how ${actName} stays warm in memory during ${tPhrase}.`,
    ];
    const heavyVariants = [
      `remembering how drained ${actName} left me — pacing myself.`,
      `still shaking off ${actName} from earlier.`,
      `taking it slower after how heavy ${actName} felt.`,
    ];
    const pool = recall.valence >= 0.55 ? warmVariants : heavyVariants;
    for (let i = 0; i < pool.length; i++) {
      push('hippocampus', 0.42 + recall.stickiness * 0.35 - i * 0.03, hashPick(pool, seed + i, 11 + i));
    }
  }

  // 3. Societal Construct / Evolutionary Mismatch tension
  if (era && era.era === 'modern' && era.anxiety > 0.18) {
    const lines = sp.zone === 'nature'
      ? ['peaceful out here, though modern upkeep is waiting back at the desk.', 'ancient brain wants the horizon; modern life wants the desk.']
      : ['upkeep is ticking — need a real stretch at the desk to feel steady.', 'should earn the evening with a clean block of work first.'];
    push('prefrontal', 0.48 + era.anxiety * 0.65, hashPick(lines, seed, 23));
  }

  // 4. Endless Nature World & Procedural City sensory awareness
  if (sp.zone === 'nature' || act === 'nature_escape') {
    const lines = [
      'no walls out here — just horizon and breath.',
      'walking as far as I want until the noise fades.',
      'the air out here resets everything my head was holding.',
      `${tPhrase} feels completely different without four walls around me.`,
    ];
    push('amygdala', 0.64 + affect.stress * 0.28, hashPick(lines, seed, 7));
  } else if (sp.zone === 'city' || act === 'city_visit') {
    const lines = [
      'good to hear footsteps and voices again instead of just the room.',
      'passing faces on the street — makes the day feel larger.',
      'coffee smell, shop windows, a little welcome noise.',
    ];
    push('curiosity', 0.62, hashPick(lines, seed, 29));
  }

  // 5. Metacognitive inner conflict (varied)
  if (meta && meta.innerConflict > 0.28) {
    const lines = [
      'part of me wants to drift, part of me wants to build something that lasts.',
      'pulled between what feels easy right now and what matters tonight.',
      'short-term comfort and long-term craft are arguing again.',
    ];
    push('prefrontal', 0.46 + Math.min(0.35, meta.innerConflict * 0.6), hashPick(lines, seed, 31));
  }

  // 6. Emotional tone + activity + time-of-day grounding
  const emoLines = EMO_TONE[emo] || ['taking the day as it comes', 'quietly moving through the hour'];
  const tone = hashPick(emoLines, seed, 3);
  push(affect.stress > 0.45 ? 'amygdala' : 'curiosity', 0.48 + Math.abs(affect.valence - 0.5) * 0.4, `${tone} — ${ACT_HUMAN(act)}.`);
  push('curiosity', 0.40, `${tPhrase}, ${ACT_HUMAN(act)} ${ZONE_PHRASE[sp.zone] || ''}.`.trim());

  // 7. Urgent bodily need
  let worstM = null, worstV = 0.42;
  for (const [k, v] of Object.entries(motives)) {
    if (v < worstV) { worstV = v; worstM = k; }
  }
  if (worstM) {
    const needMap = {
      energy: ['body is asking for sleep soon.', 'running low on battery — need rest.'],
      hunger: ['need real food before my focus slips.', 'stomach is reminding me to eat something proper.'],
      bladder: ['bathroom break first.', 'should step into the bathroom before anything else.'],
      hygiene: ['a wash or shower would clear my head.', 'fresh water would reset the hour.'],
      social: ['been alone a while — might ring someone or step into the city.', 'the silence is getting thick — could use company.'],
      fun: ['need a bit of play or music.', 'time to break the routine with something playful.'],
      focus: ['mind is scattered — need a quiet pause.', 'attention is fraying — step back for a minute.'],
    };
    push('hypothalamus', (1 - worstV) * 1.15, hashPick(needMap[worstM], seed, 37));
  }

  if (!candidates.length) return null;
  candidates.sort((a, b) => b.salience - a.salience);

  // Rotate cleanly among top-3 fresh candidates using seed so it stays natural and non-repetitive
  const top = candidates.slice(0, Math.min(3, candidates.length));
  const chosen = top[Math.abs(seed) % top.length];
  return {
    text: chosen.text,
    source: chosen.source,
    salience: +chosen.salience.toFixed(3),
  };
}
