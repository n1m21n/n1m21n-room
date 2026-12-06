// Background music for the open world: the owner's own playlist ("she was mine"), played in shuffle, in a loop.
// LOCAL ONLY. The files live in site/local-music/ (git-ignored, not in public/, so never in the deployed build);
// /local-music/list.json is written by local-music/fetch.py. If that list is absent (the public site) this does
// nothing and adds no UI. It is separate from audio.js (city beds, cafe Clair de Lune): it plays through its own
// <audio> element, so it never touches the Mac's system volume; only this element's own volume.
// Browsers (Safari) need a gesture to start audio: the first pointer / key / touch starts the first track.
const KEY = 'n1m21n-jukebox';
const VOL = 0.5;

export function makeJukebox() {
  let list = [], order = [], at = -1, muted = false, started = false, el = null, ui = null;
  try { muted = localStorage.getItem(KEY) === 'off'; } catch { /* private mode */ }

  fetch('/local-music/list.json').then(r => (r.ok ? r.json() : null)).then(j => {
    if (!Array.isArray(j) || !j.length) return;
    list = j; build(); shuffle();
  }).catch(() => {});

  function shuffle() {
    order = list.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) { const k = (Math.random() * (i + 1)) | 0; [order[i], order[k]] = [order[k], order[i]]; }
    at = -1;
  }
  function next() {
    if (!list.length) return;
    at++; if (at >= order.length) shuffle(), at = 0;
    const t = list[order[at]];
    el.src = `/local-music/${t.file}`;
    el.play().catch(() => {});
    label(t);
  }
  function label(t) { if (ui) ui.title.textContent = `${t.title} · ${t.artist}`; }
  function apply() {
    if (el) el.volume = muted ? 0 : VOL;
    if (ui) { ui.mute.textContent = muted ? 'music off' : 'music on'; ui.mute.setAttribute('aria-pressed', String(!muted)); }
    try { localStorage.setItem(KEY, muted ? 'off' : 'on'); } catch { /* private mode */ }
  }
  function start() { if (started || !list.length) return; started = true; el.volume = muted ? 0 : VOL; next(); }

  function build() {
    el = new Audio(); el.preload = 'auto'; el.addEventListener('ended', next); el.addEventListener('error', () => setTimeout(next, 500));
    const root = document.createElement('div');
    root.style.cssText = 'position:fixed;left:var(--edge,12px);top:calc(var(--edge,12px) + var(--hud,34px) + 10px);z-index:4;display:flex;gap:6px;align-items:center;max-width:min(300px,60vw);font:500 11px "DM Mono",monospace;color:var(--ink,#0a0618)';
    const btn = (t, label) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.setAttribute('aria-label', label);
      b.style.cssText = 'all:unset;cursor:pointer;touch-action:manipulation;padding:5px 10px;min-height:20px;background:var(--paper,#fff8e6);border:2px solid var(--ink,#0a0618);border-radius:999px;box-shadow:2px 2px 0 var(--pink,#e0408a);white-space:nowrap'; return b; };
    const mute = btn('music on', 'mute or unmute the music'), nxt = btn('next', 'next song');
    const title = document.createElement('span'); title.style.cssText = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;opacity:.7;min-width:0';
    mute.addEventListener('click', () => { muted = !muted; start(); apply(); });
    nxt.addEventListener('click', () => { if (started) next(); else start(); });
    root.append(mute, nxt, title); document.body.append(root);
    ui = { mute, title }; apply();
    for (const ev of ['pointerdown', 'keydown', 'touchend']) addEventListener(ev, start, { capture: true, passive: true, once: false });
    document.addEventListener('visibilitychange', () => { if (!el || !started) return; if (document.hidden) el.pause(); else if (!muted) el.play().catch(() => {}); });
  }
  return { next, get muted() { return muted; }, setMuted(m) { muted = m; apply(); } };
}
