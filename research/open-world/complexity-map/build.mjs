// The complexity map: every code file in site/src sorted into the owner's systems (34-direction.md), the imports
// between them, the concepts each file touches beyond its own system, and the links the direction says are missing.
// Writes data.json and index.html (the page with the data inside) beside this file.
//   node research/open-world/complexity-map/build.mjs
import fs from 'node:fs'; import path from 'node:path'; import { execSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../../../site/src');

// the systems, bottom of the stack first (34-direction.md section 2). layer: the row it sits in on the map
const SYSTEMS = [
  { id: 'physics', name: 'Physics', layer: 0, say: 'Bodies, contact, collision, falls, things thrown',
    files: /^(physics|open\/(collide|contact|damage|knock|thrown|touch|solids3d|traverse|ground|fines|marks))\.js$/,
    words: /\b(collide|collision|impulse|contact|knock|gravity|velocity|solids?)\b/g },
  { id: 'collision', name: 'Collision', layer: 0, say: 'Bodies held apart: walkers, dogs, cars and him, out of walls',
    files: /^(world\/bodyspace|open\/kerbstop)\.js$/, words: /\b(part|overlap\w*|bodiesNear|holdApart|solidOut)\b/g },
  { id: 'nature', name: 'Nature and weather', layer: 0, say: 'Sky, sun, rain, seasons, trees, water',
    files: /^(world\/(sky|plantinst|horizon)|sim\/weather|open\/(nature|agents\/green)|nature|nature-sound)\.js$/,
    words: /\b(rainOn|rain|wet|monsoon|sunDir|season|tree|river)\b/g },
  { id: 'body', name: 'Body', layer: 1, say: 'Energy, food, sleep, strain, health, warmth',
    files: /^(body|sim\/(neuro|hazard|posture|life)|open\/(consume|agents\/(clinic|jolt|gait)))\.js$/,
    words: /\b(strain|hunger|sleep|energy|sick\w*|health|BODY|warmth|chill)\b/g },
  { id: 'animals', name: 'Animals', layer: 1, say: 'Creatures with bodies of their own',
    files: /^(snake|open\/(agents\/(strays|birds)|shopbirds))\.js$/, words: /\b(dog|cow|goat|bird|crow|pigeon|snake)s?\b/g },
  { id: 'mind', name: 'Individual mind', layer: 2, say: 'Drives, value, expectation, learning, emotion, memory',
    files: /^(sim\/(?!weather|neuro|hazard|posture|life|data\/).*|sim\/data\/(activities|emotions|feel|brain_weights|follow)\.gen|thoughts|thought-lines|routine|moodpanel|open\/(mind_lite|reasons|agents\/(laws|temper|known)))\.js$/,
    words: /\b(predict|learn|choose|emotion|memory|mood\w*|drive|reward|belong\w*)\b/g },
  { id: 'shared', name: 'Shared mind', layer: 3, say: 'Ties, meetings, conventions, norms, beliefs about others',
    files: /^(open\/agents\/(together|meet|crowded|rounds)|social\/(graph|kin|talk)|society\/.*)\.js$/,
    words: /\b(ties?|friends?|meet\w*|norm|convention|together|heard|tie)\b/g },
  { id: 'society', name: 'Society', layer: 3, say: 'People, households, homes, the day of each person',
    files: /^(social\/(town|day|names|homes|profile|kit|travel)|world\/(households|occupancy|occupancy_greybox|occupancy_view|visitors|crowd_flow|events)|open\/(occupancy_mount|agents\/(game|visits)))\.js$/,
    words: /\b(household|people|person|dayOf|whereAt|born|age)\b/g },
  { id: 'bonds', name: 'Bonds', layer: 3, say: 'Attraction, courting, love, marriage, couples together',
    files: /^(open\/agents\/bonds|social\/bonds)\.js$/, words: /\b(bond\w*|spouse|marr\w*|court\w*|couple|partner|attract\w*)\b/g },
  { id: 'work', name: 'Work and trades', layer: 4, say: 'Trades, posts at buildings, shifts, pay, vacancies',
    files: /^(open\/agents\/work|social\/trades)\.js$/, words: /\b(trade|post\w*|occ|shift|vacan\w*|worker\w*)\b/g },
  { id: 'entertainment', name: 'Entertainment', layer: 5, say: 'Going out: cinema, grounds, gyms, halls, the fun want',
    files: /^open\/agents\/(fun|venues)\.js$/, words: /\b(fun|venue\w*|cinema|show\w*|ticket\w*|stadium|gym)\b/g },
  { id: 'markets', name: 'Markets', layer: 4, say: 'Shops, stalls, shelves, stock, buying and selling',
    files: /^(open\/(till|items|queue|errands|agents\/found)|errands\/.*|social\/(econ\/goods|prices)|open\/(hometrade|agents\/market))\.js$/,
    words: /\b(shop\w*|stall\w*|shelf|stock\w*|sell\w*|buy\w*|price\w*|grocer)\b/g },
  { id: 'money', name: 'Money and finance', layer: 4, say: 'Purses, wages, prices, loans, the economy',
    files: /^(social\/econ\/(econ|regimes|ideas|spatial)|open\/agents\/purse)\.js$/,
    words: /\b(purse|wage\w*|money|loan\w*|income|debt|rent|pay)\b/g },
  { id: 'politics', name: 'Politics and tax', layer: 5, say: 'The council, votes, tax, who decides',
    files: /^(social\/econ\/politics|open\/agents\/council)\.js$/, words: /\b(tax\w*|vote\w*|council|elect\w*|party|levy)\b/g },
  { id: 'municipal', name: 'Municipal services', layer: 5, say: 'Clinics, schools, roads, water, rubbish, opening hours',
    files: /^(social\/econ\/city_services|world\/(hours|civicface|founded)|open\/(hours_stub|agents\/upkeep))\.js$/,
    words: /\b(clinic|school|sanitation|service\w*|municipal|ward)\b/g },
  { id: 'media', name: 'Media and communication', layer: 6, say: 'Talk, phones, letters, the paper, radio, TV, music, signs',
    files: /^(telly|music|cafe-music|sfx|beats|open\/(jukebox|audio|audio-resample|agents\/paper)|sound\/.*|instruments\/.*|world\/(signs|streetsigns|roomtone|acoustics|priceboard))\.js$/,
    words: /\b(radio|paper|letter|phone|ring\w*|news|advert\w*|telly|tv|sign)\b/g },
  { id: 'space', name: 'Space and awareness', layer: 6, say: 'Distance, routes, what is near, what each person knows of the map',
    files: /^(nav|spatial|world\/(seed|traffic_graph|roadspec|layout|spaces|footprint|roomsense|fakerooms)|social\/travel|open\/(route|townmap|agents\/(reach|routes|space)))\.js$/,
    words: /\b(walkHours|nearest\w*|route\w*|distance|reach|path|near)\b/g },
  { id: 'buildings', name: 'Buildings and facilities', layer: 7, say: 'The town plan, kits, interiors, shops, details',
    files: /^(world\/(?!sky|pedestrians|seed|bodyspace).*|open\/(towngen|citygen|rooms|use|useworld|lod|pools|lights)|room|furniture|props|textures|doors|annex|portal|gallery)\.js$/,
    words: /\b(building|interior|kit|lot|room|door|facility|storey)\b/g },
  { id: 'play', name: 'Play', layer: 8, say: 'What the player sees and does: camera, controls, walkers, cars, HUD',
    files: /^(open\/(main|ui|satchel|camrig|rig|clips|probes|life|hoursfx|uselab|townlife|mind_lite_x|input|operator|governor|livetown)|crowd|player|man|camera-director|settings|look|outfits|wardrobe|secondary|acts|creator|stream\/.*|world\/(pedestrians|traffic|farcrowd|parkinglot))\.js$/,
    words: /\b(player|camera|HUD|toast|key\w*|touch\w*)\b/g },
];
const OTHER = { id: 'room', name: 'Room studio', layer: 8, say: 'The music room and its character, the lab tools' };
const ALL = [...SYSTEMS, OTHER];

// links the direction says should exist and do not yet (34-direction.md sections 1, 4, 6)
const WANTED = [
  { a: 'body', b: 'physics', why: 'A knock or a near-miss should reach the body (W1).' },
  { a: 'mind', b: 'physics', why: 'Fear and caution should come from what nearly happened (W1).' },
  { a: 'mind', b: 'space', why: 'Each person should know only the map they have walked or been told (rule 7).' },
  { a: 'shared', b: 'media', why: 'News, adverts and gossip should change what people believe (W5).' },
  { a: 'markets', b: 'media', why: 'An advert should change a shop\'s footfall (W5).' },
  { a: 'society', b: 'politics', why: 'People today should pay tax and feel the council (W4).' },
  { a: 'municipal', b: 'politics', why: 'Clinics and roads should run on the tax the town pays (W4).' },
  { a: 'shared', b: 'money', why: 'Daily purses should be the same money as the economy model (W4).' },
  { a: 'animals', b: 'nature', why: 'Animals should live off the town\'s food, waste and shade (W6).' },
];

const files = [];
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.js')) files.push(path.relative(ROOT, p)); } })(ROOT);
files.sort();
const sysOf = f => (SYSTEMS.find(s => s.files.test(f)) || OTHER).id;
const F = files.map(f => {
  const src = fs.readFileSync(path.join(ROOT, f), 'utf8'), lines = src.split('\n').length, sys = sysOf(f);
  const imports = [...new Set([...src.matchAll(/(?:from|import\()\s*['"](\.[^'"]+)['"]/g)].map(m => path.relative(ROOT, path.resolve(path.dirname(path.join(ROOT, f)), m[1]))).filter(t => files.includes(t)))];
  const touches = {}; if (lines < 20000) for (const s of SYSTEMS) if (s.id !== sys) { const n = (src.match(s.words) || []).length; if (n >= 6) touches[s.id] = n; }
  const head = (src.match(/^\/\/ ?(.*)$/m) || [, ''])[1].slice(0, 160);
  return { f, sys, lines, imports, touches, head };
});
const used = new Map(F.map(x => [x.f, 0])); for (const x of F) for (const t of x.imports) used.set(t, used.get(t) + 1);
for (const x of F) x.usedBy = used.get(x.f);

const E = new Map();
for (const x of F) for (const t of x.imports) { const b = sysOf(t); if (b === x.sys) continue; const k = x.sys + '>' + b; const e = E.get(k) || { a: x.sys, b, n: 0, pairs: [] }; e.n++; if (e.pairs.length < 40) e.pairs.push([x.f, t]); E.set(k, e); }
let commit = ''; try { commit = execSync('git rev-parse --short HEAD', { cwd: ROOT }).toString().trim(); } catch {}
const day = new Date(); const date = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
let pillars = {}; try { pillars = JSON.parse(fs.readFileSync(path.join(HERE, 'pillars.json'), 'utf8')); } catch {}
const data = {
  date, commit, pillars,
  systems: ALL.map(s => ({ id: s.id, name: s.name, layer: s.layer, say: s.say,
    files: F.filter(x => x.sys === s.id).length, lines: F.filter(x => x.sys === s.id).reduce((a, x) => a + x.lines, 0) })),
  edges: [...E.values()],
  wanted: WANTED.map(w => ({ ...w, have: !!E.get(w.a + '>' + w.b) })),
  files: F.map(x => ({ f: x.f, s: x.sys, l: x.lines, i: x.imports, t: x.touches, u: x.usedBy, h: x.head })),
};
fs.writeFileSync(path.join(HERE, 'data.json'), JSON.stringify(data));
const page = fs.readFileSync(path.join(HERE, 'page.html'), 'utf8').replace('/*DATA*/null', JSON.stringify(data).replace(/</g, '\\u003c'));
fs.writeFileSync(path.join(HERE, 'index.html'), page);
const by = Object.fromEntries(ALL.map(s => [s.id, F.filter(x => x.sys === s.id).length]));
const core = SYSTEMS.map(s => s.id), have = [...E.values()].filter(e => core.includes(e.a) && core.includes(e.b)).length;
console.log(`${F.length} files, ${have}/${core.length * (core.length - 1)} system links present, ${data.wanted.filter(w => !w.have).length}/${WANTED.length} priority links missing`); console.log(by);
