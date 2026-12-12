// Contact sounds from slices. A contact is a kind (materials.js KINDS) between an object and a surface with a mass and a speed.
// compose() decides what it is made of (pure: the plan can be inspected and tested), play() renders the plan with the
// resampler: hit slices picked by how bright the strike should be, pitched down by mass, tails of one hit under the attack of
// another, a body ring sized by mass, a thump for heavy things, rebounds for dropped things, bubbles for water.
//   amplitude  ~ mass^0.35 * speed^0.8        (momentum, softened: a door is louder than a cup, not 100x)
//   pitch      ~ mass^-0.18, ring frequency ~ mass^-1/3 (size), ring decay ~ mass^0.25
//   brightness ~ material hardness * speed^0.6 / mass^0.15
// No two plans for the same kind and materials are the same twice running: the fingerprint of the last is checked and rerolled.
import { between, chooser, semis } from './rng.js';
import { playSlice } from './play.js';
import { metallic, MODES } from './dsp.js';
import { MATERIALS, MAT_ALIAS, KINDS } from './materials.js';

export const GEN_LAYER = 0.45;   // level of the generated hit layered under the recorded strike (0 = off)
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const resolveMat = m => { const k = MAT_ALIAS[m] || m; return MATERIALS[k] ? k : 'wood'; };

export function makeContact(ctx, dest, banks, { r, voices = null, send = null, kinds = KINDS, materials = MATERIALS, gen = true } = {}) {
  const pickers = new Map(), last = new Map();
  const picker = key => { let c = pickers.get(key); if (!c) pickers.set(key, c = chooser(r, 3)); return c; };
  // the `gen` bank is Infinite's generator (tools/infinite/build_gen_bank.py): its hits are measured to the material they are filed under, so they take a bonus; off with ?gen=0
  const bankList = () => Object.values(banks).filter(b => b && b.name !== 'gen');

  // slices of a character that belong to a material name (any bank loaded)
  function candidates(char, matName) {
    const m = materials[resolveMat(matName)] || materials.wood, out = [];
    for (const name of m.slices) { for (const b of bankList()) for (const s of b.find(char, name)) out.push({ s, b, bonus: (name === m.slices[0] ? 1 : 0.35) }); if (out.length >= 3) break; }
    return out;
  }

  function compose(spec) {
    const K = kinds[spec.kind]; if (!K) throw new Error('unknown contact kind ' + spec.kind);
    const obj = resolveMat(spec.mat || 'wood'), surf = resolveMat(spec.surf || spec.surface || 'wood'), O = materials[obj], S = materials[surf];
    const [mref, vref] = K.ref, mass = Math.max(0.005, spec.mass ?? mref), speed = Math.max(0.02, spec.speed ?? vref);
    const mr = mass / mref, sr = speed / vref;
    const amp = clamp(0.35 * Math.pow(mr, 0.35) * Math.pow(sr, 0.8), 0.04, 1.2);
    const pitch = clamp(Math.pow(mr, -0.18), 0.55, 1.8);
    const decayK = clamp(Math.pow(mr, 0.25), 0.4, 3);
    const parts = [];
    for (let pi = 0; pi < K.parts.length; pi++) {
      const P = K.parts[pi];
      if (P.min && ((P.min.mass != null && mass < P.min.mass) || (P.min.speed != null && speed < P.min.speed))) continue;
      if (P.max && ((P.max.mass != null && mass > P.max.mass) || (P.max.speed != null && speed > P.max.speed))) continue;
      if (P.only && surf !== P.only && obj !== P.only) continue;
      const at = Array.isArray(P.at) ? between(r, P.at[0], P.at[1]) : (P.at || 0);
      const jit = 1 + (r() - 0.5) * 0.06;
      if (P.p === 'slice') {
        const mat = P.from === 'obj' ? obj : P.from === 'surf' ? surf : resolveMat(P.from);
        const M = materials[mat], brightT = 700 + 5200 * M.hard * Math.min(1.4, Math.pow(sr, 0.5)) / Math.pow(mr, 0.15);
        const cs = candidates(P.char, mat); if (!cs.length) continue;
        const s = picker(`${spec.kind}|${mat}|${P.char}|${pi}`)(cs, c => c.bonus * Math.exp(-Math.abs(Math.log2(Math.max(200, c.s.c) / brightT)) * 1.7) * (P.char === 'transient' && speed > vref * 1.3 && c.s.tags.includes('s') ? 1.4 : 1));
        parts.push({ p: 'slice', slice: s.s, bank: s.b, mat, g: P.g * amp, at, rate: pitch * (P.rate || 1) * jit, lp: P.lp || Math.min(16000, brightT * 1.3), hp: P.hp || 0, scrape: !!P.scrape, ch: P.char });
        // Infinite's generator: a hit made for the same material, layered with the strike (same brightness rule), off with ?gen=0
        const gb = gen && banks.gen && P.from === 'obj' && P.char === 'transient' && !P.scrape ? banks.gen : null;
        if (gb) { const gc = []; for (const x of gb.find('transient', M.slices[0])) gc.push({ s: x, b: gb, bonus: 1 });   // only the material's own name: no borrowing from a neighbour
          if (gc.length) { const q = picker(`${spec.kind}|${mat}|gen|${pi}`)(gc, c => c.bonus * Math.exp(-Math.abs(Math.log2(Math.max(200, c.s.c) / brightT)) * 1.7));
            parts.push({ p: 'slice', slice: q.s, bank: gb, mat, g: P.g * amp * GEN_LAYER, at, rate: pitch * jit, lp: Math.min(16000, brightT * 1.3), hp: 0, ch: 'gen' }); } }
      } else if (P.p === 'ring') {
        const mat = P.mat === 'surf' ? surf : P.mat === 'obj' || !P.mat ? obj : resolveMat(P.mat), M = materials[mat];
        if (!M.modes || M.ring <= 0.01) continue;
        const f = clamp(M.f * Math.pow(mr, -0.333) * jit, 70, 9000);
        parts.push({ p: 'ring', mat, f, ratios: MODES[M.modes], decay: clamp(M.damp * decayK, 0.04, 3), g: P.g * M.ring * amp * Math.pow(sr, 0.4), at });
      } else if (P.p === 'thump') {
        parts.push({ p: 'thump', f: clamp((P.f || 95) * Math.pow(mr, -0.2) * jit, 38, 130), dur: clamp(0.09 + 0.05 * Math.log10(1 + mass), 0.08, 0.28), g: P.g * amp, at });
      } else if (P.p === 'bubble') {
        const n = P.n || 1, bs = [];
        for (let k = 0; k < n; k++) bs.push({ f: clamp(2800 / (1 + 7 * Math.pow(mass, 0.33)) * between(r, 0.7, 1.4), 320, 2600), dur: between(r, 0.03, 0.09), at: at + (P.stream ? between(r, 0, 0.5) : between(r, 0, 0.12)) });
        parts.push({ p: 'bubble', bubbles: bs, g: P.g * Math.min(1, amp * 1.4) });
      } else if (P.p === 'repeat') {
        let a = 1, t0 = 0.11 * Math.sqrt(Math.max(0.2, speed)), reb = [];
        for (let k = 1; k <= P.n; k++) { a *= P.e; t0 *= P.e + 0.15; if (amp * a < 0.04) break; reb.push({ at: reb.length ? reb[reb.length - 1].at + t0 : t0, g: a, rate: 1 + 0.025 * k }); }
        parts.push({ p: 'repeat', reb, g: P.g });
      } else if (P.p === 'swell') {
        const cs = candidates('tail', P.from); if (!cs.length) continue;
        const c = picker(`${spec.kind}|swell`)(cs, x => x.bonus);
        parts.push({ p: 'swell', slice: c.s, bank: c.b, g: P.g * amp, lead: P.lead, rate: pitch });
      }
    }
    // the hit part that repeats needs the first transient: link it
    const first = parts.find(x => x.p === 'slice' && x.ch === 'transient');
    for (const p of parts) if (p.p === 'repeat') p.of = first;
    const fp = parts.map(x => (x.slice ? x.bank.name + x.slice.i : x.p) + (x.rate ? '@' + x.rate.toFixed(2) : '')).join('|');
    return { kind: spec.kind, obj, surf, mass, speed, amp, pitch, decayK, parts, fp, prio: (K.prio ?? 1) + (amp > 0.5 ? 1 : 0), spec };
  }

  function composeFresh(spec) {
    const key = spec.kind + '|' + spec.mat + '|' + (spec.surf || '') ;
    let plan = compose(spec);
    for (let k = 0; k < 8 && last.get(key) === plan.fp; k++) plan = compose(spec);
    last.set(key, plan.fp); return plan;
  }

  function play(spec, t = ctx.currentTime) {
    const plan = composeFresh(spec);
    const total = Math.max(0.3, ...plan.parts.map(p => (p.at || 0) + (p.slice ? p.slice.dur : p.decay || p.dur || 0.3)), spec.dur || 0);
    const v = voices ? voices.begin({ t, dur: total + 0.2, prio: plan.prio, level: plan.amp, tag: 'contact:' + spec.kind }) : { out: ctx.createGain() };
    if (!v) return { dropped: true, plan };
    const out = v.out; const pan0 = spec.pan ?? 0; if (Math.abs(pan0) > 0.01) { const pn = ctx.createStereoPanner(); pn.pan.value = Math.max(-1, Math.min(1, pan0)); out.connect(pn).connect(dest); } else out.connect(dest);
    if (send && (spec.send ?? 0.25) > 0) { const sg = ctx.createGain(); sg.gain.value = spec.send ?? 0.25; out.connect(sg).connect(send); }
    const pan = 0;
    let end = t;
    for (const P of plan.parts) {
      const tt = t + (P.at || 0);
      if (P.p === 'slice') {
        if (P.scrape) { end = Math.max(end, scrape(out, P, tt, spec.dur || 0.8, plan, pan)); continue; }
        const e = playSlice(ctx, out, P.bank, P.slice, tt, { gain: P.g, rate: P.rate, lp: P.lp, hp: P.hp, fin: 0.001 });
        end = Math.max(end, e.end);
      } else if (P.p === 'ring') {
        const len = metallic(ctx, out, tt, { f: P.f, ratios: P.ratios && P.ratios.length > 4 && plan.prio <= 1 ? P.ratios.slice(0, 4) : P.ratios, decay: P.decay, gain: P.g * 0.22 }); end = Math.max(end, tt + len);
      } else if (P.p === 'thump') {
        const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(P.f * 1.6, tt); o.frequency.exponentialRampToValueAtTime(P.f * 0.7, tt + P.dur);
        g.gain.setValueAtTime(0.0001, tt); g.gain.linearRampToValueAtTime(P.g * 0.6, tt + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, tt + P.dur); o.connect(g).connect(out); o.start(tt); o.stop(tt + P.dur + 0.02); end = Math.max(end, tt + P.dur);
      } else if (P.p === 'bubble') {
        for (const b of P.bubbles) {
          const bt = t + b.at, o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(b.f, bt); o.frequency.exponentialRampToValueAtTime(b.f * 1.7, bt + b.dur);
          g.gain.setValueAtTime(0.0001, bt); g.gain.linearRampToValueAtTime(0.16 * P.g, bt + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, bt + b.dur * 1.4); o.connect(g).connect(out); o.start(bt); o.stop(bt + b.dur * 1.5 + 0.02); end = Math.max(end, bt + b.dur * 1.5);
        }
      } else if (P.p === 'repeat' && P.of) {
        for (const rb of P.reb) { const e = playSlice(ctx, out, P.of.bank, P.of.slice, t + rb.at, { gain: P.of.g * rb.g * P.g, rate: P.of.rate * rb.rate, lp: P.of.lp * Math.pow(0.8, P.reb.indexOf(rb) + 1), fin: 0.001, pan }); end = Math.max(end, e.end); }
      } else if (P.p === 'swell') {
        const e = playSlice(ctx, out, P.bank, P.slice, Math.max(ctx.currentTime, t - P.lead + 0.05), { gain: P.g * 0.8, rate: P.rate, reverse: true, len: Math.min(P.slice.dur, P.lead + 0.1), fin: P.lead * 0.8, fout: 0.03, lp: 3500, pan }); end = Math.max(end, e.end);
      }
    }
    if (v.end) v.end(end + 0.05);
    return { plan, end, dropped: false };
  }

  // a slow drag: grains of the object's slices on a scan, level following speed. returns end time
  function scrape(out, P, t, dur, plan, pan) {
    const hop = 0.045; let tt = t, cur = 0; const s = P.slice, size = Math.min(s.dur, 0.16);
    while (tt < t + dur) {
      const k = (tt - t) / dur, env = Math.sin(Math.PI * Math.min(1, k * 1.0)) ** 0.6, off = Math.min(s.dur - size, cur); cur = (cur + size * 0.37) % Math.max(0.01, s.dur - size);
      playSlice(ctx, out, P.bank, s, tt, { gain: P.g * 0.55 * env * (0.85 + 0.3 * r()), rate: P.rate * (1 + 0.1 * Math.sin(k * 9)), offset: off, len: size, fin: size * 0.45, fout: size * 0.45, lp: P.lp, pan });
      tt += hop * between(r, 0.8, 1.25);
    }
    return t + dur + size;
  }

  return { compose: composeFresh, play, kinds: () => Object.keys(kinds), materials: () => Object.keys(materials) };
}
