// Verify off-thread simulation worker client + 48k spiral + econ + politics + mindLOD: node tests/sim-worker.mjs
import assert from 'node:assert/strict';
import { createSimWorkerClient } from '../src/sim/worker_client.js';

const client = createSimWorkerClient();
const t0 = performance.now();
const initSnap = await client.init({ seed: 'econ-1', withSpiral: true });
assert.equal(initSnap.massDiff, 0, 'initial massDiff must be 0');
assert.ok(initSnap.pop > 40000, `expected 40k+ spiral pop, got ${initSnap.pop}`);

const t1 = performance.now();
const y5Snap = await client.stepYears(5);
const msYears = performance.now() - t1;
assert.equal(y5Snap.massDiff, 0, 'massDiff after 5 years must be 0');
assert.ok(y5Snap.deals > 0, 'expected active deals');
assert.ok(y5Snap.wards.length > 0, 'expected coupled ward projections');

const agents = Array.from({ length: 120 }, (_, i) => ({
  id: i,
  x: (i % 12) * 8,
  z: Math.floor(i / 12) * 8,
  place: 'street',
}));
const t2 = performance.now();
let lastFrame = null;
for (let f = 0; f < 30; f++) {
  lastFrame = await client.stepFrame({ x: 40, z: 40, simMin: 600 + f, dt: 1 / 30, agents });
}
const msPerFrame = (performance.now() - t2) / 30;
assert.ok(lastFrame && Object.keys(lastFrame.emotions).length > 0 && lastFrame.stats.liteTotal > 0, 'expected promoted agent emotions');
client.terminate();

console.log(`sim-worker: init=${(t1 - t0) | 0}ms, 5y=${msYears | 0}ms, frame=${msPerFrame.toFixed(3)}ms/step, pop=${y5Snap.pop}, deals=${y5Snap.deals}, massDiff=${y5Snap.massDiff} -> PASS`);
