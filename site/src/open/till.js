// S3 · tills at public counters (research/open-world/19-building-programme.md §5). What a counter sells or issues, at
// what price, and the sale itself: the money goes through the town's ledger (social/town.js pay(), the same call the café
// till makes, so T.flow and the inside / outside balance stay whole) and the papers go in the satchel.
//   FEES[type]                   the counter's list: { id, label, price, gives: [doc], takes: [doc], needs: [doc], why }
//   priceList(type, seed)        the list with this counter's prices (base price, a seeded ±15%, like a shop's)
//   makeTill({ T, pay, facility, payee, wallet, satchel, seed })
//     till.goods                 the priced list
//     till.quote(k)              { ok } or { ok: false, why: 'money' | 'item', say }   (before he says yes)
//     till.ring(k)               the sale: wallet down, ledger pay(), takes and gives papers, a receipt for anything paid
//     till.card(line, clerk)     the argument for ui.shop() (the shop card shows a counter just as it shows a shop)
// Money he carries comes from outside the town's books ('ext:visitor'); a public counter's fee goes to the town (T.pool)
// unless a business runs it (payee). Prices are the nation's currency at 2026 value (social/kit.js), like the café's.
import { rng, childSeed, hash32 } from '../world/seed.js';
import { DOCS } from './items.js';
import { swing } from '../settings.js';
import { PAPER } from './agents/paper.js';
import { grocerBase, keeperCut } from './agents/market.js';

const G = (id, label, price, o = {}) => ({ id, label, price, gives: o.gives || [], takes: o.takes || [], needs: o.needs || [], why: o.why || 'fees', kg: o.kg || 0 });
// base prices: a stamp is the cheapest paper; a train ticket about a café meal; a certificate a morning's wage
export const FEES = {
  'post office': [G('stamp', 'a stamp', 1, { gives: ['stamp'], why: 'post' }), G('inland', 'an inland letter', 2, { gives: ['letter'], why: 'post' }),
    G('register', 'register a letter', 5, { takes: ['letter', 'stamp'], why: 'post' })],
  'railway station': [G('ticket', 'a train ticket', 8, { gives: ['ticket'], why: 'fares' }), G('platform', 'a platform ticket', 1, { gives: ['ticket'], why: 'fares' })],
  'bus stand': [G('ticket', 'a bus ticket', 3, { gives: ['ticket'], why: 'fares' })],
  'interstate bus stand': [G('ticket', 'a long-distance ticket', 12, { gives: ['ticket'], why: 'fares' })],
  cinema: [G('ticket', 'a ticket for the show', 6, { gives: ['ticket'], why: 'tickets' })],
  library: [G('borrow', 'borrow a book', 0, { gives: ['book'], why: 'library' }), G('return', 'return a book', 0, { takes: ['book'], why: 'library' })],
  'ward reading room': [G('borrow', 'borrow a book', 0, { gives: ['book'], why: 'library' }), G('return', 'return a book', 0, { takes: ['book'], why: 'library' })],
  dispensary: [G('see', 'see the doctor', 2, { gives: ['prescription'], why: 'health' })],
  clinic: [G('see', 'see the doctor', 6, { gives: ['prescription'], why: 'health' })],
  hospital: [G('opd', 'an OPD token', 1, { gives: ['token'], why: 'health' }), G('see', 'see the doctor', 3, { needs: ['token'], takes: ['token'], gives: ['prescription'], why: 'health' }),
    G('medicine', 'the medicine on the slip, from the dispensary window', 2, { needs: ['prescription'], takes: ['prescription'], why: 'health' })],
  chemist: [G('medicine', 'the medicine on the slip', 5, { needs: ['prescription'], takes: ['prescription'], why: 'health' }), G('plasters', 'plasters', 1, { why: 'health' })],
  'co-op society': [G('ration', "the month's ration", 4, { needs: ['ration_card'], why: 'ration' })],
  'district office': [G('rationcard', 'a ration card', 2, { gives: ['ration_card'], why: 'fees' }), G('cert', 'an income certificate', 5, { gives: ['certificate'], why: 'fees' })],
  'municipal council': [G('token', 'a token for the counter', 0, { gives: ['token'], why: 'fees' }), G('cert', 'a birth certificate', 5, { needs: ['token'], takes: ['token'], gives: ['certificate'], why: 'fees' })],
  bank: [G('token', 'a token for the counter', 0, { gives: ['token'], why: 'bank' })],
};
// plan 21 B2: the rest of kit A's counters (world/kits/public.js): a bill, a call, a fine, a fee, a gift
Object.assign(FEES, {
  'utility offices': [G('power', 'pay the electricity bill', 9, { why: 'bills' }), G('water', 'pay the water bill', 4, { why: 'bills' }),
    G('connect', 'apply for a connection', 6, { gives: ['certificate'], why: 'fees' })],
  'telephone exchange': [G('local', 'a local call', 1, { why: 'calls' }), G('trunk', 'a trunk call, three minutes', 6, { why: 'calls' }),
    G('bill', 'pay the phone bill', 8, { why: 'bills' })],
  'health centre': [G('opd', 'an OPD token', 1, { gives: ['token'], why: 'health' }), G('see', 'see the doctor', 2, { needs: ['token'], takes: ['token'], gives: ['prescription'], why: 'health' }),
    G('jab', 'a vaccination', 0, { why: 'health' }), G('medicine', 'the medicine on the slip, from the dispensary window', 1, { needs: ['prescription'], takes: ['prescription'], why: 'health' })],
  'nursing home': [G('see', 'see the doctor', 12, { gives: ['prescription'], why: 'health' }), G('visit', 'a visitor\'s pass', 0, { gives: ['token'], why: 'health' })],
  'vet clinic': [G('see', 'the vet looks at a dog', 5, { gives: ['prescription'], why: 'health' }), G('jab', 'a rabies jab', 3, { why: 'health' })],
  'police station': [G('fir', 'a copy of an FIR', 2, { gives: ['certificate'], why: 'fees' }), G('verify', 'a character certificate', 5, { gives: ['certificate'], why: 'fees' }),
    G('fine', 'a traffic fine', 10, { why: 'fines' })],
  'police outpost': [G('fine', 'a traffic fine', 10, { why: 'fines' })],
  'court and sub-jail': [G('stamp', 'court fee stamps', 3, { gives: ['stamp'], why: 'fees' }), G('copy', 'a certified copy of an order', 4, { gives: ['certificate'], why: 'fees' }),
    G('fine', 'pay a fine', 25, { why: 'fines' })],
  'old age home': [G('give', 'a gift for the kitchen', 5, { why: 'gifts' })],
  orphanage: [G('give', 'a gift for the children', 5, { why: 'gifts' })],
  "women's hostel": [G('room', 'a bed for the night', 6, { why: 'rent' })],
  'office block': [G('pass', 'a visitor\'s pass', 0, { gives: ['token'], why: 'fees' })],
  // 35: the schools, the classes and the hotel (world/kits/public.js): a month's fee, a form, a room
  'coaching centre': [G('form', 'an enrolment form', 1, { gives: ['certificate'], why: 'fees' }), G('month', "a month's classes", 8, { needs: ['certificate'], why: 'fees' })],
  childcare: [G('register', 'register a child', 0, { gives: ['certificate'], why: 'fees' })],
  nursery: [G('form', 'an admission form', 1, { gives: ['certificate'], why: 'fees' }), G('month', "a month's fee", 5, { needs: ['certificate'], why: 'fees' })],
  'primary school': [G('form', 'an admission form', 0, { gives: ['certificate'], why: 'fees' }), G('leaving', 'a leaving certificate', 1, { gives: ['certificate'], why: 'fees' })],
  'secondary school': [G('form', 'an admission form', 1, { gives: ['certificate'], why: 'fees' }), G('term', "a term's fee", 6, { needs: ['certificate'], why: 'fees' }),
    G('leaving', 'a leaving certificate', 2, { gives: ['certificate'], why: 'fees' })],
  college: [G('form', 'an admission form', 2, { gives: ['certificate'], why: 'fees' }), G('term', "a term's fee", 15, { needs: ['certificate'], why: 'fees' }),
    G('card', 'a reader\'s card for the college library', 1, { gives: ['token'], why: 'library' })],
  ITI: [G('form', 'an admission form', 1, { gives: ['certificate'], why: 'fees' }), G('term', "a term's fee in a trade", 10, { needs: ['certificate'], why: 'fees' })],
  hotel: [G('room', 'a room for the night', 12, { gives: ['token'], why: 'rent' }), G('meal', 'a meal in the dining hall', 5, { why: 'sales' })],
});
FEES['town hall'] = FEES['municipal council'];
// step 15: a grocer the agents founded sells food by weight, from the shelf its keeper stocked that morning (together.js
// shelfOn): what is sold comes off that shelf, and when it is bare there is none. 35 Markets r1: the prices come from the
// town's food money (agents/market.js: a week's food is FOOD / 52, a staple its weight's share of that week); the till
// scales them by what this grocer's own homes spend (market.js localLevel, makeTill local)
const KG = (id, label, kg, price) => G(id, label, price, { kg, gives: ['groceries'], why: 'sales' });
// read when first asked: till.js and market.js import each other (through purse.js), so the list is made on first use
let grocerList = null;
Object.defineProperty(FEES, 'grocer', { enumerable: true, get: () => (grocerList ??= grocerBase(1).map(g => KG(g.id, g.label, g.kg, g.price))) });
// odd jobs: a negative price is a wage; the town (T.pool, or the payee) pays him an hour's casual rate
const JOB = (id, label, wage) => G(id, label, -wage, { why: 'wages' });
// 35 media r1 (Interaction): the morning paper over the post office counter, at the paper's own price (paper.js PAPER)
FEES['post office'].push(G('paper', 'the morning paper', PAPER.price, { gives: ['paper'], why: 'post' }));
FEES['post office'].push(JOB('sort', 'sort the evening mail, an hour', 3));
FEES.library.push(JOB('shelve', 'shelve the returns, an hour', 2));
FEES['municipal council'].push(JOB('survey', 'count a ward for the survey, a morning', 8));

// Entertainment r2: the gate of the sports hall; its price and the cinema's are the venue's own (showOf, main.js)
FEES['pool, gym and indoor hall'] = [G('ticket', 'an evening in the hall', 0, { gives: ['ticket'], why: 'tickets' })];

// the works, yards, grounds and quiet places: what a caller books, buys, pays or earns at the desk by their front door
const FEE = (id, label, price, o) => G(id, label, price, { why: 'fees', ...o }), BUY = (id, label, price, o) => G(id, label, price, { why: 'sales', ...o });
const SHIFT = (id, label, wage) => G(id, label, -wage, { why: 'wages' });
Object.assign(FEES, {
  'community hall': [FEE('book', 'book the hall for an evening', 18, { why: 'rent', gives: ['token'] }), SHIFT('chairs', 'set out the chairs, an hour', 2)],
  stadium: [G('ticket', "a ticket for the match", 3, { gives: ['ticket'], why: 'tickets' }), FEE('train', 'an hour on the track', 1, {})],
  'playing field': [FEE('book', 'book the ground for a morning', 4, { why: 'rent', gives: ['token'] }), SHIFT('mark', 'mark the lines, an hour', 2)],
  common: [BUY('snack', 'a snack from the kiosk', 1), SHIFT('litter', 'pick the litter, an hour', 2)],
  'botanical garden': [BUY('sapling', 'a sapling from the nursery bed', 3), SHIFT('water', 'water the glasshouse, an hour', 2)],
  'fire station': [FEE('cert', 'a fire safety certificate', 6, { gives: ['certificate'] }), FEE('give', "a gift for the crew's tea", 2, { why: 'gifts' })],
  'bus depot': [FEE('pass', "a month's bus pass", 9, { why: 'fares', gives: ['ticket'] }), SHIFT('wash', 'wash a bus, an hour', 3)],
  'tram depot': [FEE('pass', "a month's tram pass", 9, { why: 'fares', gives: ['ticket'] }), SHIFT('grease', 'grease the points, an hour', 3)],
  'goods yard': [FEE('book', 'book a load', 7, { gives: ['token'] }), FEE('collect', 'collect a parcel', 1, { needs: ['token'], takes: ['token'] }), SHIFT('unload', 'unload a wagon, an hour', 4)],
  'jetty and boatyard': [FEE('boat', 'hire a rowing boat for an hour', 3, { why: 'rent' }), SHIFT('caulk', 'caulk a hull, an hour', 3)],
  'industrial estate': [BUY('offcuts', 'a bundle of offcuts', 2), SHIFT('shift', 'a few hours on the floor', 7)],
  'wholesale market and cold storage': [BUY('crate', 'a crate of vegetables', 8, { gives: ['groceries'] }), FEE('store', 'a night in the cold room', 3, { why: 'rent' }), SHIFT('porter', 'carry crates, an hour', 3)],
  slaughterhouse: [BUY('meat', 'meat at the gate', 5, { gives: ['groceries'] }), SHIFT('wash', 'wash down the pens, an hour', 3)],
  'fish landing': [BUY('fish', "the morning's catch", 4, { gives: ['groceries'] }), SHIFT('ice', 'ice the boxes, an hour', 3)],
  'laundry yard': [FEE('wash', 'leave a bundle of washing', 3, { why: 'sales', gives: ['token'] }), FEE('collect', 'collect your washing', 0, { needs: ['token'], takes: ['token'] }), SHIFT('wring', 'wring and hang, an hour', 2)],
  'dump and recycling yard': [SHIFT('scrap', 'sell a sack of scrap', 2), SHIFT('sort', 'sort the bottles, an hour', 2)],
  'water works': [FEE('test', 'have your well water tested', 3, {}), FEE('bill', 'pay the water bill', 4, { why: 'bills' })],
  'sewage pumping station': [FEE('clear', 'ask for a blocked drain cleared', 2, {}), SHIFT('rake', 'rake the screens, an hour', 4)],
  'sewage treatment plant': [BUY('compost', 'a sack of compost', 2), SHIFT('rake', 'rake the drying beds, an hour', 4)],
  substation: [FEE('meter', 'have your meter tested', 4, {}), FEE('bill', 'pay the electricity bill', 9, { why: 'bills' })],
  'petrol pump': [BUY('fuel', 'five litres of petrol', 6), BUY('air', 'air for the tyres', 0), SHIFT('pump', 'work the pump, an hour', 3)],
  'cremation ground': [FEE('register', 'register a death', 0, { gives: ['certificate'] }), FEE('wood', 'wood for a pyre', 12, { why: 'sales' })],
  cemetery: [FEE('plot', 'register a burial', 10, { gives: ['certificate'] }), BUY('flowers', 'flowers for a grave', 1)],
  'hill shrine': [BUY('lamp', 'a lamp to light', 1), FEE('give', 'a gift to the shrine', 2, { why: 'gifts' })],
});

// the town hall's ticket window: tonight's show, and a pass for the term's recitals
FEES['town hall tickets'] = [G('ticket', "a ticket for tonight's show", 4, { gives: ['ticket'], why: 'tickets' }), G('pass', "a season pass", 20, { gives: ['ticket'], why: 'tickets' })];

// level: the town's price level (priceLevel), 1 at the first look
// 35 A (markets -> play): how far one counter's price sits from another's follows the trade slider (settings.js)
export function priceList(type, seed = 0, level = 1) {
  const r = rng(childSeed(seed >>> 0, `till/${type}`));
  return (FEES[type] || []).map(g => ({ ...g, price: g.price ? Math.sign(g.price) * Math.max(1, Math.round(Math.abs(g.price) * Math.max(0.1, swing('trade', r.range(0.85, 1.15), 1)) * level)) : 0 }));
}
// prices move with the ledger: the town's mean wage (social/town.js pays it each year) over the mean wage the first time a
// till asked, in steps of 5%, held to 0.5-2. No town: 1
export function priceLevel(T) {
  const w = (T?.people || []).filter(p => p.died == null && p.left == null && p.inc > 0 && p.occ !== 'retired');
  if (!w.length) return 1;
  const m = w.reduce((s, p) => s + p.inc, 0) / w.length;
  T.priceBase ??= m;
  return Math.min(2, Math.max(0.5, Math.round(m / T.priceBase * 20) / 20));
}

const lab = id => DOCS[id]?.label || id;
// T: the town (social/town.js), pay: its pay(); facility: { id, type, name?, since? }; payee: a business, else T.pool
// stock: { get() -> kg on the shelf or null (not stocked), take(kg) } for goods sold by weight
export function makeTill({ T, pay, facility, payee = null, wallet, satchel, seed = 0, currency = { one: 'coin', many: 'coins' }, stock = null, local = null, show = null, book = {}, onBook = () => {} }) {
  const s0 = seed ^ hash32(String(facility.id ?? facility.type));
  let lv = null, list = [];
  let shown = '';
  const fresh = () => {
    const l = priceLevel(T) * (local ? local() : 1), s = show?.(), k = s ? `${Math.round(s.fee)}/${s.title}` : '';
    if (l !== lv || k !== shown) {
      lv = l; shown = k; list = priceList(facility.type, s0, l);
      // a ticket costs what the town's goers pay at this house tonight (its staff's pay over its visits; together.js)
      if (s) list = list.map(g => g.id === 'ticket' ? { ...g, label: s.title ? `a ticket for "${s.title}"` : g.label, price: s.fee > 0 ? Math.max(1, Math.round(s.fee)) : 0 } : g);
    }
    return list;
  };
  const to = payee || T?.pool || 'ext:town';
  const money = n => `${n} ${n === 1 ? currency.one : currency.many}`;
  // 35 Markets r3: a grocer lets him take food on the slate, never more than the keeper has already made from him
  // (book: what this counter remembers of him, kept by whoever saves the game; a reload does not wipe a debt)
  const slate = Object.assign(book, { earned: +book.earned || 0, owed: +book.owed || 0 });
  const trusts = g => facility.type === 'grocer' && !!g.kg && g.price > 0 && slate.owed + g.price <= Math.floor(slate.earned);
  const till = {
    get goods() { return fresh(); }, get level() { fresh(); return lv; }, facility, money,
    quote(k) {
      const g = fresh()[k]; if (!g) return { ok: false, why: 'none', say: 'We don\'t do that here.' };
      const miss = [...g.takes, ...g.needs.filter(id => !g.takes.includes(id))].filter((id, i, a) => (satchel.have(id) || 0) < a.filter(x => x === id).length);
      if (miss.length) return { ok: false, why: 'item', say: `You need ${miss.map(id => `a ${lab(id)}`).join(' and ')} for that.`, missing: miss };
      if (g.kg && stock) { const kg = stock.get(); if (kg == null) return { ok: false, why: 'stock', say: 'Nothing in today, sorry.' }; if (kg < g.kg) return { ok: false, why: 'stock', say: kg < 0.5 ? 'The shelves are bare. More comes in tomorrow.' : `Only ${kg.toFixed(1)} kg left today.` }; }
      if (g.price > 0 && wallet.get() < g.price) return trusts(g) ? { ok: true, credit: true } : { ok: false, why: 'money', say: `That's ${money(g.price)}. Short today?` };
      return { ok: true };
    },
    // seen: the price the card showed him; if the town's prices moved while the card was open, he is told and pays nothing
    ring(k, seen = null) {
      const q = till.quote(k); if (!q.ok) return q;
      const g = list[k];
      if (seen != null && g.price !== seen) return { ok: false, why: 'price', say: g.price < 0 ? `It pays ${money(-g.price)} now.` : `It's ${money(g.price)} now, not ${money(seen)}.`, price: g.price };
      const r = sell(k, q, g); satchel.save?.(); return r;   // the purse and the bag go to the save together, after the whole sale
    },
  };
  function sell(k, q, g) {
    {   // (the sale itself: purse, ledger, shelf, papers)
      if (q.credit) { slate.owed += g.price; onBook(); }
      else if (g.price > 0) { wallet.set(wallet.get() - g.price); if (T && pay) pay(T, 'ext:visitor', to, g.price, g.why); }
      else if (g.price < 0) { wallet.set(wallet.get() - g.price); if (T && pay) pay(T, to, 'ext:visitor', -g.price, g.why); }   // a job: the town pays him
      if (g.kg && stock) stock.take(g.kg);
      for (const id of g.takes) satchel.remove(id, 1);
      for (const id of g.gives) satchel.add(id, 1);
      const gave = [...g.gives]; if (g.price > 0 && !q.credit) { satchel.add('receipt', 1); gave.push('receipt'); satchel.slip?.(`${facility.name || facility.type}: ${g.label}, ${money(g.price)}${facility.type === 'grocer' ? `, ${money(Math.round(keeperCut(g.price)))} to the keeper` : ''}`); }
      const said = g.gives.length ? `Here's your ${g.gives.map(lab).join(' and ')}` : g.takes.length ? `I'll take the ${g.takes.map(lab).join(' and ')}` : 'There you are';
      if (g.price < 0) return { ok: true, good: g, gave, took: [...g.takes], paid: g.price, say: `Good work. Here's ${money(-g.price)}.` };
      if (q.credit) return { ok: true, good: g, gave, took: [...g.takes], paid: 0, cut: 0, say: `${said}. Short today? Pay me the ${money(slate.owed)} next time.` };
      // 35 Markets r3: what he pays here earns the keeper's trust, and the slate is cleared as soon as his purse can
      let back = 0;
      if (facility.type === 'grocer' && g.price > 0) {
        slate.earned += keeperCut(g.price);
        if (slate.owed && wallet.get() >= slate.owed) { back = slate.owed; slate.owed = 0; wallet.set(wallet.get() - back); if (T && pay) pay(T, 'ext:visitor', to, back, g.why); slate.earned += keeperCut(back); }
        onBook();
      }
      // 35 Markets r1 (Meaning): at a grocer, the keeper's share of what he paid (the rest bought the stock)
      const cut = facility.type === 'grocer' && g.price > 0 ? Math.round(keeperCut(g.price)) : 0;
      return { ok: true, good: g, gave, took: [...g.takes], paid: g.price, cut, say: g.price ? `${said}. That's ${money(g.price)}.${cut ? ` ${money(cut)} of it is mine; the rest paid for the stock.` : ''}${back ? ` And that's your ${money(back)} from before, thanks.` : ''}` : `${said}.` };
    }
  }
  Object.assign(till, {
    // for ui.shop(): the counter in the shop card's words
    card(line = '', clerk = { name: 'the clerk', given: 'clerk' }) {
      const kg = stock?.get(), bare = kg != null && kg < 0.5;
      // 35 Markets r3: what the shelf cannot fill says so in place of its price, and a bare shelf says when it fills
      const gone = g => !!g.kg && !!stock && !((stock.get() ?? 0) >= g.kg);
      return { name: (facility.name || facility.type) + (kg == null ? '' : bare ? ' · shelves bare, more tomorrow' : ` · ${Math.floor(kg)} kg on the shelves`) + (slate.owed ? ` · you owe ${money(slate.owed)}` : ''), who: clerk.name, kind: facility.type, since: facility.since ?? '', speaker: clerk.given, line,
        items: fresh().map(g => ({ label: g.label, price: gone(g) ? 'sold out' : g.price > 0 ? money(g.price) : g.price < 0 ? `earn ${money(-g.price)}` : 'free', short: (wallet.get() < g.price && !trusts(g)) || gone(g) })), purse: money(wallet.get()), bag: satchel.total() };
    },
  });
  return till;
}
// pillar evidence (pillar 6): per facility type, what its counter sells, at what price and to whose books
export function describeTill(type, seed = 0) { return priceList(type, seed).map(g => ({ id: g.id, price: g.price, gives: g.gives, needs: g.needs, flow: g.why })); }
