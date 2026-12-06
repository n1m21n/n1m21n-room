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

const G = (id, label, price, o = {}) => ({ id, label, price, gives: o.gives || [], takes: o.takes || [], needs: o.needs || [], why: o.why || 'fees' });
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
  hospital: [G('opd', 'an OPD token', 1, { gives: ['token'], why: 'health' }), G('see', 'see the doctor', 3, { needs: ['token'], takes: ['token'], gives: ['prescription'], why: 'health' })],
  chemist: [G('medicine', 'the medicine on the slip', 5, { needs: ['prescription'], takes: ['prescription'], why: 'health' }), G('plasters', 'plasters', 1, { why: 'health' })],
  'co-op society': [G('ration', "the month's ration", 4, { needs: ['ration_card'], why: 'ration' })],
  'taluka office': [G('rationcard', 'a ration card', 2, { gives: ['ration_card'], why: 'fees' }), G('cert', 'an income certificate', 5, { gives: ['certificate'], why: 'fees' })],
  'municipal council': [G('token', 'a token for the counter', 0, { gives: ['token'], why: 'fees' }), G('cert', 'a birth certificate', 5, { needs: ['token'], takes: ['token'], gives: ['certificate'], why: 'fees' })],
  bank: [G('token', 'a token for the counter', 0, { gives: ['token'], why: 'bank' })],
};
FEES['town hall'] = FEES['municipal council'];
// the town hall's ticket window: tonight's show, and a pass for the term's recitals
FEES['town hall tickets'] = [G('ticket', "a ticket for tonight's show", 4, { gives: ['ticket'], why: 'tickets' }), G('pass', "a season pass", 20, { gives: ['ticket'], why: 'tickets' })];

export function priceList(type, seed = 0) {
  const r = rng(childSeed(seed >>> 0, `till/${type}`));
  return (FEES[type] || []).map(g => ({ ...g, price: g.price ? Math.max(1, Math.round(g.price * r.range(0.85, 1.15))) : 0 }));
}

const lab = id => DOCS[id]?.label || id;
// T: the town (social/town.js), pay: its pay(); facility: { id, type, name?, since? }; payee: a business, else T.pool
export function makeTill({ T, pay, facility, payee = null, wallet, satchel, seed = 0, currency = { one: 'coin', many: 'coins' } }) {
  const goods = priceList(facility.type, seed ^ hash32(String(facility.id ?? facility.type)));
  const to = payee || T?.pool || 'ext:town';
  const money = n => `${n} ${n === 1 ? currency.one : currency.many}`;
  const till = {
    goods, facility, money,
    quote(k) {
      const g = goods[k]; if (!g) return { ok: false, why: 'none', say: 'We don\'t do that here.' };
      const miss = [...g.needs, ...g.takes].filter((id, i, a) => (satchel.have(id) || 0) < a.filter(x => x === id).length);
      if (miss.length) return { ok: false, why: 'item', say: `You need ${miss.map(id => `a ${lab(id)}`).join(' and ')} for that.`, missing: miss };
      if (wallet.get() < g.price) return { ok: false, why: 'money', say: `That's ${money(g.price)}. Short today?` };
      return { ok: true };
    },
    ring(k) {
      const q = till.quote(k); if (!q.ok) return q;
      const g = goods[k];
      if (g.price > 0) { wallet.set(wallet.get() - g.price); if (T && pay) pay(T, 'ext:visitor', to, g.price, g.why); }
      for (const id of g.takes) satchel.remove(id, 1);
      for (const id of g.gives) satchel.add(id, 1);
      const gave = [...g.gives]; if (g.price > 0) { satchel.add('receipt', 1); gave.push('receipt'); }
      const said = g.gives.length ? `Here's your ${g.gives.map(lab).join(' and ')}` : g.takes.length ? `I'll take the ${g.takes.map(lab).join(' and ')}` : 'There you are';
      return { ok: true, good: g, gave, took: [...g.takes], paid: g.price, say: g.price ? `${said}. That's ${money(g.price)}.` : `${said}.` };
    },
    // for ui.shop(): the counter in the shop card's words
    card(line = '', clerk = { name: 'the clerk', given: 'clerk' }) {
      return { name: facility.name || facility.type, who: clerk.name, kind: facility.type, since: facility.since ?? '', speaker: clerk.given, line,
        items: goods.map(g => ({ label: g.label, price: g.price ? money(g.price) : 'free', short: wallet.get() < g.price })), purse: money(wallet.get()), bag: satchel.total() };
    },
  };
  return till;
}
// pillar evidence (pillar 6): per facility type, what its counter sells, at what price and to whose books
export function describeTill(type, seed = 0) { return priceList(type, seed).map(g => ({ id: g.id, price: g.price, gives: g.gives, needs: g.needs, flow: g.why })); }
