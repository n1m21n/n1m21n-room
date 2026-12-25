// Block 1d: the open world's screens in the room's design system (index.html): paper and ink, DM Mono with Bricolage
// headings, pill chips with an ink border, cards with a hard ink or pink shadow. main.js owns the state and calls these;
// this file owns only the DOM. Pieces: the place sign + clock (top left), the wallet + needs card (top right), the
// action prompt (bottom), toasts, the keys card, a shop's till, the map (Tab) and a person card for who he looks at.
const $ = (h, cls, html = '') => { const e = document.createElement(h); if (cls) e.className = cls; e.innerHTML = html; return e; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const ZONE_COL = { city: '#E0368F', beach: '#F6E27A', sea: '#2E3BDB', jungle: '#2FB59A', country: '#9BCB5E' };
const NEEDS = ['energy', 'hunger', 'fun', 'social', 'hygiene', 'stress'];

const CODE = { E: 'KeyE', Q: 'KeyQ', H: 'KeyH', F: 'KeyF', G: 'KeyG' };      // prompt keys -> key codes (touch: the prompt's buttons press them)
// touch: the moves card (the keys card's place): every key that is not walking, looking or the prompt, as buttons
const TOUCH_KEYS = [['Digit1', 'dance'], ['Digit2', 'side step'], ['Digit3', 'shadow box'], ['Digit4', 'kick'], ['KeyC', 'crawl'], ['Digit6', 'wave'], ['KeyM', 'sound on / off'], ['KeyB', 'who is this'], ['Tab', 'map']];

// what a standard pad calls the button that stands for each key (input.js BTN)
const PADGLYPH = { Space: 'A', KeyC: 'B', KeyE: 'X', Tab: 'Y', KeyQ: 'LB', KeyH: 'RB', Digit1: '↑', Digit2: '→', Digit3: '↓', Digit4: '←' };
export function makeUI({ onBuy, onClose, mapDraw, miniDraw = null, debug = false, touch = () => false, pad = () => false, onKey = () => {}, onPrompt = () => {}, onPause = () => {}, onStuck = () => {}, onMapClick = () => {}, onZoom = () => {}, onMapPan = () => {}, onMapOpen = () => {}, onGo = () => {}, onPlace = () => {}, places = () => [] }) {
  const root = document.body;
  // top left: where he is, and the clock
  const chrome = $('div', 'chrome');
  const sign = $('span', 'sign', '<i class="dot"></i><span class="lbl"></span>');
  const clock = $('span', 'pill clock', '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="8.2"/><line class="hh" x1="10" y1="10" x2="10" y2="5.6"/><line class="mh" x1="10" y1="10" x2="10" y2="3.4"/><circle class="pin" cx="10" cy="10" r="1.3"/></svg><span></span>');
  const home = $('a', 'pill home', 'the room'); home.href = '/'; home.style.textDecoration = 'none'; home.style.pointerEvents = 'auto';
  const left = $('div', 'lt'); left.append(home, sign, clock);
  // top right: the purse
  const wallet = $('span', 'pill wallet', '<i class="coin"></i><b></b><small></small>');
  const errand = $('span', 'pill errand', ''); errand.style.display = 'none';
  const dues = $('span', 'pill errand dues', ''); dues.style.display = 'none';        // 35 physics r3: what he owes for his knocks, and where to pay
  const right = $('div', 'rt'); right.append(wallet, errand, dues);
  chrome.append(left, right);
  const needs = $('div', 'card needs', '<h3></h3><div class="meters"></div>');
  const meters = needs.querySelector('.meters');
  for (const k of NEEDS) meters.append($('div', 'mrow', `<span>${k}</span><span class="mbar"><i></i></span>`));
  const prompt = $('div', 'prompt'), toast = $('div', 'toast');
  const keysBtn = $('button', 'pill keysbtn', '<kbd>?</kbd>keys'), keys = $('div', 'card keys');
  keys.hidden = true;
  keys.innerHTML = '<h3>keys</h3>' + [['WASD', 'walk'], ['shift', 'run'], ['space', 'jump'], ['E', 'use, go in, ride, buy'], ['J', 'phone: an errand'], ['B', 'who is this'], ['I', 'satchel'], ['Q', 'downstairs'], ['C', 'crawl'], ['1-6', 'dance, step, box, kick, crawl, wave'], ['H', 'horn or bell'], ['Tab', 'map'], ['M', 'sound'], ['drag', 'look around'], ['wheel', 'zoom']]
    .map(([k, t]) => `<div class="krow"><kbd>${k}</kbd><span>${t}</span></div>`).join('');
  const deskKeys = keys.innerHTML;
  const touchKeys = '<h3>moves</h3><div class="tgrid">' + TOUCH_KEYS.map(([c, t]) => `<button class="pill" data-code="${c}">${t}</button>`).join('') + '</div>';
  const keysFor = () => { const t = touch(); if (keysBtn.dataset.t === String(t)) return; keysBtn.dataset.t = t; keysBtn.innerHTML = t ? 'moves' : '<kbd>?</kbd>keys'; keys.innerHTML = t ? touchKeys : deskKeys; };
  keysFor();
  keysBtn.onclick = () => { keysFor(); keys.hidden = !keys.hidden; };
  keys.addEventListener('click', e => { const b = e.target.closest('[data-code]'); if (b) { keys.hidden = true; onKey(b.dataset.code); } });
  prompt.addEventListener('click', e => { const b = e.target.closest('[data-code]'); if (b) onKey(b.dataset.code); });
  const shop = $('div', 'card shop'); shop.hidden = true;
  // 35 media r1: a page he reads (the paper off the board or out of the satchel): the lines, what paper it is, a done button
  const read = $('div', 'card shop read'); read.hidden = true;
  read.addEventListener('click', e => { if (e.target.closest('.done')) read.hidden = true; });
  shop.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) onBuy(+b.dataset.k); else if (e.target.closest('.done')) onClose(); });
  // a click on the map marks a place (again on the mark, or the go button: there, at its front door); a drag looks round;
  // the list marks the nearest of a place's name; + and - zoom
  const map = $('div', 'card map', '<div class="mhead"><h3>map</h3><span class="mwhere"></span><button class="z" data-z="1" aria-label="zoom in">+</button><button class="z" data-z="-1" aria-label="zoom out">−</button><button class="x" aria-label="close map">Tab</button></div><canvas width="840" height="760"></canvas><div class="mgo"><select aria-label="find a place"></select><button class="go" hidden></button></div><div class="legend"></div>');
  map.hidden = true;
  const mcv = map.querySelector('canvas'), mctx = mcv.getContext('2d');
  map.querySelector('.legend').innerHTML = [['city', 'town'], ['beach', 'beach'], ['sea', 'sea'], ['jungle', 'jungle'], ['country', 'fields']].map(([z, t]) => `<span><i style="background:${ZONE_COL[z]}"></i>${t}</span>`).join('') + '<span><i class="opendot"></i>open, go in</span><span><i class="shutdot"></i>shut now</span><span><i class="pindot"></i>marked</span><span><i class="you"></i>you</span><span class="hint">mark a place, then teleport</span>';
  map.querySelector('.x').onclick = () => ui.map(false);
  for (const b of map.querySelectorAll('.z')) b.onclick = () => { onZoom(+b.dataset.z); ui.drawMap(); };
  const pick = map.querySelector('select'), go = map.querySelector('.go');
  pick.addEventListener('change', () => { if (pick.value) { onPlace(pick.value); ui.drawMap(); } pick.blur(); });
  go.addEventListener('click', () => onGo());
  // a press that moves 6 px is a drag (the map follows the finger); else a mark, at the point let go
  const at = e => { const r = mcv.getBoundingClientRect(); return [(e.clientX - r.left) * mcv.width / r.width, (e.clientY - r.top) * mcv.height / r.height]; };
  let press = null;
  mcv.addEventListener('pointerdown', e => { if (e.button > 0) return; press = { p: at(e), from: at(e), dragged: false }; mcv.setPointerCapture?.(e.pointerId); });
  mcv.addEventListener('pointermove', e => { if (!press) return; const p = at(e); if (!press.dragged && Math.hypot(p[0] - press.from[0], p[1] - press.from[1]) < 6) return;
    press.dragged = true; onMapPan(p[0] - press.p[0], p[1] - press.p[1]); press.p = p; ui.drawMap(); });
  mcv.addEventListener('pointerup', e => { if (press && !press.dragged) { onMapClick(...at(e)); ui.drawMap(); } press = null; });
  mcv.addEventListener('pointercancel', () => { press = null; });
  // the landing: the screen is paper while the street there goes up
  const veil = $('div', 'veil'); veil.hidden = true;
  mcv.addEventListener('wheel', e => { e.preventDefault(); onZoom(e.deltaY < 0 ? 1 : -1); ui.drawMap(); }, { passive: false });
  const tag = $('div', 'tag'), person = $('div', 'card person'); person.hidden = true; tag.hidden = true;
  const fps = $('div', 'fps'); fps.hidden = !debug;
  // plan 21 C3: the minimap, round, north up; hidden while the big map is open. Plan 22 R4: in the bottom-left corner (over
  // the stick on touch), clear of the satchel and the music row; a click or tap opens the big map
  const mini = $('canvas', 'mini'); mini.width = mini.height = 220; mini.hidden = !miniDraw; const nctx = mini.getContext('2d');
  mini.title = 'map'; mini.addEventListener('click', () => ui.map(true));
  // B10: the pause card: big buttons, the same on a keyboard and a finger
  const pausec = $('div', 'card pausec', '<h3>paused</h3><div class="pbtns"><button data-a="resume">resume</button><button data-a="settings">settings</button><button data-a="moves">controls</button><button data-a="stuck">stuck? take me out</button><button data-a="sound">sound on / off</button></div>');
  pausec.hidden = true; pausec.setAttribute('role', 'dialog'); pausec.setAttribute('aria-label', 'paused');
  pausec.addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a;
    if (a === 'resume') ui.pause(false);
    else if (a === 'settings') { ui.pause(false); document.getElementById('setgear')?.click(); }
    else if (a === 'moves') { ui.pause(false); keysFor(); keys.hidden = false; }
    else if (a === 'stuck') { ui.pause(false); onStuck(); }
    else if (a === 'sound') onKey('KeyM');
  });
  root.append(chrome, needs, prompt, pausec, toast, keysBtn, keys, shop, read, map, tag, person, fps, mini, veil);

  let toastT = 0, mapOn = false, last = {};
  const set = (k, v, fn) => { if (last[k] !== v) { last[k] = v; fn(v); } };   // touch the DOM only on change
  const ui = {
    place(zone, text) { set('place', zone + text, () => { sign.style.setProperty('--dot', ZONE_COL[zone] || ZONE_COL.city); sign.querySelector('.lbl').textContent = text; }); },
    clock(wd, h, night) {
      const hh = Math.floor(h), mm = Math.floor((h % 1) * 60);
      set('clock', `${wd} ${hh}:${mm}${night}`, () => {
        clock.lastChild.textContent = `${wd} ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
        clock.querySelector('.hh').setAttribute('transform', `rotate(${(h % 12) * 30} 10 10)`); clock.querySelector('.mh').setAttribute('transform', `rotate(${mm * 6} 10 10)`);
        clock.classList.toggle('night', night);
      });
    },
    dues(text) { set('dues', text, v => { dues.textContent = v; dues.style.display = v ? '' : 'none'; }); },
    errand(text) { set('errand', text, v => { errand.textContent = v; errand.style.display = v ? '' : 'none'; }); },
    wallet(text, bag) { set('wallet', text + bag, () => { wallet.querySelector('b').textContent = text; wallet.querySelector('small').textContent = bag ? `bag ${bag}` : ''; }); },
    needs(label, m) {
      set('doing', label, v => { needs.querySelector('h3').textContent = v; });
      NEEDS.forEach((k, i) => { const v = Math.max(0, Math.min(1, m[k] ?? 0)), bad = k === 'stress' ? v > 0.6 : v < 0.25, row = meters.children[i]; row.querySelector('i').style.width = `${(v * 100) | 0}%`; row.classList.toggle('bad', bad); });
    },
    // list: [[key, text], ...]; empty hides it
    // touch: each is a button that presses its key
    prompt(list) {
      const t = touch(), g = !t && pad();                       // touch: buttons; a pad in hand: its own glyphs; else key caps
      set('prompt', t + '|' + g + JSON.stringify(list), () => {
        prompt.innerHTML = list.map(([k, x]) => t ? `<button data-code="${CODE[k] || k}">${esc(x)}</button>` : `<span data-code="${CODE[k] || k}"><kbd${g ? ' class="pad"' : ''}>${esc(g ? (PADGLYPH[CODE[k] || k] || k) : k)}</kbd>${esc(x)}</span>`).join('');
        prompt.classList.toggle('on', list.length > 0);
      });
      keysFor(); onPrompt(list);
    },
    toast(t, secs = 2.2) { toast.textContent = t; toast.classList.add('on'); toastT = secs; },
    tick(dt) { if (toastT > 0 && (toastT -= dt) <= 0) toast.classList.remove('on'); },
    fps(v) { if (debug) fps.textContent = `${v | 0} fps`; },
    // s: { name, who, since, kind, line, items: [{ label, price }], purse, bag } | null
    read(r) {
      if (!r) { read.hidden = true; return; }
      read.innerHTML = `<div class="shead"><b>${esc(r.lines[0][1])}</b><span>${esc(r.note)}</span></div><div class="items">${r.lines.slice(1).map(l => `<p class="say">${esc(l[1])}</p>`).join('')}</div>` +
        `<div class="sfoot"><span></span><button class="done"><kbd>E</kbd>${touch() ? 'close' : 'done'}</button></div>`;
      read.hidden = false;
    },
    get reading() { return !read.hidden; },
    shop(s) {
      if (!s) { shop.hidden = true; return; }
      shop.innerHTML = `<div class="shead"><b>${esc(s.name)}</b><span>${esc(s.who)} · ${esc(s.kind)}${s.since ? ` since ${s.since}` : ""}</span></div>` +
        (s.line ? `<p class="say"><b>${esc(s.speaker)}</b>${esc(s.line)}</p>` : '') +
        `<div class="items">${s.items.map((g, k) => `<button data-k="${k}"${g.short ? ' class="short"' : ''}><kbd>${k + 1}</kbd><span>${esc(g.label)}</span><em>${esc(g.price)}</em></button>`).join('')}</div>` +
        (s.about ? `<p class="about">${esc(s.about)}</p>` : '') +
        `<div class="sfoot"><span class="pill wallet"><i class="coin"></i><b>${esc(s.purse)}</b>${s.bag ? `<small>bag ${s.bag}</small>` : ''}</span><button class="done"><kbd>E</kbd>done</button></div>`;
      shop.hidden = false;
    },
    mini(show = true) { if (!miniDraw) return; mini.hidden = !show || mapOn; if (!mini.hidden) miniDraw(nctx, mini.width, mini.height); },
    get mapOpen() { return mapOn; },
    hasPrompt() { return prompt.classList.contains('on'); },
    get pauseOpen() { return !pausec.hidden; },
    pause(on = pausec.hidden) { if (on === !pausec.hidden) return; pausec.hidden = !on; if (on) { keys.hidden = true; pausec.querySelector('button').focus?.(); } onPause(on); },
    map(on = !mapOn) { mapOn = on; map.hidden = !on; if (on) { map.querySelector('.x').textContent = touch() ? 'close' : 'Tab'; onMapOpen();
      if (pick.options.length < 2) pick.innerHTML = '<option value="">find a place…</option>' + places().map(n => `<option>${esc(n)}</option>`).join('');
      pick.value = ''; ui.drawMap(); } },
    marked(name) { go.hidden = !name; if (name) go.textContent = `teleport to ${name}`; },
    veil(text) { veil.hidden = !text; if (text) veil.textContent = text; },
    drawMap() { if (!mapOn) return; const w = mapDraw(mctx, mcv.width, mcv.height); if (w) map.querySelector('.mwhere').textContent = w; },
    // p: { name, age, job, home, work, family } | null; at: [x, y] screen point over the head
    person(p, at) {
      if (!p) { person.hidden = true; tag.hidden = true; last.person = null; return; }
      set('person', p.id, () => {
        person.innerHTML = `<div class="phead"><i class="face" style="background:${p.col}"></i><div><b>${esc(p.name)}</b><span>${esc(p.age)} · ${esc(p.job)}</span></div></div>` +
          `<div class="pgrid">${[['home', p.home], ['work', p.work], ['family', p.family], ['bond', p.bond], ['means', p.means], ['purse', p.spend], ['last year', p.year], ['clinic', p.clinic], ['worry', p.worry]].filter(r => r[1]).map(([k, v]) => `<span>${k}</span><b>${esc(v)}</b>`).join('')}</div>`;
        tag.textContent = p.name.split(' ')[0];
      });
      person.hidden = false;
      if (at) { tag.hidden = false; tag.style.transform = `translate(${at[0] | 0}px, ${at[1] | 0}px) translate(-50%, -100%)`; } else tag.hidden = true;
    },
  };
  return ui;
}
