// 35 A, links batch 3, 2026-12-10: the last missing links between systems. Each does something measurable on the plan town:
//   physics -> money, society, shared   contact.js knocked: a crash costs the hurt days' pay (purse.js), keeps them home
//                                       (day.js), a close tie goes round the next evening (meet.js visitOn)
//   shared -> animals                   meet.js visitOn: a close tie bitten by a dog yesterday gets the same call
//   physics -> municipal                contact.js: a crash's street repair comes out of the ward's keep (upkeep.js mendOf)
//   nature hub                          green.js: verges by ward in 0..1; a storm gust over the bin's tip gust blows bins over
//   politics hub                        council.js asksOn: each ward raises what touches most of it; funding swings in 0..1
//   buildings hub                       world/fabric.js: floors, stairs for slow walkers, ground floors flood where drains are short,
//                                       neighbours on the same lot, an owned old flat's repair fund in the purse
//   body hub                            clinic.js: onsets rise with crowding (ward prevalence kept); ties call on the sick; the
//                                       clinic's street by name
//   animals hub                         strays.js: a bite's doses cost days' pay; word of a bite reaches the ties; dogs' street
//   space hub                           reach.js walkHoursOn: rain, dogs and a short rate lengthen the walk; money rides it
//   markets hub                         found.js shopDay: the counter's day; till.js prices swing with the trade slider
//   society -> animals                  day.js: a child near dogs is walked to school
//   shared -> animals                   together.js: a park held by a pack is not where ties meet (no park on this seed)
//   every hub -> play                   settings.js swing: vol 1 leaves the town as measured; other values move it
//   node tests/links-c.mjs [seed]     exit 1 on any failure
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
const { makeTownPlan } = await import('../src/world/townplan.js');
const { FOUNDED, BOOTHS } = await import('../src/world/founded.js');
const { toSeed } = await import('../src/world/seed.js');
const { makeTown, isHere, ageOf } = await import('../src/social/town.js');
const { gameOnPlan } = await import('../src/open/agents/game.js');
const CL = await import('../src/open/agents/clinic.js');
const D = await import('../src/social/day.js');
const R = await import('../src/open/agents/reach.js');
const PU = await import('../src/open/agents/purse.js');
const TO = await import('../src/open/agents/together.js');
const CO = await import('../src/open/contact.js');
const UP = await import('../src/open/agents/upkeep.js');
const GR = await import('../src/open/agents/green.js');
const CN = await import('../src/open/agents/council.js');
const FA = await import('../src/world/fabric.js');
const ST = await import('../src/open/agents/strays.js');
const FO = await import('../src/open/agents/found.js');
const TI = await import('../src/open/till.js');
const ME = await import('../src/open/agents/meet.js');
const PA = await import('../src/open/agents/paper.js');
const TK = await import('../src/social/talk.js');
const GA = await import('../src/open/agents/game.js');
const { settings } = await import('../src/settings.js');
const { ties } = await import('../src/social/graph.js');
const { rainOn } = await import('../src/world/sky.js');
const seed = process.argv[2] || 'n1m21n', world = toSeed(seed), P = makeTownPlan(world, { founded: FOUNDED[world >>> 0] }); P.booths = BOOTHS[world >>> 0] || [];
const T = makeTown({ seed });
if (!gameOnPlan(T, P, world)) { console.log('no households file'); process.exit(1); }
const fails = [], fail = (k, ok) => { if (!ok) fails.push(k); };
TO.townRest(T); CL.townSick(T);
const here = T.people.filter(p => isHere(p) && T._plan.E.H.get(p.hh)?.lot);
const lotOf = p => T._plan.E.H.get(p.hh).lot, at = p => ({ x: lotOf(p).x, z: lotOf(p).z });
const G = ties(T); T._ties = { year: T.year, G };

// physics -> money, society, shared, municipal: one crash on a working adult with a close tie in another home
const day = 120;
const victim = here.find(p => ageOf(T, p) >= 25 && ageOf(T, p) < 55 && p.inc > 0 && [...(G.get(p.id) || [])].some(([j, w]) => w >= 0.6 && T.people[j]?.hh !== p.hh && isHere(T.people[j]) && ageOf(T, T.people[j]) >= 15));
const h = T.hh.get(victim.hh), have0 = PU.purse(T, h).have, ward = lotOf(victim).ward, keep0 = UP.keptShare(T, ward);
CO.knocked(T, 'crash', day, { pid: victim.id, at: at(victim) });
const have1 = PU.purse(T, h).have, hurt = CO.hurtDaysKnown(T, victim.id), rests = CO.restsAfterKnock(T, victim.id, day + 1);
delete T._days; const next = D.dayOf(T, victim, day + 1), lay = next.some(c => c.act === 'resting after the knock');
const friend = [...G.get(victim.id)].map(([j, w]) => w >= 0.6 && T.people[j]).find(q => q && q.hh !== victim.hh && isHere(q) && ageOf(T, q) >= 15);
const vis = ME.visitOn(T, friend, day + 1)?.q, fday = D.dayOf(T, friend, day + 1), went = fday.some(c => /^visiting /.test(c.act));
const mend = CO.mendOf(T, ward), keep1 = UP.keptShare(T, ward);
console.log(`knock    crash: ${hurt} days hurt, purse ${have0.toFixed(0)} -> ${have1.toFixed(0)}; rests next day ${rests} (day.js ${lay}); a tie visits ${!!vis} (day.js ${went}); ward ${ward} mend ${mend}, kept ${keep0.toFixed(3)} -> ${keep1.toFixed(3)}`);
fail('knock', hurt === CO.HURT.crash && have1 < have0 && rests && lay && vis === victim && went && mend > 0 && keep1 <= keep0);

// nature hub: verges and bins
const wards = P.wards.map(w => w.n), gs = wards.map(w => GR.greenOf(T, w)).filter(g => g != null), best = GR.greenest(T);
let storm = -1; for (let d = 0; d < 365 && storm < 0; d++) if (GR.binsDown(T, d) > 0) storm = d;
console.log(`green    ${gs.length} wards, ${Math.min(...gs).toFixed(2)}..${Math.max(...gs).toFixed(2)}; greenest ${best?.best?.ward} along ${best?.best?.street}; tip gust ${GR.tipGust().toFixed(1)} m/s; first storm with bins down: day ${storm}`);
const wastePts = P.lots.filter(L => L.founded && L.use === 'waste collection point').length;
fail('green', gs.length && gs.every(g => g >= 0 && g <= 1) && Math.max(...gs) - Math.min(...gs) > 0.05 && best?.best?.street && Math.abs(GR.tipGust() - 17.4) < 0.5 && (wastePts ? storm >= 0 : storm < 0));

// politics hub: the asks, and funding held in 0..1 by the slider
const asks = CN.asksOn(T, day), fs = wards.map(w => CN.fundedShare(T, w));
settings.set('world.vol.politics', 3); const fs3 = wards.map(w => CN.fundedShare(T, w)); settings.set('world.vol.politics', 1);
console.log(`council  ${asks.length} wards ask; loudest ward ${asks[0]?.ward} about ${asks[0]?.about} (${((asks[0]?.share || 0) * 100).toFixed(0)}%); asks ${[...new Set(asks.map(a => a.about))].join(', ')}; funded at vol 3 ${Math.min(...fs3).toFixed(2)}..${Math.max(...fs3).toFixed(2)}`);
fail('council', asks.length && asks.every(a => CN.ASK_WORDS[a.about] && a.share > 0 && a.share <= 1) && fs3.every(f => f >= 0 && f <= 1) && fs.every(f => f >= 0 && f <= 1));
// bonds -> politics, municipal: the same asks with every close tie taken away are heard less (council.js carry)
{ const W = T._plan, keep = T._ties, keepAsks = W.asks; T._ties = { year: T.year, G: new Map() }; W.asks = null;
  const bare = CN.asksOn(T, day); T._ties = keep; W.asks = keepAsks;
  const with_ = new Map(asks.map(a => [a.ward, a.heard])), lifted = bare.filter(b => (with_.get(b.ward) || 0) > b.heard).length;
  console.log(`bonds-politics  ${lifted} of ${bare.length} wards are heard louder with their close ties than without`);
  fail('bonds-politics', lifted > 0 && bare.every(b => (with_.get(b.ward) || 0) >= b.heard)); }

// buildings hub
let up = 0, stairs = 0, slowUp = 0, damp = 0, nb = 0, fund = 0, wet = -1;
for (let d = 0; d < 365 && wet < 0; d++) if (rainOn(T.seed, T.year, d) >= 1) wet = d;
for (const p of here) { const f = FA.floorOf(T, T.hh.get(p.hh)); if (f > 0) { up++; if (FA.stairsSeen(T, p, 30)) stairs++; } nb += FA.neighboursOf(T, p) > 0; if (wet >= 0 && FA.dampSeen(T, p, wet)) damp++; }
for (const hh of T.hh.values()) if (FA.upkeepOf(T, hh) > 0) fund++;
console.log(`fabric   ${up} people above the ground floor, ${stairs} feel the stairs on a dry day; ${damp} ground floors flood on day ${wet}; ${nb} have kin or friends on their lot; ${fund} owned flats past ${FA.WEAR.years} years put by for repairs`);
fail('fabric', up > 0 && stairs > 0 && stairs < up && nb > 0 && damp > 0);

// body hub: onsets by crowding, inside each ward (the ward's prevalence kept)
const S = T._sick, dense = [0, 0], roomy = [0, 0];
for (const p of here) { const c = FA.crowdOf(T, T.hh.get(p.hh)); if (!c) continue; const k = S.at.get(p.id); if (!k) continue; let on = 0; for (let d = 0; d < 365; d++) if (k[d] & 1 && (d === 0 || !(k[d - 1] & 1))) on++; const g = c.n / c.rooms > FA.ROOMS.over ? dense : c.n / c.rooms <= 1 ? roomy : null; if (g) { g[0] += on; g[1]++; } }
let sickP = null, sd = -1; for (let d = 0; d < 365 && !sickP; d++) { sickP = here.find(p => CL.sickOn(T, p.id, d) && CL.callersOn(T, p.id, d) > 0); if (sickP) sd = d; }
const knowsClinic = here.filter(p => CL.clinicOf(T, p)), cs = CL.clinicStreet(T, CL.clinicOf(T, knowsClinic[0]));   // 35 money r2: the first who knows one (here[0] knew none after the re-run)
console.log(`body     onsets a person a year: crowded ${(dense[0] / dense[1]).toFixed(2)} vs roomy ${(roomy[0] / roomy[1]).toFixed(2)}; ${sickP ? `${CL.callersOn(T, sickP.id, sd)} called on a sick person day ${sd}` : 'nobody called'}; clinic on ${cs} (${knowsClinic.length} of ${here.length} know one)`);
fail('body', dense[1] && roomy[1] && dense[0] / dense[1] > roomy[0] / roomy[1] && sickP && cs);

// animals hub
const B = CL.bites(T), bit = here.find(p => B.has(p.id)), dose = bit ? ST.doseDaysKnown(T, bit.id) : 0;
const heard = here.filter(p => ST.heardBite(T, p)).length, dogs = ST.strays(T), named = dogs.filter(g => ST.dogStreet(T, g)).length;
console.log(`animals  ${B.size} bitten, ${dose} days lost to a course; ${heard} heard of a bite among their ties; ${named}/${dogs.length} dogs by street`);
fail('animals', bit && dose === CL.BITE.doses.length * ST.DOSE.day && heard > 0 && named === dogs.length);

// space hub: a walk on a downpour against a dry day, by people of short and comfortable homes
let dry = -1; for (let d = 0; d < 365 && dry < 0; d++) if (rainOn(T.seed, T.year, d) === 0) dry = d;
let longer = 0, rides = 0, n = 0;
for (const p of here.slice(0, 400)) { const c = CL.clinicOf(T, p); if (!c) continue; const a = R.homeOf(T, p), w0 = R.walkHoursOf(T, p, a, c), wd = R.walkHoursOn(T, p, a, c, dry), ww = R.walkHoursOn(T, p, a, c, wet); if (w0 == null) continue; n++; if (ww > wd) longer++; if (wd < w0) rides++; }
console.log(`space    ${n} walks to the clinic: ${longer} longer in the downpour than on a dry day; ${rides} ride part of it`);
fail('space', n && longer / n > 0.9);

// markets hub
let said = null; for (let d = 0; d < 60 && !said; d++) for (const L of P.lots) if (L.founded && L.use === 'grocer' && (said = FO.shopDay(T, L, d))) break;
const pl1 = TI.priceList('grocer', 7, 1).map(g => g.price); settings.set('world.vol.trade', 0); const pl0 = TI.priceList('grocer', 7, 1).map(g => g.price); settings.set('world.vol.trade', 1);
console.log(`markets  counter: "${said}"; prices at trade 1 ${pl1.slice(0, 4).join(',')} vs trade 0 ${pl0.slice(0, 4).join(',')}`);
fail('markets', said && pl0.some((x, i) => x !== pl1[i]));

// society -> animals: a child walked past the dogs
let walked = 0; for (const p of here) { if (ageOf(T, p) < 6 || ageOf(T, p) > 12) continue; for (const d of [60, 61, 62]) if (D.dayOf(T, p, d).some(c => c.act === 'walked to school, past the dogs')) { walked++; break; } }
console.log(`society  ${walked} children walked to school past the dogs`);
fail('school', walked > 0);

// shared -> animals: no ties meet at a park a pack holds
const packed = new Set(); for (const L of P.lots) if (L.founded && L.use === 'ward park') { let k = 0; for (const g of dogs) if (Math.hypot(g.x - L.x, g.z - L.z) < TO.PARK_DOGS.near) k++; if (k >= TO.PARK_DOGS.n) packed.add(L); }
let atPack = 0, met = 0; for (const p of here.slice(0, 800)) for (let d = 0; d < 30; d++) { const g = TO.metOn(T, p.id, d); if (g) { met++; if (packed.has(g.lot)) atPack++; } }
console.log(`shared   ${packed.size} parks held by a pack; ${met} meetings, ${atPack} at a held park`);
// a close tie bitten yesterday: the call
const B2 = CL.bites(T); let bv = 0, bd = 0; for (const [id, d0] of B2) { for (const [j, w] of G.get(id) || []) { const q = T.people[j]; if (w < 0.6 || !q || q.hh === T.people[id].hh || !isHere(q) || ageOf(T, q) < 15) continue; const v = ME.visitOn(T, q, d0 + 1); if (v?.why === 'bitten by a dog yesterday') { bv++; if (D.dayOf(T, q, d0 + 1).some(c => /bitten by a dog yesterday$/.test(c.act))) bd++; } break; } }
console.log(`shared   ${bv} close ties call on someone bitten the day before; ${bd} of those days show the visit`);
fail('park', atPack === 0); fail('bitevisit', bv > 0 && bd > 0);

// media -> room: the radio's programme from his profiled pieces, to how its listeners ended last evening
TO.townRest(T); const pg = [10, 200].map(d => PA.programmeOn(T, d)), MP = (await import('../src/sim/data/midi.gen.js')).MIDI_PIECES;
const lonelyOf = l => l.reduce((a, x) => a + (MP[x.id].suits?.lonely || 0), 0) / l.length;
const allPieces = Object.keys(MP).filter(id => /^(gen-|guitar-gen-|aguado|bwv)/.test(id)), lonelyAll = allPieces.reduce((a, id) => a + (MP[id].suits?.lonely || 0), 0) / allPieces.length;
console.log(`room     radio: ${pg[0].feel.listeners} listeners, feel ${pg[0].feel.top}; day 10 "${pg[0].list[0].title}", day 200 "${pg[1].list[0].title}"; 'lonely' fit ${lonelyOf(pg[0].list).toFixed(2)} vs ${lonelyAll.toFixed(2)} for all`);
fail('radio', pg[0].list.length === PA.PROGRAMME.pieces && pg[0].feel.listeners > 0 && pg[0].list.every(x => MP[x.id]) && pg[0].list.map(x => x.id).join() !== pg[1].list.map(x => x.id).join());
// society -> room: getting up takes his own morning (READY); they are at home for it, so the house holds them (lit window)
let gr = 0, grIn = 0, grSaid = 0; for (const p of here.slice(0, 600)) { if (ageOf(T, p) < 5) continue; const s = D.dayOf(T, p, day).find(x => x.act === 'getting ready'); if (!s) continue; gr++;
  const h = (s.t0 + s.t1) / 2, L = lotOf(p); if (GA.agentsIn(T)({ type: 'home', src: L }, day * 1440 + Math.round(h * 60)) > 0) grIn++; if (/getting ready/.test(TK.talkOf(T, p, day, h)?.line || '')) grSaid++; }
console.log(`room     getting ready ${(D.READY * 60).toFixed(0)} min (his wake_up + wash + meal chains): ${gr} of 600 do it at home; ${grIn} homes hold them then; ${grSaid} say so`);
fail('ready', D.READY > 0.5 && D.READY < 1.5 && gr > 300 && grIn === gr && grSaid === gr);

console.log(fails.length ? 'FAIL ' + fails.join(', ') : 'PASS'); process.exit(fails.length ? 1 : 0);
