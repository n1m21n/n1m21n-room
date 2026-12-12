// The sound language: one object the game (or a test) holds. It owns the banks, the voice limit, the master chain, the
// place's bed, the contact engine and the weather, and is driven by tick(t) with the context time.
//   const snd = makeSoundLanguage(ctx, dest, { flags: parseFlags(location.search), send: spatial.roomIn });
//   await snd.setPlace('space_ward'); snd.setHour(21); snd.weather.set({ wind: .3, rain: .6 });
//   snd.contact({ kind: 'set_down', mat: 'glass', surf: 'wood', mass: .2, speed: .6 });   // each call is a new variation
//   every frame or every 100 ms: snd.tick(ctx.currentTime)
// Every part sits behind a URL switch (flags.js); with a switch off that part is silent and the game's own sound carries on.
// Sounds, ring models, wind and room tones: Infinite, by Naman Soni (n1m21n), https://infinitedevices.org
import { rng } from './rng.js';
import { loadBank, BASE } from './bank.js';
import { makeMaster, makeVoices } from './voices.js';
import { makeBed } from './beds.js';
import { makeContact } from './contact.js';
import { makeWeather } from './weather.js';
import { RECIPES, recipeFor } from './recipes.js';
import { LEVELS } from './levels.js';
import { parseFlags } from './flags.js';
import { makeGenBank } from './infinite/genbank.js';
import { infLayers } from './infinite/beds.js';

// how far the weather is set back from the street, the voices and the music it shares the mix with (a gain; measured by tests/play/player-walk.mjs: heavy rain adds a few dB to the dry street, not ten)
export const WEATHER_UNDER = 0.3;

export function makeSoundLanguage(ctx, dest, { flags = parseFlags(''), base = BASE, send = null, banks = {}, hour = 12, fetcher = fetch, recipes = RECIPES, kinds = undefined, materials = undefined } = {}) {
  const r = rng(flags.seed || 1);
  const master = makeMaster(ctx, dest, { on: flags.mix });
  const voices = makeVoices(ctx, master.input, { max: flags.voices });
  const bus = master.input;
  let H = hour, bed = null, bedKey = null, placeSeq = 0, last = 0;
  const loading = new Map();
  const load = name => banks[name] ? Promise.resolve(banks[name]) : loading.get(name) || (loading.set(name, loadBank(ctx, name, base, fetcher).then(b => (banks[name] = b))), loading.get(name));
  const contact = flags.contact ? makeContact(ctx, bus, banks, { r, voices, gen: flags.gen, send: flags.verb ? send : null, ...(kinds ? { kinds } : {}), ...(materials ? { materials } : {}) }) : null;
  // the weather sits under the world: wind, rain and thunder are made at their own scale, then set back by WEATHER_UNDER
  const wbus = ctx.createGain(); wbus.gain.value = WEATHER_UNDER; wbus.connect(bus);
  const weather = flags.weather ? makeWeather(ctx, wbus, banks, { r, voices, hour, send }) : null;
  const off = { set() {}, tick() {}, params: {}, setHour() {}, stats() { return {}; } };

  return {
    flags, banks, voices, master, recipes, ctx,
    out: bus,
    load,
    // the place the listener is in: a key of recipes.js (places.json names; *_night maps to the same recipe at night)
    async setPlace(key, t = ctx.currentTime) {
      if (!flags.grain) return null;
      let rec = recipeFor(key, recipes); if (!rec) return null;
      const seq = ++placeSeq; await Promise.all((rec.banks || []).map(load));
      if (seq !== placeSeq) return null;
      // Infinite's generated ambient under the place: a bank made from the generator for this place and seed (same seed, same bank)
      if (flags.inf) {
        const x = rec.inf || infLayers(rec.key || key);
        const hash = [...(rec.key || key)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
        banks.inf = makeGenBank(ctx, x.channels, ((flags.seed || 1) * 977 + hash) >>> 0);
        rec = { ...rec, layers: [...rec.layers, ...x.layers] };
      }
      if (bed) bed.stop(t);
      bed = makeBed(ctx, bus, banks, rec, { r: rng((flags.seed || 1) * 31 + key.length), voices, hour: H, t0: t, seed: (flags.seed || 1) + key.length * 13, level: (rec.level ?? 1) * (LEVELS[rec.key] ?? 0.35) });
      bedKey = key; return bed;
    },
    setHour(h) { H = h; if (flags.tod) { bed && bed.setHour(h); weather && weather.setHour(h); } else { bed && bed.setHour(13); } },
    get hour() { return H; },
    contact: spec => contact ? contact.play(spec, spec.t ?? ctx.currentTime) : { dropped: true, off: true },
    compose: spec => contact && contact.compose(spec),
    contactKinds: () => contact ? contact.kinds() : [],
    weather: weather || off,
    tick(t = ctx.currentTime) { if (bed) bed.tick(t); if (weather) weather.tick(t); last = t; },
    get place() { return bedKey; },
    stats() { return { voices: voices.stats(), bed: bed ? bed.stats() : null, weather: weather ? weather.stats() : null, place: bedKey, banks: Object.keys(banks) }; },
    get bed() { return bed; },
  };
}
