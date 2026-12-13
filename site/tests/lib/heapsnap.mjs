// A V8 heap snapshot read in a stream (a game's snapshot is 600 MB or more: past the longest string node can make, so
// JSON.parse of the whole file fails). Returns { meta, nodes (Uint32Array), edges (Uint32Array), strings }.
import fs from 'node:fs';

export function readSnapshot(file) {
  const fd = fs.openSync(file, 'r'), CH = 1 << 24, buf = Buffer.alloc(CH);
  const head = Buffer.alloc(1 << 20); const hn = fs.readSync(fd, head, 0, head.length, 0), hs = head.toString('latin1', 0, hn);
  // the "snapshot" object (meta, node and edge counts) by its braces
  const s0 = hs.indexOf('{', hs.indexOf('"snapshot"')); let d = 0, s1 = s0;
  for (; s1 < hs.length; s1++) { const c = hs[s1]; if (c === '{') d++; else if (c === '}' && --d === 0) break; }
  const snap = JSON.parse(hs.slice(s0, s1 + 1)), meta = snap.meta;
  const nodes = new Uint32Array(snap.node_count * meta.node_fields.length), edges = new Uint32Array(snap.edge_count * meta.edge_fields.length), strings = [];
  // states: 0 look for a key, 1 in a number array, 2 in the strings array (between strings), 3 in a string
  let state = 0, key = '', target = null, ti = 0, num = 0, has = false, esc = false, parts = [], tail = '';
  const keyAt = { '"nodes":[': 'nodes', '"edges":[': 'edges', '"strings":[': 'strings' };
  let pos = 0;
  for (;;) {
    const n = fs.readSync(fd, buf, 0, CH, pos); if (!n) break; pos += n;
    let i = 0, strStart = 0;
    while (i < n) {
      if (state === 0) {                                   // find the next array we want, by a short window of text
        const c = String.fromCharCode(buf[i++]); tail = (tail + c).slice(-12);
        for (const k in keyAt) if (tail.endsWith(k)) { key = keyAt[k]; if (key === 'strings') state = 2; else { state = 1; target = key === 'nodes' ? nodes : edges; ti = 0; num = 0; has = false; } tail = ''; }
      } else if (state === 1) {
        const b = buf[i++];
        if (b >= 48 && b <= 57) { num = num * 10 + (b - 48); has = true; }
        else if (b === 44 || b === 93) { if (has && ti < target.length) target[ti++] = num; num = 0; has = false; if (b === 93) state = 0; }
      } else if (state === 2) {
        const b = buf[i++];
        if (b === 34) { state = 3; parts = []; esc = false; strStart = i; }
        else if (b === 93) { fs.closeSync(fd); return { meta, nodes, edges, strings }; }
      } else {                                             // in a string: to its closing quote, escapes kept for JSON.parse
        const b = buf[i++];
        if (esc) { esc = false; continue; }
        if (b === 92) { esc = true; continue; }
        if (b === 34) { parts.push(buf.subarray(strStart, i - 1)); const raw = Buffer.concat(parts).toString('utf8'); strings.push(raw.includes('\\') ? JSON.parse('"' + raw + '"') : raw); parts = []; state = 2; }
      }
    }
    if (state === 3) { parts.push(Buffer.from(buf.subarray(strStart, n))); }
  }
  fs.closeSync(fd); return { meta, nodes, edges, strings };
}

// the backing stores of 64 KB or more (array buffer data, external strings), summed by the chain of objects that holds
// each: for every node its first strong retainer, then up `depth` levels
export function backingByHolder(S, { min = 65536, depth = 9, top = 30 } = {}) {
  const M = S.meta, NF = M.node_fields.length, EF = M.edge_fields.length, N = S.nodes, E = S.edges, STR = S.strings;
  const nT = M.node_fields.indexOf('type'), nN = M.node_fields.indexOf('name'), nS = M.node_fields.indexOf('self_size'), nE = M.node_fields.indexOf('edge_count');
  const eT = M.edge_fields.indexOf('type'), eN = M.edge_fields.indexOf('name_or_index'), eTo = M.edge_fields.indexOf('to_node');
  const NT = M.node_types[0], ET = M.edge_types[0], count = N.length / NF;
  const first = new Uint32Array(count + 1); for (let i = 0, e = 0; i < count; i++) { first[i] = e; e += N[i * NF + nE] * EF; } first[count] = E.length;
  // each node's retainer: a named one first (a property, a closure's variable, an array slot), V8's own links last (a
  // first-found hidden link chained typed arrays to each other and named no owner)
  const RANK = { property: 4, context: 4, element: 3, internal: 2, hidden: 1 }, rank = new Uint8Array(count);
  // a child's link back to its parent names no owner: the chain went group -> child.parent -> group and stopped there
  const BACK = new Set(['parent', '__proto__', 'constructor']);
  const ret = new Int32Array(count).fill(-1), retE = new Int32Array(count).fill(-1);
  for (let i = 0; i < count; i++) for (let e = first[i]; e < first[i + 1]; e += EF) { const r = RANK[ET[E[e + eT]]] || 0; if (!r || (ET[E[e + eT]] === 'property' && BACK.has(STR[E[e + eN]]))) continue; const to = E[e + eTo] / NF; if (r > rank[to]) { rank[to] = r; ret[to] = i; retE[to] = e; } }
  // where that runs out (a group held only through a child's link back to it: something holds one of its descendants), the
  // shortest path from the roots goes on: breadth first from the root over every strong link, parent links included
  const pre = new Int32Array(count).fill(-1), preE = new Int32Array(count).fill(-1), q = new Int32Array(count); let qh = 0, qt = 0;
  q[qt++] = 0; pre[0] = 0;
  while (qh < qt) { const i = q[qh++]; for (let e = first[i]; e < first[i + 1]; e += EF) { if (ET[E[e + eT]] === 'weak') continue; const to = E[e + eTo] / NF; if (pre[to] >= 0) continue; pre[to] = i; preE[to] = e; q[qt++] = to; } }
  const label = i => { const t = NT[N[i * NF + nT]], nm = STR[N[i * NF + nN]] || ''; return t === 'object' || t === 'closure' || t === 'native' ? nm.slice(0, 40).replace(/@\d+/g, '@') : t; };
  const edgeName = e => { const t = ET[E[e + eT]], v = E[e + eN]; return t === 'element' ? '[]' : t === 'hidden' ? `[${v}]` : String(STR[v] ?? v).slice(0, 30).replace(/\d+/g, '#'); };
  const by = new Map(), kinds = new Map(); let total = 0;
  for (let i = 0; i < count; i++) {
    const sz = N[i * NF + nS]; if (sz < min) continue;
    const t = NT[N[i * NF + nT]], nm = STR[N[i * NF + nN]] || '';
    const kk = `${t} ${nm.slice(0, 40)}`; const ke = kinds.get(kk) || [0, 0]; ke[0]++; ke[1] += sz; kinds.set(kk, ke);
    if (!(t === 'native' || /ArrayBuffer|backing|string/i.test(nm) || t === 'string' || t === 'concatenated string')) continue;
    total += sz; const chain = []; let k = i;
    const seen = new Set([k]);
    let bfs = false;
    for (let dd = 0; dd < depth + 8; dd++) {
      if (!bfs && (ret[k] < 0 || seen.has(ret[k]))) { bfs = true; if (pre[k] >= 0 && pre[k] !== k && !seen.has(pre[k])) chain.push('^'); }   // from here: the shortest path from the roots
      const up = bfs ? pre[k] : ret[k], ue = bfs ? preE[k] : retE[k]; if (up < 0 || up === k || seen.has(up) || (!bfs && dd >= depth)) break;
      const l = `${label(up)}.${edgeName(ue)}`; if (chain.at(-1) !== l) chain.push(l); else dd--; k = up; seen.add(k); if (seen.size > 400) break;
    }
    const key = `${t}:${nm.slice(0, 30)} <- ${chain.join(' <- ')}`; const e = by.get(key) || [0, 0]; e[0]++; e[1] += sz; by.set(key, e);
  }
  const fmt = m => [...m].sort((a, b) => b[1][1] - a[1][1]).slice(0, top).map(([k, [c, b]]) => `${(b / 1e6).toFixed(1).padStart(7)} MB ${String(c).padStart(5)}x  ${k}`);
  return { total, count, holders: fmt(by), kinds: fmt(kinds) };
}
