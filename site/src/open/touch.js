// Touch play for the open world (tablets, phones): a thumb joystick bottom left to walk (push past 90% to run; on a
// vehicle it is throttle and steering), any other finger drags to look, two fingers pinch to zoom, a short tap is handed
// to main.js (use what was tapped). Bottom right: jump (brake while riding, held) and the map. The action prompt and the
// moves card are tap buttons on touch (ui.js). Mouse and keyboard are untouched: this file only reads touch pointers,
// and its DOM shows only while <body> has the class "touch".
//   ?touch=1 forces touch play on a desktop (tests), ?touch=0 turns it off
const Q = new URLSearchParams(location.search);
const mm = q => typeof matchMedia === 'function' && matchMedia(q).matches;
// a touch device: a coarse main pointer, or touch points and no hover (iPad Safari asks for the desktop site and says
// "Macintosh", so never decide by user agent alone)
export function touchDevice() {
  if (Q.get('touch') === '1') return true;
  if (Q.get('touch') === '0') return false;
  return mm('(pointer: coarse)') || (navigator.maxTouchPoints > 0 && !mm('(hover: hover)'));
}

import { settings } from '../settings.js';
const JOY = 56, TAP_PX = 12, TAP_MS = 350;

// where a finger may start the stick: the thumb's side of the screen, by the hands setting (B1 B3 B4)
const zone = (x, y, hands) => {
  const w = innerWidth, h = innerHeight;
  if (hands === 'left') return x > w * 0.55 && y > h * 0.25;
  if (hands === 'one') return x > w * 0.4 && y > h * 0.35;
  return x < w * 0.45 && y > h * 0.25;
};

export function makeTouch({ canvas, cam, keys, input, onKey, onTap, clamp }) {
  const on = { v: touchDevice() };
  const el = (h, cls, html = '') => { const e = document.createElement(h); e.className = cls; e.innerHTML = html; return e; };
  const joy = el('div', 'joy', '<i></i>'), knob = joy.firstChild;
  const pad = el('div', 'tpad');
  const jump = el('button', 'tbtn jump', '<span>jump</span>'), use = el('button', 'tbtn use', '<span>use</span>'), map = el('button', 'pill tmap', 'map'), pause = el('button', 'pill tpause', 'pause');
  jump.setAttribute('aria-label', 'jump'); use.setAttribute('aria-label', 'use'); use.hidden = true; pause.setAttribute('aria-label', 'pause'); pad.append(map, pause, use, jump);
  document.body.append(joy, pad);
  const setOn = v => { on.v = v; document.body.classList.toggle('touch', v); };
  setOn(on.v);
  const applyHands = () => { const h = settings.get('controls.hands') || 'right'; document.body.classList.toggle('hand-left', h === 'left'); document.body.classList.toggle('hand-one', h === 'one'); };
  applyHands(); settings.on(applyHands);
  const hands = () => settings.get('controls.hands') || 'right';

  // the stick: raw x right, y forward, -1..1; input.js adds the deadzone and the speed curve
  const stick = input.S.stick; stick.x0 = 0; stick.y0 = 0;
  const ptrs = new Map(); let pinch0 = 0, want0 = 0;
  const looks = () => [...ptrs.values()].filter(p => !p.stick);
  const homeAt = () => { const r = joy.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

  canvas.addEventListener('pointerdown', ev => {
    if (ev.pointerType === 'mouse') return;
    if (!on.v) setOn(true);                                    // a touch laptop: the first real touch turns touch play on
    input.S.last = 'touch';
    try { canvas.setPointerCapture(ev.pointerId); } catch {}
    const p = { x: ev.clientX, y: ev.clientY, x0: ev.clientX, y0: ev.clientY, t0: performance.now(), stick: false };
    if (stick.id == null && zone(ev.clientX, ev.clientY, hands())) {
      p.stick = true; stick.id = ev.pointerId;
      // floating: the base opens under the thumb, kept wholly on the screen
      const m = JOY + 8; stick.x0 = clamp(ev.clientX, m, innerWidth - m); stick.y0 = clamp(ev.clientY, m, innerHeight - m);
      joy.style.left = stick.x0 - joy.offsetWidth / 2 + 'px'; joy.style.top = stick.y0 - joy.offsetHeight / 2 + 'px'; joy.style.right = joy.style.bottom = 'auto';
      joy.classList.add('on'); move(p);
    }
    ptrs.set(ev.pointerId, p); pinch0 = 0;
    if (looks().length) cam.drag = [ev.clientX, ev.clientY];   // main.js reads cam.drag as "a finger is looking"
  });
  function move(p) {
    let ox = p.x - stick.x0, oy = p.y - stick.y0; const L = Math.hypot(ox, oy);
    if (L > JOY) { ox *= JOY / L; oy *= JOY / L; }
    knob.style.transform = `translate(${ox}px, ${oy}px)`;
    stick.x = ox / JOY; stick.y = -oy / JOY;
  }
  canvas.addEventListener('pointermove', ev => {
    const p = ptrs.get(ev.pointerId); if (!p) return;
    const dx = ev.clientX - p.x, dy = ev.clientY - p.y; p.x = ev.clientX; p.y = ev.clientY;
    if (p.stick) return move(p);
    const L = looks();
    if (L.length === 1) input.look('touch', dx, dy);
    else if (L.length === 2) {
      const d = Math.hypot(L[0].x - L[1].x, L[0].y - L[1].y) || 1;
      if (!pinch0) { pinch0 = d; want0 = cam.want; }
      cam.want = clamp(want0 * pinch0 / d, 2.5, 30);
    }
  });
  const release = () => { ptrs.clear(); pinch0 = 0; stick.id = null; stick.x = stick.y = 0; joy.classList.remove('on'); joy.style.left = joy.style.top = joy.style.right = joy.style.bottom = ''; knob.style.transform = ''; cam.drag = null; for (const b of [jump, use]) b.classList.remove('down'); };
  const up = ev => {
    const p = ptrs.get(ev.pointerId); if (!p) return;
    ptrs.delete(ev.pointerId); pinch0 = 0;
    if (p.stick) { stick.id = null; stick.x = stick.y = 0; joy.classList.remove('on'); joy.style.left = joy.style.top = joy.style.right = joy.style.bottom = ''; knob.style.transform = ''; }
    if (!looks().length) cam.drag = null;
    const tap = ev.type === 'pointerup' && !ptrs.size && Math.hypot(p.x - p.x0, p.y - p.y0) < TAP_PX && performance.now() - p.t0 < TAP_MS;
    if (tap) { ring(ev.clientX, ev.clientY); onTap(ev.clientX, ev.clientY); }
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('lostpointercapture', ev => { if (ptrs.has(ev.pointerId)) up({ pointerId: ev.pointerId, type: 'pointercancel' }); });
  function ring(x, y) { const r = el('i', 'tring'); r.style.left = x + 'px'; r.style.top = y + 'px'; document.body.append(r); setTimeout(() => r.remove(), 450); }

  // B8: the page itself never scrolls, zooms, selects or opens a menu while he plays
  for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, e => e.preventDefault());
  document.addEventListener('contextmenu', e => { if (on.v) e.preventDefault(); });
  document.addEventListener('touchmove', e => { if (on.v && !e.target.closest?.('.card, #setpanel, .items, .body')) e.preventDefault(); }, { passive: false });
  let lastEnd = 0; document.addEventListener('touchend', e => { const n = performance.now(); if (on.v && n - lastEnd < 350 && !e.target.closest?.('input, select, textarea')) e.preventDefault(); lastEnd = n; }, { passive: false });   // double-tap zoom

  // jump: a press is Space (a jump on foot); held, it is the brake on a vehicle (main.js reads keys.has('Space'))
  const press = (b, code) => {
    b.addEventListener('pointerdown', ev => { ev.preventDefault(); input.S.last = 'touch'; try { b.setPointerCapture?.(ev.pointerId); } catch {} keys.add(code); onKey(code); b.classList.add('down'); });
    const rel = () => { keys.delete(code); b.classList.remove('down'); };
    b.addEventListener('pointerup', rel); b.addEventListener('pointercancel', rel); b.addEventListener('lostpointercapture', rel);
  };
  press(jump, 'Space');
  let useCode = 'KeyE';
  use.addEventListener('pointerdown', ev => { ev.preventDefault(); input.S.last = 'touch'; use.classList.add('down'); onKey(useCode); });
  for (const t of ['pointerup', 'pointercancel']) use.addEventListener(t, () => use.classList.remove('down'));
  map.addEventListener('click', () => onKey('Tab'));
  pause.addEventListener('click', () => onKey('Pause'));
  addEventListener('blur', release);

  return {
    get on() { return on.v; },
    get looking() { return looks().length > 0; },
    stick, release,
    // riding: the jump button brakes
    mode(ride) { const t = ride ? 'brake' : 'jump'; if (jump.dataset.t !== t) { jump.dataset.t = t; jump.firstChild.textContent = t; jump.setAttribute('aria-label', t); } },
    // the main verb on offer ([[key, text], ...] from ui.prompt): the big button next to jump
    verb(list) { const f = list?.[0]; use.hidden = !f; if (f) { useCode = { E: 'KeyE', Q: 'KeyQ', H: 'KeyH', F: 'KeyF', G: 'KeyG' }[f[0]] || f[0]; if (use.firstChild.textContent !== f[1]) { use.firstChild.textContent = f[1]; use.setAttribute('aria-label', f[1]); } } },
  };
}
