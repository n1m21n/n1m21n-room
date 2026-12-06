// Room acoustics checks (research/open-world/18-room-acoustics.md), node only, no browser:
//  1. parity: our designImpulse() against Infinite's own DesignImpulse (the C++ function compiled on its own from
//     ~/Infinite/repo, read only, with a stand-in header; not an app build) for 5 designs;
//  2. the kernel's realised decay (info), and per room: the designed impulse gives the solved RT back within 10 %;
//  3. every target space: the solver's RT60 lands inside its reference range (the card's table).
//   node tests/acoustics.mjs [--no-parity]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { designImpulse, designOpen, openRT, pinkScale, measureRTBand, solveRoom, roomDesign } from '../src/world/acoustics.js';
import { SPACES } from '../src/world/spaces.js';

const SR = 48000, INF = process.env.INFINITE_REPO || path.join(os.homedir(), 'Infinite/repo');
const OUT = path.resolve('../build-cache/acoustics'); fs.mkdirSync(OUT, { recursive: true });
let fails = 0; const ok = (c, msg) => { console.log((c ? 'ok   ' : 'FAIL ') + msg); if (!c) fails++; };

// ---- 1. parity
const DESIGNS = [
  { size: 0.45, shape: 0, material: 0.5, distance: 0.5, decay: 1.8, spread: 1 },
  { size: 0.10, shape: 2, material: 0.9, distance: 0.2, decay: 0.5, spread: 0.6 },
  { size: 0.80, shape: 1, material: 0.2, distance: 0.8, decay: 2.6, spread: 1 },
  { size: 0.55, shape: 3, material: 1.0, distance: 0.4, decay: 1.2, spread: 0.3 },
  { size: 0.00, shape: 0, material: 0.0, distance: 0.0, decay: 0.3, spread: 1 },
];
function refBinary() {
  const dir = path.join(OUT, 'ref'), bin = path.join(dir, 'design');
  const src = path.join(INF, 'src/audio/dsp/ConvolutionKernel.cpp'), dsp = path.join(INF, 'src/audio/DspMath.h');
  if (!fs.existsSync(src)) return null;
  if (fs.existsSync(bin) && fs.statSync(bin).mtimeMs > fs.statSync(src).mtimeMs) return bin;
  fs.mkdirSync(path.join(dir, 'audio'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'ConvolutionKernel.h'), `#pragma once
#include <vector>
#include <cstdint>
#include <algorithm>
class ConvolutionKernel { public:
  static constexpr int kChannels = 2, kHead = 64, kTiers = 3, kMaxSamples = 960000, kNumShapes = 4;
  static constexpr float kMaxSeconds = 10.0f;
  struct Design { float size = 0.45f; int shape = 0; float material = 0.5f, distance = 0.5f, decay = 1.8f, spread = 1.0f; };
  static const char* ShapeName(int shape); static int MaxIrSamples(double sampleRate);
  static void DesignImpulse(const Design& design, double sampleRate, std::vector<float>& left, std::vector<float>& right); };
`);
  // the Biquad struct only, from DspMath.h
  const D = fs.readFileSync(dsp, 'utf8').split('\n'), a = D.findIndex(l => /struct Biquad/.test(l));
  let b = a, depth = 0; for (; b < D.length; b++) { depth += (D[b].match(/{/g) || []).length - (D[b].match(/}/g) || []).length; if (b > a && depth === 0) break; }
  fs.writeFileSync(path.join(dir, 'audio/DspMath.h'), '#include <cmath>\nnamespace DspMath {\n' + D.slice(a, b + 1).join('\n') + '\n}\n');
  // the design function and what it needs: everything up to ImpulseFromFile, without the engine includes
  const K = fs.readFileSync(src, 'utf8').split('\n'), end = K.findIndex(l => /::ImpulseFromFile\(/.test(l));
  fs.writeFileSync(path.join(dir, 'ck.cpp'), K.slice(0, end).filter(l => !/AudioBuffer\.h|AudioDecodeCache\.h|AudioEffectNode\.h/.test(l)).join('\n'));
  fs.writeFileSync(path.join(dir, 'main.cpp'), `#include "ConvolutionKernel.h"
#include <cstdio>
#include <cstdlib>
int main(int, char** v) { ConvolutionKernel::Design d; d.size = atof(v[1]); d.shape = atoi(v[2]); d.material = atof(v[3]); d.distance = atof(v[4]); d.decay = atof(v[5]); d.spread = atof(v[6]);
  std::vector<float> l, r; ConvolutionKernel::DesignImpulse(d, 48000.0, l, r);
  FILE* f = fopen(v[7], "wb"); int n = (int)l.size(); fwrite(&n, 4, 1, f); fwrite(l.data(), 4, n, f); fwrite(r.data(), 4, n, f); fclose(f); return 0; }
`);
  execFileSync('clang++', ['-std=c++17', '-O2', '-I', dir, path.join(dir, 'ck.cpp'), path.join(dir, 'main.cpp'), '-o', bin]);
  return bin;
}
function rms(x, a = 0, b = x.length) { let e = 0; for (let i = a; i < b; i++) e += x[i] * x[i]; return Math.sqrt(e / Math.max(1, b - a)); }

if (!process.argv.includes('--no-parity')) {
  const bin = refBinary();
  if (!bin) ok(false, `parity: Infinite source not found at ${INF}`);
  else DESIGNS.forEach((d, k) => {
    const f = path.join(OUT, `ref-${k}.bin`);
    execFileSync(bin, [d.size, d.shape, d.material, d.distance, d.decay, d.spread, f].map(String));
    const buf = fs.readFileSync(f), n = buf.readInt32LE(0);
    const L = new Float32Array(buf.buffer.slice(buf.byteOffset + 4, buf.byteOffset + 4 + n * 4)), R = new Float32Array(buf.buffer.slice(buf.byteOffset + 4 + n * 4, buf.byteOffset + 4 + n * 8));
    const ours = designImpulse(d, SR);
    let errL = 0, errR = 0; for (let i = 0; i < n; i++) { errL = Math.max(errL, Math.abs(L[i] - ours.left[i])); errR = Math.max(errR, Math.abs(R[i] - ours.right[i])); }
    const peak = Math.max(...[L, R].map(x => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0)));
    // the difference against the impulse, as a level: -60 dB means indistinguishable
    const dL = new Float32Array(n).map((_, i) => L[i] - ours.left[i]), lvl = 20 * Math.log10(rms(dL) / rms(L) + 1e-12);
    const sc = pinkScale(ours.left, ours.right, SR);
    ok(ours.left.length === n && lvl < -60, `parity design ${k} (${JSON.stringify(d)}): ${n} samples, max diff ${(Math.max(errL, errR) / peak).toExponential(1)} of peak, difference ${lvl.toFixed(1)} dB, pink scale ${sc.toFixed(3)}`);
  });
}

// ---- 2. the kernel's own decay (reported: Infinite lands its mids a little short; roomDesign compensates)
const mid = x => (measureRTBand(x, SR, 500) + measureRTBand(x, SR, 1000)) / 2;
for (const d of DESIGNS) { const rt = mid(designImpulse(d, SR).left); console.log(`info kernel decay ${d.decay} s -> ${rt.toFixed(2)} s mid (${(rt / d.decay).toFixed(3)})`); }

// ---- 3. every target space
const rows = [];
for (const sp of SPACES) {
  let rtMid, extra = '';
  if (sp.open) { rtMid = Math.max(0.12, openRT(sp.open)); extra = ` echo every ${(sp.echoMs ?? 0).toFixed(0)} ms`; }
  else {
    const s = solveRoom(sp.room), d = roomDesign(sp.room, s); rtMid = s.rtMid;
    // the impulse the engine will load must give the solved RT back (mid octaves, within 10 %)
    const got = mid(designImpulse(d, SR).left);
    ok(Math.abs(got / s.rtMid - 1) < 0.10, `${sp.name}: impulse mid RT ${got.toFixed(2)} s against solved ${s.rtMid.toFixed(2)} s`);
    extra = ` -> ${['room', 'hall', 'chamber', 'tunnel'][d.shape]} size ${d.size.toFixed(2)} material ${d.material.toFixed(2)}; RT ${s.rt.map(v => v.toFixed(2)).join('/')}`;
  }
  const [lo, hi] = sp.target;
  rows.push({ name: sp.name, rt: +rtMid.toFixed(2), target: sp.target, ref: sp.ref });
  ok(rtMid >= lo && rtMid <= hi, `${sp.name}: RT60 mid ${rtMid.toFixed(2)} s, target ${lo}-${hi} s${extra}`);
}
fs.writeFileSync(path.join(OUT, 'spaces.json'), JSON.stringify(rows, null, 1));
console.log(fails ? `${fails} FAILED` : 'ALL OK');
process.exit(fails ? 1 : 0);
