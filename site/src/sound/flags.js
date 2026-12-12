// URL switches for each part of the resampling engine. A switch is ?name=0 (off) or ?name=1 (on); ?snd=0 turns all of them
// off and the game falls back to the sounds it had. Defaults are on. ?voices=N sets the voice limit.
//   grain    granular beds and the per-room textures      contact  contact sounds built from slices (steps, doors, objects, water)
//   weather  procedural wind, rain and thunder            tod      time-of-day variation of every bed
//   verb     slice delays and room sends on one-shots     mix      the master limiter (off only for measuring)
export const FEATURES = ['grain', 'contact', 'weather', 'tod', 'verb', 'mix', 'inf', 'gen', 'genmusic'];
//   genmusic original radio and shop music (Infinite's generator, sound/genmusic.js)
//   inf      Infinite's generated ambient channels under every place      gen      Infinite-generated hits in the contact sounds
export function parseFlags(search = '') {
  const q = new URLSearchParams(search), all = q.get('snd') === '0' || q.get('fx') === 'off' ? false : true, out = {};   // ?fx=off is ?snd=0
  for (const f of FEATURES) { const v = q.get(f); out[f] = v === '0' ? false : v === '1' ? true : all; }
  out.voices = Math.max(4, Math.min(128, +q.get('voices') || 40));
  out.seed = +q.get('sndseed') || 1;
  out.any = FEATURES.some(f => out[f]);
  return out;
}
