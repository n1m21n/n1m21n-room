// External World Exteroception: Multi-Day Weather Fronts, Calendar & Macro World Events.
// Pure environmental perturbations (no scripted actions):
//   - Multi-day synoptic weather arcs (rainStreak, sunBreak after storms)
//   - Weekday / weekend calendar
//   - Rare deterministic external world events (street_festival, heavy_monsoon, power_flicker, quiet_holiday, heatwave)
import { clamp } from './rng.js';

export const WEATHER_KINDS = ['clear', 'breezy', 'overcast', 'rain', 'storm'];

const WORLD_EVENTS = [
  { id: 'street_festival', calmDelta: -0.05, socialPull: 0.25, outdoorPull: 0.22, cozyPull: 0,    note: 'distant music and crowd hum from the street' },
  { id: 'heavy_monsoon',   calmDelta: -0.06, socialPull: -0.08, outdoorPull: -0.35, cozyPull: 0.30, note: 'heavy rain drumming nonstop on the roof' },
  { id: 'power_flicker',   calmDelta: -0.10, socialPull: 0.08, outdoorPull: 0.06,  cozyPull: 0.05, note: 'lights flickered earlier — city grid feels shaky' },
  { id: 'quiet_holiday',   calmDelta:  0.12, socialPull: 0.05, outdoorPull: 0.15,  cozyPull: 0.10, note: 'whole neighborhood is unusually quiet today' },
  { id: 'heatwave',        calmDelta: -0.08, socialPull: -0.05, outdoorPull: -0.22, cozyPull: 0.05, note: 'heavy stillness and heat sitting over the city' },
];

function hashDay(seed, day) {
  let x = (seed * 374761393 + day * 668265263) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

export function makeWeather({ seed = 2026, society = null } = {}) {
  // with a society, the season's wetness and its disasters lean the sky: a wet-season day rains more, a cyclone storms
  const soc = day => { if (!society) return null; const s = society.at(day * 1440); return s.climate; };
  function rawKind(day, block) {
    const c = soc(day);
    if (c?.disaster && (c.disaster.kind === 'cyclone' || c.disaster.kind === 'flood')) return 'storm';
    // 2-day synoptic front + daily shift + 6-hour micro-variation -> realistic multi-day weather arcs
    const uFront = hashDay(seed + 13, Math.floor(day / 2));
    const uDay = hashDay(seed, day);
    const uBlock = hashDay(seed + 97, block);
    const u = 0.42 * uFront + 0.35 * uDay + 0.23 * uBlock + (c ? 0.55 * (c.wet - 0.3) - 0.25 * c.drought : 0);
    if (u > 0.84) return 'storm';
    if (u > 0.66) return 'rain';
    if (u > 0.46) return 'overcast';
    if (u > 0.26) return 'breezy';
    return 'clear';
  }

  function isDayRain(day) {
    const k = rawKind(day, day * 4 + 2);
    return k === 'rain' || k === 'storm';
  }

  function at(tMin = 0) {
    const day = Math.floor(tMin / 1440);
    const hour = (((tMin % 1440) + 1440) % 1440) / 60;
    const dow = (day + 6) % 7; // Epoch 2026-10-17 was Saturday (6)
    const isWeekend = dow === 0 || dow === 6;

    const block = Math.floor(tMin / 360);
    const kind = rawKind(day, block);
    const isRain = kind === 'rain' || kind === 'storm';
    const isClear = kind === 'clear' || kind === 'breezy';

    // Multi-day rain streak & post-storm sun break (cabin-fever release)
    let rainStreak = isRain ? 1 : 0;
    let prevRainDays = 0;
    for (let k = 1; k <= 4; k++) {
      if (isDayRain(day - k)) prevRainDays++;
      else break;
    }
    if (isRain) rainStreak = prevRainDays + 1;
    const sunBreak = isClear && prevRainDays >= 1;

    // Rare deterministic external world event (~14% of days)
    const uEv = hashDay(seed + 311, day);
    let worldEvent = null;
    if (uEv > 0.86) {
      const idx = Math.floor(hashDay(seed + 577, day) * WORLD_EVENTS.length);
      const ev = WORLD_EVENTS[idx];
      // Only fire heavy_monsoon if it's actually overcast/rainy; otherwise pick quiet_holiday
      worldEvent = (ev.id === 'heavy_monsoon' && isClear) ? WORLD_EVENTS[3] : ev;
    }
    { const c = soc(day); if (c?.disaster?.kind === 'heatwave') worldEvent = WORLD_EVENTS[4]; }

    const temp = clamp(
      0.50 + 0.28 * Math.sin(((hour - 9) / 24) * Math.PI * 2) - (isRain ? 0.14 : 0) + (worldEvent?.id === 'heatwave' ? 0.18 : 0),
      0.05, 0.95
    );

    const cabinFever = clamp((rainStreak >= 2 ? 0.22 * (rainStreak - 1) : 0) + (sunBreak ? 0.35 : 0), 0, 0.85);
    const cozyPull = clamp((isRain ? 0.35 : kind === 'overcast' ? 0.12 : 0) + (worldEvent?.cozyPull || 0), 0, 0.7);
    const outdoorPull = clamp((isClear ? 0.28 : isRain ? -0.25 : 0) + (sunBreak ? 0.25 : 0) + (worldEvent?.outdoorPull || 0), -0.6, 0.7);

    return {
      day,
      dow,
      isWeekend,
      kind,
      isRain,
      isClear,
      rainStreak,
      sunBreak,
      cabinFever: +cabinFever.toFixed(2),
      worldEvent,
      temp: +temp.toFixed(2),
      cozyPull: +cozyPull.toFixed(2),
      outdoorPull: +outdoorPull.toFixed(2),
      calmDelta: worldEvent?.calmDelta || 0,
      socialPull: worldEvent?.socialPull || 0,
    };
  }

  function contextVec(tMin = 0) {
    const w = at(tMin);
    return [
      w.isRain ? 1 : -1,
      w.isClear ? 1 : -1,
      w.isWeekend ? 1 : -1,
      w.temp * 2 - 1,
    ];
  }

  return { at, contextVec };
}
