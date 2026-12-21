// n1m21n room: play as the man. The room is home; its doorway leads to the gallery halls.
import * as THREE from 'three';
import { makeCompositor, shared } from './look.js';
import { makeSecondary } from './secondary.js';
import { makeMusic } from './music.js';
import { makePhysics } from './physics.js';
import { ARM_PLAY, buildRoom, stool, W as RW, D as RD } from './room.js';
import { furnish } from './furniture.js';
import { makeOutfits, SLOTS, WEEK, DAYS } from './outfits.js';
import { makeSnake, BED as SNAKE_BED } from './snake.js';
import { wardrobe as makeWardrobe, WARD as WD } from './wardrobe.js';
import { makeNav } from './nav.js';
import { buildGallery } from './gallery.js';
import { makeMoodPanel } from './moodpanel.js';
import { buildAnnex, ANNEX } from './annex.js';
import { buildProps } from './props.js';
import { loadMan } from './man.js';
import { makePlayer, VIEW_LABEL } from './player.js';
import { GUITAR_AT, ACTS, applyAct } from './acts.js';
import { makeReading } from './reading.js';
import { makeTelly } from './telly.js';
import { makePortals } from './portal.js';
import { buildNature, NATURE_ENTRY, SCENE_DOT } from './nature.js';
import { CITY_ENTRY, inCity } from './city-at.js';
import { makeDoors } from './doors.js';
import { makeSfx } from './sfx.js';
import { songFor } from './instruments/engine.js';
import { sax as makeSax, flute as makeFlute, windStand, drumMachine, placeFlute, SAX_AT, ON_STAND } from './instruments/props.js';
import { makeRoutine, istNow, istClock, mood } from './routine.js';
import { makeUtilityAI } from './sim/utility.js';
import { makeSimCore } from './sim/core.js';
import { mindToMusicProfile, expressMidiSong } from './sim/music_mind.js';
import { ACTIVITIES } from './sim/data/activities.gen.js';
import { MIDI_PIECES } from './sim/data/midi.gen.js';
import { makeStorage } from './sim/persist.js';
import { makeLife } from './sim/life.js';
import { makeNudges } from './sim/nudges.js';
import { makePosture } from './sim/posture.js';
import { makeThoughts } from './thoughts.js';
import { makeDirector } from './camera-director.js';
import { pullFocus, STRONG_F } from './world/lens.js';
import { shoulderR } from './world/bodyspace.js';   // collision -> room: the man's room to pass is his own shoulder width (body survey), not a typed 0.26
import { makeErrands } from './errands/playback.js';
import { makeFeed } from './errands/feed.js';
import { makeBeats, moodClass, withBreaks, TABLE as BEAT_TABLE } from './beats.js';
import { PAL, skyTex } from './textures.js';
import { settings, mountSettings } from './settings.js';

const sfx = makeSfx();
const boot = window.boot || { step() {}, ready() {} };            // loading screen (index.html)
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
// phones: the four-pass toon render is fill-rate bound; start sharp and only trade resolution when it buys frames
const TOUCH = matchMedia('(pointer: coarse)').matches;
const QDPR = { fast: [1, 1], auto: [2, TOUCH ? 1.5 : 1], sharp: [2, 2] }[settings.get('look.quality')] || [2, TOUCH ? 1.5 : 1];   // settings: quality (reload)
const DPR_MAX = Math.min(devicePixelRatio, QDPR[0]);
let DPR_MIN = Math.min(DPR_MAX, QDPR[1]);
let dpr = DPR_MAX;
renderer.setPixelRatio(dpr);
renderer.outputColorSpace = THREE.SRGBColorSpace;
const comp = makeCompositor(renderer, { samples: TOUCH ? 2 : 4 });
const scene = new THREE.Scene();
scene.background = new THREE.Color('#0A0618');
const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 120);
// settings: look applies live (style = print or painted pass, film grain)
const applyLook = st => { const on = st.look.style === 'paint' ? 1 : 0; comp.mat.uniforms.uPaint.value = on; shared.uSoft.value = on; comp.mat.uniforms.uGrain.value = st.look.grain; };
applyLook(settings.all()); settings.on((path, v, st) => applyLook(st));

// ---------- world
const solids = [];                                             // [x0, z0, x1, z1] boxes on the floor plan
const solid = (x0, z0, x1, z1) => solids.push([x0, z0, x1, z1]);
const disc = (x, z, r) => solid(x - r, z - r, x + r, z + r);
boot.step(0.15, 'laying the floor');
const { room, shelf, lamp, walls, win, kb, gt } = buildRoom();
scene.add(room);
room.updateMatrixWorld(true);
for (const w of walls) { const b = new THREE.Box3().setFromObject(w); if (b.min.y < 1) solid(b.min.x, b.min.z, b.max.x, b.max.z); }
const snk = makeSnake(); scene.add(snk.group);
disc(SNAKE_BED.x, SNAKE_BED.z, SNAKE_BED.r);                    // its cushion
solid(0.4, -3, 2.2, -2.45);                                     // record shelf
solid(-0.95, -2.8, 0.35, -2.4);                                 // keyboard
disc(2.55, -1.9, 0.28); disc(3.35, -2.5, 0.28); disc(3.5, -1.0, 0.24); disc(-3.36, 2.36, 0.4);
// the new instruments (instruments/props.js): a sax + flute stand on the open floor left of the rug, well clear of every
// other control (the music corner is full), and a drum machine on a record crate on the shelf beside the turntable
// (built in his frame at the DRUMS station, so it stands where he does)
const STAND_AT = [-1.75, 0.35], wstand = windStand(); wstand.position.set(STAND_AT[0], 0, STAND_AT[1]); room.add(wstand);
const saxObj = makeSax(), fluteObj = makeFlute();
const rackSax = () => { wstand.add(saxObj); saxObj.position.set(...ON_STAND.sax.pos); saxObj.rotation.set(0, ON_STAND.sax.rotY, 0); };
const rackFlute = () => { wstand.add(fluteObj); fluteObj.position.set(...ON_STAND.flute.pos); fluteObj.rotation.set(0, 0, ON_STAND.flute.rotZ); };
rackSax(); rackFlute();
disc(STAND_AT[0], STAND_AT[1], 0.17);
const DRUM_AT = [0.75, -2.13], dmach = drumMachine(); dmach.position.set(DRUM_AT[0], 0, DRUM_AT[1]); dmach.rotation.y = Math.PI; room.add(dmach);
const F = furnish({ room, walls, solid, W: RW, D: RD });
// wardrobe: back to the right wall between the lamp and the doorway, opening into the room (-x)
const ward = makeWardrobe(); ward.group.position.set(RW / 2 - 0.05 - WD.d / 2, 0, 0); ward.group.rotation.y = -Math.PI / 2; room.add(ward.group);
solid(RW / 2 - 0.05 - WD.d, -WD.w / 2 - 0.02, RW / 2, WD.w / 2 + 0.02);
disc(F.CHAIR.x, F.CHAIR.z, 0.26);
const props = buildProps({ solid, disc });                   // phone, watering can, easel (solids before the nav grid)
scene.add(props.group);
const st0 = stool(); st0.position.set(props.spots.EASEL.x, 0, props.spots.EASEL.z); scene.add(st0);
disc(props.spots.EASEL.x, props.spots.EASEL.z, 0.22);
const STOOL = props.spots.EASEL;

boot.step(0.3, 'hanging the gallery');
const gallery = await buildGallery({ walls, solid });
scene.add(gallery.group);
const annex = buildAnnex({ walls, solid });                   // bathroom + kitchen off the corridor
scene.add(annex.group);
const nature = buildNature({ walls, solid });                 // endless peaceful nature expanse, west of the house (portal)
scene.add(nature.group);
let city = null;                                              // the lane south of the house: not built until he goes there (loadCity)

boot.step(0.5, 'waking him up');
const man = await loadMan();
const secondary = makeSecondary(man);
man.pose('stand');
scene.add(man.root);
const fits = makeOutfits(man);                                   // today's look (weekday, or what he picked today)
window.man = man;

const utility = makeUtilityAI();
// SHADOW MODE: the sim core persists, catches up while he's away and journals what he does. Nothing in the site reads it yet.
const simCore = makeSimCore({ seed: 2026, storage: makeStorage(), instability: { enabled: false }, gridBounds: { minX: -6, maxX: 46, minZ: -21, maxZ: 9 } });
let simAway = null, simDoing = null, simSaved = 0;
// THE SHARED CHARACTER: one canonical life, a pure function of (seed, real clock), identical for every visitor.
// THE TOWN (its history, and the life that reads it) is not part of opening the room: loadTown() brings it in once you are inside.
// Until then he follows the clock's plan and the panels read this tab's own core.
let lifeImpl = null;
const simLife = { at: ms => (lifeImpl ? lifeImpl.at(ms) : simCore), since: (a, b) => lifeImpl?.since(a, b) ?? null, setEvents: l => lifeImpl?.setEvents(l), get core() { return lifeImpl?.core ?? null; } };
const nudges = makeNudges({ onChange: list => simLife.setEvents(list) });          // visitors' pushes join the one shared life
let townLoading = null, settingsUI = null;
// the world (/world) is its own page: fetch its files while you are in the room, so switching to it is quick
function prefetchWorld() {
  const net = navigator.connection;
  if (net?.saveData || /2g/.test(net?.effectiveType || '')) return;
  fetch('/world').then(r => (r.ok ? r.text() : '')).then(html => {
    for (const el of new DOMParser().parseFromString(html, 'text/html').querySelectorAll('script[src^="/assets/"], link[rel="modulepreload"][href^="/assets/"]'))
      fetch(el.getAttribute('src') || el.getAttribute('href'), { priority: 'low' }).then(r => r.arrayBuffer()).catch(() => {});
  }).catch(() => {});
}
function loadTown() {
  return townLoading ||= (async () => {
    const [{ society, warmSociety }, checkpoints] = await Promise.all([import('./society/live.js'),
      fetch(import.meta.env.BASE_URL + 'sim/life.json').then(r => (r.ok ? r.json() : null)).catch(() => null)]);
    await warmSociety();
    const life = makeLife({ checkpoints, society: society() });
    life.setEvents(nudges.events);
    await life.catchUp();
    life.setEvents(nudges.events);                                // any that arrived while he caught up
    lifeImpl = life;
    settingsUI?.setSociety(society());
    try {
      const last = +localStorage.getItem('n1m21n.lastVisit') || 0;
      simAway = last ? life.since(last) : null;
      localStorage.setItem('n1m21n.lastVisit', String(Date.now()));
    } catch (e) { console.warn('sim life failed', e); }
  })().catch(e => console.warn('town failed to load', e));
}
addEventListener('pagehide', () => { try { simCore.save(); } catch {} });
const posture = makePosture({ getMotives: () => utility.motives, getSnakePos: () => snk.head.position });
let navNow = makeNav(solids, shoulderR(false)), navBias = 0;
const nav = { path: (...a) => navNow.path(...a), free: (x, z) => navNow.free(x, z), setBias: v => { navBias = v; navNow.setBias(v); } };
const navSolids = solids.slice();                              // as baked: without the doors added below
const ROUTE_BIAS = { anxious: -0.6, lonely: -0.5, sad: -0.35, given_up: -0.4, uneasy: -0.4, embarrassed: -0.5, joyful: 0.5, excited: 0.5, proud: 0.4, triumph: 0.5, delighted: 0.35, restless: 0.3 };   // <0 hugs walls, >0 takes the open floor
for (const b of solids) simCore.grid?.blockRect(b[0], b[1], b[2], b[3]);   // the real furniture in the sim's grid
// rooms whose walls are cut away Sims-style (the ones facing the camera); the gallery's halls keep the spring arm
const rooms = [{ name: 'room', box: [-RW / 2, -RD / 2, RW / 2, RD / 2] }, ...Object.entries(ANNEX.rooms).map(([name, box]) => ({ name, box }))];
// short beats over the long acts (beats.js), picked by his mood in the shared life (the IST clock alone without the sim)
const beatMood = () => { try { const c = SIM_MODE === 'life' ? simLife.at(Date.now()) : SIM_MODE === 'local' ? simCore : null; return moodClass(c ? { emotion: c.emotion.current, affect: c.affect, motives: c.motives, clock: mood() } : { clock: mood() }); } catch { return 'calm'; } };
const beats = makeBeats({ mood: beatMood });
const player = makePlayer({ man, scene, camera, canvas, solids, walls, nav, onTap, rooms, posture, beats });
window.player = player;                                         // dev
// doors go in after the nav grid is baked: routes run through them, he stops and pushes them open on the way
const doors = makeDoors({ scene, walls, solids, player, man });
for (const d of gallery.doorways) doors.door(d);

// ---------- stations (things to do)
const $ = id => document.getElementById(id);
boot.step(0.7, 'dusting the records');
const music = await (await fetch('/data/music.json')).json();
const thoughts = (await (await fetch('/data/thoughts.json')).json()).thoughts;
const night = () => { const { h } = istNow(); return h >= 19 || h < 6; };     // his night: India time

const CLOSE = '<div class="cbar"><button class="x" id="cardx" aria-label="close (esc)" title="close · esc"><svg viewBox="0 0 16 16"><path d="M3 3l10 10M13 3L3 13"/></svg></button></div>';
function card(html) { sfx.fx('card'); $('card').classList.remove('fitc'); $('card').innerHTML = CLOSE + html; $('card').hidden = false; $('cardx').onclick = closeCard; player.st.frozen = true; }
let afterClose = null;
function closeCard() { if (!$('card').hidden) sfx.fx('card'); $('card').hidden = true; $('card').innerHTML = ''; player.st.frozen = false; const f = afterClose; afterClose = null; f?.(); }

// record player: the turntable's label wears the cover of whatever is on
const label = shelf.userData.label;
const covers = new THREE.TextureLoader();
const deck = makeMusic({
  data: music, cardEl: $('card'), card, closeCard, onTrack: a => covers.load('/' + a.cover['400'], tx => {
    tx.colorSpace = THREE.SRGBColorSpace;
    const u = label.material.uniforms; u.uMap.value?.dispose(); u.uMap.value = tx; u.uHasMap.value = 1; u.uColor.value.set('#ffffff');
  }),
});
const audio = deck.audio;

const soon = what => () => toast(`${what} — coming next`);
// halls are reached by portal: it opens in front of him, he steps through and out just inside the hall's way in
const portals = makePortals({ scene, player, man, camera });
const goHall = z => portals.go(z.entry.x, z.entry.z, z.entry.heading);
// isolated realms (endless nature & procedural city) are reached seamlessly through a spiral portal
const ROOM_DOOR = { x: 0.3, z: 1.2, heading: 0 };
const realmOf = p => (nature.inside(p) ? 'nature' : inCity(p) ? 'city' : 'house');
let cityLoading = null, goSeq = 0;
const loadCity = () => cityLoading ||= import('./city.js').then(m => {
  const from = solids.length;
  const built = m.buildCity({ solid }); scene.add(built.group);
  navSolids.push(...solids.slice(from)); navNow = makeNav(navSolids, shoulderR(false)); navNow.setBias(navBias);
  return (city = built);
}).catch(e => { cityLoading = null; console.warn('city failed to load', e); });
const goTo0 = player.goTo;
player.goTo = (x, z, o = {}) => {
  const fromR = realmOf(player.pos), toR = realmOf({ x, z }), seq = ++goSeq;
  if (toR === 'city' && !city) { loadCity().then(c => { if (c && seq === goSeq) player.goTo(x, z, o); }); return [x, z]; }
  if (portals.busy || fromR === toR) return goTo0(x, z, o);
  const e = toR === 'nature' ? NATURE_ENTRY : toR === 'city' ? CITY_ENTRY : ROOM_DOOR;
  portals.go(e.x, e.z, e.heading).then(() => goTo0(x, z, o));
  return [x, z];
};
// pinboard timeline: eras are the gallery halls (pick one -> he walks into it); milestones link out
const links = await (await fetch('/data/links.json')).json();
const PIN = { x: -3.47, z: -0.38, heading: -Math.PI / 2, act: 'pin', out: [-3.1, -0.38] };
const halls = gallery.zones.filter(z => z.frames);
const span = z => { const y = (z.title.match(/\d{4}/g) || []).map(Number); return [y[0], (z.title.match(/[–-]\s*(\d{2,4})\b/) ? y.at(-1) : y[0])]; };
function openTimeline() {
  if (player.st.seated === PIN) return player.stand();
  player.sit(PIN);
  const pins = links.timeline.slice().sort((a, b) => a.from - b.from);
  const y0 = 2017, y1 = 2026, pc = y => ((y - y0) / (y1 - y0 + 1) * 100).toFixed(2) + '%';
  card(`<div class="tline"><div class="chead"><p class="cap">timeline</p><p class="meta">pick an era · a portal takes you to its hall</p></div>
    <div class="eras">${halls.map((z, i) => { const [a, b] = span(z); return `<button class="era e${i % 6}" data-h="${i}" style="left:${pc(a)};width:calc(${pc(b + 1)} - ${pc(a)})"><b>${z.title.replace(/ · .*/, '')}</b><i>${z.frames.length} works</i></button>`; }).join('')}</div>
    <div class="years">${Array.from({ length: y1 - y0 + 1 }, (_, i) => `<span style="left:${pc(y0 + i)}">’${String(y0 + i).slice(2)}</span>`).join('')}</div>
    <ol class="pins">${pins.map(p => `<li><span class="yr">${p.from}${p.to ? '–' + String(p.to).slice(2) : ''}</span><span class="k k-${p.kind}">${p.kind}</span>
      ${p.url ? `<a href="${p.url}" target="_blank" rel="noopener">${p.label} ↗</a>` : p.kind === 'music' ? `<button class="lk" data-music>${p.label} ♪</button>` : `<span>${p.label}</span>`}</li>`).join('')}</ol></div>`);
  afterClose = () => { if (player.st.seated === PIN) player.stand(); };
  $('card').querySelectorAll('.era').forEach(el => { el.onclick = () => { const z = halls[+el.dataset.h]; afterClose = null; closeCard(); goHall(z); toast(`→ ${z.title}`); }; });
  $('card').querySelector('[data-music]')?.addEventListener('click', () => { afterClose = null; closeCard(); deck.openCrate(); });
}

// desk: the monitor shows infinitedevices.org; a link chip shows while he sits there
const infLink = Object.assign(document.createElement('a'), { id: 'inf', href: 'https://infinitedevices.org', target: '_blank', rel: 'noopener', hidden: true, textContent: 'open infinitedevices.org ↗' });
$('stack').append(infLink);
Object.assign(F.CHAIR, { enter: () => { infLink.hidden = false; }, leave: () => { infLink.hidden = true; } });

boot.step(0.85, 'warming up the tv');
const reading = await makeReading({ man, player, card, closeCard, toast: (...a) => toast(...a) });
const telly = await makeTelly({ man, player, screen: F.tvScreen, noise: F.tvNoise, zones: gallery.zones, goHall });
{ const on = telly.TV.enter; telly.TV.enter = s => { on(s); player.st.yaw = telly.TV.heading + Math.PI; player.st.pitch = 0.3; }; }   // over his shoulder at the screen

// standing activities: he stays where he is and does the thing (acts.js); `out` = step back from it
const WINDOW = { x: -1.7, z: -2.4, heading: Math.PI, act: 'think', out: [-1.7, -2.0] };
const KEYS = { x: -0.3, z: -2.1, heading: Math.PI, act: 'keys', out: [-0.3, -1.7] };
const body = gt.userData.body, rack = { p: body.position.clone(), r: body.rotation.clone() };
const GUITAR = {
  x: 2.2, z: -1.35, heading: -0.75, act: 'guitar', out: [2.0, -1.1],
  enter: () => { man.root.add(body); body.position.set(...GUITAR_AT.pos); body.rotation.set(0, 0, GUITAR_AT.rotZ); },
  leave: () => { gt.add(body); body.position.copy(rack.p); body.rotation.copy(rack.r); },
};
// sax and flute: he takes one off the stand and plays standing beside it, facing the rug; drums: at the crate
const SAX = { x: -1.22, z: 0.4, heading: Math.PI / 2 + 0.35, act: 'sax', out: [-0.95, 0.75],
  enter: () => { man.root.add(saxObj); saxObj.position.set(...SAX_AT.pos); saxObj.rotation.set(0, 0, 0); }, leave: rackSax };
const FLUTE = { x: -1.22, z: 0.4, heading: Math.PI / 2 + 0.15, act: 'flute', out: [-0.95, 0.75],
  enter: () => { man.root.add(fluteObj); placeFlute(fluteObj); }, leave: rackFlute };
let windNext = 'sax';
const windAct = () => { if (player.st.seated) return player.stand(); player.sit(windNext === 'sax' ? SAX : FLUTE); windNext = windNext === 'sax' ? 'flute' : 'sax'; };
const DRUMS = { x: DRUM_AT[0], z: DRUM_AT[1], heading: Math.PI, act: 'drums', out: [DRUM_AT[0], -1.75] };
// wardrobe: he opens it, runs a hand along the rail, turns round to show the look; the outfit panel (#card.fitc) picks
// hat / upper / lower / shoes, a weekday's look or a shuffle. Every change spins him once; picks hold for today (IST)
const WARD = { x: RW / 2 - 0.05 - WD.d - 0.42, z: 0, heading: Math.PI / 2, act: 'wardrobe', out: [RW / 2 - 1.4, 0],
  enter: () => { ward.open(true); ward.pick(fits.now); sfx.fx('creak'); }, leave: () => { ward.open(false); sfx.fx('creak'); } };
const SLOT_LABEL = { hat: 'hat', upper: 'top', lower: 'bottoms', shoes: 'shoes' };
const sameFit = (a, b) => Object.keys(SLOTS).every(k => a[k] === b[k]);
function openWardrobe() {
  if (player.st.seated === WARD) return closeCard();
  if (player.st.seated) player.stand();
  WARD.twirlAt = 0; player.sit(WARD);
  player.st.yaw = WARD.heading + Math.PI; player.st.pitch = 0.22;   // the camera comes round to his front (he turns to face it)
  const today = fits.today().day;
  const row = slot => `<div class="frow" data-slot="${slot}"><div class="fh"><b>${SLOT_LABEL[slot]}</b><span class="fname"></span></div>
    <div class="sws" role="radiogroup" aria-label="${SLOT_LABEL[slot]}">${SLOTS[slot].map(it => `<button class="sw${it.id === 'none' ? ' none' : ''}" role="radio" data-id="${it.id}" aria-label="${it.name}" title="${it.name}" style="--sw:${it.sw}"></button>`).join('')}</div></div>`;
  card(`<div class="fit"><div class="chead"><p class="cap">wardrobe</p><p class="meta fday"></p></div>
    <div class="days" role="group" aria-label="a look for each day">${DAYS.map((d, i) => `<button class="day${i === today ? ' today' : ''}" data-day="${i}" aria-label="${d}'s look" title="${d}'s look">${d.slice(0, 3)}</button>`).join('')}</div>
    ${Object.keys(SLOTS).map(row).join('')}
    <div class="fbar"><button class="shuf">shuffle</button><button class="done">done</button></div></div>`);
  const el = $('card'); el.classList.add('fitc');
  const paint = () => {
    const now = fits.now, d = WEEK.findIndex(w => sameFit(w, now));
    for (const r of el.querySelectorAll('.frow')) {
      const slot = r.dataset.slot, it = SLOTS[slot].find(o => o.id === now[slot]);
      r.querySelector('.fname').textContent = it?.name || '';
      for (const b of r.querySelectorAll('.sw')) b.setAttribute('aria-checked', b.dataset.id === now[slot]);
    }
    for (const b of el.querySelectorAll('.day')) b.setAttribute('aria-pressed', +b.dataset.day === d);
    el.querySelector('.fday').textContent = d < 0 ? 'your pick · holds for today' : d === today ? `${DAYS[d]}'s look · today` : `${DAYS[d]}'s look`;
    ward.pick(now);
  };
  const wear = f => { fits.apply(f); fits.save(); WARD.twirlAt = performance.now(); sfx.fx('rustle', 0.1); man.face('delighted'); paint(); };
  el.querySelectorAll('.sw').forEach(b => { b.onclick = () => wear({ [b.closest('.frow').dataset.slot]: b.dataset.id }); });
  el.querySelectorAll('.day').forEach(b => { b.onclick = () => wear(fits.weekday(+b.dataset.day)); });
  el.querySelector('.shuf').onclick = () => { let f; do f = fits.random(); while (sameFit(f, fits.now)); wear(f); };
  el.querySelector('.done').onclick = closeCard;
  afterClose = () => { el.classList.remove('fitc'); if (player.st.seated === WARD) player.stand(); };
  paint();
}
function lookOut() {
  const pool = thoughts.filter(t => t.when === 'any' || t.when === (night() ? 'night' : 'day'));
  WINDOW.text = pool[Math.floor(Math.random() * pool.length)].text;
  player.sit(WINDOW);
}
const stations = [
  {
    label: 'records', obj: shelf, p: [1.3, -2.05], face: [1.3, -2.8], r: 1.1, act: () => { sfx.fx('crate'); deck.openCrate(); man.face('delighted'); },
  },
  { label: 'lamp', obj: lamp, p: [2.7, -0.75], face: [3.5, -1.0], r: 1.0, act: () => { sfx.fx('lamp'); const on = shared.uLamp.value < 0.5; shared.uLamp.value = on ? 1 : 0; lamp.userData.pool.visible = on; F.desk.userData.lamp.userData.pool.visible = on; } },
  {
    label: 'look outside', seat: WINDOW, obj: win, p: [WINDOW.x, WINDOW.z], face: [-1.7, -3], r: 1.2, act: () => {
      if (player.st.seated) return player.stand();
      lookOut();
    },
  },
  { label: 'pet the snake', obj: snk.group, p: [0, 0], live: () => snk.head.position, r: 1.1, act: () => { snk.pet(); sfx.fx('hiss'); toast('sss…'); man.face('delighted'); } },
  { label: 'play guitar', seat: GUITAR, obj: gt, p: [GUITAR.x, GUITAR.z], face: [2.55, -1.9], r: 1.0, act: () => (player.st.seated ? player.stand() : player.sit(GUITAR)) },
  // one control for the stand: each go alternates sax and flute (the label says which); the flute entry is hidden and only
  // there so 'stand up' finds his seat and the act checks see both
  { get label() { return 'play ' + windNext; }, seat: SAX, obj: wstand, p: [SAX.x, SAX.z], face: STAND_AT, r: 1.0, act: windAct },
  { label: 'play flute', seat: FLUTE, obj: wstand, p: [FLUTE.x, FLUTE.z], face: STAND_AT, r: 1.0, hidden: true, act: windAct },
  { label: 'drum machine', seat: DRUMS, obj: dmach, p: [DRUMS.x, DRUMS.z], face: [DRUM_AT[0], -2.7], r: 0.9, act: () => (player.st.seated ? player.stand() : player.sit(DRUMS)) },
  { label: 'play keys', seat: KEYS, obj: kb, p: [KEYS.x, KEYS.z], face: [-0.3, -2.6], r: 1.1, act: () => (player.st.seated ? player.stand() : player.sit(KEYS)) },
  { label: 'computer', seat: F.CHAIR, obj: [F.desk, F.chair], p: [F.CHAIR.x, F.CHAIR.z - 0.5], r: 1.0, act: () => (player.st.seated ? player.stand() : player.sit(F.CHAIR)) },
  { label: 'lie down', seat: F.BED, obj: F.bed, p: F.BED.out, face: [F.BED.x, -1.9], r: 1.2, act: () => (player.st.seated ? player.stand() : player.sit(F.BED)) },
  { label: 'books', seat: reading.READ, obj: F.bookshelf, p: [reading.READ.x, reading.READ.z], face: [-3.9, 1.25], r: 1.1, act: reading.open },
  { label: 'watch tv', seat: telly.TV, obj: [F.tv, F.beanBag], p: [telly.TV.x, telly.TV.z - 0.6], face: [2.05, 2.8], r: 1.1, act: () => (player.st.seated ? player.stand() : player.sit(telly.TV)) },
  { label: 'wardrobe', seat: WARD, obj: ward.group, p: [WARD.x, WARD.z], face: [RW / 2, 0], r: 1.1, act: openWardrobe },
  { label: 'timeline', seat: PIN, obj: F.pinboard, p: [PIN.x, PIN.z], face: [-4, -0.35], r: 1.1, act: openTimeline },
];
for (const f of gallery.frames) stations.push({
  label: 'look', obj: f.group, p: [f.pos.x, f.pos.z], face: [f.look.x, f.look.z], r: 1.2, frame: f, act: () => {
    const w = f.work;
    card(`${w.video ? `<video src="${w.video}" autoplay loop muted playsinline></video>` : `<img src="${w.img}" alt="">`}
      <p class="cap">${w.caption || 'untitled'}</p><p class="meta">${w.date}${w.url ? ` · <a href="${w.url}" target="_blank" rel="noopener">open post ↗</a>` : ''}</p>`);
  },
});
stations.push(
  { get label() { return 'next scene · ' + nature.scene; }, obj: nature.projector, p: [nature.projector.position.x, nature.projector.position.z], face: [nature.projector.position.x, nature.projector.position.z], r: 1.0,
    act: () => { nature.next(); sfx.fx('lamp'); } },
  { label: 'sit and listen', seat: nature.seat, obj: nature.bench, p: nature.seat.out, face: [nature.seat.x, nature.seat.z], r: 1.0, act: () => (player.st.seated ? player.stand() : player.sit(nature.seat)) },
  { label: 'back to the room', p: [NATURE_ENTRY.x + 0.2, NATURE_ENTRY.z], face: [NATURE_ENTRY.x - 1, NATURE_ENTRY.z], r: 0.9, act: () => showMarker(player.goTo(0.3, 1.2)) },
);
for (const b of gallery.benches) stations.push({ label: 'sit on the bench', seat: b.seat, obj: b.obj, p: b.seat.out, face: b.face, r: 1.1, act: () => (player.st.seated ? player.stand() : player.sit(b.seat)) });
stations.push(...doors.stations());
// annex: bathroom (wash, brush, loo, shower) and kitchen (tea, cook, fridge, eat at the table). The camera swings behind him for the private ones
{
  const A = annex.spots, O = annex.objs, behind = s => () => { player.st.yaw = s.heading + Math.PI; };
  Object.assign(A.LOO, { enter: behind(A.LOO), leave: () => sfx.fx('flush') });
  Object.assign(A.BRUSH, { enter: behind(A.BRUSH) });
  Object.assign(A.SHOWER, { enter: behind(A.SHOWER) });
  Object.assign(A.FRIDGE, { enter: () => sfx.fx('fridge') });
  const use = (label, s, obj) => stations.push({ label, seat: s, obj, p: [s.x, s.z], face: [s.x + Math.sin(s.heading), s.z + Math.cos(s.heading)], r: 1.1, act: () => (player.st.seated ? player.stand() : player.sit(s)) });
  use('wash face', A.WASH, [O.sink, O.mirror]); use('use the loo', A.LOO, O.loo); use('shower', A.SHOWER, O.shower);
  use('make tea', A.TEA, O.hob); use('open the fridge', A.FRIDGE, O.fridge);
  use('cook', A.COOK, O.pan); use('brush teeth', A.BRUSH, O.toothbrush);
  const P = props.spots, PO = props.objs;
  Object.assign(P.PHONE, { enter: () => sfx.fx('click') });
  stations.push({ label: 'make a call', seat: P.PHONE, obj: PO.phone, p: [P.PHONE.x, P.PHONE.z], face: [P.PHONE.x, P.PHONE.z + 0.5], r: 1.1, act: () => (player.st.seated ? player.stand() : player.sit(P.PHONE)) });
  stations.push({ label: 'water the plant', seat: P.PLANT, obj: PO.plant, p: P.PLANT.out, face: [-3.36, 2.36], r: 1.2, act: () => (player.st.seated ? player.stand() : player.sit(P.PLANT)) });
  stations.push({ label: 'paint', seat: P.EASEL, obj: [...PO.easel, st0], p: [P.EASEL.x, P.EASEL.z], face: [P.EASEL.x, P.EASEL.z + 0.6], r: 1.1, act: () => (player.st.seated ? player.stand() : player.sit(P.EASEL)) });
  stations.push({ label: 'eat', seat: A.EAT, obj: O.table, p: A.EAT.out, face: [A.EAT.x - 1, A.EAT.z], r: 1.2, act: () => (player.st.seated ? player.stand() : player.sit(A.EAT)) });
}
// his day on India time (routine.js): where he walks to and how he starts each thing
const at = (seat, face) => ({ seat, at: seat.out || [seat.x, seat.z], face, start: () => player.sit(seat) });
const atA = s => ({ ...at(s, [s.x + Math.sin(s.heading), s.z + Math.cos(s.heading)]), at: s.act === 'eat' ? s.out : [s.x, s.z] });   // annex: walks right up to it (the chair: beside it)
// a visitor playing with an object is recorded as part of their visit (sim/nudges.js posts one summary when they leave)
const NUDGE_OF = { 'play guitar': 'guitar', 'play sax': 'guitar', 'play flute': 'guitar', 'drum machine': 'records', 'play keys': 'keys', records: 'records', 'watch tv': 'tv', 'pet the snake': 'snake', 'look outside': 'window', books: 'read', computer: 'work', eat: 'eat', 'make tea': 'tea', cook: 'cook', 'open the fridge': 'fridge',
  shower: 'shower', 'brush teeth': 'brush', 'wash face': 'wash', 'use the loo': 'loo', wardrobe: 'dress', 'sit on the bench': 'bench', look: 'gallery_view', 'lie down': 'sleep', lamp: 'lamp', sit: 'sit', timeline: 'timeline',
  'make a call': 'phone_call', 'water the plant': 'water_plant', paint: 'art_refine' };   // every thing he can use
const visitBonus = {};                                              // what this visitor's own play just did to his numbers, shown to them only (fades; cleared when he goes live)
for (const st of stations) {
  const act = NUDGE_OF[st.label]; if (!act) continue;
  const orig = st.act;
  st.act = (...a) => {
    const starting = !player.st.seated, r = orig.apply(st, a);
    if (starting) { nudges.play(act); for (const [k, v] of Object.entries(ACTIVITIES[act]?.rewards || {})) visitBonus[k] = Math.max(-0.6, Math.min(0.6, (visitBonus[k] || 0) + v * 0.2)); if (act === 'lamp' || act === 'sit' || act === 'timeline') visitBonus.fun = Math.min(0.6, (visitBonus.fun || 0) + 0.02); }
    return r;
  };
}
// the piece he plays while seated at an instrument. The life picks a reference piece for his mood (sim/data/midi.gen.js);
// the note engine (instruments/) composes a new 2-3 minute piece in that mood, the same one for every visitor that hour, and
// sfx plays it on Infinite's synth node sounds. Hands on (or if the shared life is elsewhere) the same mood weighting picks, once per sitting
const INSTRUMENT_OF = { keys: 'piano', guitar: 'guitar', sax: 'sax', flute: 'flute', drums: 'drums' };
let sitPiece = null, sitSeat = null;
function playedPiece() {
  const seat = player.st.seated, act = seat?.act, inst = INSTRUMENT_OF[act];
  if (!inst) { sitSeat = null; return null; }
  let core; try { core = SIM_MODE === 'life' ? simLife.at(Date.now()) : simCore; } catch { return null; }      // the life is still loading
  const lifeAct = act === 'keys' ? 'keys' : 'guitar';
  let id = routine.mine && variant(core.doing) === act ? core.piece : null;
  if (!id) { if (sitSeat !== seat) { sitSeat = seat; sitPiece = core.suggestPiece(lifeAct); } id = sitPiece; }
  const p = id && MIDI_PIECES[id]; if (!p) return null;
  const mindProfile = mindToMusicProfile(core);
  const songKey = `${id}|${inst}|${mindProfile.mode}|${mindProfile.emotion}`;
  if (cachedExpressKey !== songKey) {
    const blendedTarget = {
      valence: 0.55 * mindProfile.mood.valence + 0.45 * (p.target.valence ?? 0.5),
      arousal: 0.55 * mindProfile.mood.arousal + 0.45 * (p.target.arousal ?? 0.5),
      energy:  0.55 * mindProfile.mood.energy  + 0.45 * (p.target.energy  ?? 0.5),
    };
    const baseSong = songFor(id, blendedTarget, inst); if (!baseSong) return null;
    cachedExpressSong = expressMidiSong(baseSong, mindProfile, { liveFreeWill: !routine.mine || SIM_MODE === 'local' });
    cachedExpressVel = clamp01(0.70 + 0.35 * blendedTarget.energy) * mindProfile.velocityScale;
    cachedExpressKey = songKey;
  }
  return { id, inst, song: cachedExpressSong, vel: cachedExpressVel };
}
let cachedExpressKey = '', cachedExpressSong = null, cachedExpressVel = 0.85;
const clamp01 = v => Math.max(0, Math.min(1, v));
const bench = gallery.benches[istNow().day % gallery.benches.length];
const AS = annex.spots;
// ?sim=1 (or localStorage n1m21n.sim = 1): the sim core chooses what he does; the old planner stays as the default and the fallback
// ?stream=1 (src/stream/): the stream page shows the same shared life as the website and adds chat on top
const IS_STREAM = new URLSearchParams(location.search).has('stream');
const SIM_MODE = (() => { try { const q = new URLSearchParams(location.search).get('sim') ?? localStorage.getItem('n1m21n.sim'); return q === '1' ? 'local' : q === 'off' || q === '0' ? null : 'life'; } catch { return null; } })();   // 'life' = the shared canonical life (everyone sees the same him); 'local' = this tab's own core chooses
const SIM_LIVE = !!SIM_MODE;
// every act he can live has a spot; build / gather need the sim's open-world grid (not in this room) and stay off-screen
const SPOT_OF = { nap_bench: 'nap', gallery_view: 'bench', night_shower: 'shower', work_through: 'work', night_work: 'work', phone_call: 'phone', answer_phone: 'answer', write_letter: 'write',
  art_sketch: 'easel', art_refine: 'easel', art_render: 'easel', art_review: 'easel', water_plant: 'plant', greet_visitor: 'greet', roam: 'roam', run_indoors: 'roam', pace: 'pace', nature_escape: 'nature', city_visit: 'city',
  wall_bump: 'stumble', false_start: 'glance', build: 'work', gather: 'records' };
// one instrument per hour for the life's 'guitar' (guitar, sax or flute) and, every other hour, the drum machine for
// 'records': picked from the hour alone, so every visitor sees the same him (the sim itself is unchanged)
function variant(w) {
  const h = Math.floor(Date.now() / 3600e3);
  if (w === 'guitar') return ['guitar', 'sax', 'flute'][h % 3];
  if (w === 'records') return h % 2 ? 'drums' : 'records';
  return w;
}
const MICRO = new Set(['yawn', 'stretch', 'sigh', 'fidget', 'sip', 'glance', 'stumble']);   // done where he stands; a seated him stays put
const simChooser = SIM_MODE === 'life' ? {
  next(current, spots) {                                              // the canonical life's act right now; one with no spot leaves him where he is
    if (!lifeImpl) return null;                                       // the town is still on its way
    const a = simLife.at(Date.now()).doing, w = variant(SPOT_OF[a] || a);
    if (MICRO.has(w) && (player.st.seated || current === w)) return null;
    return spots[w] ? w : null;
  },
  hold: () => 0,
} : SIM_MODE === 'local' ? {
  next(current, spots) {
    for (let k = 0; k < 12; k++) {
      const a = simCore.pickAct(), w = SPOT_OF[a] || a;
      if (!spots[w] || (w === current && k < 8)) continue;
      simCore.noteLive(a);
      lastLiveAct = a;
      return w;
    }
    return null;
  },
  hold: name => simCore.liveDuration(lastLiveAct && (SPOT_OF[lastLiveAct] || lastLiveAct) === name ? lastLiveAct : name),
} : null;
let lastLiveAct = null;
const moodPanel = SIM_LIVE ? makeMoodPanel({ nudges, bonus: () => (routine.mine ? null : visitBonus), getCore: () => (SIM_MODE === 'life' ? simLife.at(Date.now()) : simCore), getDoing: () => (SIM_MODE === 'life' ? simLife.at(Date.now()).doing : lastLiveAct) }) : null;
// the easel's canvas follows the life: sketch -> refine -> render -> review of the hour's piece (props.js); hands on, he refines
// paint still on his hands (the sim's `paint` fluent: set by refine/render, cleared by a wash)
const paintOnHands = () => { if (!SIM_LIVE || !routine.mine) return false; try { const c = SIM_MODE === 'life' ? simLife.at(Date.now()) : simCore; return c.world.val('paint', c.time.tMin) >= 0.5; } catch { return false; } };
const artVec = () => { if (!SIM_LIVE || !routine.mine) return null; try { const a = (SIM_MODE === 'life' ? simLife.at(Date.now()) : simCore).art.state; return a.cur?.v || a.feed[a.feed.length - 1]?.v || null; } catch { return null; } };
const artStage = () => { if (!SIM_LIVE || !routine.mine) return null; const a = SIM_MODE === 'life' ? simLife.at(Date.now()).doing : lastLiveAct; return /^art_(sketch|refine|render|review)$/.test(a || '') ? a.slice(4) : null; };
// spots for the acts that had none: a letter at the desk, a nap on the bench, the door, little things where he stands,
// pacing the window side and a wander round the room
const WRITE = { ...F.CHAIR, act: 'write', enter: null, leave: null };
const NAP = bench && { ...bench.seat, act: 'nap' };
const GREET = { x: 3.25, z: 1.6, heading: Math.PI / 2, act: 'greet', out: [3.0, 1.6] };
const here = act => ({ at: () => [player.pos.x, player.pos.z], start: () => { const s = { x: player.pos.x, z: player.pos.z, heading: player.st.heading, act, out: [player.pos.x, player.pos.z] }; player.sit(s); } });
const PACE = [[-2.3, -1.5], [-0.6, -1.5]];
const ROAM = [[0.3, 1.2], [-1.6, -1.2], [1.6, -0.6], [-2.4, 0.4], [0.9, 0.2], [2.9, 0.2], [-0.8, 1.5]];
const walker = { at: 0, i: 0 };
const activeCore = () => { try { return SIM_MODE === 'life' ? simLife.at(Date.now()) : simCore; } catch { return simCore; } };
function stepWalker(dt) {                                         // pace / roam / nature / city: autonomous spatial free-roam across all realms
  const w = routine.doing; if ((w !== 'pace' && w !== 'roam' && w !== 'nature' && w !== 'city') || !routine.mine || player.st.seated || player.auto.pts) { walker.at = 0; return; }
  if ((walker.at += dt) < (w === 'pace' ? 2 : 3.5)) return;
  walker.at = 0; walker.i++;
  if (w === 'pace') {
    const p = PACE[walker.i % 2];
    player.goTo(p[0], p[1]);
    return;
  }
  const c = activeCore();
  const target = simCore.spatial?.pickRoamTarget(player.pos, { ...(c?.affect || {}), energy: c?.motives?.energy ?? 0.7 }, (w === 'nature' || w === 'city') ? null : nav);
  if (target) {
    player.goTo(target.x, target.z);
  } else {
    const p = ROAM[(walker.i * 3 + istNow().min) % ROAM.length];
    player.goTo(p[0], p[1]);
  }
}
const routine = makeRoutine({
  chooser: SIM_MODE === 'life' ? withBreaks(simChooser, { mood: beatMood }) : simChooser,   // every 5-10 min a short trip somewhere and back (beats.js)
  player, utility, toast: (...a) => toast(...a), spots: {
    sleep: at(F.BED), work: at(F.CHAIR), keys: at(KEYS), guitar: at(GUITAR), sax: at(SAX), flute: at(FLUTE), drums: at(DRUMS),
    window: { ...at(WINDOW), start: lookOut },
    read: { ...at(reading.READ), start: () => reading.read() },
    ...(bench && { bench: at(bench.seat) }),
    tv: { ...at(telly.TV), start: () => { telly.TV.quiet = true; player.sit(telly.TV); telly.TV.quiet = false; } },   // the set on, no remote panel
    dress: { ...at(WARD), start: () => { WARD.twirlAt = performance.now(); player.sit(WARD); } },
    snake: { at: () => [snk.head.position.x, snk.head.position.z], face: () => [snk.head.position.x, snk.head.position.z], start: () => { snk.pet(); sfx.fx('hiss'); toast('sss…'); man.face('delighted'); } },
    records: { at: [1.3, -2.05], face: [1.3, -2.8], start: () => { sfx.fx('crate'); man.face('delighted'); } },
    loo: atA(AS.LOO), wash: atA(AS.WASH), brush: atA(AS.BRUSH), shower: atA(AS.SHOWER),
    tea: atA(AS.TEA), fridge: atA(AS.FRIDGE), cook: atA(AS.COOK), eat: atA(AS.EAT),
    phone: atA(props.spots.PHONE), answer: { ...atA(props.spots.ANSWER), start: () => { sfx.fx('ring'); player.sit(props.spots.ANSWER); } },
    plant: at(props.spots.PLANT, [-3.36, 2.36]), easel: atA(props.spots.EASEL),
    write: at(WRITE), ...(NAP && { nap: at(NAP) }), greet: at(GREET, [4, 1.6]),
    yawn: here('yawn'), stretch: here('stretch'), sigh: here('sigh'), fidget: here('fidget'), sip: here('sip'), glance: here('glance'), stumble: here('stumble'),
    pace: { at: PACE[0], start: () => { walker.at = 0; } }, roam: { at: ROAM[0], start: () => { walker.at = 0; } },
    nature: { at: () => [NATURE_ENTRY.x + 1.3, NATURE_ENTRY.z], start: () => { walker.at = 0; } },
    city: { at: () => [CITY_ENTRY.x, CITY_ENTRY.z - 2.0], start: () => { walker.at = 0; } },
  },
});
// live / your room: hands off, he is the shared him everyone sees; take the controls and he is yours until you leave, and the visit is
// remembered (one short summary to the server, which nudges his shared days)
const liveBtn = $('livebtn'), liveBox = $('liveinfo'); let liveOpen = false, wasLocal = false, liveAcc = 0;
function liveText() {
  const local = !routine.mine, n = nudges.visitors;
  return local
    ? `<h3>hands on</h3><p>you have the controls, so he is yours for now. do anything you like. the +/− numbers you see are only on your screen.</p><h3>what happens next</h3><p>when you leave, a short note goes to the shared him: every thing you used, how many times and for how long. it nudges his days a little. nobody sees your moves.</p><p><button class="go" id="golive">go live</button></p>`
    : `<h3>live</h3><p>this is one shared him. everyone who visits sees the same man doing the same thing, right now.</p><h3>how it works</h3><p>when nobody is around he lives his own day: sleeps, eats, makes tea, plays. take the controls any time and he is yours to play with. when you leave, he remembers your visit and leans toward what you did.</p>${nudges.online ? `<p class="mnote">${n} visitor${n === 1 ? ' has' : 's have'} stopped by so far.</p>` : ''}`;
}
function anchor(box, btn) { if (!box || box.hidden) return; const w = box.offsetWidth, l = btn.getBoundingClientRect().left, x = Math.max(16, Math.min(l, innerWidth - w - 16)); box.style.right = 'auto'; box.style.left = Math.round(x) + 'px'; }   // a panel opens right under its own badge
function panelTop() { const b = document.querySelector('.chrome').getBoundingClientRect().bottom; const st = document.documentElement.style, dk = $('deck'), dr = 0; st.setProperty('--ptop', Math.round(b + 10) + 'px'); st.setProperty('--ppanel', Math.round(Math.max(b + 8, dr)) + 'px'); anchor(liveBox, liveBtn); anchor($('mood'), $('moodbtn')); }   // panels hang from the real bottom of the top bar, however it wraps
addEventListener('resize', panelTop);
function liveUpdate(dt) {
  liveAcc += dt; if (liveAcc < 0.4) return; liveAcc = 0; panelTop();
  const local = !routine.mine;
  for (const k in visitBonus) { visitBonus[k] *= 0.985; if (Math.abs(visitBonus[k]) < 0.004) delete visitBonus[k]; }
  if (local !== wasLocal) { wasLocal = local; if (!local) for (const k in visitBonus) delete visitBonus[k]; if (local) nudges.start(); else nudges.end(); if (liveOpen) liveBox.innerHTML = liveText(); }
  liveBtn.hidden = !SIM_LIVE; liveBtn.classList.toggle('mine', local); const t = liveBtn.lastElementChild; const label = local ? 'hands on' : 'live'; if (t.textContent !== label) t.textContent = label; liveBtn.title = liveBtn.ariaLabel = label === 'live' ? 'live · he is living his shared day' : 'hands on · you are driving';
}
liveBtn.addEventListener('click', e => { e.stopPropagation(); if (!liveOpen && !$('mood').hidden) $('moodbtn').click(); liveOpen = !liveOpen; liveBox.hidden = !liveOpen; liveBtn.setAttribute('aria-expanded', liveOpen); if (liveOpen) { liveBox.innerHTML = liveText(); panelTop(); } });
$('moodbtn').addEventListener('click', () => { if (!$('mood').hidden && liveOpen) { liveOpen = false; liveBox.hidden = true; liveBtn.setAttribute('aria-expanded', false); } setTimeout(panelTop, 0); });
liveBox.addEventListener('click', e => { if (e.target.id === 'golive') { nudges.end(); routine.handBack(); liveOpen = false; liveBox.hidden = true; liveBtn.setAttribute('aria-expanded', false); } });
for (const ev of ['pagehide', 'visibilitychange']) addEventListener(ev, () => { if (ev === 'pagehide' || document.visibilityState === 'hidden') nudges.end(); });
const byObj = new Map();
for (const s of stations) for (const o of [s.obj].flat()) if (o) byObj.set(o, s);

// ---------- tap / click: on a thing -> walk to it and use it; on the floor -> walk there
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
const shown = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
const marker = new THREE.Mesh(new THREE.RingGeometry(0.13, 0.2, 32), new THREE.MeshBasicMaterial({ color: '#E0368F', transparent: true, depthWrite: false }));
marker.rotation.x = -Math.PI / 2; marker.visible = false; scene.add(marker);
function walkTo(s) {
  if ((player.st.seated && s.seat === player.st.seated) || s.direct) return s.act();   // doors walk him there themselves
  const p = s.live ? [s.live().x, s.live().z] : s.p;
  const end = player.goTo(p[0], p[1], { face: s.live ? [s.live().x, s.live().z] : s.face, done: () => { marker.visible = false; s.act(); } });
  showMarker(end);
}
function showMarker(end) {
  if (!end) return;
  marker.position.set(end[0], 0.01, end[1]); marker.visible = true; marker.material.opacity = 1; marker.scale.setScalar(1);
}
function onTap(cx, cy) {
  if (!$('card').hidden) return;
  ndc.set(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(scene.children, true).find(h => h.object !== marker && shown(h.object) && !man.root.getObjectById(h.object.id));
  if (!hit) return;
  for (let o = hit.object; o; o = o.parent) if (byObj.has(o)) return walkTo(byObj.get(o));
  const end = player.goTo(hit.point.x, hit.point.z, { done: () => { marker.visible = false; } });
  showMarker(end);
}

for (const [k, o] of Object.entries({ ...F, shelf, lamp, win, kb, gt, stool: st0 })) if (o?.isObject3D && !o.name) o.name = k;   // physics report labels
const phys = makePhysics({ scene, man });
// dev: pose every act, step it through time, and list every body part inside anything (mm deep, vertices)
async function verifyActs({ only, times = [0.8, 2, 3.5, 6] } = {}) {
  const report = {}; beats.force('');                          // the acts' own poses; verifyBeats does the beats
  for (const s of stations) {
    const spot = s.seat; if (!spot?.act || (only && !only.includes(spot.act))) continue;
    if (player.st.seated) player.stand();
    if (spot === reading.READ) { reading.READ.book = reading.READ.book || { title: 'test' }; }
    player.sit(spot);
    let t = 0; const rows = [];
    for (const at of times) {
      while (t < at) { player.update(1 / 30, performance.now() / 1000 + t); reading.update(); telly.update(false); annex.update(1 / 30, t, player, man); props.update(1 / 30, t, player, man); t += 1 / 30; }
      for (const h of phys.check()) rows.push({ t: at, ...h });
    }
    player.stand();
    const worst = {};
    for (const r of rows) { const k = r.part + ' x ' + r.what; if (!worst[k] || worst[k].depth < r.depth) worst[k] = r; }
    report[spot.act] = Object.values(worst).sort((a, b) => b.depth - a.depth);
  }
  // standing idle and mid-stride (arms swing past the thighs) on open floor
  player.pos.set(0.3, 0, 1.2); man.root.position.set(0.3, 0, 1.2);
  for (const [k, sp] of [['idle', 0], ['walk', 1.4], ['run', 3.2]]) {
    const rows = [];
    for (let i = 0; i < 24; i++) { player.st.speed = sp; player.update(1 / 30, i / 30); player.st.speed = sp; rows.push(...phys.check()); }
    const worst = {}; for (const r of rows) { const kk = r.part + ' x ' + r.what; if (!worst[kk] || worst[kk].depth < r.depth) worst[kk] = r; }
    report[k] = Object.values(worst).sort((a, b) => b.depth - a.depth);
  }
  player.st.speed = 0; beats.force(null);
  return report;
}
// dev: every beat (beats.js) at every station that plays it, posed at its start, peak and end: body parts inside props
async function verifyBeats({ only } = {}) {
  const report = {};
  for (const s of stations) {
    const spot = s.seat, tab = spot?.act && BEAT_TABLE[spot.act]; if (!tab || (only && !only.includes(spot.act))) continue;
    for (const id of Object.keys(tab)) {
      if (player.st.seated) player.stand();
      if (spot === reading.READ) reading.READ.book ||= { title: 'test' };
      beats.force(id, 1.5); player.sit(spot);
      let t = 0; const rows = [], len = id === 'turn_over' ? 10 : 6.5;
      for (const at of [2.6, 1.5 + len / 2, 1.5 + len - 1.1]) {
        while (t < at) { player.update(1 / 30, performance.now() / 1000 + t); reading.update(); telly.update(false); annex.update(1 / 30, t, player, man); props.update(1 / 30, t, player, man); t += 1 / 30; }
        for (const h of phys.check()) rows.push({ t: +at.toFixed(1), ...h });
      }
      player.stand();
      const worst = {}; for (const r of rows) { const k = r.part + ' x ' + r.what; if (!worst[k] || worst[k].depth < r.depth) worst[k] = r; }
      report[spot.act + '/' + id] = Object.values(worst).sort((a, b) => b.depth - a.depth);
    }
  }
  beats.force(null);
  return report;
}
// dev: pose stills for review sheets. Sits at an act's station, runs it `t` seconds, frames a bone from a man-local
// offset and POSTs the frame to vite (vite.config.js -> build-cache/review/stills/<name>.png)
async function shoot(act, { t = 2.5, off = [1.2, 0.4, 2.4], look = 'chest', fov = 40, name = act, paint = false, beat } = {}) {
  const s = stations.find(s => s.seat?.act === act);
  beats.force(beat ?? '', 1.5); if (beat !== undefined && player.st.seated) player.stand();       // a beat (beats.js) from 1.5 s in; none unless asked
  if (s && player.st.seated !== s.seat) { if (player.st.seated) player.stand(); if (s.seat === reading.READ) reading.READ.book ||= { title: 'test' }; player.sit(s.seat); }
  if (s?.seat && INSTRUMENT_OF[act]) { if (act === 'drums') await (await import('./instruments/composer.js')).loadGrooves(); s.seat.song = playedPiece()?.song || null; }   // hands on a real piece
  for (let k = 0; k < t; k += 1 / 30) { player.update(1 / 30, k); reading.update(); telly.update(false); annex.update(1 / 30, k, player, man); props.update(1 / 30, k, player, man, { paint }); }
  man.root.updateMatrixWorld(true);
  const V = THREE.Vector3, B = n => man.bones[n].getWorldPosition(new V());
  const tgt = look === 'hands' ? B('handL').add(B('handR')).multiplyScalar(0.5) : B(look);
  camera.fov = fov; camera.updateProjectionMatrix();
  camera.position.copy(new V(...off).applyQuaternion(man.root.getWorldQuaternion(new THREE.Quaternion())).add(tgt));
  camera.lookAt(tgt); camera.updateMatrixWorld();
  comp.render(scene, camera);
  await fetch('/__still?name=' + name, { method: 'POST', body: renderer.domElement.toDataURL('image/png') });
  beats.force(null);
  return name;
}
// dev: a still of one act's pose wherever he stands (no station, no walk-up): dev.posed('stretch', { t, off, look, fov, name })
async function posed(act, { t = 2.5, off = [0.6, 0.2, 1.6], look = 'chest', fov = 50, name = 'posed_' + act, spec } = {}) {
  player.st.frozen = true;
  applyAct(man, spec || ACTS[act](t, t, { tt: t }));
  man.root.updateMatrixWorld(true);
  const tgt = man.bones[look].getWorldPosition(new THREE.Vector3());
  camera.fov = fov; camera.updateProjectionMatrix();
  camera.position.copy(new THREE.Vector3(...off).applyQuaternion(man.root.getWorldQuaternion(new THREE.Quaternion())).add(tgt));
  camera.lookAt(tgt); camera.updateMatrixWorld(); comp.render(scene, camera);
  await fetch('/__still?name=' + name, { method: 'POST', body: renderer.domElement.toDataURL('image/png') });
  player.st.frozen = false;
  return name;
}
const sim = {
  core: simCore,
  life: { get now() { return simLife.at(Date.now()); }, since: ms => simLife.since(ms) },
  get away() { return simAway; },
  utility,
  posture,
  get motives() { return utility.motives; },
  get emotion() { return posture.state; },
  get matrix() { return posture.matrix; },
  evaluate: () => utility.evaluate(player.pos, { current: routine.doing }),
  rank: () => utility.rankActions(player.pos),
  homeostasis: () => utility.homeostasis(),
  spatial: {
    get agentXYZ() { return [+man.root.position.x.toFixed(3), +man.root.position.y.toFixed(3), +man.root.position.z.toFixed(3)]; },
    clearance(p = player.pos) {
      let best = Infinity, box = null;
      for (const b of solids) {
        const dx = p.x - Math.max(b[0], Math.min(p.x, b[2])), dz = p.z - Math.max(b[1], Math.min(p.z, b[3]));
        const d = Math.hypot(dx, dz);
        if (d < best) { best = d; box = b; }
      }
      return { distanceMeters: +best.toFixed(3), bodyClearanceMeters: +(best - 0.26).toFixed(3), nearestSolidAABB: box, bumps: player.st.bumps };
    },
    nearestStations(k = 5, p = player.pos) {
      return stations.map(s => {
        const q = s.live ? [s.live().x, s.live().z] : s.p;
        const d = Math.hypot(q[0] - p.x, q[1] - p.z);
        return { label: s.label, act: s.seat?.act || null, xz: [+q[0].toFixed(2), +q[1].toFixed(2)], distanceMeters: +d.toFixed(2) };
      }).sort((a, b) => a.distanceMeters - b.distanceMeters).slice(0, k);
    },
    pathTo(stationName) {
      const entry = utility.registry.get(stationName);
      if (!entry) return null;
      const at = typeof entry.at === 'function' ? entry.at() : entry.at;
      const pts = nav.path(player.pos.x, player.pos.z, at[0], at[1]);
      if (!pts) return null;
      let dist = pts.length ? Math.hypot(pts[0][0] - player.pos.x, pts[0][1] - player.pos.z) : 0;
      for (let i = 1; i < pts.length; i++) dist += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      return { station: stationName, waypointsXZ: pts.map(([x, z]) => [+x.toFixed(2), +z.toFixed(2)]), totalWalkMeters: +dist.toFixed(2) };
    },
  },
};
window.dev = { get director() { return director; }, setLiveAct: a => { lastLiveAct = a; }, props, THREE, rooms, fits, ward, openWardrobe, snake: snk, routine, motives: utility.motives, sim, sfx, get dpr() { return dpr; }, doors, gallery, annex, nature, portals, stations, walkTo, nav, solids, man, player, scene, camera, room, phys, verifyActs, verifyBeats, beats, ACTS, GUITAR_AT, render: () => comp.render(scene, camera), renderer, reading, telly, shoot, posed, secondary, loadCity, loadTown, get city() { return city; }, get townReady() { return !!lifeImpl; }, sky: ph => { lastSky = ph; win.userData.sky.material.uniforms.uMap.value = skies[ph] ||= skyTex(ph); } };                              // dev
let near = null;
function pickStation() {
  const p = player.pos, h = player.st.heading;
  let best = null, bd = 1e9;
  for (const s of stations) {
    if (s.live) { const q = s.live(); s.p[0] = q.x; s.p[1] = q.z; }
    const dx = s.p[0] - p.x, dz = s.p[1] - p.z, d = Math.hypot(dx, dz);
    if (d > s.r || (s.hidden && player.st.seated !== s.seat)) continue;
    const facing = (dx * Math.sin(h) + dz * Math.cos(h)) / (d || 1);   // prefer what he's facing
    const score = d - facing * 0.6;
    if (score < bd) { bd = score; best = s; }
  }
  if (player.st.seated) best = stations.find(s => s.seat === player.st.seated) || best;
  if (best !== near) { near = best; $('prompt').hidden = !best; }
  if (best) $('plabel').textContent = player.st.seated && best.seat === player.st.seated ? (best.seat.lying ? 'get up' : ['think', 'keys', 'guitar', 'read', 'tv', 'pin', 'wardrobe', 'wash', 'loo', 'shower', 'tea', 'fridge', 'phone', 'water', 'paint'].includes(best.seat.act) ? 'stop' : 'stand up') : best.label;
}
function interact() { if (!$('card').hidden) return closeCard(); if (near) near.act(); }
addEventListener('keydown', ev => {
  if (ev.code === 'KeyE' || ev.code === 'Enter') interact();
  if (ev.code === 'Escape') closeCard();
  if (ev.code === 'KeyM') deck.toggle();
  if (ev.code === 'KeyV' || ev.code === 'KeyC') setView(player.cycleView());
});
$('prompt').onclick = interact;
$('view').onclick = () => { const v = player.cycleView(); setView(v); toast('view · ' + VIEW_LABEL[v], 1400); };
// settings gear (look / sound / the town); the World tab reads his mind through the shared life's sim core
settingsUI = mountSettings({ host: document.querySelector('.chrome .right'), mind: () => { try { return simLife.core?.debug().society; } catch { return null; } } });
{ const g = document.getElementById('setgear'); g?.parentNode.insertBefore(g, g.parentNode.firstChild); }   // first in the row: the view button stays the bar's right edge
function setView(v) { const l = 'camera view: ' + VIEW_LABEL[v]; $('view').setAttribute('aria-label', l); $('view').title = l; }
// "?" reopens the loading screen's controls guide (the one for this device: keys or thumbs)
const guide = [...document.querySelectorAll('#boot .guide')].map(g => g.outerHTML).join('');
// "?" opens the about page (how the simulation works) over the room; the controls guide rides along at its top
const about = document.createElement('div'); about.id = 'about'; about.hidden = true;
about.innerHTML = '<button id="aboutx" type="button" aria-label="close about">close</button><iframe title="about the simulation" loading="lazy"></iframe>';
document.body.appendChild(about);
function closeAbout() { about.hidden = true; player.st.frozen = false; $('help').focus(); }
$('help').onclick = () => { const f = about.querySelector('iframe'); if (!f.src) f.src = '/about/index.html'; about.hidden = false; player.st.frozen = true; };
$('aboutx').onclick = closeAbout;
addEventListener('message', ev => { if (ev.origin === location.origin && ev.data === 'about-close') closeAbout(); });
addEventListener('keydown', ev => { if (ev.code === 'Escape' && !about.hidden) closeAbout(); });
// phones: the deck / tv player dock at the top; the toast + desk link stack under whichever is there, however tall
// (on a phone on its side the open deck is a left column instead, and the stack keeps to the right half)
const deckEl = $('deck'), tvEl = $('tvp'), SIDE = matchMedia('(pointer: coarse) and (orientation: landscape) and (max-height: 540px)');
const deckTop = () => {
  const b = el => (el && !el.hidden && el.offsetWidth ? el.getBoundingClientRect().bottom : 0);
  const bottom = TOUCH ? Math.max(b(tvEl), SIDE.matches && !deckEl.classList.contains('mini') ? 0 : b(deckEl)) : 0;
  document.documentElement.style.setProperty('--deck-bot', bottom + 'px');
};
{
  const ro = new ResizeObserver(deckTop), mo = new MutationObserver(deckTop);
  for (const e of [deckEl, tvEl]) if (e) { ro.observe(e); mo.observe(e, { attributes: true, attributeFilter: ['hidden', 'class'] }); }
  addEventListener('resize', deckTop); deckTop();
}
// panels never sit on the man: while a panel covers the middle of the screen, the camera's view is shifted so he stands
// in the middle of what is left (the free area), eased in and out
const vo = { x: 0, y: 0 };
function framePanels(dt) {
  const vw = innerWidth, vh = innerHeight; let L = 0, R = vw, T = TOUCH ? 62 : 0, B = vh;
  if (player.st.view !== 'first') for (const el of [deckEl, tvEl, $('card')]) {
    if (!el || el.hidden || !el.offsetWidth || el.classList.contains('mini')) continue;
    const r = el.getBoundingClientRect();
    const wide = r.width > vw * 0.6;   // a sheet across the screen counts even when it only takes the bottom quarter
    if (r.right < vw * 0.3 || r.left > vw * 0.7 || (!wide && (r.bottom < vh * 0.3 || r.top > vh * 0.7))) continue;   // not over the middle
    if (wide) { if (r.top + r.height / 2 < vh / 2) T = Math.max(T, r.bottom + 8); else B = Math.min(B, r.top - 8); }
    else if (r.left + r.width / 2 < vw / 2) L = Math.max(L, r.right + 8); else R = Math.min(R, r.left - 8);
  }
  // (a sheet from below: the focus is his neck, so it sits a third of the way down what is left and his body fits above it)
  const tx = (L + R) / 2 - vw / 2, ty = T + (B - T) * (B < vh ? 0.36 : 0.5) - vh / 2, k = 1 - Math.exp(-8 * dt);
  vo.x += (tx - vo.x) * k; vo.y += (ty - vo.y) * k;
  if (Math.abs(vo.x) < 0.5 && Math.abs(vo.y) < 0.5 && !tx && !ty) { if (camera.view?.enabled) camera.clearViewOffset(); }
  else camera.setViewOffset(vw, vh, -vo.x, -vo.y, vw, vh);
}
// desktop: the deck / tv player hold the bottom-left corner, so the action prompt and the desk link centre in the
// floor space to their right, or stack above the panel when the window is too narrow for that. Never on top of it
function floats() {
  if (TOUCH) return;
  const panels = [deckEl, $('tvp')].filter(e => e && !e.hidden && e.offsetWidth).map(e => e.getBoundingClientRect());
  const right = Math.max(0, ...panels.map(b => b.right)), top = Math.min(innerHeight, ...panels.map(b => b.top));
  const items = [$('prompt'), infLink].filter(e => !e.hidden);
  const w = Math.max(0, ...items.map(e => e.offsetWidth)), edge = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--edge')) || 16;
  const side = w + 2 * edge <= innerWidth - right - edge;
  let y = side ? edge : innerHeight - top + 12;
  for (const e of items) { e.style.left = (side ? right + (innerWidth - right) / 2 : innerWidth / 2) + 'px'; e.style.bottom = y + 'px'; y += e.offsetHeight + 10; }
}
{ const ro = new ResizeObserver(floats); for (const e of [deckEl, $('tvp'), $('prompt'), infLink]) if (e) ro.observe(e); addEventListener('resize', floats); }
setView('third');
// sound on / off (remembered), and a soft tick on every HUD button
const snd = $('snd');
const paintSnd = () => { snd.classList.toggle('off', sfx.muted); snd.setAttribute('aria-label', sfx.muted ? 'sound off' : 'sound on'); snd.title = sfx.muted ? 'sound off' : 'sound on'; };
snd.onclick = () => { sfx.setMuted(!sfx.muted); paintSnd(); }; paintSnd();
document.addEventListener('click', ev => { if (ev.target.closest('.chrome button, #deck button, #prompt, .crate button, .x')) sfx.fx('tick'); }, true);

// thought / speech bubbles over his head (src/thoughts.js)
const bubble = makeThoughts({ el: $('thought'), man, camera, player, routine: { get doing() { return routine.doing; } }, window: WINDOW, core: () => (SIM_LIVE ? activeCore() : null) });
const thought = dt => bubble.update(dt);

let toastT = 0;
function toast(s, ms = 3500) { $('toast').textContent = s; $('toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { $('toast').hidden = true; }, ms); }

// where am I
function whereAmI(p) {
  if (Math.abs(p.x) < RW / 2 && Math.abs(p.z) < RD / 2) return 'the room';
  if (nature.inside(p)) return 'nature room';
  if (inCity(p)) return 'the city';
  const a = annex.zoneAt(p); if (a) return a.name;
  const z = gallery.zoneAt(p);
  return z ? (z.name === 'corridor' ? 'gallery →' : 'gallery · ' + z.title) : 'gallery';
}

// HUD: the clock chip (IST, little face, night colours after dark) and the room sign, which opens every place he can go
const PLACES = () => [
  { name: 'the room', dot: PAL.mag, at: [0.3, 1.2], heading: Math.PI },
  ...annex.zones.map((z, i) => { const c = [(z.x0 + z.x1) / 2, (z.z0 + z.z1) / 2], small = (z.z1 - z.z0) * (z.x1 - z.x0) < 10;   // small rooms: land mid-room facing the door so the camera stays inside
    return { name: z.name, dot: [PAL.teal, '#2B5C2E'][i], at: small ? c : z.at, heading: small ? Math.atan2(z.at[0] - c[0], z.at[1] - c[1]) : Math.atan2(c[0] - z.at[0], c[1] - z.at[1]) }; }),
  { name: 'nature room', dot: SCENE_DOT[nature.scene] || PAL.green, at: nature.zone.at, heading: NATURE_ENTRY.heading },
  { name: 'the city', dot: PAL.orange, at: [CITY_ENTRY.x, CITY_ENTRY.z], heading: CITY_ENTRY.heading },
  ...gallery.zones.filter(z => z.entry).map((z, i) => ({ name: 'gallery · ' + z.title, short: z.title, dot: [PAL.spiral, '#2FB59A', PAL.orange, '#7B6CF6', PAL.red][i % 5], at: [z.entry.x, z.entry.z], heading: z.entry.heading })),
];
let lastClock = '';
function hudClock() {
  const { h, m } = istNow(), k = `${h}:${m}`; if (k === lastClock) return; lastClock = k;
  const el = $('clock'); $('clk').textContent = istClock();
  el.querySelector('.hh').style.transform = `rotate(${((h % 12) + m / 60) * 30}deg)`;
  el.querySelector('.mh').style.transform = `rotate(${m * 6}deg)`;
  el.classList.toggle('night', night()); el.setAttribute('aria-label', `${istClock()} in India`);
}
// the window follows India time: dawn 5-7, day 7-17, dusk 17-19, night after
const skyPhase = h => h >= 5 && h < 7 ? 'dawn' : h >= 7 && h < 17 ? 'day' : h >= 17 && h < 19 ? 'dusk' : 'night';
const skies = {}; let lastSky = '';
function hudSky() {
  const ph = skyPhase(istNow().h); if (ph === lastSky) return; lastSky = ph;
  annex.sky.material.uniforms.uMap.value = win.userData.sky.material.uniforms.uMap.value = skies[ph] ||= skyTex(ph);
}
function hudPlace(w) {
  $('lbl').textContent = w;
  const p = PLACES().find(p => p.name === w); $('where').style.setProperty('--dot', p ? p.dot : PAL.spiral);
}
function placesMenu(open = $('places').hidden) {
  const m = $('places'), b = $('where'); m.hidden = !open; b.setAttribute('aria-expanded', open);
  if (!open) return;
  const home = PLACES()[0];
  // two places only: the room (the house, its halls, nature and the lane all count as the room) and the open world
  const MENU = [{ name: 'the room', dot: home.dot, at: home.at, heading: home.heading }, { name: 'the world', dot: PAL.orange, href: '/world' }];
  const here = 'the room';
  m.replaceChildren(...MENU.map(p => {
    const e = document.createElement('button'); e.setAttribute('role', 'menuitem'); if (p.name === here) e.className = 'here';
    e.innerHTML = `<i class="dot" style="background:${p.dot}"></i><span></span>${p.name === here ? '<small>you are here</small>' : ''}`;
    e.querySelector('span').textContent = p.short || p.name;
    e.onclick = () => { placesMenu(false); if (p.href) { location.href = p.href; return; } if (whereAmI(player.pos) === home.name) return; portals.jump(p.at[0], p.at[1], p.heading ?? player.st.heading); };   // picked rooms are jumped to, never walked to
    return e;
  }));
  m.querySelector('button')?.focus({ preventScroll: true });
}
$('where').addEventListener('click', e => { e.stopPropagation(); placesMenu(); });
addEventListener('pointerdown', e => { if (!$('places').hidden && !e.target.closest('#places, #where')) placesMenu(false); }, true);
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('places').hidden) placesMenu(false); });

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();
// turning the phone: iOS reports the new size late, so settle once more, and start the new layout with the deck folded
addEventListener('orientationchange', () => setTimeout(() => { resize(); deckTop(); if (TOUCH) deckEl.classList.add('mini'); }, 350));

// adaptive resolution. The frame budget is the display's own cadence (the fastest frames we see), not 60 fps: in
// iOS Low Power Mode Safari runs at 30 fps whatever the load, and chasing 60 there only blurred the picture. Every
// ~1.5 s: dropping frames against that cadence -> step the pixel ratio down; if a step down bought nothing, put it
// back and stop trying lower; comfortably inside it for a while -> step back up.
const perf = { sum: 0, n: 0, calm: 0, best: 1, tried: null };
function adapt(raw) {
  if (raw > 0.25) return;                                       // tab was hidden / stalled: not a real frame
  perf.best = Math.min(perf.best * 1.0005, raw);                // display cadence, drifts up if the cap changes
  perf.sum += raw; perf.n++;
  if (perf.sum < 1.5) return;
  const avg = perf.sum / perf.n, beat = Math.max(perf.best, 1 / 120); perf.sum = perf.n = 0;
  let next = dpr;
  if (perf.tried && avg > perf.tried.avg * 0.92) { next = perf.tried.dpr; DPR_MIN = next; perf.tried = null; }   // no gain
  else if (avg > beat * 1.3 && dpr > DPR_MIN) { perf.tried = { dpr, avg }; next = Math.max(DPR_MIN, dpr - 0.2); perf.calm = 0; }
  else { perf.tried = null; if (avg < beat * 1.08 && ++perf.calm >= 3) { next = Math.min(DPR_MAX, dpr + 0.1); perf.calm = 0; } }
  if (Math.abs(next - dpr) > 0.01) { dpr = next; renderer.setPixelRatio(dpr); }
}

// first frame: compile every shader up front so walking into a new hall does not hitch, then open the door
comp.render(scene, camera);
player.st.frozen = !!window.boot;                              // no walking about behind the loading screen
const arrived = routine.arrive();                              // he's already at whatever the hour says
if (night()) { shared.uLamp.value = 1; lamp.userData.pool.visible = true; F.desk.userData.lamp.userData.pool.visible = true; }
// chat errands (src/errands/): a note drops on his desk, he reads it, answers in a bubble and does what it says. The server schedules
// them, so the website and the stream play the same errand at the same moment. Only the stream (with ?k=<key>) can announce them.
const errands = makeErrands({ scene, desk: F.desk, chair: F.CHAIR, man, player, routine, bubble, sfx, busy: () => !$('card').hidden || portals.busy, music: deck,
  onPlay: IS_STREAM ? hit => { sfx.setMuted(false); paintSnd(); deck.playTrack(hit.a, hit.t); } : null });       // !play changes the song only on the stream's own player
const feed = makeFeed({ onEvent: (ev, at) => errands.push(ev, at), key: IS_STREAM ? new URLSearchParams(location.search).get('k') || '' : '' });
// the automatic camera: runs while nobody touches the controls (any drag, tap, key or wheel turns it off, as routine.mine goes false; it comes
// back when he is handed back to the live feed, after 2 idle minutes or 'go live'). The stream cuts quicker.
let lensZ = 2;
const director = makeDirector({ player, solids, pace: IS_STREAM ? 0.6 : 1 });
let stream = null;                                            // the stream engine (src/stream/), only on ?stream=1
boot.ready(() => {
  player.st.frozen = false;
  routine.handBack();   // the click on enter is not play: he starts live
  setTimeout(() => loadTown().then(prefetchWorld), 1200);   // in the background, once the loading screen has opened
  toast(arrived, 5000);
  const hall = halls.find(z => z.name === new URLSearchParams(location.search).get('hall'));   // /?hall=<id>: the art page's way in
  if (hall) { routine.take(); player.stand(); goHall(hall); toast(`→ ${hall.title}`); }
  if (IS_STREAM) {
    setTimeout(() => {
      $('enter')?.click();
      routine.handBack();                                        // the click on enter is not play: he stays on the live feed
      sfx.setMuted(false);
      paintSnd();
    }, 400);
    import('./stream/index.js').then(m => {                      // the stream engine: loaded only here
      stream = m.startStream({ routine, bubble, errands, director, feed, nudges, params: new URLSearchParams(location.search) });
      window.stream = stream; window.errands = errands;          // dev
    }).catch(e => console.warn('stream engine failed', e));
  }
});
const clock = new THREE.Clock();
let tick = -1, lastWhere = '', boilNow = false;
renderer.setAnimationLoop(() => {
  const raw = clock.getDelta(), dt = Math.min(raw, 0.05), t = clock.elapsedTime;
  adapt(raw);
  shared.uTime.value = t;
  const k = Math.floor(t * 12);                                 // boil on twos
  if (k !== tick && !settings.get('look.still')) { tick = k; boilNow = true; shared.uBoil.value = (k % 3) + 1; comp.mat.uniforms.uSeed.value = (k % 3) * 7.31; }
  if (!audio.paused) shelf.userData.spin.rotation.y = t * 3.5;     // 33⅓-ish; stops where it was when paused
  const arm = shelf.userData.arm; arm.rotation.y += ((audio.paused ? 0 : ARM_PLAY) - arm.rotation.y) * (1 - Math.exp(-2.5 * dt));   // tonearm swings onto the record
  const piece = playedPiece(); if (player.st.seated) player.st.seated.song = piece?.song || null;   // the hands read the notes (acts.js)
  player.update(dt, t);
  man.blink(dt); secondary(dt);
  if (routine.mine && !portals.busy) director.update(dt, { doing: routine.doing, walking: routine.walking });
  { // plan 36 L2: the director's detail and face shots pull focus onto him with the lens open (world/lens.js 'strong');
    // the wide and medium shots, the visitor's own orbit and 'lens focus: off' stay sharp
    const close = routine.mine && !portals.busy && (director.shot === 'detail' || director.shot === 'face') && settings.get('look.focus') !== false;
    lensZ = pullFocus(lensZ, player.st.dist || 2, dt); comp.focus = close ? { on: 2, z: lensZ, N: STRONG_F } : null; }
  stream?.update(dt);
  errands.update(dt);
  framePanels(dt);
  doors.update(dt);
  ward.update(dt, t);
  annex.update(dt, t, player, man);
  props.update(dt, t, player, man, { stage: artStage(), paint: paintOnHands(), v: artVec() });
  stepWalker(dt);
  reading.update(); telly.update(boilNow); boilNow = false;
  snk.update(dt, t, player.pos);
  if (marker.visible) { marker.scale.setScalar(1 + Math.sin(t * 6) * 0.12); if (!player.auto.pts) marker.visible = false; }
  gallery.update(player.pos);
  nature.update(dt, player.pos);
  city?.update(dt, player.pos);
  if (nature.inside(player.pos) && player.st.view === 'third') player.st.pitch = Math.min(player.st.pitch, 0.14);   // in there the camera stays low: the horizon is the point
  try {                                                          // unified brain + live spatial awareness sync
    if (SIM_LIVE) { moodPanel.update(dt); liveUpdate(dt); }
    if (routine.doing !== simDoing) { simDoing = routine.doing; if (simDoing) simCore.onActStart(simDoing); }
    // Sync live 3D position into spatial occupancy grid & detect real wall/furniture bumps
    const sync = simCore.spatial?.syncLive(player.pos.x, player.pos.z, dt);
    if (sync?.noveltyGain > 0.4) simCore.ledger.write('roam_new_cell', { scale: 0.4, note: sync.zone });
    if (player.st.bumps > (simCore._lastBumps || 0)) { simCore._lastBumps = player.st.bumps; simCore.bump(); }
    const sr = simCore.tick(dt, utility.motives);
    // Unified emotion source: posture & route bias read from the active brain (shared life or local core)
    const emo = (SIM_MODE === 'life' ? activeCore()?.emotion?.current : sr?.emotion) || sr?.emotion;
    posture.setSimEmotion(emo);
    nav.setBias(ROUTE_BIAS[emo] || 0);
    if ((simSaved += dt) > 20) { simSaved = 0; simCore.save(); }
  } catch (e) { simSaved = -1e9; console.warn('sim core disabled', e); }
  routine.update(dt, { busy: !$('card').hidden || (player.st.seated === telly.TV && !routine.mine) || portals.busy });
  pickStation();
  thought(dt);
  const w = whereAmI(player.pos);
  if (w !== lastWhere) { lastWhere = w; hudPlace(w); }
  hudClock(); hudSky();
  sfx.tick(dt, { piece, player, emotion: posture.state, musicPlaying: !audio.paused, hard: w !== 'the room', night: night(), pressed: telly.TV.pressed, tvOn: telly.on, portal: portals.busy, doors: doors.all, nature: { scene: nature.scene, level: nature.inside(player.pos) ? 1 : 0 } });
  comp.render(scene, camera);
});
