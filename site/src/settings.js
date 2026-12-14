// Settings: one small store (localStorage 'n1m21n.settings') and one panel behind a gear icon, shared by the room
// (index.html) and the open world (world.html). Three tabs:
//   look   quality (pixel ratio), print / paint, paper grain, still lines (reduced motion), camera shake on / off
//   sound  master, music (playlist, radios, cafe), effects (his own sounds), spatial mode (binaural / stereo / off), room sound (each space's own reverb, on/off), cafe music on/off + level, street ambience level
//   world  how unstable each pillar of the town is (0 rigid .. 1 normal .. 3 chaos), events to fire today, a live readout
// Pages subscribe with settings.on(fn) and read settings.get('sound.master'). The world tab needs a society instance.
import { PILLARS } from './society/society.js';

const KEY = 'n1m21n.settings';
export const DEFAULTS = {
  look: { quality: 'auto', style: 'print', grain: 1, still: false, shake: true, place: true, focus: true },
  controls: { look: 1, invert: false, hands: 'right', capture: false },
  sound: { master: 1, music: 0.6, sfx: 1, spatial: 'binaural', rooms: true, cafe: true, cafeVol: 0.7, ambience: 1 },
  world: { vol: Object.fromEntries(PILLARS.map(k => [k, 1])) },
};
const clone = o => JSON.parse(JSON.stringify(o));
function merge(base, over) { for (const k in over) { if (over[k] && typeof over[k] === 'object' && !Array.isArray(over[k]) && base[k] && typeof base[k] === 'object') merge(base[k], over[k]); else if (k in base) base[k] = over[k]; } return base; }

function load() { try { return merge(clone(DEFAULTS), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { return clone(DEFAULTS); } }
const state = load();
if (matchMediaSafe('(prefers-reduced-motion: reduce)') && !localStorage.getItem(KEY)) state.look.still = true;
function matchMediaSafe(q) { try { return matchMedia(q).matches; } catch { return false; } }
const subs = new Set();

export const settings = {
  get(path) { return path.split('.').reduce((o, k) => o?.[k], state); },
  set(path, v) {
    const ks = path.split('.'), last = ks.pop(), o = ks.reduce((o, k) => o[k], state);
    if (o[last] === v) return; o[last] = v;
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {}
    for (const f of subs) f(path, v, state);
  },
  on(f) { subs.add(f); f('*', null, state); return () => subs.delete(f); },
  reset() { merge(state, clone(DEFAULTS)); try { localStorage.removeItem(KEY); } catch {} for (const f of subs) f('*', null, state); },
  all: () => clone(state),
};

// 35 A (every system -> play): how far the player has set a pillar of the town to swing (the world tab: 0 rigid, 1 as
// measured, 3 chaos). The town's agents scale their own swings by it: swing(k, x, mean) moves x from its mean by the slider
export const volOf = k => { const v = settings.get('world.vol.' + k); return Number.isFinite(v) ? v : 1; };
export const swing = (k, x, mean = 1) => mean + volOf(k) * (x - mean);

// ---------------- the panel ----------------
const CSS = `
.setgear svg{width:18px;height:18px;fill:none;stroke:var(--ink);stroke-width:1.8;stroke-linejoin:round}
#setpanel{position:fixed;inset:0;z-index:60;display:grid;place-items:center;background:rgba(10,6,24,.45);padding:16px;box-sizing:border-box}
#setpanel[hidden]{display:none}
#setpanel .sp{width:min(440px,100%);max-height:min(86dvh,680px);display:flex;flex-direction:column;background:var(--paper);color:var(--ink);border:2px solid var(--ink);border-radius:16px;box-shadow:8px 8px 0 var(--pink);overflow:hidden;font:400 13px 'DM Mono',ui-monospace,monospace}
#setpanel header{display:flex;align-items:center;gap:8px;padding:14px 16px 10px;border-bottom:2px solid var(--ink)}
#setpanel h2{margin:0;flex:1;font:800 28px/.9 'Bricolage Grotesque',sans-serif;font-stretch:75%;letter-spacing:-.02em}
#setpanel .x{width:44px;height:44px;border:2px solid var(--ink);border-radius:50%;background:var(--paper);font:700 14px 'DM Mono',monospace;cursor:pointer}
#setpanel nav{display:flex;border-bottom:2px solid var(--ink)}
#setpanel nav button{flex:1;padding:9px 0;border:0;background:none;font:500 12px 'DM Mono',monospace;cursor:pointer;color:var(--ink)}
#setpanel nav button+button{border-left:2px solid var(--ink)}
#setpanel nav button[aria-selected=true]{background:var(--spiral)}
#setpanel .body{overflow:auto;padding:12px 16px 16px;display:grid;gap:12px}
#setpanel .row{display:grid;grid-template-columns:118px 1fr auto;align-items:center;gap:10px}
#setpanel .row label{font-weight:500}
#setpanel .row output{min-width:44px;text-align:right;opacity:.7}
#setpanel input[type=range]{width:100%;accent-color:var(--pink)}
#setpanel .seg{display:flex;border:2px solid var(--ink);border-radius:999px;overflow:hidden}
#setpanel .seg button{flex:1;padding:5px 6px;border:0;background:none;font:500 11px 'DM Mono',monospace;cursor:pointer;color:var(--ink)}
#setpanel .seg button+button{border-left:2px solid var(--ink)}
#setpanel .seg button[aria-pressed=true]{background:var(--ink);color:var(--paper)}
@media (pointer:coarse){#setpanel .seg button,#setpanel nav button{min-height:44px}#setpanel input[type=range]{min-height:44px}}
@media (max-width:420px){#setpanel .row{grid-template-columns:92px 1fr auto;gap:6px}#setpanel .seg button{padding:5px 3px}}
#setpanel .note{margin:0;opacity:.65;font-size:11px;line-height:1.45}
#setpanel h3{margin:6px 0 0;font:700 13px 'DM Mono',monospace;text-transform:lowercase}
#setpanel .ev{display:flex;flex-wrap:wrap;gap:6px}
#setpanel .ev button{padding:5px 10px;border:2px solid var(--ink);border-radius:999px;background:var(--paper);font:500 11px 'DM Mono',monospace;cursor:pointer;box-shadow:2px 2px 0 var(--ink)}
#setpanel .ev button:active{transform:translate(2px,2px);box-shadow:none}
#setpanel .ev button.bad{background:#F7D3C8}
#setpanel .live{border:2px solid var(--ink);border-radius:12px;padding:10px 12px;display:grid;gap:8px;background:#fff8}
#setpanel .live .hl{font:700 13px/1.35 'DM Mono',monospace}
#setpanel .bars{display:grid;grid-template-columns:72px 1fr 38px;gap:4px 8px;align-items:center;font-size:11px}
#setpanel .bars i{display:block;height:8px;border:1.5px solid var(--ink);border-radius:999px;overflow:hidden;background:var(--paper)}
#setpanel .bars i b{display:block;height:100%;background:var(--pink)}
#setpanel .kv{display:grid;grid-template-columns:1fr 1fr;gap:2px 12px;font-size:11px}
#setpanel .reset{justify-self:start;padding:6px 12px;border:2px solid var(--ink);border-radius:999px;background:none;font:500 11px 'DM Mono',monospace;cursor:pointer}
`;
const GEAR = '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="2.6"/><path d="M10 2.2l1.3 2.1 2.4-.6.6 2.4 2.1 1.3-1.1 2.2 1.1 2.2-2.1 1.3-.6 2.4-2.4-.6L10 17.8l-1.3-2.1-2.4.6-.6-2.4-2.1-1.3 1.1-2.2-1.1-2.2 2.1-1.3.6-2.4 2.4.6z"/></svg>';
const PILLAR_NAME = { climate: 'weather', economy: 'economy', trade: 'trade', social: 'social', politics: 'politics', fortune: 'fortune', mind: 'mind' };
const EVENTS = [['festival', 'festival', ''], ['boom', 'boom', ''], ['peace', 'peace', ''], ['flood', 'flood', 'bad'], ['cyclone', 'cyclone', 'bad'], ['heatwave', 'heatwave', 'bad'], ['quake', 'earthquake', 'bad'], ['epidemic', 'epidemic', 'bad'], ['crash', 'market crash', 'bad'], ['unrest', 'unrest', 'bad'], ['war', 'war', 'bad']];

// mount the gear into `host` (a button row) and the panel into <body>. society: the live town (optional);
// mind: () => the man's society summary (optional, room only)
export function mountSettings({ host, society = null, mind = null, buttonClass = 'round', rooms = false } = {}) {
  if (!document.getElementById('setcss')) { const st = document.createElement('style'); st.id = 'setcss'; st.textContent = CSS; document.head.appendChild(st); }
  const gear = document.createElement('button');
  gear.className = buttonClass + ' setgear'; gear.id = 'setgear'; gear.setAttribute('aria-label', 'settings'); gear.title = 'settings'; gear.innerHTML = GEAR;
  host?.appendChild(gear);
  const panel = document.createElement('div'); panel.id = 'setpanel'; panel.hidden = true; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true'); panel.setAttribute('aria-label', 'settings');
  panel.innerHTML = `<div class="sp"><header><h2>settings</h2><button class="x" aria-label="close">✕</button></header>
    <nav role="tablist"><button role="tab" data-t="look">look</button><button role="tab" data-t="controls">controls</button><button role="tab" data-t="sound">sound</button><button role="tab" data-t="world">world</button></nav>
    <div class="body"></div></div>`;
  document.body.appendChild(panel);
  const body = panel.querySelector('.body');
  let tab = 'look', liveTimer = 0;

  const seg = (path, opts) => `<div class="seg" data-p="${path}">${opts.map(([v, l]) => `<button data-v="${v}" aria-pressed="${settings.get(path) === v}">${l}</button>`).join('')}</div>`;
  const range = (path, min, max, step, fmt = v => (+v).toFixed(2)) => `<input type="range" data-p="${path}" min="${min}" max="${max}" step="${step}" value="${settings.get(path)}"><output>${fmt(settings.get(path))}</output>`;
  const volName = v => v < 0.15 ? 'rigid' : v < 0.7 ? 'calm' : v < 1.4 ? 'normal' : v < 2.2 ? 'shaky' : 'chaos';

  function render() {
    panel.querySelectorAll('nav button').forEach(b => b.setAttribute('aria-selected', b.dataset.t === tab));
    if (tab === 'look') body.innerHTML = `
      <div class="row"><label>quality</label>${seg('look.quality', [['fast', 'fast'], ['auto', 'auto'], ['sharp', 'sharp']])}<span></span></div>
      <div class="row"><label>style</label>${seg('look.style', [['print', 'print'], ['paint', 'paint']])}<span></span></div>
      <div class="row"><label>paper grain</label>${range('look.grain', 0, 1, 0.05)}</div>
      <div class="row"><label>still lines</label>${seg('look.still', [[false, 'boil'], [true, 'still']])}<span></span></div>
      <div class="row"><label>camera shake</label>${seg('look.shake', [[true, 'on'], [false, 'off']])}<span></span></div>
      <div class="row"><label>place light</label>${seg('look.place', [[true, 'on'], [false, 'off']])}<span></span></div>
      <div class="row"><label>lens focus</label>${seg('look.focus', [[true, 'on'], [false, 'off']])}<span></span></div>
      <p class="note">fast lowers the pixel ratio for older phones. auto (and fast) softens the colour plate when frames run long, lines stay sharp; sharp never does. still lines stops the hand-drawn boil (also on when your system asks for reduced motion). camera shake off keeps the view steady on bumps, landings and crashes, and stops the camera's drift. place light lets a lane, a canal or a hall light itself its own way. lens focus softens the far background.</p>
      <button class="reset">reset everything</button>`;
    else if (tab === 'controls') body.innerHTML = `
      <div class="row"><label>look speed</label>${range('controls.look', 0.25, 3, 0.05, v => (+v).toFixed(2) + 'x')}</div>
      <div class="row"><label>invert Y</label>${seg('controls.invert', [[false, 'off'], [true, 'on']])}<span></span></div>
      <div class="row"><label>mouse</label>${seg('controls.capture', [[false, 'drag'], [true, 'captured']])}<span></span></div>
      <div class="row"><label>hands</label>${seg('controls.hands', [['right', 'right'], ['left', 'left'], ['one', 'one hand']])}<span></span></div>
      <p class="note">drag: hold the mouse button to look. captured: a click takes the mouse and it looks with no button held, Esc gives it back. look speed and invert apply to the mouse, a finger and a controller. hands moves the stick and buttons for left-handed play, or to one hand: the stick under your thumb on the right, and the camera follows when you push sideways. a controller works when plugged in or paired: left stick walks, right stick looks, X uses, A jumps, Y map, start pauses.</p>`;
    else if (tab === 'sound') body.innerHTML = `
      <div class="row"><label>volume</label>${range('sound.master', 0, 1, 0.05)}</div>
      <div class="row"><label>music</label>${range('sound.music', 0, 1, 0.05)}</div>
      <div class="row"><label>effects</label>${range('sound.sfx', 0, 1, 0.05)}</div>
      <div class="row"><label>space</label>${seg('sound.spatial', [['binaural', 'headphones'], ['stereo', 'speakers'], ['off', 'flat']])}<span></span></div>
      ${rooms ? `<div class="row"><label>room sound</label>${seg('sound.rooms', [[true, 'real'], [false, 'plain']])}<span></span></div>` : ''}
      <div class="row"><label>cafe music</label>${seg('sound.cafe', [[true, 'on'], [false, 'off']])}<span></span></div>
      <div class="row"><label>cafe level</label>${range('sound.cafeVol', 0, 1, 0.05)}</div>
      <div class="row"><label>ambience</label>${range('sound.ambience', 0, 1.5, 0.05)}</div>
      <p class="note">headphones: each sound reaches your two ears at slightly different times and colours, so a car, the sea or a cafe speaker sits where it is. speakers: plain left-right panning.${rooms ? ' room sound: every street, hall and home rings like its real size and walls; plain is one soft echo everywhere.' : ''}</p>`;
    else body.innerHTML = society ? `
      <div class="live" id="setlive"></div>
      <h3>how unstable is each part of the town</h3>
      ${PILLARS.map(k => `<div class="row"><label>${PILLAR_NAME[k]}</label>${range('world.vol.' + k, 0, 3, 0.05, volName)}</div>`).join('')}
      <p class="note">0 rigid · 1 normal · 3 chaos. it scales the noise and the odds of shocks, never the rules. it applies from today; reload to replay the town's 60-year history with it.</p>
      <h3>make something happen today</h3>
      <div class="ev">${EVENTS.map(([k, l, c]) => `<button data-ev="${k}" class="${c}">${l}</button>`).join('')}</div>
      <p class="note">events change your copy of the town only. other visitors keep the shared one.</p>` : '<p class="note">the town is not loaded on this page.</p>';
    wire(); live();
  }

  function wire() {
    body.querySelectorAll('.seg').forEach(s => s.querySelectorAll('button').forEach(b => b.onclick = () => {
      const raw = b.dataset.v, v = raw === 'true' ? true : raw === 'false' ? false : raw;
      settings.set(s.dataset.p, v); s.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
    }));
    body.querySelectorAll('input[type=range]').forEach(r => r.oninput = () => {
      settings.set(r.dataset.p, +r.value);
      const o = r.nextElementSibling; if (o) o.textContent = r.dataset.p.startsWith('world.vol') ? volName(+r.value) : (+r.value).toFixed(2);
      if (r.dataset.p.startsWith('world.vol.') && society) society.setVol(r.dataset.p.split('.')[2], +r.value);
    });
    body.querySelectorAll('[data-ev]').forEach(b => b.onclick = () => { society?.shock(b.dataset.ev); live(); });
    body.querySelector('.reset')?.addEventListener('click', () => { settings.reset(); render(); });
  }

  function live() {
    const el = body.querySelector('#setlive'); if (!el || !society) return;
    const s = society.summary(), m = mind?.();
    const pct = x => Math.round(x * 100) + '%';
    el.innerHTML = `<div class="hl">${s.date} · ${society.headline ? society.headline(s.day * 1440) : ''}</div>
      <div class="bars">${PILLARS.map(k => `<span>${PILLAR_NAME[k]}</span><i><b style="width:${Math.min(100, s.instability[k] * 140)}%"></b></i><span>${(s.instability[k]).toFixed(2)}</span>`).join('')}</div>
      <div class="kv"><span>politics: ${s.politics.regime} (${s.politics.years} y)</span><span>economy: ${s.economy.regime}</span>
      <span>jobless ${pct(s.economy.unemployment)}</span><span>prices ${s.economy.inflation >= 0 ? '+' : ''}${pct(s.economy.inflation)}/y</span>
      <span>trust ${pct(s.social.trust)}</span><span>wealth gini ${s.social.gini.toFixed(2)}</span>
      <span>season: ${s.climate.season}</span><span>${s.climate.disaster ? s.climate.disaster.kind + ' (' + s.climate.disaster.left + ' d)' : 'no disaster'}</span>
      ${m ? `<span>his hope ${pct(m.worldview.hope)}</span><span>his agency ${pct(m.worldview.agency)}</span><span>on his mind: ${m.thought?.topic || 'nothing much'}</span><span>load ${pct(m.load.threat)}</span>` : ''}</div>`;
  }

  function open() { panel.hidden = false; render(); clearInterval(liveTimer); liveTimer = setInterval(live, 2000); panel.querySelector('.x').focus(); }
  function close() { panel.hidden = true; clearInterval(liveTimer); gear.focus(); }
  gear.onclick = e => { e.stopPropagation(); open(); };
  panel.querySelector('.x').onclick = close;
  panel.addEventListener('click', e => { if (e.target === panel) close(); });
  panel.querySelectorAll('nav button').forEach(b => b.onclick = () => { tab = b.dataset.t; render(); });
  addEventListener('keydown', e => { if (!panel.hidden) { if (e.key === 'Escape') close(); e.stopPropagation(); } }, true);
  const setSociety = s => { society = s; if (!panel.hidden) render(); };   // the room loads the town after you are in
  return { open, close, setSociety, get isOpen() { return !panel.hidden; }, gear, panel };
}
