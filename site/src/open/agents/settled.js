// The settled town: the five years the town lives through before the player arrives (together.js townRest), worked out
// once at build time and loaded at start-up instead of run. Nothing here knows what the sim holds: it saves every change
// the run made to the town's own object graph (T, its plan, its people) and puts them back.
//
//   settledBase(T)        number every object reachable from T, in a fixed order (the same code makes the same order)
//   settledSave(T, base)  after the run: what changed, as a file (JSON + one binary block of typed arrays)
//   settledLoad(T, buf)   put the saved changes on a freshly made town; false when the file is not for this town
//
// A new system needs nothing to be saved by hand: whatever it leaves on T or on the plan is carried. State that lives
// in a module (not on T) is not: such a system works it out again on first use, as it did before.
const KINDS = { f32: Float32Array, u8: Uint8Array, u16: Uint16Array, u32: Uint32Array, i32: Int32Array, f64: Float64Array, i8: Int8Array, i16: Int16Array };
const tyOf = a => Object.keys(KINDS).find(k => a.constructor === KINDS[k]);
const kindOf = o => (Array.isArray(o) ? 'a' : o instanceof Map ? 'm' : o instanceof Set ? 's' : ArrayBuffer.isView(o) ? 't' : (() => { const p = Object.getPrototypeOf(o); return p === Object.prototype || p === null ? 'o' : null; })());
const SIG = 7;                          // digits that count: the engines' last-digit noise in a distance is not a different town
const kidsOf = (o, k) => (k === 'a' ? o : k === 'o' ? Object.values(o) : k === 'm' ? [...o.keys(), ...o.values()] : k === 's' ? [...o] : []);

// every object, array, map, set and typed array reachable from the roots, numbered in the order met (an iterative
// walk: keys in the order they were made), with a fingerprint of the shape and the numbers on the way
export function settledBase(...roots) {
  const list = [], ids = new Map(), kinds = [], st = [...roots].reverse(); let h1 = 0x811c9dc5, h2 = 0x1b873593;
  const mix = s => { for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619); h2 = Math.imul(h2 + c, 2246822519) ^ (h2 >>> 13); } };
  while (st.length) {
    const o = st.pop(); if (ids.has(o)) continue;
    const k = kindOf(o); if (!k) continue;
    ids.set(o, list.length); list.push(o); kinds.push(k); mix(k);
    if (k === 'o') mix(Object.keys(o).join(','));
    const kids = kidsOf(o, k);
    if (k === 't') { mix(o.constructor.name + o.length); let a = 0; for (let i = 0; i < o.length; i++) a = (Math.imul(a, 31) + (o[i] * 1000 | 0)) | 0; mix(String(a)); }
    for (let i = kids.length - 1; i >= 0; i--) { const v = kids[i]; if (v && typeof v === 'object') st.push(v); else if (typeof v === 'number') mix(Number.isFinite(v) ? v.toPrecision(SIG) : String(v)); else if (typeof v === 'string') mix(v); }
  }
  return { list, ids, kinds, fp: `${list.length}:${(h1 >>> 0).toString(16)}${(h2 >>> 0).toString(16)}`, copies: null };
}
// a shallow copy of each, kept to find what a run changes (build side only)
export function settledNote(base) {
  base.copies = base.list.map((o, i) => { const k = base.kinds[i]; return k === 'a' ? o.slice() : k === 'o' ? { ...o } : k === 'm' ? new Map(o) : k === 's' ? new Set(o) : o.slice(); });
  return base;
}

export function settledSave(base, stamp, { skipKeys = [], skipObjects = [], post = null } = {}) {
  const noKey = new Set(skipKeys), noObj = new Set(skipObjects.map(o => base.ids.get(o)));   // caches made again on first use, whose class (a spatial hash, a flow field) is not saved
  const { list, ids, kinds, copies } = base, N = [], newId = new Map(), queue = [], blobs = []; let blobAt = 0;
  const blob = a => { const o = blobAt; blobs.push(a); blobAt += (a.byteLength + 7) & ~7; return o; };
  const enc = (v, where) => {
    if (v === null || typeof v === 'string' || typeof v === 'boolean') return v;
    if (typeof v === 'number') return Number.isFinite(v) ? v : { x: Number.isNaN(v) ? 'nan' : v > 0 ? 'inf' : '-inf' };
    if (v === undefined) return { u: 1 };
    if (typeof v !== 'object') throw new Error(`settled: cannot save a ${typeof v} at ${where}`);
    if (ids.has(v)) return { r: ids.get(v) };
    if (newId.has(v)) return { n: newId.get(v) };
    const k = kindOf(v); if (!k) throw new Error(`settled: cannot save a ${v.constructor?.name} at ${where}`);
    const i = N.length; newId.set(v, i); N.push(null); queue.push([i, v, k, where]); return { n: i };
  };
  const fill = () => {
    while (queue.length) {
      const [i, v, k, where] = queue.shift();
      if (k === 't') N[i] = { k: 't', ty: tyOf(v) || (() => { throw new Error(`settled: typed array ${v.constructor.name} at ${where}`); })(), o: blob(v), n: v.length };
      else if (k === 'a' && v.length >= 16 && v.every(x => typeof x === 'number' && Number.isFinite(x))) N[i] = { k: 'f', o: blob(Float64Array.from(v)), n: v.length };
      else if (k === 'a') N[i] = { k: 'a', v: v.map((x, j) => enc(x, `${where}[${j}]`)) };
      else if (k === 'o') { const o = {}; for (const key of Object.keys(v)) if (!noKey.has(key)) o[key] = enc(v[key], `${where}.${key}`); N[i] = { k: 'o', v: o }; }
      else if (k === 'm') N[i] = { k: 'm', v: [...v].map(([a, b]) => [enc(a, `${where}.key`), enc(b, `${where}.${String(a)}`)]) };
      else N[i] = { k: 's', v: [...v].map(x => enc(x, `${where}.set`)) };
    }
  };
  // what each numbered object differs by now, from its copy
  const patches = [];
  list.forEach((o, i) => {
    if (noObj.has(i)) return;
    const k = kinds[i], c = copies[i], p = { r: i };
    const where = `#${i}`;
    if (k === 'o') {
      const set = {}, del = []; let any = false;
      for (const key of Object.keys(o)) if (!noKey.has(key) && (!(key in c) || c[key] !== o[key])) { set[key] = enc(o[key], `${where}.${key}`); any = true; }
      for (const key of Object.keys(c)) if (!(key in o)) { del.push(key); any = true; }
      if (any) patches.push({ ...p, k, set, del });
    } else if (k === 'a') {
      const set = []; let any = o.length !== c.length;
      for (let j = 0; j < o.length; j++) if (j >= c.length || c[j] !== o[j]) { set.push([j, enc(o[j], `${where}[${j}]`)]); any = true; }
      if (any) patches.push({ ...p, k, len: o.length, set });
    } else if (k === 'm') {
      const set = [], del = []; let any = false;
      for (const [a, b] of o) if (!c.has(a) || c.get(a) !== b) { set.push([enc(a, `${where}.key`), enc(b, `${where}.${String(a)}`)]); any = true; }
      for (const a of c.keys()) if (!o.has(a)) { del.push(enc(a, `${where}.key`)); any = true; }
      if (any) patches.push({ ...p, k, set, del });
    } else if (k === 's') {
      const add = [], del = [];
      for (const a of o) if (!c.has(a)) add.push(enc(a, `${where}.set`));
      for (const a of c) if (!o.has(a)) del.push(enc(a, `${where}.set`));
      if (add.length || del.length) patches.push({ ...p, k, add, del });
    } else if (k === 't') {
      for (let j = 0; j < o.length; j++) if (o[j] !== c[j]) throw new Error(`settled: a typed array that was there before was changed (#${i})`);
    }
  });
  fill();
  const head = new TextEncoder().encode(JSON.stringify({ v: 1, stamp, fp: base.fp, post, patches, N }));
  const pad = (4 + head.length + 7) & ~7, out = new Uint8Array(pad + blobAt), dv = new DataView(out.buffer);
  dv.setUint32(0, head.length); out.set(head, 4);
  let at = pad; for (const a of blobs) { out.set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength), at); at += (a.byteLength + 7) & ~7; }
  return out;
}

// put the file's changes on this town: false (nothing touched) when the stamp or the shape of the town differs
export function settledLoad(base, buf, stamp) {
  const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf), dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), hl = dv.getUint32(0);
  const head = JSON.parse(new TextDecoder().decode(u8.subarray(4, 4 + hl))), data = (4 + hl + 7) & ~7;
  if (head.v !== 1 || head.stamp !== stamp || head.fp !== base.fp) { settledLoad.why = head.stamp !== stamp ? `sources or sliders differ (${head.stamp} against ${stamp})` : `the town differs (${head.fp} against ${base.fp})`; return false; }
  const shells = head.N.map(e => (e.k === 'o' ? {} : e.k === 'a' ? [] : e.k === 'm' ? new Map() : e.k === 's' ? new Set() : e.k === 't' ? new KINDS[e.ty](u8.buffer.slice(u8.byteOffset + data + e.o, u8.byteOffset + data + e.o + e.n * KINDS[e.ty].BYTES_PER_ELEMENT)) : Array.from(new Float64Array(u8.buffer.slice(u8.byteOffset + data + e.o, u8.byteOffset + data + e.o + e.n * 8)))));
  const dec = v => {
    if (v === null || typeof v !== 'object') return v;
    if ('r' in v) return base.list[v.r];
    if ('n' in v) return shells[v.n];
    if ('u' in v) return undefined;
    return v.x === 'nan' ? NaN : v.x === 'inf' ? Infinity : -Infinity;
  };
  head.N.forEach((e, i) => {
    const s = shells[i];
    if (e.k === 'o') for (const key in e.v) s[key] = dec(e.v[key]);
    else if (e.k === 'a') for (const x of e.v) s.push(dec(x));
    else if (e.k === 'm') for (const [a, b] of e.v) s.set(dec(a), dec(b));
    else if (e.k === 's') for (const x of e.v) s.add(dec(x));
  });
  for (const p of head.patches) {
    const o = base.list[p.r];
    if (p.k === 'o') { for (const key in p.set) o[key] = dec(p.set[key]); for (const key of p.del) delete o[key]; }
    else if (p.k === 'a') { o.length = p.len; for (const [j, x] of p.set) o[j] = dec(x); }
    else if (p.k === 'm') { for (const [a, b] of p.set) o.set(dec(a), dec(b)); for (const a of p.del) o.delete(dec(a)); }
    else { for (const a of p.add) o.add(dec(a)); for (const a of p.del) o.delete(dec(a)); }
  }
  return true;
}
