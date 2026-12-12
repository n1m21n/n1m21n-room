// Background music for the open world: the owner's own playlist ("she was mine"), played in shuffle, in a loop.
// Files: public/media/playlist/*.m4a (git-ignored, big; fetched by tools/playlist/fetch.py; shipped by direct upload) and list.json.
// Credits page: public/playlist/index.html. If the list is absent this does nothing and adds no UI. It is separate from audio.js (city beds, cafe Clair de Lune): it plays through its own
// <audio> element, so it never touches the Mac's system volume; only this element's own volume.
// Browsers (Safari) need a gesture to start audio: the first pointer / key / touch starts the first track.
import { settings } from '../settings.js';
const KEY = 'n1m21n-jukebox';
const VOL = 0.22;                                       // at the default music level (0.6); the music slider scales it. It plays under the street, the rain and the voices (it was 0.5, over all of them)
const SHELTERED = 0.5;                                  // indoors it is turned down by this share: the music is the world's, not the room's
let duck = 1;                                           // 1 in the open; less behind walls (setShelter)
const vol = () => VOL * duck * (settings.get('sound.music') ?? 0.6) / 0.6;

export function makeJukebox() {
  let list = [], order = [], at = -1, muted = false, started = false, el = null, ui = null;
  try { muted = localStorage.getItem(KEY) === 'off'; } catch { /* private mode */ }

  fetch('/media/playlist/list.json').then(r => (r.ok ? r.json() : null)).then(j => {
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
    el.src = `/media/playlist/${t.file}`;
    el.play().catch(() => {});
    label(t);
  }
  function label(t) { if (ui) ui.title.textContent = `${t.title} · ${t.artist}`; }
  function apply() {
    if (el) el.volume = muted ? 0 : Math.min(1, vol());
    if (ui) { ui.mute.textContent = muted ? 'music off' : 'music on'; ui.mute.setAttribute('aria-pressed', String(!muted)); }
    try { localStorage.setItem(KEY, muted ? 'off' : 'on'); } catch { /* private mode */ }
  }
  function start() { if (started || !list.length) return; started = true; el.volume = muted ? 0 : Math.min(1, vol()); next(); }

  function build() {
    el = new Audio(); el.preload = 'auto'; el.addEventListener('ended', next); el.addEventListener('error', () => setTimeout(next, 500));
    const root = document.createElement('div'); root.className = 'juke'; // under the satchel button (satchel.js .satbtn has the row above)
    root.style.cssText = 'position:fixed;left:var(--edge,12px);top:calc(var(--edge,12px) + var(--st,0px) + var(--hud,34px) + 66px);z-index:4;display:flex;flex-wrap:wrap;gap:6px;align-items:center;max-width:min(300px,60vw,calc(100vw - 220px));font:500 11px "DM Mono",monospace;color:var(--ink,#0a0618)';
    const btn = (t, label) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'jbtn'; b.textContent = t; b.setAttribute('aria-label', label);
      b.style.cssText = 'all:unset;cursor:pointer;touch-action:manipulation;padding:5px 10px;min-height:20px;background:var(--paper,#fff8e6);border:2px solid var(--ink,#0a0618);border-radius:999px;box-shadow:2px 2px 0 var(--pink,#e0408a);white-space:nowrap;flex:none'; return b; };   // flex:none: a shrunk pill's text ran under the next one
    const mute = btn('music on', 'mute or unmute the music'), nxt = btn('next', 'next song');
    const title = document.createElement('span'); title.style.cssText = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;opacity:.7;min-width:0;flex:1 1 0';
    mute.addEventListener('click', () => { muted = !muted; start(); apply(); });
    nxt.addEventListener('click', () => { if (started) next(); else start(); });
    const cr = document.createElement('a'); cr.href = '/playlist/'; cr.target = '_blank'; cr.rel = 'noopener'; cr.className = 'jcred'; cr.textContent = 'credits'; cr.style.cssText = 'color:inherit;opacity:.7;text-decoration:underline;white-space:nowrap;flex:none';
    root.append(mute, nxt, cr, title); document.body.append(root);
    ui = { mute, title }; apply(); settings.on(() => { if (el) el.volume = muted ? 0 : Math.min(1, vol()); });
    for (const ev of ['pointerdown', 'keydown', 'touchend']) addEventListener(ev, start, { capture: true, passive: true, once: false });
    document.addEventListener('visibilitychange', () => { if (!el || !started) return; if (document.hidden) el.pause(); else if (!muted) el.play().catch(() => {}); });
  }
  return { next, setShelter(k) { const d = 1 - SHELTERED * Math.max(0, Math.min(1, k)); if (Math.abs(d - duck) > 0.01) { duck = d; if (el) el.volume = muted ? 0 : Math.min(1, vol()); } }, get level() { return muted ? 0 : Math.min(1, vol()); }, get volume() { return el ? el.volume : null; }, get muted() { return muted; }, setMuted(m) { muted = m; apply(); } };
}
