// n1m21n / music: the in-page player, the record crate, and library search / filter / sort.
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

// ---------- waveform
function wave() {
  const c = cur(); if (!c) return;
  const dpr = devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
  if (!w) return;
  cv.width = w * dpr; cv.height = h * dpr;
  const g = cv.getContext('2d'); g.scale(dpr, dpr);
  const pk = c.t.peaks || [], n = pk.length || 1, bw = w / n, d = audio.duration || c.t.dur, f = d ? audio.currentTime / d : 0;
  const css = getComputedStyle(P), on = css.getPropertyValue('--pa').trim() || '#E0368F', off = css.color;
  for (let i = 0; i < n; i++) {
    const v = Math.max(0.06, (pk[i] || 0) / 99), bh = v * h;
    g.globalAlpha = i / n < f ? 1 : 0.35; g.fillStyle = i / n < f ? on : off;
    g.fillRect(i * bw + 0.5, (h - bh) / 2, Math.max(1, bw - 1.5), bh);
  }
  cv.setAttribute('aria-valuemax', Math.round(d)); cv.setAttribute('aria-valuenow', Math.round(audio.currentTime));
  cv.setAttribute('aria-valuetext', `${fmt(audio.currentTime)} of ${fmt(d)}`);
  $('.t0', P).textContent = fmt(audio.currentTime);
}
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
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-play], [data-shuffle]');
  if (!b) return;
  e.preventDefault(); await ready;
  if (b.dataset.shuffle) { const a = DATA.albums.find(x => x.id === b.dataset.shuffle); S.shuffle = 'track'; playList(a.tracks.map(t => key(a, t)), null); return; }
  const k = b.dataset.play;
  if (k === S.queue[S.i] && audio.src) return toggle();
  playList(pageList(b), k);
});

// analytics for links: downloads, other platforms, the technical details toggle
document.addEventListener('click', e => {
  const a = e.target.closest('a[href]'); if (!a) return;
  const art = $('[data-album]'), row = a.closest('[data-a]');
  const album_id = row?.dataset.a || art?.dataset.album, n = row?.dataset.n || art?.dataset.n;
  if (a.hasAttribute('download')) track('file_download', { file_name: a.href.split('/').pop(), link_url: a.href, kind: 'track', album_id, n });
  else if (a.dataset.out) track('listen_elsewhere', { platform: a.dataset.out, link_url: a.href, album_id, n });
}, true);
document.addEventListener('toggle', e => { if (e.target.matches?.('details.tech') && e.target.open) track('tech_details_open', { page: location.pathname }); }, true);

function library() {
  const tools = $('.tools'); if (!tools) return;
  tools.hidden = false;
  let f = 'all';
  const meta = k => BY[k];
  const apply = () => {
    const q = $('#q').value.trim().toLowerCase();
    const okT = (a, t) => (f === 'all' || (f === 'official' && !t.extra) || (f === 'extra' && t.extra) || (f === 'hindi' && t.lang === 'hindi')
      || (f === 'instrumental' && t.lang === 'instrumental') || (f[0] === 'y' && a.year === f.slice(1)))
      && (!q || `${t.title} ${a.title} ${t.by} ${t.isrc || ''}`.toLowerCase().includes(q));
    let shown = 0;
    for (const r of $$('#index .trk')) { const m = meta(`${r.dataset.a}/${r.dataset.n}`); r.hidden = !(m && okT(m.a, m.t)); shown += !r.hidden; }
    for (const li of $$('#grid li')) { const a = DATA.albums.find(x => x.id === li.dataset.a); li.hidden = !a.tracks.some(t => okT(a, t)); }
    let em = $('#empty'); if (!shown) { if (!em) $('#index').insertAdjacentHTML('afterend', '<p class="empty" id="empty">Nothing matches.</p>'); } else em?.remove();
    crate();
  };
  const sort = () => {
    const how = $('#sort').value;
    const cmp = { new: (x, y) => y.a.released.localeCompare(x.a.released) || x.t.n - y.t.n, old: (x, y) => x.a.released.localeCompare(y.a.released) || x.t.n - y.t.n,
      az: (x, y) => x.t.title.localeCompare(y.t.title), long: (x, y) => y.t.dur - x.t.dur }[how];
    const rows = $$('#index .trk').sort((p, q) => cmp(meta(`${p.dataset.a}/${p.dataset.n}`), meta(`${q.dataset.a}/${q.dataset.n}`)));
    $('#index').append(...rows);
    const acmp = { new: (x, y) => y.released.localeCompare(x.released), old: (x, y) => x.released.localeCompare(y.released),
      az: (x, y) => x.title.localeCompare(y.title), long: (x, y) => y.tracks.reduce((s, t) => s + t.dur, 0) - x.tracks.reduce((s, t) => s + t.dur, 0) }[how];
    const lis = $$('#grid li').sort((p, q) => acmp(DATA.albums.find(a => a.id === p.dataset.a), DATA.albums.find(a => a.id === q.dataset.a)));
    $('#grid').append(...lis);
    crate();
  };
  $('#q').addEventListener('input', apply);
  $('.chips').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; f = b.dataset.f;
    for (const x of $$('.chips button')) x.setAttribute('aria-pressed', x === b); apply(); });
  $('#sort').addEventListener('change', sort);
  crate();
}

// the crate: sleeves standing in a bin; flip with ←/→, wheel, swipe or the buttons
let ci = 0;
function crate() {
  const el = $('#crate'); if (!el || !DATA) return;
  const ids = $$('#grid li:not([hidden])').map(li => li.dataset.a), al = ids.map(id => DATA.albums.find(a => a.id === id));
  if (!al.length) { el.innerHTML = '<p class="empty">Nothing matches.</p>'; return; }
  ci = Math.min(ci, al.length - 1);
  if (!el.dataset.on) {
    el.dataset.on = 1; el.tabIndex = 0; el.setAttribute('role', 'listbox'); el.setAttribute('aria-roledescription', 'record crate');
    el.addEventListener('keydown', e => {
      const n = $$('.rec', el).length;
      if (e.key === 'ArrowRight') ci = Math.min(n - 1, ci + 1); else if (e.key === 'ArrowLeft') ci = Math.max(0, ci - 1);
      else if (e.key === 'Enter') return $('.rec.on', el)?.click();
      else if (e.key === ' ') { e.preventDefault(); return playFrom($('.rec.on', el).dataset.a); }
      else return;
      e.preventDefault(); layout();
    });
    let wheelT = 0;
    el.addEventListener('wheel', e => { if (Math.abs(e.deltaX) < Math.abs(e.deltaY) && !e.shiftKey) return; e.preventDefault(); const n = Date.now(); if (n - wheelT < 160) return; wheelT = n;
      ci = Math.max(0, Math.min($$('.rec', el).length - 1, ci + Math.sign(e.deltaX || e.deltaY))); layout(); }, { passive: false });
    let sx = null;
    el.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
    el.addEventListener('touchend', e => { if (sx === null) return; const dx = e.changedTouches[0].clientX - sx; sx = null;
      if (Math.abs(dx) > 30) { ci = Math.max(0, Math.min($$('.rec', el).length - 1, ci - Math.sign(dx))); layout(); } });
    el.addEventListener('click', e => {
      const nb = e.target.closest('.nav'); if (nb) { ci = Math.max(0, Math.min($$('.rec', el).length - 1, ci + (nb.classList.contains('n') ? 1 : -1))); return layout(); }
      const r = e.target.closest('.rec'); if (!r) return;
      const j = +r.dataset.j; if (j !== ci) { ci = j; return layout(); }
      nav(`/music/${r.dataset.a}/`);
    });
  }
  el.innerHTML = `<div class="cap" aria-live="polite"></div>${al.map((a, j) => `<button type="button" class="rec" role="option" data-a="${a.id}" data-j="${j}" aria-label="${esc(a.title)}, ${a.year}"><img src="/${esc(a.cover)}" alt="" loading="lazy" width="300" height="300"></button>`).join('')}
<button type="button" class="nav p" aria-label="previous record">←</button><button type="button" class="nav n" aria-label="next record">→</button><div class="bin"></div>`;
  layout();
}
function layout() {
  const el = $('#crate'), recs = $$('.rec', el), a = DATA.albums.find(x => x.id === recs[ci]?.dataset.a);
  recs.forEach((r, j) => {
    const d = j - ci, ad = Math.abs(d);
    // the record you are on stands up; the ones behind lean back into the bin, the ones you passed fall forward
    const k = Math.min(ad, 6);
    const t = d === 0 ? 'translateY(-30%)'
      : d > 0 ? `translateX(${k * 9}%) translateY(${-12 - k * 2}%) translateZ(${-ad * 30}px) rotateX(-8deg)`
      : `translateX(${-k * 6}%) translateY(14%) rotateX(68deg)`;
    r.style.transform = t; r.style.zIndex = d === 0 ? 40 : d > 0 ? 30 - Math.min(ad, 29) : 31 + Math.min(ad, 8);
    r.style.filter = d === 0 ? '' : `brightness(${Math.max(0.45, 0.9 - ad * 0.08)})`;
    r.style.visibility = ad > 9 ? 'hidden' : '';
    r.classList.toggle('on', d === 0); r.setAttribute('aria-selected', d === 0);
  });
  if (a) $('.cap', el).innerHTML = `<b>${esc(a.title)}</b><span>${a.year} · ${a.tracks.length} track${a.tracks.length > 1 ? 's' : ''} · ${matchMedia('(hover: none)').matches ? 'tap to open' : 'click to open, space to play'}</span>`;
  el.setAttribute('aria-activedescendant', '');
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
