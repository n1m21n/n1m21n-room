// ATMOSPHERE: the sun, moon, sky, weather and the numbers the renderer reads (LOOK_BENCHMARK.md, sections A and C).
// Pure functions first (no GL, unit-tested by tests/look.mjs), then makeAtmosphere() which eases the state and writes the
// shared shader uniforms. Nothing here touches building, animation or the sim: weather is read from the sim, never written.
//
// World compass: north = -z (the window wall), east = +x (the right), south = +z (the open front, where the camera is),
// west = -x. The sun's arc (from the south in Delhi) therefore stays in the open front: morning from the right, noon over
// the camera, evening from the left, so the room is always lit from where it can be seen.
const D2R = Math.PI / 180, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mixv = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));

// ---------- switches: ?fx=off | ?fx=-bloom,-ao | ?fx=off,+shadow
export const FX_NAMES = ['sky', 'shadow', 'ao', 'fog', 'weather', 'exposure', 'grade', 'bloom', 'vignette', 'sun', 'winlight', 'refl', 'mat', 'glass', 'cull'];
export function parseFx(q = '') {
  const fx = Object.fromEntries(FX_NAMES.map(n => [n, true]));
  const m = /[?&]?fx=([^&]*)/.exec(q); if (!m) return fx;
  const v = decodeURIComponent(m[1].replace(/\+/g, '%2B'));                  // a '+' in a URL is a space to URLSearchParams: here it means "add"
  for (const tok of v.split(',').map(s => s.trim()).filter(Boolean)) {
    if (tok === 'off' || tok === '0') FX_NAMES.forEach(n => { fx[n] = n === 'cull'; });
    else if (tok === 'on') FX_NAMES.forEach(n => { fx[n] = true; });
    else if (tok[0] === '-') fx[tok.slice(1)] = false;
    else if (tok[0] === '+') fx[tok.slice(1)] = true;
  }
  return fx;
}

// ---------- the sun
export const DELHI = { lat: 28.61, lon: 77.21, tzLon: 82.5 };     // IST is the 82.5 E meridian; solar noon in Delhi is ~21 min later
export function dayOfYear(date) { const y = date.getUTCFullYear(); return Math.floor((Date.UTC(y, date.getUTCMonth(), date.getUTCDate()) - Date.UTC(y, 0, 0)) / 864e5); }
// hour: IST decimal hours. Returns the sun's elevation + azimuth (from north, clockwise), in radians, and the declination.
export function solar(hour, doy, { lat, lon, tzLon } = DELHI) {
  const g = 2 * Math.PI / 365 * (doy - 1 + (hour - 12) / 24);
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const eqt = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));   // minutes
  const solarT = hour + (4 * (lon - tzLon) + eqt) / 60;                  // true solar time
  const H = (solarT - 12) * 15 * D2R, phi = lat * D2R;
  const sinEl = Math.sin(phi) * Math.sin(decl) + Math.cos(phi) * Math.cos(decl) * Math.cos(H);
  const el = Math.asin(clamp(sinEl, -1, 1));
  const x = Math.sin(decl) * Math.cos(phi) - Math.cos(decl) * Math.sin(phi) * Math.cos(H), y = -Math.cos(decl) * Math.sin(H);
  return { el, az: Math.atan2(y, x), decl, H };
}
// direction TOWARD the body in world space (north -z, east +x, up +y)
export function dirOf(el, az) { const c = Math.cos(el); return [c * Math.sin(az), Math.sin(el), -c * Math.cos(az)]; }
// sunrise / sunset in IST hours by scanning (used by tests and the HUD-free day length check)
export function sunTimes(doy, step = 1 / 60) {          // the sun's upper limb on the horizon (-0.833 deg: its radius and refraction)
  const H0 = -0.833 * D2R; let rise = null, set = null, prev = solar(0, doy).el - H0;
  for (let h = step; h <= 24; h += step) { const e = solar(h, doy).el - H0; if (prev < 0 && e >= 0 && rise == null) rise = h; if (prev >= 0 && e < 0) set = h; prev = e; }
  return { rise, set };
}

// moon: synodic phase from the date; position from the sun's hour angle shifted by the phase
const SYNODIC = 29.530588853, NEW_MOON = Date.UTC(2000, 0, 6, 18, 14);
export function moonPhase(ms) { const age = (((ms - NEW_MOON) / 864e5) % SYNODIC + SYNODIC) % SYNODIC; return { age, frac: age / SYNODIC, lit: (1 - Math.cos(2 * Math.PI * age / SYNODIC)) / 2 }; }
export function lunar(hour, doy, ms, loc = DELHI) {
  const s = solar(hour, doy, loc), ph = moonPhase(ms), shift = ph.frac * 2 * Math.PI;      // the moon trails the sun by ~50 min a day
  const decl = s.decl * Math.cos(shift) * 0.9 + 0.09 * Math.sin(shift * 13.37), H = s.H - shift, phi = loc.lat * D2R;
  const el = Math.asin(clamp(Math.sin(phi) * Math.sin(decl) + Math.cos(phi) * Math.cos(decl) * Math.cos(H), -1, 1));
  const x = Math.sin(decl) * Math.cos(phi) - Math.cos(decl) * Math.sin(phi) * Math.cos(H), y = -Math.cos(decl) * Math.sin(H);
  return { el, az: Math.atan2(y, x), lit: ph.lit, frac: ph.frac };
}

// ---------- colour
// blackbody in sRGB (Tanner Helland's fit), kelvin 1000..12000 -> 0..1
export function kelvin(K) {
  const t = clamp(K, 1000, 40000) / 100;
  const r = t <= 66 ? 255 : 329.698727446 * Math.pow(t - 60, -0.1332047592);
  const g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * Math.pow(t - 60, -0.0755148492);
  const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  return [clamp(r / 255), clamp(g / 255), clamp(b / 255)];
}
// the sun's colour temperature: ~1900 K on the horizon, ~5600 K high up (air mass)
export function sunKelvin(el) { return lerp(1900, 5600, smooth(0, 38 * D2R, el)); }

// sky ramps by sun elevation (degrees): [zenith, horizon] in display (sRGB) space; stylised toward the room's palette
const SKY = [
  [-18, '#07041A', '#150B3E'], [-9, '#0F0B42', '#3A2272'], [-4, '#23337C', '#B25A78'], [0, '#3A5BA8', '#FF9A5E'],
  [6, '#4F7FD0', '#FFD2A0'], [18, '#4388DA', '#C5E1F4'], [60, '#2F72D2', '#B4D8F4'],
].map(([e, z, h]) => [e, hex(z), hex(h)]);
export function hex(s) { const n = parseInt(s.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }
export function skyColors(elDeg) {
  const e = clamp(elDeg, SKY[0][0], SKY.at(-1)[0]);
  let i = 0; while (i < SKY.length - 2 && e > SKY[i + 1][0]) i++;
  const [e0, z0, h0] = SKY[i], [e1, z1, h1] = SKY[i + 1], t = smooth(0, 1, (e - e0) / (e1 - e0));
  return { zenith: mixv(z0, z1, t), horizon: mixv(h0, h1, t) };
}

// ---------- weather
export const WEATHER = {                                   // cloud cover, rain, fog density multiplier, storm (lightning), wetness
  clear:    { cloud: 0.05, rain: 0,   fog: 1.0, storm: 0, wet: 0 },
  breezy:   { cloud: 0.3,  rain: 0,   fog: 1.0, storm: 0, wet: 0 },
  overcast: { cloud: 0.92, rain: 0,   fog: 1.5, storm: 0, wet: 0.15 },
  rain:     { cloud: 1,    rain: 0.7, fog: 2.2, storm: 0, wet: 1 },
  storm:    { cloud: 1,    rain: 1,   fog: 2.8, storm: 1, wet: 1 },
  fog:      { cloud: 0.8,  rain: 0,   fog: 6.0, storm: 0, wet: 0.3 },
};
export const WEATHER_KINDS = Object.keys(WEATHER);

// ---------- the state for an hour: pure, so the tests can sweep a day
// hour: IST decimal; wx: a WEATHER entry (eased values); ms: epoch ms (moon phase, day of year)
export function lightAt(hour, wx = WEATHER.clear, ms = Date.UTC(2026, 11, 11, 6)) {
  const date = new Date(ms), doy = dayOfYear(date);
  const sun = solar(hour, doy), moon = lunar(hour, doy, ms);
  const elDeg = sun.el / D2R;
  const cloud = clamp(wx.cloud);
  const day = smooth(-6, 8, elDeg);                          // 0 night .. 1 day
  const twi = smooth(-14, -2, elDeg) * (1 - smooth(-2, 10, elDeg));    // the twilight belt
  const golden = (1 - smooth(4, 26, elDeg)) * smooth(-3, 3, elDeg);   // low sun: warm key
  // which body is the key: the sun while it is up (and a bit before / after, so the key never pops), else the moon
  const moonUp = smooth(-2, 8, moon.el / D2R) * moon.lit;
  const keyIsSun = smooth(-7, 1, elDeg);
  const kd = mixv(dirOf(Math.max(moon.el, 0.35), moon.az), dirOf(Math.max(sun.el, 0.12), sun.az), keyIsSun), kl = Math.hypot(...kd);
  const keyDir = kd.map(v => v / kl);                       // blended while the key changes hands, so shadows glide instead of jumping
  // key colour (multiplies the lit band) and amount; ambient tint (multiplies the shade band)
  const sunRGB = mixv([1, 1, 1], kelvin(sunKelvin(sun.el)), 0.62);
  const sunAmt = lerp(0.34, 1, smooth(-6, 14, elDeg));            // the low sun is dimmer
  const moonRGB = [0.62, 0.72, 1.0], moonAmt = 0.46 + 0.3 * moonUp;                          // starlight and the city's glow keep a night key even with no moon
  const keyCol = mixv(moonRGB.map(v => v * moonAmt * 1.55), sunRGB.map(v => v * sunAmt), keyIsSun);
  // overcast: the key washes out into the sky; the band contrast falls and the colour goes cool grey
  const grey = mixv(keyCol, [0.78, 0.8, 0.86].map(v => v * (0.55 + 0.45 * day)), 0.75 * cloud);
  const sky0 = skyColors(elDeg);
  const gray = (c, k) => mixv(c, [0.5, 0.54, 0.62].map(v => v * (0.28 + 0.72 * day) * k), 0.72 * cloud);     // overcast: the sky goes a flat, darker grey-blue
  const sky = { zenith: gray(sky0.zenith, 0.85), horizon: gray(sky0.horizon, 1.2) };
  const ambBase = [0.92, 0.9, 1.08];                         // the room's signed-off shade tint
  const ambSky = sky.zenith.map(v => 0.55 + 0.9 * v);
  const amb = mixv(mixv(ambBase, ambSky, 0.3 * day + 0.2 * twi), [0.74, 0.76, 0.95], (1 - day) * 0.5).map((v, i) => v * lerp(0.8, 1, day) * lerp(1, [0.98, 1, 1.02][i], cloud));
  const shadeK = lerp(1, 0.32, cloud);                       // how far the shade band departs from the lit band
  const shadowAmt = Math.pow(1 - cloud * 0.97, 1.6);         // the sun's cast shadows: gone under overcast
  // fog: stronger at dawn / dusk (low sun scatters), thicker in weather; colour = the horizon of the sky
  const fogCol = mixv(sky.horizon, [0.62, 0.65, 0.72].map(v => v * (0.35 + 0.65 * day)), 0.6 * cloud);
  const fogDens = (0.009 + 0.010 * twi + 0.006 * golden) * wx.fog;
  // exposure: night boosts, bright noon eases, overcast opens up a little
  const ev = lerp(0.55, -0.1, day) + 0.18 * cloud;
  // grade: lift (shadow tint), gain (highlight tint), saturation, contrast
  const lift = mixv([0.012, 0.0, 0.03], [0.0, 0.01, 0.025], day), gain = mixv(mixv([1, 1, 1], [1.08, 0.97, 0.86], golden), [0.88, 0.95, 1.1], (1 - day) * 0.8);
  const sat = lerp(1.04, 1.1, day) * lerp(1, 0.72, cloud) * lerp(1, 1.08, golden);
  return {
    hour, elDeg, azDeg: sun.az / D2R, day, twi, golden, sunDir: dirOf(sun.el, sun.az), moonDir: dirOf(moon.el, moon.az), moonLit: moon.lit, moonUp,
    keyDir, keyIsSun, keyCol: mixv(keyCol, grey, cloud > 0 ? 1 : 0), ambCol: amb, shadeK, shadowAmt, cloud,
    zenith: sky.zenith, horizon: sky.horizon, fogCol, fogDens, ev, lift, gain: gain.map(v => v), sat, contrast: lerp(1.0, 0.92, cloud),
    stars: clamp(1 - smooth(-14, -4, elDeg)) * (1 - cloud),
    sunBright: smooth(-2, 12, elDeg) * (1 - cloud * 0.85),
  };
}

// the toon band colours for a base colour, exactly as look.js computes them (shade tint = #140B52 as the room's shade colour)
export function bandColors(S, base = [0.8, 0.8, 0.8], shadeAmt = 0.5) {
  const sc = [0.0070, 0.0033, 0.0844];                      // #140B52 in linear light (THREE.Color converts hex to linear)
  const shade = mixv(base, sc, shadeAmt * S.shadeK).map((v, i) => v * S.ambCol[i]);
  const lit = base.map((v, i) => v * S.keyCol[i]);
  return { lit, shade };
}

// ---------- the live thing
export function makeAtmosphere({ shared, fx = parseFx(typeof location !== 'undefined' ? location.search : ''), query = typeof location !== 'undefined' ? location.search : '', now = () => Date.now() } = {}) {
  const q = new URLSearchParams(query);
  const istHour = ms => { const d = new Date(ms + 5.5 * 3600e3); return d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600; };
  const pinHour = q.has('tod') ? parseFloat(q.get('tod')) : null;
  let hourOverride = pinHour, kind = q.get('weather') && WEATHER[q.get('weather')] ? q.get('weather') : 'clear', pinned = q.has('weather');
  const wx = { ...WEATHER[kind] };                                      // eased towards WEATHER[kind]
  let outdoor = 0, outdoorTo = 0, flash = 0, flashT = 3, sunWritten = false;
  const KEY0 = shared ? shared.uKeyDir.value.clone() : null;
  const ctl = {
    fx, state: null, shadowAmt: 1,
    get kind() { return kind; }, get wx() { return wx; },
    setHour(h) { hourOverride = h == null ? null : h; ctl.state = null; },
    setWeather(k, { pin = true } = {}) { if (!WEATHER[k]) return; kind = k; if (pin) pinned = true; },
    followWeather(k) { if (!pinned && WEATHER[k]) kind = k; },        // the sim's weather: ignored while the URL / dev pins one
    setOutdoor(v) { outdoorTo = v ? 1 : 0; },                         // the camera is out in the lane / nature (rain, exposure)
    get outdoor() { return outdoor; }, get flash() { return flash; },
    // the eye: indoors by day it opens up (the room is dim beside the sun), outside by day it closes down; under a night sky it opens wide
    exposureOffset(S = ctl.state) { return fx.exposure && S ? S.day * lerp(0.12, -0.08, outdoor) + (1 - S.day) * lerp(0, 0.3, outdoor) : 0; },
    hourNow() { const ms = now(); return hourOverride ?? istHour(ms); },
    update(dt, ms = now()) {
      const k = 1 - Math.exp(-dt / 6);                                 // weather fronts take a few seconds to roll in
      const tgt = WEATHER[kind]; for (const n in tgt) wx[n] += (tgt[n] - wx[n]) * (fx.weather ? k : 1);
      if (!fx.weather) Object.assign(wx, WEATHER.clear);
      outdoor += (outdoorTo - outdoor) * (1 - Math.exp(-dt / 0.8));
      const hour = hourOverride ?? istHour(ms);
      const S = ctl.state = lightAt(hour, wx, ms);
      // lightning: random flashes in a storm
      if (wx.storm > 0.5) { flashT -= dt; if (flashT < 0) { flash = 1; flashT = 4 + Math.random() * 9; } }
      flash = Math.max(0, flash - dt * 3.5);
      if (!shared) return S;
      if (fx.sun) {
        shared.uKeyDir.value.set(...S.keyDir).normalize();
        shared.uKeyCol.value.set(...S.keyCol.map(v => v * (1 + flash * 1.4)));
        shared.uAmbCol.value.set(...S.ambCol.map(v => v * (1 + flash * 0.5)));
        shared.uShadeK.value = S.shadeK; sunWritten = true;
      } else if (sunWritten) {                                          // switched off at runtime: the room's old fixed key light
        shared.uKeyDir.value.copy(KEY0); shared.uKeyCol.value.set(1, 1, 1); shared.uAmbCol.value.set(0.92, 0.9, 1.08); shared.uShadeK.value = 1; sunWritten = false;
      }
      shared.uSun.value.set(...S.sunDir); shared.uMoon.value.set(...S.moonDir);
      ctl.shadowAmt = fx.shadow ? S.shadowAmt : 0;
      return S;
    },
  };
  return ctl;
}
