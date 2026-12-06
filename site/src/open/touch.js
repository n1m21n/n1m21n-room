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

const JOY = 52, DEAD = 0.12, RUN = 0.9, TAP_PX = 12, TAP_MS = 350;

export function makeTouch({ canvas, cam, keys, onKey, onTap, clamp }) {
  const on = { v: touchDevice() };
  const el = (h, cls, html = '') => { const e = document.createElement(h); e.className = cls; e.innerHTML = html; return e; };
  const joy = el('div', 'joy', '<i></i>'), knob = joy.firstChild;
  const pad = el('div', 'tpad');
  const jump = el('button', 'tbtn jump', '<span>jump</span>'), map = el('button', 'pill tmap', 'map');
  jump.setAttribute('aria-label', 'jump'); pad.append(map, jump);
  document.body.append(joy, pad);
  const setOn = v => { on.v = v; document.body.classList.toggle('touch', v); };
  setOn(on.v);

  // the stick: x right, y forward, 0..1 each; run past RUN
  const stick = { x: 0, y: 0, run: false, id: null, x0: 0, y0: 0 };
  const ptrs = new Map(); let pinch0 = 0, want0 = 0;
  const joyAt = () => { const r = joy.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width]; };
  const inStick = ev => { const [x, y, w] = joyAt(); return w > 0 && Math.hypot(ev.clientX - x, ev.clientY - y) < w * 0.9; };
  const looks = () => [...ptrs.values()].filter(p => !p.stick);

  canvas.addEventListener('pointerdown', ev => {
    if (ev.pointerType === 'mouse') return;
    if (!on.v) setOn(true);                                    // a touch laptop: the first real touch turns touch play on
    try { canvas.setPointerCapture(ev.pointerId); } catch {}
    const p = { x: ev.clientX, y: ev.clientY, x0: ev.clientX, y0: ev.clientY, t0: performance.now(), stick: stick.id == null && inStick(ev) };
    if (p.stick) { stick.id = ev.pointerId; [stick.x0, stick.y0] = joyAt(); joy.classList.add('on'); move(p); }
    ptrs.set(ev.pointerId, p); pinch0 = 0;
    cam.drag = looks().length ? [ev.clientX, ev.clientY] : cam.drag;   // main.js reads cam.drag as "a finger is looking"
  });
  function move(p) {
    let ox = p.x - stick.x0, oy = p.y - stick.y0; const L = Math.hypot(ox, oy);
    if (L > JOY) { ox *= JOY / L; oy *= JOY / L; }
    knob.style.transform = `translate(${ox}px, ${oy}px)`;
    const k = Math.min(L, JOY) / JOY;
    if (k < DEAD) { stick.x = stick.y = 0; stick.run = false; } else { stick.x = ox / JOY; stick.y = -oy / JOY; stick.run = k > RUN; }
  }
  canvas.addEventListener('pointermove', ev => {
    const p = ptrs.get(ev.pointerId); if (!p) return;
    const dx = ev.clientX - p.x, dy = ev.clientY - p.y; p.x = ev.clientX; p.y = ev.clientY;
    if (p.stick) return move(p);
    const L = looks();
    if (L.length === 1) { cam.yaw -= dx * 0.007; cam.pitch = clamp(cam.pitch + dy * 0.005, -0.1, 1.35); }
    else if (L.length === 2) {
      const d = Math.hypot(L[0].x - L[1].x, L[0].y - L[1].y) || 1;
      if (!pinch0) { pinch0 = d; want0 = cam.want; }
      cam.want = clamp(want0 * pinch0 / d, 2.5, 30);
    }
  });
  const up = ev => {
    const p = ptrs.get(ev.pointerId); if (!p) return;
    ptrs.delete(ev.pointerId); pinch0 = 0;
    if (p.stick) { stick.id = null; stick.x = stick.y = 0; stick.run = false; joy.classList.remove('on'); knob.style.transform = ''; }
    if (!looks().length) cam.drag = null;
    const tap = ev.type === 'pointerup' && !p.stick && !ptrs.size && Math.hypot(p.x - p.x0, p.y - p.y0) < TAP_PX && performance.now() - p.t0 < TAP_MS;
    if (tap) onTap(ev.clientX, ev.clientY);
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);

  // jump: a press is Space (a jump on foot); held, it is the brake on a vehicle (main.js reads keys.has('Space'))
  const press = (b, code) => {
    b.addEventListener('pointerdown', ev => { ev.preventDefault(); b.setPointerCapture?.(ev.pointerId); keys.add(code); onKey(code); b.classList.add('down'); });
    const rel = () => { keys.delete(code); b.classList.remove('down'); };
    b.addEventListener('pointerup', rel); b.addEventListener('pointercancel', rel); b.addEventListener('lostpointercapture', rel);
  };
  press(jump, 'Space');
  map.addEventListener('click', () => onKey('Tab'));
  addEventListener('blur', () => { stick.x = stick.y = 0; stick.run = false; });

  return {
    get on() { return on.v; },
    stick,
    // riding: the jump button brakes
    mode(ride) { const t = ride ? 'brake' : 'jump'; if (jump.dataset.t !== t) { jump.dataset.t = t; jump.firstChild.textContent = t; jump.setAttribute('aria-label', t); } },
  };
}
