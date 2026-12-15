// The satchel: what he carries, a small card to use it from, and the save. Its own module (the touch controls and the
// HUD live elsewhere); it injects its own CSS from the world's tokens and talks to main.js through callbacks only.
//   items: { id: { n: whole ones, left: bites left of the one he started (0 = none started) } }
//   open with I, the bag pill on the purse, or the on-screen button; use with 1-9, a click or a tap; F uses the newest food.
// Save: localStorage 'n1m21n.world.v1' = { money, items }. Needs are not saved (the sim starts him fresh each visit).
import { ITEMS, ITEM_IDS, DOCS, ALL_IDS, defOf, isDoc } from './items.js';
import { GOODS } from '../world/kits/shopgoods.js';

const KEY = 'n1m21n.world.v1';
const SLIPS = 5;   // receipts he can read back: the last few, like a pocket of slips
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// what each bite moves, from the shop's own table (so the till and the satchel never disagree)
export const EAT = Object.fromEntries(ITEM_IDS.map(id => [id, GOODS.cafe.find(g => g.id === id)?.eat || {}]));
export const PRICE = Object.fromEntries(ITEM_IDS.map(id => [id, GOODS.cafe.find(g => g.id === id)?.price ?? 0]));
const NEED_WORD = { hunger: 'hunger', energy: 'energy', fun: 'fun', comfort: 'comfort', social: 'social' };
const effectText = id => isDoc(id) ? DOCS[id].blurb : Object.entries(EAT[id]).map(([k, v]) => `${NEED_WORD[k] || k} +${Math.round(v * 100)}`).join(', ');

const CSS = `
.satchel{right:var(--edge);top:50%;transform:translateY(-46%);width:300px;box-shadow:5px 5px 0 var(--pink);padding:14px 15px 12px;z-index:7}
.satchel[hidden]{display:none}
.satchel .shead{display:flex;align-items:center;gap:8px;margin-bottom:8px}.satchel .shead h3{margin:0}
.satchel .shead .x{margin-left:auto;font:500 11px 'DM Mono',monospace;background:var(--spiral);border:1.5px solid var(--ink);border-radius:6px;padding:3px 8px;cursor:pointer;color:var(--ink)}
.satchel .empty{margin:10px 2px 6px;line-height:1.5}
.satchel .rows{display:grid;gap:5px}
.satchel .row{all:unset;box-sizing:border-box;display:grid;grid-template-columns:34px 1fr auto;align-items:center;gap:9px;padding:6px 8px;border:2px solid var(--ink);border-radius:14px;background:#fff8e6;cursor:pointer;min-height:48px}
.satchel .row:hover,.satchel .row:focus-visible{background:var(--hi)}
.satchel .row.busy{opacity:.45;pointer-events:none}
.satchel .row .ic{width:34px;height:34px;border-radius:10px;border:2px solid var(--ink);display:grid;place-items:center}
.satchel .row .ic svg{width:24px;height:24px}
.satchel .row b{display:block;font-weight:500;font-size:13px}.satchel .row small{display:block;font-size:11px;opacity:.75}
.satchel .row .n{font-size:11px;padding:2px 8px;border:1.5px solid var(--ink);border-radius:999px;background:var(--paper)}
.satchel .row .go{font-size:11px;padding:3px 9px;border:1.5px solid var(--ink);border-radius:999px;background:var(--spiral)}
.satchel .foot{margin-top:9px;font-size:11px;opacity:.8}
.sat-offer{position:fixed;left:50%;bottom:calc(var(--edge) + 60px);transform:translateX(-50%);z-index:6;background:var(--spiral);cursor:pointer}.sat-offer[hidden]{display:none}
.satbtn{position:fixed;left:calc(var(--edge) + var(--sl,0px));top:calc(var(--edge) + var(--st,0px) + var(--hud) + 10px);z-index:4;padding:0 13px 0 7px}.satbtn kbd{margin-right:0}
.satbtn small{font-size:11px;padding:1px 7px;border:1.5px solid var(--ink);border-radius:999px;background:var(--hi)}.satbtn small:empty{display:none}
@media (max-width:640px){.satchel{left:var(--edge);right:var(--edge);width:auto;top:auto;bottom:70px;transform:none}}
`;
// a flat icon per good (24x24, ink outline, riso fills), the same shapes as the 3D models
const ICON = {
  sandwich: '<svg viewBox="0 0 24 24"><path d="M3 18 12 4l9 14z" fill="#E4B26C" stroke="#0A0618" stroke-width="1.6" stroke-linejoin="round"/><path d="M6 15.2h12M7.4 12.6h9.2" stroke="#6FB04A" stroke-width="2"/><path d="M3 18h18" stroke="#0A0618" stroke-width="1.6"/></svg>',
  pastry: '<svg viewBox="0 0 24 24"><path d="M3 16c1-6 5-9 9-9s8 3 9 9c-3-2-5-2-9-2s-6 0-9 2z" fill="#E2A04A" stroke="#0A0618" stroke-width="1.6" stroke-linejoin="round"/><path d="M8 9.6l1.4 4M12 7.6v6.2M16 9.6l-1.4 4" stroke="#0A0618" stroke-width="1.2"/></svg>',
  coffee: '<svg viewBox="0 0 24 24"><path d="M6 8h12l-1.6 13H7.6z" fill="#FBF8E8" stroke="#0A0618" stroke-width="1.6" stroke-linejoin="round"/><path d="M5 6.2h14v2.4H5z" fill="#2A2A35" stroke="#0A0618" stroke-width="1.4"/><path d="M6.8 12.5h10.4v4H7z" fill="#C8955A" stroke="#0A0618" stroke-width="1.2"/></svg>',
  tea: '<svg viewBox="0 0 24 24"><path d="M4 8h13v5a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6z" fill="#F1E9D2" stroke="#0A0618" stroke-width="1.6" stroke-linejoin="round"/><path d="M17 10h2a2.4 2.4 0 0 1 0 4.8h-2.4" fill="none" stroke="#0A0618" stroke-width="1.6"/><path d="M5 9.4h11" stroke="#B5733A" stroke-width="2"/></svg>',
  juice: '<svg viewBox="0 0 24 24"><path d="M6.4 6h11.2l-1.6 15H8z" fill="#F58A2E" stroke="#0A0618" stroke-width="1.6" stroke-linejoin="round"/><path d="M6.8 8h10.4" stroke="#DDF1F2" stroke-width="2.6"/><path d="M13 7 16 1.5l2.4 1" fill="none" stroke="#E0368F" stroke-width="2" stroke-linecap="round"/></svg>',
};
const TINT = { sandwich: '#F6E27A', pastry: '#F7A39F', coffee: '#C9B8FF', tea: '#9BE0D2', juice: '#FFD08A' };
// documents (S3): one paper shape in the doc's own colours (a coin for the token)
for (const [id, d] of Object.entries(DOCS)) {
  ICON[id] = d.round ? `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5" fill="${d.col}" stroke="#0A0618" stroke-width="1.6"/><circle cx="12" cy="12" r="4.2" fill="${d.band}" stroke="#0A0618" stroke-width="1.2"/></svg>`
    : `<svg viewBox="0 0 24 24"><path d="M6 3h9l3 3v15H6z" fill="${d.col}" stroke="#0A0618" stroke-width="1.6" stroke-linejoin="round"/><path d="M7.4 15h9.2v3.4H7.4z" fill="${d.band}" stroke="#0A0618" stroke-width="1.1"/><path d="M8.4 7.6h6M8.4 10.6h7" stroke="#0A0618" stroke-width="1.2"/></svg>`;
  TINT[id] = '#EDE6CF';
}

export function makeSatchel({ onUse, onDoc, say = () => {}, money = { get: () => 0, set() {} }, touch = () => document.body.classList.contains('touch'), key: KEY_ = KEY } = {}) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
  const items = {};
  // 35 Markets r4 (Readability): each receipt is a slip saying where, what and how much; the newest few are kept
  const slips = [];
  let on = false, busy = false;
  // ---- save
  const load = () => {
    try {
      const j = JSON.parse(localStorage.getItem(KEY_) || 'null'); if (!j) return;
      for (const [id, v] of Object.entries(j.items || {})) if (defOf(id) && v && v.n >= 0) items[id] = { n: Math.min(99, v.n | 0), left: Math.max(0, v.left | 0) };
      if (typeof j.money === 'number' && isFinite(j.money)) money.set(Math.max(0, j.money));
      if (Array.isArray(j.slips)) slips.push(...j.slips.filter(t => typeof t === 'string').slice(-SLIPS).map(t => t.slice(0, 160)));
    } catch { /* private mode or corrupt: start empty */ }
  };
  const save = () => { try { localStorage.setItem(KEY_, JSON.stringify({ money: +money.get().toFixed(2), items, slips })); } catch { /* private mode */ } };
  // ---- the card
  const card = document.createElement('div'); card.className = 'card satchel'; card.hidden = true; card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', 'satchel');
  const btn = document.createElement('button'); btn.className = 'pill satbtn'; btn.innerHTML = '<kbd>I</kbd>satchel <small></small>'; btn.type = 'button';
  const offerBtn = document.createElement('button'); offerBtn.className = 'pill sat-offer'; offerBtn.type = 'button'; offerBtn.hidden = true;
  let offerId = null, offerT = 0;
  offerBtn.addEventListener('click', () => { if (offerId) api.use(offerId); offerBtn.hidden = true; });
  document.body.append(card, btn, offerBtn);
  const total = () => ALL_IDS.reduce((s, id) => s + (items[id]?.n || 0), 0);
  const have = id => items[id]?.n || 0;
  function draw() {
    btn.querySelector('small').textContent = total() ? String(total()) : '';
    if (!on) return;
    const list = ALL_IDS.filter(id => have(id));
    card.innerHTML = '<div class="shead"><h3>satchel</h3><button class="x" aria-label="close satchel">I</button></div>' + (list.length
      ? `<div class="rows">${list.map((id, i) => { const it = items[id], d = defOf(id);
        return `<button class="row${busy ? ' busy' : ''}" data-id="${id}"><span class="ic" style="background:${TINT[id]}">${ICON[id]}</span><span><b>${esc(d.label)}${it.left ? ' (started)' : ''}</b><small>${esc(id === 'receipt' && slips.length ? slips[slips.length - 1] : effectText(id))}</small></span><span><i class="n">x${it.n}</i> <span class="go">${touch() || i > 8 ? '' : `<kbd style="margin:0 5px 0 0">${i + 1}</kbd>`}${d.verb}</span></span></button>`; }).join('')}</div>`
      : '<p class="empty">nothing in it yet. the café sells a sandwich, a pastry, coffee, tea and juice; counters sell stamps, tickets and more.</p>') +
      `<p class="foot">${touch() ? 'tap one to use or show it.' : 'F eats or drinks the newest. 1-9 or a click uses or shows one.'}</p>`;
  }
  card.addEventListener('click', e => { if (e.target.closest('.x')) return api.close(); const r = e.target.closest('[data-id]'); if (r) api.use(r.dataset.id); });
  btn.addEventListener('click', () => api.toggle());
  const api = {
    items, load, save, have, total, draw, slips,
    // a receipt's words: kept with the bag (the newest SLIPS), read back when he reads a receipt
    slip(t) { slips.push(String(t).slice(0, 160)); slips.splice(0, Math.max(0, slips.length - SLIPS)); },
    get open() { return on; },
    get busy() { return busy; }, set busy(v) { busy = v; draw(); },
    add(id, n = 1) { if (!defOf(id)) return; (items[id] ||= { n: 0, left: 0 }).n = Math.min(99, items[id].n + n); save(); draw(); },
    // take one out to use: a started one first. Returns the bites left of it (0 = a whole one) or null if none
    // a counter takes papers (posting a letter takes the letter and its stamp): returns false and takes nothing if short
    remove(id, n = 1) { if (have(id) < n) return false; items[id].n -= n; if (!items[id].n) delete items[id]; save(); draw(); return true; },
    take(id) { const it = items[id]; if (!it || it.n < 1) return null; const left = it.left; it.n--; it.left = 0; if (!it.n) delete items[id]; save(); draw(); return left; },
    // put back what was not finished: a started one goes back with its bites left
    giveBack(id, bitesLeft) { const it = (items[id] ||= { n: 0, left: 0 }); it.n++; it.left = bitesLeft > 0 ? bitesLeft : 0; save(); draw(); },
    // right after a purchase: a pill to have it on the spot (standing at the counter or at the table); gone after a while
    offer(id) { offerId = id; offerBtn.innerHTML = `<kbd>F</kbd>${ITEMS[id].verb} the ${ITEMS[id].label} now`; offerBtn.hidden = false; clearTimeout(offerT); offerT = setTimeout(() => { offerBtn.hidden = true; }, 12000); },
    open_() { on = true; card.hidden = false; draw(); },
    close() { on = false; card.hidden = true; },
    toggle() { on ? api.close() : api.open_(); },
    use(id) { offerBtn.hidden = true; if (!have(id)) return false; if (isDoc(id)) { if (id === 'receipt' && slips.length) { say(`receipt: ${slips[slips.length - 1]}`); return true; } (onDoc || (d => say(`${DOCS[d].label}: ${DOCS[d].blurb}`)))(id); return true; } if (busy) return false; const ok = onUse?.(id); if (ok !== false) api.close(); return ok !== false; },
    useNewest() { const id = [...ITEM_IDS].reverse().find(have); return id ? api.use(id) : (say('nothing to eat or drink'), false); },
    // keys: returns true if it took the key (so main.js can stop there)
    key(code) {
      if (code === 'KeyI') { api.toggle(); return true; }
      if (on && code === 'Escape') { api.close(); return true; }
      if (on) { const n = /^Digit([1-9])$/.exec(code); if (n) { const id = ALL_IDS.filter(have)[+n[1] - 1]; if (id) api.use(id); return true; } }
      if (code === 'KeyF') { api.useNewest(); return true; }
      return false;
    },
  };
  load(); draw();
  return api;
}
