// Adapter between the open world's audio.js and the resampling sound language (src/sound/, SOUND_BENCHMARK.md).
// audio.js calls attachResample() once the context exists and then: rsm.tick(s) every frame, rsm.step(s) for a footstep,
// rsm.fx(name, s0) for a door / landing / splash. Each returns false when the language does not handle it, so the game's own
// sound carries on. Everything is behind URL switches (?snd=0 all off; ?grain=0 ?contact=0 ?weather=0 ?tod=0 ?verb=0 ?mix=0).
// Sounds and kernels: Infinite, by Naman Soni (n1m21n), https://infinitedevices.org
import { makeSoundLanguage } from '../sound/lang.js';
import { parseFlags } from '../sound/flags.js';
import { recipeFor } from '../sound/recipes.js';

const SURF = { floor: 'wood', pave: 'stone', stone: 'stone', tile: 'tile', wood: 'wood', grass: 'grass', sand: 'sand', water: 'water', concrete: 'concrete', gravel: 'gravel', soil: 'grass' };

export function attachResample({ ctx, out, roomIn, search = location.search, onLegacyScale = () => {} }) {
  const flags = parseFlags(search); if (!flags.any) return null;
  const snd = makeSoundLanguage(ctx, out, { flags, send: roomIn });
  snd.load('contact'); snd.load('steps'); if (flags.gen) snd.load('gen'); if (flags.weather) snd.load('weather');
  let key = null;
  const ready = () => !!(snd.banks.contact && snd.banks.steps);
  // which recipe the listener is in: a kit room (space or kind), a shop, a home, or the open air by what is nearest
  function placeOf(s) {
    const ac = s.acoustic; if (ac) { for (const k of [`space_${ac.space}`, `space_${ac.kind}`]) if (ac && recipeFor(k)) return k; }
    if (s.shop && recipeFor('shop_' + s.shop)) return 'shop_' + s.shop;
    if (s.inside) return 'home';
    const n = s.near || {};
    if (n.sea > 0.5) return s.zone === 'sea' ? 'sea' : 'beach';
    if (n.jungle > 0.5) return 'jungle';
    if (s.zone === 'country') return 'country';
    return s.street === 'alley' ? 'gali' : (s.street || 'lane');
  }
  return {
    snd, flags,
    tick(s) {
      if (!flags.grain && !flags.weather) return;
      const k = placeOf(s);
      if (flags.grain && k !== key) { key = k; snd.setPlace(k).then(b => onLegacyScale(b ? 0.3 : 1)); }
      snd.setHour(s.hour ?? 12);
      if (flags.weather) { const rain = s.rain || 0, k = s.shelter ?? (s.inside ? 1 : 0), open = Math.min(1, 0.18 + (s.speed ? Math.min(0.3, Math.abs(s.speed) * 0.03) : 0) + rain * 0.5 + ((s.near && s.near.sea) || 0) * 0.35); snd.weather.set({ rain: rain * (1 - 0.8 * k), wind: open * (1 - k) + 0.05 * k, storm: rain > 0.7 ? (rain - 0.7) * 3 * (1 - k) : 0, roof: k }); }   // walls keep the weather out by their share (audio.js shelter); a roof still patters
      snd.tick(ctx.currentTime);
    },
    // one footstep of the hero: heel and toe on the surface he is on, weight 75 kg, speed from the walk
    step(s) {
      if (!flags.contact || !ready()) return false;
      const surf = SURF[s.surface === 'floor' ? (s.shop ? 'tile' : 'wood') : s.surface] || 'stone';
      snd.contact({ kind: 'step', mat: 'skin', surf, mass: 75, speed: Math.max(0.6, Math.min(4, 0.7 + Math.abs(s.speed || 1.4) * 0.5)), pan: (Math.random() - 0.5) * 0.12, send: 0.3 });
      return true;
    },
    fx(n, s0 = {}) {
      if (!flags.contact || !ready()) return false;
      if (n === 'door') { snd.contact({ kind: 'latch', mat: 'metal', mass: 0.3, speed: 0.8, send: 0.4 }); snd.contact({ kind: 'door', mat: 'wood', surf: 'wood', mass: 22, speed: 1.0, t: ctx.currentTime + 0.5, send: 0.45 }); return true; }
      if (n === 'land') { snd.contact({ kind: 'step', mat: 'skin', surf: SURF[s0.surface] || 'stone', mass: 75, speed: 3.2, send: 0.3 }); return true; }
      if (n === 'splash') { snd.contact({ kind: 'splash', mat: 'water', surf: 'water', mass: 8, speed: 2, send: 0.2 }); return true; }
      if (n === 'stairs') { for (let k = 0; k < 4; k++) snd.contact({ kind: 'step', mat: 'skin', surf: SURF[s0.surface] || 'concrete', mass: 75, speed: 1.4, t: ctx.currentTime + k * 0.17, send: 0.4 }); return true; }
      return false;
    },
    stats: () => snd.stats(),
  };
}
