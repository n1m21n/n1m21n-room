// The open world (world.html): one seed -> an endless city of seeded streets, a beach and the sea to the south, the
// jungle to the west, a day that turns to night. He walks, runs, jumps, dances, boxes, kicks, crawls, waves and swims;
// rides any bicycle / scooter / motorbike and drives any car parked on the street (E); walks into buildings and climbs
// their stairs (E at a door / in the stairwell, Q down); people of every kind walk the sidewalks; cars drive the roads.
// Chunks stream in two levels of detail around him (boxes far away, the full kit near), so it is never black and
// never waits. Everything he does feeds the sim's motive table (life.js).
//   /world.html?seed=n1m21n&x=0&z=0&hour=10
import { laneZ } from '../world/footprint.js';
import * as THREE from 'three';
import { makeLoco } from '../loco.js';   // planted-foot gait: the clock runs on distance, a foot in stance stays put
import { updateShown } from '../world/stillcache.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeGovernor } from './governor.js';
import { makeOperator } from './operator.js';
import { placeLook, noLook, easeLook, lampWarmOf } from '../world/looks.js';
import { festivalOn } from '../world/events.js';
import { pullFocus } from '../world/lens.js';
import { WATER_N, CAUSTIC_REACH, NEAR_TEX, nearGrid } from '../world/water.js';
import { makeBodyClock } from '../world/bodyrhythm.js';
import { MOTIVE_KEYS } from '../sim/utility.js';
import { makeCompositor, makeMotes, WIND, shared, mesh as lookMesh, makeSunShadow, toon, makeContactMap, NOCAST_LAYER, INK_LAYER, addInk, hullGeometry, WATER_NEAR_TEX } from '../look.js';
import { toSeed, rng, childSeed } from '../world/seed.js';
import { bake, bakeSteps, STEP, tmat, release, due as stepDue } from '../world/parts.js';
import { makeSolids, BODY, bodyPush, bodyFree, headroom } from './solids3d.js';
import { makeCamRig } from './camrig.js';
import { makeProbes } from './probes.js';
import { buildBuilding, streetDoorX } from '../world/kits/buildings.js';
import { buildVehicle, planVehicle } from '../world/kits/vehicles.js';
import { CARRY } from './knock.js';
import { booked, settle as settleFines, due as finesDue, finesSave, finesRestore, FINE } from './fines.js';
import { spilled, laidDown, struck, stoodUp, onStreet, freshSpots, saveOf, restore as restoreMarks, SAVE_KEY as MARKS_KEY } from './marks.js';
import { massOf, band as bandOf, bandPeople, tieOf, meetSecs, impulse1D, gripFor, gripAt, personKg, knocked, caredOn, friendKnocked, waryRoads, parkedKnocked } from './contact.js';
import { makeKnock, KNOCK } from './knock.js';
import { makeRain, makeBirds } from './skylife.js';
import { makeSurrealSky, makeSurrealDoors, PAINTINGS } from './surreal.js';
import { makeShopBirds } from './shopbirds.js';
import { gustOn, tipGust, greenOf } from './agents/green.js';
import { grocerBase, localLevel } from './agents/market.js';
import { priceLevel } from './till.js';
// [lit] a tipped bin rolls off at a small share of the gust: a bump, not a throw (knock.js bands)
const BLOWN = 0.08;
import { spawnPeople } from '../world/pedestrians.js';
import { loadMan } from '../man.js'; import { statureFit } from '../body.js';
import { loadCrowdBase, genPerson, makePerson, setTeePx, LOOK } from '../crowd.js';
import { mountOccupancy } from './occupancy_mount.js';
import { detSort } from '../pow.js';
import { liveTick, addLiveJob } from './livetown.js';
import { warmWalk } from './agents/reach.js';
import { gameOnPlan, staffAt as townStaffAt, agentsIn as townAgentsIn, keeperOf, householdsAt, homePlaces } from './agents/game.js';
import { setFacePx } from '../creator.js';
setFacePx(256);
setTeePx(128);
import { buildCity } from '../city.js';
import { weldSteps } from './weld.js';
import { L, CW, PX, PZ, SEA_Y, SHORE_Z, BEACH_Z0, CORE, zoneOf, chunkOf, planChunk, groundAt, buildCityFullSteps, buildCityFar, citySolids, setPlots, setStalls, beachHeight, jungleHeight, countryHeight, setTownWorld, farMat } from './citygen.js';
import { makeTownWorld, NIGHT_GLOWS, INSIDES, PUBLIC_SITES, LOT_SITES, HOME_OWNS, SHUTTERS, TRADES, lotSiteId, SHELF_FILL, lotDoor, HOME_SITES } from './towngen.js';
import { collide, collideTurned, boxPush } from './collide.js';
import { lotAt, mayPark } from '../world/parkinglot.js';
import { stateAt, simMinOf, nextChange, nextOpen } from '../world/hours.js';
import { nearestFront, namedFront, landingSpot, faceDoor } from './teleport.js';
import { PUBLIC } from '../world/kits/public.js';
import { drawTownMap } from './townmap.js';
import { roadNames } from '../world/streetsigns.js';
import { makeTownLife } from './townlife.js';
import { part, avoid, tieBetween, knockBill } from '../world/bodyspace.js';
import { STEER } from '../world/occupancy.js';
import { standingOf } from '../social/standing.js';
import { mapPt, unmapZ } from '../world/kits/streetshape.js';
import { planNature, natureSolids, buildNatureSteps, makeSea, buildLaneLandSteps, laneSolids } from './nature.js';
import { makeTown, pay, ageOf, nameOf, householdOf, isHere } from '../social/town.js';
import { papersKnown, townRest, useSettled, shelfOn, shelfLeft, larderOn, radioIn, radioOn, umbrellaOn, moodOn, wantsKept } from './agents/together.js';
import { frontWalk, WALK_Y } from '../world/frontage.js';
import { wardRates, fundedShare, officeOpen, officeDay, councilStands, noticeLines } from './agents/council.js';
import { keepOf, keptOn, keptWhy, keptShare } from './agents/upkeep.js';
import { strays, strayAt, scare, dogFear, heardBite, feed, fedAgo } from './agents/strays.js';
import { purse, gap } from './agents/purse.js';
import { concernsOf } from '../social/profile.js';
import { priceBoard, dropPriceBoard } from '../world/priceboard.js';
import { edition, programmeOn, PAGE, pagesOf, radiosHeard, readPaper, standsOf } from './agents/paper.js';
import { sickDaysKnown, clinicOf, seesDoctorOn, sittingOn, bittenOn, callersOn, clinicStreet, sickOn } from './agents/clinic.js';
import { walkHoursOn, homeOf as homeOfP, walkPath } from './agents/reach.js';
import { shopDay } from './agents/found.js';
import { placeOf, howKnown } from './agents/known.js';
import { board } from '../world/signs.js';
import { strike, joltOf } from './agents/jolt.js';
import { knockLine, econOf, newsOf, dogsSeen, shutSeen, owedSeen, crowdSeen } from './agents/temper.js';
import { stairsSeen, dampSeen, wornSeen, dogAtGate, neighboursOf } from '../world/fabric.js';
const nowMin = () => simMinOf(TOWN.year, day % 365, hour);                // sim minutes, for what a blow leaves (jolt.js)
import { rainOn } from '../world/sky.js';
import { makeUI, ZONE_COL } from './ui.js';
import { makeTouch, touchDevice } from './touch.js';
import { makeInput, TUNE as INTUNE, radial, followSpeed } from './input.js';
import { priceList, planFit } from '../world/kits/shopfit.js';
import { hash32 } from '../world/seed.js';
import { driverOf, stepLane, signalFor, phaseOf } from '../world/traffic.js';
import { crowdAt, streetPeople, lookOf, tripsUnderway, dayOf, whereAt } from '../social/day.js';
import { roundsOn, walkerAt } from './agents/rounds.js';
import { ridesUnderway, fleetOf } from '../social/travel.js';
import { spawnVisitors, visitorsOn, spawnYardFolk } from '../world/visitors.js';
import { rig, MOVES, riseOf } from './rig.js';
import { talkOf, wayOf } from '../social/talk.js';
import { sample as clipAt, clipDur } from './clips.js';
import { ik2, calibrateHands, palmTo, shareTwist, hingeElbow } from '../acts.js';
import { findTraverse } from './traverse.js';
import { makeAudio } from './audio.js';
import { makeJukebox } from './jukebox.js';
import { lightsOf, pickLights, KINDS } from './lights.js';
import { setPools } from './pools.js';
const heads = [], HEAD_AT = new THREE.Vector3(0, 0.9, 4.5);
import { roomsOf, acousticSpace, underRoof } from './rooms.js';
import { roomFor } from '../world/spaces.js';
import { makeLife } from './life.js';
import { settings, mountSettings } from '../settings.js';
import { warmSociety } from '../society/live.js';
import { makeSatchel, EAT } from './satchel.js';
import { makeConsumer } from './consume.js';
import { ITEMS, DOCS } from './items.js';
import { makeMindLOD } from './lod.js';
import { makeSimCore } from '../sim/core.js';
import { makeThoughtBank } from '../sim/thought_bank.js';
import { mountHours, hoursSolids, insideShut, forgetHours } from './hoursfx.js';
import { mountInteriors, SITES } from '../world/interiors.js';
import { DETAIL_TIER } from '../world/finishes.js';
import { mountRoomSense } from '../world/roomsense.js';
import { mountUse, makeUser, realState } from './use.js';
import { USE_CLIPS } from './clips.js';
import { makeUseWorld, registerUse, forgetUse } from './useworld.js';
import { stale, within } from './stale.js';
import { showAt, goersAt } from './agents/fun.js';
import { jobsBoard, postOf } from './agents/work.js';
import { uniformOf } from '../world/occupancy_view.js';
import { makeErrands } from './errands.js';
import { dent, lampOut, crack, makeSmoke } from './damage.js';
import { throwBody, placeBody } from './thrown.js';
import { makeGroundPose } from './ground.js';
import { horizonData, makeHorizon } from '../world/horizon.js';
import { makePlantInstancer } from '../world/plantinst.js';

const BOOT = [['module', performance.now()]], mark = k => BOOT.push([k, performance.now()]);   // load timeline (world.boot)
const Q = new URLSearchParams(location.search);
if (Q.has('oldbox')) globalThis.__oldBoxes = 1;
if (Q.has('oldgrip')) globalThis.__oldGrip = 1;                 // A/B: ride arms swung back, no hands on the bars                 // A/B: one box over a heap or a wide welded piece (before plan 12 step 2)
// test only: ?test=1 makes streaming count-budgeted (deterministic); ?bug=<name> plants one known glitch so
// tests/glitch.mjs can prove each detector catches its kind (see BUGS there)
const STEPS = !!Q.get('steps'), TEST = !!Q.get('test'), BUG = TEST ? Q.get('bug') || '' : '';
if (TEST && Q.get('boxes')) globalThis.__boxNames = true;    // tests/parity: name every collision box by its part
const WORLD = toSeed(Q.get('seed') || 'n1m21n');
// let the curtain paint before the town is made: making it is seconds of work with no break, and nothing paints until it
// ends (first picture at 9 s on the iPad profile). A frame, or a tenth of a second if frames are held (a hidden tab)
await new Promise(r => { requestAnimationFrame(() => setTimeout(r, 0)); setTimeout(r, 100); });
mark('curtain');
// the spiral town plan (default; ?town=street for the old streets) (research/open-world/16) replaces the street chunks, stage 1 (towngen.js)
const SPIRAL = (Q.get('town') || 'spiral') === 'spiral' ?   // the spiral town is the world (owner yes 2026-12-07); ?town=street = the old street chunks
  detSort(() => makeTownWorld(WORLD, { PX, PZ, beachZ0: BEACH_Z0, farMat, lotState: f => lotStateNow(f), standingNow: () => parkedNow(), greenNow: w => { try { return greenOf(TOWN, w); } catch { return null; } }, tradeAt: (x, z) => { try { const out = []; for (const b of TOWN.biz) { if (!b.open || b.site) continue; const p = TOWN.people[b.owner], L = p && TOWN._plan?.E?.H.get(p.hh)?.lot; if (L && Math.round(L.x) === x && Math.round(L.z) === z) out.push({ kind: b.kind, owner: b.owner, biz: b }); } return out; } catch { return null; } }, cardsNow: id => { try { return grocerBase(localLevel(TOWN, id) * priceLevel(TOWN)).filter(g => g.id === 'veg').map(g => String(Math.max(1, Math.round(g.price)))); } catch { return null; } } })) : null;
// plan 21 C6: how full a pay-and-park lot is when its chunk is planned (its hours state now; noon before the clock exists)
// step 14b: the town's own vehicles (a kerb or a lot holds only those)
function parkedNow() { return fleetOf(TOWN); }
function lotStateNow(f) { try { return stateAt(f, simMinOf(TOWN.year, day % 365, hour), { seed: Q.get('seed') || 'n1m21n' }); } catch (e) { return { open: true, busy: 0.5 }; } }
// the town lives on the same seed: its 60 years decide which outskirts plots have a house or shop on them today.
// Made before the spiral town world is set (step 14b): its home map is read from the street chunks, as found.mjs and
// world/households.js made it; made after, it found no homes and the game's town had nobody in it
// the town's first five years, worked out at build time (tools/settle.mjs): fetched while the rest loads, and used when it is
// for these sources and these sliders; if not, the years are run here as before (?settled=0 forces that)
const SETTLED_STAMP = typeof __SETTLED_STAMP__ === 'undefined' ? null : `${__SETTLED_STAMP__}|${JSON.stringify(settings.get('world.vol'))}`;
const SETTLED_P = (async () => {
  if (!SETTLED_STAMP || Q.get('settled') === '0') return null;
  try {
    const r = await fetch(`${import.meta.env.BASE_URL}settled-town.bin.gz`); if (!r.ok) return null;
    let b = new Uint8Array(await r.arrayBuffer());
    if (b[0] === 0x1f && b[1] === 0x8b) { if (typeof DecompressionStream === 'undefined') return null; b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); }
    return b;
  } catch { return null; }
})();
const TOWN = detSort(() => makeTown({ seed: Q.get('seed') || 'n1m21n' }));
if (SPIRAL) setTownWorld(SPIRAL);
// 35 physical: on the plan before its year is worked out (townRest): read before, the year had no ward rate in it, so
// no home owed the council anything and nobody ever came to its counter
if (SPIRAL) { detSort(() => gameOnPlan(TOWN, SPIRAL.plan, WORLD)); TOWN._dz = SPIRAL.dz; }
useSettled(await SETTLED_P, SETTLED_STAMP);
addLiveJob('walking graph', () => warmWalk(TOWN));
setPlots(WORLD, TOWN.map.plots); setStalls(WORLD, townRest(TOWN).stalls); mark(TOWN._settledUsed ? 'town' : `town (ran the five years: ${TOWN._settledWhy || 'no saved file'})`);   // the load timeline says when the saved years were not used
try { const j = JSON.parse(localStorage.getItem(MARKS_KEY) || 'null'); restoreMarks(TOWN, j); finesRestore(TOWN, j?.fines); } catch { /* none saved */ }   // 35 physics r2: the street as you left it   // 35: contact.js planAt reads the world's z less dz   // START_HERE step 6: its households on their plan lots, their days to the agents' shops (open/agents/game.js)   // the stalls the sellers put up stand on the street
const canvas = document.getElementById('c');
let kbSeen = false;                                     // a real key has been pressed (an iPad with a keyboard shows key caps)
let tpad = null;                                        // touch play (touch.js): made once the camera exists
let UW = null;   // the open world's use points (useworld.js), made once the town's money is known
const ui = makeUI({ onBuy: k => buy(k), onClose: () => closeShop(), mapDraw, miniDraw: SPIRAL ? miniDraw : null, debug: TEST || !!Q.get('fps'), touch: () => !!tpad?.on && INPUT.S.last !== 'pad' && !(INPUT.S.last === 'keys' && kbSeen), pad: () => INPUT.S.last === 'pad', onKey: code => onKey(code), onPrompt: l => tpad?.verb(l), onPause: on => setPaused(on), onStuck: () => rescue(),
  onMapClick: (x, y) => mapClick(x, y), onZoom: d => { mapZoom = Math.max(0, Math.min(MAP_SCALES.length - 1, mapZoom - d)); },
  onMapPan: (dx, dy) => mapPan(dx, dy), onMapOpen: () => { mapAt = null; }, onGo: () => goMark(), onPlace: n => markNamed(n), places: () => SPIRAL ? [...new Set(SPIRAL.facilities.map(f => f.name))].sort() : [] });
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: !!Q.get('test') });
// the tablet tier (LOW): picked on touch devices and phone GPUs unless quality is 'sharp'; ?tier=low|high forces it.
// Fewer pixels (1 per CSS pixel), no bloom / sun shafts / dust motes, smaller and slower-updating shadow maps, a
// nearer far ring with the haze pulled in to hide its edge, fewer street walkers
const mobileGPU = () => { try { const gl = document.createElement('canvas').getContext('webgl2'), x = gl?.getExtension('WEBGL_debug_renderer_info'); return /Mali|Adreno|PowerVR|Immortalis|Xclipse|Tegra|SGX/i.test(x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''); } catch { return false; } };
const LOW = Q.get('tier') === 'low' || (Q.get('tier') !== 'high' && !TEST && settings.get('look.quality') !== 'sharp' && (touchDevice() || mobileGPU()));
DETAIL_TIER.low = LOW;                                 // plan 20 T10: half the interior clutter, props nearer, half-size wear tiles
const QDPR = LOW ? { fast: 1, auto: 1.5, sharp: 2 } : { fast: 1, auto: 1.5, sharp: 2 };   // a retina tablet at 1 pixel per CSS pixel is blurry (the owner's 1/10): auto starts at 1.5 on both tiers and steps down only when slow
const DPR = Math.min(devicePixelRatio, Q.get('dpr') ? +Q.get('dpr') : QDPR[settings.get('look.quality')] || 1.5);
renderer.setPixelRatio(DPR); renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.debug.checkShaderErrors = Q.has('test');   // asking the driver after every new shader stalls the frame it appears in
renderer.info.autoReset = false;   // counted per frame over every pass (shadow, contact, fill, ink, composite); reset in frame()
const comp = makeCompositor(renderer, { samples: 2 });          // 4x cost a tenth of the frame at laptop retina size and looked the same as 2x
comp.mat.uniforms.uTone.value = 1;                     // Block D: filmic shoulder + eye adaptation (exposure eased in frame())
let exposure = 1, lastCalls = 0;
const contactMap = Q.has('noshadow') ? null : makeContactMap(renderer, LOW ? { size: 512, every: 12 } : {});
let passesOn = 1, lampN = 0; const lightLists = [];   // tests switch the shadow + contact passes off in the same page (world.passes = false) to price them
const sunShadow = Q.has('noshadow') ? null : makeSunShadow(renderer, { size: LOW || matchMedia('(pointer: coarse)').matches ? 1024 : 2048, half: 40, snap: BUG !== 'shadowswim', ...(LOW ? { every: 3 } : {}) });   // Block D
// block L A/B: ?look=paint draws the painted pass (soft ramp + paper wobble, bleed, broken ink); default stays print until picked
const setLook = k => { const on = k === 'paint' ? 1 : 0; comp.mat.uniforms.uPaint.value = on; shared.uSoft.value = on; };
setLook(Q.get('look') || settings.get('look.style'));
// settings (gear panel): look applies live; quality needs a reload (the passes are sized once)
const applyLook = st => { if (!Q.get('look')) setLook(st.look.style); comp.mat.uniforms.uGrain.value = st.look.grain; };
applyLook(settings.all()); settings.on((path, v, st) => { applyLook(st); if (path === 'look.quality' && !Q.get('dpr')) renderer.setPixelRatio(Math.min(devicePixelRatio, QDPR[v] || 1.5)); });
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 420);
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); canvas.style.width = w + 'px'; canvas.style.height = h + 'px'; camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener("resize", () => { resize(); pauseDrawn = 0; }); resize();
const audio = makeAudio(), life = makeLife();
const JUKE = makeJukebox();                                         // owner's playlist (needs public/media/playlist/list.json)
const heroCore = makeSimCore({ seed: WORLD, withGrid: false, useBrain: false });
const mindLOD = makeMindLOD({ townSeed: WORLD, count: Math.max(300, TOWN.people.length) });   // ids are TOWN.people indices
const thoughtBank = makeThoughtBank({ seed: WORLD });
let mindT = 0;
const thoughts = new Map();                                         // pid -> { emotion, until, text }

// ------------------------------------------------------------------------------------------------ sky + day
const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false,
  uniforms: { uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3() }, uSunCol: { value: new THREE.Color('#FFE9A8') }, uNight: { value: 0 }, uMoon: { value: new THREE.Vector3(0, -1, 0) },
    uTime: shared.uTime, uCloud: { value: new THREE.Vector4(0.45, 0, 0, 0) } },   // plan 26 D2: clouds (x cover, y gloom, zw drift in sky units)
  vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }',
  fragmentShader: `uniform vec3 uTop, uHor, uSun, uSunCol, uMoon; uniform float uNight; varying vec3 vD;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
    uniform float uTime; uniform vec4 uCloud;
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0)), f.x), f.y); }
    void main(){ float y = clamp(vD.y, 0.0, 1.0); vec3 c = mix(uHor, uTop, smoothstep(0.0, 0.55, y));
      float s = dot(vD, normalize(uSun)); c = mix(c, uSunCol, smoothstep(0.9975, 0.9985, s) * (1.0 - uNight));       // the sun: a flat disc
      c += uSunCol * (pow(max(s, 0.0), 24.0) * 0.35 + pow(max(s, 0.0), 6.0) * 0.12) * (1.0 - uNight);                // its glow, wide and warm near the horizon
      // the moon where it really is (Block N), its lit part facing the sun: a sphere's normal under the disc, lit or earthshine
      vec3 m = normalize(uMoon), q = (vD - m * dot(vD, m)) / 0.042; float qq = dot(q, q);
      vec3 mn = normalize(q + m * sqrt(max(1.0 - qq, 0.0)));
      vec3 mc = mix(c * 1.25 + vec3(0.02, 0.02, 0.04), vec3(0.96, 0.95, 0.9), smoothstep(-0.06, 0.06, dot(mn, normalize(uSun))));
      c = mix(c, mc, (1.0 - smoothstep(0.85, 1.0, qq)) * step(0.0, dot(vD, m)) * uNight);
      vec2 g = floor(vD.xz / (vD.y + 0.3) * 90.0); float star = step(0.997, h(g)) * uNight * smoothstep(0.1, 0.4, y) * 0.8;  // stars
      // plan 26 D2: a layer of cumulus on a flat ceiling, drifting with the wind: lit on the sun's side, grey-blue underneath,
      // dim and bluish after dark; thinned toward the horizon so the haze line stays clean
      if (vD.y > 0.0) { vec2 p = vD.xz / (vD.y + 0.12) * 1.6 + uCloud.zw;
        float n = vn(p) * 0.55 + vn(p * 2.1 + 3.7) * 0.28 + vn(p * 4.3 - 1.3) * 0.17;
        float cov = 1.0 - uCloud.x, d = smoothstep(cov, cov + 0.22, n) * smoothstep(0.02, 0.18, vD.y);
        float lit = 0.55 + 0.45 * max(dot(vD, normalize(uSun)), 0.0), body = smoothstep(cov, cov + 0.4, n);
        vec3 cc = mix(uHor * 1.04, uSunCol * 0.96, 0.35 * lit * (1.0 - uNight)) * (1.0 - 0.18 * body);
        cc = mix(cc, mix(uHor, vec3(0.62, 0.66, 0.72), 0.6), uCloud.y * 0.5);
        cc = mix(cc, vec3(0.95, 0.93, 0.87), 0.3 * body * (1.0 - uNight) * (1.0 - uCloud.y));
        cc = mix(cc, uTop * 1.6 + vec3(0.02, 0.025, 0.04), smoothstep(0.55, 1.0, uNight));
        c = mix(c, min(cc, vec3(0.97)), d * 0.85); star *= 1.0 - d;
        float wi = vn(vec2(p.x * 0.6 + p.y * 0.3, p.y * 3.5) + 7.0) * 0.65 + vn(vec2(p.x * 1.7, p.y * 8.0)) * 0.35;   // thin wisps, drawn out along the wind
        c = mix(c, vec3(0.95, 0.94, 0.9), smoothstep(0.58, 0.9, wi) * 0.4 * smoothstep(0.05, 0.3, vD.y) * (1.0 - uNight) * (1.0 - uCloud.y)); }
      c += star;
      gl_FragColor = vec4(c, 1.0); }`,
}));
sky.frustumCulled = false; sky.renderOrder = 1e5;   // D2: drawn after every opaque thing (it sits on the far plane), so its clouds shade only the pixels that show sky
 sky.layers.set(NOCAST_LAYER); scene.add(sky);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#CFC8B8' }));
ground.position.y = SEA_Y - 0.95; ground.layers.set(NOCAST_LAYER); scene.add(ground);                             // under everything (below the lowest sand, so the sea shows): never a hole to the void
const sea = makeSea(sky.material.uniforms); sea.position.y = SEA_Y; sea.layers.set(NOCAST_LAYER); scene.add(sea);
const RAIN_FX = makeRain(); scene.add(RAIN_FX.mesh);   // 35 nature r2: the rain falls (skylife.js)
const BIRDS = SPIRAL ? makeBirds({ grounds: SPIRAL.openGrounds, green: w => { try { return greenOf(TOWN, w) ?? 0.5; } catch { return 0.5; } }, floor: (x, z) => groundAt(WORLD, x, z) }) : null; if (BIRDS) scene.add(BIRDS.group);
const SURREAL = Q.has('nosurreal') ? null : makeSurrealSky(); if (SURREAL) scene.add(SURREAL.group);   // the loops' things, adrift over the town
const SDOORS = SPIRAL && SURREAL ? makeSurrealDoors({ grounds: SPIRAL.openGrounds, floor: (x, z) => groundAt(WORLD, x, z), from: [SPIRAL.spawn().x, SPIRAL.spawn().z] }) : null;
if (SDOORS) scene.add(SDOORS.group);
// 35 nature (life): the grocers' street birds (shopbirds.js, agents/birds.js), on the walk and in the trees round it
const SHOP_BIRDS = SPIRAL && !Q.has('noshopbirds') ? makeShopBirds({ T: () => TOWN, trees: () => [...chunks.values()].map(c => c.g), dz: SPIRAL.dz || 0,
  floor: (x, z) => { const g = groundAt(WORLD, x, z); return KN.floorAt(x, z, g + 0.5) ?? g; } }) : null; if (SHOP_BIRDS) scene.add(SHOP_BIRDS.group);
sea.material.uniforms.uShore.value = SHORE_Z;
// plan 21 A3: the horizon layer, the whole world past the chunk ring (world/horizon.js); ?nohorizon: the old haze wall
const HORIZON = SPIRAL && !Q.has('nohorizon') ? (() => {
  const t = performance.now(), zh = (x, z, zn) => zn === 'town' ? SPIRAL.ground(x, z) : zn === 'jungle' ? jungleHeight(x, z) : zn === 'country' ? countryHeight(x, z) : beachHeight(z);
  const D = horizonData(SPIRAL, { PX, PZ, zoneOf, height: zh, shoreZ: SHORE_Z, seaY: SEA_Y, world: WORLD, low: LOW });
  const hz = makeHorizon(THREE, shared, D, { PX, PZ }); for (const m of hz.meshes) m.layers.set(NOCAST_LAYER); scene.add(hz.group);
  hz.stats = { ...D.stats, ms: Math.round(performance.now() - t) }; return hz;
})() : null;
mark('horizon');
const PLANTS_I = makePlantInstancer({ low: LOW }); scene.add(PLANTS_I.group);   // plan 21 A4: every jungle plant in range, instanced by tier
const C = (a) => new THREE.Color(a);
const SKY = [  // hour -> [top, horizon]
  [0, C('#060B1A'), C('#16213A')], [5, C('#141E44'), C('#5A5FA8')], [6.5, C('#7FA6FF'), C('#F7A39F')], [8, C('#8FC3F0'), C('#F7D3C8')],
  [10, C('#86AFD2'), C('#DCEADF')], [14, C('#83ABD0'), C('#E6EBDC')],
  [16, C('#90B2CE'), C('#F0E3C9')], [18.2, C('#6A4BE0'), C('#F29A6E')], [19.5, C('#1C2452'), C('#B0567E')], [21, C('#060B1A'), C('#16213A')], [24, C('#060B1A'), C('#16213A')]];
// plan 26 D2: one grade per hour, eased between: [hour, lift, gamma, gain, shadow tint, highlight tint] (look.js grade()).
// Gentle: the owner's gloomy mornings and dusk stay; this only warms the highlights at the low sun and cools the shadows after it
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), ONE = V3(1, 1, 1);
const GRADE = [
  [0, V3(0.004, 0.008, 0.028), V3(1, 1, 1.04), V3(0.96, 0.98, 1.04), V3(0.96, 0.98, 1.06), V3(1.02, 1, 0.97)],      // night: blue shadows, warm lamps
  [5.5, V3(0.008, 0.008, 0.026), V3(1, 1, 1.03), V3(0.98, 0.98, 1.02), V3(0.97, 0.98, 1.05), V3(1.02, 1, 0.98)],
  [7, V3(0.01, 0.01, 0.02), V3(1, 1, 1.02), V3(1.01, 1, 1), V3(0.98, 0.99, 1.03), V3(1.03, 1.01, 0.97)],              // dawn: cool, a pink top
  [10, V3(0, 0, 0.004), ONE, V3(1.01, 1, 0.99), V3(0.99, 1, 1.01), V3(1.01, 1, 0.99)],
  [14, V3(0, 0, 0.004), ONE, V3(1.01, 1, 0.99), V3(0.99, 1, 1.01), V3(1.01, 1, 0.99)],                               // noon: neutral, a touch of sun
  [17, V3(0.004, 0.002, 0.012), V3(1.02, 1, 0.98), V3(1.05, 1.0, 0.92), V3(0.97, 0.99, 1.04), V3(1.05, 1.0, 0.93)],    // golden: warm tops, cool shadows
  [18.6, V3(0.012, 0.004, 0.024), V3(1.01, 0.99, 1), V3(1.03, 0.96, 0.95), V3(0.96, 0.96, 1.06), V3(1.05, 0.98, 0.95)], // dusk: mauve lift
  [20, V3(0.006, 0.008, 0.028), V3(1, 1, 1.04), V3(0.96, 0.98, 1.04), V3(0.96, 0.98, 1.06), V3(1.02, 1, 0.97)],
  [24, V3(0.004, 0.008, 0.028), V3(1, 1, 1.04), V3(0.96, 0.98, 1.04), V3(0.96, 0.98, 1.06), V3(1.02, 1, 0.97)]];
const GRADE_ON = Q.has('nograde') ? 0 : 1;
function setGrade(u) {
  let a = GRADE[0], b = GRADE[1];
  for (let k = 0; k < GRADE.length - 1; k++) if (hour >= GRADE[k][0] && hour <= GRADE[k + 1][0]) { a = GRADE[k]; b = GRADE[k + 1]; break; }
  const t = THREE.MathUtils.smoothstep((hour - a[0]) / Math.max(0.001, b[0] - a[0]), 0, 1);
  u.uLift.value.lerpVectors(a[1], b[1], t); u.uGamma.value.lerpVectors(a[2], b[2], t); u.uGain.value.lerpVectors(a[3], b[3], t);
  u.uSplitS.value.lerpVectors(a[4], b[4], t); u.uSplitH.value.lerpVectors(a[5], b[5], t); u.uGradeOn.value = GRADE_ON;
}
let hour = +(Q.get('hour') ?? 10), daySpeed = Q.get('hour') ? 0 : 1 / 60;       // one game hour per real minute (frozen if ?hour=)
let day = +(Q.get('day') ?? 191), simT = 0;                                       // day of the year (0 = 1 Jan; 5, 6 of each week are the weekend)
mountUse({ year: TOWN.year });   // S2+S3: use points, queues, tills (open/use.js); the open-world counters come with wave 2
mountHours({ scene, now: () => ({ year: TOWN.year, day, hour }), seed: Q.get('seed') || 'n1m21n', say: t => say(t) });   // S4: buildings shut, lit, watched by their hours (open/hoursfx.js)
// Block D: the real sun for the town's latitude (~19 N) on this day of the year. x east, z south, y up; local solar time
const LAT = 19 * Math.PI / 180;
const GLOOM = Q.has('nogloom') ? 0 : 1;
let shadowOn = 0;
function sunDir(h, d) {
  const dec = -23.44 * Math.PI / 180 * Math.cos(2 * Math.PI * (d + 10) / 365), H = (h - 12) * 15 * Math.PI / 180;
  const el = Math.asin(Math.sin(LAT) * Math.sin(dec) + Math.cos(LAT) * Math.cos(dec) * Math.cos(H));
  // azimuth from north toward east
  const az = Math.atan2(-Math.sin(H) * Math.cos(dec), Math.sin(dec) * Math.cos(LAT) - Math.cos(dec) * Math.sin(LAT) * Math.cos(H));
  return new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
}
// the moon's phase, 0 new .. 0.5 full; new moon on day 17 (18 Jan 2026), 29.53 days a month
const moonPhase = () => (((day - 17 + hour / 24) / 29.53) % 1 + 1) % 1;
const moonState = { dir: new THREE.Vector3(), illum: 0, k: 0 };
let litKey = -1; const litHome = new Map(), homeIn = townAgentsIn(TOWN);   // step 17: lit homes this quarter hour
let skyRain = 0;                  // the rain as the sky shows it: eases to the live rain over a few seconds
const STORM_DIM = 0.25;           // [S] sunlight lost under a full downpour's cloud
let heroHid = false;
const LENS_CLOSE = 0.85;       // [S: a shape] metres from the lens to his chest or head under which his own body is hidden
function setSky() {
  let a = SKY[0], b = SKY[1];
  for (let k = 0; k < SKY.length - 1; k++) if (hour >= SKY[k][0] && hour <= SKY[k + 1][0]) { a = SKY[k]; b = SKY[k + 1]; break; }
  const t = (hour - a[0]) / Math.max(0.001, b[0] - a[0]);
  const top = a[1].clone().lerp(b[1], t), hor = a[2].clone().lerp(b[2], t);
  // owner pick 2026-12-06: mornings and dusk cool and gloomy (blue-grey sky and haze, a pale tired sun, thicker mist), gone by ~10:00. ?nogloom: the old warm dawn
  const gloom = GLOOM * Math.max(Math.exp(-(((hour - 7.5) / 1.6) ** 2)), 0.9 * Math.exp(-(((hour - 17.8) / 1.4) ** 2)));   // and dusk (owner pick: gloomier too)
  top.lerp(C('#7D8FA6'), 0.6 * gloom); hor.lerp(C('#A7B1BE'), 0.7 * gloom);
  top.lerp(C('#5E7088'), 0.6 * skyRain); hor.lerp(C('#8E99A8'), 0.6 * skyRain);   // 35 nature r2: rain cloud overhead, as heavy as the rain
  sky.material.uniforms.uTop.value.copy(top); sky.material.uniforms.uHor.value.copy(hor);
  const sun = sunDir(hour, day);
  sky.material.uniforms.uSun.value.copy(sun);
  const night = THREE.MathUtils.clamp(1 - THREE.MathUtils.smoothstep(sun.y, -0.12, 0.2), 0, 1) * 0.72;
  for (const gl of NIGHT_GLOWS) { let t = gl; while (t.parent) t = t.parent; if (t === scene) gl.userData.glowSeen = true; else if (stale(gl, gl.userData.glowSeen)) NIGHT_GLOWS.delete(gl); }   // chunks gone
  // step 17 (D15, windows by household): a home's windows light only while one of its household is in and awake by
  // their own day (game.js agentsIn, the occupancy count), read each quarter hour
  const qk = Math.floor((day * 24 + hour) * 4); if (qk !== litKey) { litKey = qk; litHome.clear(); shared.uHome.value = homeShare(); }
  for (const gl of NIGHT_GLOWS) { const L = gl.userData.home;
    gl.visible = night > 0.3 && (!L || (litHome.get(L) ?? litHome.set(L, homeIn({ type: 'home', src: L }, day % 365 * 1440 + Math.round(hour * 60)) > 0).get(L))); }
  setPools(THREE.MathUtils.smoothstep(night, 0.25, 0.6));           // the baked lamp pools (pools.js) fade in with the lamps
  shared.uNight.value = night; sky.material.uniforms.uNight.value = night / 0.72; sea.material.uniforms.uNight.value = night * 0.8;
  // sunlight: white-gold at noon, deep amber near the horizon; shadows take the sky's blue, faces that look up get sky fill
  const elev = Math.max(0, sun.y), warm = 1 - THREE.MathUtils.smoothstep(elev, 0.05, 0.55);
  const sunCol = new THREE.Color('#FFF6E8').lerp(C('#FFD2A0'), warm).lerp(C('#DCE2EA'), 0.6 * gloom).multiplyScalar(1 - 0.3 * gloom).lerp(C('#A4AEBE'), 0.5 * skyRain).multiplyScalar(1 - STORM_DIM * skyRain);
  sky.material.uniforms.uSunCol.value.copy(sunCol).lerp(C('#FFFFFF'), 0.25);
  shared.uSun.value.copy(sun); shared.uSunCol.value.copy(sunCol).multiplyScalar(1.03); shared.uHemi.value = 1;
  shared.uSkyCol.value.copy(top).lerp(hor, 0.3);
  shared.uShadeCol.value.copy(top).multiplyScalar(0.42).lerp(C('#140B52'), 0.25 + night * 0.6);
  // Block D: the key is the real sun (kept a little above the horizon so it never grazes), and the shadow map uses the
  // same direction, so a lit face and its cast shadow always agree. After dark the moon keys, its shadows wait for Block N
  // Block N: after dark the moon keys, from where it is (it trails the sun by its phase), as bright as its lit part; a
  // moonless night keys from a high sky glow, flat, with no shadows. Moon shadows are the sun's map, softer
  const nk = night / 0.72, ph = moonPhase(), moon = sunDir(hour - ph * 24.84, day), illum = (1 - Math.cos(2 * Math.PI * ph)) / 2;
  const moonUp = THREE.MathUtils.smoothstep(moon.y, 0.02, 0.2), moonK = illum * moonUp;
  sky.material.uniforms.uMoon.value.copy(moon); moonState.dir.copy(moon); moonState.illum = illum; moonState.k = moonK;
  const nightKey = new THREE.Vector3(0.3, 0.8, -0.4).normalize().lerp(moon.clone().setY(Math.max(0.15, moon.y)).normalize(), moonUp).normalize();
  shared.uKeyDir.value.copy(night > 0.5 ? nightKey : sun.clone().setY(Math.max(0.12, sun.y)).normalize());
  shared.uSunCol.value.lerp(new THREE.Color(0.62, 0.62, 0.68).lerp(C('#C4D3FF').multiplyScalar(0.92), moonK), THREE.MathUtils.smoothstep(nk, 0.4, 0.75));
  shadowOn = night > 0.5 ? moonK * 0.8 * THREE.MathUtils.smoothstep(nk, 0.75, 0.9)
    : THREE.MathUtils.clamp(1 - night / 0.5, 0, 1) * THREE.MathUtils.smoothstep(sun.y, 0.02, 0.12) * 0.92;
  shared.uShadowP.value.z = nk * 1.5;
  shared.uBounce.value.set('#E8C9A0').multiply(sunCol).multiplyScalar(0.22 * Math.max(0, sun.y) * (1 - night));
  shared.uHazeCol.value.copy(hor);
  // plan 13 air: clear at noon, thicker at the low sun, a ground mist that lies in the morning and lifts by ~9:30, a thin
  // one at dusk; the sun's glow through it is the sky's (same colour), so far faces toward the sun meet the sky
  const low = 1 - THREE.MathUtils.smoothstep(elev, 0.08, 0.5), dawn = Math.exp(-(((hour - 6.8) / 1.6) ** 2)), dusk = Math.exp(-(((hour - 19) / 1.8) ** 2));
  shared.uAir.value.set(AIR_ON * (0.0032 + 0.0026 * low + 0.0012 * night), AIR_ON * (0.004 + 0.06 * dawn * (1 + 0.8 * gloom) + 0.014 * dusk * (1 + 3 * gloom)), 0.32, shared.uAir.value.w);
  shared.uAirSun.value.copy(sky.material.uniforms.uSunCol.value).multiplyScalar(1 - night / 0.72);
  ground.material.color.set('#CFC8B8').lerp(hor, 0.25).multiplyScalar(1 - night * 0.6);
  setGrade(comp.mat.uniforms);
  // clouds: the day's cover from its seed (some days near clear, some heavy), heavier in the gloom; drift with the wind
  const cu = sky.material.uniforms.uCloud.value, dh = Math.sin(day * 12.9898) * 43758.5453 % 1;
  cu.x = CLOUDS * Math.min(0.75, 0.3 + 0.35 * Math.abs(dh) + 0.2 * gloom); cu.y = gloom;
  return night;
}
shared.uReal.value = 1;   // Block M: materials act on light (look.js)
// plan 13 air (look.js air()) does the near layers; the far wall only hides the edge of the built ring. ?noair: the old haze
const AIR_ON = Q.has('noair') ? 0 : 1, CLOUDS = Q.has('noclouds') ? 0 : 1;
shared.uAirKeep.value = Q.has('nokeep') ? 0 : 0.4;   // far things keep a faint shape through the haze (look.js air)
// plan 13 step 3: contact-hardening sun shadows; the sun's spread is drawn wider than the real 0.5 deg (haze and sky soften it). ?nopcss: the old filter
const SUN_SPREAD = Q.has('pcss') ? 0.04 : 0;   // owner pick 2026-12-06: the old filter; ?pcss turns contact hardening back on
const SHAFTS = Q.has('noshafts') ? 0 : 1;   // plan 13 step 5: sun shafts (look.js shaftFrag)
comp.shafts = LOW ? 0 : SHAFTS; shared.uSurf.value = Q.has('nosurf') ? 0 : 1;
comp.motesObj = makeMotes(LOW ? 400 : 1600); scene.add(comp.motesObj); comp.motes = Q.has('nomotes') || LOW ? 0 : 1;   // plan 13 step 5: dust in the sun
comp.bloom = Q.has('nobloom') || LOW ? 0 : 0.35; shared.uRefl.value = Q.has('norefl') ? 0 : 1; shared.uLampSh.value = Q.has('nolampsh') || LOW ? 0 : 1;   // lamp shadows (look.js lampShade)   // plan 13 step 5: bloom + halation strength (look.js bloomDown / bloomUp)
if (sunShadow) shared.uShadowP.value.w = sunShadow.cam.far * SUN_SPREAD;
shared.uHaze.value = 1; shared.uHazeNear.value = LOW ? 70 : AIR_ON ? 100 : 55; shared.uHazeFar.value = LOW ? 150 : AIR_ON ? 215 : 200;
if (LOW) { camera.far = 240; camera.updateProjectionMatrix(); }
// with the horizon drawn, the far wall moves out to the far plane: the ring's edge no longer needs hiding
if (HORIZON) { shared.uHazeNear.value = LOW ? 180 : 260; shared.uHazeFar.value = LOW ? 900 : 1500; camera.far = LOW ? 900 : 1500; camera.updateProjectionMatrix(); }

// ------------------------------------------------------------------------------------------------ chunks
const RF = LOW ? { i: 2, j: 2 } : { i: 2, j: 3 }, RF0 = { ...RF }, FULL_D = LOW ? 24 : 30;   // LOW: a nearer ring (the haze hides its edge)                // far ring (chunks), and how near a chunk's edge must be for full detail
const chunks = new Map();                               // key -> { p, lod, g, parked, traffic, people }
const taken = new Set();                                // parked vehicle ids he has moved (they leave the parked bake)
let crowdBase = null;
const distToChunk = (p, x, z) => Math.hypot(Math.max(0, Math.abs(x - p.x) - PX / 2), Math.max(0, Math.abs(z - p.z) - PZ / 2));
// the old alley (src/city.js, the first street, kept as it was): built once on first need, then kept for the session; it
// stands in its chunk at either level of detail. Lane frame (x across, z along, mouth at z 52.2) -> chunk local:
// x = z + OLD_OFF.x, z = OLD_OFF.z - x, so the lane runs along the chunk's street and opens onto the cross road east
const OLD_OFF = { x: L / 2 - 52.2, z: 18 };
let oldAlley = null;
function oldAlleyOf(p) {
  if (oldAlley) return oldAlley;
  const sol = [], toW = (x, z) => [p.x + z + OLD_OFF.x, p.z + OLD_OFF.z - x];
  const city = buildCity({
    solid: (x0, z0, x1, z1) => { const [ax, az] = toW(x0, z0), [bx, bz] = toW(x1, z1); sol.push([Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz)]); },
    embed: { phase: () => (isNight ? 'night' : hour >= 5 && hour < 7 ? 'dawn' : hour >= 17 && hour < 19.5 ? 'dusk' : 'day') },
  });
  city.group.rotation.y = Math.PI / 2; city.group.position.set(p.x + OLD_OFF.x, 0, p.z + OLD_OFF.z);
  oldAlley = { city, solids: sol, lane: new THREE.Vector3(), toLane(x, z) { return this.lane.set(OLD_OFF.z - (z - p.z), 0, x - p.x - OLD_OFF.x); } };
  return oldAlley;
}
function solidsOf(p) {
  if (p.solids) return p.solids;
  if (p.oldAlley) return (p.solids = [...citySolids(p), ...oldAlleyOf(p).solids]);
  if (p.zone === 'city') p.solids = p.edge ? [...citySolids(p), ...laneSolids(p)] : citySolids(p);
  else if (p.zone === 'beach' || p.zone === 'jungle' || p.zone === 'country') { p.items = planNature(p); p.solids = natureSolids(p, p.items); }
  else p.solids = [];
  return p.solids;
}
// plan 26 D3: pop-in. A chunk that appears or changes detail (far <-> full, a relight at dusk) cross-fades over FADE s on
// the cut-away's dither, never a swap: the new group comes in on per-mesh copies of its materials (uCut 1 -> 0), the old
// one goes out on the other half of the same pattern (uCut -1 -> 0) and is dropped at the end, so every pixel is drawn
// once. After a teleport (a cut: cutT) chunks just appear. A mesh with no uCut (the plant instancer) still swaps
const FADE = 0.6, fades = [], NOFADE = Q.has('nofade');
let cutT = 0;
// the copies are made in the originals' order (three draws by material id), one per material: where two faces lie in the
// same place the same one stays in front through the fade
function fadeMats(g, v) {
  const meshes = [], copy = new Map();
  g.traverse(o => { const m = o.material; if (o.isMesh && !Array.isArray(m) && m?.uniforms?.uCut) meshes.push(o); });
  return meshes.sort((a, b) => a.material.id - b.material.id).map(o => {
    const m = o.material; let n = copy.get(m);
    if (!n) { n = new THREE.ShaderMaterial({ vertexShader: m.vertexShader, fragmentShader: m.fragmentShader, defines: m.defines, side: m.side,
        transparent: m.transparent, depthWrite: m.depthWrite, depthTest: m.depthTest, blending: m.blending, toneMapped: m.toneMapped,
        polygonOffset: m.polygonOffset, polygonOffsetFactor: m.polygonOffsetFactor, polygonOffsetUnits: m.polygonOffsetUnits,
        uniforms: { ...m.uniforms, uCut: { value: v }, uStub: { value: -1e4 } } });
      n.name = m.name; n.userData = m.userData; copy.set(m, n); }
    o.material = n; return [o, m, n]; });
}
function endFade(F) {
  for (const [o, m, n] of F.in) { o.material = m; n.dispose(); }
  if (F.old) { scene.remove(F.old); forgetParts(F.old); release(F.old); }
  for (const [, , n] of F.out) n.dispose();
  const k = fades.indexOf(F); if (k >= 0) fades.splice(k, 1);
}
function startFade(g, old) {
  for (const F of [...fades]) if (F.g === old || F.old === g) endFade(F);   // a group already mid-fade settles first
  if (NOFADE || cutT > 0) { if (old) endFade({ in: [], out: [], old }); return; }
  fades.push({ g, old, t: 0, in: fadeMats(g, 1), out: old ? fadeMats(old, -1) : [] });
}
function stepFades(dt) {
  cutT = Math.max(0, cutT - dt);
  for (const F of [...fades]) {
    const c = Math.min(1, (F.t += dt) / FADE);
    if (c >= 1) { endFade(F); continue; }
    for (const [, , n] of F.in) n.uniforms.uCut.value = 1 - c;
    for (const [, , n] of F.out) n.uniforms.uCut.value = -(1 - c);
  }
}
// a street (or a left inside) going: every list that holds a part of it lets go now, not when it is next looked at
function forgetParts(g) {
  forgetUse(g); forgetHours(g);
  for (const o of INSIDES) if (within(o, g)) INSIDES.delete(o);
  for (const o of NIGHT_GLOWS) if (within(o, g)) NIGHT_GLOWS.delete(o);
  for (const q of SHUTTERS) if (within(q.g, g)) SHUTTERS.delete(q);
}
const dropPeople = o => { scene.remove(o); o.traverse(m => m.userData.free?.()); };
// one person going for good: their own painted face, clothes and skeleton leave the graphics card with their meshes
// (crowd.js userData.free); geometry alone left every keeper's and waiter's pictures behind on each visit
const freePerson = g => { if (g.userData.free) g.userData.free(); else g.traverse(m => m.geometry?.dispose?.()); };
function dispose(c, keep = false) {
  for (const F of [...fades]) if (F.g === c.g || F.g === c.parked) endFade(F);
  S3.remove(c.p.key); S3.remove(c.p.key + ':parked'); KN.chunkOut(c, keep);
  if (c.old) { scene.remove(c.old); c.old = null; }                                      // the old alley is kept, never disposed
  for (const k of ['g', 'parked', 'traffic', 'people', 'visitors', 'yard']) { const o = c[k]?.group || c[k]; if (!o) continue; if (k === 'people' || k === 'visitors' || k === 'yard') dropPeople(o); else { scene.remove(o); forgetParts(o); release(o); } }
  c.g = c.parked = c.traffic = c.people = c.visitors = c.yard = null; c.visitAt = null; c.lights = null; c.rooms = null;
}
// the parked vehicles of a chunk in one bake (rebuilt when he takes one)
// 35 physics r2: what the street remembers lying in this chunk (marks.js) is laid down as it was; the save carries it
function layMarks(c) {
  if (!c.kn) return;
  const down = new Map(onStreet(TOWN, day).down.map(m => [m.id, m]));
  let two = false;
  for (const it of c.kn.items) { const m = down.get(it.id); if (!m || KN.knocked.has(it.id) || m.type !== it.type) continue; KN.layDown(c, it, { ...m, z: m.z + (TOWN._dz || 0) }); two ||= it.type === 'two'; }
  if (two) bakeParked(c);
  // 35 nature r1: a storm day's gust (green.js gustOn) that outweighs a bin (tipGust) has blown the street's bins over,
  // downwind: the same count the paper prints tomorrow, lying where the wind left them. He can stand them back up
  const gust = gustOn(TOWN, day);
  if (gust >= tipGust()) for (const it of c.kn.items) if (it.type === 'bin' && !KN.knocked.has(it.id)) KN.knock(c, it, WIND.dir[0] * BLOWN * gust, WIND.dir[1] * BLOWN * gust, 'bump', makeTwo);
}
// 35 physics r2 (Interaction): a knocked bin or parked two-wheeler lying still within reach, and standing it back up
const REACH_DOWN = 1.6;
function nearestDown() {
  let best = null, bd = REACH_DOWN;
  for (const b of KN.live) { if (!b.settled || /^(down|mine):/.test(b.id)) continue; const d = Math.hypot(b.obj.position.x - H.pos.x, b.obj.position.z - H.pos.z); if (d < bd) { bd = d; best = b; } }
  return best;
}
// 35 physics r3 (Interaction): G lifts a fallen bin; carried at his hands; E sets it down standing, G throws it
let carried = null;
function liftDown(b) { if (!KN.lift(b)) return say('Too heavy to lift.'); carried = b; stoodUp(TOWN, b.id); audio.fx('bump', { band: 'brush', mat: 'metal' }); say('You pick the bin up.'); }
function carryTick() {
  if (!carried) return;
  if (ride || inside || !KN.live.includes(carried)) { carried = null; return; }
  const f = CARRY.hand, x = H.pos.x + Math.sin(H.yaw) * f, z = H.pos.z + Math.cos(H.yaw) * f;
  KN.hold(carried, x, H.pos.y + CARRY.up, z, H.yaw);
}
function letGo(thrown) {
  const b = carried; if (!b) return; carried = null;
  const v = thrown ? CARRY.throw : 0, r = KN.toss(b, Math.sin(H.yaw) * v + (thrown ? Math.sin(H.yaw) * H.speed : 0), Math.cos(H.yaw) * v + (thrown ? Math.cos(H.yaw) * H.speed : 0), thrown ? CARRY.lob : 0);
  if (r === 'down') { stoodUp(TOWN, b.id); stoodInWind(b); say('You set the bin down.'); }
  else { audio.fx('bump', { band: 'brush', mat: 'body' }); say('You throw the bin.'); }
}
const fineDay = new Set();                                 // one booking a person a crash (a body is hit over several frames)
// 35 nature r2 (Edge cases): a bin stood up while the gale still blows goes over again
const BLOW_AGAIN = 3;             // [S] seconds on its feet before the next gust takes it
const standing = [];
function stoodInWind(b) { if (b.type === 'bin' && gustOn(TOWN, day) >= tipGust()) standing.push({ id: b.id, chunk: b.chunk, t: BLOW_AGAIN }); }
function blowTick(dt) {
  for (let i = standing.length - 1; i >= 0; i--) {
    const s = standing[i]; if ((s.t -= dt) > 0) continue;
    standing.splice(i, 1);
    const c = chunks.get(s.chunk), it = c?.kn?.items.find(q => q.id === s.id), gust = gustOn(TOWN, day);
    if (!it || KN.knocked.has(s.id) || gust < tipGust()) continue;
    KN.knock(c, it, WIND.dir[0] * BLOWN * gust, WIND.dir[1] * BLOWN * gust, 'bump', makeTwo);
    audio.fx('bump', { band: 'brush', mat: 'metal' }); say('The wind has the bin over again.');
  }
}
function standBack(b) {
  if (!KN.right(b)) return; stoodUp(TOWN, b.id); stoodInWind(b);
  const c = chunks.get(b.chunk); if (b.type === 'two' && c) bakeParked(c);
  audio.fx('bump', { band: 'brush', mat: 'metal' });
  say(b.type === 'bin' ? 'You stand the bin back up.' : 'You heave the two-wheeler back onto its stand.');
}
// 35 physics r2 (Look): the pieces and road marks still lying (marks.js), near him; redrawn when they change
let marksTick = 0;
const MARKS_NEAR = 150, marksG = new THREE.Group(); scene.add(marksG); let marksSig = '';
const MARK_MAT = { glass: new THREE.MeshBasicMaterial({ color: 0x8fa6ac, transparent: true, opacity: 0.8 }), plastic: toon('#2a2a2c'), produce: toon('#c9772e'),
  scuff: new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.35, depthWrite: false }) };
// 35 physical (physics): each stuff breaks its own way: glass in thin sharp three-sided shards, a body panel in thick
// bent pieces, produce in squashed rounds; every piece its own size and tilt (seeded by where it lies), so a heap reads
// as broken things, not as chips
const shard = (pts, depth) => { const sh = new THREE.Shape(); pts.forEach(([x, y], i) => i ? sh.lineTo(x, y) : sh.moveTo(x, y)); return new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false }).rotateX(-Math.PI / 2); };   // flat on the ground, y 0 to depth
const BITS = { glass: shard([[-0.04, -0.02], [0.05, -0.01], [-0.01, 0.045]], 0.005), plastic: shard([[-0.05, -0.03], [0.04, -0.035], [0.06, 0.01], [0.01, 0.03], [-0.045, 0.02]], 0.016), produce: new THREE.SphereGeometry(0.035, 8, 6).scale(1, 0.55, 1).translate(0, 0.019, 0) };
const SPRAY = { glass: 8, plastic: 2, produce: 1, r: 0.25 };   // [S] slivers drawn per stored piece, and how far they spray from it (m)
const BIT = new THREE.BoxGeometry(0.06, 0.012, 0.045), SCUFF = new THREE.PlaneGeometry(0.22, 1).rotateX(-Math.PI / 2);
// what a mark lies on: the walk, a ramp or the road, whichever is the top surface there (the knocked props' floor)
const markFloor = (x, z) => { const g = groundAt(WORLD, x, z); return KN.floorAt ? KN.floorAt(x, z, g + 1) : g; };
function drawMarks() {
  const S = onStreet(TOWN, day), dz = TOWN._dz || 0, px = H.pos.x, pz = H.pos.z;
  const debris = S.debris.filter(d => Math.hypot(d.x - px, d.z + dz - pz) < MARKS_NEAR), scuffs = S.scuffs.filter(q => Math.hypot(q.x - px, q.z + dz - pz) < MARKS_NEAR);
  const sig = day + ':' + debris.map(d => d.x + d.z + d.band).join() + '|' + scuffs.map(q => q.x + q.z).join(); if (sig === marksSig) return; marksSig = sig;
  for (const m of marksG.children) m.dispose?.(); marksG.clear();
  townLife?.setSpots?.(freshSpots(TOWN, day).map(q => ({ ...q, z: q.z + dz })));              // walkers step round them
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), at = new THREE.Vector3();
  for (const mat of ['glass', 'plastic', 'produce']) {
    // a stored piece (marks.js) stands for where a piece came to rest; glass shatters, so each glass piece is drawn as a
    // spray of slivers round it, a panel as a piece and a chip, produce as itself (seeded by where it lies, so it holds still)
    const per = SPRAY[mat] || 1, bits = debris.filter(d => d.mat === mat).flatMap(d => d.bits).flatMap(([x, z, r]) => {
      const out = [[x, z, r]]; for (let j = 1; j < per; j++) { const h = Math.abs(Math.sin(x * 91.7 + z * 37.3 + j * 12.9) * 43758.5453) % 1, a = h * 6.283, d = SPRAY.r * Math.sqrt((h * 7.31) % 1); out.push([x + Math.cos(a) * d, z + Math.sin(a) * d, r + j]); }
      return out; }); if (!bits.length) continue;
    const im = new THREE.InstancedMesh(BITS[mat] || BIT, MARK_MAT[mat], bits.length), sc = new THREE.Vector3();
    bits.forEach(([x, z, r], i) => { const wz = z + dz, top = markFloor(x, wz), k = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1, big = 0.6 + 0.9 * k, tilt = mat === 'produce' ? 0 : (k - 0.5) * 0.35;
      im.setMatrixAt(i, m4.compose(at.set(x, top + 0.002, wz), q.setFromEuler(e.set(tilt, r * 2, tilt * 0.6)), sc.set(big, mat === 'plastic' ? 0.7 + 0.6 * k : 1, big))); });
    marksG.add(im);
  }
  if (scuffs.length) {
    const im = new THREE.InstancedMesh(SCUFF, MARK_MAT.scuff, scuffs.length);
    scuffs.forEach((k, i) => { const wz = k.z + dz; im.setMatrixAt(i, m4.compose(at.set(k.x, markFloor(k.x, wz) + 0.008, wz), q.setFromEuler(e.set(0, k.ry, 0)), new THREE.Vector3(1, 1, k.len))); });
    marksG.add(im);
  }
}
// 35 physics r2 (markets -> physics): a ride into a market stall hard enough spills its goods; the seller loses the takings
const STALL_R = 1.4;
function stallStrike() {
  if (!ride || Math.abs(ride.v) < 4) return;
  const p = ride.live.g.position, bd = bandOf(Math.abs(ride.v)); if (bd !== 'hit' && bd !== 'crash') return;
  for (const c of chunks.values()) for (const st of c.g?.userData?.stalls || []) {
    if (Math.hypot(st.x - p.x, st.z - p.z) > STALL_R) continue;
    const r = spilled(TOWN, { at: { x: st.x, z: st.z }, band: bd, day, id: st.id, seed: (Math.round(st.x * 31) ^ day) >>> 0, pay: n => { const k = Math.min(n, Math.max(0, H.money)); H.money -= k; return k; } });
    if (!r) continue;
    audio.fx('bump', { band: bd, mat: 'wood' }); ride.v *= 0.4; marksSig = '';
    say(r.hh == null ? 'The stall goes over; its goods roll across the road.' : r.short > 0 ? `The stall goes over. You give the seller ${money(r.paid)}; you still owe ${money(r.short)}.` : `The stall goes over. You pay the seller ${money(r.paid)} for the goods.`);
  }
}
// 35 physics r3 (Society): the fine line rung at a police outpost pays his open cases, oldest first, the line's price toward them
function payFines(credit) {
  if (!finesDue(TOWN, day).length) return;
  const r = settleFines(TOWN, day, a => { const k = Math.min(a, credit + Math.max(0, H.money)); H.money -= Math.max(0, k - credit); credit = Math.max(0, credit - k); return k; });
  if (r.paid) pay(TOWN, 'ext:visitor', 'ext:council', r.paid, 'fines');
  const left = finesDue(TOWN, day).reduce((s, c) => s + c.amount, 0);
  say(r.paid ? `You pay ${money(r.paid)} in fines${left ? `; ${money(left)} still owed` : '; nothing left owing'}.` : 'You have not enough to pay the fine.');
}
// 35 physics r3 (Readability): what he owes for his knocks, always on screen while he owes it: fines with the nearest
// police outpost's distance, and what households hold against him
function duesLine() {
  const f = finesDue(TOWN, day).reduce((s, c) => s + c.amount, 0), o = TOWN._owed?.year === TOWN.year ? [...TOWN._owed.m.values()].reduce((s, v) => s + v, 0) : 0;
  if (!f && !o) return '';
  let po = null, pd = Infinity; if (f) for (const q of ERR_PLACES || []) if (q.name === 'police outpost') { const d = Math.hypot(q.x - H.pos.x, q.z - H.pos.z); if (d < pd) { pd = d; po = q; } }
  return [f && `fine ${money(f)}${po ? ` · police outpost ${pd < 1000 ? Math.round(pd / 10) * 10 + ' m' : (pd / 1000).toFixed(1) + ' km'}` : ''}`, o && `owed to households ${money(o)}`].filter(Boolean).join(' · ');
}
function saveMarks() {
  for (const b of KN.live) if (!b.settled && !/^(down|mine):/.test(b.id)) {           // 35 physics r3 (Edge): one still moving or in his hands is kept lying where it is
    const o = b.obj.position; laidDown(TOWN, { id: b.id, type: b.type, at: { x: o.x, z: o.z }, ry: b.ry, dx: b.dx || Math.sin(H.yaw), dz: b.dz || Math.cos(H.yaw), day });
  }
  try { localStorage.setItem(MARKS_KEY, JSON.stringify({ ...saveOf(TOWN), fines: finesSave(TOWN) })); } catch { /* private mode */ }
}
// a town chunk's parked cars are built in the chunk's own steps, one at a time (all at once took up to 112 ms of a frame)
// the parked cars of a chunk being built, built and baked ahead in steps (baked when it was put in, a street of them ran
// 32-51 ms in one frame). p.pre: the baked mesh and the cars in it; it is used only if the same cars are still parked
function parkedGroup(list, pre) {
  const g = new THREE.Group();
  for (const v of list) { const live = pre?.get(v.id) || buildVehicle(v.plan); live.g.position.set(v.x, v.y + groundAt(WORLD, v.x, v.z) - (v.y ? 0.15 : 0) + (v.y ? 0.15 : 0), v.z); live.g.rotation.y = v.ry; if (live.lean) live.g.rotation.z = 0.12; g.add(live.g); }
  return g;
}
const parkedIds = list => list.map(v => v.id).join(',');
const stillParked = p => (p.vehicles || []).filter(v => !taken.has(v.id) && !KN.knocked.has(v.id));
function* parkedAhead(p) {
  if (p.pre) { p.pre.mesh?.traverse(m => m.geometry?.dispose()); p.pre = null; }   // a build of this chunk that was given up
  const list = stillParked(p), live = new Map();
  for (const v of list) { live.set(v.id, buildVehicle(v.plan)); if (stepDue()) yield 'parked'; }
  if (!list.length) return;
  const g = parkedGroup(list, live), mesh = yield* bakeSteps(g); g.traverse(m => m.geometry?.dispose());
  p.pre = { ids: parkedIds(list), mesh };
}
function bakeParked(c) {
  if (c.parked) { scene.remove(c.parked); c.parked.traverse(m => m.geometry?.dispose()); c.parked = null; }
  const list = stillParked(c.p), pre = c.p.pre; c.p.pre = null;
  if (pre && pre.ids !== parkedIds(list)) pre.mesh.traverse(m => m.geometry?.dispose());   // one taken or knocked while it was being built
  if (!list.length) return;
  if (pre && pre.ids === parkedIds(list)) c.parked = pre.mesh;
  else { const g = parkedGroup(list, null); c.parked = bake(g); g.traverse(m => m.geometry?.dispose()); }
  scene.add(c.parked);
  c.parked.updateMatrixWorld(true); S3.add(c.p.key + ':parked', c.parked);
}
// the spiral town's moving life: cars and walkers on the roads near him (townlife.js). ?life=0 turns it off (A/B)
// step 12 (31 T4.2): the town's trips under way now over a weekday's at 11:00 (the hour roadspec DENSITY was set from):
// the median of this week's seven days at 11, so five workdays outvote the rest days
const tripsNow = () => { const ref = [0, 1, 2, 3, 4, 5, 6].map(k => tripsUnderway(TOWN, day - (day % 7) + k, 11)).sort((a, b) => a - b)[3]; return ref > 0 ? tripsUnderway(TOWN, day, hour) / ref : 1; };
// who walks a town road: the townspeople out walking now (day.js crowdAt), each on one road (their id hashed over the
// roads he is among, so no one walks two at once), as many as the road's walk holds; the rest of the walk is passers-by
// Bonds r1: who walks with whom: a household, or two courting (each other's court), one road and side by side
const walkKey = id => { const P = TOWN.people[id]; return P.court != null && TOWN.people[P.court]?.court === id ? 'c' + Math.min(id, P.court) : P.hh ?? id; };
const whoOnRoad = (k, n, keys) => { const i = keys.indexOf(k); if (i < 0) return []; return townCrowd().street.filter(q => q.act !== 'sitting out' && q.act !== 'selling' && q.act !== 'buying' && hash32(`road/${walkKey(q.id)}`) % keys.length === i).sort((x, y) => String(walkKey(x.id)).localeCompare(String(walkKey(y.id)))).slice(0, n).map(q => { const L = lookPid(q.id), p = TOWN.people[L.pid]; return { ...L, ...wearFor(q.id, q.act), act: q.act, hh: walkKey(q.id), spouse: p?.spouse ?? null, court: p?.court ?? null }; }); };
// those sitting out now, each at the front door of the home they live in (townlife.js gives them a stool there)
const sittingOut = () => townCrowd().street.filter(q => q.act === 'sitting out').flatMap(q => { const P = TOWN.people[q.id], L = TOWN._plan?.E.H.get(P.hh)?.lot; if (!L) return [];
  const d = lotDoor(L); return [{ ...lookPid(q.id), x: d.x, z: d.z + SPIRAL.dz, w: L.w }]; });
// someone else's footfall: heard when they are near him, quieter with distance
// a townsperson's step as loud as his own (recorded at 0.5) from his feet, falling off as one over the distance (a point
// source in the open), faded out over the last two metres before it is no longer played
const EAR_FEET = 1.5, STEP_GAIN = 0.5, STEP_HEARD = 9;
function theirStep(x, z) { if (inside) return; const d = Math.hypot(x - H.pos.x, z - H.pos.z); if (d < STEP_HEARD) audio.fx('theirstep', { at: { x, y: H.pos.y, z }, gain: STEP_GAIN * Math.min(1, EAR_FEET / d) * Math.min(1, (STEP_HEARD - d) / 2) }); }
// someone talking near him: a syllable each time their mouth opens (pedestrians.js mouthAt), their pitch their own
function theirVoice(x, z, vowel, seed) { const d = Math.hypot(x - H.pos.x, z - H.pos.z); if (d < 7 && !inside) audio.fx('theirvoice', { at: { x, y: H.pos.y, z }, gain: 0.07 * (1 - d / 7), f: 105 + (Math.abs(seed * 37) % 130), vowel }); }
const townLife = SPIRAL ? makeTownLife({ world: WORLD, town: SPIRAL, scene, low: LOW, step: (x, z) => theirStep(x, z), voice: (...a) => theirVoice(...a), trips: tripsNow, who: whoOnRoad, sitters: sittingOut, rides: () => ridesUnderway(TOWN, day, hour, dayOf), wet: () => (WET.rain || 0) > 0.2, solids: () => S3, parked: parkedCars, homes: () => HOME_SITES, groundAt: (x, z) => groundAt(WORLD, x, z), off: Q.get('life') === '0', crowdBase: () => crowdBase, horn: p => audio.fx('horn', p ? { at: { x: p.x, y: H.pos.y, z: p.z } } : {}),
  fallKit: { floorAt: (x, z, f) => FALLKIT.floorAt(x, z, f), wall: (...a) => FALLKIT.wall(...a), out3: (...a) => FALLKIT.out3(...a), inside: (...a) => FALLKIT.inside(...a), free: (x, z) => FALLKIT.free(x, z) },   // C6: FALLKIT is made after
  downTwo: (m, kind, vx, vz, band) => { const [i, j] = chunkOf(m.position.x, m.position.z), key = `${i},${j}`, c = chunks.get(key) || { p: { key } };
    m.updateWorldMatrix(true, true); const ry = m.rotation.y; KN.knock(c, { id: 'down:' + (++mineN), type: 'two', kind, obj: m, x: m.position.x, z: m.position.z, y: m.position.y, ry }, vx, vz, band); },
  makeCar: (seed, kind) => { const plan = planVehicle(seed, { kind }), live = buildVehicle(plan), crank = live.crank;
    if (crank) crank.removeFromParent();                   // plan 22 R2: a bicycle's crank stays its own group (it turns), the rest is one bake
    const m = bake(live.g); live.g.traverse(o => o.geometry?.dispose()); if (crank) m.add(bakeCrank(crank));
    const sz = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3());   // plan 22 R1: its real footprint (+z is forward), for the lane's gaps and boxes
    let wheel = null; if (live.grips && live.wheelMesh) { live.g.updateMatrixWorld(true); wheel = live.grips.map(p => live.g.worldToLocal(live.wheelMesh.localToWorld(new THREE.Vector3(...p))).toArray()); }   // plan 24 V1: the driver's hands, in the car's frame
    return { m, len: Math.max(sz.z, live.len || 0), wid: Math.max(sz.x, live.wid || 0), ride: live.ride, seat: live.seat, bars: live.bars, pegs: live.pegs, pedals: live.pedals, wheel, paint: plan.paint }; } }) : null;
// speed: a crank's disc, arms and pedals merged by material (it turns as one piece); the two arms stay as empty
// groups, which the rider's feet follow (townlife.js)
function bakeCrank(crank) {
  const turn = new THREE.Group(); turn.name = 'crank'; turn.position.copy(crank.position); crank.position.set(0, 0, 0);
  const arms = crank.children.filter(o => o.isGroup).map(a => { const g = new THREE.Group(); g.rotation.copy(a.rotation); return g; });
  const one = bake(crank); crank.traverse(o => o.geometry?.dispose());
  turn.add(...one.children.filter(o => o.isMesh), ...arms);
  return turn;
}
// traffic: a couple of cars per main street, driving their lane and looping over the chunk (+x on the south lane)
function makeTraffic(c) {
  const st = c.p.st; if (!st || st.road < (BUG ? 4.4 : 6)) return null;   // planted-bug runs also get cars on the narrower streets: the town has no 6 m road now, and the car detectors need cars to prove themselves
  const r = rng(childSeed(c.p.seed, 'traffic')), cars = [], g = new THREE.Group();
  const n = r.int(2, 4);
  for (let k = 0; k < n; k++) {
    const own = ridesUnderway(TOWN, day, hour, dayOf), list = own.now.length ? own.now : own.stock.map(v => ({ v, w: 1 }));   // a household's own vehicle (social/travel.js)
    if (!list.length) break;
    const dir = k % 2 ? -1 : 1, live = buildVehicle(planVehicle(childSeed(c.p.seed, 't' + k), { kind: r.weighted(list.map(o => [o.v, o.w])).model }));
    const baked = bake(live.g); live.g.traverse(m => m.geometry?.dispose());
    const lane = laneZ(st, dir, live.ride !== 'car');                    // plan 10 C2: clear of the parked strip
    baked.position.set(c.p.x + (BUG === 'nondet' ? Math.random() - 0.5 : (k + r.range(0, 0.6)) / n - 0.5) * L, 0, c.p.z + lane); baked.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2; g.add(baked);
    if (BUG === 'flip') baked.rotation.z = Math.PI;
    const d = driverOf(childSeed(c.p.seed, 't' + k), live.ride); if (BUG === 'speed') d.v0 = 60;
    cars.push({ m: baked, dir, lz: lane, v: BUG === 'speed' ? 60 : d.v0 * 0.7, d, len: live.len || 2, wid: live.wid || 0.8, x0: c.p.x - L / 2 - CW / 2, x1: c.p.x + L / 2 + CW / 2, ride: live.ride, lane: dir > 0 ? 'e' : 'w' });   // one queue per direction: bikes follow cars, never ride through them
    placeCar(c, cars[cars.length - 1]);
  }
  if (BUG === 'caroverlap') { const m2 = cars[0].m.clone(); g.add(m2); cars.push({ ...cars[0], m: m2, v: cars[0].v * 0.8, d: { ...cars[0].d, v0: 60 } }); }
  // the signal at the zebra: a pelican crossing, a pole at each kerb with car lights facing both ways and a walk light
  let sig = null, lamps = [];
  if (st.crossing != null) {
    sig = signalFor(c.p.seed, st.road, st.kind === 'market' ? 200 : 420);
    const lamp = col => new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshBasicMaterial({ color: col }));
    for (const sz of [-1, 1]) {
      const sp = st.shape ? mapPt(st.shape, st.crossing + sz * 1.9, sz * (st.road / 2 + 0.45)) : { x: st.crossing + sz * 1.9, z: sz * (st.road / 2 + 0.45) };
      const px = c.p.x + sp.x, pz = c.p.z + sp.z;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 3.1, 8), new THREE.MeshBasicMaterial({ color: '#2B2838' })); pole.position.set(px, 1.7, pz); g.add(pole);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.95, 0.3), new THREE.MeshBasicMaterial({ color: '#141026' })); head.position.set(px, 2.75, pz); g.add(head);
      const L3 = {};
      for (const [k, col, y] of [['r', '#E8263F', 3.03], ['a', '#F4A52E', 2.75], ['g', '#2EC46B', 2.47]]) for (const fx of [-1, 1]) { const m = lamp(col); m.position.set(px + fx * 0.16, y, pz); g.add(m); (L3[k] ??= []).push(m); }
      const walkHead = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.5, 0.26), new THREE.MeshBasicMaterial({ color: '#141026' })); walkHead.position.set(px, 1.75, pz); g.add(walkHead);
      for (const [k, col, y] of [['wr', '#E8263F', 1.86], ['wg', '#2EC46B', 1.64]]) { const m = lamp(col); m.scale.setScalar(0.8); m.position.set(px, y, pz - sz * 0.14); g.add(m); (L3[k] ??= []).push(m); }
      lamps.push(L3);
    }
    for (const L3 of lamps) for (const k in L3) for (const m of L3[k]) m.userData.col = m.material.color.clone();
  }
  scene.add(g);
  return { group: g, cars, sig, lamps, stopAt: dir => c.p.x + st.crossing - dir * 2.4 };
}
// a car on the street's real ground: its lane is a straight-plan line, mapped through the street's bend, slope and rise
function placeCar(c, t) {
  const sh = c.p.st.shape, base = t.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
  if (!sh) { t.m.position.z = c.p.z + t.lz; return; }
  const lx = t.m.position.x - c.p.x, m = mapPt(sh, lx, t.lz), ahead = mapPt(sh, lx + t.dir * 1.2, t.lz);
  t.m.position.set(t.m.position.x, m.y, c.p.z + m.z); t.m.rotation.set(0, base + m.ry, 0);
  t.m.rotateX(-Math.atan2(ahead.y - m.y, 1.2));                      // nose up a slope, down the other side
}
// one traffic step for a street: IDM on each lane, held at the stop line on amber / red and for anyone on the road
function stepTraffic(c, dt) {
  const T = c.traffic, ph = T.sig ? phaseOf(T.sig, simT) : 'go', red = ph !== 'go';
  for (const L3 of T.lamps) {                                       // lit lamp = full colour, the rest dark
    const on = { r: ph !== 'go' && ph !== 'amber', a: ph === 'amber', g: ph === 'go', wr: ph !== 'walk', wg: ph === 'walk' };
    for (const k in L3) for (const m of L3[k]) m.material.color.copy(m.userData.col).multiplyScalar(on[k] ? 1.25 : 0.18);
  }
  const walkers = (c.people?.onRoad?.() || []).map(p => ({ x: c.p.x + p.x, z: c.p.z + p.z }));   // straight-plan z
  const him = ride ? ride.live.g.position : H.pos, sh = c.p.st.shape;
  const himZ = sh && Math.abs(him.x - c.p.x) < L / 2 ? c.p.z + unmapZ(sh, him.x - c.p.x, him.z - c.p.z) : him.z;
  const lanes = {};
  for (const t of T.cars) (lanes[t.lane] ??= []).push(t);
  for (const k in lanes) {
    const cars = lanes[k], dir = cars[0].dir, z = c.p.z + cars[0].lz, obstacles = [];
    if (!inside && Math.abs(himZ - z) < 1.7 && him.x > cars[0].x0 && him.x < cars[0].x1) obstacles.push({ x: him.x, w: ride ? 2.2 : 0.8 });
    for (const w of walkers) if (Math.abs(w.z - z) < 1.8) obstacles.push({ x: w.x, w: 0.8 });
    for (const t of cars) t.x = t.m.position.x;
    stepLane(cars, dir, cars[0].x0, cars[0].x1, dt, { stop: T.sig ? T.stopAt(dir) : null, red, obstacles });
    for (const t of cars) { t.m.position.x = t.x; placeCar(c, t); }
  }
  T.phase = ph; return ph;
}
let building = 0, isNight = false;                     // full chunks are built lit (windows on) after dark
// Chunks: every chunk in range exists at once at far detail (cheap); full detail is built in steps (generators that yield
// between pieces) within a per-frame budget and swapped in only when complete, so walking never freezes for a street.
let job = null, farJob = null;                          // { p, lod, night, gen, ms } the full chunk being built in steps; farJob a missing one at far detail
const needs = w => {
  const c = chunks.get(w.p.key);
  if (inside && inside.c.p.key === w.p.key && c) return false;      // never rebuild the building he is in
  return !(c && (c.lod === w.lod || (c.lod === 'full' && w.d < FULL_D + 14)) && (c.lod !== 'full' || c.p.zone !== 'city' || c.night === isNight));   // a little hysteresis before dropping detail
};
function streamChunks(x, z, ms = 6) {
  const [ci, cj] = chunkOf(x, z), want = [];
  for (let i = ci - RF.i; i <= ci + RF.i; i++) for (let j = cj - RF.j; j <= cj + RF.j; j++) {
    if (zoneOf(i, j) === 'sea') continue;
    const p = planChunk(WORLD, i, j), d = distToChunk(p, x, z), lod = d < FULL_D ? 'full' : 'far';
    want.push({ p, d, lod });
  }
  const keep = new Set(want.map(w => w.p.key));
  for (const [k, c] of chunks) if (!keep.has(k)) { dispose(c); chunks.delete(k); }
  want.sort((a, b) => (a.lod === b.lod ? a.d - b.d : a.lod === 'full' ? -1 : 1));
  if (TEST) {                                           // tests: whole chunks, a few a call (repeatable runs)
    let nb = 0;
    for (const w of want) { if (!needs(w)) continue; if (nb >= 3) break; buildChunk(w.p, w.lod); building++; nb++; if (w.lod === 'full') break; }
    return;
  }
  if (job && (!keep.has(job.p.key) || job.night !== isNight || want.find(w => w.p.key === job.p.key).lod !== job.lod)) job = null;   // walked off, or night fell: drop it
  const end = performance.now() + ms;
  // no holes: anything missing appears at far detail first. D0 (plan 26): once the town is up, a missing chunk is built
  // in steps too (a far town chunk is 30-200 ms whole), the nearest first; it stays a hole for those few frames, at the
  // edge of the fog
  if (farJob && (!keep.has(farJob.p.key) || chunks.has(farJob.p.key))) farJob = null;
  for (const w of [...want].sort((a, b) => a.d - b.d)) {
    if (chunks.has(w.p.key)) continue;
    if (!chunks.size) { buildChunk(w.p, 'far'); building++; continue; }
    if (!farJob) farJob = { p: w.p, gen: chunkSteps(w.p, 'far'), ms: 0 };
    while (performance.now() < end) {
      const t = STEP.t = performance.now(), r = bgNext(farJob.gen), dt = performance.now() - t; farJob.ms += dt;
      if (STEPS && dt > 8) (window.__slowSteps ||= []).push(['far:' + (farJob.last || farJob.p.zone), Math.round(dt)]);
      if (r.value === 'wait') return;                     // a plan being made off the main thread: the frame gets the rest
      if (!r.done) farJob.last = r.value;
      if (r.done) { placeChunk(farJob.p, 'far', r.value, isNight, farJob.ms); building++; farJob = null; break; }
    }
    if (farJob || performance.now() > end) return;
  }
  while (performance.now() < end) {
    if (!job) {
      const w = want.find(needs); if (!w) return;
      job = { p: w.p, lod: w.lod, night: isNight, gen: chunkSteps(w.p, w.lod), ms: 0, n: 0 };   // dropping detail too goes in steps (a far town chunk took up to 243 ms whole)
    }
    const t = STEP.t = performance.now(), r = bgNext(job.gen), dt = performance.now() - t; job.ms += dt; job.n++;
    if (r.value === 'wait') return;
    // a step is named by the label yielded before it ran (the work after `yield 'x'` is step x)
    const name = job.last || 'start:' + job.p.zone; if (dt > (job.big?.[1] || 0)) job.big = [name, Math.round(dt)];
    if (STEPS && dt > 8) (window.__slowSteps ||= []).push([name, Math.round(dt)]);   // ?steps=1 (tests/walk-perf.mjs): the slow build steps
    if (!r.done) job.last = r.value;
    if (r.done) { placeChunk(job.p, job.lod, r.value, job.night, job.ms); BUILT.at(-1).push('max step ' + job.big); building++; job = null; }
  }
}
// what is left to build around (x, z): chunks missing, and full chunks still to come (the loading screen's measure)
function pendingAround(x, z) {
  const [ci, cj] = chunkOf(x, z); let miss = 0, full = 0;
  for (let i = ci - RF.i; i <= ci + RF.i; i++) for (let j = cj - RF.j; j <= cj + RF.j; j++) {
    if (zoneOf(i, j) === 'sea') continue;
    const p = planChunk(WORLD, i, j), c = chunks.get(p.key);
    if (!c) miss++; else if (distToChunk(p, x, z) < FULL_D && c.lod !== 'full') full++;
  }
  return { miss, full };
}
const BUILT = [];
// plan 12 step 3 (owner pick 2026-12-06): only chosen places open. Each street opens one building (seeded: its stairwell
// and flats, like a friend's place) and every shop with a running business; the rest are closed frontages (shutter
// down on a shop with no business). Set once per plan, before the street is built, so what he sees is what opens
function markOpen(p) {
  if (p.openMarked || p.zone !== 'city' || !p.st?.lots) return; p.openMarked = true;
  const lots = p.st.lots, homes = lots.map((l, k) => l.b.cols.some((c, ci) => c.type === 'unit' && !l.shops.some(s => s.ci === ci)) || l.b.floors > 1 ? k : -1).filter(k => k >= 0);
  p.openLot = homes.length ? homes[rng(childSeed(p.seed ?? hash32(p.key), 'openLot')).int(0, homes.length - 1)] : -1;
  lots.forEach((lot, k) => {
    lot.open = k === p.openLot;
    for (const sh of lot.shops) {
      const site = TOWN.map.siteByKey.get(`${lot.plot || `${p.i},${p.j}:${k}`}:${sh.ci}`), bz = site?.biz != null ? TOWN.biz[site.biz] : null;
      sh.open = !!bz?.open; if (!sh.open && !OPEN_ALL) sh.plan.shut = true;
    }
  });
}
const OPEN_ALL = Q.has('openall');   // work only: every door opens, as before step 3
const opens = (lot, sh) => OPEN_ALL || (sh ? sh.open : lot.open);
// a stepped build may wait for a plan made off the main thread (towngen.js askPlan); a build run whole may not
function bgNext(gen) { const bg = SPIRAL?.planBG; if (bg) bg.on = true; try { return gen.next(); } finally { if (bg) bg.on = false; } }
function* chunkSteps(p, lod) {
  solidsOf(p); markOpen(p);
  if (p.zone === 'town') { const g = yield* SPIRAL.build(p, lod);
    if (lod === 'full') { yield* weldSteps(g, o => NIGHT_GLOWS.has(o)); yield* parkedAhead(p); }   // one draw per material in the block
    return g; }
  if (p.zone !== 'city') return yield* buildNatureSteps(p, p.items, lod);
  if (lod !== 'full') return buildCityFar(p, WORLD);
  const g = yield* buildCityFullSteps(p, WORLD, { night: isNight });
  if (p.edge) { yield 'laneland'; g.add(yield* buildLaneLandSteps(p)); }
  return g;
}
function buildChunk(p, lod) {
  const t0 = performance.now(), it = chunkSteps(p, lod); let r;
  while (!(r = it.next()).done);
  placeChunk(p, lod, r.value, isNight, performance.now() - t0);
}
function placeChunk(p, lod, g, night, ms) {
  const tp = STEPS ? performance.now() : 0, laps = []; let tl = tp; const lap = n => { if (!STEPS) return; const t = performance.now(); laps.push([n, t - tl]); tl = t; };
  const old = chunks.get(p.key), keep = old?.people || null;
  window.__swapHook?.('pre', p, lod, old);                    // plan 26 D3: tests/play/popin.mjs sees each swap
  let ghost = null;                                           // the old group, kept in the scene while it fades out
  if (old) { old.people = null; for (const F of [...fades]) if (F.g === old.g) endFade(F); ghost = old.g; old.g = null; dispose(old, true); }   // a relit street keeps its people
  lap('dispose');
  const c = { p, lod, g, parked: null, traffic: null, people: keep, night };
  g.position.set(p.x, 0, p.z);
  if (p.zone === 'city') {
    if (p.oldAlley) { c.old = oldAlleyOf(p).city.group; scene.add(c.old); }
    if (lod === 'full') { bakeParked(c); c.traffic = makeTraffic(c); }
  }
  lap('city');
  if (p.zone === 'town' && lod === 'full') { bakeParked(c); lap('parked'); KN.chunkIn(c, twoOf(c)); lap('knock'); layMarks(c); lap('marks'); }   // the spiral town's kerbs (towngen parked); its moving life is townlife.js
  S3.add(p.key, g); lap('solids');   // plan 37 A1: far chunks too: their coarse boxes (about 92 % of what full detail stops, tests/solid-far.mjs) stand before the full drawing arrives                // plan 11 P1.1: the parts he stands on and bumps into
  g.userData.still = true; if (c.parked) c.parked.userData.still = true;
  scene.add(g); chunks.set(p.key, c); BUILT.push([p.key, p.zone, lod, Math.round(ms)]);
  lap('add'); startFade(g, ghost);
  for (const o of [c.parked, c.kn?.baked, c.traffic?.group]) if (o) startFade(o, null);   // its parked cars, bins and traffic come in with it
  lap('fade'); c.lights = [...lightsOf(c.g), ...lightsOf(c.old)]; lap('lights');   // Block N: this chunk's night light sources, world space
  c.rooms = roomsOf(c.g); lap('rooms');                               // its declared acoustic rooms, world boxes (src/open/rooms.js)
  window.__swapHook?.('post', p, lod, old);
  if (STEPS && performance.now() - tp > 8) (window.__slowSteps ||= []).push(['place:' + p.zone + ':' + lod + ':' + laps.sort((x, y) => y[1] - x[1]).slice(0, 2).map(([n, t]) => n + ' ' + Math.round(t)).join(','), Math.round(performance.now() - tp)]);   // putting it in is one piece, outside the step budget
}
// the town's whereabouts, worked out once per quarter hour
let crowdKey = '', crowd = null;
function townCrowd() {
  const k = `${day}/${Math.floor(hour * 4)}`;
  if (k !== crowdKey) { crowdKey = k; crowd = crowdAt(TOWN, day, Math.floor(hour * 4) / 4 + 0.125); for (const c of chunks.values()) c.rosterAt = null; }
  return crowd;
}
const inCore = p => p.i >= CORE.i[0] && p.i <= CORE.i[1] && p.j >= CORE.j[0] && p.j <= CORE.j[1];
// step 17: someone who went out under their umbrella today (together.js umbrellaOn, a wet day of the one sky) has it up
// step 17 (D8, from the larder want): someone whose day had a shop stop before now walks with the shopping in hand
// (their own chain, social/day.js dayOf: a 'buying' segment already over). The umbrella wins on a wet day
const boughtBy = id => { const P = TOWN.people[id]; return !!P && dayOf(TOWN, P, day % 365).some(s => s.act === 'buying' && s.t1 <= hour); };
// step 17 (D7, tired): how worn out they ended yesterday (together.js moodOn, the same the talk line says) sets their gait
// 34 W5: a bruise from being knocked down walks the same as being worn out, whichever is the more (jolt.js)
const tiredOf = id => Math.max(moodOn(TOWN, id, day % 365 - 1)?.worn || 0, joltOf(TOWN, id, nowMin())?.hurt || 0);
const lookPid = id => ({ ...lookOf(TOWN, TOWN.people[id]), pid: id, tired: tiredOf(id), ...(umbrellaOn(TOWN, id, day % 365) ? { carry: 'umbrella' } : boughtBy(id) ? { carry: 'veg' } : {}) });
// on the way to or from a post they wear what everyone at it wears inside (world/occupancy_view.js)
const COMMUTE = new Set(['to work', 'from work', 'to the night shift']);
const wearFor = (id, act) => { const q = COMMUTE.has(act) && postOf(TOWN, TOWN.people[id]); return q ? { wear: uniformOf(WORLD, q.role) } : null; };
function rosterOf(c) {                                  // who of the town is on this core street now
  if (!c.rosterAt) { const q = streetPeople(TOWN, townCrowd(), c.p.i, c.p.j, c.p.st.kind === 'alley' ? 12 : c.p.st.kind === 'market' ? 10 : 7); c.rosterAt = q.map(x => x.id); c.rosterAct = new Map(q.map(x => [x.id, x.act])); c.roster = new Set(c.rosterAt); }
  return c.rosterAt;
}
// people: only on the street he is on and its neighbours, built one street at a time
function streamPeople(x, z) {
  if (!crowdBase) return;
  let n = 0, grew = false;
  for (const c of chunks.values()) {
    if (!grew && c.people?.pending) { c.people.grow(TEST ? Infinity : 3); grew = true; }  // one street fills up a little each frame
    const d = distToChunk(c.p, x, z);
    const near = c.lod === 'full' && c.p.zone === 'city' && d < 18;
    if (near && !c.people && n === 0) {
      const town = inCore(c.p) && !BUG;
      c.people = spawnPeople(c.p.st, crowdBase, town ? { lazy: true, who: rosterOf(c).map(id => ({ ...lookPid(id), ...wearFor(id, c.rosterAct.get(id)), act: c.rosterAct.get(id) })) } : { lazy: true, walkers: Math.round((c.p.st.kind === 'alley' ? 11 : c.p.st.kind === 'market' ? 9 : 6) * (LOW ? 0.6 : 1)), mix: c.p.st.kind === 'alley' ? 0.6 : c.p.st.kind === 'market' ? 0.5 : 0.2 });
      c.people.group.position.set(c.p.x, 0, c.p.z); scene.add(c.people.group); n++;
      if (BUG === 'freeze') for (const q of c.people.people) q.speed = 0;
      if (BUG === 'personoverlap') { const w = c.people.people.filter(q => q.kind === 'walk'); for (const q of w) { q.side = w[0].side; q.dir = w[0].dir; q.lane = w[0].lane; q.speed = w[0].speed; q.p.g.position.x = w[0].p.g.position.x; if (q.L) q.L.x = w[0].L?.x ?? q.L.x; } }
    } else if (!near && c.people && d > 40) { dropPeople(c.people.group); c.people = null; }
    else if (c.people && c.roster && inCore(c.p) && n === 0) {     // the roster moved on: one newcomer per tick, at a street end
      const miss = rosterOf(c).find(id => !c.people.has(id)); if (miss != null) { c.people.add({ ...lookPid(miss), ...wearFor(miss, c.rosterAct.get(miss)), act: c.rosterAct.get(miss) }); n++; }
    }
    // households out in nature, on the nature chunks near town
    const wild = c.p.zone === 'beach' || c.p.zone === 'jungle' || c.p.zone === 'country';
    if (wild && c.lod === 'full' && d < 30 && n === 0 && c.visitAt !== `${day}/${Math.floor(hour * 4)}`) {
      if (c.visitors) { dropPeople(c.visitors.group); c.visitors = null; }
      townCrowd(); c.visitAt = crowdKey;
      const groups = visitorsOn(TOWN, crowd, c.p.zone, c.p.i, c.p.j, day);
      if (groups.length) {
        const hf = c.p.zone === 'beach' ? (x, z) => beachHeight(c.p.z + z) : c.p.zone === 'jungle' ? (x, z) => jungleHeight(c.p.x + x, c.p.z + z) : (x, z) => countryHeight(c.p.x + x, c.p.z + z);
        c.visitors = spawnVisitors(c.p, c.p.items || [], groups, crowdBase, { ageOf: q => ageOf(TOWN, q), look: q => lookOf(TOWN, q), height: hf });
        c.visitors.group.position.set(c.p.x, 0, c.p.z); scene.add(c.visitors.group); n++;
      }
    } else if (c.visitors && d > 50) { dropPeople(c.visitors.group); c.visitors = null; c.visitAt = null; }
    // the hands at a works yard's gate, while he is near
    const yf = c.g?.userData?.yardFolk;
    if (yf && c.lod === 'full' && d < 60 && !c.yard && n === 0) { c.yard = spawnYardFolk(yf, crowdBase); c.yard.group.position.set(c.p.x, 0, c.p.z); scene.add(c.yard.group); n++; }
    else if (c.yard && d > 90) { dropPeople(c.yard.group); c.yard = null; }
  }
}

// ------------------------------------------------------------------------------------------------ collision
// a building's furnishings (towngen INSIDES) draw only while the camera is within 8 m of the building's box
const _ib = new THREE.Box3();
function showInsides() {
  for (const ig of INSIDES) {
    let t = ig; while (t.parent) t = t.parent; if (t !== scene) { if (stale(ig, ig.userData.seen)) INSIDES.delete(ig); continue; }   // its chunk is gone (or still building)
    ig.userData.seen = true;
    if (!ig.userData.bb) { const v = ig.visible; ig.visible = true; ig.updateWorldMatrix(true, true); ig.userData.bb = _ib.setFromObject(ig).expandByScalar(8).clone(); ig.visible = v; }
    ig.visible = ig.userData.bb.containsPoint(camera.position);
  }
}
// 35 A (physics -> politics): the road under him holds as its ward keeps it (contact.js gripAt), wet or dry
const heroGrip = () => { try { return gripAt(TOWN, H.pos.x, H.pos.z, WET.v); } catch { return gripFor(WET.v); } };   // H is set further down
const S3 = makeSolids();                               // every solid part near him as a turned box (solids3d.js)
// plan 25 C4: bins and parked two-wheelers a car knocks over (knock.js): they fall clear of the boxes, onto the boxes' tops
const KN = makeKnock({ scene, S3, bake, grip: () => heroGrip(),
  floorAt: (x, z, from) => { const base = groundAt(WORLD, x, z), h = S3.down(x, z, from, base - 0.3); return h && h.n[1] >= 0.7 ? Math.max(base, h.y) : base; },
  makeTwo: v => makeTwo(v),
  onSettle: b => { if (!/^(down|mine):/.test(b.id)) laidDown(TOWN, { id: b.id, type: b.type, at: { x: b.obj.position.x, z: b.obj.position.z }, ry: b.ry, dx: b.dx, dz: b.dz, day }); },   // 35 physics r2: it lies there (marks.js)
  onKnock: (c, it, b, close, m1, m2, a1, a2) => { if (it.type === 'two') bakeParked(c); contactLog.push({ t: performance.now(), band: bandOf(close), close, m1, m2, v1: close, v2: 0, a1, a2, kind: it.kind, prop: it.id, chain: true }); if (contactLog.length > 50) contactLog.shift(); },
  car: (x, z, r) => { if (!ride || inside) return null; const L0 = ride.live, P = L0.g.position, f = _fwd.set(Math.sin(ride.h), 0, Math.cos(ride.h)), q = boxMeet(P, f, L0, x, z, r); if (q) q.push(ride.v * (f.x * q[0] + f.z * q[1])); return q; } });
// a circle against a ride's box (centre P, forward f): the out normal and depth, or null
function boxMeet(P, f, L0, cx, cz, r) {
  const hw = (L0.wid || (L0.ride === 'car' ? 1.8 : 0.8)) / 2, hl = (L0.len || 4) / 2, rx = f.z, rz = -f.x;
  const dx = cx - P.x, dz = cz - P.z, a = dx * rx + dz * rz, c = dx * f.x + dz * f.z, ca = THREE.MathUtils.clamp(a, -hw, hw), cc = THREE.MathUtils.clamp(c, -hl, hl);
  if (ca === a && cc === c) { const ea = hw - Math.abs(a), ec = hl - Math.abs(c); if (ea < ec) { const s = Math.sign(a) || 1; return [rx * s, rz * s, ea + r]; } const s = Math.sign(c) || 1; return [f.x * s, f.z * s, ec + r]; }
  const ex = dx - (rx * ca + f.x * cc), ez = dz - (rz * ca + f.z * cc), d = Math.hypot(ex, ez);
  return d < r ? [ex / d, ez / d, r - d] : null;
}
const TWO = ['bicycle', 'scooter', 'motorbike'], twoOf = c => (c.p.vehicles || []).filter(v => TWO.includes(v.plan.kind) && !taken.has(v.id));
function makeTwo(v) { const live = buildVehicle(v.plan); live.g.position.set(v.x, v.y + groundAt(WORLD, v.x, v.z), v.z); live.g.rotation.y = v.ry; return live.g; }
hoursSolids(S3, () => H.pos);                           // plan 21 B3: a shut building's doorway locks (hoursfx.js)
// the body against the boxes (plan 11 P1.2): solids3d.js bodyPush, run at every sub-step of walkStep (plan 21 B5)
const { STEP_UP, R: BODY_R, HEAD: HEAD_Y } = BODY, WALK_NY = 0.7, _push = { x: 0, z: 0 };
const RIDE_IN = 0.03;                                  // a ride's circles may be this far into a wall (m) before a frame is refused
const _fwd0 = new THREE.Vector3();
const RIDE_CLEAR = 0.28;                               // plan 22 R1: a wheel rolls over a kerb, not a step or a plinth
function footGround(x, z, from) {                      // the ground under one foot: groundAt or his floor, or a box top
  const base = inside ? inside.yg : groundAt(WORLD, x, z), h = S3.down(x, z, from, base - 0.3);
  return h && h.n[1] >= WALK_NY ? Math.max(base, h.y) : base;
}
const PROBE = [[0, 0], [0.18, 0], [-0.18, 0], [0, 0.18], [0, -0.18]];
// the going of a flight ahead of him: the run between the first two risers in STAIR_LOOK m (0 off a flight)
const STAIR_LOOK = 0.9, STAIR_DS = 0.03, RISER_MIN = 0.06, STAIR_CATCH = 1.5, STAIR_HOLD = 0.5;   // STAIR_HOLD: s the slope is kept past the top tread; STAIR_CATCH: how much faster than the slope he may rise to catch up a lag
function goingAhead(x, z, dx, dz, y) {
  let prev = null; const edges = [];
  for (let s = 0; s <= STAIR_LOOK && edges.length < 2; s += STAIR_DS) {
    const px = x + dx * s, pz = z + dz * s, g = inside ? inside.yg : groundAt(WORLD, px, pz), h = S3.down(px, pz, y + STEP_UP + 0.05, y - STEP_UP - 0.05, 0);
    const t = h && h.n[1] >= WALK_NY ? Math.max(g, h.y) : g;
    if (prev != null && Math.abs(t - prev) > RISER_MIN && Math.abs(t - prev) <= STEP_UP + 0.01) edges.push(s);
    prev = t;
  }
  return edges.length === 2 ? edges[1] - edges[0] : 0;
}
// the floor under one point of a foot near height y: a box top (a tread, a kerb, a slab) within a step, or the ground
const FOOT_REACH = 0.25;
function footFloor(x, z, y) {
  if (ride || H.sit || H.swim || H.trav) return null;
  const g = inside ? inside.yg : groundAt(WORLD, x, z), h = S3.down(x, z, y + FOOT_REACH, y - FOOT_REACH, 1);   // 1: never onto furniture
  return h && h.n[1] >= WALK_NY ? Math.max(g, h.y) : g;
}
function boxFloor(x, z, feet, reach, base) {           // the highest box top he can stand on under (x, z), or -Infinity
  let top = -Infinity;
  for (const [ox, oz] of PROBE) {
    const h = S3.down(x + ox, z + oz, reach, base - 0.3);
    if (!h || h.n[1] < WALK_NY) continue;
    if ((h.flags & 1) && h.y > feet + 0.06) continue;      // furniture: not stepped onto, only stood on if he is already up there
    if (h.y > top) top = h.y;
  }
  return top;
}
// plan 25 C5: a blow on a car leaves its mark. n: the blow's direction in the world (into the car), close: the closing
// speed it took, scaled by what it met (a car by mass, a person or a bin gives). A dent where it struck, a lamp out on
// that corner, a cracked windscreen from a hard front hit, and past 10 m/s smoke and a stalled engine.
const SMOKE = makeSmoke(scene);
function hurtCar(root, nx, nz, close, o = {}) {
  const last = root.userData.damage?.dents.at(-1);
  if (last && performance.now() - last.t < 250 && close <= last.close * 1.2) return null;   // one blow, not one a frame against it
  const r = dent(root, { x: nx, z: nz }, close, { ...o, skip: hero }); if (!r) return null;
  const D = root.userData.damage, front = r.n.z < -0.6, rear = r.n.z > 0.6;
  if ((front || rear) && r.depth >= 0.05) for (const sx of Math.abs(r.at.x) < D.box.hw * 0.25 && r.depth >= 0.12 ? [1, -1] : [Math.sign(r.at.x) || 1]) lampOut(root, front, sx);
  if (front && (close >= 9 || o.glass)) crack(root, 0.5 + r.at.x / (2 * D.box.hw));
  if (close >= 10 || front && D.total >= 0.3) SMOKE.start(root, close >= 16 ? 2 : 1);
  return r;
}
function hurtRide(L0, nx, nz, close, o) {
  { const at = o?.at || L0.g.position; struck(TOWN, { at: { x: at.x, z: at.z }, band: bandOf(close), day, mat: o?.glass || close >= 10 ? 'glass' : 'plastic', seed: (Math.round(at.x * 13) ^ Math.round(at.z * 7) ^ day) >>> 0 }); }   // 35 physics r2: pieces stay till swept (marks.js)
  if (L0.ride !== 'car') return null;
  const r = hurtCar(L0.g, nx, nz, close, o);
  if (r && close >= 10) { ride.stall = 2.5; audio.fx('bump', { band: 'crash', mat: 'metal' }); }      // the engine stalls; it turns over again by itself
  return r;
}
// plan 25 C6: thrown. One kit for every thrown body (him, a town rider): the floor under a point (a kerb's top, a step),
// a wall it stops against (the street's boxes and the box world, body high), and whether a lying body point is clear
const _fo = new THREE.Vector3(), _p3 = { x: 0, y: 0, z: 0 };
const groundPose = makeGroundPose(THREE, (x, z, from) => KN.floorAt(x, z, from), RIDE_CLEAR);   // plan 25 C7: wheels on kerbs and pavements too
const FALLKIT = {
  grip: () => heroGrip(),                                                         // 34 W14: a body slides further on a wet road; 35 A: on a ward's unkept road too
  floorAt: (x, z, from) => KN.floorAt(x, z, from),
  wall: (x, z, y, r, out, y1) => { _fo.set(x, 0, z); let hit = collide(_fo, r, solidsNear(x, z)); out.x = _fo.x - x; out.z = _fo.z - z;
    if (S3.pushFlat(_fo.x, _fo.z, y1 == null ? y + 0.3 : y, y1 ?? y + 1.4, r, _push)) { out.x += _push.x; out.z += _push.z; hit = true; } return hit; },
  out3: (x, y, z, r, out) => { _fo.set(x, 0, z); let hit = collide(_fo, r, solidsNear(x, z)); out.x = _fo.x - x; out.z = _fo.z - z; out.y = 0;
    _fo.set(x + out.x, y, z + out.z); if (S3.push(_fo, r, _p3)) { out.x += _p3.x; out.y += _p3.y; out.z += _p3.z; hit = true; } return hit; },
  inside: (x, y, z) => y < groundAt(WORLD, x, z) || S3.push(_fo.set(x, y, z), 0.004, _p3) > 0,
  free: (x, z) => { const y0 = groundAt(WORLD, x, z); return !collide(_fo.set(x, 0, z), 0.12, solidsNear(x, z)) && !S3.pushFlat(x, z, y0 + 0.18, y0 + 0.5, 0.12, _push); },
};
let FALL = null, mineN = 0;
// off his two-wheeler at a hit or a crash: the bike goes down and slides (a knock body, knock.js), he goes over the bars
function throwOff(T) {
  const L0 = ride.live, g = L0.g, v = ride.v, fx = Math.sin(ride.h), fz = Math.cos(ride.h);
  g.updateWorldMatrix(true, true); const hp = hero.getWorldPosition(new THREE.Vector3());
  g.remove(hero); scene.remove(g); g.rotation.z = 0;
  const [i, j] = chunkOf(g.position.x, g.position.z), key = `${i},${j}`, c = chunks.get(key) || { p: { key } };
  const bv = v * 0.45;                                                // the bike: what the wall or the car left it
  KN.knock(c, { id: 'mine:' + (++mineN), type: 'two', kind: L0.ride, obj: g, x: g.position.x, z: g.position.z, y: g.position.y, ry: ride.h }, fx * bv + T.nx * 1.2, fz * bv + T.nz * 1.2, T.band);
  scene.add(hero); hero.position.copy(hp); hero.visible = true; hero.rotation.order = 'YXZ'; hero.rotation.set(0, ride.h, 0); H.yaw = ride.h;   // world at once: the streaming reads H.pos this frame
  const sp = Math.abs(T.v0) * 0.8 * Math.sign(T.v0 || 1);             // he keeps going with what he had: over the bars
  FALL = throwBody({ x: hp.x, y: hp.y + 0.35, z: hp.z, vx: fx * sp, vz: fz * sp, vy: T.band === 'crash' ? 3.2 : 2.2, yaw: ride.h, band: T.band, len: 1.6, ...FALLKIT });
  FALL.cause = T;
  ride = null; R.rest(); H.move = null; H.land = null; H.onGround = true; H.vy = 0; H.speed = 0;
  audio.fx('bump', { band: T.band, mat: 'body' }); camShake(Math.min(1, Math.abs(T.v0) / 12));
}
// a fall from a height (C6, by how high): under 1.1 m nothing, to 2.5 m the landing crouch, past 2.5 m down (lies a moment)
function fallDown(h) {
  FALL = throwBody({ x: H.pos.x, y: H.pos.y, z: H.pos.z, vx: Math.sin(H.yaw) * H.speed * 0.4, vz: Math.cos(H.yaw) * H.speed * 0.4, vy: -0.1, yaw: H.yaw, band: h > 4 ? 'crash' : 'fall', len: 1.6, ...FALLKIT });
  FALL.phase = 'slide'; FALL.t = 0; FALL.pitch = 0; FALL.drop = h; hero.rotation.order = 'YXZ';
  H.land = null; H.speed = 0; audio.fx('bump', { band: h > 4 ? 'crash' : 'fall', mat: 'body' }); camShake(Math.min(1, h / 6));
}
const _fq = new THREE.Quaternion(), _fe = new THREE.Euler(0, 0, 0, 'YXZ');
function fallStep(dt) {
  const b = FALL.step(dt), k = b.down;
  _fe.set(b.dir * b.pitch, b.yaw, 0); _fq.setFromEuler(_fe);
  if (b.phase === 'fly') hero.quaternion.copy(_fq); else hero.quaternion.slerp(_fq, Math.min(1, dt * 10));   // the turn onto his back, not a snap
  if (FALL.drop && b.phase === 'slide') b.pitch = Math.min(Math.PI / 2, (b.pitch || 0) + dt * 6);              // from a height: he folds down
  R.rest();
  R.set('upperarmL', 0.3 * k, 0, 1.2 * k); R.set('upperarmR', 0.3 * k, 0, -1.2 * k); R.set('forearmL', 0.4 * k); R.set('forearmR', 0.4 * k);
  R.set('thighL', 0.35 * k); R.set('shinL', -0.5 * k); R.set('thighR', -0.1 * k); R.set('shinR', -0.6 * k); R.set('head', -0.25 * k * b.dir);
  hero.position.set(b.x, b.y, b.z); placeBody(hero, b, FALLKIT, THREE);                                       // no bone in a wall, no vertex under the floor
  if (b.phase === 'done') { FALL = null; hero.rotation.set(0, b.yaw, 0); H.yaw = b.yaw; hero.position.y = b.y; R.rest(); H.onGround = true; }
  return { moving: false, run: false };
}
function camShake(k) { cam.shake = Math.max(cam.shake || 0, k); }
let shakeAmp = 0;                                        // the lens offset's size this frame (tests/play/settings.mjs)
const loose = [], contactLog = [];   // contactLog: plan 25, the last contacts (tests/play/contact.mjs)                                      // vehicles he left lying about: { live, x, z, h }
const CAR_REACH = 3;   // a parked car whose centre is this far off can still reach the spot (half of the longest, and a bit)
function parkedCars(x0, z0, x1, z1) {   // [x, z, ry, length, width] of the parked cars in a box of the world
  const [i0, j0] = chunkOf(x0, z0), [i1, j1] = chunkOf(x1, z1), out = [];
  for (let i = Math.min(i0, i1); i <= Math.max(i0, i1); i++) for (let j = Math.min(j0, j1); j <= Math.max(j0, j1); j++)
    for (const v of planChunk(WORLD, i, j).vehicles || []) if (!taken.has(v.id) && !['bicycle', 'scooter', 'motorbike'].includes(v.plan.kind) && v.x > x0 && v.x < x1 && v.z > z0 && v.z < z1) out.push([v.x, v.z, v.ry, v.plan.len, 1.8]);
  return out;
}
const NO_RECTS = Object.freeze([]);
function solidsNear(x, z) {
  if (inside) return NO_RECTS;               // inside, the 3D boxes (S3 'inside') are the only walls (plan 37 A5)
  const [ci, cj] = chunkOf(x, z), out = [];
  for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) { const p = planChunk(WORLD, i, j); for (const s of solidsOf(p)) out.push(s); if (p.vehicles) for (const v of p.vehicles) if (!taken.has(v.id) && !['bicycle', 'scooter', 'motorbike'].includes(v.plan.kind)) out.push(carRect(v.x, v.z, v.ry, v.plan.len, 1.8)); }
  for (const l of loose) if (l.live.ride === 'car') out.push(carRect(l.live.g.position.x, l.live.g.position.z, l.live.g.rotation.y, l.live.len, l.live.wid));
  return out;
}
// every vehicle near (x, z) as a turned box [x, z, sin, cos, half width, half length]: the town's traffic (moving or
// held), and the parked bikes and scooters on the kerbs (the parked cars are already street solids)
function vehiclesNear(x, z, r) {
  const out = [];
  if (inside) return out;
  if (townLife) for (const b of townLife.bodies(x, z, r)) out.push([b.x, b.z, Math.sin(b.ry), Math.cos(b.ry), b.wid / 2, b.len / 2]);
  const [ci, cj] = chunkOf(x, z);
  for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) { const c = chunks.get(planChunk(WORLD, i, j).key); if (!c) continue;
    for (const v of twoOf(c)) if (!KN.knocked.has(v.id) && Math.hypot(v.x - x, v.z - z) < r) out.push([v.x, v.z, Math.sin(v.ry), Math.cos(v.ry), 0.35, (v.plan.len || 1.8) / 2]); }
  return out;
}
function carRect(x, z, ry, len, wid) {                  // the axis-aligned bounds round a car turned to ry, and .o: the car's own
  const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry)), hx = (wid * c + len * s) / 2, hz = (wid * s + len * c) / 2;   // turned box, which
  const r = [x - hx, z - hz, x + hx, z + hz]; r.o = [x, z, Math.sin(ry), Math.cos(ry), wid / 2, len / 2];                      // collide uses (a car at 45
  return r;                                                                                                                    // degrees has no fat invisible corners)
}
// ------------------------------------------------------------------------------------------------ him
const hero = new THREE.Group(); scene.add(hero);
let man = null, R = null, USER = null, LOCO = null, locoOn = false, locoWas = false, locoT = 0;   // USER: the use player (use.js makeUser), made with the rig
const H = { stuckN: 0, pos: hero.position, vy: 0, onGround: true, yaw: 0, speed: 0, ph: 0, move: null, moveT: 0, mode: 'walk', swim: false, crawl: false, money: 150, bag: [] };
// the satchel (satchel.js) holds what the café sold him; consume.js plays eating and drinking over whatever the legs do
const satchel = makeSatchel({ onUse: id => startEat(id), onDoc: id => id === 'paper' ? readNow(true) : say(`${DOCS[id].label}: ${DOCS[id].blurb}`), say: t => say(t), money: { get: () => H.money, set: v => { H.money = v; } } });
let eater = null;                                      // makeConsumer, once the body is loaded
addEventListener('pagehide', () => { satchel.save(); saveMarks(); });
var RSENSE = mountRoomSense({ audio, ui, chunks, hero: () => H.pos, yaw: () => H.yaw, sites: () => [...SITES].flatMap(s => [...s.live.values()]) });   // S6 + S7: room tones, foley, crowd, signs, the floor plan on the map
let ride = null;                                       // { live, v, steer, h, crank }
let inside = null;                                     // { c, lot, f, g, solids, door, rect, y0 }
const INPUT = makeInput({ get: p => settings.get(p) });   // input.js: speed curve, look, pad, clear (GAMEPLAY_BENCHMARK A)
const keys = INPUT.S.keys;
addEventListener('keydown', ev => { if (ev.metaKey || ev.ctrlKey) return; if (ev.code === 'Tab' || ev.code === 'Space' && ev.target === document.body) ev.preventDefault(); INPUT.S.last = 'keys'; kbSeen = true; keys.add(ev.code); onKey(ev.code); });
addEventListener('keyup', ev => keys.delete(ev.code));
// A7: whatever takes the page away from him lets go of everything held
const letGoAll = () => { INPUT.clear(); tpad?.release?.(); cam.drag = null; };
addEventListener('blur', letGoAll); addEventListener('pagehide', letGoAll);
document.addEventListener('visibilitychange', () => { if (document.hidden) letGoAll(); });
let _vw = innerWidth > innerHeight; addEventListener('resize', () => { const l = innerWidth > innerHeight; if (l !== _vw) { _vw = l; letGoAll(); } });
// camera: drag to orbit, wheel to zoom
const cam = { yaw: Math.PI, pitch: 0.14, dist: 4.3, want: 4.3, target: new THREE.Vector3(), drag: null };
const camRig = makeCamRig({ THREE, camera, S3, ground: (x, z) => groundAt(WORLD, x, z), seaY: SEA_Y, oldGlide: Q.has('oldcam') });   // plan 12: one camera for street, rooms, vehicles
const probes = makeProbes({ THREE, S3, ground: (x, z) => groundAt(WORLD, x, z), shared });   // plan 13 step 1: bounce light (probes.js)
// rooms only: on the street the probes darkened shade by walls 30-50% and never lifted it (plan 13 section 10, two rounds); ?probes=street brings them back for work
const PROBES_ON = Q.has('noprobes') ? 0 : 1, PROBES_STREET = Q.get('probes') === 'street';
// touch and pen pointers are touch.js's (stick, look, pinch, tap); the mouse keeps drag-to-orbit as it was
// desktop: drag to look. Taking the pointer (look with no button held, Esc gives it back and opens the pause card) is the
// player's choice: settings > controls > mouse, or ?lock=1 (?lock=0 never takes it)
const lockWanted = () => Q.get('lock') !== '0' && 'requestPointerLock' in canvas && (Q.get('lock') === '1' || (!TEST && settings.get('controls.capture')));
const locked = () => document.pointerLockElement === canvas;
document.addEventListener('pointerlockchange', () => { INPUT.S.locked = locked(); if (locked()) { INPUT.S.lockFresh = true; cam.drag = [0, 0]; } else { cam.drag = null; if (lockWanted() && !pauseWanted) ui.pause?.(true); } });
let pauseWanted = false;                                  // true while we release the lock ourselves (a menu is up)
canvas.addEventListener('pointerdown', ev => {
  if (ev.pointerType !== 'mouse') return;
  if (lockWanted() && !locked()) { try { const r = canvas.requestPointerLock(); r?.catch?.(() => {}); } catch {} }
  cam.drag = [ev.clientX, ev.clientY]; try { canvas.setPointerCapture?.(ev.pointerId); } catch {}
});
canvas.addEventListener('pointerup', ev => { if (ev.pointerType === 'mouse' && !locked()) cam.drag = null; });
canvas.addEventListener('pointermove', ev => {
  if (ev.pointerType !== 'mouse') return;
  if (locked()) { INPUT.look('lock', ev.movementX, ev.movementY); return; }
  if (!cam.drag) return; INPUT.look('drag', ev.clientX - cam.drag[0], ev.clientY - cam.drag[1]); cam.drag = [ev.clientX, ev.clientY];
});
canvas.addEventListener('wheel', ev => { cam.want = THREE.MathUtils.clamp(cam.want * (1 + Math.sign(ev.deltaY) * 0.1), 2.5, 30); ev.preventDefault(); }, { passive: false });

tpad = makeTouch({ canvas, cam, keys, input: INPUT, onKey: code => onKey(code), onTap: (x, y) => tapAt(x, y), clamp: THREE.MathUtils.clamp });
// B10 / E6: pause and "take me out"
let paused = false, ctxLost = false;
// D5: iPad Safari drops the GL context when the tab is hidden; frames stop while it is gone, and three.js rebuilds on return
canvas.addEventListener('webglcontextlost', () => { ctxLost = true; }); canvas.addEventListener('webglcontextrestored', () => { ctxLost = false; });
let pauseDrawn = 0;
function setPaused(on) { paused = on; pauseDrawn = 0; if (on) { INPUT.clear(); tpad?.release(); pauseWanted = true; if (document.pointerLockElement) document.exitPointerLock(); pauseWanted = false; } }
// the nearest ground he can stand on (not in a wall, a tree, the sea): rings of 50 cm out to 40 m, then 2 m out to 200 m; then a cut there
function rescue() {
  if (ride) dismount(); if (inside) leave();
  const x0 = H.pos.x, z0 = H.pos.z; let spot = null;
  find: for (let r = 0; r <= 200; r += r < 40 ? 0.5 : 2) for (let a = 0, n = Math.max(1, Math.ceil(r * 8)); a < n; a++) {
    const x = x0 + Math.cos(a / n * 6.283) * r, z = z0 + Math.sin(a / n * 6.283) * r, y = groundAt(WORLD, x, z);
    if (y > SEA_Y + 0.3 && bodyFree(S3, x, z, y) && !collide(new THREE.Vector3(x, 0, z), 0.3, solidsNear(x, z))) { spot = { x, z }; break find; }
  }
  const t = spot || { x: x0, z: z0 }; world.teleport(t.x, t.z); H.speed = 0; H.vy = 0; H.stuckT = 0; ui.toast('moved to open ground'); return spot ? Math.hypot(t.x - x0, t.z - z0) : -1;
}
// E1 onboarding: three hints, each said once (and saved) when the thing becomes useful, in the words of the input he is using
const ONB = (() => { try { return JSON.parse(localStorage.getItem('n1m21n.onboard') || '{}'); } catch { return {}; } })(), onbSay = {};
const onbSave = k => { if (ONB[k]) return; ONB[k] = 1; onbT = 0; try { localStorage.setItem('n1m21n.onboard', JSON.stringify(ONB)); } catch {} };
var onbT = 0, onbUse = false, onbLook = false;
function onboard(dt) {
  if ((TEST && !Q.has('onboard')) || ride || inside || ui.mapOpen || paused) return;
  onbT += dt; const t = tpad?.on, pad = INPUT.S.last === 'pad';
  const say2 = (k, txt) => { if (onbSay[k]) return; onbSay[k] = 1; ui.toast(txt, 6); };
  if (!ONB.move) { if (INPUT.move().speed > 0 && onbT > 0.1) onbSave('move'); else if (onbT > 1.5) say2('move', pad ? 'left stick to walk' : t ? 'hold a thumb on the left side to walk' : 'W A S D to walk, shift to run'); return; }
  if (!ONB.look) { if (onbLook || cam.drag) onbSave('look'); else if (onbT > 2) say2('look', pad ? 'right stick to look' : t ? 'drag on the right side to look around' : 'click, then move the mouse to look'); return; }
  if (!ONB.use && onbUse) onbSave('use');
  if (!ONB.use && !onbUse && ui.hasPrompt()) say2('use', pad ? 'X to use what you are near' : t ? 'tap the dark button by jump to use what you are near' : 'press E to use what you are near');
}
function stuckWatch(dt) {
  if (ride || inside || H.sit || FALL || Q.has('norescue')) { H.stuckT = 0; return; }
  const moved = Math.hypot(H.pos.x - (H.lx ?? H.pos.x), H.pos.z - (H.lz ?? H.pos.z)); H.lx = H.pos.x; H.lz = H.pos.z;
  if (INPUT.move().speed > 0 && moved < 0.01) H.stuckT = (H.stuckT || 0) + dt; else H.stuckT = 0;
  if (H.stuckT > 6 && !bodyFree(S3, H.pos.x, H.pos.z, H.pos.y)) { H.stuckT = 0; rescue(); }
}
function onKey(code) {
  if (code === 'KeyE') onbUse = true;
  if (code === 'Pause' || (code === 'Escape' && !ui.mapOpen && !UW?.shopOpen && !inside?.shop?.open && !ui.reading && !document.getElementById('setpanel')?.offsetParent)) return ui.pause();
  if (ui.pauseOpen && code === 'Escape') return ui.pause(false);
  if (paused) return;
  if (UW?.shopOpen) {
    const n = /^Digit([1-9])$/.exec(code); if (n) return UW.buy(+n[1] - 1);
    if (code === 'KeyE' || code === 'Escape') return UW.close();
    return;
  }
  if (shopNow()?.open) {
    const n = /^Digit([1-9])$/.exec(code); if (n) return buy(+n[1] - 1);
    if (code === 'KeyE' || code === 'Escape') return closeShop();
  }
  if (code === 'KeyG' && carried) return letGo(true);                                          // 35 physics r3
  if (code === 'KeyG' && !ride && !inside && !H.sit) { const b = nearestDown(); if (b?.type === 'bin') return liftDown(b); }
  if (code === 'KeyG' && !ride && !inside && !H.sit && !carried) { const q = nearDog(); if (q) return feedDog(q); }   // 35 Animals
  if (ui.reading && (code === 'KeyE' || code === 'Escape')) return ui.read(null);   // 35 media r1
  if (code === 'KeyE' && carried) return letGo(false);
  if (satchel.key(code)) return;
  if (code === 'Tab') return ui.map();
  if (code === 'Escape' && ui.mapOpen) return ui.map(false);
  if (code === 'KeyB') { if (lookN) personCardOpen = !personCardOpen; else say('stand near someone and look at them'); return; }
  if (code === 'KeyJ') { if (ERR.state.errand) { const w = ERR.way(H.pos); say(w ? w.say : 'nowhere in town does that'); } else ERR.offer(H.pos); return; }
  if (code === 'KeyM') { audio.setMuted(!audio.muted); say(audio.muted ? 'sound off' : 'sound on'); }
  if (code === 'KeyE') use();
  if (code === 'KeyQ' && !inside && UW?.leave()) return;
  if (code === 'KeyQ' && inside) stairs(-1);
  if (code === 'KeyH' && ride) audio.fx(ride.live.ride === 'bicycle' ? 'bell' : 'horn', { ride: ride.live.ride });
  if (code === 'KeyC' && !ride && !inside?.busy) { H.crawl = !H.crawl; H.move = null; }
  if (code === 'KeyV' && ride?.live.ride === 'car') { cockpit = !cockpit; say(cockpit ? 'cockpit view   V to change' : 'chase view   V to change'); }   // plan 24 V1: GTA's first-person driving view
  if (code === 'Space' && !ride && H.onGround && !H.swim && !H.crawl && !H.trav && !H.sit) { if (!startTrav()) { H.vy = 4.6; H.onGround = false; H.move = null; audio.fx('jump'); } }
  const mv = MOVES.find(m => 'Digit' + m.key === code);
  if (mv && !ride) { H.move = H.move === mv.id ? null : mv.id; H.moveT = 0; H.crawl = mv.id === 'crawl' ? !H.crawl : false; if (mv.id === 'crawl') H.move = null; }
  if (mv?.id === 'wave' && !ride && !inside) { talkNear(); if (talking?.hold > 0) H.move = 'wave'; }
}
// step 17 (D8, 24 M3): wave at the town person nearest him and they answer from their own day (social/talk.js)
const TALK = { reach: 3, hold: 6, here: 15 };   // here: m, as talk.js wayOf "right here"   // they stop for `hold` seconds; wave again in that time to ask the way
let talking = null;
const _talkP = new THREE.Vector3();
// every walker in the town: the streets' own and the town roads' (townlife.js)
function* townsfolk() { for (const c of chunks.values()) if (c.people) yield* c.people.people; if (townLife) yield* townLife.roadFolk(); }
// people he passes close to glance at him (crowd.js look), after their own pose this frame; not from inside, not when down
const _gl = new THREE.Vector3();
function glances(dt) {
  for (const n of townsfolk()) { const q = n.p; if (!q?.look || !q.g?.visible) continue;
    q.g.getWorldPosition(_gl); const near = !inside && !n.bump && Math.hypot(_gl.x - H.pos.x, _gl.z - H.pos.z) < LOOK.near;
    if (near || q._lw > 0) q.look(H.pos.x, H.pos.z, dt, near); }
  for (const k of [...KEEPERS.values(), ...TRADE_KEEPERS.values()]) { const q = k.p, near = Math.hypot(q.g.position.x - H.pos.x, q.g.position.z - H.pos.z) < LOOK.near;   // shopkeepers too
    if (near || q._lw > 0) q.look(H.pos.x, H.pos.z, dt, near); }
}
function stopFor(n, secs, x, z) { for (const c of chunks.values()) if (c.people?.people.includes(n)) return c.people.talk(n, secs, x, z); return townLife?.talk(n, secs, x, z); }
function talkNear() {
  let best = null, bd = TALK.reach;
  for (const n of townsfolk()) { if (n.pid == null || !n.p?.g) continue;
    n.p.g.getWorldPosition(_talkP); const d = Math.hypot(_talkP.x - H.pos.x, _talkP.z - H.pos.z); if (d < bd) { bd = d; best = n; } }
  if (!best) return;
  const p = TOWN.people[best.pid], again = talking === best && best.hold > 0;
  const jl = !again && knockLine(p.traits, joltOf(TOWN, best.pid, nowMin()));  // 34 W5/W10: a blow they still feel comes first, taken by temper
  if (jl) { stopFor(best, TALK.hold, H.pos.x, H.pos.z); talking = null; return say(jl); }
  const r = again ? wayOf(TOWN, p, day % 365, H.pos.x, hpz(), H.yaw) : talkOf(TOWN, p, day % 365, hour);
  if (!r) return;
  stopFor(best, TALK.hold, H.pos.x, H.pos.z); talking = best;
  // step 17 (D8, follow): the place they point him to goes on his map as the pin, so he can walk where they said
  if (again && r.to && Number.isFinite(r.to.x) && Math.hypot(r.to.x - H.pos.x, r.to.z - H.pos.z) > TALK.here) { setMark(r.to.x, r.to.z); say(r.line + ' (on your map)'); }
  else say(r.line);
}
function say(t) { ui.toast(t); }
// Work r2: a school or works rings its bell as its own hours open and shut it, heard fading out to BELL.reach
const BELL = { reach: 150, at: ['primary school', 'secondary school', 'industrial estate'] };
const bellWas = new Map(); let bellMin = null;
function shiftBell() {
  const t = nowMin(), min = Math.floor(t); if (min === bellMin || !SPIRAL?.plan) return; bellMin = min;
  for (const f of SPIRAL.plan.facilities) {
    if (!BELL.at.includes(f.name)) continue;
    const d = Math.hypot(f.x - H.pos.x, f.z + SPIRAL.dz - H.pos.z); if (d > BELL.reach) { bellWas.delete(f); continue; }
    const open = !!realState(f.name, t)?.open, was = bellWas.get(f); bellWas.set(f, open);
    if (was !== undefined && was !== open) { audio.fx('shiftbell', { at: { x: f.x, y: H.pos.y, z: f.z + SPIRAL.dz }, gain: 1 - d / BELL.reach }); say(`The ${f.name} bell: ${open ? 'in you come' : 'out for the day'}.`); }
  }
}

// what E does here: get on / off a vehicle, go in / out of a building, climb the stairs
function nearestVehicle() {
  let best = null, bd = 2.4;
  const [ci, cj] = chunkOf(H.pos.x, H.pos.z);
  for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
    const c = chunks.get(i + ',' + j); if (!c || c.lod !== 'full' || !c.p.vehicles) continue;
    for (const v of c.p.vehicles) { if (v.stand || taken.has(v.id) || KN.knocked.has(v.id)) continue; const d = Math.hypot(v.x - H.pos.x, v.z - H.pos.z); if (d < bd) { bd = d; best = { v, c }; } }
  }
  for (const l of loose) { const d = Math.hypot(l.live.g.position.x - H.pos.x, l.live.g.position.z - H.pos.z); if (d < bd) { bd = d; best = { l }; } }
  return best;
}
function doorOf(lot) {                                  // the street door of a building, world coords (core door, or the middle)
  const b = lot.b, core = b.cols.find(c => c.type === 'core'), s = lot.ry ? -1 : 1;
  const cx = core ? (core.x0 + core.x1) / 2 : (lot.doorX ??= streetDoorX(b, lot.shops.map(sh => sh.ci)) ?? 0);   // a home's own entrance, where it really is
  return { x: lot.x + s * cx, z: lot.z + s * (b.z1 + 0.6), core };
}
function nearestDoor() {
  const [ci, cj] = chunkOf(H.pos.x, H.pos.z);
  let best = null, bd = 1.9;
  for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
    const c = chunks.get(i + ',' + j); if (!c || c.lod !== 'full' || c.p.zone !== 'city') continue;
    for (const lot of c.p.st.lots) {
      const d0 = doorOf(lot), wx = c.p.x + d0.x, wz = c.p.z + d0.z, d = Math.hypot(wx - H.pos.x, wz - H.pos.z); if (d < bd) { bd = d; best = { c, lot, x: wx, z: wz, shut: !opens(lot) }; }
      for (const sh of lot.shops) { const sd = shopDoorOf(lot, sh), w = toW(c, lot, sd.bx, sd.front + 0.6), e = Math.hypot(w.x - H.pos.x, w.z - H.pos.z); if (e < bd) { bd = e; best = { c, lot, shop: sh, x: w.x, z: w.z, shut: !opens(lot, sh) }; } }
    }
  }
  return best;
}
function use() {
  if (ride) return dismount();
  if (H.sit) return standUp();
  if (!inside && UW?.use(H.pos, H.yaw)) return;
  if (inside) {
    if (inside.shop && nearCounter()) return openShop();
    const st = nearestSeat(); if (st) return sitDown(st);
    const cr = coreRect(inside); if (cr && H.pos.x > cr[0] && H.pos.x < cr[2] && H.pos.z > cr[1] && H.pos.z < cr[3]) return stairs(+1);
    return;
  }
  const v = nearestVehicle(), dr = nearestDoor();
  // a door he is standing at beats a bike parked a little nearer to him than it: the nearer of the two takes the key
  if (v && !(dr && !dr.shut && Math.hypot(dr.x - H.pos.x, dr.z - H.pos.z) < 1.2)) return mount(v);
  { const n = stallNear(); if (n) return openStall(n); }
  const d = dr; if (d) return d.shut ? say(d.shop ? `${d.shop.plan.name}  -  shut, no business here` : 'private home  -  locked') : enter(d, 0);
  const kd = nearestDown(); if (kd) return standBack(kd);                                       // 35 physics r2
  { const pb = nearPaper(); if (pb) return pb.council ? ui.read({ lines: noticeLines(TOWN, day), note: 'pinned up at the council office' }) : readNow(false); }   // 35 media r1; 35 politics r2: the council's notices
  { const q = nearDog(); if (q) return petDog(q); }                                                // 35 Animals
  const st = nearestSeat(); if (st) return sitDown(st);
  const sh = shutHere(); if (sh) return say(shutSay(sh));                                        // plan 22 R4
  if (SPIRAL && !walkinNear() && homeNear()) return say('A private home · the places you can go in are green on your map (Tab)');
}

// ------------------------------------------------------------------------------------------------ touch: tap to use
// touch.js hands a short tap here. A tap on a vehicle or a door (on its screen spot, within 90 px) uses it, walking him
// there first when it is out of reach (H.go; the stick cancels it). A tap on him does what E does here (get off, stairs,
// the till, get up). Mouse clicks never come here: desktop play is unchanged.
const _tp = new THREE.Vector3();
function screenOf(x, y, z) { _tp.set(x, y, z).project(camera); return _tp.z > 1 ? null : [(_tp.x + 1) / 2 * innerWidth, (1 - _tp.y) / 2 * innerHeight]; }
function tapTargets(r = 18) {
  const out = [], [ci, cj] = chunkOf(H.pos.x, H.pos.z), near = (x, z) => Math.hypot(x - H.pos.x, z - H.pos.z) < r;
  for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
    const c = chunks.get(i + ',' + j); if (!c || c.lod !== 'full') continue;
    for (const v of c.p.vehicles || []) if (!v.stand && !taken.has(v.id) && !KN.knocked.has(v.id) && near(v.x, v.z)) out.push({ kind: 'ride', x: v.x, z: v.z, y: 0.8, reach: 2.4, t: { v, c } });
    if (c.p.zone !== 'city') continue;
    for (const lot of c.p.st.lots) {
      const d0 = doorOf(lot), wx = c.p.x + d0.x, wz = c.p.z + d0.z;
      if (near(wx, wz)) out.push({ kind: 'door', x: wx, z: wz, y: 1.1, reach: 1.9, t: { c, lot, x: wx, z: wz, shut: !opens(lot) } });
      for (const sh of lot.shops) { const sd = shopDoorOf(lot, sh), w = toW(c, lot, sd.bx, sd.front + 0.6); if (near(w.x, w.z)) out.push({ kind: 'door', x: w.x, z: w.z, y: 1.1, reach: 1.9, t: { c, lot, shop: sh, x: w.x, z: w.z, shut: !opens(lot, sh) } }); }
    }
  }
  for (const l of loose) { const p = l.live.g.position; if (near(p.x, p.z)) out.push({ kind: 'ride', x: p.x, z: p.z, y: 0.8, reach: 2.4, t: { l } }); }
  return out;
}
function tapAct(t) {
  H.go = null;
  if (t.kind === 'ride') return mount(t.t);
  const d = t.t; return d.shut ? say(d.shop ? `${d.shop.plan.name}  -  shut, no business here` : 'private home  -  locked') : enter(d, 0);
}
function tapAt(px, py) {
  if (!R || inside?.shop?.open) return;
  if (ui.mapOpen) return ui.map(false);
  const f = ride ? ride.live.g.position : H.pos, me = screenOf(f.x, f.y + 1, f.z), onMe = me && Math.hypot(me[0] - px, me[1] - py) < 110;
  if (ride || inside || H.sit) { if (onMe) use(); return; }
  let best = null, bd = 90;
  for (const t of tapTargets()) { const s = screenOf(t.x, groundAt(WORLD, t.x, t.z) + t.y, t.z); if (!s) continue; const d = Math.hypot(s[0] - px, s[1] - py); if (d < bd) { bd = d; best = t; } }
  if (!best) { if (onMe) use(); return; }
  const d = Math.hypot(best.x - H.pos.x, best.z - H.pos.z);
  if (d < best.reach) return tapAct(best);
  H.go = { ...best, t0: simT, best: d, at: simT, run: d > 10 };
}
function goStep(dt, dir) {                              // steer toward the tapped target; use it on arrival, give up when stuck
  const g = H.go, dx = g.x - H.pos.x, dz = g.z - H.pos.z, d = Math.hypot(dx, dz);
  if (d < g.reach) return tapAct(g);
  if (d < g.best - 0.05) { g.best = d; g.at = simT; }
  if (simT - g.at > 1.2 || simT - g.t0 > 15) { if (d < g.reach + 1) return tapAct(g); H.go = null; say("can't get there from here"); return; }
  dir.set(dx / d, 0, dz / d);
}

// ------------------------------------------------------------------------------------------------ sitting (plan 11 P1.5)
// Chairs, sofas, benches, stools and the platform's edge carry sit spots from their kits (solids3d seat); a kerb or any
// ledge 8-40 cm high is a seat too when he stands still at its edge. Sitting: he steps to the free floor in front of the
// seat, turns, lowers onto it (hips on the seat top, feet on their own ground); getting up reverses it and ends on that
// free floor. Never through a wall, never a jump of more than a few cm a frame.
const SIT_R = 1.3, FRONT = 0.55;
function nearestSeat() {
  if (ride || H.swim || H.crawl || !H.onGround || H.sit || H.move) return null;
  const s = S3.seat(H.pos.x, H.pos.z, H.pos.y, SIT_R);
  if (s) { const h = S3.down(s.x, s.z, s.y + 0.75, s.y + 0.1); if (h) return { ...s, top: h.y, kind: 'seat' }; }
  return !inside && H.speed < 0.1 ? kerbSeat() : null;
}
function kerbSeat() {
  const x = H.pos.x, z = H.pos.z, y = H.pos.y; let best = null;
  for (let a = 0; a < 8; a++) {
    const dx = Math.sin(a * Math.PI / 4), dz = Math.cos(a * Math.PI / 4), lo = groundAt(WORLD, x + dx * 0.7, z + dz * 0.7);
    if (y - lo < 0.08 || y - lo > 0.4) continue;
    let e = -1; for (let t = 0; t <= 0.7; t += 0.05) { if (groundAt(WORLD, x + dx * t, z + dz * t) < y - 0.04) break; e = t; }
    if (e < 0.1 || e > 0.45) continue;
    const sx = x + dx * (e - 0.1), sz = z + dz * (e - 0.1);
    if (S3.pushFlat(x + dx * (e + 0.35), z + dz * (e + 0.35), lo + 0.05, y + 0.6, 0.2, _push)) continue;    // something where his feet go
    if (!best || e < best.e) best = { x: sx, y, z: sz, yaw: Math.atan2(dx, dz), top: y, kind: 'kerb', e };
  }
  return best;
}
const freeAt = (x, z, feet) => !S3.pushFlat(x, z, feet + 0.08, feet + HEAD_Y, BODY_R * 0.8, _push) && Math.abs(standY(x, z) - feet) < 0.2;
// in a streamed walk-in (a founded shop) his ground is that room's floor, not the sloped street outside it (owner
// 2026-12-10: he stood 0.37 m over the shoppers on the pavement's lift); the floor box itself is found by boxFloor
const roomBase = (x, z) => { const r = !inside && RSENSE?.room; return r && x >= r.min.x && x <= r.max.x && z >= r.min.z && z <= r.max.z ? r.min.y : null; };
function standY(x, z) { const base = inside ? inside.yg : roomBase(x, z) ?? groundAt(WORLD, x, z); return Math.max(base, boxFloor(x, z, H.pos.y, H.pos.y + STEP_UP, base)); }
// the free floor beside a seat he stands on to sit down and gets up onto: in front of it, else either side, else where he was
function seatFront(s, from) {
  if (s.kind === 'kerb') return { x: from.x, z: from.z };
  // a ring round the seat, nearest the way it faces first (a coffee table in front sends him out to the side)
  for (const a of [FRONT, FRONT + 0.2, FRONT + 0.45]) for (const t of [0, 0.5, -0.5, 1.0, -1.0, 1.45, -1.45]) {
    const x = s.x + Math.sin(s.yaw + t) * a, z = s.z + Math.cos(s.yaw + t) * a; if (freeAt(x, z, H.pos.y)) return { x, z };
  }
  return { x: from.x, z: from.z };
}
function sitDown(s) {
  const from = { x: H.pos.x, z: H.pos.z, y: H.pos.y, yaw: H.yaw };
  H.sit = { ...s, from, front: seatFront(s, from), k: 0, dir: 1, y0: H.pos.y }; H.move = null; H.speed = 0;
  say((s.kind === 'kerb' ? 'sitting on the kerb' : 'sitting') + (tpad.on ? '' : '   E get up'));
}
function standUp() { if (!H.sit) return; H.sit.dir = -1; H.sit.front = seatFront(H.sit, H.sit.front); }
const _sm = t => t * t * (3 - 2 * t);
function sitStep(dt) {
  const S = H.sit, moving = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].some(k => keys.has(k));
  if (moving && S.dir > 0 && S.k > 0.5) standUp();
  // k: 0 standing where he was, 0.5 on the free floor in front facing away from the seat, 1 seated
  // the second half (onto the seat or up off it) takes the measured time for this seat's height (rig.js riseOf)
  S.rise ??= riseOf(Math.max(0, S.top - standY(S.front.x, S.front.z))).t;
  S.k = THREE.MathUtils.clamp(S.k + S.dir * dt * (S.k < 0.5 ? 1 / 0.9 : 0.5 / S.rise), 0, 1);
  const a = _sm(Math.min(1, S.k * 2)), b = _sm(Math.max(0, S.k * 2 - 1));
  const p0 = S.dir > 0 ? S.from : S.front;
  const fx = THREE.MathUtils.lerp(p0.x, S.front.x, S.dir > 0 ? a : 1), fz = THREE.MathUtils.lerp(p0.z, S.front.z, S.dir > 0 ? a : 1);
  H.pos.x = THREE.MathUtils.lerp(fx, S.x, b); H.pos.z = THREE.MathUtils.lerp(fz, S.z, b);
  H.pos.y += (THREE.MathUtils.lerp(standY(fx, fz), S.y, b) - H.pos.y) * Math.min(1, dt * 14);
  // turn: toward the front spot while walking there, then to the seat's way
  const walkYaw = Math.hypot(S.front.x - S.from.x, S.front.z - S.from.z) > 0.1 ? Math.atan2(S.front.x - S.from.x, S.front.z - S.from.z) : S.yaw;
  const want = S.dir > 0 && S.k < 0.3 ? walkYaw : S.yaw;
  let d = want - H.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); H.yaw += d * Math.min(1, dt * 8); hero.rotation.y = H.yaw;
  H.ph += dt * 4; H.vy = 0; H.onGround = true;
  if (S.k <= 0.5 && S.dir > 0 && a < 1) { R.walk(H.ph, 0.6); hero.updateWorldMatrix(true, true); R.feet(footGround, H.pos.y); }
  else { R.rest(); hero.updateWorldMatrix(true, true); R.seated(S.top, seatGround, b); }
  if (S.dir < 0 && S.k <= 0.5) { H.pos.x = S.front.x; H.pos.z = S.front.z; H.sit = null; R.rest(); }
  return { moving: false, run: false };
}
function seatGround(x, z, from) {                        // feet of a seated body: the floor, never the seat's own top
  const base = inside ? inside.yg : groundAt(WORLD, x, z), h = S3.down(x, z, from, base - 0.3, 1);
  return h && h.n[1] >= WALK_NY ? Math.max(base, h.y) : base;
}

// ------------------------------------------------------------------------------------------------ riding
function mount(n) {
  let live;
  if (n.l) { live = n.l.live; loose.splice(loose.indexOf(n.l), 1); }
  else {
    taken.add(n.v.id); bakeParked(n.c);
    live = buildVehicle(n.v.plan); live.g.position.set(n.v.x, groundAt(WORLD, n.v.x, n.v.z), n.v.z); live.g.rotation.y = n.v.ry; scene.add(live.g);
  }
  live.g.rotation.order = 'YXZ'; live.g.rotation.z = 0;
  ride = { live, v: 0, steer: 0, h: live.g.rotation.y, crank: 0, gas: 0 };
  H.move = null; H.crawl = false; H.swim = false;
  live.g.updateMatrixWorld(true); const from = live.g.worldToLocal(hero.getWorldPosition(new THREE.Vector3()));   // where he stands, in its frame
  if (live.ride === 'car' && live.doorSet && !n.now) {   // plan 24 V1: walk to the driver's door, open it, sit in, shut it
    live.g.updateMatrixWorld(true); const f = live.g.worldToLocal(hero.getWorldPosition(new THREE.Vector3()));
    live.g.add(hero); hero.position.set(f.x, 0, f.z); hero.rotation.set(0, H.yaw - live.g.rotation.y, 0);
    ride.door = { dir: 1, t: 0, from: [f.x, f.z], yaw: hero.rotation.y, plan: null };
    const far = Math.hypot(f.x - live.door[0], f.z - live.door[2]); ride.door.head = far > 0.2 ? Math.atan2(live.door[0] - f.x, live.door[2] - f.z) : -Math.PI / 2;   // at the door already: face the car
    ride.door.plan = doorPlan(live, far, Math.abs(Math.atan2(Math.sin(ride.door.head - hero.rotation.y), Math.cos(ride.door.head - hero.rotation.y))));
  } else { live.g.add(hero); live.fwd = null; hero.position.set(...live.seat); hero.position.y -= live.ride === 'car' ? 0 : 0.86; hero.rotation.set(0, 0, 0); if (live.ride === 'car') hero.position.y = 0;
    if (live.ride !== 'car' && !n.now) {                  // to the side he is nearer, then a leg over (swingStep)
      const a = [live.seat[0] + (from.x < live.seat[0] ? -BESIDE : BESIDE), 0, live.seat[2] - 0.05], d = Math.hypot(from.x - a[0], from.z - a[2]);
      ride.swing = { dir: 1, t: 0, a, from: [from.x, from.z], yaw: H.yaw - live.g.rotation.y, walk: THREE.MathUtils.clamp(Math.max(d / 1.4, Math.abs(Math.atan2(Math.sin(H.yaw - live.g.rotation.y), Math.cos(H.yaw - live.g.rotation.y))) / 4), 0.1, 1.2) };   // time to turn, too
      hero.position.set(from.x, 0, from.z); hero.rotation.set(0, ride.swing.yaw, 0); } }
  hero.visible = true;
  audio.fx('mount'); if (live.ride !== 'bicycle') audio.fx('start');
  if (!ride.door) say({ bicycle: 'cycling', scooter: 'on the scooter', motorbike: 'on the motorbike', car: 'driving' }[live.ride] + (tpad.on ? '' : live.ride === 'car' ? '   H horn  V view  E get out' : '   H horn  E get off'));
}
function dismount() {
  if (ride.door || ride.swing) return;                   // mid-way in or out
  if (Math.abs(ride.v) > 2.5) return say('slow down first');
  { // plan 21 C6: a car left in a pay-and-park lot needs a free bay (parkinglot.js mayPark); a two-wheeler always fits
    const lot = SPIRAL && lotAt(SPIRAL.lots, ride.live.g.position.x, ride.live.g.position.z);
    if (lot) { const m = mayPark(lot, lotStateNow(lot.whole), ride.live.ride); if (!m.ok) return say(m.say); if (m.say) say(m.say); }
  }
  const live = ride.live, g = live.g, side = live.ride === 'car' ? live.wid / 2 + 0.6 : BESIDE, az = live.ride === 'car' ? 0.3 : live.seat[2] - 0.05, end = (live.len || 2) / 2 + 0.7;
  // step off on the first free side: driver's side, the other side, then front / back (never into a wall)
  let wp = null;
  for (const [ox, oz] of [[side, live.ride === 'car' ? 0.3 : az], [-side, az], [0, end], [0, -end]]) {   // a two-wheeler: the very spot the leg-over ends on
    const t = new THREE.Vector3(ox, 0, oz).applyAxisAngle(new THREE.Vector3(0, 1, 0), ride.h).add(g.position), t0 = t.clone();
    const own = live.ride === 'car' ? [carRect(g.position.x, g.position.z, ride.h, live.len, live.wid)] : [];
    const hit = collide(t, 0.3, [...solidsNear(t.x, t.z), ...own]);
    if (!hit && groundAt(WORLD, t.x, t.z) > SEA_Y - 0.6) { wp = t; wp.side = ox === side && live.ride === 'car' ? 0 : 1; break; }
    wp ||= t0.distanceTo(t) < 0.5 ? t : null;
  }
  if (!wp) return say('no room to get off here');
  if (live.ride === 'car' && live.doorSet && wp.side === 0) { ride.v = 0; ride.door = { dir: -1, t: 0, plan: doorPlan(live, 0) }; return; }   // out by the door
  if (live.ride !== 'car') { g.updateMatrixWorld(true); const l = g.worldToLocal(wp.clone()); ride.v = 0; ride.swing = { dir: -1, t: 0, a: [live.seat[0] + (l.x < live.seat[0] ? -BESIDE : BESIDE), 0, live.seat[2] - 0.05], walk: 0, wp }; return; }   // a leg back over, then stand beside it
  leaveRide(wp);
}
function leaveRide(wp) {
  const live = ride.live, g = live.g;
  scene.add(hero); hero.visible = true; hero.position.copy(wp); hero.position.y = groundAt(WORLD, wp.x, wp.z); hero.rotation.set(0, ride.h, 0); H.yaw = ride.h;
  if (live.lean) g.rotation.z = 0.12;                    // stood on its stand
  loose.push({ live }); if (loose.length > 6) { const o = loose.shift(); scene.remove(o.live.g); }
  ride = null; R.rest(); audio.fx('mount');
}
const _gripL = new THREE.Vector3(), _gripR = new THREE.Vector3(), _footL = new THREE.Vector3(), _footR = new THREE.Vector3();
// how far into the box world a ride is (its circles at 80%: the push leaves it just touching), plan 22 R1
const _last = new THREE.Vector3();
function rideDepth(p, fwd, ends, feet, r) {
  let d = 0;
  for (const o of ends) if (S3.pushFlat(p.x + fwd.x * o, p.z + fwd.z * o, feet + RIDE_CLEAR, feet + 1.5, r * 0.8, _push)) d += Math.hypot(_push.x, _push.z);
  return d;
}
// ------------------------------------------------------------------------------------------------ car doors (plan 24 V1)
// Getting in, as GTA's: walk to the driver's door, turn to it, the hand on the handle opens it (0.45 s), he backs in and
// sits on the sill turning to face out of the car's way (the seated blend, hips onto the cushion), swings his legs in
// facing forward, and the door shuts while his hands go to the wheel and his feet to the pedals. Getting out is the same
// played backwards, ending stood by the shut door. All in the car's frame (the hero is its child the whole time).
const _dA = new THREE.Vector3(), _dB = new THREE.Vector3(), _dC = new THREE.Vector3(), _dD = new THREE.Vector3();
const TURN = 4;                                            // rad/s: how fast he turns on his feet getting in
function doorPlan(live, dist, turn = 0) {                  // [phase, seconds]: walk, open, sit (onto the sill), swing (legs in), shut
  return [['walk', THREE.MathUtils.clamp(Math.max(dist / 1.4, turn / TURN), 0.12, 1.8)], ['open', 0.45], ['sit', 0.7], ['swing', 0.55], ['shut', 0.4]];
}
function carSeatTop(L0) { return L0.g.localToWorld(_dA.set(L0.seat[0], L0.seat[1], L0.seat[2])).y; }
function carFloor(L0) { const g = L0.g; return (x, z) => { const p = g.worldToLocal(_dD.set(x, 0, z)); return Math.abs(p.x) < L0.wid / 2 - 0.08 ? g.position.y + L0.R * 0.45 + 0.05 : groundAt(WORLD, x, z); }; }
// the driving pose: seated on the cushion, hands on the rim (turned with the wheel), feet on the pedals; k blends the
// hands and feet from where the seated pose left them (0) to the wheel and pedals (1)
const HAIR_OVER = 0.42;
function carPose(L0, steer, k = 1) {
  const g = L0.g; g.updateWorldMatrix(true, true);
  if (k >= 1) { R.rest(); R.ride('car', 0, steer); R.perch(carSeatTop(L0));
    // a low roof: he reclines until the top of his hair (HAIR_OVER over the head bone, measured on the mesh) clears it by 3 cm
    const hb = man?.bones?.head; if (hb && L0.roofAt) for (let i = 0; i < 6; i++) { hb.getWorldPosition(_dB); g.worldToLocal(_dB); if (_dB.y + HAIR_OVER < L0.roofAt(_dB.z) - 0.03) break; R.bend(-0.07); } }
  // the hands hold the rim up to HANDS radians of turn; past that the wheel slides under them (following it all the way
  // took one arm straight over the top and spun its forearm 57 degrees in a step)
  const w = L0.wheelMesh, turned = w.rotation.z; w.rotation.z = THREE.MathUtils.clamp(turned, -HANDS, HANDS); w.updateWorldMatrix(true, false);
  const tL = w.localToWorld(_gripL.set(...L0.grips[0])), tR = w.localToWorld(_gripR.set(...L0.grips[1]));
  w.rotation.z = turned; w.updateWorldMatrix(true, false);
  // the balls of the feet on the pedals, the heels on the floor behind: the ankles BALL back from each pedal
  const pL = g.localToWorld(_footL.set(L0.pedals[0][0], L0.pedals[0][1], L0.pedals[0][2] - BALL)), pR = g.localToWorld(_footR.set(L0.pedals[1][0], L0.pedals[1][1], L0.pedals[1][2] - BALL));
  const b = man?.bones;
  if (k < 1 && b?.footL && b?.footR) { pL.lerpVectors(b.footL.getWorldPosition(_dB), pL, k); pR.lerpVectors(b.footR.getWorldPosition(_dC), pR, k); }
  // hands: solved on the rim itself, then turned there from where the arms were by k (a palm laid on a point half way
  // to the wheel has no rim to face, and the forearm spun 81 degrees in a frame)
  const arms = k < 1 ? ARMS.map(n => b?.[n]).filter(Boolean) : [], from = arms.map(x => x.quaternion.clone());
  R.grip(tL, tR, 0); handsOnWheel(L0, tL, tR); arms.forEach((x, i) => x.quaternion.slerpQuaternions(from[i], x.quaternion.clone(), k));
  R.plant(pL, pR, true); hero.updateMatrixWorld(true);
}
const HANDS = 0.8, BALL = 0.1;   // BALL: the ball of the foot this far ahead of the ankle (the seats gate's own measure)
const ARMS = ['L', 'R'].flatMap(sd => ['upperarm' + sd, 'forearm' + sd, 'hand' + sd]);
// the palms laid on the rim, facing its centre, fingers over it (they were wrists placed on it with the hand left hanging)
const _hub = new THREE.Vector3();
function handsOnWheel(L0, tL, tR) {
  L0.wheelMesh.getWorldPosition(_hub); L0.g.getWorldQuaternion(_barQ);
  for (const [sd, t, o] of [['L', tL, 1], ['R', tR, -1]]) {
    const u = man?.bones?.['upperarm' + sd]; if (!u) continue;
    const low = man.bones['forearm' + sd], hand = man.bones['hand' + sd], arm = [u, low, hand];
    u.getWorldPosition(_barPole).add(_barSide.set(o * 0.35, -0.35, 0).applyQuaternion(_barQ));
    for (const b of arm) b.quaternion.copy(b.userData.rest);                     // the fingers carry on from the forearm (armsOnBars)
    u.updateMatrixWorld(true); ik2(u, low, hand, t, _barPole); low.getWorldPosition(_barF); _barF.subVectors(t, _barF).normalize();
    _barN.subVectors(_hub, t).normalize(); _barF.addScaledVector(_barN, -_barF.dot(_barN)).normalize();
    for (const b of arm) b.quaternion.copy(b.userData.rest);
    u.updateMatrixWorld(true); palmTo(man, sd, t, _barF, _barN, _barPole, 'hold', 1);
    hingeElbow(man, sd); palmTo(man, sd, t, _barF, _barN, _barPole, 'hold', 1); shareTwist(man, sd);
    u.updateMatrixWorld(true);
  }
}
function doorStep(dt) {
  const D = ride.door, L0 = ride.live, P = D.plan, dir = D.dir;
  D.t += dt; let t = D.t, i = 0;
  const order = dir > 0 ? P : [...P].reverse().filter(p => p[0] !== 'walk');
  while (i < order.length - 1 && t > order[i][1]) { t -= order[i][1]; i++; }
  const [ph, len] = order[i], u0 = Math.min(1, t / len), u = dir > 0 ? u0 : 1 - u0, e = _sm(u);
  const dp = [L0.door[0], L0.door[2]], sill = [L0.seat[0] + 0.32, L0.seat[2]], seat = [L0.seat[0], L0.seat[2]];
  const lerp2 = (a, b, k) => hero.position.set(a[0] + (b[0] - a[0]) * k, 0, a[1] + (b[1] - a[1]) * k);
  const yawTo = (a, b, k) => { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); hero.rotation.y = a + d * k; };
  const top = () => carSeatTop(L0), floor = carFloor(L0);
  R.rest(); hero.updateWorldMatrix(true, true);
  if (ph === 'walk') { H.ph += dt * 5.2; lerp2(D.from, dp, e); const off = Math.atan2(Math.sin(D.head - D.yaw), Math.cos(D.head - D.yaw)); yawTo(D.yaw, D.head, Math.min(1, t * TURN / (Math.abs(off) || 1))); R.walk(H.ph, 0.6); L0.doorSet(0); }
  else if (ph === 'open') { lerp2(dp, dp, 0); L0.doorSet(e);
    if (dir > 0) { D.walkYaw ??= hero.rotation.y; yawTo(D.walkYaw, -Math.PI / 2, Math.min(1, u0 * 2.5)); hero.updateWorldMatrix(true, true); const w = _seg(u, 0.05, 0.4) * (1 - _seg(u, 0.55, 0.98));   // the hand goes out to the handle and comes back, never jumps
      if (w > 0.001 && L0.handle) { const b = man?.bones || {}, bs = ['spine', 'chest', 'upperarmL', 'forearmL', 'handL', 'upperarmR', 'forearmR', 'handR'].map(n => b[n]).filter(Boolean), was = bs.map(x => x.quaternion.clone());
        R.grip(L0.doorG.localToWorld(_dB.set(...L0.handle)), null, 2); if (w < 1) bs.forEach((x, i) => x.quaternion.slerp(was[i], 1 - w)); } }
    else hero.rotation.y = Math.PI / 2; }                // out: he stands facing away and the door swings shut behind him
  else if (ph === 'sit') { L0.doorSet(1); lerp2(dp, sill, e); hero.rotation.y = dir > 0 ? -Math.PI / 2 + Math.PI * e : Math.PI / 2; hero.updateWorldMatrix(true, true); R.seated(top(), floor, e); }
  else if (ph === 'swing') { L0.doorSet(1); lerp2(sill, seat, e); yawTo(Math.PI / 2, 0, e); hero.updateWorldMatrix(true, true); R.seated(top(), floor, 1); }
  else { hero.position.set(seat[0], 0, seat[1]); hero.rotation.y = 0; L0.doorSet(1 - e); hero.updateWorldMatrix(true, true); R.seated(top(), floor, 1); carPose(L0, 0, e); }
  if (ph === 'walk' && dir < 0) L0.doorSet(0);
  hero.updateMatrixWorld(true);
  const done = D.t >= order.reduce((a, p) => a + p[1], 0);
  if (done) {
    ride.door = null; L0.doorSet(0);
    if (dir > 0) say('driving' + (tpad.on ? '' : '   H horn  V view  E get out'));
    else { const wp = L0.g.localToWorld(new THREE.Vector3(dp[0], 0, dp[1])); leaveRide(wp); hero.rotation.y = H.yaw = L0.g.rotation.y + Math.PI / 2; }
  }
  return { speed: 0 };
}
const SWING = 1.0, BESIDE = 0.55;   // [S: shapes] seconds for a leg over a two-wheeler, on or off; how far beside its middle he stands
const UNSTICK_UP = 1.2;   // metres: the tallest slab top (a hall's plinth, a loading dock) a teleport that landed inside it may lift him onto
// a two-wheeler's bar grips (in the steered group's frame, bars straight), measured once; +x first: his left (he faces +z)
function barGrips(L0) {
  const g = L0.g, st = L0.steer?.[0] || g;
  if (!L0.grips) {
    const keep = st.rotation.y; if (st !== g) st.rotation.y = 0; g.updateWorldMatrix(true, true);
    L0.grips = L0.bars.map(p => st.worldToLocal(g.localToWorld(new THREE.Vector3(...p)))).sort((a, b) => b.x - a.x);
    st.rotation.y = keep;
  }
  g.updateWorldMatrix(true, true);
  return L0.grips.map(p => st.localToWorld(p.clone()));
}
// his hands round the bars, by w: the back leans to them, then each arm is solved with the elbow out and down (one bend,
// the same every frame), the palm on the grip, the forearm rolling with the hand
const _barF = new THREE.Vector3(), _barN = new THREE.Vector3(), _barPole = new THREE.Vector3(), _barSide = new THREE.Vector3(), _barQ = new THREE.Quaternion();
function armsOnBars(L0, w = 1) {
  if (!L0.bars || w <= 0.001 || Q.has('oldgrip')) return;
  const [tL, tR] = barGrips(L0), st = L0.steer?.[0] || L0.g;
  { // the back's lean to the bars, by w too (a half-way lean, so nothing pops as the hands arrive); the arms follow below
    const B = man?.bones || {}, back = ['spine', 'chest', 'neck', 'head'], arm = ['upperarmL', 'upperarmR', 'forearmL', 'forearmR', 'handL', 'handR'];
    const was = [...back, ...arm].map(n => B[n]?.quaternion.clone());
    R.grip(tL, tR, 8, true);
    [...back, ...arm].forEach((n, i) => { const b = B[n]; if (!b) return; if (i >= back.length) b.quaternion.copy(was[i]); else if (w < 1) b.quaternion.slerp(was[i], 1 - w); });
  }
  st.getWorldQuaternion(_barQ);
  hero.updateMatrixWorld(true);
  for (const [sd, t, o] of [['L', tL, 1], ['R', tR, -1]]) {
    const u = man?.bones?.['upperarm' + sd]; if (!u) continue;
    u.getWorldPosition(_barPole).add(_barSide.set(o * 0.35, -0.3, -0.1).applyQuaternion(_barQ));
    // the fingers carry on from the forearm (a straight wrist): solve once to find where the elbow goes, then lay the palm
    const low = man.bones['forearm' + sd], hand = man.bones['hand' + sd], arm = [u, low, hand], from = arm.map(b => b.quaternion.clone());
    for (const b of arm) b.quaternion.copy(b.userData.rest);                     // solved from the hanging arm every time: one pose for one place
    u.updateMatrixWorld(true); ik2(u, low, hand, t, _barPole); low.getWorldPosition(_barF); _barF.subVectors(t, _barF).normalize();
    _barN.set(0, -1, 0).addScaledVector(_barF, _barF.y).normalize();                 // palm down, square to the fingers
    for (const b of arm) b.quaternion.copy(b.userData.rest);
    u.updateMatrixWorld(true); palmTo(man, sd, t, _barF, _barN, _barPole, 'hold', 1);
    hingeElbow(man, sd); palmTo(man, sd, t, _barF, _barN, _barPole, 'hold', 1);   // the hand laid again on the rolled arm
    shareTwist(man, sd);
    if (w < 1) arm.forEach((b, i) => b.quaternion.slerp(from[i], 1 - w));        // on the way there: between the pose he had and this
    u.updateMatrixWorld(true);
  }
}
// where his soles go, world: the bicycle's pedals (the crank's second arm is the +x one: his left), else the pegs
function rideFeet(L0) {
  const g = L0.g; g.updateWorldMatrix(true, true);
  if (L0.crank) { const arms = L0.crank.children.filter(o => o.isGroup); return arms.length === 2 ? [arms[1].localToWorld(new THREE.Vector3(0.13, -0.17, 0)), arms[0].localToWorld(new THREE.Vector3(-0.13, -0.17, 0))] : null; }
  if (!L0.pegs) return null;
  const [, py, pz] = L0.pegs, w = L0.ride === 'scooter' ? 0.12 : 0.2; return [g.localToWorld(new THREE.Vector3(w, py, pz)), g.localToWorld(new THREE.Vector3(-w, py, pz))];
}
// the seated pose on a two-wheeler: the ride pose, slid up the seat to an upright reach, hands on the bars, soles down
function ridePose(L0) {
  R.rest(); R.ride(L0.ride, L0.crank ? ride.crank : 0, ride.steer);   // from rest every frame: nothing left over from the last pose or bike
  if (!L0.bars || !hero.visible || Q.has('oldgrip')) return;
  if (L0.fwd == null) {                                  // owner 12-08: once, slide him up the seat (at most 25 cm)
    L0.fwd = 0; for (let i = 0; i < 10; i++) { hero.updateMatrixWorld(true); const gap = R.reachGap(...barGrips(L0));
      if (!(gap > 0.005) || L0.fwd >= 0.25) break; const d = Math.min(gap * 0.8, 0.25 - L0.fwd); L0.fwd += d; hero.position.z += d; }
  }
  armsOnBars(L0);
  const f = rideFeet(L0); if (f) R.plant(...f);
  hero.updateMatrixWorld(true);
}
// getting on and off a two-wheeler: walk to its side, hands to the bars, the near leg swung back, up over the tail to the
// far peg while the hips come across and sit; getting off is the same played backwards. All in the bike's frame.
const _ease = x => x * x * (3 - 2 * x), _seg = (k, a, b) => _ease(THREE.MathUtils.clamp((k - a) / (b - a), 0, 1));
function swingPose(L0, A, k) {
  const g = L0.g, seat = L0.seat;
  hero.position.set(seat[0], seat[1] - 0.86, seat[2] + (L0.fwd || 0)); hero.rotation.set(0, 0, 0); R.rest(); g.updateWorldMatrix(true, true);
  ridePose(L0); const sat = hero.position.clone(), pegs = rideFeet(L0)?.map(p => g.worldToLocal(p));
  const bones = Object.values(man?.bones || {}), seated = bones.map(b => b.quaternion.clone());
  const move = _seg(k, 0.3, 0.85), sit = _seg(k, 0.55, 1);
  hero.position.set(A[0] + (sat.x - A[0]) * move, sat.y * sit, A[2] + (sat.z - A[2]) * move);
  R.rest(); bones.forEach((b, i) => b.quaternion.slerp(seated[i], sit));
  R.bend(0.45 * Math.sin(Math.PI * _seg(k, 0, 1)));      // he leans over the bars as the leg goes over behind him
  hero.updateMatrixWorld(true);
  armsOnBars(L0, _seg(k, 0, 0.3));
  if (!pegs) return;
  const sd = A[0] > seat[0] ? 1 : -1;                   // stood on its +x side his right leg (-x of him) is the near one: it goes over
  const near = sd > 0 ? 1 : 0, far = 1 - near;          // pegs: [0] +x, [1] -x; the peg on his standing side and the far one
  const stand = new THREE.Vector3(A[0] + sd * 0.1, 0, A[2]), swing = new THREE.Vector3(A[0] - sd * 0.1, 0, A[2]);
  const over = new THREE.Vector3(seat[0], seat[1] + 0.3, seat[2] - 0.6), u = _seg(k, 0.12, 0.82), end = pegs[near];
  const c = over.multiplyScalar(2).addScaledVector(swing, -0.5).addScaledVector(end, -0.5);   // a curve through the point over the tail
  const moved = swing.clone().multiplyScalar((1 - u) * (1 - u)).addScaledVector(c, 2 * u * (1 - u)).addScaledVector(end, u * u);
  stand.lerp(pegs[far], _seg(k, 0.75, 1));
  const world = p => g.localToWorld(p.clone());
  R.plant(world(sd > 0 ? stand : moved), world(sd > 0 ? moved : stand));    // plant(left, right)
  hero.updateMatrixWorld(true);
}
function swingStep(dt) {
  const W = ride.swing, up = W.dir > 0, L0 = ride.live; W.t += dt; ride.v = 0; ride.gas = 0;
  if (up && W.t < W.walk) {                              // to its side
    const u = _ease(W.t / W.walk), dx = W.a[0] - W.from[0], dz = W.a[2] - W.from[1];
    hero.position.set(W.from[0] + dx * u, 0, W.from[1] + dz * u);
    const head = Math.hypot(dx, dz) > 0.2 ? Math.atan2(dx, dz) : 0;   // on the spot already: no way to face but the bike's
    let turn = head * (1 - _seg(u, 0.6, 1)) - W.yaw; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); hero.rotation.set(0, W.yaw + turn * Math.min(1, W.t * 6 / (Math.abs(turn) || 1)), 0);
    H.ph += dt * 5.2; R.rest(); R.walk(H.ph, 0.6); hero.updateMatrixWorld(true);
    return { speed: 0 };
  }
  const k = THREE.MathUtils.clamp((W.t - W.walk) / SWING, 0, 1);
  swingPose(L0, W.a, up ? k : 1 - k);
  if (k >= 1) { const w = W.wp; ride.swing = null; if (!up) leaveRide(w); }
  return { speed: 0 };
}
function driveStep(dt) {
  if (ride.door) return doorStep(dt);
  if (ride.swing) return swingStep(dt);
  const L0 = ride.live, g = L0.g;
  let thr = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0), st = (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) - (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0);
  const sk = radial(tpad.stick.x, tpad.stick.y), pd = radial(INPUT.S.pad.lx, INPUT.S.pad.ly, INTUNE.PAD_DEAD); thr += sk.y + pd.y; st -= sk.x + pd.x;   // touch and pad: the stick is throttle and steering
  thr = THREE.MathUtils.clamp(thr, -1, 1); st = THREE.MathUtils.clamp(st, -1, 1);
  if (ride.stall > 0) { ride.stall -= dt; thr = 0; }                 // plan 25 C5: stalled after a crash, no drive for a moment
  const brake = keys.has('Space') || INPUT.S.pad.brake;
  ride.gas = Math.max(0, thr);
  if (brake) ride.v -= Math.sign(ride.v) * Math.min(Math.abs(ride.v), L0.brake * dt);
  else if (thr > 0) ride.v += L0.acc * dt * (1 - ride.v / L0.maxV);
  else if (thr < 0) ride.v -= (ride.v > 0.2 ? L0.brake : L0.acc * 0.5) * dt;
  ride.v -= ride.v * (thr ? 0.05 : 0.35) * dt;                                         // rolling drag
  ride.v = THREE.MathUtils.clamp(ride.v, -L0.maxV * 0.25, L0.maxV);
  const want = st * L0.steerMax / (1 + Math.abs(ride.v) * 0.07);
  ride.steer += (want - ride.steer) * Math.min(1, dt * 6);
  const h0 = ride.h;
  ride.h += ride.v / L0.wb * Math.tan(ride.steer) * dt;
  const fwd = new THREE.Vector3(Math.sin(ride.h), 0, Math.cos(ride.h));
  // plan 22 R1: the same world walking meets (the 2D street solids and the box world S3), in sub-steps of at most 15 cm
  // so no speed or frame hitch skips a wall (tests/play/ride-walls.mjs). A circle at the middle and (cars) one at each
  // end; a step that still leaves the ride in something is not taken. Head-on it bounces, glancing it slides.
  const p = g.position.clone(), feet = g.position.y, travel = ride.v * dt, nSub = Math.max(1, Math.ceil(Math.abs(travel) / 0.15));
  const ends = L0.ride === 'car' ? [0, -L0.len * 0.32, L0.len * 0.32] : [0], push = new THREE.Vector3(), pushB = new THREE.Vector3();
  // plan 25 C1: the traffic near him is solid too, each a turned box with its own speed and mass
  const bods = townLife && !inside ? townLife.bodies(p.x, p.z, 16) : [];
  for (const b of bods) b.o = [b.x, b.z, Math.sin(b.ry), Math.cos(b.ry), b.wid / 2, b.len / 2];
  let hit = false, hitB = null;
  for (let k = 0; k < nSub; k++) {
    const lx = p.x, lz = p.z; p.addScaledVector(fwd, travel / nSub);
    carProps(p, fwd, L0);                              // plan 25 C4: a bin or a parked bike goes over before the walls see it
    let left = false;
    for (let it = 0; it < 3; it++) {
      let moved = false;
      for (const o of ends) {
        const e = p.clone().addScaledVector(fwd, o), e0 = e.clone();
        collide(e, L0.radius, solidsNear(e.x, e.z));
        if (S3.pushFlat(e.x, e.z, feet + RIDE_CLEAR, feet + 1.5, L0.radius, _push)) { e.x += _push.x; e.z += _push.z; }
        if (bods.length && L0.ride !== 'car') { const e1 = e.clone(); for (const b of bods) if (collideTurned(e, L0.radius, b.o)) hitB = b; pushB.add(_last.copy(e).sub(e1)); }
        if (e.distanceToSquared(e0) > 1e-8) { push.add(e.sub(e0)); p.add(e); moved = true; }
      }
      if (L0.ride === 'car') for (const b of bods) {          // a car against a car: box against box (circles leave the corners in)
        const q = boxPush(p.x, p.z, ride.h, L0.wid / 2, L0.len / 2, b);
        if (q) { p.x += q[0]; p.z += q[1]; push.x += q[0]; push.z += q[1]; pushB.x += q[0]; pushB.z += q[1]; hitB = b; moved = true; }
      }
      if (!moved) break;
      hit = true; left = it === 2;
    }
    if (left && rideDepth(p, fwd, ends, feet, L0.radius) > rideDepth(_last.set(lx, 0, lz), fwd, ends, feet, L0.radius) + 1e-3) { p.x = lx; p.z = lz; break; }   // deeper in: not taken (a ride already touching can still back out)
    carPeople(p, fwd, L0);                             // plan 25 C3: the people on the street, each sub-step (a fast car can't pass one)
  }
  // turning in a tight place swings the body into a wall the circles had cleared a moment before: a frame that ends deeper in
  // than it began (position and heading both) is not taken (playtest: a car left inside a yard's truck and a wall)
  { const d1 = rideDepth(p, fwd, ends, feet, L0.radius);
    if (d1 > RIDE_IN && d1 > rideDepth(g.position, _fwd0.set(Math.sin(h0), 0, Math.cos(h0)), ends, feet, L0.radius)) { p.copy(g.position); ride.h = h0; ride.v *= 0.3; } }
  if (hitB) {                                          // plan 25: one impulse along the contact normal, shared by mass
    const n = pushB.lengthSq() > 1e-8 ? pushB.clone().normalize() : fwd.clone().negate();   // from them toward him
    const u = fwd.clone().multiplyScalar(ride.v), w = new THREE.Vector3(Math.sin(hitB.ry), 0, Math.cos(hitB.ry)).multiplyScalar(hitB.v);
    const v1 = u.dot(n), v2 = w.dot(n), close = v2 - v1, vPre = ride.v;
    if (close > 0.05) {
      const m1 = massOf(L0.kind), m2 = massOf(hitB.kind), [a1, a2] = impulse1D(m1, v1, m2, v2, 0.2), bd = bandOf(close);
      u.addScaledVector(n, a1 - v1); ride.v = u.dot(fwd);
      townLife.knock(hitB, n.x * (a2 - v2), n.z * (a2 - v2), bd); knocked(TOWN, bd, day, { pid: hitB.n?.pid ?? hitB.pid, at: { x: hitB.x, z: hitB.z }, ride: true });   // 35 A: a crash is in tomorrow's paper
      hurtRide(L0, n.x, n.z, close * 2 * m2 / (m1 + m2), { at: new THREE.Vector3(hitB.x, 0, hitB.z) });   // C5: each car takes its share by mass
      if (!hitB.c.two && L0.ride === 'car') hurtCar(hitB.c.m, -n.x, -n.z, close * 2 * m1 / (m1 + m2), { at: p.clone() });
      if (L0.ride !== 'car' && (bd === 'hit' || bd === 'crash')) ride.throw = { band: bd, close, nx: n.x, nz: n.z, v0: vPre, kind: hitB.kind };
      if (bd !== 'brush') audio.fx('bump', { band: bd, mat: 'metal' });
      ride.shake = Math.max(ride.shake || 0, Math.min(1, close / 14));
      contactLog.push({ t: performance.now(), band: bd, close, m1, m2, v1, v2, a1, a2, kind: hitB.kind, mine: L0.kind, who: hitB.c });
      if (contactLog.length > 50) contactLog.shift();
    }
    if (push.distanceToSquared(pushB) < 1e-8) hit = false;          // only traffic touched: the wall rule below is not for it
  }
  if (hit) {
    push.sub(pushB);
    const n = push.lengthSq() > 1e-8 ? push.normalize() : fwd.clone().negate(), head = -fwd.dot(n) * Math.sign(ride.v || 1);
    ride.wall = performance.now();                    // the gates: a wall touched this frame
    { const c = Math.abs(ride.v) * Math.max(0, head); if (c > 1.5) hurtRide(L0, n.x, n.z, c);   // C5: a fixed solid takes nothing, the car all of it
      if (L0.ride !== 'car' && c >= 4 && !ride.throw) ride.throw = { band: bandOf(c), close: c, nx: n.x, nz: n.z, v0: ride.v, kind: 'wall' }; }   // C6: two wheels throw him
    if (Math.abs(ride.v) > 3 && head > 0.5) { audio.fx('bump', { band: bandOf(Math.abs(ride.v) * head), mat: 'wall' }); ride.v *= -0.25; }
    else ride.v *= head > 0.5 ? 0.3 : 1 - 0.5 * Math.max(0, head);
  }
  // the sea stops wheels
  if (groundAt(WORLD, p.x, p.z) < SEA_Y + 0.05) { p.copy(g.position); ride.v = 0; }
  g.position.x = p.x; g.position.z = p.z;
  g.rotation.y = ride.h;
  groundPose.step(L0, ride, dt);                       // plan 25 C7: height, pitch and roll from the wheels (ground.js)
  if (L0.ride !== 'car') { const lean = THREE.MathUtils.clamp(-ride.steer * ride.v * 0.09 * L0.lean, -0.5, 0.5);
    g.rotation.z += (lean - g.rotation.z) * Math.min(1, dt * 5); }
  for (const w of L0.wheels) w.m.rotation.x += ride.v / w.R * dt;
  for (const s of L0.steer) s.rotation.y = ride.steer;
  if (L0.wheelMesh) L0.wheelMesh.rotation.z = -ride.steer * 2.5;
  if (L0.crank) { if (ride.gas > 0 || Math.abs(ride.v) > 0.3 && thr > 0) ride.crank += ride.v / 0.9 * dt * 1.2; L0.crank.rotation.x = ride.crank; }
  if (L0.ride === 'car') { if (L0.grips) carPose(L0, ride.steer); else R.ride('car', 0, ride.steer); }
  else ridePose(L0);
  return { speed: ride.v };
}

// ------------------------------------------------------------------------------------------------ inside
const EDGE = 0.17;
// indoor fill: daylight through the windows by day, the tubes after dark while the place is open; shut, only the
// watchman's lamp (night runs 0..0.72)
const FILL_DAY = 0.8, FILL_LIT = 0.86, FILL_SHUT = 0.45;
function roomLight(night) {
  const r = inside ? inside.rect : world.interiors?.here();
  shared.uInFill.value = r ? THREE.MathUtils.lerp(FILL_DAY, insideShut() ? FILL_SHUT : FILL_LIT, night / 0.72) : 0;
  if (r) shared.uInBox.value.set(r[0] - EDGE, r[1] - EDGE, r[2] + EDGE, r[3] + EDGE);
}
function enter(d, f) {
  const { c, lot } = d, b = lot.b;
  if (f > b.floors - 1) f = 0;
  if (inside?.g) { scene.remove(inside.g); forgetParts(inside.g); release(inside.g); }
  dropShop();
  const facade = c.g.children.find(o => o.userData?.lot === lot) || c.g.getObjectByProperty?.('name', `building:${b.kind}:${b.seed}`);
  if (facade) { facade.visible = false; facade.userData.show?.(false); }
  const g = buildBuilding(b, { interiors: f, cell: true, bake: false, shopCols: lot.shops.map(s => s.ci), shopFit: Object.fromEntries(lot.shops.map(s => [s.ci, s.plan])) });
  g.position.set(c.p.x + lot.x, 0.15 + (lot.y || 0), c.p.z + lot.z); g.rotation.y = lot.ry; scene.add(g); g.updateMatrixWorld(true);
  const y0 = 0.15 + (lot.y || 0) + f * b.FH;   // his floor's walls and furniture are boxes in the one collision world (S3), no second list
  const baked = bake(g); g.traverse(m => m.geometry?.dispose()); scene.remove(g);
  baked.position.copy(g.position); baked.rotation.copy(g.rotation); scene.add(baked);
  baked.updateMatrixWorld(true); S3.add('inside', baked); S3.only('inside');   // inside: his floor's walls, furniture, slabs
  const s = lot.ry ? -1 : 1, rect = [c.p.x + lot.x - lot.w / 2, c.p.z + lot.z - lot.d / 2, c.p.x + lot.x + lot.w / 2, c.p.z + lot.z + lot.d / 2];
  inside = { c, lot, f, g: baked, rect, y0, yg: 0.15 + (lot.y || 0), facade, door: d };
  const door = doorOf(lot);
  // entry spot: well inside the door (the lobby's middle, short of the stairs), so the camera behind him has room
  const inward = Math.max(1.1, Math.min(2.6, (door.core ? Math.min(4.2, b.D * 0.42) : b.D * 0.5) - 1.0));
  // the spot: as deep as wanted, stepping back toward the door until his whole body is clear (S3 and the floor's solids)
  // and the doorway sees him (no partition between: the lens follows him in along that line)
  const spot = (at, k0, k1) => {
    const _o = { x: 0, y: 0, z: 0 }, e = at(-0.3), eye = new THREE.Vector3(e.x, y0 + 1.55, e.z), dir = new THREE.Vector3();
    const clear = q => !S3.pushFlat(q.x, q.z, y0 + 0.08, y0 + 1.7, 0.28, _o) && !solids.some(r => q.x > r[0] - 0.26 && q.x < r[2] + 0.26 && q.z > r[1] - 0.26 && q.z < r[3] + 0.26);
    const seen = q => { dir.set(q.x - eye.x, 0, q.z - eye.z); const L = dir.length(); dir.divideScalar(L); return !S3.ray(eye, dir, L); };
    // deep enough that the lens behind him has room (1.5 m), to either side of the door's line if furniture stands on it
    const deep = Math.min(k0, 1.6);
    for (const [lo, side] of [[deep, [0, 0.25, -0.25, 0.5, -0.5, 0.75, -0.75, 1, -1, 1.25, -1.25, 1.5, -1.5]], [k1, [0]]]) for (let k = k0; k >= lo; k -= 0.2) for (const l of side) { const q = at(k, l); if (clear(q) && seen(q)) return q; }
    for (let k = k0; k >= k1; k -= 0.2) { const q = at(k, 0); if (clear(q)) return q; }
    return at(k1, 0);
  };
  // plan 37 B1: he is not moved to the spot: he walks there through the doorway (walkStep, H.entry), the room already built round him
  if (f === 0 && !H.inFromStairs && !d.shop) { const q = spot((k, l = 0) => ({ x: c.p.x + door.x + s * l, z: c.p.z + door.z - s * (0.6 + k) }), inward, 0.5); H.entry = { x: q.x, z: q.z, t: 4 }; }
  if (f === 0 && d.shop && !H.inFromStairs) {          // as deep as 2.6 m in, stepping back toward the door until he is clear of shelves
    const sd = shopDoorOf(lot, d.shop), w = spot((k, l = 0) => toW(c, lot, sd.bx + l, sd.front - 0.17 - k), Math.min(2.6, b.D * 0.5), 0.9);
    H.entry = { x: w.x, z: w.z, t: 4 }; setupShop(d, y0); }
  if (!H.onFlight) { H.pos.y = y0; H.onGround = true; H.vy = 0; }      // walked up or down a flight: he stays where his feet are
  audio.fx(f === 0 && !H.inFromStairs ? 'door' : 'stairs'); H.inFromStairs = false;
  if (inside.shop) { const S = inside.shop; say(S.biz ? `${S.name}  -  ${S.who.given} ${S.who.family} at the counter` : `${S.name}  -  closed, to let`); }
  else say(`${b.kind} - floor ${f}` + (tpad.on ? '' : '   E in the stairwell: up   Q: down'));
}
function coreRect(I) {
  const core = I.lot.b.cols.find(c => c.type === 'core'); if (!core) return null;
  const s = I.lot.ry ? -1 : 1, ax = I.c.p.x + I.lot.x + s * core.x0, bx2 = I.c.p.x + I.lot.x + s * core.x1, z0 = I.c.p.z + I.lot.z + s * I.lot.b.z0, z1 = I.c.p.z + I.lot.z + s * I.lot.b.z1;
  return [Math.min(ax, bx2), Math.min(z0, z1), Math.max(ax, bx2), Math.max(z0, z1)];
}
const LIFT_V = 1.1;   // m/s: a stair taken by the key, about a flight's pace at a stroll (plan 37 B2)
function stairs(dir) {
  if (!inside) return;
  const f = inside.f + dir; if (f < 0 || f > inside.lot.b.floors - 1) return say(dir > 0 ? 'top floor' : 'ground floor');
  const cr = coreRect(inside); if (!cr) return say('no stairs here');
  const keep = H.pos.clone(); H.inFromStairs = true;
  H.onFlight = true; enter(inside.door, f); H.onFlight = false; H.pos.x = keep.x; H.pos.z = keep.z;   // plan 37 B2: he rises to the next floor at a stair's pace (H.lift), not in one frame
  H.lift = { to: inside.y0 }; H.entry = null;
}
function leave() {
  dropShop();
  scene.remove(inside.g); forgetParts(inside.g); release(inside.g);
  S3.remove('inside'); S3.remove('inside:glass'); S3.only(null);
  if (inside.facade) { inside.facade.visible = true; inside.facade.userData.show?.(true); }
  inside = null; audio.fx('door'); say('outside');
}

// ------------------------------------------------------------------------------------------------ shops and homes
// a shop is the town's: its site key finds the business (sim), whose owner or staff member stands at the counter.
// Money he spends comes from outside the town's books ('ext:visitor'), so the ledger stays whole.
const SGN = lot => (lot.ry ? -1 : 1);
const toW = (c, lot, bx, bz) => ({ x: c.p.x + lot.x + SGN(lot) * bx, z: c.p.z + lot.z + SGN(lot) * bz });
const prefixOf = (c, lot) => lot.plot || `${c.p.i},${c.p.j}:${c.p.st.lots.indexOf(lot)}`;
const CUR = TOWN.lex.currency;
const money = n => `${n} ${n === 1 ? CUR.one : CUR.many}`;
// S2 + S3 (wave 2): the use points buildings register (the hall's ticket window, office, notices): E, the prompt, the counter card
// step 15: what he buys at a founded grocer comes off the shelf its keeper stocked this morning (together.js shelfOn)
// 35 Markets r1: p.lot is the site id (world frame: plan z + dz); the sim keys its shelves by the plan lot
const planLot = id => { const sh = townRest(TOWN).shelves; if (!sh?.size || sh.has(id)) return id; const [x, z] = id.slice(4).split(',').map(Number), dz = TOWN._dz || 0;
  for (const z0 of dz ? [Math.round(z - dz), Math.round(z + dz)] : []) for (const k of [z0, z0 - 1, z0 + 1]) if (sh.has(`lot:${x},${k}`)) return `lot:${x},${k}`;   // the rounding
  // a grocer none of the town's sampled households shops at has no shelf of its own in the sim (together.js): its
  // trade is people outside the sample, so it stocks as the nearest tracked grocer does
  let best = id, near = Infinity; for (const k of sh.keys()) { const [a, b] = k.slice(4).split(',').map(Number), d = Math.hypot(a - x, b - (z - dz)); if (d < near) { near = d; best = k; } }
  return best; };
const BOUGHT = new Map(), stockOf = p => p.lot ? { get() { const pl = planLot(p.lot); let k = shelfOn(TOWN, pl, day % 365); if (k == null) k = shelfLeft(TOWN, pl, day % 365); /* a keeper at the counter on a shelf-shut day: the shelf as it stands */ return k == null ? null : Math.max(0, k - (BOUGHT.get(`${p.lot}@${day}`) || 0)); },
  take(kg) { const k = `${p.lot}@${day}`; BOUGHT.set(k, (BOUGHT.get(k) || 0) + kg); } } : null;
// 35 Markets r3: the shelves in the room show it: what is left today over the most this grocer ever has in
SHELF_FILL.of = lot => { const a = townRest(TOWN).shelves?.get(planLot(lot)), kg = stockOf({ lot }).get(), most = a ? Math.max(...a) : 0; return kg == null || most <= 0 ? null : kg / most; };
// step 15: a home's larder holds what the household living there has (together.js larderOn, from their own shopping
// in the sim) plus any groceries he leaves for them
const LEFT = new Map();
// step 16: a home's radio set stands where the household bought one in the sim (together.js radioIn); turned on, it
// plays the town's one programme (the cafe programme, cafe-music.js) from where it stands
HOME_OWNS.radio = id => householdsAt(TOWN, id).some(h => radioIn(TOWN, h));
let RADIO_ON = null;
function onRadio(p) {
  if (RADIO_ON?.home === p.home) { RADIO_ON = null; return 'You turn the radio off.'; }
  RADIO_ON = { home: p.home, x: p.pos.x, y: p.pos.y - 0.4, z: p.pos.z };   // the set, on the table in front of where he stands
  const hs = householdsAt(TOWN, p.home).map(id => TOWN.hh.get(id)).find(q => q?.members.size), on = hs && [...hs.members].some(id => radioOn(TOWN, id, day % 365));
  const P = programmeOn(TOWN, day % 365), feel = { lonely: 'for the lonely evenings', anxious: 'for a town short of money', sad: 'for a heavy week', drowsy: 'for a worn-out town', calm: 'for a tired town', content: 'for an easy evening' }[P.feel.top];
  return `You turn the radio on: ${audio.onAir || P.list[0]?.title || "the town's programme"}, ${feel}.${on ? ' They had it on last evening too.' : ''}`;
}
function onLarder(p) {
  const ids = householdsAt(TOWN, p.larder), h = ids.map(id => TOWN.hh.get(id)).find(q => q?.members.size);
  if (!h) return 'An empty larder. Nobody lives here now.';
  const L = larderOn(TOWN, h.id, day % 365), n = h.members.size, give = satchel.have('groceries') || 0;
  if (give) { satchel.remove('groceries', give); LEFT.set(h.id, (LEFT.get(h.id) || 0) + give); audio.fx('reward'); }
  const kg = (L ? L.kg : 0) + (LEFT.get(h.id) || 0), fam = TOWN.people[[...h.members][0]]?.family || 'the household', days = kg / (0.7 * n);
  const left = give ? `You leave ${give === 1 ? 'a bag' : give + ' bags'} of groceries. ` : '';
  return left + (kg < 0.3 ? `The ${fam} larder is bare. ${n === 1 ? 'Whoever lives here' : `A household of ${n}`} needs to shop today.`
    : `The ${fam} larder: about ${kg.toFixed(kg < 10 ? 1 : 0)} kg of food, ${days < 1 ? 'less than a day' : `${Math.floor(days)} day${days >= 2 ? 's' : ''}`} for ${n}.${L && L.load > 12 ? ' They bring the shopping home on their own wheels.' : ''}`);
}
const showOf = p => { const type = p.till || p.facility?.type || p.facility; return TOWN._plan ? showAt(TOWN, type, p.pos.x, p.pos.z - (SPIRAL?.dz || 0), day) : null; };
// Buildings (Society): the counter's card says who runs the place and what the town loses if it shuts
const aboutOf = p => { const type = p.till || p.facility?.type || p.facility; if (!SPIRAL || !p.pos) return null; const L = p.lot && LOT_SITES.get(p.lot)?.L, who = L?.founded ? keeperOf(TOWN, L, day % 365, hour) : null, keeper = !who ? null : who.id != null ? nameOf(TOWN.people[who.id]) : `a ${who.founder.fem ? 'woman' : 'man'} of ${TOWN.year - who.founder.born}`; return standingOf(SPIRAL.plan, type, p.pos.x, p.pos.z - (SPIRAL.dz || 0), { keeper }); };
UW = makeUseWorld({ T: TOWN, pay, showOf, about: aboutOf, onNotice: () => (TOWN._plan ? jobsBoard(TOWN) : null), stockOf, onLarder, onRadio, wallet: { get: () => H.money, set: v => { H.money = v; } }, satchel, say: t => say(t), ui, currency: CUR,
  user: { start: p => USER?.start(p), stop: () => USER?.stop() },
  staff: () => Q.get('staff') === '1', simMin: () => day * 1440 + Math.round(hour * 60), onSale: (type, good) => { if (type === 'police outpost' && good?.id === 'fine') payFines(good.price || 0); if (type === 'post office' && good?.id === 'paper') { PAPER_DAY = day; try { localStorage.setItem('n1m21n.world.paper.v1', JSON.stringify({ day })); } catch { /* private mode */ } } if (good?.gives?.includes('ticket')) audio.fx('ticket'); return ERR.onSale(type, good); },
  shut: p => ((p.till || p.facility?.type || p.facility) === 'municipal council' && TOWN._rest && !officeOpen(TOWN, day % 365) ? officeDay(TOWN, null, day % 365) : null),   // 35 politics r1
  greet: p => { const ty = p.till || p.facility?.type || p.facility; if (ty === 'municipal council' && TOWN._rest) return officeDay(TOWN, p.facility?.ward ?? p.ward ?? null, day % 365);
    if (ty !== 'grocer' || !p.pos) return null; let L = p.lot && LOT_SITES.get(p.lot)?.L, bd = 30; if (!L) for (const q of LOT_SITES.values()) { if (q.L.use !== 'grocer') continue; const d = Math.hypot(q.L.x - p.pos.x, q.L.z + SPIRAL.dz - p.pos.z); if (d < bd) { bd = d; L = q.L; } } return L && shopDay(TOWN, L, day); } });   // 35 Markets r1: its own lot (was a plan-frame search from a world point)   // 35 A: the grocer's day (found.js)
// plan 21 B6: errands on the phone (J): the town's places by type, each step a sale at one of their counters
const ERR_PLACES = SPIRAL ? [...new Map([...SPIRAL.index.values()].flatMap(e => e.fac.map(q => q.whole || q)).map(f => [f, { name: f.name, x: f.x, z: f.z, id: f.id }])).values()] : [];
let errT = 0, ringDone = false, ringLast = 0, playT = 0;
const RING_AT = +(Q.get('ringat') || 45);
const ERR = makeErrands({ T: TOWN, pay, places: () => ERR_PLACES, wallet: { get: () => H.money, set: v => { H.money = v; } }, satchel, say: t => say(t),
  simMin: () => day * 1440 + Math.round(hour * 60), seed: WORLD });
function shopDoorOf(lot, sh) {                          // the shopfront's door (shops.js buildShop), building frame
  const w = sh.x1 - sh.x0 + 0.1, inner = w - 0.36, doorW = Math.min(1.0, inner * 0.4), dx = (sh.plan.doorAt || 1) * (inner - doorW) / 2;
  return { bx: (sh.x0 + sh.x1) / 2 + dx, doorW, front: lot.b.z1 + 0.17 };
}
function setupShop(d, y0) {
  const { c, lot, shop: sh } = d, b = lot.b, cx = (sh.x0 + sh.x1) / 2, cz = (b.z0 + b.z1) / 2;
  const site = TOWN.map.siteByKey.get(`${prefixOf(c, lot)}:${sh.ci}`), bz = site?.biz != null ? TOWN.biz[site.biz] : null, biz = bz?.open ? bz : null;
  const who = biz ? TOWN.people[biz.staff.length && hour >= 14 ? biz.staff[0] : biz.owner] : null;
  const P = planFit(sh.plan, sh.x1 - sh.x0, b.z1 - b.z0), at2 = (x, z) => toW(c, lot, cx + x, cz + z);
  const S = { sh, site, biz, who, name: sh.plan.name, prices: priceList(sh.plan), talk: at2(P.talk.x, P.talk.z), open: false, keeper: null };
  // the glass either side of the door is a wall from in here
  const sd = shopDoorOf(lot, sh), seg = [[sh.x0, sd.bx - sd.doorW / 2], [sd.bx + sd.doorW / 2, sh.x1]];
  const gl = [];   // the glass is boxes in the one collision world: set 'inside:glass' (plan 37 A5)
  for (const [a, e] of seg) if (e - a > 0.05) { const p = toW(c, lot, a, b.z1), q = toW(c, lot, e, b.z1 + 0.35); gl.push([Math.min(p.x, q.x), Math.min(p.z, q.z), Math.max(p.x, q.x), Math.max(p.z, q.z)]); }
  if (gl.length) { const o = new THREE.Object3D(), bx = new Float32Array(gl.length * 13); gl.forEach(([x0, z0, x1, z1], k) => { bx.set([(x0 + x1) / 2, y0 + 1.2, (z0 + z1) / 2, (x1 - x0) / 2, 0, 0, 0, 1.2, 0, 0, 0, (z1 - z0) / 2, 0], k * 13); }); o.boxes = bx; S3.add('inside:glass', o); }
  if (who && crowdBase) {
    const age = ageOf(TOWN, who), k = makePerson(crowdBase, genPerson(hash32(`keeper:${who.id}`), { style: 'everyday', carry: 'none', fem: who.sex === 'f', age: age < 30 ? 'young' : age < 58 ? 'mid' : 'old' }));
    const w = at2(P.keeper.x, P.keeper.z); k.g.position.set(w.x, y0, w.z); k.g.rotation.y = lot.ry + P.keeper.ry; scene.add(k.g); k.walk(0, 0); S.keeper = k; S.t = 0;
  }
  inside.shop = S; audio.fx('shop_door');
}
function dropShop() {
  const S = inside?.shop; if (!S) return;
  if (S.keeper) { scene.remove(S.keeper.g); freePerson(S.keeper.g); }
  closeShop(); inside.shop = null;
}
const nearCounter = () => inside?.shop && Math.hypot(inside.shop.talk.x - H.pos.x, inside.shop.talk.z - H.pos.z) < 1.3;
function openShop() {
  const S = inside.shop;
  if (!S.biz) return say('nobody at the till: this shop is to let');
  S.open = true; H.move = null; drawShop('Hello! What can I get you?');
}
function drawShop(line = '') {
  const S = shopNow(), b = S.biz;
  ui.shop({ name: S.name, who: `${S.who.given} ${S.who.family}`, kind: b.kind, since: b.opened, speaker: S.who.given, line,
    items: S.prices.map(g => ({ label: g.label, price: money(g.price), short: H.money < g.price })), purse: money(H.money), bag: H.bag.length });
}
function closeShop() { if (UW?.shopOpen) return UW.close(); if (inside?.shop) inside.shop.open = false; if (STALL) STALL.open = false; ui.shop(null); }
// a tea stall run from home (TRADES, hometrade.js): its keeper sells over the ledge while they are in (tradeKeepers);
// the same counter card as a shop's, the money to their business through the town's ledger
let STALL = null;
const shopNow = () => inside?.shop || STALL;
const STALL_REACH = 1.4;
function stallNear() {
  if (inside || ride || H.sit) return null;
  for (const [id, k] of TRADE_KEEPERS) { const e = k.e; if (e.kind !== 'kitchen' || !e.front || !e.biz?.open) continue;
    if (Math.hypot(e.front.x - H.pos.x, e.front.z - H.pos.z) < STALL_REACH) return { id, e, p: k.p }; }
  return null;
}
function openStall(n) {
  const who = TOWN.people[n.e.owner];
  STALL = { stall: n.id, kind: 'tea stall', sh: null, biz: n.e.biz, who, name: `${who.given}'s tea`, talk: n.e.front, open: true, keeper: n.p,
    prices: priceList({ kind: 'tea stall', seed: hash32(n.id) }) };
  H.move = null; audio.fx('till'); drawShop('Tea? It is fresh.');
}
function buy(k) {
  if (UW?.shopOpen) return UW.buy(k);
  const S = shopNow(), g = S?.prices[k]; if (!g) return;
  if (H.money < g.price) return drawShop(`That's ${money(g.price)}. Short today?`);
  H.money -= g.price; pay(TOWN, 'ext:visitor', S.biz, g.price, 'visitor');
  const kind = S.sh ? S.sh.plan.kind : S.kind, cafe = (kind === 'cafe' || kind === 'tea stall') && ITEMS[g.id];
  if (cafe) satchel.add(g.id);                         // a real thing now: it goes in the satchel and moves his needs when he eats it
  else for (const [mo, v] of Object.entries(g.eat || {})) if (mo in life.m) life.m[mo] = Math.min(1, life.m[mo] + v);
  heroCore.cue?.({ act: kind === 'cafe' || kind === 'tea stall' ? 'eat' : 'shop', secs: 30 });
  if (!cafe) H.bag.push(g.id);
  satchel.save();
  audio.fx('till'); audio.fx('reward'); drawShop(cafe ? `Enjoy, that's ${money(g.price)}. F to have it now, or take a seat.` : `Here you go, that's ${money(g.price)}.`);
  if (cafe) satchel.offer(g.id);
}
function tickShop(dt) {
  if (STALL && (inside || !TRADE_KEEPERS.has(STALL.stall) || Math.hypot(STALL.talk.x - H.pos.x, STALL.talk.z - H.pos.z) > STALL_REACH + 1)) { closeShop(); STALL = null; }
  const S = inside?.shop; if (!S) return;
  if (S.open && !nearCounter()) closeShop();
  const q = S.keeper; if (!q) return;
  S.t += dt; q.blink(dt); q.idle(S.t, 'hang');
  const near = Math.hypot(H.pos.x - q.g.position.x, H.pos.z - q.g.position.z) < 3;
  q.set('head', near ? 0.15 : 0.35 + Math.sin(S.t * 0.3) * 0.1, Math.sin(S.t * 0.4) * (near ? 0.15 : 0.35));
  if (S.open) { q.set('upperarmR', 0.5 + Math.sin(S.t * 2) * 0.1, 0, -0.1); q.set('forearmR', 0.8); }
}
// whose flat is this: the column he stands in -> the town's home key -> the household living there
function homeHere() {
  if (!inside || inside.shop) return null;
  const { c, lot, f } = inside, s = SGN(lot), bx = (H.pos.x - c.p.x - lot.x) * s;
  const ci = lot.b.cols.findIndex(k => k.type === 'unit' && bx >= k.x0 && bx <= k.x1); if (ci < 0) return null;
  const home = TOWN.map.byKey.get(`${prefixOf(c, lot)}:${f}:${ci}`); if (!home) return null;
  const hh = home.hh != null ? TOWN.hh.get(home.hh) : null; if (!hh) return 'an empty flat, to let';
  const ms = [...hh.members].map(id => TOWN.people[id]).sort((a, b) => a.born - b.born), fams = [...new Set(ms.map(p => p.family))];
  return `the ${fams.slice(0, 2).join(' & ')} home: ${ms.slice(0, 4).map(p => p.given).join(', ')}${ms.length > 4 ? ` +${ms.length - 4}` : ''}`;
}

// ------------------------------------------------------------------------------------------------ eating and drinking
// satchel -> startEat -> consume.js (reach, raise, bite, chew, ... put the wrapper away). Each bite moves the needs by its share
// of the item's eat table. Stopping early (run, jump, ride, swim, crawl, a dance) puts the rest back in the satchel.
function startEat(id) {
  if (!eater || eater.active || ride || H.swim || H.crawl || !H.onGround || H.move || (H.sit && H.sit.k < 0.95) || H.speed > 2.2) { say(ride ? 'get off first' : 'not now'); return false; }
  if (shopNow()?.open) closeShop();
  const left = satchel.take(id); if (left == null) return false;
  eater.start(id, left || undefined); satchel.busy = true; say(`${ITEMS[id].verb === 'drink' ? 'drinking' : 'eating'} ${ITEMS[id].label}`);
  return true;
}
function eatFx(kind, c) {
  if (kind === 'bite') {                                // this bite's share of what the item gives
    for (const [mo, v] of Object.entries(EAT[c.id] || {})) if (mo in life.m) life.m[mo] = Math.min(1, life.m[mo] + v / c.bites);
    audio.fx('bite', { drink: c.def.verb === 'drink' });
  }
  if (kind === 'done') { audio.fx('reward'); say(c.def.verb === 'drink' ? 'empty cup in your pocket' : 'wrapper in your pocket'); }
}
const CRUMBS_AHEAD = 1.3;         // [S] where what he drops while eating lands (m in front)
function eatStep(dt) {
  if (!eater?.active) return;
  const c = eater.active, bad = ride || H.swim || H.crawl || !H.onGround || H.move || H.speed > 2.4 || (H.sit && H.sit.k < 0.9 && H.sit.dir < 0);
  if (bad) { const r = eater.drop(); if (r && r.left > 0) { satchel.giveBack(r.id, r.left < ITEMS[r.id].bites ? r.left : 0); say('put it back in the satchel'); } satchel.busy = false; return; }
  const done = eater.tick(dt, { seated: !!H.sit });
  if (done || !eater.active) satchel.busy = false;
}
// ------------------------------------------------------------------------------------------------ on foot
// ------------------------------------------------------------------------------------------------ climb and vault (plan 22 R2)
// Space in front of a ledge or a low wall climbs or vaults it instead of a jump (traverse.js finds it, clips.js moves it)
const travFree = (x, z, feet) => { if (!bodyFree(S3, x, z, feet)) return false; const q = new THREE.Vector3(x, 0, z); return !collide(q, BODY_R * 0.8, solidsNear(x, z)); };
const travGround = (x, z) => { const base = inside ? inside.yg : groundAt(WORLD, x, z), top = boxFloor(x, z, base + 2.5, base + 2.5, base); return Math.max(base, top); };
function travProbe(yaw = H.yaw) { return findTraverse(S3, { x: H.pos.x, y: H.pos.y, z: H.pos.z, yaw }, travGround, travFree); }
function startTrav(tv = travProbe()) {
  if (!tv) return false;
  const dur = clipDur(tv.kind) * (tv.kind === 'climb' ? 0.75 + 0.25 * tv.h / 1.5 : 1);
  H.trav = { ...tv, t: 0, dur, from: { x: H.pos.x, y: H.pos.y, z: H.pos.z }, yaw: Math.atan2(tv.dir.x, tv.dir.z), gap: 0, hands: 0 };
  H.move = null; H.speed = 0; H.onGround = false; H.vy = 0; H.go = null; audio.fx('jump');
  return true;
}
const _tv = new THREE.Vector3(), _hL = new THREE.Vector3(), _hR = new THREE.Vector3(), _hc = new THREE.Vector3();
// the head as a ball: 10 cm out from the head bone along its own axis (the bone runs up through the skull)
const _hq = new THREE.Quaternion();
function headBall(hb, out) { hb.getWorldPosition(out); hb.getWorldQuaternion(_hq); return out.add(_hbU.set(0, 0.1, 0).applyQuaternion(_hq)); }
const _hbU = new THREE.Vector3();
// the head (a 12 cm ball) out of any box: tip it back at the neck, which leaves the shoulders, and so the hands, where they are
function headClear() {
  for (let it = 0; it < 16; it++) { const hb = man.bones.head, nb = man.bones.neck; if (!hb || !nb) return; hero.updateWorldMatrix(true, true); headBall(hb, _tv);
    if (!S3.push(_tv, 0.13, _push3)) return; nb.rotation.x -= 0.12; hb.rotation.x -= 0.06; }
}
function travStep(dt) {
  const T = H.trav; T.t += dt / T.dur;
  const done = T.t >= 1, s = clipAt(T.kind, Math.min(1, T.t));
  // where he is: start -> at the wall (f 0.5) -> the end; feet from the ground up to under the top, then down to land
  const wd = T.kind === 'vault' ? 0.45 : 0.44, wx = T.edge.x - T.dir.x * wd, wz = T.edge.z - T.dir.z * wd;
  const P = f => f <= 0.5 ? [T.from.x + (wx - T.from.x) * f * 2, T.from.z + (wz - T.from.z) * f * 2] : [wx + (T.end.x - wx) * (f - 0.5) * 2, wz + (T.end.z - wz) * (f - 0.5) * 2];
  const [px, pz] = P(s.f);
  const yOf = dn => dn >= 9 ? T.from.y : Math.max(T.from.y, T.top - dn);
  let y = yOf(s.dnA) + (yOf(s.dnB) - yOf(s.dnA)) * s.k;
  y += (T.end.y - y) * s.land;
  if (done) y = T.end.y;
  T.off = T.kind === 'climb' ? (T.off || 0) : 0; const pathY = y;   // a vault's hold is felt frame by frame; a climb's carries over
  H.pos.set(done ? T.end.x : px, done ? y : y + T.off, done ? T.end.z : pz);
  H.yaw = T.yaw; hero.rotation.y = H.yaw;
  const prevPose = R.snap();
  R.clip(s);
  R.smooth(prevPose, 'trav-' + T.kind, dt);
  // hands on the edge (both for a climb, the lead hand on top for a vault), blended on and off
  T.hands = s.hands; T.gap = 0;
  if (s.hands <= 0 && T.off && !done) { const lim = dt * 4; T.off += Math.max(-lim, Math.min(lim, -T.off)); H.pos.y = pathY + T.off; }
  let arms = null, tL = null, tR = null, short = false;   // short: a hold out of the arm's reach this frame (not holding yet)
  if (s.hands > 0) {
    hero.updateWorldMatrix(true, true);
    const at = (sd, out) => { const o = sd === 'L' ? 1 : -1, w = T.kind === 'vault' ? 0.12 : 0.24, back = T.kind === 'vault' ? Math.min(0.08, T.thick * 0.5) : 0.06;
      return out.set(T.edge.x + T.dir.x * back + T.side.x * -o * w, T.top + 0.045, T.edge.z + T.dir.z * back + T.side.z * -o * w); };
    const cur = sd => man.bones['hand' + sd]?.getWorldPosition(_hc) || _hc.set(H.pos.x, H.pos.y + 1, H.pos.z);
    tL = at('L', _hL); tR = T.kind === 'vault' ? null : at('R', _hR);
    const u0 = Math.min(1, Math.max(1 - s.hands, (T.lag || 0) * 6));   // still blending on, or the body still rising to the hold
    if (u0 > 0) {                                        // on and off from above and in front of the edge, never through it
      const u = u0, lift = (t) => t.set(t.x - T.dir.x * 0.14 * u, t.y + 0.28 * u, t.z - T.dir.z * 0.14 * u);
      lift(tL); _tv.copy(cur('L')); tL.lerpVectors(_tv, tL, Math.min(1, s.hands * 1.6)); if (tR) { lift(tR); _tv.copy(cur('R')); tR.lerpVectors(_tv, tR, Math.min(1, s.hands * 1.6)); } }
    // the body follows the hands: up (a hang) or down (a push) until both arms reach their holds, by how much they hold
    {
      const B = man.bones; if (!T.arm && B.upperarmL && B.forearmL && B.handL) { const a = B.upperarmL.getWorldPosition(new THREE.Vector3()), b = B.forearmL.getWorldPosition(new THREE.Vector3()), c = B.handL.getWorldPosition(new THREE.Vector3()); T.arm = a.distanceTo(b) + b.distanceTo(c); }
      // a hold over his shoulder just out of reach across (the hang): in to the wall up to 5 cm (a climb; a vault's legs are already at the wall)
      if (T.kind === 'climb') { let far = 0; const L0 = (T.arm || 0.55) * 0.95;
        for (const [sd, t] of [['L', tL], ['R', tR]]) { if (!t || !B['upperarm' + sd]) continue; const sh = B['upperarm' + sd].getWorldPosition(_hc); if (T.t > 0.45) continue; far = Math.max(far, Math.hypot(sh.x - t.x, sh.z - t.z) - L0 * 0.9); }
        const mv = Math.min(0.05, far) * Math.min(1, s.hands * 1.6); if (mv > 0) { H.pos.x += T.dir.x * mv; H.pos.z += T.dir.z * mv; hero.updateWorldMatrix(true, true); } }
      let lo = -Infinity, hi = Infinity; const L = (T.arm || 0.55) * 0.95;
      // against the holds themselves (not where the reaching hands are yet), so he is up by the time they get there
      for (const [sd, t] of [['L', at('L', _hF)], ['R', tR ? at('R', _hG) : null]]) { if (!t || !B['upperarm' + sd]) continue; const sh = B['upperarm' + sd].getWorldPosition(_hc), hd = Math.hypot(sh.x - t.x, sh.z - t.z), v = Math.sqrt(Math.max(0, L * L - hd * hd));
        lo = Math.max(lo, t.y - v - sh.y); hi = Math.min(hi, t.y + v - sh.y); }   // shoulder y + dy within [t - v, t + v]
      const dy = lo > 0 ? lo : hi < 0 ? hi : 0;
      // the hold sets where the body wants to be; it gets there at a jump's speed (8 m/s up, 4 down), never in one frame
      const want = T.off + (Number.isFinite(dy) ? dy : 0) * Math.min(1, s.hands * 1.6), lim = T.kind === 'climb' ? dt * (want > T.off ? 8 : 4) : Infinity; T.lag = Math.max(0, want - T.off - lim);
      T.off += Math.max(-lim, Math.min(lim, want - T.off)); H.pos.y = pathY + T.off; hero.updateWorldMatrix(true, true);
    }
    arms = () => {
      // a hold the body has not risen to yet (it rises at a jump's speed): the hand goes as far toward it as the arm
      // reaches, and never into the edge on the way (a hand 3 cm clear of any box)
      for (const [sd, t] of [['L', tL], ['R', tR]]) { const B = man.bones; if (!t || !B['upperarm' + sd] || !T.arm) continue; hero.updateWorldMatrix(true, true);
        const sh = B['upperarm' + sd].getWorldPosition(_hc), d = t.distanceTo(sh), L = T.arm * 0.98; if (d > L) { t.sub(sh).multiplyScalar(L / d).add(sh); short = true; }
        if (S3.push(t, 0.03, _push3)) { t.x += _push3.x; t.y += _push3.y; t.z += _push3.z; } }
      R.grip(tL, tR);
      // the grip leans him in: a head (a 12 cm ball) in a box tips back at the neck, which leaves the shoulders (and reach) where they are
      headClear();
      // exact two-bone solve on top (the grip's passes stop a few cm short at full reach): elbows out and back
      hero.updateWorldMatrix(true, true);
      for (const [sd, t, o] of [['L', tL, 1], ['R', tR, -1]]) { const B = man.bones; if (!t || !B['upperarm' + sd]) continue; B['upperarm' + sd].getWorldPosition(_tv);
        _tv.x += -T.side.x * o * 0.35 - T.dir.x * 0.25; _tv.z += -T.side.z * o * 0.35 - T.dir.z * 0.25; _tv.y -= 0.2; ik2(B['upperarm' + sd], B['forearm' + sd], B['hand' + sd], t, _tv); }
    };
    arms();
    if (short) T.hands = Math.min(T.hands, 0.99);                                        // reaching for it, not on it
    if (T.hands >= 1) { hero.updateWorldMatrix(true, true); for (const [sd, t] of [['L', tL], ['R', tR]]) if (t && man.bones['hand' + sd]) T.gap = Math.max(T.gap, man.bones['hand' + sd].getWorldPosition(_hc).distanceTo(t)); }
  }
  // all of it together (the clip's path, the hold, the knees below) rises no faster than a jump: 8 m/s
  if (T.kind === 'climb' && !done && T.prevY != null && H.pos.y - T.prevY > dt * 8) { const over = H.pos.y - T.prevY - dt * 8; H.pos.y -= over; T.off -= over; }
  // knees out of the edge: a knee in a box lifts (or backs) the whole body out of it; then the feet, each on its own
  // a knee in the edge lifts (or backs) the body out of it, into the climb's offset so it holds next frame; past the speed
  // limit the knee itself swings back off the edge
  let liftLeft = T.kind === 'climb' && T.prevY != null ? Math.max(0, T.prevY + dt * 9 - H.pos.y) : Infinity;   // a climb rises no faster than 9 m/s in all
  const kneeClear = () => { for (let it = 0; it < 8; it++) {
    hero.updateWorldMatrix(true, true); let mx = 0, my = 0, legs = false;
    for (const sd of ['L', 'R']) { const kb = man.bones['shin' + sd]; if (!kb) continue; kb.getWorldPosition(_tv); if (!S3.push(_tv, 0.07, _push3)) continue;
      const hz = _push3.x * T.dir.x + _push3.z * T.dir.z;
      if (_push3.y > 0 && liftLeft <= 0.002 && man.bones['thigh' + sd]) { man.bones['thigh' + sd].rotation.x -= 0.15; legs = true; continue; }
      my = Math.max(my, _push3.y); if (hz < 0) mx = Math.min(mx, hz); }
    if (!my && !mx && !legs) break;
    const up = Math.min(my ? my + 0.005 : 0, liftLeft); liftLeft -= up;
    H.pos.y += up; T.off += up; H.pos.x += T.dir.x * mx; H.pos.z += T.dir.z * mx;
  } };
  kneeClear();
  headClear();                                        // the knees may have lifted him into the edge
  // feet and shins out of the wall: a foot inside a box moves out along the push (2-bone IK)
  hero.updateWorldMatrix(true, true);
  const feetClear = () => { hero.updateWorldMatrix(true, true); for (const sd of ['L', 'R']) { const fb = man.bones['foot' + sd]; if (!fb) continue; fb.getWorldPosition(_tv); const n = S3.push(_tv, 0.07, _push3); if (n) { _tv.x += _push3.x; _tv.y += _push3.y; _tv.z += _push3.z; R.footTo(sd, _tv); } } };
  feetClear(); kneeClear(); feetClear();               // the feet's IK can swing a knee back in, and a knee's swing a foot
  liftLeft = Math.max(liftLeft, 0.1); kneeClear();     // last word to the knees: up to 10 cm more lift this frame
  H.pos.y = Math.max(H.pos.y, Math.min(T.from.y, T.end.y));   // a hold that reaches down to the edge never takes his feet through the floor he left or lands on
  T.prevY = H.pos.y;
  if (done) { H.trav = null; H.onGround = true; H.vy = 0; audio.fx('land');
    // the hold ends where the edge is, which can be a hand inside the next tread or rail: pushed out the frame he lands (plan 37 A5, bot)
    if (!bodyFree(S3, H.pos.x, H.pos.z, H.pos.y)) { const q = _last.set(H.pos.x, 0, H.pos.z); bodyPush(S3, q, H.pos.y); if (bodyFree(S3, q.x, q.z, H.pos.y)) { H.pos.x = q.x; H.pos.z = q.z; } else H.unstick = 0.5; } }
  return { moving: false, run: false };
}
const _push3 = { x: 0, y: 0, z: 0 }, _hF = new THREE.Vector3(), _hG = new THREE.Vector3();
// plan 25 C2: he and a person on the street (two capsules, his 0.3 m and their 0.25 m). He is pushed out to touching;
// a closing step is one 1-D impulse by mass (70 kg each), the band from the people's scale: they take a brush (a look,
// a step), a bump (a stagger, arms out) or go down; he loses what the impulse takes. One knock per person per 0.8 s.
const _met = new WeakMap();
// plan 37 A3: every body that is not a street walker or a dog (crowds, the people inside, visitors in nature, yard hands), as
// { x, z, y, r } in the world, the ones within r m of (x, z): the one list him and the walkers read
const _bw = new THREE.Vector3();
function placedBodies(x, z, r) {
  const out = [], add = (g, rr = 0.25) => { g.getWorldPosition(_bw); if (Math.abs(_bw.x - x) < r && Math.abs(_bw.z - z) < r) out.push({ x: _bw.x, y: _bw.y, z: _bw.z, r: rr }); };
  for (const c of chunks.values()) {
    if (distToChunk(c.p, x, z) > r) continue;
    if (c.people?.people) for (const q of c.people.people) if (q.p?.g) add(q.p.g);
    for (const L of [c.visitors, c.yard]) if (L?.people) for (const n of L.people) if (n.q?.g) add(n.q.g);
  }
  if (inside || world.occupancy?.live) for (const b of world.occupancy?.bodies?.(x, z, r) || []) out.push(b);
  return out;
}
// he and the placed bodies: pushed out to touching, as with a walker but with no knock
function placedContact(p) {
  for (const b of placedBodies(p.x, p.z, 1.2)) {
    if (Math.abs(b.y - H.pos.y) > 1.2) continue;                                   // another floor
    const R = BODY_R + b.r, dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz); if (d >= R) continue;
    const nx = d > 1e-6 ? dx / d : 1, nz = d > 1e-6 ? dz / d : 0, ox = p.x, oz = p.z;
    p.x = b.x + nx * R; p.z = b.z + nz * R;
    if (!bodyFree(S3, p.x, p.z, H.pos.y)) { p.x = ox; p.z = oz; }                  // nowhere to slide: he stops
  }
}
function personContact(p, dirVec) {
  if (H.swim || ride) return;
  placedContact(p);
  if (!townLife || inside) return;
  const hvx = dirVec.x * H.speed, hvz = dirVec.z * H.speed, now = performance.now() / 1000;
  for (const b of townLife.people(p.x, p.z, 1.2)) {
    const R = BODY_R + b.r, dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz);
    if (d >= R) continue;
    const nx = d > 1e-6 ? dx / d : -dirVec.x, nz = d > 1e-6 ? dz / d : -dirVec.z;   // from them to him
    const ox = p.x, oz = p.z; p.x = b.x + nx * R; p.z = b.z + nz * R;
    if (!bodyFree(S3, p.x, p.z, H.pos.y)) { p.x = H.pos.x; p.z = H.pos.z; }       // nowhere to slide: he stays where he was
    if (!bodyFree(S3, p.x, p.z, H.pos.y)) { p.x = ox; p.z = oz; }
    const v1 = -(hvx * nx + hvz * nz), v2 = -(b.vx * nx + b.vz * nz), close = v1 - v2;   // along him -> them
    if (close < 0.2 || b.down || now - (_met.get(b.n) || -9) < 0.8) continue;
    _met.set(b.n, now);
    const mp = personKg(TOWN.people[b.n.pid], TOWN.year), [a1, a2] = impulse1D(70, v1, mp, v2, 0.2), bd = bandPeople(close);   // 35 A: their own weight (contact.js)
    H.speed = Math.max(0, H.speed - Math.max(0, v1 - a1));
    townLife.shove(b, -nx * (a2 - v2), -nz * (a2 - v2), bd, H.pos.x, H.pos.z);
    strike(TOWN, b.n.pid, bd, nowMin()); knocked(TOWN, bd, day, { pid: b.n.pid, at: { x: b.x, z: b.z } });                 // 34 W5: they feel it after (jolt.js); 35 A: the paper counts it
    contactLog.push({ t: performance.now(), band: bd, close, m1: 70, m2: mp, v1, v2, a1, a2, kind: 'person', mine: 'person', who: b.n });
    if (contactLog.length > 50) contactLog.shift();
    if (bd !== 'brush') audio.fx('bump', { band: bd, mat: 'body' });
  }
}
// plan 25 C3: his ride (a turned box) into people (capsules). They are moved out of the box at once (never inside it);
// a closing one takes one impulse by mass, its band on the vehicle scale: under 1 m/s a brush, to 4 a stagger, to 10
// down, past that thrown. The throw goes off the car's line (half its speed again to the side it was hit on), so a
// driver who keeps going doesn't push them along; the ride loses what the impulse takes (a person is 70 kg).
const _fwd = new THREE.Vector3();
// a body of radius r standing at (x, z) is in a street solid or a world part (from just over the kerb to head height)
const inSolid = (x, z, r) => { const y0 = groundAt(WORLD, x, z); return collide(_last.set(x, 0, z), r, solidsNear(x, z)) || !!S3.pushFlat(x, z, y0 + 0.3, y0 + 1.5, r, _push); };
// plan 25 C4: the car against the knock props near it. A standing one at a bump or more goes over (the impulse by mass,
// the car loses what it says); under 1 m/s it stands and the car stops against its box. A knocked one is pushed clear
// of the car, and hit again if the car is closing on it; pinned against a wall it stops the car instead.
function carProps(p, f, L0) {
  if (inside) return;
  const near = ((L0.len || 4) / 2 + 2) ** 2, m1 = massOf(L0.kind);
  const meet = (cx, cz, r) => boxMeet(p, f, L0, cx, cz, r);
  const log = (it, bd, close, m2, v1, v2, a1, a2) => { contactLog.push({ t: performance.now(), band: bd, close, m1, m2, v1, v2, a1, a2, kind: it.kind, mine: L0.kind, prop: it.id }); if (contactLog.length > 50) contactLog.shift(); };
  for (const c of chunks.values()) for (const it of c.kn?.items || []) {
    if (KN.knocked.has(it.id) || (it.x - p.x) ** 2 + (it.z - p.z) ** 2 > near) continue;
    for (const [cx, cz, r] of KN.circles(it)) {
      const q = meet(cx, cz, r); if (!q) continue;
      const [nx, nz, depth] = q, fn = f.x * nx + f.z * nz, v1 = ride.v * fn;
      if (v1 < 1) break;                                                // a brush: it stands (its box stops the car)
      const m2 = KNOCK[it.type].m, [a1, a2] = impulse1D(m1, v1, m2, 0, 0.2), bd = bandOf(v1);
      const b = KN.knock(c, it, nx * a2 + f.x * ride.v * 0.15, nz * a2 + f.z * ride.v * 0.15, bd, makeTwo);
      if (it.type === 'two') bakeParked(c);                             // its standing copy out first: it must not meet itself
      b.obj.position.x += nx * (depth + 0.02); b.obj.position.z += nz * (depth + 0.02); KN.fit(b);
      ride.v += (a1 - v1) * fn; ride.shake = Math.max(ride.shake || 0, Math.min(0.5, v1 / 25));
      audio.fx('bump', { band: bd, mat: it.type === 'two' || /bin|bollard|drum|lamp|pole/.test(it.type || '') ? 'metal' : 'wood' }); log(it, bd, v1, m2, v1, 0, a1, a2);
      hurtRide(L0, -nx, -nz, v1 * (it.type === 'two' ? 0.6 : 0.25), { at: new THREE.Vector3(it.x, 0, it.z), y: it.type === 'two' ? 0.5 : 0.45 });
      if (it.type === 'two') { const r = parkedKnocked(TOWN, bd, { at: { x: it.x, z: it.z }, u: ((String(it.id).length * 2654435761 + Math.round(it.x * 7)) >>> 0) / 2 ** 32, pay: bill => { const t = Math.min(bill, Math.max(0, H.money)); H.money -= t; return t; } });   // 35 physics Society
        if (r) say(r.short > 0 ? `Its owner runs out: ${money(r.bill)} for the damage. You have ${money(r.paid)}; they won't forget it.` : `Its owner runs out. You pay ${money(r.paid)} for the damage.`); }
      break;
    }
  }
  for (const b of KN.live) {
    const o = b.obj.position; if ((o.x - p.x) ** 2 + (o.z - p.z) ** 2 > near) continue;
    let struck = false;                                                // one impulse per body per step: its other circles only push out
    for (const [cx, cz, r] of KN.circles(b)) {
      const q = meet(cx, cz, r); if (!q) continue;
      const [nx, nz, depth] = q, mx = nx * (depth + 0.01), mz = nz * (depth + 0.01), fn = f.x * nx + f.z * nz;
      const v1 = ride.v * fn, v2 = b.vx * nx + b.vz * nz, close = v1 - v2;
      KN.rouse(b); o.x += mx; o.z += mz; KN.fit(b);                    // out of the car, then out of any wall that puts it in
      const back = KN.circles(b).map(([x, z, rr]) => meet(x, z, rr)).filter(Boolean).reduce((m, q2) => q2[2] > m[2] ? q2 : m, [0, 0, 0]);
      if (back[2] > 0) { contactLog.push({ t: performance.now(), band: bandOf(Math.max(0, close)), close, kind: b.kind, prop: b.id, pinned: true }); if (contactLog.length > 50) contactLog.shift(); p.x -= back[0] * (back[2] + 0.01); p.z -= back[1] * (back[2] + 0.01); const gv = v1 - Math.max(0, Math.min(v1, v2)); if (gv > 0) { const nv = ride.v - gv * fn; ride.v = Math.sign(nv) === Math.sign(ride.v) ? nv : 0; } continue; }   // no faster than it can go; never thrown back   // no room behind it: the car stops against it
      if (close > 0.05 && !struck) {
        struck = true;
        const m2 = KNOCK[b.type].m, [a1, a2] = impulse1D(m1, v1, m2, v2, 0.2);
        b.vx += nx * (a2 - v2); b.vz += nz * (a2 - v2); ride.v += (a1 - v1) * fn;
        if (close > 1) log(b, bandOf(close), close, m2, v1, v2, a1, a2);
      }
    }
  }
}
function carPeople(p, f, L0, only = false) {   // only: push out, no impulse (the second pass, after people moved)
  if (!townLife || inside) return;
  const hw = (L0.wid || (L0.ride === 'car' ? 1.8 : 0.8)) / 2, hl = (L0.len || 4) / 2, rx = f.z, rz = -f.x, now = performance.now() / 1000;
  for (const b of townLife.people(p.x, p.z, hl + 1.5)) {
    const dx = b.x - p.x, dz = b.z - p.z, a = dx * rx + dz * rz, c = dx * f.x + dz * f.z;
    const ca = THREE.MathUtils.clamp(a, -hw, hw), cc = THREE.MathUtils.clamp(c, -hl, hl);
    let nx, nz, depth;
    if (ca === a && cc === c) {                                         // centre inside: out by the nearer face
      const ea = hw - Math.abs(a), ec = hl - Math.abs(c);
      if (ea < ec) { const s = Math.sign(a) || 1; nx = rx * s; nz = rz * s; depth = ea + b.r; } else { const s = Math.sign(c) || 1; nx = f.x * s; nz = f.z * s; depth = ec + b.r; }
    } else {
      const ex = dx - (rx * ca + f.x * cc), ez = dz - (rz * ca + f.z * cc), d = Math.hypot(ex, ez);
      if (d >= b.r) continue; nx = ex / d; nz = ez / d; depth = b.r - d;
    }
    // pinned: no room behind them (a wall, a shutter, a pole), so the car stops against them instead of pushing them in
    const mx = nx * (depth + 0.01), mz = nz * (depth + 0.01), gp = b.n.p.g.position;
    const pinned = inSolid(b.x + mx, b.z + mz, b.r) || (b.part && inSolid(gp.x + mx, gp.z + mz, 0.25));   // a lying body moves whole
    if (pinned) { if (!only) { p.x -= mx; p.z -= mz; } } else townLife.nudge(b, mx, mz);
    if (only) continue;
    const fn = f.x * nx + f.z * nz, v1 = ride.v * fn, v2 = b.vx * nx + b.vz * nz, close = v1 - v2;
    if (pinned && close > 0) { ride.v -= close * fn; if (close > 0.05) ride.pin = performance.now(); }   // the car gives it all back: they have nowhere to go (the gates: a pin this frame)
    if (close < 0.05 || now - (_met.get(b.n) || -9) < 0.8) continue;
    _met.set(b.n, now);
    const m1 = massOf(L0.kind), mp = personKg(TOWN.people[b.n.pid], TOWN.year), [a1, a2] = impulse1D(m1, v1, mp, v2, 0.2), bd = bandOf(close);
    let tx = nx * (a2 - v2), tz = nz * (a2 - v2);
    if (pinned) { tx = tz = 0; }                                      // pinned: they go down off the car's side, not into the wall
    if (bd === 'hit' || bd === 'crash' || pinned) { const s = Math.sign(a) || 1, side = Math.abs(a2 - v2) * 0.5; tx += rx * s * side; tz += rz * s * side; }
    townLife.shove(b, tx, tz, bd, p.x, p.z);
    strike(TOWN, b.n.pid, pinned ? 'hit' : bd, nowMin()); knocked(TOWN, pinned ? 'hit' : bd, day, { pid: b.n.pid, at: { x: b.x, z: b.z } });
    { const bb = pinned ? 'hit' : bd, seen = Math.max(0, (townLife.people?.(b.x, b.z, FINE.seen) || []).length - 1), cs = !fineDay.has(b.n.pid) && booked(TOWN, { band: bb, day, at: { x: b.x, z: b.z }, seen, pid: b.n.pid });   // 35 physics r3: booked if seen
      if (cs) { fineDay.add(b.n.pid); setTimeout(() => say(`${seen ? 'People saw it.' : 'They report it.'} A fine of ${money(cs.base)} waits at the police outpost.`), 1500); } }   // 34 W5: pinned against a wall goes down too
    hurtRide(L0, -nx, -nz, close * 0.45, { at: new THREE.Vector3(b.x, 0, b.z), y: 0.78, glass: close >= 10 });   // C5: a body gives, a thrown one cracks the glass
    ride.v += (a1 - v1) * fn;
    ride.shake = Math.max(ride.shake || 0, Math.min(0.6, close / 20));
    if (bd !== 'brush') audio.fx('bump', { band: bd, mat: 'body', glass: close >= 10 });
    contactLog.push({ t: performance.now(), band: bd, close, m1, m2: mp, v1, v2, a1, a2, kind: 'person', mine: L0.kind, who: b.n, pinned });
    if (contactLog.length > 50) contactLog.shift();
  }
}
function walkStep(dt) {
  if (H.trav) return travStep(dt);
  const mv = INPUT.move(), run = mv.speed >= INTUNE.RUN - 0.01 || !!H.go?.run;
  const fw = new THREE.Vector3(-Math.sin(cam.yaw), 0, -Math.cos(cam.yaw)), rt = new THREE.Vector3(-fw.z, 0, fw.x);
  const dir = fw.multiplyScalar(mv.y).addScaledVector(rt, mv.x);
  if (H.go) { if (dir.lengthSq() > 0.01 || inside || H.sit) H.go = null; else goStep(dt, dir); }
  if (H.entry) { const dx = H.entry.x - H.pos.x, dz = H.entry.z - H.pos.z, dd = Math.hypot(dx, dz);   // B1: the walk in from the door to the spot inside
    if (dir.lengthSq() > 0.01 || dd < 0.2 || (H.entry.t -= dt) < 0 || !inside || H.sit) H.entry = null; else dir.set(dx / dd, 0, dz / dd); }   // a tapped target: walk to it, then use it
  // a use (plan 22 R2): he walks to where the point puts his feet, glides the last 30 cm, turns to face it, and only then
  // does the clip play; a step of his own ends it
  // (use.js picked the spot from the thing's real face: active.at). In the last 30 cm and while there he is placed, not
  // pushed: the spot stands him a hand off a counter, closer than the walking body's 30 cm keeps him
  const U = USER?.active; let placed = false;
  if (U && !U.out && USE_CLIPS[U.p.kind]) {
    if (dir.lengthSq() > 0.01 || H.trav || H.sit) USER.stop();
    else if (!U.there) {
      const A = U.at || U.p.pos, dx = A.x - H.pos.x, dz = A.z - H.pos.z, d = Math.hypot(dx, dz);
      if (d > 0.3) dir.set(dx / d, 0, dz / d);
      else { placed = true; const g = Math.min(1, dt * 10); H.pos.x += dx * g; H.pos.z += dz * g; H.speed *= 0.5; let a = U.p.yaw - H.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); H.yaw += a * Math.min(1, dt * 9);
        // there once both feet are down: the last stride and any squaring step finish before he reaches (a body does
        // not use a counter on one foot; the clip used to start mid-step and the landing foot moved under it)
        if (d < 0.01 && Math.abs(a) < 0.04) { H.pos.x = A.x; H.pos.z = A.z; H.yaw = U.p.yaw; H.speed = 0; U.there = feetDown(); } }
    }
  }
  if (U && U.there && dir.lengthSq() <= 0.01) placed = true;   // also while the use blends out
  if (LANDING) dir.set(0, 0, 0);                     // the street is still going up round him
  const moving = dir.lengthSq() > 0.01;
  if (moving) { dir.normalize(); H.move = H.move === 'box' || H.move === 'kick' ? H.move : null; }
  if (H.land) { H.land.t += dt / clipDur('land'); if (H.land.t >= 1) H.land = null; }
  let vmax = (H.crawl ? 0.6 : H.swim ? 1.2 : mv.speed > 0 ? mv.speed : run ? INTUNE.RUN : INTUNE.WALK) * (H.land && H.land.t < 0.5 ? 0.35 : 1);
  // on a flight a foot goes on each tread (two at a run): the step is the going, so at his own cadence he climbs at
  // the going over his flat step times his flat speed (Fujiyama and Tyler 2004: 0.56 m/s up a 175/250 flight, 1.40 on the flat)
  if (moving && H.onGround && !H.swim && !H.crawl && frames % 3 === 0) H.going = goingAhead(H.pos.x, H.pos.z, dir.x / Math.hypot(dir.x, dir.z), dir.z / Math.hypot(dir.x, dir.z), H.pos.y);
  if (!moving || !H.onGround) H.going = 0;
  if (H.going > 0 && LOCO?.stepLen) vmax = Math.min(vmax, vmax * (run ? 2 : 1) * H.going / LOCO.stepLen(vmax));
  H.speed = followSpeed(H.speed, moving ? vmax : 0, dt);
  if (moving) { const want = Math.atan2(dir.x, dir.z); let d = want - H.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); H.yaw += d * Math.min(1, dt * 10); }
  // after a teleport the parts round him stream in over a few frames: if he lands in one (a hedge, a post, a wall), he
  // moves to the nearest spot his body fits, rings of 25 cm out to 6 m (owner 12-08: never stand inside a thing)
  if (H.unstick > 0) { H.unstick -= dt;
    if ((!moving || H.stuckN >= 3) && !inside && !ride && !H.sit && !bodyFree(S3, H.pos.x, H.pos.z, H.pos.y)) unstick: for (let r = 0.25; r <= 6; r += 0.25) for (let a = 0, n = Math.ceil(r * 8); a < n; a++) {
      const x = H.pos.x + Math.cos(a / n * 6.283) * r, z = H.pos.z + Math.sin(a / n * 6.283) * r, g0 = groundAt(WORLD, x, z), top = S3.down(x, z, H.pos.y + UNSTICK_UP, g0 - 0.3, 0), y = top && top.n[1] >= WALK_NY ? Math.max(g0, top.y) : g0;   // a floor slab he landed inside (a hall's plinth) counts: he is lifted onto its top
      if (Math.abs(y - H.pos.y) < UNSTICK_UP && bodyFree(S3, x, z, y) && !collide(new THREE.Vector3(x, 0, z), 0.24, solidsNear(x, z))) { H.pos.set(x, y, z); cam.target.set(x, y + 1.4, z); break unstick; }
    } }
  // standing still, a part that streams in round him (a rail at waist height) is found within half a second, not at his next step
  if (!(H.unstick > 0) && !moving && !inside && !ride && !H.sit && (H.idleChk = (H.idleChk || 0) + dt) > 0.5) { H.idleChk = 0; if (!bodyFree(S3, H.pos.x, H.pos.z, H.pos.y)) H.unstick = 0.5; }
  const stepDist = H.speed * dt, nSteps = Math.max(1, Math.ceil(stepDist / 0.15));
  const p = H.pos.clone(), dirVec = new THREE.Vector3(Math.sin(H.yaw), 0, Math.cos(H.yaw));
  // each sub-step against the 2D solids and the box world; a step that leaves him in something (two boxes pushing
  // against each other) is not taken: he stops at the last free spot (tests/solid-walk.mjs, plan 21 B5)
  const veh = BUG === 'wall' || placed ? [] : vehiclesNear(p.x, p.z, 8 + stepDist);   // owner 12-08: cars and bikes, parked or in traffic, stop him like walls
  for (let k = 0, lx = p.x, lz = p.z; k < nSteps; k++) {
    p.addScaledVector(dirVec, stepDist / nSteps); if (BUG === 'wall' || placed || (H.snug && !moving)) continue;
    collide(p, 0.3, solidsNear(p.x, p.z));
    for (const o of veh) collideTurned(p, 0.3, o);
    if (H.crawl) {                                      // crawling his body lies 0.7 m ahead of his hips: the head end meets walls too (owner 12-08 still: legs out of a wall)
      const fx = Math.sin(H.yaw) * 0.6, fz = Math.cos(H.yaw) * 0.6, q = _last.set(p.x + fx, 0, p.z + fz), qx = q.x, qz = q.z;
      collide(q, 0.22, solidsNear(q.x, q.z)); for (const o of veh) collideTurned(q, 0.22, o);
      if (S3.pushFlat(q.x, q.z, H.pos.y + 0.15, H.pos.y + 0.75, 0.22, _push)) { q.x += _push.x; q.z += _push.z; }
      p.x += q.x - qx; p.z += q.z - qz;
    }
    if (bodyPush(S3, p, H.pos.y) && bodyFree(S3, lx, lz, H.pos.y)) { p.x = lx; p.z = lz; break; }
    if (H.onGround && !H.swim) {
      const g = inside ? inside.yg : groundAt(WORLD, p.x, p.z), up = Math.max(g, boxFloor(p.x, p.z, H.pos.y, H.pos.y + STEP_UP, g));
      if (!headroom(S3, p.x, p.z, H.pos.y, up)) { p.x = lx; p.z = lz; break; }
    }
    lx = p.x; lz = p.z;
  }
  if (!placed && BUG !== 'wall') personContact(p, dirVec);   // plan 25 C2: the people on the street are bodies too
  if (!inside && !H.swim) {                             // no walking up ground steeper than 45 degrees
    const g0 = groundAt(WORLD, H.pos.x, H.pos.z), g1 = groundAt(WORLD, p.x, p.z);
    if (g1 > g0 + 0.05) {
      const gx = (groundAt(WORLD, p.x + 0.25, p.z) - groundAt(WORLD, p.x - 0.25, p.z)) / 0.5;
      const gz = (groundAt(WORLD, p.x, p.z + 0.25) - groundAt(WORLD, p.x, p.z - 0.25)) / 0.5;
      if (1 / Math.sqrt(1 + gx * gx + gz * gz) < 0.707) { p.x = H.pos.x; p.z = H.pos.z; }
    }
  }
  if (H.snug && moving) {                               // walking off a counter: the body's push-out comes at walking pace, not in one frame
    const dx = p.x - H.pos.x, dz = p.z - H.pos.z, d = Math.hypot(dx, dz), cap = stepDist + 0.6 * dt;
    if (d > cap) { p.x = H.pos.x + dx / d * cap; p.z = H.pos.z + dz / d * cap; }
    if (bodyFree(S3, p.x, p.z, H.pos.y)) H.snug = false;
  }
  if (moving && dt > 0) H.speed = Math.min(H.speed, Math.hypot(p.x - H.pos.x, p.z - H.pos.z) / dt + 0.15);   // against a wall the stride shortens to what he really moves (no feet through it)
  if (BUG === 'jitter' && !moving) p.x += (frames % 2 ? 1 : -1) * 0.06;
  if (inside) {
    const [x0, z0, x1, z1] = inside.rect;
    if (inside.f === 0 && !H.entry && (p.x < x0 - 0.2 || p.x > x1 + 0.2 || p.z < z0 - 0.2 || p.z > z1 + 0.2)) { H.pos.x = p.x; H.pos.z = p.z; leave(); return { moving, run }; }
    if (inside.f > 0) { p.x = THREE.MathUtils.clamp(p.x, x0 + 0.3, x1 - 0.3); p.z = THREE.MathUtils.clamp(p.z, z0 + 0.3, z1 - 0.3); }
    // plan 11 P1.4: the flights are real steps; past half a floor up or down he is on the next floor, which is built
    // around him where he stands (the floor above his own is cut away, the ones below stay)
    const FH = inside.lot.b.FH, nf = H.pos.y > inside.y0 + FH * 0.5 + 0.05 ? inside.f + 1 : H.pos.y < inside.y0 - FH * 0.5 + 0.05 ? inside.f - 1 : inside.f;
    if (nf !== inside.f && nf >= 0 && nf < inside.lot.b.floors) { H.onFlight = true; H.inFromStairs = true; const k = { x: p.x, z: p.z }; enter(inside.door, nf); H.onFlight = false; p.x = k.x; p.z = k.z; }
  }
  const px0 = H.pos.x, pz0 = H.pos.z;
  H.pos.x = p.x; H.pos.z = p.z;
  // height: the ground (or this floor), gravity, the sea
  const base = inside ? inside.yg : groundAt(WORLD, H.pos.x, H.pos.z), feet = H.pos.y;   // indoors the slabs and steps are boxes; yg is the ground floor
  const reach = H.onGround ? feet + STEP_UP : feet + Math.max(0, H.vy * dt) + 0.05;
  const gy = Math.max(base, boxFloor(H.pos.x, H.pos.z, feet, reach, base));
  if (!H.onGround && H.vy > 0 && S3.ray({ x: H.pos.x, y: feet + 1.2, z: H.pos.z }, { x: 0, y: 1, z: 0 }, HEAD_Y - 1.2 + H.vy * dt)) H.vy = 0;   // head on a ceiling
  const wasSwim = H.swim; H.swim = !inside && gy < SEA_Y - 0.6;
  if (H.swim && !wasSwim) { audio.fx('splash'); H.move = null; H.crawl = false; }
  const floorY = H.swim ? SEA_Y : gy;
  if (!H.onGround) { H.vy -= 12 * dt; H.pos.y += H.vy * dt; H.fallTop = Math.max(H.fallTop ?? H.pos.y, H.pos.y); if (H.pos.y <= floorY) { H.pos.y = floorY; H.onGround = true; H.vy = 0; audio.fx('land'); const drop = H.fallTop - floorY; if (drop > 2.5 && !H.swim && !inside) fallDown(drop); else if (drop > 1.1 && !H.swim) H.land = { t: 0, k: Math.min(1, drop / 2.5) }; H.fallTop = null; } }
  else if (floorY < H.pos.y - 0.35 && !H.swim && !H.lift) { H.onGround = false; H.vy = 0; }                       // walked off an edge
  else {
    // on a flight the body rises with the flight's slope, as far up a frame as the ground he covered climbs (the rise
    // between here and the floor a going ahead), not each tread's whole rise at once (a 10-13 cm snap a frame at a run)
    let dy = (floorY - H.pos.y) * Math.min(1, dt * 14);
    if (H.lift) { const to = H.lift.to - H.pos.y; dy = Math.abs(to) < 0.01 ? to : Math.sign(to) * Math.min(Math.abs(to), LIFT_V * dt); if (Math.abs(to) < 0.01) H.lift = null; }   // B2
    if (dy > 0 && H.going > 0) { const x2 = H.pos.x + Math.sin(H.yaw) * H.going, z2 = H.pos.z + Math.cos(H.yaw) * H.going, b2 = inside ? inside.yg : groundAt(WORLD, x2, z2), g2 = Math.max(b2, boxFloor(x2, z2, feet, feet + STEP_UP, b2)), rise = g2 - floorY;
      if (rise > RISER_MIN && rise <= STEP_UP) { H.climb = rise / H.going; H.climbT = STAIR_HOLD; } }
    // the slope is kept a moment past the top tread: the lag the flight left is caught up at that rate on the landing,
    // not in one frame there
    if (dy > 0 && H.climbT > 0) { H.climbT -= dt; dy = Math.min(dy, Math.max(H.speed, 1) * dt * H.climb * STAIR_CATCH); }
    else if (dy <= 0) H.climbT = 0;
    H.pos.y += dy;
  }
  // the push above met the walls at his old height; a flight lifts him, a jump raises him, and a wall that starts higher is
  // now at his chest. Push again at the height he ended at; if that fails too, he stays where he stood (plan 37 A5)
  if (!placed && !H.swim && !H.sit && !ride && !H.lift && BUG !== 'wall' && !bodyFree(S3, H.pos.x, H.pos.z, H.pos.y)) {
    const q = _last.set(H.pos.x, 0, H.pos.z);
    if (!bodyPush(S3, q, H.pos.y)) { H.pos.x = q.x; H.pos.z = q.z; H.stuckN = 0; } else if (bodyFree(S3, px0, pz0, H.pos.y)) { H.pos.x = px0; H.pos.z = pz0; H.stuckN = 0; }
    else if (++H.stuckN >= 3 && !(H.unstick > 0)) H.unstick = 0.5;   // pushed and held back and still in it for three frames: the nearest spot that fits
  } else H.stuckN = 0;
  if (BUG === 'sink' && !H.swim) H.pos.y = floorY - 0.6;
  hero.rotation.y = H.yaw;
  // the body
  H.ph += dt * (H.crawl ? 3 : H.swim ? 2.2 : H.speed > 0.05 ? H.speed / (0.55 + 0.2 * Math.max(0, H.speed - 1.2)) * Math.PI : 1.2); H.moveT += dt;
  locoWas = locoOn;
  if (locoOn) { man.root.position.x = man.root.position.z = 0; man.root.rotation.y = 0; locoOn = false; }   // the gait moves the body within him; every other pose starts at his centre
  const prevPose = R.snap();
  if (!H.onGround) R.jump(THREE.MathUtils.clamp(0.5 + H.vy * 0.15, 0, 1));
  else if (H.swim) R.swim(H.ph);
  else if (H.crawl) R.crawl(H.ph, Math.min(1, H.speed / 0.5));
  else if (H.move && !moving) {
    const t = H.moveT * Math.PI * 2;
    if (H.move === 'dance') R.dance(t * 1.67 / 2 * 2 / 2 * 2, 0); else if (H.move === 'dance2') R.dance(t * 1.67, 1);
    else if (H.move === 'box') { const before = Math.floor(H.moveT * 1.2); R.box(H.moveT * 1.2 * Math.PI * 2); if (Math.floor((H.moveT + dt) * 1.2 * 3) !== Math.floor(H.moveT * 1.2 * 3) && before % 1 === 0 && Math.random() < 0.5) audio.fx('punch'); }
    else if (H.move === 'kick') { R.kick(H.moveT * 0.9 * Math.PI * 2); if ((H.moveT * 0.9 % 1) < 0.45 && ((H.moveT + dt) * 0.9 % 1) >= 0.45) audio.fx('punch'); }
    else if (H.move === 'wave') R.wave(t);
  } else if (H.land && !moving) R.clip(clipAt('land', H.land.t));
  else strideOrStand(dt);
  // blend 0.18 s between poses (world/economy), then fit the feet to the ground last, so the blend never lifts a foot
  const poseId = !H.onGround ? 'jump' : H.land && !moving ? 'land' : H.swim ? 'swim' : H.crawl ? 'crawl' : H.move && !moving ? H.move : 'walk';
  R.smooth(prevPose, onSteps && poseId === 'walk' ? 'steps' : poseId, dt);
  if (BUG !== 'sink' && H.onGround && !H.swim) {
    hero.updateWorldMatrix(true, true);
    if (H.crawl) R.crawlGround(footGround);
    else if (!(H.move && !moving && Q.has('oldgrip'))) R.feet(footGround, H.pos.y, !(H.move && !moving));   // plan 11 P1.3 each foot on its own ground; pose sheet: dance feet too
  }
  // the use's clip over the stand: head, back and hands to their contacts (the clock waits until he is at the spot)
  // when a use at a counter ends he stays where he stood (snug: closer than the walking body allows) until he walks off
  // a foot the use draws back off the thing's face is moved in the gait too, so it stays back when the use ends (it
  // sprang 4 cm forward into the counter on the last frame)
  { const U = USER?.active, keep = U?.geo && locoOn && LOCO && man?.bones?.footL;
    if (keep) { hero.updateWorldMatrix(true, true); man.bones.footL.getWorldPosition(_fb[0]); man.bones.footR.getWorldPosition(_fb[1]); }
    if (U && USER.tick(U.there || U.out || !USE_CLIPS[U.p.kind] ? dt : 0) === 'done' && U.geo) H.snug = true;
    if (keep) { hero.updateWorldMatrix(true, true);
      LOCO.feet.forEach((ft, i) => { const b = man.bones[i ? 'footR' : 'footL'].getWorldPosition(_fb[2]), dx = b.x - _fb[i].x, dz = b.z - _fb[i].z;
        if (ft.st === 'stance' && !ft.step && dx * dx + dz * dz > 1e-6) { ft.A0.x += dx; ft.A0.z += dz; ft.ank.x += dx; ft.ank.z += dz; } }); } }
  return { moving, run };
}
// both feet planted and still (the planted gait's, when it has the legs)
const _fb = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], HEEL = 0.02;   // HEEL: rad of heel lift that counts as down
const feetDown = () => !locoOn || !LOCO || LOCO.feet.every(ft => ft.st === 'stance' && !ft.step && Math.abs(ft.phi) < HEEL) && LOCO.squared();   // and both heels down (a heel still up from the last push-off came down 3 cm under the clip)
// walk, run, start, stop, turn on the spot and standing: loco.js on the legs and trunk, the arms swinging with the feet
let onSteps = false, footDowns = null;   // footDowns: how many touchdowns the gait has made (sound follows the foot)
// on a flight the walk cycle swings the feet as if over level ground: a foot that would go into a tread (its sole under
// the step's top at the ankle or the toe, TOE m ahead along his heading) is lifted onto it by the leg's own IK
const TOE = 0.14, _ftT = new THREE.Vector3(), _fqT = [new THREE.Vector3(), new THREE.Vector3()];
function footsOnTreads() {
  hero.updateMatrixWorld(true); const k = R.ankleH(), fx = Math.sin(H.yaw), fz = Math.cos(H.yaw); let any = false;
  const t = ['L', 'R'].map((sd, i) => { const b = man?.bones?.['foot' + sd]; if (!b) return null;
    b.getWorldPosition(_ftT); const sole = _ftT.y - k, top = Math.max(footGround(_ftT.x, _ftT.z, _ftT.y + 0.3), footGround(_ftT.x + fx * TOE, _ftT.z + fz * TOE, _ftT.y + 0.3));
    if (sole >= top) return null; any = true; return _fqT[i].set(_ftT.x, top, _ftT.z); });
  if (any) R.plant(t[0], t[1], true);
}
// ground that steps within a stride of him, ahead or behind: the planted gait holds its feet on one level floor
function stepsAhead() {
  const fx = Math.sin(H.yaw), fz = Math.cos(H.yaw);
  return [-0.45, -0.22, 0.22, 0.45].some(d => Math.abs(footGround(H.pos.x + fx * d, H.pos.z + fz * d, H.pos.y + 0.5) - H.pos.y) > 0.06);
}
function strideOrStand(dt) {
  onSteps = H.onGround && stepsAhead();
  if (!LOCO || H.swim || !H.onGround || onSteps) { R.walk(H.ph, 0); if (onSteps && !H.swim && H.onGround) footsOnTreads(); return; }
  const sp = H.speed < 0.05 ? 0 : H.speed, a = Math.min(sp / 1.6, 1), run = THREE.MathUtils.clamp((sp - 1.6) / 2.6, 0, 1);
  if (!locoWas) LOCO.invalidate();                    // something else had the body: start from a fresh stance
  R.rest(); locoT += dt; locoOn = true;
  const g = LOCO.update({ x: H.pos.x, z: H.pos.z, floor: H.pos.y, heading: H.yaw, speed: sp, run, dt, t: locoT, breath: heroBreath(dt, sp) * (1 - a) });
  footDowns = g.downs;
  const amp = a * (0.5 + 0.35 * run);
  for (const [sd, sg] of [['L', 1], ['R', -1]]) {
    const ss = g.sFoot * sg;
    R.set('upperarm' + sd, -ss * amp * 0.8, 0, sg * (0.04 + 0.16 * run));
    R.set('forearm' + sd, 0.15 + (0.25 + 0.9 * run) * a + Math.max(0, -ss) * 0.2 * a);
    R.set('hand' + sd, -0.1 - ss * amp * 0.28);
  }
}

// ------------------------------------------------------------------------------------------------ camera
const _room = { x0: 0, z0: 0, x1: 0, z1: 0, y0: 0, y1: 0 };
function siteRoom(r) {                                  // a streamed room's box as the lens' volume, 0.3 m in like roomOf
  const e = 0.3; _room.x0 = r.min.x + e; _room.x1 = r.max.x - e; _room.z0 = r.min.z + e; _room.z1 = r.max.z - e; _room.y0 = r.min.y + e; _room.y1 = r.max.y - e; return _room;
}
function roomOf(I) {                                   // the floor he is on as a volume, 0.3 m in from its walls, floor and ceiling
  const b = I.lot.b, e = 0.3; let x0 = Infinity, x1 = -Infinity;
  for (const k of b.cols) { x0 = Math.min(x0, k.x0); x1 = Math.max(x1, k.x1); }
  const p = toW(I.c, I.lot, x0, b.z0), q = toW(I.c, I.lot, x1, b.z1);  // the building's footprint (its walls), not the lot
  _room.x0 = Math.min(p.x, q.x) + e; _room.x1 = Math.max(p.x, q.x) - e; _room.z0 = Math.min(p.z, q.z) + e; _room.z1 = Math.max(p.z, q.z) - e;
  _room.y0 = I.y0 + e; _room.y1 = I.y0 + b.FH - e; return _room;
}
const OPERATOR = makeOperator(toSeed(WORLD + ':lens')), OPS = { fov: 0, yaw: null, out: null }, _opB = new THREE.Vector3();
// plan 36 L4: his breath from his own body clock (world/bodyrhythm.js): his effort (a run leaves him breathing hard for a
// while), his energy and stress (life.js motives)
const HERO_BODY = makeBodyClock(toSeed(WORLD + ':breath'));
function heroBreath(dt, sp) { HERO_BODY.feel = { energy: life.m.energy, stress: life.m.stress, valence: 0 }; return HERO_BODY.step(dt, sp).breath * 1.4; }
let cockpit = false;
const _eye = new THREE.Vector3(), _fw = new THREE.Vector3();
const _camPush = { x: 0, y: 0, z: 0 };
function cameraStep(dt, m) {
  const dr = ride?.door;                               // getting in or out: the lens stays on him as on foot (GTA), not on the car
  const focus = dr ? hero.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 1.45, 0)) : ride ? ride.live.g.position.clone().add(new THREE.Vector3(0, ride.live.ride === 'car' ? 1.3 : 1.4, 0)) : H.pos.clone().add(new THREE.Vector3(0, H.crawl || H.swim ? 0.6 : 1.55 - (H.sit ? 0.4 * _sm(Math.max(0, H.sit.k * 2 - 1)) : 0), 0));
  if (ride && !dr) {                                   // swing in behind the vehicle as it moves
    const behind = ride.h + Math.PI; let d = behind - cam.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
    if (!cam.drag && Math.abs(ride.v) > 1) cam.yaw += d * Math.min(1, dt * 1.6);
    cam.pitch += ((ride.live.ride === 'car' ? 0.26 : 0.22) - cam.pitch) * Math.min(1, dt * (cam.drag ? 0 : 0.8));
  }
  // a walk-in the interiors runtime streams (a founded shop, kit A) sets no `inside`: the room he stands in (roomsense)
  // makes it an interior for the lens too, its box the lens' bounds (owner 2026-12-10: the street lens in a shop)
  const sr = !inside && !ride ? RSENSE?.room : null;
  if (OPS.fov) { camera.fov -= OPS.fov; OPS.fov = 0; camera.updateProjectionMatrix(); }   // L3: the rig eases its own lens, without the operator's
  camRig.step(cam, dt, { pivot: focus, ctx: ride && !dr ? 'vehicle' : inside || sr ? 'interior' : 'street', run: !ride && m?.moving && m?.run, ride: ride?.live, heading: H.yaw, room: inside ? roomOf(inside) : sr ? siteRoom(sr) : null });
  // the cockpit: the lens at his eyes, about 0.5 m behind the wheel, looking down the road
  const hb = cockpit && ride && !dr && ride.live.ride === 'car' ? man?.bones?.head : null;
  // in the cockpit his own head would fill the lens: it is shrunk to a point at his neck (its skin, hair and outline go
  // with it), and the rest of him stays, so his arms and hands on the wheel are in the bottom of the picture
  if (ride?.live.ride === 'car') hero.visible = true;
  { const h = man?.bones?.head; if (h) { h.userData.size ??= h.scale.x; const k = hb ? 1e-3 : h.userData.size; if (h.scale.x !== k) h.scale.setScalar(k); } }
  { // a lens jammed against his head (a tight alley, a crowd at his back) would be filled by his own hair: hide him while it is that close, show him again as it comes out
    const lx = camera.position.x - H.pos.x, lz = camera.position.z - H.pos.z, ly = camera.position.y - H.pos.y;
    const dd = Math.min(Math.hypot(lx, lz, ly - 1.0), Math.hypot(lx, lz, ly - 1.5));   // his chest or his head, whichever is nearer (a squeezed lens looks down over his hair)
    if (ride?.live.ride !== 'car' && !hb) { if (dd < LENS_CLOSE) { hero.visible = false; heroHid = true; } else if (heroHid) { hero.visible = true; heroHid = false; } }
  }
  if (hb) { const g = ride.live.g; hb.getWorldPosition(_eye); _fw.set(0, 0, 1).applyQuaternion(g.quaternion);
    camera.position.copy(_eye).addScaledVector(_fw, 0.04).y += 0.16;   // his eyes: the head bone is at the neck (his head is shrunk away, so the lens can sit where it was)
    camera.lookAt(_dA.copy(camera.position).addScaledVector(_fw, 10).add(_dD.set(0, -1.7, 0)));   // 13 degrees down: the wheel's rim and his hands in the bottom of the frame
    if (camera.fov !== 70) { camera.fov = 70; camera.updateProjectionMatrix(); } }
  { // plan 36 L3: the operator (open/operator.js): drift, a lean into turns, the lens opening with speed, a settle at a stop
    const turn = dt > 0 ? Math.atan2(Math.sin(cam.yaw - (OPS.yaw ?? cam.yaw)), Math.cos(cam.yaw - (OPS.yaw ?? cam.yaw))) / dt : 0; OPS.yaw = cam.yaw;
    const o = OPERATOR.step(dt, { on: settings.get('look.shake') !== false && !LOOK_OFF.has('operator') && !hb && !world.lens, speed: ride && !dr ? Math.abs(ride.v) : H.speed || 0, turn });
    if (o.x || o.y || o.z || o.roll || o.fov) {
      _opB.setFromMatrixColumn(camera.matrixWorld, 0); camera.position.addScaledVector(_opB, o.x);
      _opB.setFromMatrixColumn(camera.matrixWorld, 1); camera.position.addScaledVector(_opB, o.y);
      _opB.setFromMatrixColumn(camera.matrixWorld, 2); camera.position.addScaledVector(_opB, -o.z);   // the lens looks down -z: +z is forward
      camera.rotateZ(o.roll); camera.fov += o.fov; OPS.fov = o.fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    }
    OPS.out = o;
  }
  const sh = settings.get('look.shake') === false ? 0 : Math.max(ride?.shake || 0, cam.shake || 0);   // plan 26 D1: camera shake off
  if (sh > 0.01) {                                     // plan 25: a jolt of the lens on contact (or a fall, C6), dying in about half a second
    const k = sh * sh * 0.09, t = performance.now() / 1000;
    camera.position.x += Math.sin(t * 71) * k; camera.position.y += Math.sin(t * 53 + 1) * k * 0.7; camera.position.z += Math.sin(t * 67 + 2) * k;
    shakeAmp = k;
  } else shakeAmp = 0;
  if (!hb) { for (let k = 0; k < 3 && S3.push(camera.position, 0.1, _camPush); k++) camera.position.set(camera.position.x + _camPush.x, camera.position.y + _camPush.y, camera.position.z + _camPush.z); camera.updateMatrixWorld(); }   // the operator's drift and the jolt are added after the rig's own wall check: the lens never ends inside a solid
  if (ride) ride.shake = (ride.shake || 0) * Math.exp(-dt * 7);   // dies away even with shake off, so turning it on never fires an old jolt
  cam.shake = (cam.shake || 0) * Math.exp(-dt * 7);
}

// ------------------------------------------------------------------------------------------------ what he is doing
function nearOf(x, z) {
  const city = Math.max(0, Math.min(1, 1 - Math.max(0, (BEACH_Z0 - 6) < z ? (z - BEACH_Z0 + 6) / 20 : 0))) * (x > (-3.5) * PX ? 1 : Math.max(0, 1 + (x + 3.5 * PX) / 40));
  const sea = THREE.MathUtils.clamp(1 - (SHORE_Z - z) / 45, 0, 1), jungle = THREE.MathUtils.clamp((-3.5 * PX - x) / 30 + 0.5, 0, 1);
  return { city: city * (1 - jungle), sea, jungle };
}
// plan 13 step 4: how wet the ground is follows the rain, wetting in ~40 s and drying over 4 min after it stops.
// ?wet=0..1 holds it (tests and sheets)
const WET = { v: 0, hold: Q.has('wet') ? +Q.get('wet') : null, IN: 40, DRY: 240,
  tick(dt, rain) { if (this.hold != null) { this.v = this.hold; return this.v; }
    this.v = rain > this.v ? this.v + (rain - this.v) * Math.min(1, dt / this.IN) : Math.max(rain, this.v - dt / this.DRY); return this.v; } };
// plan 13 step 7, the wind (look.js WIND): a calm day breathes, rain and storms blow; the direction swings over minutes.
// Clocked by uTime, so a calm test holds it still. ?wind=0..1 holds the strength, ?nowind stills everything
WIND.live = true; WIND.hold = Q.has('nowind') ? 0 : Q.has('wind') ? +Q.get('wind') : null;
function windTick(dt, inside) {
  const t = shared.uTime.value, want = WIND.hold ?? THREE.MathUtils.clamp(0.3 + 0.55 * (WET.rain || 0) + 0.12 * Math.sin(t / 70), 0, 1);
  WIND.s += (want - WIND.s) * (WIND.hold != null ? 1 : Math.min(1, dt / 20));
  const a = 0.65 + 0.5 * Math.sin(t / 400); WIND.dir[0] = Math.cos(a); WIND.dir[1] = Math.sin(a); WIND.t = t % 3600;
  shared.uWind.value.set(WIND.dir[0], WIND.dir[1], inside ? 0 : WIND.s, WIND.t);
}
// the town's weather today (society climate): a rainy day rains in passing showers, a storm day all day
const WARM_MS = 4;                                     // a frame at 30 fps is 33 ms: the history takes an eighth of it
let SOC = null;                                        // the town's history, once replayed (boot: after he is in)
function liveRain() {
  if (Q.has('rain')) return +Q.get('rain') || 0;   // ?rain=0..1 sets the weather (tests, previews)
  const c = SOC?.summary().climate; if (!c) return 0;
  if (c.disaster && (c.disaster.kind === 'flood' || c.disaster.kind === 'cyclone')) return 1;
  const rain = rainOn(TOWN.seed, TOWN.year, day % 365);   // step 17: the one sky the town's people weighed today (sky.js)
  if (!rain) return 0;
  const tm = day * 24 + hour + (TOWN.seed % 97), show = 0.5 + 0.5 * Math.sin(tm * 0.9 + 1.3) * Math.sin(tm * 0.37);   // showers come and go over minutes
  return THREE.MathUtils.clamp(rain * (0.35 + 0.9 * show), 0, 1);   // 35 nature r1: on the game clock and seed (was the real clock)
}
// where every spatial sound is (audio.js spatial mix): his ears (the camera), the sea and the jungle edge, the nearest
// cars, and the cafe-radio speakers in the nearest music shops (cafe, records, clothes). Speakers sit in the back
// corners near the ceiling; from the street the open door is the loudest source and the walls muffle the rest.
const MUSIC_SHOPS = new Set(['cafe', 'records', 'clothes']);
const fwd = new THREE.Vector3(); let spkAt = 0, spkList = [], radAt = 0, windowRadios = [];
// 35 A (entertainment -> sound): a cinema that is open is heard through its walls from the street, dull and low
const FILM_WALL = { reach: 40, up: 3, occ: 0.92, level: 0.55 };
function filmsHeard(cx, cz) {
  const dz = TOWN._dz || 0;
  return townRest(TOWN).venues.filter(v => v.f.name === 'cinema' && Math.hypot(v.f.x - cx, v.f.z + dz - cz) < FILM_WALL.reach && lotStateNow(v.f).open)
    .map(v => ({ x: v.f.x, y: groundAt(WORLD, v.f.x, v.f.z + dz) + FILM_WALL.up, z: v.f.z + dz, occ: FILM_WALL.occ, level: FILM_WALL.level }));
}
function soundSpace() {
  camera.getWorldDirection(fwd);
  const cx = camera.position.x, cz = camera.position.z, t = performance.now();
  if (t - spkAt > 2000 || inside?.shop !== spkList.shop) {
    spkAt = t; const found = [];
    for (const c of chunks.values()) {
      if (!c.p.st?.lots || distToChunk(c.p, cx, cz) > 45) continue;
      for (const lot of c.p.st.lots) for (const sh of lot.shops || []) {
        if (!MUSIC_SHOPS.has(sh.plan?.kind)) continue;
        const b = lot.b, sd = shopDoorOf(lot, sh), door = toW(c, lot, sd.bx, sd.front), e = Math.hypot(door.x - cx, door.z - cz);
        if (e > 45 && !(inside?.shop?.sh === sh)) continue;
        found.push({ e: inside?.shop?.sh === sh ? -1 : e, door, a: toW(c, lot, sh.x0 + 0.45, b.z0 + 0.45), z: toW(c, lot, sh.x1 - 0.45, b.z0 + 0.45), mine: inside?.shop?.sh === sh });
      }
    }
    found.sort((p, q) => p.e - q.e);
    spkList = []; spkList.shop = inside?.shop;
    for (const f of found.slice(0, 2)) {
      const y = (f.mine ? inside.y0 : groundAt(WORLD, f.door.x, f.door.z)) + 2.6;
      if (f.mine) spkList.push({ x: f.a.x, y, z: f.a.z, occ: 0, level: 1 }, { x: f.z.x, y, z: f.z.z, occ: 0, level: 1 });
      else spkList.push({ x: f.door.x, y: y - 1.4, z: f.door.z, occ: 0.45, level: 0.7 }, { x: f.a.x, y, z: f.a.z, occ: 0.85, level: 0.5 }, { x: f.z.x, y, z: f.z.z, occ: 0.85, level: 0.5 });
    }
  }
  // 35 media r1 (Sound): home radios heard through their windows in the evening (paper.js radiosHeard), muffled, low
  if (t - radAt > 2000) { radAt = t; windowRadios = inside ? [] : [...filmsHeard(cx, cz), ...radiosHeard(TOWN, day % 365, hour, { x: cx, z: cz - (TOWN._dz || 0) }).map(r => ({ x: r.x, y: groundAt(WORLD, r.x, r.z + (TOWN._dz || 0)) + 2.2, z: r.z + (TOWN._dz || 0), occ: 0.7, level: 0.35 }))]; }
// cars: the nearest four within 70 m (the one he drives is his own engine, not a passing one)
  const cars = [];
  for (const c of chunks.values()) if (c.traffic) for (const k of c.traffic.cars) {
    const p = k.m.position; if (ride && ride.live === k) continue;
    const e = Math.hypot(p.x - cx, p.z - cz); if (e < 70) cars.push({ e, id: k, x: p.x, y: p.y + 0.5, z: p.z, v: Math.abs(k.v), ride: k.ride });
  }
  cars.sort((p, q) => p.e - q.e);
  return {
    ear: { pos: camera.position, fwd },
    seaPt: { x: cx, y: SEA_Y, z: Math.max(SHORE_Z + 3, cz + 3) },
    junglePt: { x: Math.min(-3.5 * PX, cx - 3), y: groundAt(WORLD, cx, cz) + 2, z: cz },
    cars: cars.slice(0, 4), speakers: !inside && !RADIO_ON && windowRadios.length ? [...windowRadios, ...spkList].slice(0, 6) : RADIO_ON && Math.hypot(RADIO_ON.x - cx, RADIO_ON.z - cz) < 25 ? [{ x: RADIO_ON.x, y: RADIO_ON.y, z: RADIO_ON.z, occ: inside ? 0 : 0.85, level: 0.6 }] : inside && !inside.shop ? [] : spkList,
  };
}
// where he is, for the recorded places in audio.js (street kind, chunk, shop or flat); cached per chunk
let sndAt = { k: null };
// the acoustic space he is in, for the room bus; settings 'room sound: plain' or ?rooms=0 keeps the old single reverb (the off half of the off/on)
const ROOMS_ON = Q.get('rooms') !== '0'; let acAt = 0, acSpace = null;
// a site's rooms, named by the site (two post offices both have a counter_hall:0); the street stays the street
const siteRooms = (site, g) => { const n = s => s === 'street' ? s : `${site.id}/${s}`;
  return roomsOf(g).map(r => r.portal ? { ...r, a: n(r.a), b: n(r.b) } : { ...r, space: n(r.space) }); };
const liveRooms = () => { const live = []; for (const site of SITES) for (const g of site.live.values()) if (g.userData.rooms) live.push({ rooms: g.userData.acRooms ??= siteRooms(site, g) }); return live; };
function acousticNow(sp) {
  if (!ROOMS_ON || !settings.get('sound.rooms')) return null;
  const t = performance.now(); if (t - acAt < 250 && acSpace) return acSpace; acAt = t;
  const st = SPIRAL && sp.zone === 'town' ? SPIRAL.streetAt(H.pos.x, H.pos.z)?.kind : sndAt.kind;
  // plan 21 C4: the live insides' rooms too (kit A floors: towngen floorFrame), each read once per built floor
  const live = liveRooms();
  const ac = acousticSpace(H.pos, live.length ? [...chunks.values(), ...live] : chunks.values(), inside, st || sp.street, sp.zone);
  // in a walk-in building's box but in none of its declared rooms (a passage, a landing, the way in): indoors if a roof is over him
  return (acSpace = !inside && !ac.key && !SPACE_OPEN.has(ac.space) && inShell(H.pos) || ac);
}
const SPACE_OPEN = new Set(['square', 'platform', 'bandstand', 'pavilion', 'shed', 'stall', 'washing_pens', 'pyre_shelter']), _shell = new THREE.Vector3(), SHELL_IN = 0.3;
function inShell(p) {
  for (const site of SITES) {
    if (!site.anchor) continue;   // (also while its inside is still being built)
    const q = site.anchor.worldToLocal(_shell.copy(p)), [x0, y0, z0, x1, y1, z1] = site.box;
    if (q.x > x0 + SHELL_IN && q.x < x1 - SHELL_IN && q.z > z0 + SHELL_IN && q.z < z1 - SHELL_IN && q.y > y0 - 0.2 && q.y < y1 && S3.down(p.x, p.z, p.y + y1 - q.y, p.y + 1.9, 1)) return { space: 'passage', key: 'room:passage', room: roomFor('home', 2.4, 6, 3) };
  }
  return null;
}
function soundPlace(x, z) {
  const [i, j] = chunkOf(x, z), k = `${i},${j}`;
  if (sndAt.k !== k) { const p = planChunk(WORLD, i, j), st = p.oldAlley ? 'alley' : p.st?.kind; sndAt = { k, zone: p.zone, kind: st, street: ['main', 'market', 'alley'].includes(st) ? st : 'lane' }; }
  const c = inside?.c?.p, ist = c ? (c.oldAlley ? 'alley' : c.st?.kind) : null;
  return { zone: sndAt.zone, key: k, street: inside ? (['main', 'market', 'alley'].includes(ist) ? ist : 'lane') : sndAt.street,
    shop: inside?.shop ? inside.shop.sh.plan.kind : null, place: inside ? (inside.shop ? inside.shop.name : `${c?.key}:${inside.lot.x}:${inside.f}`) : k };
}
function surfaceAt(x, z) { if (inside) return 'floor'; const zn = zoneOf(...chunkOf(x, z)); if (H.swim) return 'water'; if (zn === 'beach' && z > BEACH_Z0 + 14) return groundAt(WORLD, x, z) < SEA_Y ? 'water' : 'sand'; if (zn === 'jungle' || zn === 'country') return 'grass'; return 'stone'; }
function activity(m) {
  if (ride) return Math.abs(ride.v) < 0.3 ? null : ride.live.ride === 'bicycle' ? 'cycle' : ride.live.ride === 'car' ? 'drive' : 'motor_ride';
  if (H.swim) return 'swim';
  if (H.sit) return H.sit.k > 0.9 ? 'sit' : null;
  if (H.move === 'dance' || H.move === 'dance2') return 'dance';
  if (H.move === 'box' || H.move === 'kick') return 'boxing';
  if (H.move === 'wave') return 'greet';
  if (H.crawl) return 'crawl';
  if (inside) return inside.shop ? 'shop' : 'visit_flat';
  const zn = zoneOf(...chunkOf(H.pos.x, H.pos.z));
  if (zn === 'jungle') return 'jungle';
  if (zn === 'country') return 'country_walk';
  if (zn === 'beach' && H.pos.z > BEACH_Z0 + 14) return 'beach';
  if (m.run && m.moving) return 'run';
  if (zn === 'city' && !m.moving && nearShop()) return 'shop';
  if (zn === 'city' && m.moving) return 'city_walk';
  return null;
}
function nearShop() {
  const c = chunks.get(chunkOf(H.pos.x, H.pos.z).join(',')); if (!c?.p.st) return false;
  const lx = H.pos.x - c.p.x, lz = H.pos.z - c.p.z;
  if (c.p.st.items.some(it => it.id === 'stall' && Math.hypot(it.x - lx, it.z - lz) < 1.8)) return true;
  return c.p.st.lots.some(l => l.shops.length && Math.abs(lz - (l.zf ?? (l.ry ? 1 : -1) * c.p.st.front)) < 1.4 && l.shops.some(s => Math.abs(l.x + (l.ry ? -1 : 1) * (s.x0 + s.x1) / 2 - lx) < (s.x1 - s.x0) / 2));
}

// ------------------------------------------------------------------------------------------------ the loop
const clock = new THREE.Clock(); let fps = 60, frames = 0, hudT = 0;
const PLACE = { town: 'the spiral town', beach: 'the beach', sea: 'the sea', jungle: 'the jungle', country: 'the fields' };
const floorName = f => (+f === 0 ? 'ground floor' : `floor ${f}`);
function hud() {
  const [i, j] = chunkOf(H.pos.x, H.pos.z), p = planChunk(WORLD, i, j);
  const zn = inside ? (inside.shop ? inside.shop.name : `${homeHere() || 'a ' + inside.lot.b.kind}, ${floorName(inside.f)}`) : p.zone === 'city' ? `${p.st.kind} street` : PLACE[p.zone] || p.zone;
  ui.place(inside ? 'city' : p.zone, (!inside && RSENSE?.room && RSENSE.building) || (SPIRAL && !inside && roadHere ? roadHere : zn));   // in a streamed building the label is the building, not the alley it stands on
  if (SPIRAL && performance.now() - miniT > 400) { miniT = performance.now(); ui.mini(!inside); }   // plan 21 C3
  ui.clock(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][day % 7], hour, isNight);
  ui.wallet(money(H.money), H.bag.length + satchel.total());
  if (performance.now() > errT) { errT = performance.now() + 500; ui.errand(ERR.line(H.pos)); ui.dues(duesLine()); }             // the way, twice a second (it looks at every place)
  // plan 26 D1: no tutorial. The first minute is his to walk; at ~45 s of play the phone rings with the first errand
  // (J shows the way after). Tests that step the clock themselves skip it unless they ask (?ring=1)
  if (!ringDone && world.ready && (!TEST || Q.get('ring') === '1')) {
    const now = performance.now(); if (ringLast && now - ringLast < 1000) playT += (now - ringLast) / 1000; ringLast = now;   // play time: a tab away does not count
  }
  if (!ringDone && playT > RING_AT) {
    ringDone = true; if (!ERR.state.errand) { audio.fx('bell'); setTimeout(() => audio.fx('bell'), 450); world.rang = { at: +playT.toFixed(1), errand: ERR.offer(H.pos)?.id || null }; } }
  if (SPIRAL) { lotKeepers(); tradeKeepers(); shutters(); }                                                                                    // START_HERE step 3
  if (SPIRAL) rateNotice();                                                                                    // 34 W4: what keeps this place
  econDay();                                                                                                   // 35 A: the purse in each mind
  if (SPIRAL) clinicBenches();                                                                                 // 35 E: who waits at the clinic
  if (SPIRAL) priceBoards();
  if (SPIRAL) filmBoards();                                                                                    // entertainment: this week's picture, out front
  if (SPIRAL) paperBoards();                                                                                   // 34 W8: the day's paper                                                                                   // 34 W7: the grocers' boards                                                                                     // 34 W6: the town's dogs
  if (SPIRAL) roundWalkers();                                                                                  // step 16: the post and the paper
  ui.needs(life.act ? life.label(life.act) : 'idle', life.m);
  ui.fps(fps);
  const v = !ride && !inside && !H.sit && nearestVehicle(), d = !ride && !inside && !H.sit && !v && nearestDoor();
  const kind = v ? (v.l ? v.l.live.ride : v.v.plan.kind) : null, cr = inside && coreRect(inside); let st = null;
  const up = !v && !d && !ride && !inside && !H.sit && UW?.prompt(H.pos, H.yaw);
  const kd = !v && !d && !up && !ride && !inside && !H.sit && !carried && nearestDown();
  const np = !v && !d && !up && !kd && !ride && !inside && !H.sit && nearPaper();
  const dg = !v && !d && !up && !kd && !np && !ride && !inside && !H.sit && !carried && nearDog();
  const sh = !v && !d && !up && !kd && !np && !dg && !ride && !inside && !H.sit && shutHere();
  const ts = !v && !STALL?.open && stallNear();
  ui.prompt(ui.mapOpen ? [] : carried ? [['E', 'set the bin down'], ['G', 'throw it']] : v ? [['E', `${['hatch', 'sedan', 'taxi', 'van', 'kei', 'suv'].includes(kind) ? 'drive the ' : 'ride the '}${kind}`]]
    : ts ? [['E', `buy tea from ${TOWN.people[ts.e.owner].given}`]]
    : d ? [['E', d.shop ? `go into ${d.shop.plan.name}` : `go into the ${d.lot.b.kind}`]]
    : up ? up
    : kd ? [['E', `stand the ${kd.type === 'bin' ? 'bin' : 'two-wheeler'} back up`], ...(kd.type === 'bin' ? [['G', 'pick it up']] : [])]
    : np ? [['E', np.council ? 'read the council notices' : 'read the paper']]
    : dg ? [['E', 'pet the dog'], ...(dogFood() ? [['G', `give it the ${dogFood() === 'groceries' ? 'groceries' : dogFood()}`]] : [])]
    : sh ? [['E', `${sh.name}: shut${sh.opens ? ', opens ' + sh.opens : ''}`]]
    : inside?.shop && !inside.shop.open && nearCounter() ? [['E', inside.shop.biz ? `buy from ${inside.shop.who.given}` : 'the till']]
    : !H.sit && cr && H.pos.x > cr[0] && H.pos.x < cr[2] && H.pos.z > cr[1] && H.pos.z < cr[3] ? [['E', 'upstairs'], ['Q', 'downstairs']]
    : ride ? [['E', ride.live.ride === 'car' ? 'get out' : 'get off'], ['H', ride.live.ride === 'bicycle' ? 'bell' : 'horn'], ...(ride.live.ride === 'car' ? [['V', 'view']] : [])]
    : H.sit ? [['E', 'get up'], ...(satchel.total() && !eater?.active ? [['F', 'eat or drink']] : [])]
    : (st = nearestSeat()) ? [['E', st.kind === 'kerb' ? 'sit on the kerb' : 'sit']] : []);
  lookN = lookTarget();
  tpad.mode(!!ride);
  if (ui.mapOpen) ui.drawMap();
}
// ------------------------------------------------------------------------------------------------ person card
// who he looks at: the nearest townsperson ahead of the camera, within a few steps
let lookN = null;
const _v = new THREE.Vector3(), _f = new THREE.Vector3();
function lookTarget() {
  if (inside || ride || ui.mapOpen) return null;
  camera.getWorldDirection(_f); _f.y = 0; _f.normalize();
  let best = null, bs = -Infinity;
  for (const n of townsfolk()) {
    if (n.pid == null) continue;
    n.p.g.getWorldPosition(_v); const dx = _v.x - H.pos.x, dz = _v.z - H.pos.z, dd = Math.hypot(dx, dz);
    if (dd > 6.5 || dd < 0.4) continue;
    const dot = (dx * _f.x + dz * _f.z) / dd; if (dot < 0.55) continue;
    const sc = dot - dd / 6.5; if (sc > bs) { bs = sc; best = n; }
  }
  return best;
}
const FACE = ['#E0368F', '#2E3BDB', '#2FB59A', '#F2643A', '#F6E27A'];
function personInfo(pid) {
  const q = TOWN.people[pid], a = ageOf(TOWN, q), h = q.hh != null ? TOWN.hh.get(q.hh) : null;
  const shop = id => TOWN.biz[id]?.name || TOWN.biz[id]?.kind;
  const job = q.occ === 'owner' ? 'shopkeeper' : q.occ === 'staff' ? 'shop staff' : q.occ ? q.occ : a < 5 ? 'little one' : a < 18 ? 'at school' : 'looking for work';
  const work = q.biz != null && TOWN.biz[q.biz]?.open ? `runs ${shop(q.biz)}` : q.job != null ? `works at ${shop(q.job)}` : null;
  let home = null;
  if (h?.home) {
    const k = h.home.split(':'), f = k[k.length - 2], ij = k[0].includes(',') ? k[0].split(',').map(Number) : null;
    const where = ij ? `${planChunk(WORLD, ij[0], ij[1]).st?.kind || 'a'} street` : 'the outskirts';
    home = `${h.owns ? 'owns' : 'rents'} a flat, ${where}, ${floorName(f)}`;
  }
  const n = h ? h.members.size - 1 : 0, nb = h ? neighboursOf(TOWN, q) : 0, family = h ? (n ? `the ${q.wed || q.family}s, ${n + 1} at home` : 'lives alone') + (nb ? ` · ${nb} of their own close by` : '') : null;   // 35 A (buildings -> shared)
  const st = mindLOD.getState(pid % mindLOD.count);
  const jo = joltOf(TOWN, pid, nowMin());                                       // 34 W5: a fresh fright outweighs the day's mood
  const emotion = jo?.fear > 0.5 ? 'alarm' : jo?.fear > 0.15 ? 'uneasy' : st?.emotion || null;
  // a thought holds 8 s (personInfo runs every frame); a new one when it runs out or the mood changes
  let th = thoughts.get(pid);
  if (st && (!th || performance.now() > th.until || th.emotion !== emotion)) {
    th = { emotion, until: performance.now() + 8000, text: thoughtBank.generate({ archetype: q.occ || 'worker', emotion_27: emotion || 'neutral', worst_motive: st.worstMotive, place: inside ? (inside.shop ? 'shop' : 'home') : 'street', recent_memory: st.mem?.[0] || null, econ_stress: st.econ.stress, seed: pid + 1, step: Math.floor(performance.now() / 8000) }) };
    thoughts.set(pid, th); if (thoughts.size > 64) thoughts.delete(thoughts.keys().next().value);
  }
  const thought = th?.text || null;
  const worry = newsOf(TOWN, q, day) || concernsOf(TOWN, q)[0] || owedSeen(TOWN, q) || friendKnocked(TOWN, q, day) || crowdSeen(TOWN, q) || dampSeen(TOWN, q, day) || stairsSeen(TOWN, q, day) || wornSeen(TOWN, q) || shutSeen(TOWN, q, day % 365) || dogsSeen(TOWN, q) || dogAtGate(TOWN, q) || heardBite(TOWN, q) || null;   // 35 A: what they read this morning first; the home (world/fabric.js); the dogs last
  const pu = h && purse(TOWN, h), g = pu ? gap(pu.have, pu.need) : 0;                 // 34 W12: what the home has against its year's need
  const means = pu ? (g > 0 ? `short ${Math.round(g * 100)}% of the year's need` : pu.have > 1.5 * pu.need ? 'comfortable' : 'gets by') : null;                                    // 34 W9: the first of their concerns
  // 35 A: what the year cost them that the purse now counts: days down sick unpaid (clinic.js) and the paper (together.js)
  const sd = sickDaysKnown(TOWN, pid), pd = h ? papersKnown(TOWN, h) : 0;
  // 35 money r3 (Life): what the home spent above the floor this year, of what it wanted (together.js wantsKept)
  const wk = h ? wantsKept(TOWN, h.id) : null, kk = n => n >= 1e4 ? `${Math.round(n / 1e3)}k` : `${Math.round(n)}`;
  const year = [sd && q.inc > 0 ? `${sd} days off sick, unpaid` : sd ? `${sd} days down sick` : null, pd ? `the paper ${pd} days` : null, wk ? `spent ${kk(wk.spent)} of the ${kk(wk.want)} it wanted above the floor` : null].filter(Boolean).join(' · ') || null;
  // 35 B rule 7: the clinic they would go to, and how they came to know of it (known.js)
  const ck = placeOf(TOWN, 'clinic', q), cst = ck && clinicStreet(TOWN, ck.place), cw = ck && walkHoursOn(TOWN, q, homeOfP(TOWN, q), ck.place, day), cn = sickOn(TOWN, pid, day) ? callersOn(TOWN, pid, day) : 0;
  // 35 A: where it is (body -> media), the walk there today (space), who called while they are down (body -> shared)
  const clinic = ck ? `${Math.round(ck.m / 10) * 10} m off${cst ? ' on ' + cst : ''}${cw != null ? `, ${Math.max(1, Math.round(cw * 60))} min walk today` : ''} · ${howKnown(ck)}${cn ? ` · down sick, ${cn} called round` : ''}` : null;
  // 35 money r1: where the home's year goes, biggest first, and what it has against it (purse.js parts; nothing rounded away)
  const k = n => n >= 1e4 ? `${Math.round(n / 1e3)}k` : `${Math.round(n)}`;
  const spend = pu ? `needs ${k(pu.need)} this year: ${Object.entries(pu.parts).filter(([, v]) => v >= 1).sort((x, y) => y[1] - x[1]).map(([n, v]) => `${n} ${k(v)}`).join(' · ')}; has ${k(pu.have)}${pu.debt ? `, owes ${k(pu.debt)}` : ''}` : null;
  // Bonds r1: who they are with, and how it stands (social/bonds.js): the bond as the couple's years have moved it
  const mate = q.spouse != null ? TOWN.people[q.spouse] : q.court != null && TOWN.people[q.court]?.court === pid ? TOWN.people[q.court] : null;
  const feel = b => b == null ? '' : b > 0.75 ? ', close' : b > 0.5 ? ', steady' : b > 0.3 ? ', drifting' : ', strained';
  const bond = mate ? `${q.spouse != null ? 'married to' : 'courting'} ${nameOf(mate)}${feel(q.bond)}` : q.exes?.length ? `on their own, ${q.exes.length} before` : null;
  return { id: pid, name: nameOf(q), age: a, job, work, home, family, bond, means, spend, year, worry, clinic, emotion, thought, col: FACE[pid % FACE.length] };
}
let personCardOpen = false;                             // the bio card opens on B (or its button), never by itself while he passes someone
function personStep() {
  if (!lookN || !lookN.p.g.parent) { personCardOpen = false; ui.person(null); return; }
  const b = lookN.p.bones?.head || lookN.p.g; b.getWorldPosition(_v); _v.y += 0.38; _v.project(camera);
  const r = canvas.getBoundingClientRect();
  const pt = _v.z < 1 ? [r.left + (_v.x + 1) / 2 * r.width, r.top + (1 - _v.y) / 2 * r.height] : null;
  if (personCardOpen) ui.person(personInfo(lookN.pid), pt);
  else ui.person(null, pt);
}
// ------------------------------------------------------------------------------------------------ the doors and the teleport
// The places he can walk into (kit A public buildings and the town hall), marked on both maps: open or shut by their
// hours, a shut one with the time it opens. A mark on the big map (a click, or a place from its list) and he teleports to
// the front of the nearest building (teleport.js): outside its door, on solid ground, facing it. The errand's place shows
// as a mark too.
const MAP_SCALES = [2.4, 1.2, 0.6, 0.3];
let mapZoom = 0, mapAt = null;                            // mapAt: where the big map is looking once he drags it (null: at him)
const WALKIN = SPIRAL ? [...new Set([...SPIRAL.index.values()].flatMap(e => e.fac.map(q => q.whole || q)))].filter(f => PUBLIC[f.name] || f.name === 'town hall') : [];
const simNow = () => simMinOf(TOWN.year, day % 365, hour);
// when, from now: '14:00' today, 'tomorrow 07:30', 'in 4 days' within the week, 'in 12 weeks' past it
const whenAt = (m, k) => { const days = Math.floor((m + k) / 1440) - Math.floor(m / 1440);
  return days === 0 ? hhmm(m + k) : days === 1 ? `tomorrow ${hhmm(m + k)}` : days < 14 ? `in ${days} days` : `in ${Math.round(days / 7)} weeks`; };
const hhmm = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; return `${String(m / 60 | 0).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
let doorKey = -1; const doorCache = new Map();
function doorState(f) {                                  // { open, opens: 'HH:MM' | null }, kept for the sim's 5 minutes
  const m = simNow(); if ((m / 5 | 0) !== doorKey) { doorKey = m / 5 | 0; doorCache.clear(); }
  let s = doorCache.get(f); if (s) return s;
  // step 17: a shop the agents founded is open only while one of its keepers is at work there (their own days, keeperOf)
  const st = lotStateNow(f), L = f.lot && LOT_SITES.get(f.id)?.L, open = st.open !== false && (!L || !!keeperOf(TOWN, L, day % 365, hour)); let opens = null;
  if (!open) try { const k = nextOpen(f, m, { seed: Q.get('seed') || 'n1m21n' }); if (k != null) opens = whenAt(m, k); } catch { /* an unknown type */ }
  // open by its hours but no keeper in now: it opens when one of them next comes to work (the hour, looked up to a day and a half on)
  if (!open && !opens && L && st.open !== false) for (let k = 1; k <= 36 && !opens; k++) { const hh = hour + k, d = day + Math.floor(hh / 24), h = hh % 24;
    if (keeperOf(TOWN, L, d % 365, h)) opens = whenAt(m, k * 60 - (hour % 1) * 60); }
  doorCache.set(f, s = { open, opens }); return s;
}
const doorMarks = () => WALKIN.map(f => ({ x: f.x, z: f.z, name: f.name, ...doorState(f) }));
let MARK = null;                                          // { x, z, name, front }: the place marked on the map
function setMark(x, z, front = null) {
  if (!SPIRAL) return;
  front ??= nearestFront(SPIRAL, x, z); MARK = { x: front.x, z: front.z, name: front.name, front }; ui.marked(MARK.name);
}
function mapClick(X, Y) {
  if (!mapView) return;
  const { cx, cz, s, W, H: Hh } = mapView, x = cx + (X - W / 2) / s, z = cz + (Y - Hh / 2) / s;
  if (MARK && Math.hypot(MARK.x - x, MARK.z - z) * s < 16) return goMark();                              // on the mark again: go
  setMark(x, z);
}
function mapPan(dx, dy) {                                  // a drag on the big map (canvas pixels)
  if (!mapView) return; const at = mapAt || { x: mapView.cx, z: mapView.cz };
  mapAt = { x: at.x - dx / mapView.s, z: at.z - dy / mapView.s };
}
function markNamed(name) {                                 // from the map's list: the nearest of that name, shown in the middle
  const at = ride ? ride.live.g.position : H.pos, front = SPIRAL && namedFront(SPIRAL, name, at.x, at.z);
  if (front) { setMark(front.x, front.z, front); mapAt = { x: front.x, z: front.z }; }
}
// the landing: cut to the door, wait for the street round it to be built, then stand him on a free spot in front of it
let LANDING = null;                                        // { front, t, settled }
function goMark() { if (MARK) teleportTo(MARK.front); }
function teleportTo(front) {
  if (paused) return; if (ui.mapOpen) ui.map(false); MARK = null; ui.marked(null);
  const [ax, az] = front.at, [ox, oz] = front.o;
  world.teleport(ax + ox * 2.4, az + oz * 2.4, faceDoor(front)); H.unstick = 0; H.speed = 0; H.vy = 0; H.yaw = faceDoor(front) + Math.PI; hero.rotation.y = H.yaw;
  LANDING = { front, t: 0, settled: 0 }; ui.veil(`to ${front.name}`);
}
// a body fits there, out of doors, on dry solid ground; clear: nothing at chest height between it and the door
function landFree(front, x, z, clear) {
  const y = feetAt(x, z); if (y < SEA_Y + 0.3 || !bodyFree(S3, x, z, y)) return false;
  if (collide(new THREE.Vector3(x, 0, z), 0.35, solidsNear(x, z)) || vehiclesNear(x, z, 1.5).some(o => collideTurned(new THREE.Vector3(x, 0, z), 0.35, o))) return false;
  const up = S3.down(x, z, y + 2.4, y + 0.3, 0); if (up && up.n[1] > 0.7 && S3.pushFlat(x, z, y + 0.05, y + 0.2, 0.05, _push)) return false;   // not inside a floor slab
  for (const S of SITES) { if (!S.box) continue; S.anchor.updateWorldMatrix(true, false); const p = _v.set(x, y + 0.5, z).applyMatrix4(_wm.copy(S.anchor.matrixWorld).invert()), b = S.box;
    if (p.x > b[0] && p.x < b[3] && p.z > b[2] && p.z < b[5] && (p.z < b[5] - 0.9)) return false; }      // not under its roof (the front's porch edge is fine)
  if (clear) { const [ax, az] = front.at, [ox, oz] = front.o, dx = ax + ox * 0.6 - x, dz = az + oz * 0.6 - z, d = Math.hypot(dx, dz);
    if (d > 0.3 && S3.ray({ x, y: y + 1.1, z }, { x: dx / d, y: 0, z: dz / d }, d)) return false; }
  return true;
}
function feetAt(x, z) { const g0 = groundAt(WORLD, x, z), top = S3.down(x, z, g0 + UNSTICK_UP, g0 - 0.3, 0); return top && top.n[1] >= WALK_NY ? Math.max(g0, top.y) : g0; }
function landTick(dt) {
  if (!LANDING) return;
  const L = LANDING; L.t += dt; H.speed = 0; H.vy = 0;
  const near = [...chunks.values()].some(c => c.building && Math.hypot(c.p.x - H.pos.x, c.p.z - H.pos.z) < PX * 1.5);
  L.settled = near ? 0 : L.settled + 1;
  if (L.t < 8 && L.settled < 8) return;                    // the street still going up (8 s at most)
  if (L.front.lot) L.front = SPIRAL.lotFront(L.front.lot) || L.front;      // its own door, now it is built
  const spot = landingSpot(L.front, (x, z, clear) => landFree(L.front, x, z, clear));
  if (spot) { const y = feetAt(spot.x, spot.z), face = faceDoor(L.front);
    H.pos.set(spot.x, y, spot.z); H.onGround = true; H.yaw = face + Math.PI; hero.rotation.y = H.yaw; cam.yaw = face; cam.target.set(spot.x, y + 1.4, spot.z); camRig.cut(); }
  else rescue();
  world.landed = { name: L.front.name, kind: L.front.kind, at: L.front.at, o: L.front.o, spot, t: +L.t.toFixed(2) };
  LANDING = null; ui.veil(null); say(`${L.front.name[0].toUpperCase()}${L.front.name.slice(1)}.`);
}
// at a place he can walk into that is shut: its name and when it opens; at a home: that it is a home
const WALKIN_ID = new Map(WALKIN.map(f => [f.name === 'town hall' ? 'townhall' : `fac:${f.name}:${Math.round(f.x)},${Math.round(f.z)}`, f]));
// START_HERE step 3: a shop the agents founded is a walk-in too, once its chunk is built (towngen.js LOT_SITES). Its
// hours are its trade's (hours.js: grocer, clinic); its name the one on its front
const LOT_F = new Map();
function walkinOf(id) {
  const f = WALKIN_ID.get(id); if (f) return f;
  const q = LOT_SITES.get(id); if (!q) return null;
  let g = LOT_F.get(id); if (!g) LOT_F.set(id, g = { id, type: q.L.use, name: q.sh.plan.name, x: q.at[0], z: q.at[1], lot: true });
  return g;
}
// the keeper: stands at the counter while the inside is loaded and the shop is open
// step 16: the postman and the paper carrier (agents/rounds.js), each walking the day's round on the streets near him;
// a walker is drawn only within sight, where the round puts them at this hour
const ROUNDERS = new Map();
// 34 W4 (play -> politics): at a place the ward keeps on its rate (a public toilet, a waste point, a ward park), he
// reads on its board what it costs each head a year and what the council took in and is owed this year (council.js,
// from the purses' own days in together.js). Once a day a place, within the distance of a board's reading
const RATE = { readM: 8, said: new Map(), t: 0 };
// the town plan's frame: the plan's z is the world's less SPIRAL.dz (towngen.js puts every lot at z + dz). The agents
// (strays, rounds, the plan's lots) speak in the plan's frame; he and the meshes in the world's
const DZ = SPIRAL?.dz || 0, hpz = () => H.pos.z - DZ;
// the picture house's own board by its street door: this week's title and the price, the words its counter card gives
const FILMS = new Map();
function filmBoards() {
  for (const s of PUBLIC_SITES.values()) {
    if (s.f.name !== 'cinema') continue;
    const near = Math.hypot(s.at[0] - H.pos.x, s.at[1] - H.pos.z) < 90, old = FILMS.get(s.id);
    const show = near && showAt(TOWN, 'cinema', s.f.x, s.f.z - DZ, day), key = show ? show.title + '|' + show.fee : '';
    if (old?.key === key) continue;
    if (old) { scene.remove(old.m); old.m.geometry.dispose(); old.m.material.map?.dispose(); old.m.material.dispose(); FILMS.delete(s.id); }
    if (!show) continue;
    const m = board([['en', 'NOW SHOWING'], ['en', show.title], ['en', show.fee > 0 ? `Ticket ${money(Math.max(1, Math.round(show.fee)))}` : 'Free']], { look: 'private', w: 1.28, h: 0.94, px: 256 });
    const lx = (s.b.x0 + s.b.x1) / 2 + 3.25, lz = s.b.z1 + 0.52, c = Math.cos(s.ry), n = Math.sin(s.ry);   // on the front window, clear of the pier
    m.position.set(s.at[0] + lx * c + lz * n, 1.85, s.at[1] - lx * n + lz * c); m.rotation.y = s.ry;
    scene.add(m); FILMS.set(s.id, { key, m });
  }
}
// 35 A (mind -> money): once a day each town person's mind takes in what their household's year is short (temper.js
// econOf): it raises their stress and, past the rest of the spending, their hunger; their thoughts and mood follow
let econDayDone = -1;
function econDay() {
  if (econDayDone === day) return; econDayDone = day;
  audio.programme?.(programmeOn(TOWN, day % 365).list);                                     // 35 A (media -> room): the radio's day
  townLife?.setWary?.(waryRoads(TOWN, day));
  fineDay.clear();
  saveMarks();                                                                                 // 35 physics r2: once a day                                                 // 35 physics Life: drivers go carefully past a fresh crash
  const n = Math.min(mindLOD.count, TOWN.people.length);
  for (let i = 0; i < n; i++) { const e = econOf(TOWN, householdOf(TOWN, TOWN.people[i])); if (e) mindLOD.setEcon(i, e); }
}
function rateNotice() {
  const W = TOWN._plan; if (!W || performance.now() - RATE.t < 1000) return; RATE.t = performance.now();
  for (const L of W.plan.lots) {
    if (!L.founded || !(keepOf(L.use) > 0) || Math.hypot(L.x - H.pos.x, L.z - hpz()) > RATE.readM || RATE.said.get(L) === day) continue;
    RATE.said.set(L, day);
    const r = wardRates(TOWN).get(L.ward), c = townRest(TOWN).council?.wards.get(L.ward);
    if (!r) return;
    const legit = c ? ` ${Math.round(100 * c.legit)}% of days paid in full.` : '';
    const why = keptWhy(TOWN, L.ward, day % 365, L.use);   // W4b; 35 A: off sick, rained off, the money gone on mending the street
    if (why === 'sick') return say(`Shut today: the ${L.use}'s hand is off sick.`);
    if (why === 'rain') return say(`Shut today: too wet to work, the ${L.use}'s hand is rained off.`);
    if (why === 'mend') return say(`Shut today. Ward ${L.ward} spent part of its keep mending the street after a crash.`);
    if (why) return say(`Shut today. Ward ${L.ward}'s rate came in ${Math.round(100 * fundedShare(TOWN, L.ward))}% last year, so its ${L.use} is kept ${Math.round(100 * keptShare(TOWN, L.ward, L.use))}% of days.`);
    return say(`Ward ${L.ward} keeps this ${L.use}: ${money(Math.round(r.perHead))} a head a year, ${money(Math.round(r.keep / r.pop))} for its ${r.places} place${r.places > 1 ? 's' : ''} and ${money(Math.round(r.town / r.pop))} for the council office.${c ? ` This year ${money(Math.round(c.collected))} in, ${money(Math.round(c.owed))} owed.` : ''}${legit}`);
  }
  // 35 E: the street phone at a booth the ward keeps (founded.js BOOTHS): on a day the rate leaves unkept its line is
  // cut (together.js ringFirst finds no tone), and he hears it when he lifts it
  for (const b of W.plan.booths || []) {
    if (b.year > TOWN.year || Math.hypot(b.x - H.pos.x, b.z - hpz()) > RATE.readM || RATE.said.get(b) === day) continue;
    RATE.said.set(b, day);
    if (!keptOn(TOWN, b.ward, day % 365, 'booth')) return say(`No tone: the line is cut today. Ward ${b.ward}'s rate came in ${Math.round(100 * fundedShare(TOWN, b.ward))}% last year, so its phone is kept that share of days.`);
  }
}
// 34 W6 (animals): the town's free-roaming dogs within sight (agents/strays.js). Each is where its own hour put it: about
// its grocer while there is food, lying up in the shade, curled up out of the rain. Its body: a low box dog, coat from
// its id; standing while out at the food, lying down otherwise. Moves to its spot at a dog's trot.
// 35 Animals: the dog's body. A medium street dog of STRAY.kg: about 0.5 m at the shoulder, 0.7 m nose to rump, with a
// deep chest, a tapered waist, a neck and a head with a snout, pricked ears and a tail; legs in two joints, the hind ones
// bent at the hock. Built from a few shared shapes per coat. keep: how close he can stand to one (his half-width and
// its); pet: how close to reach down to one; guard: how close to a dog at its food before it warns him off; hear: m
const DOGS = new Map(), DOG = { sight: 60, trot: 2.5, run: 8, touch: 0.7, clear: 8, keep: 0.55, pet: 1.3, guard: 2.5, hear: 25, body: 0.45, ward: 6 };
const DOG_COATS = ['#B08A5A', '#8A6A44', '#3A332C', '#D8C4A0', '#6E5B48'];
// the shape, in metres in its own frame (+z its nose, ground at 0): hip and shoulder joint height, leg lengths, where
// the four legs hang, where the head and tail join
const DOG_BODY = { hip: 0.4, upper: 0.2, shin: 0.195, legX: 0.07, legZ: 0.2, head: [0, 0.6, 0.37], neck: [0, 0.45, 0.22], tail: [0, 0.47, -0.3], lie: -0.3, stride: 0.9 };
const DOG_GEO = (() => {
  const ell = (rx, ry, rz) => new THREE.SphereGeometry(1, 12, 8).scale(rx, ry, rz), B = DOG_BODY;
  return {
    torso: ell(0.12, 0.12, 0.3), chest: ell(0.12, 0.14, 0.14), rump: ell(0.11, 0.11, 0.11),
    neck: new THREE.CylinderGeometry(0.055, 0.075, 0.24, 8), skull: ell(0.08, 0.075, 0.095),
    snout: new THREE.CylinderGeometry(0.03, 0.048, 0.12, 8).rotateX(Math.PI / 2), nose: ell(0.022, 0.018, 0.018), eye: ell(0.012, 0.012, 0.01),
    ear: new THREE.ConeGeometry(0.032, 0.08, 4), tail: new THREE.CylinderGeometry(0.022, 0.008, 0.28, 6).translate(0, 0.14, 0),
    upper: new THREE.CylinderGeometry(0.034, 0.026, B.upper, 6).translate(0, -B.upper / 2, 0),
    shin: new THREE.CylinderGeometry(0.024, 0.02, B.shin, 6).translate(0, -B.shin / 2, 0), paw: ell(0.03, 0.018, 0.04).translate(0, -B.shin, 0.012),
  };
})();
// in the world's own toon look (world/parts.js tmat, shared by coat) with its ink line, the hull of each shape made once
const DOG_DARK = tmat('#16120F'), DOG_HULL = new Map(), DOG_INK = 0.006, DOG_REACH = 1;   // m round where it stands: nose to tail and a raised head
function makeDog(id) {
  const g = new THREE.Group(), trunk = new THREE.Group(), m = tmat(DOG_COATS[id % DOG_COATS.length]), B = DOG_BODY;
  g.userData.reach = DOG_REACH;                                      // world/cull.js: out of view, its parts are not walked at all; far off, its eyes and ink drop as specks
  const part = (geo, x, y, z, to = trunk, mat = m) => {
    const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); to.add(o);
    if (mat === m) addInk(o, DOG_INK, { hull: DOG_HULL.get(geo) || DOG_HULL.set(geo, hullGeometry(geo)).get(geo) });
    return o;
  };
  const pivot = (x, y, z, to = trunk) => { const o = new THREE.Group(); o.position.set(x, y, z); to.add(o); return o; };
  g.add(trunk);
  // rigid shapes on one joint are drawn as one mesh (shared per joint across dogs), so a dog is 14 meshes, not 24
  const one = (key, items) => DOG_GEO[key] ||= mergeGeometries(items.map(([geo, x, y, z, rx = 0]) => geo.clone().rotateX(rx).translate(x, y, z)), false);
  const HN = [0, (B.head[1] - B.neck[1]) / 2, (B.head[2] - B.neck[2]) / 2], HS = [0, B.head[1] - B.neck[1], B.head[2] - B.neck[2]];
  part(one('trunkAll', [[DOG_GEO.torso, 0, 0.42, -0.02], [DOG_GEO.chest, 0, 0.41, 0.17], [DOG_GEO.rump, 0, 0.43, -0.22]]), 0, 0, 0);
  // the neck swings from the shoulders, so the nose reaches the ground at the food
  const head = pivot(...B.neck), skull = pivot(...HS, head);
  part(one('headAll', [[DOG_GEO.neck, ...HN, 0.75], [DOG_GEO.skull, HS[0], HS[1] + 0.02, HS[2] + 0.02], [DOG_GEO.snout, HS[0], HS[1] - 0.01, HS[2] + 0.13]]), 0, 0, 0, head);
  part(one('darkAll', [[DOG_GEO.nose, 0, 0.005, 0.195], [DOG_GEO.eye, -0.04, 0.035, 0.09], [DOG_GEO.eye, 0.04, 0.035, 0.09]]), 0, 0, 0, skull, DOG_DARK);
  const ears = [-1, 1].map(s => { const e = part(DOG_GEO.ear, s * 0.045, 0.09, -0.01, skull); e.rotation.z = -s * 0.25; return e; });
  const tail = pivot(...B.tail); part(DOG_GEO.tail, 0, 0, 0, tail);
  const shinPaw = one('shinPaw', [[DOG_GEO.shin, 0, 0, 0], [DOG_GEO.paw, 0, 0, 0]]);
  // front left, front right, hind left, hind right; the trot moves them in diagonal pairs (FL with HR)
  const legs = [[-1, 1, 0], [1, 1, Math.PI], [-1, -1, Math.PI], [1, -1, 0]].map(([sx, sz, off]) => {
    const hip = pivot(sx * B.legX, B.hip, sz * B.legZ); part(DOG_GEO.upper, 0, 0, 0, hip);
    const knee = pivot(0, -B.upper, 0, hip); part(shinPaw, 0, 0, 0, knee);
    return { hip, knee, front: sz > 0, off };
  });
  return { g, trunk, head, ears, tail, legs, x: 0, z: 0, ph: 0 };
}
// 35 Animals: how it holds itself. Standing at the food with its head down; lying up on its chest with the forelegs out
// and the hind ones folded; curled up out of the rain with its nose to its tail; on the move, a trot (Muybridge 1887:
// the trot moves the legs in diagonal pairs), the legs swinging further at a run. The tail and ears are its mood, from
// its own state: tucked and flat while it is frightened (strays.js dogFear), carried lower the hungrier it is, wagging
// while he is near and it is not afraid, harder when he has just petted or fed it
const DOG_POSE = { trot: 0.45, run: 0.75, wag: 14, near: 5 };
function poseDog(q, act) { q.act = act; }
function animDog(q, { moved, run, fear, hunger, nearHim, glad, t }) {
  const B = DOG_BODY, lie = !moved && q.act !== 'eat' && !q.gift, curl = lie && q.act === 'shelter';
  if (moved) q.ph += moved / B.stride * 2 * Math.PI;
  const A = run ? DOG_POSE.run : DOG_POSE.trot;
  q.trunk.position.y = lie ? B.lie : moved ? 0.012 * Math.sin(2 * q.ph) : 0;
  for (const L of q.legs) {
    if (lie) { L.hip.rotation.x = L.front ? -1.45 : -1.3; L.knee.rotation.x = L.front ? 0 : 2.5; continue; }
    const sw = moved ? Math.sin(q.ph + L.off) : 0, lift = moved ? Math.max(0, Math.cos(q.ph + L.off)) : 0;
    L.hip.rotation.x = (L.front ? 0 : -0.25) + A * sw; L.knee.rotation.x = (L.front ? 0 : 0.5) + A * 0.9 * lift;
  }
  q.head.rotation.set(q.act === 'eat' && !moved || q.gift ? 1.5 + 0.1 * Math.sin(t * 0.006) : moved ? (fear > 0.15 ? 0.25 : 0.1) : lie ? 0.15 : 0, curl ? 1.9 : 0, 0);
  for (const e of q.ears) e.rotation.x = fear > 0.15 ? -1.0 : 0;
  const wag = fear > 0.15 ? 0 : glad ? 0.7 : nearHim ? 0.45 * (1 - 0.5 * hunger) : 0;
  if (fear > 0.15) q.tail.rotation.set(-3.3, 0, 0);
  else if (curl) q.tail.rotation.set(-Math.PI / 2, 0, 1.2);
  else q.tail.rotation.set(lie ? -1.7 : -0.35 - 1.0 * hunger, 0, wag * Math.sin(t * 0.001 * DOG_POSE.wag));   // lying, it thumps it along the ground
}
// 34 W7 (money -> media): a chalk board out front of each founded grocer within sight, reading this year's prices
// from the economy (world/priceboard.js). Redrawn when the year turns; stands on the road side of the lot.
const BOARDS = new Map();
function priceBoards() {
  const W = TOWN._plan; if (!W?.E || inside) return;
  const now = new Set();
  for (const L of W.plan.lots) {
    if (!L.founded || L.use !== 'grocer' || L.era > TOWN.year) continue;
    if (Math.abs(L.x - H.pos.x) > DOG.sight || Math.abs(L.z - hpz()) > DOG.sight) continue;
    now.add(L); let b = BOARDS.get(L);
    if (b && b.year !== TOWN.year) { scene.remove(b.m); dropPriceBoard(b.m); b = null; }
    if (!b) {
      const m = priceBoard(TOWN, L); if (!m) continue;
      const w = frontWalk(W.plan.roads, L); if (!w) { dropPriceBoard(m); continue; }
      const x = w.x, z = w.z + DZ; m.position.set(x, groundAt(WORLD, x, z) + WALK_Y, z); m.rotation.y = w.ry + Math.PI / 2;   // 35 physical: an A-frame on the walk (frontage.js), its faces up and down the street
      scene.add(m); b = { m, year: TOWN.year }; BOARDS.set(L, b);
    }
  }
  for (const [L, b] of BOARDS) if (!now.has(L)) { scene.remove(b.m); dropPriceBoard(b.m); BOARDS.delete(L); }
}
// 34 W8 (media): the day's paper pinned up outside each post office within sight (agents/paper.js edition): what
// opened and shut, which kept places the rate leaves shut today, how much rate came in. Redrawn each new day.
const PAPERS = new Map();
const dropBoard = m => { scene.remove(m); m.geometry?.dispose?.(); m.material?.map?.dispose?.(); m.material?.dispose?.(); };
// 35 media r1: the board is a stand the width of two pages, pinned with the front page and the second (paper.js PAGE,
// a broadsheet front page each), its middle at eye height; the stand is a solid he walks round, and E beside it reads it
const STAND_MAT = toon('#5A5148');
const dropStand = g => { scene.remove(g); S3.remove(g.userData.key); g.traverse(o => { if (o.isMesh && o.material !== STAND_MAT) { o.geometry?.dispose?.(); o.material?.map?.dispose?.(); o.material?.dispose?.(); } }); };
const READ_REACH = 1.8;
function paperBoards() {
  if (!TOWN._plan || inside) return;
  const now = new Set(), dz = TOWN._dz || 0;
  for (const q of standsOf(TOWN)) {
    if (Math.abs(q.x - H.pos.x) > DOG.sight || Math.abs(q.z + dz - H.pos.z) > DOG.sight) continue;
    now.add(q.key); let b = PAPERS.get(q.key);
    if (b && b.day !== day) { dropStand(b.m); b = null; }
    if (!b) {
      const pages = pagesOf(edition(TOWN, day)); if (!pages.length) continue;
      const g = new THREE.Group(), S = PAGE.stand;
      const post = new THREE.Mesh(new THREE.BoxGeometry(S.w, S.h, S.d), STAND_MAT); post.position.set(0, S.h / 2, -S.d / 2 - 0.005); g.add(post);
      pages.forEach((lines, i) => { const m = board(lines, { look: 'newsprint', w: PAGE.w, h: PAGE.h, px: 64 * lines.length }); m.position.set((i - (pages.length - 1) / 2) * (PAGE.w + 0.03), PAGE.eye, 0); g.add(m); });
      g.boxes = [0, S.h / 2, -S.d / 2, S.w / 2, 0, 0, 0, S.h / 2, 0, 0, 0, S.d / 2 + 0.02, 0];
      const x = q.x, z = q.z + dz; g.position.set(x, groundAt(WORLD, x, z) + WALK_Y, z); g.rotation.y = q.ry;
      g.userData.key = q.key; scene.add(g); S3.add(q.key, g);
      b = { m: g, day, x, z }; PAPERS.set(q.key, b);
    }
  }
  // 35 politics r2: the council's notice board, on the same stand, redrawn each day
  for (const q of councilStands(TOWN)) {
    if (Math.abs(q.x - H.pos.x) > DOG.sight || Math.abs(q.z + dz - H.pos.z) > DOG.sight) continue;
    now.add(q.key); let b = PAPERS.get(q.key);
    if (b && b.day !== day) { dropStand(b.m); b = null; }
    if (!b) {
      const lines = noticeLines(TOWN, day); if (!lines.length) continue;
      const g = new THREE.Group(), S = PAGE.stand;
      const post = new THREE.Mesh(new THREE.BoxGeometry(S.w / 2, S.h, S.d), STAND_MAT); post.position.set(0, S.h / 2, -S.d / 2 - 0.005); g.add(post);
      const m = board(lines, { look: 'newsprint', w: PAGE.w, h: PAGE.h, px: 64 * lines.length }); m.position.set(0, PAGE.eye, 0); g.add(m);
      g.boxes = [0, S.h / 2, -S.d / 2, S.w / 4, 0, 0, 0, S.h / 2, 0, 0, 0, S.d / 2 + 0.02, 0];
      const x = q.x, z = q.z + dz; g.position.set(x, groundAt(WORLD, x, z) + WALK_Y, z); g.rotation.y = q.ry;
      g.userData.key = q.key; scene.add(g); S3.add(q.key, g);
      b = { m: g, day, x, z, council: true }; PAPERS.set(q.key, b);
    }
  }
  for (const [k, b] of PAPERS) if (!now.has(k)) { dropStand(b.m); PAPERS.delete(k); }
}
// the stand he is beside, if any
function nearPaper() { for (const b of PAPERS.values()) if (Math.hypot(b.x - H.pos.x, b.z - H.pos.z) < READ_REACH) return b; return null; }
// read the paper: off the stand today's, out of the satchel the one he bought (the day it was bought)
let PAPER_DAY = null; try { PAPER_DAY = JSON.parse(localStorage.getItem('n1m21n.world.paper.v1') || 'null')?.day ?? null; } catch { /* private mode */ }
function readNow(bought) {
  const r = readPaper(TOWN, bought ? PAPER_DAY ?? day : day, day);
  if (!r) { say('There is no paper in this town yet.'); return; }
  ui.read({ lines: r.lines, note: bought ? r.note : 'pinned up at the post office' });
}
let dogT = 0, gameMs = 0;
// where a frightened dog runs: straight away from him, or the nearest turn off that line that is open ground (not a
// wall, a parked car or a stall: FALLKIT.free), re-picked every half second while it runs
const FLEE_TURNS = [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8];
function fleeTo(q, hx, hz, hd) {
  const a0 = Math.atan2(hx, hz);
  for (const da of FLEE_TURNS) { const x = H.pos.x + Math.sin(a0 + da) * DOG.clear, z = H.pos.z + Math.cos(a0 + da) * DOG.clear; if (FALLKIT.free(x, z)) return [x, z]; }
  return [q.x, q.z];   // hemmed in: it stands its ground
}
// 35 Animals (Sound): a dog's voice, heard falling off with distance (1/r, from 2 m) out to DOG.hear. A yelp when it is
// knocked; a growl, then a bark, when he comes too close to it at its food; each dog at most once in BARK.gap seconds
const BARK = { gap: 6, ref: 2, answer: 0.8 };
function dogSay(q, kind, dist, t) {
  // a huff (brushed past by a walker or another dog) keeps its own gap: it never stops the growl or bark that warns him off
  const gap = kind === 'huff' ? 'huffT' : 'saidT';
  if (dist > DOG.hear || q[gap] > t - BARK.gap * 1000) return; q[gap] = t;
  audio.fx('dog', { at: { x: q.x, y: H.pos.y, z: q.z }, kind, gain: Math.min(1, BARK.ref / Math.max(BARK.ref, dist)) });
  world.dogSaid = { kind, at: +(t / 1000).toFixed(1), id: q.d.id };
  (world.dogLog ||= []).push(world.dogSaid); if (world.dogLog.length > 40) world.dogLog.shift();
  // a bark carries: dogs that hear it (DOG.hear) and have not spoken lately answer, a beat later, and theirs carry on
  if (kind === 'bark') for (const o of DOGS.values()) if (o !== q && !o.answerAt && !(o.saidT > t - BARK.gap * 1000) && Math.hypot(o.x - q.x, o.z - q.z) < DOG.hear) o.answerAt = t + BARK.answer * 1000;
}
// Collision (research/open-world/systems/collision.md): the street walkers, the cars, the dogs and him in one body
// space near him, held apart once a frame: a pair that overlaps is parted by the other's share of their masses (a dog
// gives to a man, a man to a car), anything left in a wall or a solid is pushed out, and a pair that has just met plays
// its contact (a walk into someone is a brush: a glance and a sway; faster, the stumble the contact band picks).
// ?part=0 turns it off (A/B)
const PART_ON = Q.get('part') !== '0', PART_SEEN = new Set(), PART_STATS = { parted: 0, walled: 0, contacts: 0, frames: 0, greet: 0, heard: 0 }, _so = { x: 0, z: 0 };
function bodiesNear(x, z, r) {
  const B = [];
  if (townLife && !inside) {
    for (const b of townLife.people(x, z, r)) if (!b.part) B.push({ sys: 'street', uid: 's' + b.T.k + ':' + b.n.seed, id: b.n.seed, kind: 'person', x: b.x, z: b.z, r: b.r, vx: b.vx, vz: b.vz,
      fixed: b.down || b.n.kind === 'sit', ref: b });
    for (const c of townLife.bodies(x, z, r)) B.push({ sys: 'traffic', uid: 'v' + c.c.id, id: c.c.id, kind: c.kind, x: c.x, z: c.z, hl: c.len / 2, hw: c.wid / 2, ry: c.ry,
      vx: Math.sin(c.ry) * c.v, vz: Math.cos(c.ry) * c.v, fixed: true, ref: c });
  }
  for (const q of DOGS.values()) if (q.at && Math.abs(q.x - x) < r && Math.abs(q.z - z) < r) B.push({ sys: 'dogs', uid: 'd' + q.d.id, id: q.d.id, kind: 'dog', x: q.x, z: q.z, y: q.y, r: DOG.body / 2, vx: 0, vz: 0, ref: q });
  if (!inside) for (const q of placedBodies(x, z, r)) B.push({ sys: 'placed', uid: 'p' + Math.round(q.x * 10) + ',' + Math.round(q.z * 10), id: 'p', kind: 'person', x: q.x, z: q.z, y: q.y, r: q.r, vx: 0, vz: 0, fixed: true, ref: q });   // plan 37 A3: crowds, visitors, yard hands stand in the same list
  if (!inside && !ride && !H.swim) B.push({ sys: 'hero', uid: 'h', id: 'h', kind: 'person', x: H.pos.x, z: H.pos.z, y: H.pos.y, r: BODY_R, vx: Math.sin(H.yaw) * (H.speed || 0), vz: Math.cos(H.yaw) * (H.speed || 0), fixed: true, ref: H });   // his pace: the others see him coming
  return B;
}
// a body inside a solid (a wall, a stall, a parked scooter): the sideways push out, between a step over the ground and its head
const solidOut = (b, o) => { const feet = b.y ?? groundAt(WORLD, b.x, b.z); return !!S3.pushFlat(b.x, b.z, feet + STEP_UP, feet + (b.kind === 'dog' ? DOG_BODY.hip + 0.15 : HEAD_Y), b.r * 0.8, o); };
// two who know each other and pass within speaking distance stop for a word (Society): once a meeting, the longer the
// closer the tie (contact.js meetSecs). They need not touch: the sidestep below keeps most people from ever brushing
const NOD = { reach: 2.2 }, NODDED = new Set();
const knows = (pa, pb) => Math.max(tieOf(TOWN, pa, pb), mindLOD.tieWith(pa % mindLOD.count, pb % mindLOD.count));
function nodPassing(B) {
  const S = B.filter(b => b.sys === 'street' && !b.fixed && b.ref.n.pid != null), near = new Set();
  for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) {
    const a = S[i], b = S[j];
    if (Math.hypot(a.x - b.x, a.z - b.z) > NOD.reach || a.ref.n.mate === b.ref.n.seed) continue;   // out together already: no greeting
    PART_STATS.passes = (PART_STATS.passes || 0) + 1;
    const k = a.uid < b.uid ? a.uid + b.uid : b.uid + a.uid; near.add(k);
    if (NODDED.has(k)) continue;
    NODDED.add(k); PART_STATS.met = (PART_STATS.met || 0) + 1;
    const w = knows(a.ref.n.pid, b.ref.n.pid);
    if (w > 0 && townLife.greet(a.ref, b.x, b.z, meetSecs(w)) && townLife.greet(b.ref, a.x, a.z, meetSecs(w))) PART_STATS.nod = (PART_STATS.nod || 0) + 1;
  }
  for (const k of NODDED) if (!near.has(k)) NODDED.delete(k);
}
// two out together are heard talking when he is near them (Bonds), the closer the louder; the nearest pair only, with a
// breath between turns as long as they are outgoing is short
const CHAT = { hear: 7, rest: 4 };
let chatT = 0;
function chatHeard(B, dt) {
  if ((chatT -= dt) > 0) return;
  let best = null, near = CHAT.hear;
  for (const b of B) { if (b.sys !== 'street' || !b.ref.n.with) continue; const d = Math.hypot(b.x - H.pos.x, b.z - H.pos.z); if (d < near) { near = d; best = b; } }
  if (!best) return;
  const q = TOWN.people[best.ref.n.pid];
  audio.fx('murmur', { at: { x: best.x, y: H.pos.y, z: best.z }, gain: 1 - near / CHAT.hear, f: best.ref.n.fem ? 220 : 150 });
  chatT = CHAT.rest * (1.5 - (q?.traits.soc ?? 0.5));
}
// a house with its goers in it is heard from its door and inside (Entertainment): the film at a cinema, balls and voices
// at a sports hall, louder the nearer and the fuller; an empty house is silent
const HOUSE = { hear: 30, every: 3, full: 400 };
let houseT = 0;
function houseHeard(dt) {
  if ((houseT -= dt) > 0 || !TOWN._plan) return;
  houseT = HOUSE.every;
  const x = H.pos.x, z = H.pos.z - (SPIRAL?.dz || 0);
  for (const { f } of townRest(TOWN).venues) {
    if (!/cinema|indoor hall/.test(f.name)) continue;
    const d = Math.hypot(f.x - x, f.z - z); if (d > HOUSE.hear) continue;
    const g = goersAt(TOWN, f, day, hour, whereAt), n = g.sample.length + g.more;
    if (n) audio.fx('house', { at: { x: f.x, y: H.pos.y, z: f.z + (SPIRAL?.dz || 0) }, film: f.name === 'cinema', gain: (1 - d / HOUSE.hear) * Math.min(1, 0.4 + n / HOUSE.full) });
    return;
  }
}
function holdApart(dt) {
  if (inside) return;
  const B = bodiesNear(H.pos.x, H.pos.z, DOG.sight);   // all that is drawn: dogs show out to DOG.sight, the streets stream nearer
  nodPassing(B);
  chatHeard(B, dt);
  // first they see each other coming (bodyspace.js avoid): a sidestep begun early, across streets and round cars and
  // dogs and him; two on one street are pedestrians.js's own (it steers those)
  for (const [b, m] of avoid(B, dt, (a, o) => a.sys === 'street' && o.sys === 'street' && a.ref.T === o.ref.T)) {
    if (b.sys === 'street') townLife.nudge(b.ref, m.dx, m.dz); else if (b.sys === 'dogs') { const q = b.ref; q.x += m.dx; q.z += m.dz; }
    b.x += m.dx; b.z += m.dz; PART_STATS.steered = (PART_STATS.steered || 0) + 1;
  }
  const R = part(B, { solidOut, seen: PART_SEEN, kin: (a, b) => { if (a.sys !== 'street' || b.sys !== 'street') return null; const pa = TOWN.people[a.ref.n?.pid ?? a.ref.pid], pb = TOWN.people[b.ref.n?.pid ?? b.ref.pid]; return tieBetween(TOWN, pa, pb); } });
  for (const [b, m] of R.moves) {
    if (b.sys === 'street') townLife.nudge(b.ref, m.dx, m.dz);
    else if (b.sys === 'dogs') { const q = b.ref; q.x += m.dx; q.z += m.dz; q.g.position.x = q.x; q.g.position.z = q.z; }
  }
  for (const c of R.contacts) {
    const { a, b } = c, band = a.hl || b.hl ? bandOf(c.close) : bandPeople(c.close), d = Math.hypot((a.x + b.x) / 2 - H.pos.x, (a.z + b.z) / 2 - H.pos.z);
    if (a.sys === 'hero' || b.sys === 'hero') continue;                    // him: his own contact code (personContact, carPeople) and its sounds
    // two who know each other: a word, not a stagger (contact.js tieOf: the town's ties); strangers feel the knock
    const pa = a.ref?.n?.pid, pb = b.ref?.n?.pid;   // and a face met in the town's day (lod.js tieWith): known by meeting, not only by kin or roof
    const w = a.sys === 'street' && b.sys === 'street' && pa != null && pb != null ? knows(pa, pb) : 0;
    if (a.sys === 'street' && b.sys === 'street') { PART_STATS.ss = (PART_STATS.ss || 0) + 1; if (pa != null && pb != null) PART_STATS.named = (PART_STATS.named || 0) + 1; if (w > 0) { PART_STATS.known = (PART_STATS.known || 0) + 1; if (band !== 'brush') PART_STATS.knownHard = (PART_STATS.knownHard || 0) + 1; } }
    if (w > 0 && band === 'brush' && townLife.greet(a.ref, b.x, b.z, meetSecs(w)) && townLife.greet(b.ref, a.x, a.z, meetSecs(w))) { PART_STATS.greet++; continue; }
    for (const [me, o, sg] of [[a, b, -1], [b, a, 1]]) {
      if (me.sys !== 'street') continue;
      const share = o.fixed ? 1 : o.m / (me.m + o.m), dv = Math.max(c.close * share, 0.25);   // a glance at least
      townLife.shove(me.ref, sg * c.nx * dv, sg * c.nz * dv, band, o.x, o.z);
      if (o.hl) knockBill(TOWN, band, me.ref, ((String(me.uid).length * 2654435761 + Math.round(me.x * 7)) >>> 0) / 2 ** 32);   // a car hit them: their household pays the repair
    }
    // heard: a body's knock and cloth, louder the harder and the nearer (audio.js impact); a dog trodden on yelps
    const g = Math.min(1, BARK.ref / Math.max(BARK.ref, d));
    if (d < DOG.hear && band !== 'brush') audio.fx('bump', { band, mat: a.hl || b.hl ? 'metal' : 'body', gain: g });
    const dog = a.sys === 'dogs' ? a : b.sys === 'dogs' ? b : null;
    if (dog) dogSay(dog.ref, band === 'brush' ? 'huff' : 'yelp', d, gameMs);   // brushed past: a huff; knocked: a yelp
    PART_STATS.heard++;
  }
  PART_STATS.parted += R.parted; PART_STATS.walled += R.walled; PART_STATS.contacts += R.contacts.length; PART_STATS.frames++;
}
// where a dog means to be, moved to the nearest clear ground when the town put it inside a solid (a stall, a wall's
// footing, a parked scooter): rings a body wide out to DOG.clear, the first clear point wins (agents/strays.js does
// not know the drawn solids; the world does)
const inCar = (L, x, z, r) => L.some(([cx, cz, ry, len, wid]) => { const s = Math.sin(ry), c = Math.cos(ry), dx = x - cx, dz = z - cz; return Math.abs(dx * s + dz * c) < len / 2 + r && Math.abs(dx * c - dz * s) < wid / 2 + r; });
const carsRound = (x, z, r) => parkedCars(x - r - CAR_REACH, z - r - CAR_REACH, x + r + CAR_REACH, z + r + CAR_REACH);
function dogClear(x, z) {
  const P = carsRound(x, z, DOG.clear);
  const free = (a, b) => { const g = groundAt(WORLD, a, b); return !inCar(P, a, b, DOG.body * 0.5) && !S3.pushFlat(a, b, g + STEP_UP, g + DOG_BODY.hip + 0.15, DOG.body * 0.5, _so); };
  if (free(x, z)) return [x, z];
  for (let rr = DOG.body; rr <= DOG.clear; rr += DOG.body) for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283, px = x + Math.cos(a) * rr, pz = z + Math.sin(a) * rr; if (free(px, pz)) return [px, pz]; }
  return [x, z];
}
// the town's dogs by square of ground (a sight across), built once for the year's list, so a frame looks at the ones
// round him and the ones already out, not at every dog in the town
const DOG_GRID = new WeakMap();
function dogsRound(list) {
  let G = DOG_GRID.get(list);
  if (!G) {
    G = { cells: new Map(), ids: new Map() };
    const put = (d, x, z) => { if (x == null) return; const k = `${Math.floor(x / DOG.sight)},${Math.floor(z / DOG.sight)}`; (G.cells.get(k) || G.cells.set(k, []).get(k)).push(d); };
    for (const d of list) { G.ids.set(d.id, d); put(d, d.x, d.z); put(d, d.ex, d.ez); }
    DOG_GRID.set(list, G);
  }
  const out = new Set(), cx = Math.floor(H.pos.x / DOG.sight), cz = Math.floor(hpz() / DOG.sight);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const d of G.cells.get(`${cx + i},${cz + j}`) || []) out.add(d);
  for (const id of DOGS.keys()) { const d = G.ids.get(id); if (d) out.add(d); }
  return [...out].sort((a, b) => a.id - b.id);
}
function strayDogs() {
  if (!TOWN._plan || inside) return;
  const t = gameMs, dt = Math.min(0.1, (t - (dogT || t)) / 1000); dogT = t;   // its clock is the game's (ms of play)
  const now = new Set(), hq = Math.floor(hour * 4) / 4, at = nowMin(); FEED.eat.clear();
  for (const d of dogsRound(strays(TOWN))) {
    // in sight if where it lies up, where it eats, or where it is now is (it walks between the two by the streets)
    let q = DOGS.get(d.id); const seen = (x, z) => x != null && Math.abs(x - H.pos.x) <= DOG.sight && Math.abs(z - hpz()) <= DOG.sight;
    if (!seen(d.x, d.z) && !seen(d.ex, d.ez) && !(q && seen(q.x, q.z - DZ))) continue;
    now.add(d.id);
    if (!q) { q = makeDog(d.id); DOGS.set(d.id, q); scene.add(q.g); const a = strayAt(TOWN, d, day % 365, hour, fedAgo(TOWN, d, at)); [q.x, q.z] = dogClear(a.x, a.z + DZ); }   // it comes into view where it is
    q.d = d;
    if (q.hq !== hq || q.day !== day) {
      q.hq = hq; q.day = day; q.at = strayAt(TOWN, d, day % 365, hour, fedAgo(TOWN, d, at)); { const [cx, cz] = dogClear(q.at.x, q.at.z + DZ); q.at = { ...q.at, x: cx, z: cz - DZ }; } poseDog(q, q.at.act);
      // a trip further than across its own walk goes by the streets (agents/reach.js walkPath), not through the houses
      const far = Math.hypot(q.at.x - q.x, q.at.z + DZ - q.z) > DOG.clear;
      q.path = far ? walkPath(TOWN, { x: q.x, z: q.z - DZ }, { x: q.at.x, z: q.at.z })?.slice(1).map(([x, z]) => [x, z + DZ]) : null;
    }
    if (q.gift && t > q.gift) q.gift = 0;
    if (q.at.act === 'eat') { const f = FEED.eat.get(d.site) || FEED.eat.set(d.site, []).get(d.site); f.push(q.at); }
    // run into: the knock at his speed, then it keeps clear of him while the fright lasts (agents/strays.js scare)
    let hx = q.x - H.pos.x, hz = q.z - H.pos.z, hd = Math.hypot(hx, hz) || 1;
    if (!ride && hd < DOG.touch && !(q.hitT > t - 1000) && Math.abs(H.speed || 0) > 0.3) { q.hitT = t; scare(TOWN, d, Math.abs(H.speed || 0), at); q.saidT = 0; dogSay(q, dogFear(TOWN, d, at) > 0.15 ? 'yelp' : 'growl', hd, t); }
    const fear = dogFear(TOWN, d, at), flee = fear > 0.15 && hd < DOG.clear;
    if (flee && (!q.ft || t > q.ftT)) { q.ft = fleeTo(q, hx, hz, hd); q.ftT = t + 500; } else if (!flee) q.ft = null;
    while (q.path?.length && Math.hypot(q.path[0][0] - q.x, q.path[0][1] - q.z) < 0.3) q.path.shift();
    const [tx, tz] = flee ? q.ft : q.gift ? [q.x, q.z] : q.path?.length ? q.path[0] : [q.at.x, q.at.z + DZ];
    q.fled = flee;
    // at its food it warns him off: a growl at DOG.guard, a bark if he keeps coming (not a dog he has just fed)
    // after dark a dog lying up keeps its street: it barks at him coming near unless it knows him (he has fed it this year
    // or petted it); others answer (dogSay)
    if (isNight && !flee && q.at.act !== 'eat' && hd < DOG.ward && fedAgo(TOWN, d, at) == null && !q.petT) dogSay(q, 'bark', hd, t);
    if (q.answerAt && t >= q.answerAt) { q.answerAt = 0; dogSay(q, 'bark', hd, t); }
    if (!flee && q.at.act === 'eat' && !q.gift && !ride) { if (hd < DOG.guard * 0.6) dogSay(q, 'bark', hd, t); else if (hd < DOG.guard) dogSay(q, 'growl', hd, t); }
    const dx = tx - q.x, dz = tz - q.z, dd = Math.hypot(dx, dz), step = dd > 0.05 ? Math.min(dd, (flee ? DOG.run : DOG.trot) * dt) : 0;
    if (step > 0) {                                                        // collision: a dog steers round a wall or a stall the way a walker inside does (occupancy STEER), keeping the side it picked
      let ux = dx / dd, uz = dz / dd; const g0 = q.y ?? groundAt(WORLD, q.x, q.z), P = carsRound(q.x, q.z, STEER.look), clear = (x, z) => !inCar(P, x, z, DOG.body * 0.4) && !S3.pushFlat(x, z, g0 + STEP_UP, g0 + DOG_BODY.hip + 0.15, DOG.body * 0.4, _so);
      if (!clear(q.x + ux * STEER.look, q.z + uz * STEER.look)) { const side = q.side || 1;
        for (const tr of STEER.turns) { const c = Math.cos(tr * side), sn = Math.sin(tr * side), vx = ux * c + uz * sn, vz = -ux * sn + uz * c; if (clear(q.x + vx * STEER.look, q.z + vz * STEER.look)) { ux = vx; uz = vz; if (tr < 0) q.side = -side; break; } } }
      else q.side ||= 1;
      q.x += ux * step; q.z += uz * step; q.g.rotation.y = Math.atan2(ux, uz); q.y = null; }
    else if (q.gift || q.petT > t - 3000) q.g.rotation.y = Math.atan2(-hx, -hz);   // it turns to him while he feeds or pets it
    if (!step && !(q.lookT > t)) { q.lookT = t + 1000; const [cx, cz] = dogClear(q.x, q.z);   // still, and a wall has since streamed in where it stands: it steps out, and that is its spot
      if (cx !== q.x || cz !== q.z) { q.x = cx; q.z = cz; q.y = null; q.at = { ...q.at, x: cx, z: cz - DZ }; q.path = null; } }
    if (q.y == null) q.y = KN.floorAt(q.x, q.z, groundAt(WORLD, q.x, q.z) + 0.5) ?? groundAt(WORLD, q.x, q.z);   // on the walk, not under it
    q.g.position.set(q.x, q.y, q.z);
    // its body is solid to him: he cannot walk through it (it is knocked first, above, if he comes at it fast)
    hx = q.x - H.pos.x; hz = q.z - H.pos.z; hd = Math.hypot(hx, hz) || 1;
    // dogs are bodies too: one never walks through another (DOG.body, a dog's girth); where they lie up is kept apart in
    // the sim (agents/strays.js), so this only parts dogs on the move
    for (const o of DOGS.values()) { if (o === q || !o.at) continue; const ox = q.x - o.x, oz = q.z - o.z, od = Math.hypot(ox, oz); if (od > 1e-3 && od < DOG.body) { const px = o.x + ox / od * DOG.body - q.x, pz = o.z + oz / od * DOG.body - q.z; q.x += px; q.z += pz; q.g.position.x = q.x; q.g.position.z = q.z; } }
    { const bx = q.x - H.pos.x, bz = q.z - H.pos.z, bd = Math.hypot(bx, bz);   // where it stands now, after any step aside
      if (!ride && !H.sit && bd > 1e-3 && bd < DOG.keep && Math.abs(H.pos.y - q.y) < 1) { H.pos.x = q.x - bx / bd * DOG.keep; H.pos.z = q.z - bz / bd * DOG.keep; } }
    animDog(q, { moved: step, run: flee, fear, hunger: q.gift ? 0 : q.at.hunger, nearHim: hd < DOG_POSE.near, glad: !!q.gift || q.petT > t - 3000, t });
  }
  for (const [id, q] of DOGS) if (!now.has(id)) { scene.remove(q.g); DOGS.delete(id); }
  feedSpots();
}
// 35 Animals (Interaction): a calm dog he is beside (not running from him, not at its food: a dog at its food warns
// him off instead). E pets it: it turns to him and wags. G gives it something to eat from the satchel, the most
// filling first (strays.js feed): it eats it there and is less hungry for the next day, as after a meal at the shop
const DOG_FOOD = ['sandwich', 'pastry', 'groceries'];
function nearDog() {
  let best = null, bd = DOG.pet;
  for (const q of DOGS.values()) { const d = Math.hypot(q.x - H.pos.x, q.z - H.pos.z); if (d < bd && !q.fled && (q.at?.act !== 'eat' || q.gift)) { bd = d; best = q; } }
  return best;
}
const dogFood = () => DOG_FOOD.find(id => satchel.have(id));
function petDog(q) { q.petT = gameMs; audio.fx('dog', { kind: 'huff', gain: 1 }); say('You scratch the dog behind the ears.'); world.dogPet = q.d.id; }
function feedDog(q) {
  const id = dogFood(); if (!id || !satchel.remove(id, 1)) return say('You have nothing it would eat.');
  feed(TOWN, q.d, nowMin()); q.hq = null; q.gift = gameMs + 6000; world.dogFed = q.d.id;
  say(`You put the ${id === 'groceries' ? 'bag of groceries' : id} down for the dog.`);
}
// 35 E (animals -> space, the counterpart): where a grocer's dogs are fed. While its dogs are out at the food
// (strayAt 'eat': the shop is open and going hungry costs them more than the sun or rain), the scraps lie where they
// gather: the middle of their eating spots, a dark patch on the ground. Gone when no dog of it is eating
const FEED = { eat: new Map(), spots: new Map(), r: 0.45 };
const feedMat = toon('#5A4A3A'), feedGeo = new THREE.CircleGeometry(1, 10);
function feedSpots() {
  for (const [site, at] of FEED.eat) {
    let m = FEED.spots.get(site);
    if (!m) { m = new THREE.Mesh(feedGeo, feedMat); m.rotation.x = -Math.PI / 2; m.scale.setScalar(FEED.r); scene.add(m); FEED.spots.set(site, m); }
    const x = at.reduce((a, p) => a + p.x, 0) / at.length, z = at.reduce((a, p) => a + p.z, 0) / at.length + DZ;
    m.position.set(x, groundAt(WORLD, x, z) + 0.02, z);
  }
  for (const [site, m] of FEED.spots) if (!FEED.eat.has(site)) { scene.remove(m); FEED.spots.delete(site); }
}
// 35 E (body -> space, the counterpart): the clinic's waiting bench. The people who see a doctor today (clinic.js
// seesDoctorOn) and whose clinic it is (clinicOf: the one their household knows, known.js) sit out front through the
// sitting they go to (sittingOn); a bench seats BENCH.seats, the rest stand by it. Counted once a day
const BENCH = { seats: 4, w: 2.0, max: 8 }, BENCHES = new Map(), WAITING = { day: -1, by: new Map() };
const benchMat = toon('#6B5A48');
function waitingAt(L) {
  if (WAITING.day !== day) { WAITING.day = day; WAITING.by.clear();
    for (const p of TOWN.people) { if (!isHere(p) || !(seesDoctorOn(TOWN, p.id, day % 365) || bittenOn(TOWN, p.id, day % 365) || caredOn(TOWN, p.id, day))) continue;   // 35 A: a dog bite's dose day too const c = clinicOf(TOWN, p); if (!c?.lot) continue;
      (WAITING.by.get(c.lot) || WAITING.by.set(c.lot, []).get(c.lot)).push(p); } }
  return WAITING.by.get(L) || [];
}
function clinicBenches() {
  const W = TOWN._plan; if (!W || inside || !crowdBase) return;
  const now = new Set();
  for (const L of W.plan.lots) {
    if (L.use !== 'clinic' || !L.founded || L.era > TOWN.year) continue;
    if (Math.abs(L.x - H.pos.x) > DOG.sight || Math.abs(L.z - hpz()) > DOG.sight) continue;
    now.add(L); let b = BENCHES.get(L);
    if (!b) {
      const w = frontWalk(W.plan.roads, L); if (!w) continue;
      const x = w.x, z = w.z + DZ, g = new THREE.Group();
      const seat = new THREE.Mesh(new THREE.BoxGeometry(BENCH.w, 0.06, 0.4), benchMat); seat.position.y = 0.45; g.add(seat);
      for (const u of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.45, 0.36), benchMat); leg.position.set(u * (BENCH.w / 2 - 0.1), 0.22, 0); g.add(leg); }
      g.position.set(x, groundAt(WORLD, x, z) + WALK_Y, z); g.rotation.y = w.ry; scene.add(g);
      b = { g, key: '', people: [] }; BENCHES.set(L, b);
    }
    // who is waiting now: today's sitting, and the hour inside it
    const s = sittingOn(TOWN, { x: L.x, z: L.z }, day % 365), on = s && hour >= s[0] && hour < s[1];
    const who = on ? waitingAt(L).slice(0, BENCH.max) : [], key = who.map(p => p.id).join(',');
    if (key === b.key) continue; b.key = key;
    for (const q of b.people) { b.g.remove(q.g); freePerson(q.g); } b.people = [];
    who.forEach((p, i) => {
      const q = makePerson(crowdBase, genPerson(hash32(`wait:${p.id}`), { style: 'everyday', carry: 'none', fem: p.sex === 'f', age: 'mid' }));
      if (i < BENCH.seats) { q.g.position.set(-BENCH.w / 2 + (i + 0.5) * BENCH.w / BENCH.seats, 0, 0); q.sit(0.45); }
      else { q.g.position.set(BENCH.w / 2 + 0.5 + (i - BENCH.seats) * 0.6, 0, 0.3); q.walk(0, 0); }
      b.g.add(q.g); b.people.push(q);
    });
  }
  for (const [L, b] of BENCHES) if (!now.has(L)) { scene.remove(b.g); b.g.traverse(m => { m.geometry?.dispose?.(); }); BENCHES.delete(L); }
}
function roundWalkers() {
  if (!crowdBase) return;
  const now = new Set();
  roundsOn(TOWN, day).forEach((R, k) => { const w = walkerAt(R, hour); if (!w || Math.hypot(w.x - H.pos.x, w.z - hpz()) > 70) return;
    const id = `${day}/${k}`; now.add(id); let q = ROUNDERS.get(id);
    if (!q) { const p = makePerson(crowdBase, genPerson(hash32(`round:${R.kind}:${R.from.x | 0},${R.from.z | 0}`), { style: 'everyday', carry: R.kind === 'post' ? 'satchel' : 'paper', age: 'mid' })); scene.add(p.g); q = { p, x: w.x, z: w.z, ph: 0 }; ROUNDERS.set(id, q); }
    const moved = Math.hypot(w.x - q.x, w.z - q.z); q.ph += moved / 0.7 * Math.PI; q.x = w.x;   // half a turn of the walk is one 0.7 m step, or the feet slide q.z = w.z;
    q.p.g.position.set(w.x, groundAt(WORLD, w.x, w.z + DZ), w.z + DZ); if (moved > 1e-3) q.p.g.rotation.y = w.ry; q.p.walk(q.ph, moved > 1e-3 ? 1 : 0); q.p.g.userData.act = w.act; });
  for (const [id, q] of ROUNDERS) if (!now.has(id)) { scene.remove(q.p.g); freePerson(q.p.g); ROUNDERS.delete(id); }
}
// step 17 (D8, schedules you can see): a founded shop's shutter is down while its door is shut (doorState: the hours,
// and for a founded shop whether one of its keepers is at work there now). Read each quarter hour, near him only
const SHUT = { near: 150 };   // m: shutters past this are not looked at
let shutKey = -1;
function shutters() {
  const k = Math.floor((day * 24 + hour) * 4) * 1e4 + SHUTTERS.size; if (k === shutKey) return; shutKey = k;   // and when a street with shops streams in
  for (const q of SHUTTERS) { let t = q.g; while (t.parent) t = t.parent; if (t !== scene) { if (stale(q.g, q.seen)) SHUTTERS.delete(q); continue; } q.seen = true;   // a shutter keeps its building as parent: the street's top tells
    if (Math.hypot(q.x - H.pos.x, q.z - H.pos.z) > SHUT.near) continue;
    const f = walkinOf(lotSiteId(q.lot)); q.g.visible = !(f && doorState(f).open); }
}
const KEEPERS = new Map(), _kp = new THREE.Vector3();
function lotKeepers() {
  if (!crowdBase) return;
  for (const [id, k] of KEEPERS) { const S = k.S; if (!S.live.size || !doorState(walkinOf(id)).open) { scene.remove(k.p.g); freePerson(k.p.g); KEEPERS.delete(id); } }
  for (const S of SITES) {
    const q = LOT_SITES.get(S.id); if (!q || KEEPERS.has(S.id) || !S.live.size || !doorState(walkinOf(S.id)).open) continue;
    // the keeper is a person of the town: an agent selling there now, else the one who opened it (found.js); nobody, no keeper
    const who = keeperOf(TOWN, q.L, day % 365, hour); if (!who) continue;
    const ag = who.id != null ? TOWN.people[who.id] : null, age = ag ? ageOf(TOWN, ag) : TOWN.year - who.founder.born;
    const kp = q.fit.keeper, p = makePerson(crowdBase, genPerson(hash32(ag ? `keeper:${ag.id}` : `founder:${who.founder.key}`), { style: 'everyday', carry: 'none', fem: ag ? ag.sex === 'f' : who.founder.fem, age: age < 30 ? 'young' : age < 58 ? 'mid' : 'old' }));
    S.anchor.updateWorldMatrix(true, false); _kp.set(kp.x, 0, kp.z).applyMatrix4(S.anchor.matrixWorld);
    p.g.position.copy(_kp); p.g.rotation.y = q.ry + kp.ry; scene.add(p.g); p.walk(0, 0); KEEPERS.set(S.id, { S, p });
  }
}
// a trade run from home (hometrade.js): its owner stands out front while awake at home (their own day), near enough to see
const TRADE_KEEPERS = new Map();
// keepers at a counter or a stall are people standing at work: they breathe, shift their weight, blink and fidget (the
// idle every standing person has), and the stall's keeper pours while he is buying. Only those near enough to be seen moving
const KEEP_MOVE = 40;
function keepersTick(dt) {
  for (const k of [...KEEPERS.values(), ...TRADE_KEEPERS.values()]) {
    const q = k.p; if (Math.hypot(q.g.position.x - H.pos.x, q.g.position.z - H.pos.z) > KEEP_MOVE) continue;
    k.t = (k.t || 0) + dt; q.blink(dt); q.idle(k.t);
    if (STALL?.open && STALL.keeper === q) { q.set('upperarmR', 0.55 + Math.sin(k.t * 2) * 0.12, 0, -0.1); q.set('forearmR', 0.9); }
  }
}
// the share of the town at home and awake now, by each person's own day (whereAt): that many of the fake rooms behind
// windows (look.js roomUV) have someone in them. A spread sample of the town, read each quarter hour
const HOME_SAMPLE = 600;
function homeShare() {
  const P = TOWN?.people; if (!P?.length) return 0;
  const step = Math.max(1, Math.floor(P.length / HOME_SAMPLE)); let n = 0, in_ = 0;
  for (let i = 0; i < P.length; i += step) { const p = P[i]; if (!p || p.died != null || p.left != null) continue; n++;
    const s = whereAt(TOWN, p, day % 365, hour); if (s?.where === 'home' && s.act !== 'sleep') in_++; }
  return n ? in_ / n : 0;
}
function tradeKeepers() {
  if (!crowdBase) return;
  const here = (e, p) => { if (!e.keeper || !e.bg?.deref()?.parent?.parent || Math.hypot(e.keeper.x - H.pos.x, e.keeper.z - H.pos.z) > SHUT.near || !p || p.died != null || p.left != null) return false;
    const s = whereAt(TOWN, p, day % 365, hour); return s?.where === 'home' && s.act === 'home'; };
  for (const [id, k] of TRADE_KEEPERS) if (TRADES.get(id) !== k.e || !here(k.e, TOWN.people[k.e.owner])) { scene.remove(k.p.g); freePerson(k.p.g); TRADE_KEEPERS.delete(id); }
  for (const [id, e] of TRADES) {
    const ag = TOWN.people[e.owner]; if (TRADE_KEEPERS.has(id) || !here(e, ag)) continue;
    const age = ageOf(TOWN, ag), p = makePerson(crowdBase, genPerson(hash32(`keeper:${ag.id}`), { style: 'everyday', carry: 'none', fem: ag.sex === 'f', age: age < 30 ? 'young' : age < 58 ? 'mid' : 'old' }));
    p.g.position.set(e.keeper.x, e.keeper.y, e.keeper.z); p.g.rotation.y = e.keeper.ry; scene.add(p.g); p.walk(0, 0); TRADE_KEEPERS.set(id, { e, p });
  }
}
const _wl = new THREE.Vector3(), _wm = new THREE.Matrix4();
function walkinNear(r = 2.5) {                             // the walk-in site (interiors.js) whose box he stands by: { S, f }
  for (const S of SITES) {
    const f = walkinOf(S.id); if (!f || Math.abs(f.x - H.pos.x) > 90 || Math.abs(f.z - H.pos.z) > 90) continue;
    S.anchor.updateWorldMatrix(true, false); _wl.set(H.pos.x, 0, H.pos.z).applyMatrix4(_wm.copy(S.anchor.matrixWorld).invert());
    const b = S.box; if (_wl.x > b[0] - r && _wl.x < b[3] + r && _wl.z > b[2] - r && _wl.z < b[5] + r) return { S, f };
  }
  return null;
}
function homeNear(r = 1.6) {
  if (!SPIRAL) return null;
  const e = SPIRAL.index.get(SPIRAL.ci(H.pos.x) + ',' + SPIRAL.cj(H.pos.z)); if (!e) return null;
  for (const L of e.lots) { const dx = H.pos.x - L.x, dz = H.pos.z - L.z, a = L.a || 0, u = dx * Math.cos(a) + dz * Math.sin(a), v = -dx * Math.sin(a) + dz * Math.cos(a);
    if (Math.abs(u) < L.w / 2 + r && Math.abs(v) < L.d / 2 + r) return L; }
  return null;
}
function shutHere() { const w = SPIRAL && walkinNear(); if (!w) return null; const st = doorState(w.f); return st.open ? null : { name: w.f.name, opens: st.opens }; }
const shutSay = q => `${q.name[0].toUpperCase() + q.name.slice(1)} · shut${q.opens ? ` · opens ${q.opens}` : ''}`;
// ------------------------------------------------------------------------------------------------ map (Tab)
// the planned chunks round him, drawn from the same plans the world is built from: zones, roads, buildings, shop doors
// plan 21 C3: in the spiral town the map and the minimap are drawn from the town plan (townmap.js)
const RNAMES = SPIRAL ? roadNames(SPIRAL.roads) : [], STOPS = SPIRAL ? SPIRAL.plan.stops.map(q => ({ ...q, z: q.z + SPIRAL.dz })) : [];
const townMap = (ctx, W, Hh, mini) => { const f = ride ? ride.live.g.position : H.pos, yaw = ride ? ride.live.g.rotation.y : H.yaw;
  return drawTownMap(ctx, W, Hh, { plan: SPIRAL.plan, roads: SPIRAL.roads, dz: SPIRAL.dz, you: { x: f.x, z: f.z, yaw }, scale: mini ? 1.1 : MAP_SCALES[mapZoom], names: RNAMES, stops: STOPS, mini,
    pin: MARK || errandMark(), centre: mini ? null : mapAt, doors: doorMarks(!mini) }); };
// the errand's place, marked on the map (no way drawn to it: he goes as he likes)
const errandMark = () => (ERR.state.errand && ERR.way(H.pos)?.place) || null;
let roadHere = '', miniT = 0, mapView = null;
function miniDraw(ctx, W, Hh) { roadHere = townMap(ctx, W, Hh, true).where; }
function mapDraw(ctx, W, Hh) {
  if (SPIRAL) { const r = townMap(ctx, W, Hh, false); mapView = { ...r.view, W, H: Hh }; return r.where || 'the town'; }
  const f = ride ? ride.live.g.position : H.pos, s = 2.4, X = x => W / 2 + (x - f.x) * s, Z = z => Hh / 2 + (z - f.z) * s;
  const BASE = { town: '#DCCFAE', city: '#DCCFAE', beach: '#EDD68F', sea: '#8E9CF0', jungle: '#46A982', country: '#B7D88A' };
  ctx.fillStyle = '#E6DCBD'; ctx.fillRect(0, 0, W, Hh);
  const [ci, cj] = chunkOf(f.x, f.z), ni = Math.ceil(W / s / PX / 2) + 1, nj = Math.ceil(Hh / s / PZ / 2) + 1, shops = [];
  for (let i = ci - ni; i <= ci + ni; i++) for (let j = cj - nj; j <= cj + nj; j++) {
    const z = zoneOf(i, j); ctx.fillStyle = BASE[z]; ctx.fillRect(X(i * PX - PX / 2) - 0.5, Z(j * PZ - PZ / 2) - 0.5, PX * s + 1, PZ * s + 1);
  }
  ctx.fillStyle = BASE.sea; ctx.fillRect(0, Z(SHORE_Z), W, Hh);
  for (let i = ci - ni; i <= ci + ni; i++) for (let j = cj - nj; j <= cj + nj; j++) {
    if (zoneOf(i, j) !== 'city') continue;
    const p = planChunk(WORLD, i, j), st = p.st; if (!st) continue;
    const rw = st.road || 3;
    ctx.fillStyle = '#4A4466';
    ctx.fillRect(X(p.x - PX / 2), Z(p.z - rw), PX * s, rw * 2 * s);                                     // the street
    if (zoneOf(i + 1, j) === 'city') ctx.fillRect(X(p.x + PX / 2 - CW / 2), Z(p.z - PZ / 2), CW * s, PZ * s);   // the cross road east
    ctx.fillStyle = '#F1E9D2'; ctx.strokeStyle = '#0A0618'; ctx.lineWidth = 2;
    for (const lot of st.lots) {
      const w = lot.w || lot.b.x1 - lot.b.x0, dd = lot.d || lot.b.z1 - lot.b.z0;
      ctx.fillRect(X(p.x + lot.x - w / 2), Z(p.z + lot.z - dd / 2), w * s, dd * s); ctx.strokeRect(X(p.x + lot.x - w / 2), Z(p.z + lot.z - dd / 2), w * s, dd * s);
      for (const sh of lot.shops) { const sd = shopDoorOf(lot, sh); shops.push(toW({ p }, lot, sd.bx, sd.front)); }
    }
  }
  ctx.fillStyle = '#E0368F'; ctx.strokeStyle = '#0A0618'; ctx.lineWidth = 1.5;
  for (const w of shops) { ctx.beginPath(); ctx.arc(X(w.x), Z(w.z), 6.5, 0, 7); ctx.fill(); ctx.stroke(); }
  // you: a blue dot with a heading
  const yaw = ride ? ride.live.g.rotation.y : H.yaw, hx = Math.sin(yaw), hz = Math.cos(yaw), px = W / 2, pz = Hh / 2;
  ctx.fillStyle = '#2E3BDB'; ctx.strokeStyle = '#F1E9D2'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(px + hx * 22, pz + hz * 22); ctx.lineTo(px - hz * 9, pz + hx * 9); ctx.lineTo(px + hz * 9, pz - hx * 9); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(px, pz, 10, 0, 7); ctx.stroke(); ctx.fill(); ctx.strokeStyle = '#0A0618'; ctx.lineWidth = 2; ctx.stroke();
  // scale bar
  ctx.fillStyle = '#0A0618'; ctx.fillRect(24, Hh - 30, 100 * s, 5); ctx.font = '500 22px "DM Mono", monospace'; ctx.fillText('100 m', 24, Hh - 40);
  const p = planChunk(WORLD, ci, cj);
  return p.zone === 'city' ? `${p.st.kind} street` : PLACE[p.zone] || p.zone;
}
let drawFrame = true;                                  // world.step(n, dt, false) runs the sim without drawing
// people level of detail. Their skinned parts can't be frustum-culled by three (frustumCulled is off: the bones move
// them), so every person was drawn every frame, behind the camera too: ~30 draws a head over the passes. Now: out of
// view or past the haze, hidden (unless close enough to throw a shadow into view); past 18 m, the small parts (collar,
// ears, laces, hair shine) and the fine ink go, the body keeps its outline
const FR = new THREE.Frustum(), PM = new THREE.Matrix4(), SPH = new THREE.Sphere();
const SMALL = new Set(['collar', 'ear', 'lace', 'hair_hi']), INKED = new Set(['skin', 'tee', 'pants', 'hair', 'boot', 'face']);
function setLOD(g, lv) {
  if (g.userData.lod === lv) return; g.userData.lod = lv; g.visible = lv < 2;
  fine(g, lv === 0);
}
// the small parts and the fine ink of one person, shown or not
function fine(g, on) {
  if (g.userData.fine === on) return; g.userData.fine = on;
  const L = g.userData.lodP ??= (() => { const h = [], s = []; g.traverse(o => { if (!o.isMesh) return; const part = o.userData.part ?? (o.layers.mask !== 1 ? o.parent : o).userData.part; if (o.layers.mask !== 1) { if (!INKED.has(part)) h.push(o); } else if (SMALL.has(part)) s.push(o); }); return { h, s }; })();
  for (const o of L.h) o.visible = on; for (const o of L.s) o.visible = on;
}
function peopleLOD() {
  camera.updateMatrixWorld(); PM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); FR.setFromProjectionMatrix(PM);
  for (const c of chunks.values()) for (const n of c.people?.people || []) {
    setLOD(n.p.g, lodOf(n.p.g));
  }
  // the town's walkers and riders are shown and hidden by townlife.js; past the same distance they lose the same parts
  for (const o of townLife?.group?.children || []) {
    if (o.userData.holds) { for (const g of o.children) if (g.userData.crowd && g.visible) fine(g, lodOf(g) === 0); continue; }
    const g = o.userData.crowd ? o : o.userData.rider; if (g && g.visible && o.visible) fine(g, lodOf(g) === 0);
  }
  if (oldAlley?.city.group.parent) {                    // the old alley's own cast (city.js), found again now and then as it fills
    if (!oldAlley.crowd || frames % 120 === 0) { oldAlley.crowd = []; oldAlley.city.group.traverse(o => { if (o.userData.crowd) oldAlley.crowd.push(o); }); }
    for (const g of oldAlley.crowd) setLOD(g, lodOf(g));
  }
}
function lodOf(g) {
  g.getWorldPosition(SPH.center); SPH.center.y += 0.9; SPH.radius = 1.4;
  const d = SPH.center.distanceTo(camera.position);
  return d > 75 || (d > 8 && !FR.intersectsSphere(SPH)) ? 2 : d > 18 ? 1 : 0;
}
// plan 36 L1: a look for each place (world/looks.js). Read twice a second from the town's own data where he stands:
// indoors and the room's height, the street's width, water and open ground near, the lamps lighting him, and the town's
// day (a festival lifts it, rain greys it). The live offsets ease toward that over about five seconds and multiply the
// hour's grade, air, shafts, bloom and exposure that setSky just set. Off (settings 'place light' or ?noplace): identity
const PLOOKS = { at: 0, T: noLook(), base: null }, PLOOK = noLook();
// plan 36 L2: the lens (world/lens.js). The focus puller holds on him (the camera's subject in play) and eases onto a new
// distance in about 0.3 s; play blurs only the far background. Off: settings 'lens focus', the low tier, or ?nofocus.
// world.lens = { on: 2, z, N } (the director, photo mode, stills) takes over until set back to null
const LENS = { z: 6, on: 0 };
function focusTick(dt) {
  const off = LOOK_OFF.has('focus') || settings.get('look.focus') === false || (LOW && !Q.has('focus'));
  if (world.lens) { comp.focus = { ...world.lens, z: LENS.z = pullFocus(LENS.z, world.lens.z ?? LENS.z, dt) }; return; }
  const P = ride ? ride.live.g.position : H.pos, want = Math.max(1.5, Math.hypot(camera.position.x - P.x, camera.position.y - P.y - 1.4, camera.position.z - P.z));
  LENS.z = dt > 0 ? pullFocus(LENS.z, want, dt) : want;
  comp.focus = off ? null : { on: 1, z: LENS.z };
}
const LOOK_OFF = new Set(Q.has('nofocus') ? ['focus'] : []); if (Q.has('nowater')) LOOK_OFF.add('water');
if (Q.has('noplace')) LOOK_OFF.add('place');   // plan 36: blocks held off at run time (tests' A/B stills: world.lookOff)
const PLOOKS_ON = () => !LOOK_OFF.has('place') && settings.get('look.place') !== false;
const _lc = [], LAMP_COL = Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [k, new THREE.Color(v.col)]));
function lookPlaceOf(night) {
  const F = ride ? ride.live.g.position : H.pos, x = F.x, z = F.z, zone = zoneOf(...chunkOf(x, z));
  const P = { indoor: inside || shared.uInFill.value > 0.5 ? 1 : 0, roomH: inside ? (inside.lot?.b?.FH || 3) : 3 };
  const st = SPIRAL && zone === 'town' ? SPIRAL.streetAt(x, z) : null, pc = zone === 'city' ? planChunk(WORLD, ...chunkOf(x, z)) : null;
  P.streetW = st?.w || (pc?.st ? ({ alley: 4, market: 9, main: 16 })[pc.oldAlley ? 'alley' : pc.st.kind] || 8 : 0);   // [S] the city kit's carriageway plus walks, by street kind
  P.open = zone === 'country' || zone === 'jungle' || zone === 'beach' ? 1 : 0;
  const wd = Math.min(SPIRAL?.waterAt?.(x, z) ?? Infinity, zone === 'beach' ? Math.max(0, SHORE_Z - z) : Infinity);
  P.water = 1 - THREE.MathUtils.smoothstep(wd, 2, 30);
  // the lamps: what pickLights sent the shader this frame, as one colour and a strength
  const LC = shared.uLC.value, n = shared.uNL.value; let sum = 0; _lc.length = 0;
  for (let i = 0; i < n; i++) { const c = LC[i]; _lc.push({ r: c.x, g: c.y, b: c.z }); sum += c.x + c.y + c.z; }
  P.lampK = THREE.MathUtils.smoothstep(night, 0.25, 0.6) * Math.min(1, sum / 24); P.lampWarm = lampWarmOf(_lc);   // [S] 24: about four street heads in reach
  if (inside) {                                       // a room is lit by its own lamps day and night: tubes read cool, bulbs warm
    const B = roomOf(inside); _lc.length = 0;
    for (const c of chunks.values()) for (const l of c.lights || []) if (l.x > B.x0 - 1 && l.x < B.x1 + 1 && l.z > B.z0 - 1 && l.z < B.z1 + 1 && l.y > B.y0 - 1 && l.y < B.y1 + 1) _lc.push(LAMP_COL[l.kind]);
    if (_lc.length) { P.lampK = 1; P.lampWarm = lampWarmOf(_lc); }
  }
  const f = festivalOn(TOWN.year, day % 365);
  P.mood = (f ? 1 : 0) - (WET.rain || 0);
  return P;
}
// plan 36 L5: the water near him for the toon shader (world/water.js): its nearest segments, the surface height, and
// how much sun is on it (none at night, less under cloud and in rain). ?nowater / lookOff 'water': none of it
const WATER_LOOK = 40;   // m round him that the water's caustics reach for
function waterTick(night) {
  const W = shared.uWater.value, F = ride ? ride.live.g.position : H.pos;
  if (LOOK_OFF.has('water') || !SPIRAL?.waterSegs || inside) { W.set(LOOK_OFF.has('water') ? -1 : 0, 0, 0, 0); return; }
  const segs = SPIRAL.waterSegs(F.x, F.z, WATER_LOOK).slice(0, WATER_N);
  const was = PLOOKS.near, key = segs.map(g => g.x0 + ',' + g.z0).join(';');   // the map moves with him only once he is a tenth of it away, or the water changed
  if (!was || was.key !== key || Math.hypot(F.x - was.x, F.z - was.z) > WATER_LOOK / 10) {
    const G = nearGrid(segs, F.x, F.z, 2 * (WATER_LOOK + CAUSTIC_REACH), NEAR_TEX, WATER_NEAR_TEX.image.data);
    WATER_NEAR_TEX.needsUpdate = true; shared.uWB.value.set(G.x0, G.z0, 1 / G.size, 0); PLOOKS.near = { key, x: F.x, z: F.z };
  }
  const B = shared.uWBox.value.set(Infinity, Infinity, -Infinity, -Infinity);   // the live water and its reach, for the shader's first no
  for (const g of segs) { const r = g.hw + CAUSTIC_REACH; B.set(Math.min(B.x, g.x0 - r, g.x1 - r), Math.min(B.y, g.z0 - r, g.z1 - r), Math.max(B.z, g.x0 + r, g.x1 + r), Math.max(B.w, g.z0 + r, g.z1 + r)); }
  PLOOKS.waterN = segs.length;
  const cloud = sky.material.uniforms.uCloud.value.x;
  W.set(segs.length, SPIRAL.waterY, Math.max(0, 1 - night / 0.72) * Math.min(1, shadowOn / 0.92) * (1 - 0.6 * cloud) * (1 - 0.8 * (WET.rain || 0)), WET.rain || 0);
}
function placeTick(dt, night) {
  PLOOKS.base ??= { bloom: comp.bloom, shafts: comp.shafts };
  if ((PLOOKS.at -= dt) <= 0) { PLOOKS.at = 0.5; PLOOKS.T = PLOOKS_ON() ? placeLook(lookPlaceOf(night)) : noLook(); waterTick(night); }
  if (PLOOKS_ON()) easeLook(PLOOK, PLOOKS.T, dt); else Object.assign(PLOOK, noLook());
  const u = comp.mat.uniforms;
  u.uSplitS.value.x *= PLOOK.splitS[0]; u.uSplitS.value.y *= PLOOK.splitS[1]; u.uSplitS.value.z *= PLOOK.splitS[2];
  u.uSplitH.value.x *= PLOOK.splitH[0]; u.uSplitH.value.y *= PLOOK.splitH[1]; u.uSplitH.value.z *= PLOOK.splitH[2];
  shared.uAir.value.x *= PLOOK.airNear; shared.uAir.value.y *= PLOOK.airMist;
  comp.bloom = LOOK_OFF.has('bloom') ? 0 : PLOOKS.base.bloom * PLOOK.bloom; comp.shafts = LOOK_OFF.has('shafts') ? 0 : PLOOKS.base.shafts * PLOOK.shafts;   // tests price each by turns (profile)
}
// Plan 10 A3, auto quality (look.quality 'auto' only): when frames stay slow, step down one thing at a time: first the
// resolution (1 pixel per CSS pixel), then the sun shadow, then outlines on chunks more than INK_FAR m away; step back up
// once there is room. Averages over 30 frames; down after three slow windows (over 36 ms a frame), none in the first 20 s, up after eight quick ones
// (under 20 ms). A level that went slow again within 15 s of stepping up is held for a minute, so it never see-saws.
const AQ = { grace: performance.now() + 20000, level: 0, last: 0, n: 0, sum: 0, slow: 0, fast: 0, upAt: -1e9, hold: 0, shadow: 1 }, INK_FAR = 45;
// [S: a shape] an ink line is about a centimetre wide: past this many metres it is under a fifth of a pixel, so it is
// not drawn at any quality
const INK_GONE = 80;
function setQuality(lv) {
  AQ.level = lv;
  renderer.setPixelRatio(Math.min(devicePixelRatio, lv >= 3 ? 1 : lv >= 1 ? 1.25 : QDPR[settings.get('look.quality')] || 1.5));   // the first step is 1.25 (still sharp enough), 1 only at level 3 and below
  AQ.shadow = lv >= 2 ? 0 : 1;
  RF.i = lv >= 4 ? Math.min(RF0.i, 1) : RF0.i; RF.j = lv >= 4 ? Math.min(RF0.j, 1) : RF0.j;   // level 4, the last resort: one ring of streets instead of two (about 9 chunks, not 25)
  farInk();
}
function farInk() {                                    // chunks past INK_GONE (level 3: INK_FAR) lose their ink hulls (fills stay)
  const reach = AQ.level >= 3 ? INK_FAR : INK_GONE;
  for (const c of chunks.values()) {
    const far = Math.hypot(c.p.x - camera.position.x, c.p.z - camera.position.z) > reach;
    if (c.inkOff === far) continue; c.inkOff = far;
    c.hulls ??= (() => { const h = []; c.g.traverse(o => { if (o.isMesh && o.layers.mask === 1 << INK_LAYER) h.push(o); }); return h; })();
    for (const o of c.hulls) o.visible = !far;
  }
}
// plan 36 L0: before any of those levels, the governor (open/governor.js) lowers the fill plate's scale in 0.1 steps to
// 0.6 of the screen, ink still at full resolution; the levels above only start once it sits at that floor, and it steps
// back up only once they are all back at 0. On for 'auto' and 'fast'; 'sharp' (and ?fill=, tests) turns it off
const GOV = makeGovernor({ budget: LOW ? 33.3 : 16.7 }), GOV_GRACE = 4000;
GOV.on = settings.get('look.quality') !== 'sharp' && !Q.get('dpr') && !Q.get('fill') && !TEST;
if (Q.get('fill')) comp.fillScale = +Q.get('fill');                                  // ?fill=0.7 holds a scale (stills, A/B)
settings.on((path, v) => { if (path !== 'look.quality') return; GOV.on = v !== 'sharp' && !Q.get('dpr') && !Q.get('fill') && !TEST; if (!GOV.on && !Q.get('fill')) comp.fillScale = 1; });
function autoQuality(now) {
  const ft = AQ.last ? now - AQ.last : 16.7; AQ.last = now;
  if (frames % 30 === 0) farInk();
  if (GOV.on && !document.hidden && world.ready && now > (GOV.t0 ??= now + GOV_GRACE) && GOV.sample(ft, now, AQ.level === 0)) comp.fillScale = GOV.scale;
  if (settings.get('look.quality') !== 'auto' || Q.get('dpr') || TEST || document.hidden || ft > 500) return;   // a tab switch or a load pause is not slowness
  if (now < AQ.grace) { AQ.sum = AQ.n = 0; return; }
  if (!GOV.atFloor) { AQ.sum = AQ.n = AQ.slow = 0; return; }                        // L0: the fill plate goes first   // the first seconds are shader builds and chunks arriving: not how the device runs, and a drop then would stay (the owner's 1/10 on a real laptop and iPad)
  AQ.sum += ft; if (++AQ.n < 30) return;
  const avg = AQ.sum / AQ.n; AQ.sum = AQ.n = 0;
  // plan 26 D0: the budget is 60 fps on a laptop, 30 on a phone: step down past 22 ms (laptop) or 36 ms (low tier); back up only well under
  const SLOW = LOW ? 36 : 22, FAST = LOW ? 20 : 13;
  AQ.slow = avg > SLOW ? AQ.slow + 1 : 0; AQ.fast = avg < FAST ? AQ.fast + 1 : 0;
  if (AQ.slow >= 3 && AQ.level < 4) { if (now - AQ.upAt < 15000) AQ.hold = now + 60000; setQuality(AQ.level + 1); AQ.slow = 0; }
  else if (AQ.fast >= 8 && AQ.level > 0 && now > AQ.hold) { setQuality(AQ.level - 1); AQ.fast = 0; AQ.upAt = now; }
}
// plan 26 D0: where a slow frame's update went (the largest section of any frame whose update passes 25 ms)
const MK = []; const mk = n => { MK.push(n, performance.now()); };
function frame() {
  MK.length = 0;
  if (ctxLost) { clock.getDelta(); return; }
  if (paused) { clock.getDelta(); if (pauseDrawn < 2) { pauseDrawn++; comp.render(scene, camera); } return; }
  const dt = Math.min(0.05, clock.getDelta()), tf0 = performance.now();
  for (const c of INPUT.poll(navigator.getGamepads?.())) onKey(c);                           // a controller: its buttons press the keyboard's keys
  { const lk = INPUT.frame(dt, { follow: settings.get('controls.hands') === 'one', looking: !!tpad?.looking }); if (lk.yaw || lk.pitch) { onbLook = true; cam.yaw += lk.yaw; cam.pitch = THREE.MathUtils.clamp(cam.pitch + lk.pitch, INTUNE.PITCH[0], INTUNE.PITCH[1]); } }
  gameMs += dt * 1000;                                                                         // 35 Animals: the game's own clock
  autoQuality(tf0);
  liveTick(dt * 1000);
  mk('start');
  frames++; fps += (1 / Math.max(dt, 1e-3) - fps) * 0.05;
  simT += dt; const h2 = hour + dt * daySpeed; if (h2 >= 24) day++; hour = h2 % 24; const night = setSky();
  placeTick(dt, night);
  mk('sky');
  if ((WET.at = (WET.at ?? 0) - dt) <= 0) { WET.at = 1; try { WET.rain = liveRain(); } catch { WET.rain = 0; } }   // the climate, once a second
  shared.uWet.value = inside ? 0 : WET.tick(dt, WET.rain); windTick(dt, inside); roomLight(night);
  skyRain += ((WET.rain || 0) - skyRain) * Math.min(1, dt / 4);
  mk('wet');
  isNight = isNight ? night > 0.3 : night > 0.45;       // hysteresis: no flicker of rebuilds at dusk
  if (!world.calm) { shared.uTime.value += dt; if (!settings.get('look.still')) shared.uBoil.value = Math.floor(shared.uTime.value * 12); }
  if (!world.calm) { const cu = sky.material.uniforms.uCloud.value, v = dt * (0.006 + 0.014 * WIND.s); cu.z -= WIND.dir[0] * v; cu.w -= WIND.dir[1] * v; }   // D2: clouds drift with the wind   // calm: hold the boil still (pixel tests)
  const m = ride ? driveStep(dt) : FALL ? fallStep(dt) : H.sit ? sitStep(dt) : walkStep(dt);
  stuckWatch(dt); onboard(dt);
  mk('move');
  if (ride?.throw) throwOff(ride.throw);                 // plan 25 C6: off at a hit or a crash on two wheels
  eatStep(dt);
  man?.blink(dt);
  mk('eat');
  const focus = ride ? ride.live.g.position : H.pos;
  const ta = performance.now(); streamChunks(focus.x, focus.z); HORIZON?.sync(chunks, dt); PLANTS_I.update(chunks, focus.x, focus.z); const tb = performance.now(); streamPeople(focus.x, focus.z); const tc = performance.now();
  mk('stream');
  for (const c of chunks.values()) {
    const sig = c.traffic?.sig, u = sig ? (simT + sig.offset) % sig.C : 0;
    c.people?.update(dt, { phase: sig ? phaseOf(sig, simT) : 'none', walkLeft: sig ? sig.green + sig.amber + sig.clear + sig.walk - u : 0, step: theirStep, voice: theirVoice, stay: c.roster ? id => c.roster.has(id) : null });
    if (c.traffic) stepTraffic(c, dt);
    c.visitors?.update(dt); c.yard?.update(dt);
  }
  mk('chunkpeople');
  stallStrike();
  carryTick();
  if ((marksTick += dt) > 0.5) { marksTick = 0; drawMarks(); }                                  // 35 physics r2
  KN.step(Math.min(dt, 0.05)); SMOKE.update(Math.min(dt, 0.05));
  mk('knock');
  townLife?.update(dt, focus, { inside: !!inside, ride: ride?.live.ride || null });
  if (ride && townLife) carPeople(ride.live.g.position, _fwd.set(Math.sin(ride.h), 0, Math.cos(ride.h)), ride.live, true);   // C3: and out of anyone who moved into it since
  keepersTick(dt); glances(dt);
  mk('townlife');
  // the town's minds (lod.js): the walkers we can see tell it where they are; it steps 4 times a second around the hero
  mindT += dt;
  if (mindT >= 0.25) {
    for (const n of townsfolk()) if (n.pid != null && n.p?.g) { n.p.g.getWorldPosition(_v); mindLOD.setPosition(n.pid % mindLOD.count, _v.x, _v.z); }
    // plan 36 L4: each body's rhythm follows its own mind: energy (motive), stress and valence (mood); the sim's 0..1 valence
    // read as -1 (low) .. 1 (high) round its neutral middle
    for (const n of townsfolk()) if (n.pid != null && n.p?.body) { const k = n.pid % mindLOD.count, M = mindLOD.motives, D = mindLOD.mood;
      const nm = M.length / mindLOD.count; n.p.body.feel = { energy: M[k * nm + MOTIVE_KEYS.indexOf('energy')], social: M[k * nm + MOTIVE_KEYS.indexOf('social')], stress: D[k * 3 + 2], valence: (D[k * 3] - 0.5) * 2 }; }
    mindLOD.step(mindT, { px: focus.x, pz: focus.z }); mindT = 0;
  }
  mk('minds');
  if (oldAlley?.city.group.parent) oldAlley.city.update(dt, oldAlley.toLane(focus.x, focus.z));   // its people, lamps, pigeons
  sea.position.x = Math.round(focus.x / 50) * 50; sea.position.z = SHORE_Z + 240; sea.material.uniforms.uTime.value = shared.uTime.value;
  ground.position.x = Math.round(focus.x / 50) * 50; ground.position.z = Math.round(focus.z / 50) * 50;
  sky.position.copy(camera.position);
  mk('alley');
  cameraStep(dt, m); shared.uCam.value.copy(camera.position); shared.uAir.value.w = inside ? 0 : 1;
  mk('camera');
  RAIN_FX.tick(dt, camera.position, WET.rain || 0, WIND, night, !!inside || underRoof(camera.position, chunks.values()) || underRoof(camera.position, liveRooms()));
  if (BIRDS) { BIRDS.group.visible = !inside; if (!inside) BIRDS.tick(Math.min(dt, 0.05), { x: focus.x, z: focus.z, speed: ride ? ride.v : H.speed, rain: WET.rain || 0, night,
    dropped: eater?.active ? { x: H.pos.x + Math.sin(H.yaw) * CRUMBS_AHEAD, z: H.pos.z + Math.cos(H.yaw) * CRUMBS_AHEAD } : null }); }
  if (SHOP_BIRDS) { SHOP_BIRDS.group.visible = !inside; if (!inside) SHOP_BIRDS.tick(Math.min(dt, 0.05), { x: focus.x, z: focus.z, speed: ride ? ride.v : H.speed, doy: day % 365, hour }); }
  if (SURREAL) { SURREAL.group.visible = !inside; if (!inside) SURREAL.tick(Math.min(dt, 0.05), focus, { x: WIND.dir[0], z: WIND.dir[1] }); }
  if (SDOORS) { SDOORS.group.visible = !inside; const hop = !inside && !ride && SDOORS.tick(H.pos); if (hop) { world.teleport(hop.x, hop.z, hop.yaw); H.yaw = hop.yaw; } }
  blowTick(dt);
  probes.update(focus, inside ? roomOf(inside) : null, sky.material.uniforms.uSun.value, shared.uSunCol.value, shared.uSkyCol.value, PROBES_ON * passesOn * (inside || PROBES_STREET ? 1 : 0), 1.5);
  shared.uGroundY.value = groundAt(WORLD, focus.x, focus.z);                     // Block M: grime rises from the ground here
  // life + sound
  mk('probes');
  tickShop(dt);
  UW?.step(dt, H.pos);
  mk('uw');
  const act = activity(m), res = life.tick(dt, act);
  if (res.started) { say(life.label(res.started)); }
  if (res.ended && res.ended.reward > 0.01) audio.fx('reward');
  mk('life');
  const near = nearOf(focus.x, focus.z); let sPl;
  shiftBell();
  JUKE.setShelter(audio.shelter);
  audio.tick({ downs: locoOn ? footDowns : null, dt, near, night: night > 0.4, mode: ride ? 'ride' : 'walk', ride: ride?.live.ride, speed: ride ? ride.v : H.speed, gas: ride ? ride.gas : 0, onGround: H.onGround, surface: surfaceAt(H.pos.x, H.pos.z), moving: m.moving && H.speed > 0.3, dancing: H.move === 'dance' || H.move === 'dance2', inside: !!inside, hour, rain: WET.rain || 0,   // the one weather: the picture's, read once a second (was liveRain() again every frame)
    ...(sPl = soundPlace(focus.x, focus.z)), acoustic: acousticNow(sPl), ...soundSpace() });
  mk('audio');
  if (SPIRAL) strayDogs();   // every frame: bodies that move and push (hud() runs four times a second)
  if (SPIRAL) houseHeard(dt);
  if (SPIRAL && PART_ON) holdApart(dt);   // collision: every mover near him held apart, and out of walls (world/bodyspace.js)
  mk('part');
  landTick(dt);                                             // the map's teleport, while the street there goes up
  if ((hudT -= dt) < 0) { hudT = 0.25; hud(); }
  ui.tick(dt); personStep();
  mk('hudui');
  if (BUG) plantBugs();
  peopleLOD(); stepFades(dt);
  mk('lod');
  const tf1 = performance.now();
  world.preRender?.();
  showInsides();
  // eye adaptation: indoors the eye opens up a little, a low sun or dusk a little too; eased over about two seconds
  const expWant = (inside || shared.uInFill.value ? 1.12 : 1) * (1 + 0.08 * THREE.MathUtils.smoothstep(night, 0.1, 0.6)) * (1 + 0.05 * (1 - THREE.MathUtils.smoothstep(shared.uKeyDir.value.y, 0.12, 0.4)));
  exposure += (expWant - exposure) * Math.min(1, dt / 2); comp.mat.uniforms.uExposure.value = exposure * PLOOK.exposure;
  focusTick(dt);
  if (drawFrame) {                                     // Block N: the nearest night lights for this frame
    lightLists.length = 0; for (const c of chunks.values()) if (c.lights?.length) lightLists.push(c.lights);
    if (townLife && night > 0.25) { heads.length = 0; for (const m of townLife.cars()) { if (!m?.visible || m.position.distanceToSquared(camera.position) > 2500) continue; const v = m.localToWorld(HEAD_AT.clone()); heads.push({ x: v.x, y: v.y, z: v.z, kind: 'head' }); } if (heads.length) lightLists.push(heads); }   // the pool a car's headlamps throw on the road ahead
    lampN = pickLights(lightLists, camera.position, passesOn * THREE.MathUtils.smoothstep(night, 0.25, 0.55));
  }
  if (drawFrame) { renderer.info.reset(); updateShown(scene); scene.matrixWorldAutoUpdate = false;   // D0: the tree is walked once a frame, not once per pass (fill, ink, sun, contact)
    contactMap?.update(scene, focus, passesOn * (1 - night * 0.4)); sunShadow?.update(scene, focus, BUG === 'shadowdetach' ? shared.uKeyDir.value.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.3) : shared.uKeyDir.value, passesOn * AQ.shadow * shadowOn); comp.render(scene, camera); scene.matrixWorldAutoUpdate = true; lastCalls = renderer.info.render.calls; }
  if (tf1 - tf0 > 25) { mk('end'); let w = '', wm = 0; for (let i = 2; i < MK.length; i += 2) { const d = MK[i + 1] - MK[i - 1]; if (d > wm) { wm = d; w = MK[i]; } } (world.slowParts ||= []).push(w + ':' + wm.toFixed(0)); if (world.slowParts.length > 40) world.slowParts.shift(); }
  world.timing = { update: tf1 - tf0, render: performance.now() - tf1, chunks: tb - ta, people: tc - tb };
  world.onFrame?.(dt);
}
// the planted glitches that live in the frame (the rest sit where their kind of bug would)
function plantBugs() {
  const car = [...chunks.values()].find(c => c.traffic)?.traffic.cars[0];
  if (BUG === 'nan' && frames > 60 && car) car.m.scale.y = NaN;
  if (BUG === 'error' && frames % 50 === 0) console.error('planted: a texture failed to load');
  if (BUG === 'leak') { const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1)); m.position.set(0, -50, 0); scene.add(m); }
  if (BUG === 'hitch' && frames % 40 === 0) { const t = performance.now() + 120; while (performance.now() < t); }
  if (BUG === 'pop') { const c = [...chunks.values()].filter(c => c.lod === 'full').sort((a, b) => distToChunk(a.p, H.pos.x, H.pos.z) - distToChunk(b.p, H.pos.x, H.pos.z))[0]; if (c?.g) c.g.visible = Math.floor(frames / 12) % 2 === 0; }
}

// ------------------------------------------------------------------------------------------------ boot
// a fresh place every visit: mostly a city street (standing in its middle, looking along it), else the beach, the
// countryside or the jungle. ?x=&z= still pins the spot (tests, the stills harness).
function spawnPoint() {
  const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
  const kind = Math.random() < 0.6 ? 'city' : pick(['beach', 'country', 'jungle']);
  for (let tries = 0; tries < 60; tries++) {
    const i = Math.round(rnd(-6, 4)), j = Math.round(rnd(-4, 3)), z = zoneOf(i, j);
    if (z !== kind || (i === -1 && j === 0)) continue;                     // skip the old alley chunk: it is walled in
    if (kind === 'city') return { x: i * PX + rnd(-L / 2 + 4, L / 2 - 4), z: j * PZ + rnd(-0.8, 0.8), yaw: pick([Math.PI / 2, -Math.PI / 2]) };
    if (kind === 'beach') return { x: i * PX + rnd(-PX / 2, PX / 2), z: rnd(BEACH_Z0 + 6, SHORE_Z - 4), yaw: Math.PI };   // facing the sea
    return { x: i * PX + rnd(-PX / 3, PX / 3), z: j * PZ + rnd(-PZ / 3, PZ / 3), yaw: rnd(-Math.PI, Math.PI) };
  }
  return { x: 0, z: 0, yaw: Math.PI / 2 };
}
async function boot() {
  const sp = Q.has('x') ? { x: +Q.get('x'), z: +(Q.get('z') ?? 4.2), yaw: cam.yaw } : SPIRAL ? SPIRAL.spawn() : TEST ? { x: 0, z: 4.2, yaw: cam.yaw } : spawnPoint();
  const x0 = sp.x, z0 = sp.z; cam.yaw = sp.yaw;
  H.pos.set(x0, groundAt(WORLD, x0, z0), z0);
  setSky();
  const manP = loadMan();                                              // download + decode while the town replays and the streets build
  mark('boot');
  // the loading card: step, bar, where he wakes up. Each step yields to the browser, so the bar moves on a slow phone too
  const $l = id => document.getElementById(id), paint = () => new Promise(r => setTimeout(r, 0));
  const show = (step, f) => { $l('lstep').textContent = step; const k = Math.round(Math.min(1, f) * 100); $l('lbar').style.width = Math.max(3, k) + '%'; $l('lpct').textContent = k + '%'; };
  { const [i, j] = chunkOf(x0, z0), p = planChunk(WORLD, i, j), w = $l('lwhere');
    w.lastChild.textContent = 'waking up in ' + (p.zone === 'city' ? `a ${p.st.kind} street` : PLACE[p.zone] || p.zone); w.hidden = false; }
  // D1 load: the town's 1966-on history (society/live.js) only feeds the weather's disasters and the settings' world tab,
  // so it replays after he is in, at most WARM_MS of each frame (a couple of months a frame on a laptop) (SOC is null till then: no disaster, the tab says it waits)
  const setUI = mountSettings({ host: document.querySelector('.chrome .rt'), society: null, buttonClass: 'pill setpill', rooms: true });
  const warmLater = () => warmSociety(null, null, 60, WARM_MS).then(s => { SOC = s; setUI.setSociety(s); mark('society'); });
  mountInteriors(world);                                // S1: building insides near their doors (world/interiors.js)
  // the streets: everything in range at far detail, then the street he stands in at full detail; the rest come in
  // while he walks (streamChunks builds them in steps)
  show('laying the streets', 0.24); await paint();
  const tEnd = performance.now() + 60000, here = () => { const [i, j] = chunkOf(x0, z0); if (zoneOf(i, j) === 'sea' || performance.now() > tEnd) return true; const c = chunks.get(planChunk(WORLD, i, j).key); return !!c && (c.lod === 'full' || distToChunk(c.p, x0, z0) >= FULL_D); };
  let est = 0;
  while (!here()) {
    streamChunks(x0, z0, 40);
    const n = job ? job.p.st ? job.p.st.items.length / 4 + job.p.st.lots.length * 2 + 4 : (job.p.items?.length || 30) / 3 + 2 : 0;
    est = Math.max(est, n);
    show('laying the streets', 0.24 + 0.6 * (job ? Math.min(0.98, job.n / (est || 1)) : 0.1));
    await paint();
  }
  // D3 (plan 37): ready means the ring round him is complete: every chunk within FULL_D is built at full detail, so nothing near
  // pops in over his first steps. Bounded (a slow phone still gets in), and the bar shows the real count of chunks done.
  { const near = () => { const [ci, cj] = chunkOf(x0, z0); let all = 0, done = 0;
      for (let i = ci - RF.i; i <= ci + RF.i; i++) for (let j = cj - RF.j; j <= cj + RF.j; j++) { if (zoneOf(i, j) === 'sea') continue;
        const p = planChunk(WORLD, i, j); if (distToChunk(p, x0, z0) >= FULL_D) continue; all++; if (chunks.get(p.key)?.lod === 'full') done++; }
      return [done, all]; };
    const tRing = performance.now() + (LOW ? 15000 : 10000);
    for (let [d, a] = near(); d < a && performance.now() < tRing; [d, a] = near()) { streamChunks(x0, z0, 40); show('finishing the streets round him', 0.84 + 0.06 * (a ? d / a : 1)); await paint(); } }
  mark('chunks');
  if (townLife?.prewarm) { let f = 0; while (f < 1) { f = townLife.prewarm(LOW ? 40 : 30); show('starting the traffic', 0.9 + 0.03 * f); await paint(); }
    const tmp = new THREE.Scene(), ms = townLife.protos(); ms.forEach(m => tmp.add(m)); try { renderer.compile(tmp, camera, scene); } catch (err) { console.warn('car compile', err.message); } ms.forEach(m => tmp.remove(m));   // D0: their shaders now, not the first time one drives into view
    mark('cars'); }
  if (BUG === 'zfight') [['#E0402A', 5, 0], ['#2A50E0', 7.3, 0.37]].forEach(([col, w, ry]) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, w), new THREE.MeshBasicMaterial({ color: col })); q.rotation.set(-Math.PI / 2, 0, ry); q.position.set(x0 + 1.5, H.pos.y + 0.03, z0); scene.add(q); });   // two different sheets in one plane
  show('waking him up', 0.93); await paint();
  man = await manP; mark('man'); man.root.rotation.y = 0; calibrateHands(man); const FIT_H = statureFit(man.root); man.root.scale.setScalar(FIT_H); hero.add(man.root); R = rig(man.bones, man.root, FIT_H);
  hero.updateWorldMatrix(true, true);
  LOCO = makeLoco(man, { ground: footFloor, place: (r, x, y, z, heading) => { const dx = x - H.pos.x, dz = z - H.pos.z, c = Math.cos(hero.rotation.y), s = Math.sin(hero.rotation.y);
    r.position.set(dx * c - dz * s, y - H.pos.y, dx * s + dz * c); r.rotation.set(0, heading - hero.rotation.y, 0); } });   // he stands the male mean, as the town does
  eater = makeConsumer({ hero, man, R, life, fx: eatFx });
  USER = makeUser({ R, hero, bones: man.bones, man, S3 });
  R.walk(0, 0);
  loadCrowdBase().then(b => { crowdBase = b; });
  show('here we go', 1);
  document.getElementById('curtain').classList.add('gone');
  if (!(TEST && Q.get('manual'))) renderer.setAnimationLoop(frame);    // manual: only world.step advances time (repeatable runs)
  world.ready = true; mark('ready');
  warmLater();
}
// test / tool hooks (stills harness, the sim tools)
const world = window.world = {
  kerbStop: o => townLife.haltNow(H.pos, o), kerbParked: () => townLife.parkedNow(), kerbState: () => townLife.halting(), kerbY: WALK_Y, kerbWhy: () => ({ no: townLife.stats.kerbNo || {}, halts: townLife.stats.halts || 0, now: townLife.halting()?.phase || null }),   // tests/play/kerbstop.mjs: ask for a rider's stop, watch it
  get S3() { return S3; },
  get agents() { return TOWN; },                                   // Work r1: the play check reads the town's posts   // tests: what he stands on
  sound: () => audio.report(),
  get plants() { return { ...PLANTS_I.stats, entries: PLANTS_I.entries.size }; },
  get horizon() { return HORIZON && { ...HORIZON.stats, on: HORIZON.group.visible }; },
  get built() { return BUILT; },
  get boot() { return BOOT.map(([k, t], i) => [k, Math.round(t), i ? Math.round(t - BOOT[i - 1][1]) : 0]); },
  ready: false, jukebox: JUKE, audio, camShake, get shakeAmp() { return shakeAmp; }, get playT() { return playT; }, contactLog, smoke: SMOKE, hurtCar, get fall() { return FALL; }, fallDown: h => fallDown(h), FALLKIT, groundPose, knock: KN, sim: TOWN, props: () => ({ boards: [...BOARDS.values()].map(b => b.m), papers: [...PAPERS.values()].map(b => b.m), benches: [...BENCHES.values()].map(b => b.g), dogs: [...DOGS.values()].map(d => d.g || d.m || d.mesh).filter(Boolean) }), dogs: () => [...DOGS.values()].map(q => ({ id: q.d.id, keeper: q.d.keeper ?? null, atHome: !!q.at?.atHome, x: q.x, z: q.z, y: q.y, there: q.at ? Math.hypot(q.at.x - q.x, q.at.z + DZ - q.z) < 0.3 : false, path: q.path?.length ?? 0, act: q.act, fled: !!q.fled, gift: !!q.gift, hunger: q.at?.hunger, tail: q.tail.rotation.x, wag: q.tail.rotation.z, lying: q.trunk.position.y < -0.1, saidT: q.saidT || 0, petT: q.petT || 0, known: fedAgo(TOWN, q.d, nowMin()) != null })), get dogNight() { return { isNight, inside: !!inside, t: gameMs }; }, nearDog: () => nearDog()?.d.id ?? null, petDog: () => { const q = nearDog(); return q ? (petDog(q), true) : false; }, feedDog: () => { const q = nearDog(); return q ? (feedDog(q), true) : false; }, satchel, marks: { struck: a => struck(TOWN, { day, ...a }), onStreet: () => onStreet(TOWN, day), draw: () => { marksSig = ''; drawMarks(); }, group: marksG }, bakeParked: c => bakeParked(c), THREE, H, publicSites: PUBLIC_SITES, life, heroCore, mindLOD, thoughtBank, chunks, solids3d: S3, town: SPIRAL, townLife, keys, hero, scene, camera, renderer, loose, BUG, calm: false, onFrame: null, preRender: null, timing: null, comp,
  pending() { const p = pendingAround(H.pos.x, H.pos.z); return p.miss + p.full + (job ? 1 : 0); }, get crowdReady() { return !!crowdBase; }, get frames() { return frames; }, get man() { return man; }, get R() { return R; }, get ride() { return ride; }, get inside() { return inside; },
  // plan 22 R2 test hooks: a block in the box world (and drawn), the traverse in front of him, start one, its state
  addBlock(id, x, z, w, d, h, yaw = 0, y = null) {
    const g = lookMesh(new THREE.BoxGeometry(w, h, d), '#C9B79C');
    const y0 = y ?? groundAt(WORLD, x, z); g.position.set(x, y0 + h / 2, z); g.rotation.y = yaw; g.castShadow = g.receiveShadow = true;
    g.boxes = [0, 0, 0, w / 2, 0, 0, 0, h / 2, 0, 0, 0, d / 2, 0];
    const grp = new THREE.Group(); grp.add(g); scene.add(grp); S3.add('test:' + id, grp); (this._blocks ||= []).push([id, grp]); return { top: y0 + h };
  },
  // a use point for the gate: an empty object at x, z turned yaw, carrying userData.use (use.js's contract)
  addUse(id, use, x, z, yaw = 0) { const o = new THREE.Group(); o.position.set(x, groundAt(WORLD, x, z), z); o.rotation.y = yaw; o.userData.use = use; scene.add(o); registerUse(o); (this._uses ||= []).push(o); return o; },
  clearBlocks() { for (const [id, g] of this._blocks || []) { S3.remove('test:' + id); g.removeFromParent(); } this._blocks = []; for (const o of this._uses || []) o.removeFromParent(); this._uses = []; USER?.stop(); },
  get user() { return USER; }, get loco() { return LOCO; }, get locoOn() { return locoOn; }, useGap: () => USER?.gap(),
  floorAt: (x, z, y, reach = STEP_UP) => { const base = groundAt(WORLD, x, z); return Math.max(base, boxFloor(x, z, y, y + reach, base)); },   // the surface a body standing at (x, y, z) is on (the gates read where people's feet are against it)
  boneOf: n => man?.bones?.[n], bodiesNear,
  // for the gates: what a body at (x, z) is pressed against, street solids and vehicles
  blockers: (x, z, r = 0.35) => ({ solids: solidsNear(x, z).filter(o => { const q = new THREE.Vector3(x, 0, z); collide(q, r, [o]); return Math.hypot(q.x - x, q.z - z) > 1e-4; }), vehicles: vehiclesNear(x, z, 3) }), partStats: PART_STATS, bodyFreeAt: (x, z, feet, r = BODY_R * 0.8, tall = HEAD_Y) => !S3.pushFlat(x, z, feet + STEP_UP, feet + tall, r, _so), dogTall: DOG_BODY.hip + 0.15, bodyFreeHere: () => bodyFree(S3, H.pos.x, H.pos.z, H.pos.y), bodyTry: () => { const q = new THREE.Vector3(H.pos.x, 0, H.pos.z), r = bodyPush(S3, q, H.pos.y); return { stuck: r, dx: +(q.x - H.pos.x).toFixed(2), dz: +(q.z - H.pos.z).toFixed(2), freeAfter: bodyFree(S3, q.x, q.z, H.pos.y), vy: +(+H.vy || 0).toFixed(2), placed: !!(USER?.active?.there), swim: !!H.swim, sit: !!H.sit, snug: !!H.snug }; }, boxesAt: (x, y, z) => { const o = { x: 0, z: 0, log: [] }; S3.pushFlat(x, z, y + STEP_UP, y + HEAD_Y, BODY_R * 0.8, o); return o.log.slice(0, 6); },
  travProbe: (yaw) => travProbe(yaw), startTrav: () => startTrav(), get trav() { return H.trav; }, get land() { return H.land; },
  get fading() { return fades.length; }, fades,   // tests/play/popin.mjs looks inside a swap's cross-fade
  glide(x, z, yaw = cam.yaw) { H.pos.set(x, groundAt(WORLD, x, z), z); cam.yaw = yaw; cam.target.set(x, H.pos.y + 1.4, z); },   // tests/play/popin.mjs: moved along, no cut (chunks fade)
  input: INPUT, onb: () => ({ ONB, onbUse, onbLook, onbT, said: onbSay }), rescue: () => rescue(), get paused() { return paused; },
  teleport(x, z, yaw = cam.yaw) { cutT = 1.5; H.sit = null; if (ride) dismount(); if (inside) leave(); H.pos.set(x, groundAt(WORLD, x, z), z); H.unstick = Q.has("nounstick") ? 0 : 3; cam.yaw = yaw; cam.target.set(x, H.pos.y + 1.4, z); camRig.cut(); },
  setHour(h) { hour = h; daySpeed = 0; },
  sittingOut,
  set passes(v) { passesOn = v ? 1 : 0; },
  probes, flushProbes() { const f = ride ? ride.live.g.position : H.pos; probes.flush(f, inside ? roomOf(inside) : null, sky.material.uniforms.uSun.value, shared.uSunCol.value, shared.uSkyCol.value); return probes.stats; },
  get quality() { return AQ.level; }, set quality(v) { setQuality(v); }, get fillScale() { return comp.fillScale || 1; }, set fillScale(v) { comp.fillScale = v; }, governor: GOV, lookOff: LOOK_OFF, get operator() { return OPS.out; }, placeLook: { get look() { return PLOOK; }, get target() { return PLOOKS.T; }, now() { PLOOKS.at = 0; }, snap() { PLOOKS.at = 0; placeTick(0, shared.uNight.value); const T = PLOOKS.T; Object.assign(PLOOK, { ...T, splitS: [...T.splitS], splitH: [...T.splitH] }); } },   // plan 36 L1; level 0..4 (tests can force one)
  setDay(d) { day = d; }, get day() { return day; }, get crowd() { return townCrowd(); }, get simT() { return simT; }, set simT(v) { simT = v; },
  // plan 22 R6 play gates (tests/play): a ride of this kind under him, facing h; unride takes it away whatever its speed
  rideHere(kind, h = H.yaw, seed = 7) {
    if (ride) this.unride();
    const live = buildVehicle(planVehicle(seed, { kind })); live.g.position.set(H.pos.x, groundAt(WORLD, H.pos.x, H.pos.z), H.pos.z); live.g.rotation.y = h; scene.add(live.g);
    loose.push({ live }); mount({ l: loose.at(-1), now: true }); return ride.live;
  },
  unride() { if (!ride) return; const g = ride.live.g; scene.remove(g); scene.add(hero); hero.visible = true; hero.position.copy(g.position); hero.rotation.set(0, ride.h, 0); ride = null; R.rest(); },
  get mark() { return MARK; }, setMark, mapClick, goMark, teleportTo, landed: null, get landing() { return !!LANDING; }, frontNear: (x, z) => nearestFront(SPIRAL, x, z), frontNamed: (n, x, z) => namedFront(SPIRAL, n, x, z), sites: () => [...SITES].filter(S => walkinOf(S.id)).map(S => { const f = walkinOf(S.id), d = S.doors[0]; S.anchor.updateWorldMatrix(true, false);
    const p = new THREE.Vector3(d[0], 0, d[2] + 1.2).applyMatrix4(S.anchor.matrixWorld), q = new THREE.Vector3(0, 0, -1).transformDirection(S.anchor.matrixWorld);
    return { id: S.id, name: f.name, x: f.x, z: f.z, door: [p.x, p.z], yaw: Math.atan2(-q.x, -q.z), ...doorState(f) }; }), walkins: () => WALKIN.map(f => ({ name: f.name, x: f.x, z: f.z, ...doorState(f) })), shutHere, homeNear, walkinNear,
  mapZoom: d => { mapZoom = Math.max(0, Math.min(MAP_SCALES.length - 1, mapZoom - d)); return MAP_SCALES[mapZoom]; }, get mapView() { return mapView; }, ui,
  cam, use, mount: () => { const v = nearestVehicle(); if (v) mount(v); return !!v; }, enter: () => { const d = nearestDoor(); if (d && !d.shut) enter(d, 0); return !!d && !d.shut; },
  stairs, rig: () => R, move: id => { H.move = id; H.moveT = 0; }, crawl: on => { H.crawl = on; },
  seat: () => nearestSeat(), sit: () => { const st = nearestSeat(); if (st) sitDown(st); return st; }, standUp,   // plan 11 P1.5 tests
  opens,                                               // plan 12 step 3: does this lot (or shop) open; tests/parity/opens.mjs
  // tests/ui-sheet.mjs: stand at the nearest open shop door or open block door; step up to the counter and open the till
  trip(kind) {
    let best = null, bd = 1e9;
    for (const c of chunks.values()) {
      if (c.lod !== 'full' || c.p.zone !== 'city') continue;
      for (const lot of c.p.st.lots) {
        const ws = kind === 'shop' ? lot.shops.filter(sh => opens(lot, sh)).map(sh => { const sd = shopDoorOf(lot, sh); return toW(c, lot, sd.bx, sd.front + 0.6); }) : doorOf(lot).core && opens(lot) ? [{ x: c.p.x + doorOf(lot).x, z: c.p.z + doorOf(lot).z }] : [];
        for (const w of ws) { const e = Math.hypot(w.x - H.pos.x, w.z - H.pos.z); if (e < bd) { bd = e; best = w; } }
      }
    }
    if (best) this.teleport(best.x, best.z); return best;
  },
  // S2 in the town (tests/use-world.mjs): the use points here, stand at one, press a key, read the prompt
  get uw() { return UW; }, get money() { return H.money; }, get satchel() { return satchel; },
  restock(lot) { BOUGHT.delete(`${lot}@${day}`); },   // tests: put back what he bought from that shelf today
  place(x, y, z, yaw) { H.sit = null; H.go = null; H.pos.set(x, y, z); H.yaw = yaw; hero.rotation.y = yaw; cam.yaw = yaw + Math.PI;   /* the lens behind him, as riding keeps it (heading + pi); it stood in front, in his face */ cam.target.set(x, y + 1.4, z); camRig.cut(); },
  key(code) { onKey(code); }, promptHere() { return UW?.prompt(H.pos, H.yaw); },
  counter() { const S = inside?.shop; if (!S) return false; H.pos.x = S.talk.x; H.pos.z = S.talk.z; openShop(); return !!S.open; },
  buy: k => buy(k), ui, satchel, get eater() { return eater; }, eat: id => startEat(id),
  lookAtSomeone() {                                    // tests: stand a few steps from a townsperson, facing them
    for (const n of townsfolk()) {
      if (n.pid == null || n.kind !== 'walk') continue;
      n.p.g.getWorldPosition(_v); const x = _v.x, z = _v.z - 2.6;
      this.teleport(x, z, Math.atan2(0, 2.6) + Math.PI); H.yaw = 0; cam.yaw = Math.PI; return true;
    }
    return false;
  },
  // run the loop n frames at a fixed step (headless renders are slow; the sim must not skip)
  step(n = 1, dt = 1 / 30, draw = true) { drawFrame = draw; for (let k = 0; k < n; k++) { clock.getDelta = () => dt; frame(); } clock.getDelta = THREE.Clock.prototype.getDelta; drawFrame = true; },
  K: { PX, PZ, L, CW, SEA_Y, SHORE_Z, BEACH_Z0 }, plan: (i, j) => { const p = planChunk(WORLD, i, j); markOpen(p); return p; }, doorOf,   // marked: tests can ask opens() before a street is built town: TOWN,
  nearestVehicle, nearestDoor, solidsNear, homeHere, groundAt: (x, z) => groundAt(WORLD, x, z),
  look: setLook,
  // plan 13 light probe (tests/light-probe.mjs): this frame drawn in a debug mode (look.js uDbg: 0 picture, 1 albedo, 2 sun
  // visibility, 3 normal, 4 distance), with no ink, grain, paper mottle or paint, read back as RGBA bytes (bottom row first)
  grab(mode = 0) {
    const U = comp.mat.uniforms, keep = [U.uInkOn.value, U.uGrain.value, U.uCoverage.value, U.uPaint.value, U.uTone.value, shared.uSoft.value];
    U.uInkOn.value = 0; U.uGrain.value = 0; U.uCoverage.value = 0; U.uPaint.value = 0; if (mode) U.uTone.value = 0; shared.uDbg.value = mode;
    comp.render(scene, camera);
    const gl = renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    [U.uInkOn.value, U.uGrain.value, U.uCoverage.value, U.uPaint.value, U.uTone.value, shared.uSoft.value] = keep; shared.uDbg.value = 0;
    return { w, h, px };
  },
  async still(name) { comp.render(scene, camera); const url = canvas.toDataURL('image/png'); await fetch('/__still?name=' + name, { method: 'POST', body: url }); },
  wet: WET, wind: WIND, rainFx: RAIN_FX, surreal: SURREAL, sdoors: SDOORS, paintings: PAINTINGS, birds: BIRDS, shopBirds: SHOP_BIRDS, grounds: SPIRAL?.openGrounds, standBack,   // 35 nature r2
  acoustic: () => { acAt = 0; return acousticNow(soundPlace(H.pos.x, H.pos.z)); },   // the room he is heard in (tests/play/cinema.mjs)
  windShift(dt) { WIND.t += dt; shared.uWind.value.w += dt; },   // tests/light-probe.mjs --motion: the wind's clock alone
  // plan 13 pricing: the same frame drawn with one system off and on in turn (GPU-synced), medians in ms
  priceAB(name, rounds = 7, n = 8) {
    const one = { shafts: v => { comp.shafts = v; }, surf: v => { shared.uSurf.value = v; }, bloom: v => { comp.bloom = v; }, motes: v => { comp.motes = v; }, refl: v => { shared.uRefl.value = v; }, wind: v => { shared.uWind.value.z = v * WIND.s; },
      focus: v => { comp.focus = v ? { on: 1, z: LENS.z } : null; }, water: v => { shared.uWater.value.x = v ? PLOOKS.waterN || 0 : 0; } };   // plan 36 L2, L5
    // plan 20: the detail pass, every live interior's at once (not in 'all'; the runtime's T7 puts each back next frame)
    const detail = v => scene.traverse(o => { if (o.userData.detail && !o.parent?.userData.detail) o.visible = !!v; });
    // 'all': every plan 13 system at once (air, PCSS spread, surfaces, shafts, bloom, motes, reflections, wind), back to what it was after
    const was = { shafts: comp.shafts, surf: shared.uSurf.value, bloom: comp.bloom, motes: comp.motes, refl: shared.uRefl.value, air: shared.uAir.value.w, sp: shared.uShadowP.value.w };
    const set = name === 'detail' ? detail : name === 'all' ? v => { for (const k in one) one[k](v ? (k === 'wind' ? 1 : was[k]) : 0); shared.uAir.value.w = v * was.air; shared.uShadowP.value.w = v * was.sp; } : one[name];
    if (!set) return null;
    const gl = renderer.getContext(), px = new Uint8Array(4), keep = name === 'all' || name === 'detail' ? 1 : { ...was, wind: 1 }[name], T = [[], []];
    const draw = () => { comp.render(scene, camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
    // off and on take turns going first, and the cost is the median of each round's own difference (a slow spell on a
    // shared machine lands in one round, not in one side)
    for (let r = 0; r < rounds; r++) for (const v of r % 2 ? [1, 0] : [0, 1]) { set(v); draw(); const t = performance.now(); for (let i = 0; i < n; i++) draw(); T[v].push((performance.now() - t) / n); }
    set(keep); const med = a => [...a].sort((x, y) => x - y)[a.length >> 1];
    const d = T[1].map((t, r) => +(t - T[0][r]).toFixed(2));
    return { off: +med(T[0]).toFixed(2), on: +med(T[1]).toFixed(2), cost: +med(d).toFixed(2), d };
  },
  light() { return { M: shared.uShadowM.value.elements.slice(), key: shared.uKeyDir.value.toArray(), on: shared.uShadowOn.value, tx: shared.uShadowP.value.x }; },   // tests/glitch.mjs: the sun shadow's frame
  stats() { let meshes = 0; scene.traverse(o => { if (o.isMesh && o.visible) meshes++; }); return { meshes, chunks: chunks.size, full: [...chunks.values()].filter(c => c.lod === 'full').length, built: building, calls: lastCalls, lamps: lampN }; },
  get moon() { return moonState; },
};
mountOccupancy(world, { solids: () => S3, plan: SPIRAL?.plan, dz: SPIRAL?.dz, seed: WORLD, mindLOD, agentsIn: townAgentsIn(TOWN), staffOf: townStaffAt(TOWN), extra: homePlaces(TOWN), hero: () => H.pos, clock: () => ({ hour, day, year: TOWN.year }), low: LOW, body: (sd, o) => crowdBase && makePerson(crowdBase, genPerson(sd, o)) });   // S5 people in buildings (world/occupancy.js)
boot().catch(e => { document.getElementById('curtain').textContent = 'could not start: ' + e.message; console.error(e); });
