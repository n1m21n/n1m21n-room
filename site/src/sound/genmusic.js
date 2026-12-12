// Original music for the town's radio and its shops, made offline by Infinite's Generate Samples engine
// (tools/infinite/render_music.cjs; its Piano part is the PianoNode physical model the piano demo streams). Files are streamed through a
// media element, never decoded whole, so a track costs a few hundred KB of memory instead of 30 MB.
//   list.json   [{ id, kind: 'radio' | 'shop', shop, title, mood, file, dur, bytes, lufs, peak, ... }]
//   radio       every radio track in order, a GAP of quiet between them, synced to the wall clock (like cafe-music.js)
//   shop        one track per shop kind, looped on the wall clock; heard inside that kind of shop
// Infinite, by Naman Soni (n1m21n), https://infinitedevices.org
export const GAP = 6, LIST = '/media/gen/music/list.json';

export async function loadList(fetcher = fetch, url = LIST) {
  try { const r = await fetcher(url); if (!r.ok) return []; const j = await r.json(); return Array.isArray(j) ? j.filter(t => t && t.file && t.dur > 1) : []; } catch { return []; }
}

// the radio's order for a day: the same for everyone on that day, a different rotation the next (a seeded rotation, no random)
export function radioOrder(list, day = 0) {
  const radio = list.filter(t => t.kind === 'radio'); if (!radio.length) return [];
  const k = ((day % radio.length) + radio.length) % radio.length;
  return radio.slice(k).concat(radio.slice(0, k));
}
// where the programme is at wall-clock ms: { track, pos } or null (inside the gap)
export function whereRadio(order, ms = Date.now()) {
  const total = order.reduce((a, t) => a + t.dur + GAP, 0); if (!total) return null;
  let x = (ms / 1000) % total;
  for (const t of order) { if (x < t.dur) return { track: t, pos: x }; x -= t.dur + GAP; }
  return null;
}
export const whereShop = (track, ms = Date.now()) => ({ track, pos: ((ms / 1000) % track.dur + track.dur) % track.dur });
export const shopTrack = (list, kind) => list.find(t => t.kind === 'shop' && t.shop === kind) || null;

// a media element routed into the graph; play(track, pos) starts it at pos and keeps it within `drift` s of the wall clock
export function makeElementPlayer(ctx, dest, { drift = 0.8, make = () => new Audio() } = {}) {
  let el = null, src = null, cur = null; const gain = ctx.createGain(); gain.gain.value = 0; gain.connect(dest);
  const ensure = () => { if (el) return; el = make(); el.preload = 'auto'; el.crossOrigin = 'anonymous'; src = ctx.createMediaElementSource(el); src.connect(gain); };
  return {
    gain,
    play(track, pos) {
      ensure();
      if (cur !== track.file) { cur = track.file; el.src = track.file; el.currentTime = Math.min(pos, track.dur - 0.1); el.play().catch(() => {}); return; }
      if (el.paused) el.play().catch(() => {});
      else if (Math.abs(el.currentTime - pos) > drift && pos < track.dur - 0.5) el.currentTime = pos;
    },
    stop() { if (el && !el.paused) el.pause(); cur = null; },
    get playing() { return !!el && !el.paused; },
    get title() { return cur; },
  };
}
// the in-store system: crossfades between shop kinds, silent outside. set(kind | null, level) each frame.
export function makeShopMusic(ctx, dest, list, { player = null } = {}) {
  const p = player || makeElementPlayer(ctx, dest); let kind = null;
  return {
    player: p, get kind() { return kind; },
    set(k, level = 0.5, ms = Date.now()) {
      const tr = k ? shopTrack(list, k) : null;
      if (!tr) { if (kind) { kind = null; p.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.4); setTimeout(() => !kind && p.stop(), 2500); } return false; }
      kind = k; const w = whereShop(tr, ms); p.play(tr, w.pos); p.gain.gain.setTargetAtTime(level, ctx.currentTime, 0.5); return true;
    },
  };
}
