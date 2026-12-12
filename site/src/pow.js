// The town's arithmetic, the same in every engine. The language leaves the last digit of exp, log, sin, cos, atan2,
// pow and hypot to the engine, and Node, Chromium and Safari round them differently; the town's years of choices then
// fork and the same seed makes three different towns (the saved 5-year town can only be loaded onto the one it was
// made on). + - * / and sqrt are exact by the language, so these are built from them alone. About 1e-15 accurate.
const LN2_HI = 6.93147180369123816490e-01, LN2_LO = 1.90821492927058770002e-10, LN2 = 0.6931471805599453;
const PI = Math.PI, HALF = PI / 2;
const F = new Float64Array(1), U = new Uint32Array(F.buffer);       // bits of a double (little endian: U[1] is the top word)

function log(x) {
  if (!(x > 0)) return x === 0 ? -Infinity : NaN;
  if (x === Infinity) return x;
  F[0] = x; let e = ((U[1] >>> 20) & 0x7ff);
  if (e === 0) { F[0] = x * 18014398509481984; e = ((U[1] >>> 20) & 0x7ff) - 54; }    // subnormal: lift by 2^54
  e -= 1023; U[1] = (U[1] & 0x800fffff) | 0x3ff00000;                                // mantissa in [1, 2)
  let m = F[0]; if (m > 1.4142135623730951) { m *= 0.5; e += 1; }
  const s = (m - 1) / (m + 1), z = s * s;
  let t = 1 / 23; for (let k = 21; k >= 1; k -= 2) t = t * z + 1 / k;
  return e * LN2_HI + (2 * s * t + e * LN2_LO);
}
function exp(x) {
  if (x !== x) return NaN;
  if (x > 709.78) return Infinity;
  if (x < -745.2) return 0;
  const k = Math.round(x / LN2), r = (x - k * LN2_HI) - k * LN2_LO;
  let t = 1; for (let n = 17; n >= 1; n--) t = 1 + r * t / n;
  // 2^k in two steps so a deep k does not leave the exponent range
  const a = k >> 1, b = k - a; F[0] = 0; U[1] = (a + 1023) << 20; const pa = F[0]; U[1] = (b + 1023) << 20;
  return t * pa * F[0];
}
function trig(x, cosine) {                                                          // octant-reduced Taylor
  const q = Math.round(x / HALF), r = (x - q * 1.5707963267341256) - q * 6.077100506506192e-11;   // pi/2 in two words
  const z = r * r; let s = r, c = 1;
  { let t = 1; for (let n = 12; n >= 1; n--) t = 1 - z * t / ((2 * n - 1) * (2 * n)); c = t; }
  { let t = 1; for (let n = 12; n >= 1; n--) t = 1 - z * t / ((2 * n) * (2 * n + 1)); s = r * t; }
  const m = ((q % 4) + 4) % 4;
  if (cosine) return m === 0 ? c : m === 1 ? -s : m === 2 ? -c : s;
  return m === 0 ? s : m === 1 ? c : m === 2 ? -s : -c;
}
function atan(x) {
  if (x !== x) return NaN;
  const neg = x < 0; if (neg) x = -x;
  let base = 0, inv = false;
  if (x > 1) { x = 1 / x; inv = true; }
  if (x > 0.4142135623730951) { x = (x - 1) / (x + 1); base = PI / 4; }
  const z = x * x; let t = 1 / 41; for (let k = 39; k >= 1; k -= 2) t = 1 / k - z * t;
  let v = base + x * t; if (inv) v = HALF - v;
  return neg ? -v : v;
}
function atan2(y, x) {
  if (x > 0) return atan(y / x);
  if (x < 0) return y >= 0 ? atan(y / x) + PI : atan(y / x) - PI;
  return y > 0 ? HALF : y < 0 ? -HALF : 0;
}
function pw(x, y) {
  if (y === 0) return 1;
  if (y === 1) return x;
  if (y === 2) return x * x;
  if (x === 0) return y > 0 ? 0 : Infinity;
  if (Number.isInteger(y) && y > 0 && y <= 64) { let r = 1, b = x, n = y; while (n) { if (n & 1) r *= b; b *= b; n >>= 1; } return r; }
  return x > 0 ? exp(y * log(x)) : NaN;
}
const hypot = (a, b, ...rest) => { if (rest.length) { let s = a * a + b * b; for (const v of rest) s += v * v; return Math.sqrt(s); } return b === undefined ? Math.abs(a) : Math.sqrt(a * a + b * b); };
const tanh = x => { if (x > 20) return 1; if (x < -20) return -1; const e = exp(2 * x); return (e - 1) / (e + 1); };

export const dm = { log, exp, sin: x => trig(x, false), cos: x => trig(x, true), atan, atan2, pow: pw, hypot, tanh };
export { pw };

// Array.prototype.sort with a comparator that is not a strict order (a.rent - b.rent is NaN for a home with no rent, or
// `a < b ? -1 : 1` says 1 both ways for equal keys) leaves the result to the engine's sort, and engines differ. The
// town sort below is one fixed merge sort, so those ties fall the same way everywhere. Used only while the settled
// town is made or checked (detSort), never in the frame loop.
function mergeSort(a, cmp) {
  const n = a.length; if (n < 2) return a;
  let src = a, dst = new Array(n);
  for (let w = 1; w < n; w *= 2) {
    for (let lo = 0; lo < n; lo += 2 * w) {
      const mid = Math.min(lo + w, n), hi = Math.min(lo + 2 * w, n); let i = lo, j = mid, k = lo;
      while (i < mid && j < hi) dst[k++] = cmp(src[j], src[i]) < 0 ? src[j++] : src[i++];   // take the right only when it is strictly smaller: stable
      while (i < mid) dst[k++] = src[i++];
      while (j < hi) dst[k++] = src[j++];
    }
    const t = src; src = dst; dst = t;
  }
  return src;
}
export function detSort(fn) {
  const native = Array.prototype.sort;
  Array.prototype.sort = function (cmp) {
    if (typeof cmp !== 'function' || !Array.isArray(this)) return native.call(this, cmp);
    const v = [], hole = [];                                   // undefined goes last, as the language says
    for (let i = 0; i < this.length; i++) (this[i] === undefined ? hole : v).push(this[i]);
    const s = mergeSort(v, cmp);
    for (let i = 0; i < s.length; i++) this[i] = s[i];
    for (let i = 0; i < hole.length; i++) this[s.length + i] = undefined;
    return this;
  };
  try { return fn(); } finally { Array.prototype.sort = native; }
}
