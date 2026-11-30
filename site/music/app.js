// n1m21n / music: the in-page player, the record crate, and library search.
// Pages are complete without this file (each track page has a native <audio>). With it:
//  - one player bar that keeps playing while you browse (links inside /music/ swap <main> instead of reloading)
//  - play/pause, previous/next, waveform seek, volume, shuffle (tracks / albums / everything), repeat, queue
//  - keyboard and lock-screen (Media Session) controls; state survives reloads (localStorage)
//  - the player takes the colours of the album playing; one tab plays at a time (shared with the room)
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fmt = s => { s = Math.max(0, Math.round(s || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const shuffled = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
document.documentElement.classList.add('js');
// GA4 events go through gtag when the page loaded it (music/config.json ga4_id); without it they go nowhere
const track = (name, params) => { try { window.gtag?.('event', name, params); } catch {} };

const ICON = {
  play: 'M7 4.5l13 7.5-13 7.5z', pause: 'M6 4h4v16H6zM14 4h4v16h-4z', prev: 'M6 5h2v14H6zM20 5v14L9 12z', next: 'M16 5h2v14h-2zM4 5l11 7-11 7z',
  shuffle: 'M16 4h4v4l-1.5-1.5-4 4-1.4-1.4 4-4zM4 6.6L5.4 5.2 18.5 18.3 20 16.8V21h-4.2l1.3-1.3zM9.6 13l1.4 1.4-5.6 5.6L4 18.6z',
  repeat: 'M7 7h10V4l4 4-4 4V9H7v4H5V9a2 2 0 012-2zm10 10H7v3l-4-4 4-4v3h10v-4h2v4a2 2 0 01-2 2z',
  queue: 'M4 6h12v2H4zm0 5h12v2H4zm0 5h8v2H4zm12 0v-5l5 3.5z', vol: 'M4 9h4l5-4v14l-5-4H4zm12.5 3a4 4 0 00-2-3.5v7a4 4 0 002-3.5z',
  mute: 'M4 9h4l5-4v14l-5-4H4zm12.6.2l1.4-1.4 2 2 2-2 1.4 1.4-2 2 2 2-1.4 1.4-2-2-2 2-1.4-1.4 2-2z',
};
const icon = k => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[k]}"/></svg>`;

let DATA, BY = {};          // BY['album/n'] -> {a, t}
const key = (a, t) => `${a.id}/${t.n}`;
const ready = fetch('/music/player.json').then(r => r.json()).then(d => {
  DATA = d;
  for (const a of d.albums) for (const t of a.tracks) BY[key(a, t)] = { a, t };
});

// ---------- state
const S = Object.assign({ queue: [], i: 0, pos: 0, vol: 0.9, muted: false, shuffle: 'off', repeat: 'off', base: [] },
  JSON.parse(localStorage.getItem('n1m21n-music-player') || '{}'));
const save = () => localStorage.setItem('n1m21n-music-player', JSON.stringify({ ...S, pos: audio.currentTime || S.pos }));
const audio = new Audio();
audio.preload = 'metadata';
const me = Math.random().toString(36).slice(2);
const bus = 'BroadcastChannel' in window ? new BroadcastChannel('n1m21n-music') : null;
if (bus) bus.onmessage = e => { if (e.data?.playing && e.data.playing !== me && !audio.paused) audio.pause(); };
const cur = () => BY[S.queue[S.i]];

// ---------- player bar
const P = $('#player');
P.innerHTML = `<div class="row">
<a class="now" href="/music/"><img alt="" width="52" height="52"><div class="meta"><b></b><span></span></div></a>
<div class="ctl">
<button type="button" class="opt" data-k="shuffle" aria-label="shuffle: off" aria-pressed="false">${icon('shuffle')}<span class="badge"></span></button>
<button type="button" data-k="prev" aria-label="previous">${icon('prev')}</button>
<button type="button" class="big" data-k="play" aria-label="play">${icon('play')}</button>
<button type="button" data-k="next" aria-label="next">${icon('next')}</button>
<button type="button" class="opt" data-k="repeat" aria-label="repeat: off" aria-pressed="false">${icon('repeat')}<span class="badge"></span></button>
</div>
<div class="side">
<button type="button" data-k="mute" aria-label="mute">${icon('vol')}</button>
<input type="range" min="0" max="1" step="0.01" aria-label="volume">
<button type="button" data-k="queue" aria-label="queue" aria-expanded="false">${icon('queue')}</button>
</div></div>
<div class="wave"><span class="t0">0:00</span><canvas role="slider" tabindex="0" aria-label="seek" aria-valuemin="0"></canvas><span class="t1">0:00</span></div>
<div class="q" hidden><h3>Up next</h3><ol></ol></div>`;
const btn = k => $(`[data-k="${k}"]`, P), cv = $('canvas', P), vol = $('input[type=range]', P), Q = $('.q', P);

function theme() {
  const th = cur()?.a.theme;
  const v = th ? { pg: th.g, pi: th.i, pm: th.m, pa: th.a, pat: th.at, poa: th.oa } : {};
  for (const k of ['pg', 'pi', 'pm', 'pa', 'pat', 'poa']) v[k] ? P.style.setProperty('--' + k, v[k]) : P.style.removeProperty('--' + k);
}
function show() {
  const c = cur();
  if (!c) { P.hidden = true; document.body.style.setProperty('--playerh', '0px'); return; }
  P.hidden = false;
  const { a, t } = c;
  $('.now', P).href = `/music/${a.id}/${t.id}/`;
  $('.now img', P).src = '/' + a.cover;
  $('.meta b', P).textContent = t.title;
  $('.meta span', P).textContent = `${t.by} · ${a.title}`;
  $('.t1', P).textContent = fmt(t.dur);
  theme(); paintButtons(); mark(); wave();
  document.body.style.setProperty('--playerh', P.offsetHeight + 'px');
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: t.title, artist: t.by, album: a.title,
    artwork: [{ src: '/' + a.cover, sizes: '400x400', type: 'image/webp' }] });
}
function paintButtons() {
  const p = !audio.paused;
  btn('play').innerHTML = icon(p ? 'pause' : 'play'); btn('play').setAttribute('aria-label', p ? 'pause' : 'play');
  const sh = { off: '', track: 'T', album: 'A', all: '∞' }[S.shuffle];
  btn('shuffle').setAttribute('aria-pressed', S.shuffle !== 'off'); btn('shuffle').setAttribute('aria-label', `shuffle: ${{ off: 'off', track: 'tracks', album: 'albums', all: 'everything' }[S.shuffle]}`);
  $('.badge', btn('shuffle')).textContent = sh;
  btn('repeat').setAttribute('aria-pressed', S.repeat !== 'off'); btn('repeat').setAttribute('aria-label', `repeat: ${S.repeat}`);
  $('.badge', btn('repeat')).textContent = S.repeat === 'one' ? '1' : '';
  btn('mute').innerHTML = icon(S.muted || S.vol === 0 ? 'mute' : 'vol');
  vol.value = S.vol; audio.volume = S.vol; audio.muted = S.muted;
  if ('mediaSession' in navigator) navigator.mediaSession.playbackState = p ? 'playing' : 'paused';
  document.body.classList.toggle('playing-this', p && cur()?.a.id === $('[data-album]')?.dataset.album);
}
function mark() {
  const c = S.queue[S.i];
  for (const r of $$('.trk')) r.classList.toggle('now', `${r.dataset.a}/${r.dataset.n}` === c);
}

// ---------- waveform: thin rounded bars mirrored about the centre line, one every few pixels, resampled from the
// track's peaks; the played part in the accent colour, the rest muted, a playhead, and a faint preview of where a
// click would land while the mouse is over it
let hoverF = -1;
function wave() {
  const c = cur(); if (!c) return;
  const dpr = devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
  if (!w) return;
  cv.width = w * dpr; cv.height = h * dpr;
  const g = cv.getContext('2d'); g.scale(dpr, dpr);
  const pk = c.t.peaks || [], d = audio.duration || c.t.dur, f = d ? audio.currentTime / d : 0;
  const css = getComputedStyle(P), on = css.getPropertyValue('--pa').trim() || '#E0368F', off = css.color;
  const bw = w < 500 ? 2 : 2.5, step = bw + (w < 500 ? 1.5 : 2), n = Math.max(1, Math.floor(w / step)), x0 = (w - n * step + (step - bw)) / 2;
  // each bar takes the loudest peak in its span (or interpolates when there are more bars than peaks)
  const at = i => {
    if (!pk.length) return 0.1;
    const lo = i / n * pk.length, hi = (i + 1) / n * pk.length;
    if (hi - lo >= 1) { let m = 0; for (let k = Math.floor(lo); k < Math.ceil(hi) && k < pk.length; k++) m = Math.max(m, pk[k]); return m / 99; }
    const p = Math.min(pk.length - 1, lo), k = Math.floor(p), t = p - k;
    return ((pk[k] || 0) * (1 - t) + (pk[Math.min(pk.length - 1, k + 1)] || 0) * t) / 99;
  };
  const mid = h / 2, r = bw / 2;
  for (let i = 0; i < n; i++) {
    const x = x0 + i * step, bh = Math.max(bw, Math.min(1, at(i)) * (h - 4)), cx = (x + bw / 2) / w;
    const played = cx <= f, hov = hoverF >= 0 && !played && cx <= hoverF;
    g.fillStyle = played ? on : off; g.globalAlpha = played ? 1 : hov ? 0.6 : 0.28;
    g.beginPath();
    if (g.roundRect) g.roundRect(x, mid - bh / 2, bw, bh, r); else g.rect(x, mid - bh / 2, bw, bh);
    g.fill();
  }
  // playhead
  g.globalAlpha = 1; g.fillStyle = off;
  const px = Math.round(Math.min(w - 1, Math.max(1, f * w)));
  g.fillRect(px - 1, 1, 2, h - 2);
  cv.setAttribute('aria-valuemax', Math.round(d)); cv.setAttribute('aria-valuenow', Math.round(audio.currentTime));
  cv.setAttribute('aria-valuetext', `${fmt(audio.currentTime)} of ${fmt(d)}`);
  $('.t0', P).textContent = fmt(audio.currentTime);
}
cv.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const r = cv.getBoundingClientRect(); hoverF = (e.clientX - r.left) / r.width; wave(); });
cv.addEventListener('pointerleave', () => { hoverF = -1; wave(); });
let drag = false;
const seekAt = e => { const r = cv.getBoundingClientRect(), d = audio.duration || cur()?.t.dur; if (d) audio.currentTime = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * d; wave(); };
cv.addEventListener('pointerdown', e => { drag = true; cv.setPointerCapture(e.pointerId); seekAt(e); });
cv.addEventListener('pointermove', e => drag && seekAt(e));
cv.addEventListener('pointerup', () => { drag = false; save(); });
cv.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); seek(e.key === 'ArrowLeft' ? -5 : 5); } });
addEventListener('resize', wave);

// ---------- playback
function load(i, play = true, pos = 0) {
  if (!S.queue.length) return;
  S.i = (i + S.queue.length) % S.queue.length;
  const c = cur(); if (!c) return;
  audio.src = '/' + c.t.src;
  audio.currentTime = pos;
  if (pos) audio.addEventListener('loadedmetadata', () => { audio.currentTime = pos; }, { once: true });
  if (play) go();
  show(); save();
}
function go() { audio.play().catch(() => {}); bus?.postMessage({ playing: me }); }
function toggle() { if (!cur()) return; audio.paused ? (audio.src ? go() : load(S.i, true, S.pos)) : audio.pause(); }
function next(auto = false) {
  if (auto && S.repeat === 'one') { audio.currentTime = 0; return go(); }
  if (S.i + 1 >= S.queue.length) { if (auto && S.repeat === 'off') { audio.pause(); audio.currentTime = 0; return show(); } return load(0); }
  load(S.i + 1);
}
function prev() { if (audio.currentTime > 3) { audio.currentTime = 0; return wave(); } load(S.i - 1); }
function seek(d) { audio.currentTime = Math.max(0, Math.min((audio.duration || 0) - 0.1, audio.currentTime + d)); wave(); }

// a queue: the list the play came from, in its order; shuffle then reorders it
function order(base, start) {
  S.base = base;
  if (S.shuffle === 'off') return { q: base, i: Math.max(0, base.indexOf(start)) };
  if (S.shuffle === 'track') { const r = shuffled(base.filter(k => k !== start)); return { q: start ? [start, ...r] : r, i: 0 }; }
  const all = DATA.albums.flatMap(a => a.tracks.map(t => key(a, t)));
  if (S.shuffle === 'all') { const r = shuffled(all.filter(k => k !== start)); return { q: start ? [start, ...r] : r, i: 0 }; }
  // album shuffle: albums in random order, each album's tracks in order; the album you started in plays first
  const first = (start || base[0]).split('/')[0];
  const ids = [first, ...shuffled(DATA.albums.map(a => a.id).filter(id => id !== first))];
  const q = ids.flatMap(id => DATA.albums.find(a => a.id === id).tracks.map(t => `${id}/${t.n}`));
  return { q, i: Math.max(0, q.indexOf(start || q[0])) };
}
function playList(base, start) { const { q, i } = order(base, start); S.queue = q; load(i); }
function reshuffle() { const at = S.queue[S.i]; if (!S.base?.length) S.base = [...S.queue]; const { q, i } = order(S.base, at); S.queue = q; S.i = Math.max(0, q.indexOf(at)); if (S.i < 0) S.i = i; save(); show(); if (!Q.hidden) queue(); }

audio.addEventListener('play', paintButtons);
audio.addEventListener('pause', () => { paintButtons(); save(); });
// analytics: one music_play per track start (not per resume), music_complete when it plays to the end
let sent = null;
const about = () => { const c = cur(); return c && { album_id: c.a.id, album: c.a.title, track_id: `${c.a.id}/${c.t.id}`, track: c.t.title, n: c.t.n }; };
audio.addEventListener('playing', () => { const k = S.queue[S.i]; if (k !== sent) { sent = k; track('music_play', { ...about(), shuffle: S.shuffle, source: location.pathname }); } });
audio.addEventListener('ended', () => { track('music_complete', about()); sent = null; next(true); });
let last = 0;
audio.addEventListener('timeupdate', () => { if (!drag) wave(); const n = Date.now(); if (n - last > 4000) { last = n; save(); }
  if ('mediaSession' in navigator && audio.duration) try { navigator.mediaSession.setPositionState({ duration: audio.duration, position: audio.currentTime, playbackRate: 1 }); } catch {} });
addEventListener('pagehide', save);

P.addEventListener('click', e => {
  const k = e.target.closest('button')?.dataset.k; if (!k) return;
  if (k === 'play') toggle();
  if (k === 'next') next();
  if (k === 'prev') prev();
  if (k === 'shuffle') { S.shuffle = { off: 'track', track: 'album', album: 'all', all: 'off' }[S.shuffle]; reshuffle(); }
  if (k === 'repeat') { S.repeat = { off: 'all', all: 'one', one: 'off' }[S.repeat]; paintButtons(); save(); }
  if (k === 'mute') { S.muted = !S.muted; paintButtons(); save(); }
  if (k === 'queue') { Q.hidden = !Q.hidden; btn('queue').setAttribute('aria-expanded', !Q.hidden); if (!Q.hidden) queue(); }
});
vol.addEventListener('input', () => { S.vol = +vol.value; S.muted = false; paintButtons(); save(); });
function queue() {
  const from = S.i, list = S.queue.slice(from, from + 60);
  $('ol', Q).innerHTML = list.map((k, j) => { const c = BY[k]; return c ? `<li data-j="${from + j}" class="${j ? '' : 'cur'}"><span>${esc(c.t.title)} <small>${esc(c.a.title)}</small></span><small>${fmt(c.t.dur)}</small></li>` : ''; }).join('');
}
Q.addEventListener('click', e => { const li = e.target.closest('li'); if (li) { load(+li.dataset.j); queue(); } });

if ('mediaSession' in navigator) {
  const ms = navigator.mediaSession, h = (a, f) => { try { ms.setActionHandler(a, f); } catch {} };
  h('play', go); h('pause', () => audio.pause()); h('previoustrack', prev); h('nexttrack', () => next());
  h('seekbackward', d => seek(-(d.seekOffset || 10))); h('seekforward', d => seek(d.seekOffset || 10));
  h('seekto', d => { audio.currentTime = d.seekTime; wave(); });
}

// keyboard: space play/pause · ←/→ seek 5 s · shift+←/→ (or p / n) previous / next · ↑/↓ volume · m mute · s shuffle · r repeat · q queue · / search
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest('input, select, textarea, [contenteditable]')) return;
  if (e.target.closest('#crate') && ['ArrowLeft', 'ArrowRight', 'Enter', ' '].includes(e.key)) return;
  if (e.target.closest('button, a') && (e.key === ' ' || e.key === 'Enter')) return;
  const k = e.key, act = {
    ' ': toggle, k: toggle, ArrowLeft: () => e.shiftKey ? prev() : seek(-5), ArrowRight: () => e.shiftKey ? next() : seek(5),
    p: prev, n: () => next(), m: () => btn('mute').click(), s: () => btn('shuffle').click(), r: () => btn('repeat').click(), q: () => btn('queue').click(),
    ArrowUp: () => { S.vol = Math.min(1, S.vol + 0.05); paintButtons(); }, ArrowDown: () => { S.vol = Math.max(0, S.vol - 0.05); paintButtons(); },
    '/': () => $('#q')?.focus(), Escape: () => { if (!Q.hidden) btn('queue').click(); },
  }[k];
  if (!act || (!cur() && !['/', 'Escape'].includes(k))) return;
  if (['ArrowUp', 'ArrowDown'].includes(k) && !cur()) return;
  e.preventDefault(); act();
});

// ---------- page wiring (runs on first load and after every in-site navigation)
function pageList(el) {
  // the list a play button belongs to: the album on album/track pages, the visible tracks in the library index
  const art = $('[data-album]');
  if (el?.closest('#index')) return $$('#index .trk:not([hidden])').map(r => `${r.dataset.a}/${r.dataset.n}`);
  const id = art?.dataset.album || el?.dataset.play?.split('/')[0];
  const a = DATA.albums.find(x => x.id === id);
  return a ? a.tracks.map(t => key(a, t)) : [];
}
// a track row plays when clicked anywhere: the title also opens the track page (the player keeps going), the
// download and album links only do their own thing
document.addEventListener('click', async e => {
  const row = e.target.closest('.trk');
  if (!row || e.target.closest('[data-play], a.dl, a.ta, abbr') || e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
  await ready;
  const k = `${row.dataset.a}/${row.dataset.n}`, isTitle = e.target.closest('a.tt');
  if (k === S.queue[S.i] && audio.src) { if (!isTitle) toggle(); else if (audio.paused) go(); return; }
  playList(pageList(row), k);
});
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-play], [data-shuffle]');
  if (!b) return;
  e.preventDefault(); await ready;
  if (b.dataset.shuffle) { const a = DATA.albums.find(x => x.id === b.dataset.shuffle); S.shuffle = 'track'; playList(a.tracks.map(t => key(a, t)), null); return; }
  const k = b.dataset.play;
  if (k === S.queue[S.i] && audio.src) return toggle();
  playList(pageList(b), k);
});

// analytics for links: downloads and other platforms
document.addEventListener('click', e => {
  const a = e.target.closest('a[href]'); if (!a) return;
  const art = $('[data-album]'), row = a.closest('[data-a]');
  const album_id = row?.dataset.a || art?.dataset.album, n = row?.dataset.n || art?.dataset.n;
  if (a.hasAttribute('download')) track('file_download', { file_name: a.href.split('/').pop(), link_url: a.href, kind: 'track', album_id, n });
  else if (a.dataset.out) track('listen_elsewhere', { platform: a.dataset.out, link_url: a.href, album_id, n });
}, true);

function library() {
  const tools = $('.tools'); if (!tools) return;
  tools.hidden = false;
  // search filters the track index and the release grid (and so the crate)
  $('#q').addEventListener('input', () => {
    const q = $('#q').value.trim().toLowerCase();
    const okT = (a, t) => !q || `${t.title} ${a.title} ${t.by} ${t.isrc || ''}`.toLowerCase().includes(q);
    let shown = 0;
    for (const r of $$('#index .trk')) { const m = BY[`${r.dataset.a}/${r.dataset.n}`]; r.hidden = !(m && okT(m.a, m.t)); shown += !r.hidden; }
    for (const li of $$('#grid li')) { const a = DATA.albums.find(x => x.id === li.dataset.a); li.hidden = !a.tracks.some(t => okT(a, t)); }
    const em = $('#empty');
    if (!shown && !em) $('#index').insertAdjacentHTML('afterend', '<p class="empty" id="empty">Nothing matches.</p>');
    if (shown && em) em.outerHTML = '';
    ci = 0; crate();
  });
  crate();
}

// the crate: a wooden record crate standing sideways at an angle, its front wall on the left. Sleeves stand in a
// row running right; the ones you have flipped fall left onto the front wall (you see their backs), the one you are
// on stands up a little. Mouse and touch work the same way, like a hand in a real crate:
//   drag left   the sleeve under your hand tips over to the left and the next one comes up; keep going to flip on
//   drag right  the last flipped sleeve stands back up
//   lift the front sleeve up  it comes out of the crate and its album opens (or click / tap it, or Enter)
//   wheel, ←/→ and the arrow buttons flip one at a time; a click on a sleeve further along flips to it; Space plays
let ci = 0;
function crate() {
  const el = $('#crate'); if (!el || !DATA) return;
  const ids = $$('#grid li:not([hidden])').map(li => li.dataset.a), al = ids.map(id => DATA.albums.find(a => a.id === id));
  if (!al.length) { el.innerHTML = '<p class="empty">Nothing matches.</p>'; return; }
  ci = Math.min(ci, al.length - 1);
  if (!el.dataset.on) {
    el.dataset.on = 1; el.tabIndex = 0; el.setAttribute('role', 'listbox'); el.setAttribute('aria-roledescription', 'record crate');
    el.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') flip(ci + 1); else if (e.key === 'ArrowLeft') flip(ci - 1);
      else if (e.key === 'Enter') return pickOut();
      else if (e.key === ' ') { e.preventDefault(); return playFrom($('.rec.on', el).dataset.a); }
      else return;
      e.preventDefault();
    });
    let wheelT = 0;
    el.addEventListener('wheel', e => { if (Math.abs(e.deltaX) < Math.abs(e.deltaY) && !e.shiftKey) return; e.preventDefault(); const n = Date.now(); if (n - wheelT < 120) return; wheelT = n;
      flip(ci + Math.sign(e.deltaX || e.deltaY)); }, { passive: false });
    // one pointer model for mouse, pen and touch
    let g = null;
    const TIP = () => $('.rec', el).offsetWidth * 0.38;          // how far the hand travels to tip one sleeve over
    el.addEventListener('pointerdown', e => {
      if (e.button || e.target.closest('.nav') || el.dataset.out) return;
      const rec = e.target.closest('.rec');
      g = { x: e.clientX, y: e.clientY, mode: null, rec, id: e.pointerId, t: performance.now(), v: 0, lx: e.clientX, vy: 0, ly: e.clientY };
    });
    el.addEventListener('pointermove', e => {
      if (!g || e.pointerId !== g.id) return;
      const dx = e.clientX - g.x, dy = e.clientY - g.y, rs = $('.rec', el).offsetWidth;
      const now = performance.now(), dt = Math.max(1, now - g.t);
      g.v = (e.clientX - g.lx) / dt; g.vy = (e.clientY - g.ly) / dt; g.t = now; g.lx = e.clientX; g.ly = e.clientY;
      if (!g.mode) {
        if (Math.hypot(dx, dy) < 8) return;
        g.mode = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'fwd' : 'back')
          : dy < 0 && g.rec?.classList.contains('on') ? 'pick' : 'none';   // anything else belongs to the page (scroll)
        if (g.mode === 'none') { g = null; return; }
        try { el.setPointerCapture(e.pointerId); } catch {}
        el.classList.add('held'); el.classList.toggle('lifting', g.mode === 'pick');
      }
      if (g.mode === 'pick') return lift(Math.max(0, -dy) / rs);
      // the sleeve follows the hand; once it has gone all the way over the hand is on the next one
      let f = (g.mode === 'fwd' ? -dx : dx) / TIP();
      const n = $$('.rec', el).length;
      while (f >= 1 && (g.mode === 'fwd' ? ci < n - 1 : ci > 0)) { tip(0); flip(ci + (g.mode === 'fwd' ? 1 : -1), true); g.x += (g.mode === 'fwd' ? -1 : 1) * TIP(); f -= 1; }
      const can = g.mode === 'fwd' ? ci < n - 1 : ci > 0;
      tip(can ? (g.mode === 'fwd' ? 1 : -1) * Math.max(0, Math.min(1, f)) : 0);
    });
    const end = e => {
      if (!g || e.pointerId !== g.id) return;
      const m = g.mode, vy = g.vy, v = g.v, rs = $('.rec', el).offsetWidth, up = (g.y - e.clientY) / rs, f = Math.abs(+el.dataset.tip || 0);
      el.classList.remove('held', 'lifting'); g = null;
      // let go high enough, or flick it, and it comes out / falls; otherwise it settles back where it was
      if (m === 'pick') { if (up > 0.3 || (up > 0.1 && vy < -0.6)) pickOut(); else lift(0); }
      if (m === 'fwd') { tip(0); if (f > 0.4 || (f > 0.08 && v < -0.5)) flip(ci + 1, true); }
      if (m === 'back') { tip(0); if (f > 0.4 || (f > 0.08 && v > 0.5)) flip(ci - 1, true); }
      if (m) el.dataset.dragged = Date.now();
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', () => { if (g) { lift(0); tip(0); g = null; el.classList.remove('held', 'lifting'); } });
    el.addEventListener('click', e => {
      if (Date.now() - (+el.dataset.dragged || 0) < 350) return;
      const nb = e.target.closest('.nav'); if (nb) return flip(ci + (nb.classList.contains('n') ? 1 : -1));
      const r = e.target.closest('.rec'); if (!r) return;
      if (+r.dataset.j !== ci) return flip(+r.dataset.j);
      pickOut();
    });
    addEventListener('resize', () => $('#crate') && layout());
  }
  delete el.dataset.out;
  el.innerHTML = `<div class="cap" aria-live="polite"></div>
<div class="stage"><div class="box">
<i class="w floor"></i><i class="w back"></i><i class="w side l"></i><i class="w side r"></i>
${al.map((a, j) => `<button type="button" class="rec" role="option" data-a="${a.id}" data-j="${j}" aria-label="${esc(a.title)}, ${a.year}"><img src="/${esc(a.cover)}" alt="" draggable="false" width="300" height="300"><i class="ed t"></i><i class="ed r"></i><span class="bk"><b>${esc(a.title)}</b><span>${a.year} · ${a.tracks.length} track${a.tracks.length > 1 ? 's' : ''}</span></span></button>`).join('')}
<i class="w front"><span class="grip"></span></i>
</div></div>
<button type="button" class="nav p" aria-label="previous record">←</button><button type="button" class="nav n" aria-label="next record">→</button>`;
  layout();
}
// move to sleeve j: the sleeves in between fall (or stand back up) one after another, like a thumb running over them
function flip(j, now = false) {
  const el = $('#crate'), recs = $$('.rec', el); if (!recs.length) return;
  j = Math.max(0, Math.min(recs.length - 1, j)); if (j === ci) return;
  const from = ci; ci = j;
  recs.forEach((r, k) => {
    const lo = Math.min(from, j), hi = Math.max(from, j);
    r.style.transitionDelay = !now && k >= lo && k <= hi ? `${Math.abs(k - from) * 45}ms` : '0ms';
  });
  layout();
}
// a sleeve part-way over, held by the hand: f > 0 tips the front one forward, f < 0 stands the last flipped one up
function tip(f) {
  const el = $('#crate'); if (!el) return;
  if (f) el.dataset.tip = f; else delete el.dataset.tip;
  $$('.rec', el).forEach(r => r.classList.toggle('tipping', !!f && (f > 0 ? +r.dataset.j === ci : +r.dataset.j === ci - 1)));
  layout();
}
// the front sleeve follows the hand up out of the crate (f = how far, in sleeve heights)
function lift(f) {
  const r = $('#crate .rec.on'); if (!r) return;
  r.style.transitionDelay = '0ms';
  r.dataset.lift = f; layout();
}
// take the front sleeve out of the crate and open its album
function pickOut() {
  const el = $('#crate'), r = $('.rec.on', el); if (!r || el.dataset.out) return;
  el.dataset.out = 1; r.style.transitionDelay = '0ms'; r.classList.add('out');
  const rs = r.offsetWidth, z = parseFloat(r.dataset.z);
  r.style.transform = `translateZ(${z}px) translateY(${-rs * 1.15}px) rotateX(0deg)`;
  setTimeout(() => nav(`/music/${r.dataset.a}/`), 380);
}
function layout() {
  const el = $('#crate'), recs = $$('.rec', el); if (!recs.length) return;
  const rs = recs[0].offsetWidth, D = rs * 1.4, n = recs.length, m = rs * 0.06;   // D: inside depth (music.css --D)
  // every sleeve stays inside the walls. Flipped ones lie forward, all at one angle (so they never cut through each
  // other), the first one just clearing the front wall; the ones still to come lean back a little, clear of the back wall
  const FWD = rs * 0.42, BACK = rs * Math.sin(8 * Math.PI / 180);
  const front = D / 2 - m - FWD, gap = Math.min(rs * 0.05, (D - 2 * m - FWD - BACK) / Math.max(1, n - 1));
  const lean = () => Math.asin(FWD / rs) * 180 / Math.PI;
  recs.forEach((r, j) => {
    const d = j - ci, z = front - j * gap;
    r.dataset.z = z;
    let t;
    const tp = +el.dataset.tip || 0, up = rs * 0.22;
    if (d === 0 && tp > 0)       // front sleeve on its way over: from standing (lifted) to lying forward
      t = `translateZ(${z}px) translateY(${-up * (1 - tp)}px) rotateX(${-4 - (lean(-1) - 4) * tp}deg)`;
    else if (d === -1 && tp < 0) // last flipped sleeve being stood back up
      t = `translateZ(${z}px) translateY(${-up * -tp}px) rotateX(${-lean(-1) + (lean(-1) - 4) * -tp}deg)`;
    else if (d < 0) t = `translateZ(${z}px) rotateX(${-lean(d)}deg)`;                                    // passed: tipped forward, back showing
    else if (d === 0) {                                                                                // this one: lifted a little, more while held
      const f = Math.min(1.1, +r.dataset.lift || 0);
      t = `translateZ(${z + f * rs * 0.35}px) translateY(${-rs * (0.22 + f)}px) rotateX(${-4 + f * 4}deg)`;
    } else t = `translateZ(${z}px) rotateX(8deg)`;                                                     // behind: standing, leaning back
    if (d !== 0) delete r.dataset.lift;
    r.style.transform = t;
    r.style.setProperty('--dim', d > 0 ? Math.max(0.55, 0.92 - d * 0.04) : 1);   // on the image: a filter on the sleeve itself breaks depth sorting
    r.classList.toggle('on', d === 0); r.setAttribute('aria-selected', d === 0);
  });
  const a = DATA.albums.find(x => x.id === recs[ci].dataset.a);
  if (a) $('.cap', el).innerHTML = `<b>${esc(a.title)}</b><span>${a.year} · ${a.tracks.length} track${a.tracks.length > 1 ? 's' : ''} · ${ci + 1} of ${n}</span>`;
  $('.nav.p', el).disabled = ci === 0; $('.nav.n', el).disabled = ci === n - 1;
}
function playFrom(id) { const a = DATA.albums.find(x => x.id === id); if (a) playList(a.tracks.map(t => key(a, t)), key(a, a.tracks[0])); }

async function wire() {
  await ready;
  library(); mark(); paintButtons();
}

// ---------- in-site navigation: swap <main> so the music never stops
async function nav(url, push = true) {
  try {
    const r = await fetch(url); if (!r.ok || !r.headers.get('content-type')?.includes('text/html')) throw 0;
    const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
    if (!doc.querySelector('#main')) throw 0;
    $('#main').replaceWith(doc.querySelector('#main'));
    document.title = doc.title;
    for (const sel of ['meta[name=description]', 'link[rel=canonical]', 'meta[name=theme-color]', 'script[type="application/ld+json"]']) {
      const n = doc.querySelector(sel), o = $(sel);
      if (n && o) o.replaceWith(n); else if (n) document.head.append(n); else o?.remove();
    }
    for (const at of ['style', 'class', 'data-scheme']) { const v = doc.body.getAttribute(at); v === null ? document.body.removeAttribute(at) : document.body.setAttribute(at, v); }
    document.body.style.setProperty('--playerh', P.hidden ? '0px' : P.offsetHeight + 'px');
    if (push) history.pushState({}, '', url);
    scrollTo(0, 0);
    $('h1')?.setAttribute('tabindex', '-1'); $('h1')?.focus({ preventScroll: true });
    ci = 0; wire();
  } catch { location.href = url; }
}
// on a touch screen the now-playing cover and title sit right beside the controls and were opening the song page
// by accident; there they do nothing (the song page is a tap away in the lists). With a mouse they stay a link.
const TOUCH = matchMedia('(hover: none)');
P.addEventListener('click', e => { if (TOUCH.matches && e.target.closest('.now')) e.preventDefault(); });
document.addEventListener('click', e => {
  const a = e.target.closest('a[href]');
  if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target || a.hasAttribute('download') || a.dataset.out) return;
  const u = new URL(a.href, location.href);
  if (u.origin !== location.origin || !u.pathname.startsWith('/music/') || /\.\w+$/.test(u.pathname)) return;
  if (u.pathname === location.pathname && u.hash) return;
  e.preventDefault(); nav(u.pathname + u.search);
});
addEventListener('popstate', () => nav(location.pathname, false));

// ---------- start
ready.then(() => {
  S.queue = S.queue.filter(k => BY[k]); if (S.i >= S.queue.length) S.i = 0;
  if (S.queue.length) { const c = cur(); audio.src = '/' + c.t.src; audio.addEventListener('loadedmetadata', () => { audio.currentTime = Math.min(S.pos || 0, audio.duration - 1); wave(); }, { once: true }); }
  show(); wire();
});
