// Proof 2: Infinite's "expression globals" (src/core/ExprGlobals.cpp, Expression.cpp) in plain JS, about 60 lines.
// Named signals, each an expression over `t` and the globals ABOVE it, evaluated once a frame in list order: a cycle is
// impossible by construction, a failing one keeps its last good value and records the error. Here the signals are
// game-shaped (a day clock, a rain level from it) and a "parameter" reads them. Run: node expr_globals.mjs
const F = { sin: Math.sin, cos: Math.cos, abs: Math.abs, min: Math.min, max: Math.max, floor: Math.floor, sqrt: Math.sqrt,
  clamp: (x, a, b) => Math.min(b, Math.max(a, x)), lerp: (a, b, k) => a + (b - a) * k, mod: (a, b) => a - b * Math.floor(a / b),
  smoothstep: (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); },
  step: (e, x) => +(x >= e), if: (c, a, b) => (c ? a : b) };
function compile(src) {                                  // expression text -> (env) => number; throws on unknown names
  const toks = src.match(/\d+\.?\d*|[A-Za-z_]\w*|<=|>=|==|!=|&&|\|\||[-+*/%^(),<>!]/g) || []; let i = 0;
  const peek = () => toks[i], eat = x => { if (toks[i] !== x) throw new Error(`expected ${x}, got ${toks[i]}`); i++; };
  const bin = (ops, next) => () => { let l = next(); while (ops.includes(peek())) { const o = toks[i++], r = next(), p = l; l = e => ops2[o](p(e), r(e)); } return l; };
  const ops2 = { '+': (a, b) => a + b, '-': (a, b) => a - b, '*': (a, b) => a * b, '/': (a, b) => { if (!b) throw new Error('divide by zero'); return a / b; },
    '%': (a, b) => a - b * Math.floor(a / b), '<': (a, b) => +(a < b), '>': (a, b) => +(a > b), '<=': (a, b) => +(a <= b), '>=': (a, b) => +(a >= b),
    '==': (a, b) => +(a === b), '!=': (a, b) => +(a !== b), '&&': (a, b) => +(a && b), '||': (a, b) => +(a || b) };
  const atom = () => { const k = toks[i++];
    if (k === '(') { const e = top(); eat(')'); return e; }
    if (k === '-') { const a = atom(); return e => -a(e); }
    if (/^\d/.test(k)) return () => +k;
    if (peek() === '(') { i++; const a = []; while (peek() !== ')') { a.push(top()); if (peek() === ',') i++; } i++; if (!F[k]) throw new Error('unknown function ' + k); return e => F[k](...a.map(f => f(e))); }
    if (k === 'pi') return () => Math.PI;
    return e => { if (!(k in e)) throw new Error('unknown name ' + k); return e[k]; }; };
  const pow = () => { const b = atom(); if (peek() === '^') { i++; const x = pow(); return e => b(e) ** x(e); } return b; };
  const mul = bin(['*', '/', '%'], pow), add = bin(['+', '-'], mul), cmp = bin(['<', '>', '<=', '>=', '==', '!='], add), top = bin(['&&', '||'], cmp);
  const fn = top(); if (i < toks.length) throw new Error('trailing ' + toks[i]); return fn;
}
class Globals {
  constructor(list) { this.list = list.map(([name, expr]) => ({ name, expr, fn: compile(expr), value: 0, error: '' })); this.values = {}; }
  evaluate(t) { const env = { t, ...F }; for (const g of this.list) { try { g.value = g.fn(env); g.error = ''; } catch (e) { g.error = e.message; } env[g.name] = g.value; } this.values = env; }
}
const g = new Globals([['hour', 'mod(t / 60, 24)'], ['day', 'smoothstep(5.5, 7, hour) - smoothstep(18, 19.5, hour)'], ['rain', 'clamp(sin(t / 900) * 1.4 - 0.5, 0, 1) * (1 - day * 0.3)'],
  ['hush', 'rain * 0.6 + (hour < 5) * 0.3'], ['bad', 'hush / (day - day)']]);
for (const t of [0, 360 * 1, 600 * 3, 60 * 20]) { g.evaluate(t); console.log('t', String(t).padStart(5), g.list.map(x => `${x.name}=${x.value.toFixed(2)}${x.error ? '[' + x.error + ']' : ''}`).join('  ')); }
// a parameter reads a signal by name, the way an Infinite parameter reads `=lerp(lo, hi, rain)`
console.log('param  =lerp(0.2, 0.9, rain) ->', compile('lerp(0.2, 0.9, rain)')(g.values).toFixed(3));
